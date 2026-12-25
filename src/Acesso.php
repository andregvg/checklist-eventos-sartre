<?php

namespace App;

/** Convites, senhas e sessões. No banco ficam só os resumos (hash), nunca os originais. */
class Acesso
{
    public const DIAS_DE_SESSAO = 60;
    private const DIAS_DE_CONVITE = 7;
    private const TENTATIVAS = 5;
    private const ESPERA = 15 * 60;
    private const SENHA_MINIMA = 10;

    public function __construct(private Banco $banco) {}

    /** Gera um convite de uso único. Serve também para quem esqueceu a senha. */
    public function convidar(int $pessoaId): string
    {
        $codigo = bin2hex(random_bytes(32));
        $this->banco->alterar('pessoas', $pessoaId, [
            'convite' => self::resumo($codigo),
            'convite_ate' => time() + self::DIAS_DE_CONVITE * 86400,
        ]);
        return $codigo;
    }

    public function aceitarConvite(string $codigo, string $login, string $senha): string
    {
        $login = self::normalizar($login);
        if (!preg_match('/^[\p{L}\d._-]{3,30}$/u', $login)) {
            throw new Recusa('O usuário deve ter de 3 a 30 letras ou números, sem espaços.');
        }
        if (mb_strlen($senha) < self::SENHA_MINIMA || strlen($senha) > 72) {
            throw new Recusa('A senha deve ter pelo menos ' . self::SENHA_MINIMA . ' caracteres (e no máximo 72).');
        }
        $senha = password_hash($senha, PASSWORD_BCRYPT);

        return $this->banco->transacao(function () use ($codigo, $login, $senha) {
            $pessoa = $this->banco->um(
                'SELECT id FROM pessoas WHERE convite = ? AND convite_ate > ? AND ativo = 1',
                [self::resumo($codigo), time()],
            ) ?? throw new Recusa('Convite inválido ou vencido. Peça outro à coordenação.', 403);

            if ($this->banco->um('SELECT id FROM pessoas WHERE login = ? AND id <> ?', [$login, $pessoa['id']])) {
                throw new Recusa('Este usuário já existe. Escolha outro.');
            }
            $this->banco->alterar('pessoas', $pessoa['id'], [
                'login' => $login, 'senha' => $senha, 'convite' => null, 'convite_ate' => null,
            ]);
            $this->encerrarSessoes($pessoa['id']);
            return $this->abrirSessao($pessoa['id']);
        });
    }

    public function entrar(string $login, string $senha, string $ip): string
    {
        $login = self::normalizar($login);
        $chave = self::resumo("$ip|$login");
        $this->banco->executar('DELETE FROM tentativas WHERE quando < ?', [time() - self::ESPERA]);
        if ($this->banco->um('SELECT COUNT(*) AS n FROM tentativas WHERE chave = ?', [$chave])['n'] >= self::TENTATIVAS) {
            throw new Recusa('Muitas tentativas. Espere 15 minutos.', 429);
        }

        $pessoa = $this->banco->um('SELECT id, senha FROM pessoas WHERE login = ? AND ativo = 1', [$login]);
        // Sem a pessoa, confere uma senha qualquer: o tempo de resposta não revela quem existe.
        $gravada = $pessoa['senha'] ?? '$2y$12$C6UzMDM.H6dfI/f/IKcEe.6tQp7DzYb0Q1zQF1gM0gYk8Y8nZ1y5K';
        if (!password_verify($senha, $gravada) || !$pessoa) {
            $this->banco->inserir('tentativas', ['chave' => $chave, 'quando' => time()]);
            throw new Recusa('Usuário ou senha incorretos.', 401);
        }
        $this->banco->executar('DELETE FROM tentativas WHERE chave = ?', [$chave]);
        return $this->abrirSessao($pessoa['id']);
    }

    /** Devolve a pessoa da sessão, ou null. */
    public function pessoa(string $codigo): ?array
    {
        return $this->banco->um(
            'SELECT p.id, p.nome, p.coordena, s.id AS sessao FROM sessoes s JOIN pessoas p ON p.id = s.pessoa_id
             WHERE s.chave = ? AND s.expira > ? AND p.ativo = 1',
            [self::resumo($codigo), time()],
        );
    }

    public function sair(int $sessaoId): void
    {
        $this->banco->executar('DELETE FROM sessoes WHERE id = ?', [$sessaoId]);
    }

    public function encerrarSessoes(int $pessoaId): void
    {
        $this->banco->executar('DELETE FROM sessoes WHERE pessoa_id = ? OR expira < ?', [$pessoaId, time()]);
    }

    private function abrirSessao(int $pessoaId): string
    {
        $codigo = bin2hex(random_bytes(32));
        $this->banco->inserir('sessoes', [
            'chave' => self::resumo($codigo),
            'pessoa_id' => $pessoaId,
            'expira' => time() + self::DIAS_DE_SESSAO * 86400,
        ]);
        return $codigo;
    }

    private static function normalizar(string $login): string
    {
        return mb_strtolower(trim($login));
    }

    private static function resumo(string $codigo): string
    {
        return hash('sha256', $codigo);
    }
}
