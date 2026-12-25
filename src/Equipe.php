<?php

namespace App;

class Equipe
{
    public function __construct(private Banco $banco, private Acesso $acesso, private Demandas $demandas) {}

    public function todas(): array
    {
        return array_map(
            fn($p) => ['coordena' => (bool) $p['coordena'], 'ativo' => (bool) $p['ativo'], 'entrou' => (bool) $p['entrou']] + $p,
            $this->banco->todos('SELECT id, nome, coordena, ativo, senha IS NOT NULL AS entrou FROM pessoas ORDER BY nome'),
        );
    }

    /** Devolve o código do convite. */
    public function incluir(array $dados): string
    {
        $id = $this->banco->inserir('pessoas', ['nome' => Entrada::texto($dados, 'nome', 60, true)]);
        return $this->acesso->convidar($id);
    }

    public function novoConvite(int $id): string
    {
        $this->banco->um('SELECT id FROM pessoas WHERE id = ? AND ativo = 1', [$id])
            ?? throw new Recusa('Pessoa não encontrada.', 404);
        return $this->acesso->convidar($id);
    }

    /** O nome continua no histórico; o acesso acaba na hora e as demandas dela ficam em aberto. */
    public function remover(int $id, array $eu): void
    {
        $this->banco->transacao(function () use ($id, $eu) {
            $mudou = $this->banco->executar(
                'UPDATE pessoas SET ativo = 0, login = NULL, senha = NULL, convite = NULL WHERE id = ? AND coordena = 0', [$id]);
            if (!$mudou) throw new Recusa('Esta pessoa não pode ser removida.');
            $this->acesso->encerrarSessoes($id);
            $this->demandas->liberar($id, $eu);
        });
    }
}
