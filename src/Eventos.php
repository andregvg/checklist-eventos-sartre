<?php

namespace App;

class Eventos
{
    public function __construct(private Banco $banco) {}

    public function todos(): array
    {
        $eventos = $this->banco->todos(
            'SELECT id, nome, datas, horario, local, unidade, diretor, publico, alunos, demais, criado_por AS criadoPor
             FROM eventos WHERE excluido_por IS NULL');
        return array_map(fn($e) => ['datas' => json_decode($e['datas'])] + $e, $eventos);
    }

    public function existe(int $id): void
    {
        $this->banco->um('SELECT id FROM eventos WHERE id = ? AND excluido_por IS NULL', [$id])
            ?? throw new Recusa('Este evento não existe mais.', 404);
    }

    public function criar(array $dados, array $eu): int
    {
        return $this->banco->inserir('eventos', $this->conferir($dados) + ['criado_por' => $eu['id']]);
    }

    public function alterar(int $id, array $dados): void
    {
        $this->existe($id);
        $this->banco->alterar('eventos', $id, $this->conferir($dados));
    }

    /** Sai do aplicativo, mas continua no banco e pode ser recuperado. */
    public function excluir(int $id, array $eu): void
    {
        $this->existe($id);
        $this->banco->alterar('eventos', $id, ['excluido_por' => $eu['id']]);
    }

    private function conferir(array $dados): array
    {
        $datas = Entrada::lista($dados['datas'] ?? null, Entrada::data(...));
        if (!$datas) throw new Recusa('Informe a data do evento.');
        sort($datas);

        $campos = ['nome' => Entrada::texto($dados, 'nome', obrigatorio: true), 'datas' => json_encode($datas)];
        foreach (['horario', 'local', 'unidade', 'diretor', 'publico'] as $campo) {
            $campos[$campo] = Entrada::texto($dados, $campo);
        }
        foreach (['alunos', 'demais'] as $campo) {
            $campos[$campo] = Entrada::numero($dados[$campo] ?? 0, 0, 100000);
        }
        return $campos;
    }
}
