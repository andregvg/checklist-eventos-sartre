<?php

namespace App;

use Http\Adapter\Guzzle7\Client;
use Minishlink\WebPush\MessageSentReport;
use Minishlink\WebPush\Subscription;
use Minishlink\WebPush\WebPush;

/** Avisos dentro do aplicativo e notificações no celular. */
class Avisos
{
    private const DIAS_COBRANDO = 7;
    private const SERVICOS = '~^https://(fcm\.googleapis\.com|[\w.-]+\.push\.apple\.com|[\w.-]+\.push\.services\.mozilla\.com|[\w.-]+\.notify\.windows\.com)/~';

    public function __construct(private Banco $banco, private array $config) {}

    public function de(int $pessoaId): array
    {
        $avisos = $this->banco->todos(
            'SELECT a.id, a.demanda_id AS demandaId, d.evento_id AS eventoId, a.texto, a.quando, a.lido
             FROM avisos a JOIN demandas d ON d.id = a.demanda_id JOIN eventos e ON e.id = d.evento_id
             WHERE a.para = ? AND d.excluido_por IS NULL AND e.excluido_por IS NULL ORDER BY a.id DESC LIMIT 50', [$pessoaId]);
        return array_map(fn($a) => ['lido' => (bool) $a['lido']] + $a, $avisos);
    }

    public function lerTodos(int $pessoaId): void
    {
        $this->banco->executar('UPDATE avisos SET lido = 1 WHERE para = ? AND lido = 0', [$pessoaId]);
    }

    public function inscrever(array $dados, int $sessaoId): void
    {
        $endereco = Entrada::texto($dados, 'endpoint', 1000, true);
        // O servidor só fala com os serviços oficiais de notificação.
        if (!preg_match(self::SERVICOS, $endereco)) throw new Recusa('Serviço de notificação desconhecido.');
        $chaves = is_array($dados['keys'] ?? null) ? $dados['keys'] : [];
        $this->banco->executar('REPLACE INTO inscricoes (endereco, chaves, sessao_id) VALUES (?, ?, ?)', [
            $endereco,
            json_encode(['p256dh' => Entrada::texto($chaves, 'p256dh', 200, true), 'auth' => Entrada::texto($chaves, 'auth', 100, true)]),
            $sessaoId,
        ]);
    }

    /** @param array $para ids de pessoas, 'equipe' ou 'coordenacao' */
    public function enviar(array $para, array $demanda, string $texto, array $eu): void
    {
        $ids = array_diff($this->pessoas($para), [$eu['id']]);
        $this->banco->transacao(function () use ($ids, $demanda, $texto) {
            foreach ($ids as $id) {
                $this->banco->inserir('avisos', ['para' => $id, 'demanda_id' => $demanda['id'], 'texto' => $texto, 'quando' => gmdate('c')]);
            }
        });
        $this->notificar(array_fill_keys($ids, [['Checklist Eventos', $texto]]));
    }

    /** Roda uma vez por dia: lembretes combinados, prazos esgotados e demandas em aberto. */
    public function lembrarPrazos(array $eventos, array $demandas, string $hoje): array
    {
        if (!$this->banco->executar('INSERT OR IGNORE INTO lembretes_enviados (dia) VALUES (?)', [$hoje])) return [];

        $inicio = array_map(fn($datas) => $datas[0], array_column($eventos, 'datas', 'id'));
        $tarefas = [];
        foreach ($demandas as $d) {
            if ($d['status'] === 'feito') continue;
            $comeco = $inicio[$d['eventoId']];
            $dias = self::diasEntre($hoje, $d['prazo'] ?: $comeco);
            $titulo = match (true) {
                $dias <= 0 && $hoje === $comeco => '⚠ O evento é hoje e não foi feito',
                $dias <= 0 && $dias >= -self::DIAS_COBRANDO => '⚠ Prazo esgotado',
                !in_array($dias, $d['lembretes'], true) => null,
                !$d['responsaveis'] => 'Prazo chegando, sem responsável',
                default => 'Prazo chegando',
            };
            if (!$titulo) continue;
            foreach ($this->pessoas([...$d['responsaveis'], 'coordenacao']) as $id) $tarefas[$id][$titulo][] = $d['tarefa'];
        }

        $mensagens = [];
        foreach ($tarefas as $id => $grupos) {
            foreach ($grupos as $titulo => $lista) $mensagens[$id][] = [$titulo, mb_strimwidth(implode(', ', $lista), 0, 300, '…')];
        }
        $this->notificar($mensagens);
        return $mensagens;
    }

    private static function diasEntre(string $de, string $ate): int
    {
        return (int) (new \DateTimeImmutable($de))->diff(new \DateTimeImmutable($ate))->format('%r%a');
    }

    private function pessoas(array $para): array
    {
        $ativas = $this->banco->todos('SELECT id, coordena FROM pessoas WHERE ativo = 1');
        return array_column(array_filter($ativas, fn($p) => in_array('equipe', $para, true)
            || in_array($p['id'], $para, true)
            || ($p['coordena'] && in_array('coordenacao', $para, true))), 'id');
    }

    /** Uma falha na notificação nunca impede a pessoa de trabalhar. */
    private function notificar(array $mensagens): void
    {
        try {
            $internet = Client::createWithConfig(['timeout' => 5, 'allow_redirects' => false]);
            $push = new WebPush(['VAPID' => $this->config['vapid']], client: $internet, asyncClient: $internet);
            $aparelhos = $this->banco->todos('SELECT i.endereco, i.chaves, s.pessoa_id FROM inscricoes i
                JOIN sessoes s ON s.id = i.sessao_id WHERE s.expira > ?', [time()]);
            foreach ($aparelhos as $a) {
                foreach ($mensagens[$a['pessoa_id']] ?? [] as [$titulo, $corpo]) {
                    $inscricao = Subscription::create([
                        'endpoint' => $a['endereco'], 'keys' => json_decode($a['chaves'], true), 'contentEncoding' => 'aes128gcm',
                    ]);
                    $push->queueNotification($inscricao, json_encode(['titulo' => $titulo, 'corpo' => $corpo]));
                }
            }
            $push->flushPooled(function (MessageSentReport $envio) {
                if ($envio->isSubscriptionExpired()) {
                    $this->banco->executar('DELETE FROM inscricoes WHERE endereco = ?', [$envio->getEndpoint()]);
                } elseif (!$envio->isSuccess()) {
                    error_log('Notificação recusada: ' . $envio->getReason());
                }
            });
        } catch (\Throwable $erro) {
            error_log('Notificação não enviada: ' . $erro->getMessage());
        }
    }
}
