<?php

namespace App;

class Demandas
{
    private const STATUS = ['pendente' => 'Pendente', 'andamento' => 'Em andamento', 'feito' => 'Feito'];
    private const COLUNAS = 'd.id, d.evento_id AS eventoId, d.tarefa, d.responsaveis, d.prazo, d.lembretes,
        d.observacoes, d.status, d.andamento, d.criado_por AS criadoPor';

    public function __construct(private Banco $banco, private Eventos $eventos, private Avisos $avisos) {}

    public function todas(): array
    {
        $historico = [];
        foreach ($this->banco->todos('SELECT demanda_id, quem, quando, texto FROM historico ORDER BY id DESC') as $h) {
            $historico[$h['demanda_id']][] = ['quem' => $h['quem'], 'quando' => $h['quando'], 'texto' => $h['texto']];
        }
        $demandas = $this->banco->todos('SELECT ' . self::COLUNAS . ' FROM demandas d JOIN eventos e ON e.id = d.evento_id
            WHERE d.excluido_por IS NULL AND e.excluido_por IS NULL');
        return array_map(fn($d) => self::abrir($d) + ['historico' => $historico[$d['id']] ?? []], $demandas);
    }

    public function criar(array $dados, array $eu): void
    {
        $eventoId = Entrada::numero($dados['eventoId'] ?? null, 1, PHP_INT_MAX);
        $this->eventos->existe($eventoId);
        $campos = $this->conferir($dados + ['responsaveis' => [], 'prazo' => '', 'lembretes' => [1], 'observacoes' => '', 'tarefa' => '']);

        $id = $this->banco->transacao(function () use ($campos, $eventoId, $eu) {
            $id = $this->banco->inserir('demandas', $campos + ['evento_id' => $eventoId, 'criado_por' => $eu['id']]);
            $this->registrar($id, $eu, 'criou a demanda');
            return $id;
        });
        $demanda = $this->uma($id);
        $this->avisarResponsaveis($demanda, [], $eu);
        if (!$demanda['responsaveis']) $this->avisos->enviar(['coordenacao'], $demanda, "Definir responsável: {$demanda['tarefa']}", $eu);
    }

    /** Todos editam; o status e o andamento, só quem é responsável. */
    public function alterar(int $id, array $dados, array $eu): void
    {
        $antes = $this->uma($id);
        $campos = $this->conferir($dados);
        if (array_intersect_key($campos, ['status' => 1, 'andamento' => 1]) && !self::ehResponsavel($antes, $eu['id'])) {
            throw new Recusa('Só quem é responsável muda o status.', 403);
        }
        if (!$campos) return;

        $mudouStatus = isset($campos['status']) && $campos['status'] !== $antes['status'];
        $this->banco->transacao(function () use ($id, $campos, $eu, $mudouStatus) {
            $this->banco->alterar('demandas', $id, $campos);
            if ($mudouStatus) $this->registrar($id, $eu, 'mudou para “' . self::STATUS[$campos['status']] . '”');
            if (array_diff_key($campos, ['status' => 1])) $this->registrar($id, $eu, 'alterou a demanda');
        });

        $depois = $this->uma($id);
        $this->avisarResponsaveis($depois, $antes['responsaveis'], $eu);
        if ($mudouStatus && $depois['status'] === 'feito') {
            $this->avisos->enviar(['equipe'], $depois, "{$eu['nome']} concluiu: {$depois['tarefa']}", $eu);
        }
    }

    public function excluir(int $id, array $eu): void
    {
        $demanda = $this->uma($id);
        if (!$eu['coordena'] && $demanda['criadoPor'] !== $eu['id']) {
            throw new Recusa('Só a coordenação ou quem criou pode excluir.', 403);
        }
        $this->banco->alterar('demandas', $id, ['excluido_por' => $eu['id']]);
        $this->registrar($id, $eu, 'excluiu a demanda');
    }

    /** Copia o que fazer, as observações e os lembretes: responsável e prazo são de cada evento. */
    public function copiar(int $origem, int $destino, array $eu): void
    {
        $this->eventos->existe($origem);
        $this->eventos->existe($destino);
        $this->banco->transacao(function () use ($origem, $destino, $eu) {
            $lista = $this->banco->todos('SELECT tarefa, observacoes, lembretes FROM demandas
                WHERE evento_id = ? AND excluido_por IS NULL ORDER BY id', [$origem]);
            foreach ($lista as $demanda) {
                $id = $this->banco->inserir('demandas', $demanda + [
                    'evento_id' => $destino, 'responsaveis' => '[]', 'prazo' => '', 'criado_por' => $eu['id'],
                ]);
                $this->registrar($id, $eu, 'copiou de outro evento');
            }
        });
    }

    /** Tira a pessoa das demandas ainda não feitas. */
    public function liberar(int $pessoaId, array $eu): void
    {
        foreach ($this->banco->todos("SELECT id, responsaveis FROM demandas WHERE status <> 'feito'") as $demanda) {
            $antes = json_decode($demanda['responsaveis']);
            $depois = array_values(array_diff($antes, [$pessoaId]));
            if ($depois === $antes) continue;
            $this->banco->alterar('demandas', $demanda['id'], ['responsaveis' => json_encode($depois)]);
            $this->registrar($demanda['id'], $eu, 'retirou o responsável que saiu da equipe');
        }
    }

    public static function ehResponsavel(array $demanda, int $pessoaId): bool
    {
        return (bool) array_intersect(['equipe', $pessoaId], $demanda['responsaveis']);
    }

    private function uma(int $id): array
    {
        $demanda = $this->banco->um('SELECT ' . self::COLUNAS . ' FROM demandas d JOIN eventos e ON e.id = d.evento_id
            WHERE d.id = ? AND d.excluido_por IS NULL AND e.excluido_por IS NULL', [$id]);
        return self::abrir($demanda ?? throw new Recusa('Esta demanda não existe mais.', 404));
    }

    private static function abrir(array $demanda): array
    {
        return ['responsaveis' => json_decode($demanda['responsaveis']), 'lembretes' => json_decode($demanda['lembretes'])] + $demanda;
    }

    /** Confere só os campos enviados, para uma pessoa não apagar o que outra acabou de escrever. */
    private function conferir(array $dados): array
    {
        $regras = [
            'tarefa' => fn() => Entrada::texto($dados, 'tarefa', obrigatorio: true),
            'responsaveis' => fn() => json_encode($this->responsaveis($dados['responsaveis'])),
            'prazo' => fn() => $dados['prazo'] === '' ? '' : Entrada::data($dados['prazo']),
            'lembretes' => fn() => json_encode(Entrada::lista($dados['lembretes'], fn($n) => Entrada::numero($n, 1, 365))),
            'observacoes' => fn() => Entrada::texto($dados, 'observacoes', 2000),
            'andamento' => fn() => Entrada::texto($dados, 'andamento'),
            'status' => fn() => in_array($dados['status'], array_keys(self::STATUS), true)
                ? $dados['status'] : throw new Recusa('Status inválido.'),
        ];
        return array_map(fn($regra) => $regra(), array_intersect_key($regras, $dados));
    }

    private function responsaveis(mixed $lista): array
    {
        $ativos = array_column($this->banco->todos('SELECT id FROM pessoas WHERE ativo = 1'), 'id');
        return Entrada::lista($lista, fn($quem) => in_array($quem, ['equipe', ...$ativos], true)
            ? $quem : throw new Recusa('Responsável inválido.'));
    }

    private function avisarResponsaveis(array $demanda, array $antes, array $eu): void
    {
        $novos = array_values(array_diff($demanda['responsaveis'], $antes));
        if ($novos) $this->avisos->enviar($novos, $demanda, "{$eu['nome']} passou uma demanda para você: {$demanda['tarefa']}", $eu);
    }

    private function registrar(int $id, array $eu, string $texto): void
    {
        $this->banco->inserir('historico', ['demanda_id' => $id, 'quem' => $eu['id'], 'quando' => gmdate('c'), 'texto' => $texto]);
    }
}
