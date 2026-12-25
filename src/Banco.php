<?php

namespace App;

use PDO;

class Banco
{
    private PDO $pdo;

    public function __construct(string $arquivo)
    {
        $this->pdo = new PDO("sqlite:$arquivo", options: [
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        ]);
        $this->pdo->exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL');
    }

    public function criar(): void
    {
        $this->pdo->exec(file_get_contents(__DIR__ . '/esquema.sql'));
    }

    public function todos(string $sql, array $valores = []): array
    {
        $consulta = $this->pdo->prepare($sql);
        $consulta->execute($valores);
        return $consulta->fetchAll();
    }

    public function um(string $sql, array $valores = []): ?array
    {
        return $this->todos($sql, $valores)[0] ?? null;
    }

    /** Devolve quantas linhas mudaram. */
    public function executar(string $sql, array $valores = []): int
    {
        $consulta = $this->pdo->prepare($sql);
        $consulta->execute($valores);
        return $consulta->rowCount();
    }

    // Os nomes de tabela e coluna vêm sempre do código, nunca do usuário.

    public function inserir(string $tabela, array $campos): int
    {
        $colunas = implode(', ', array_keys($campos));
        $marcas = implode(', ', array_fill(0, count($campos), '?'));
        $this->executar("INSERT INTO $tabela ($colunas) VALUES ($marcas)", array_values($campos));
        return (int) $this->pdo->lastInsertId();
    }

    public function alterar(string $tabela, int $id, array $campos): void
    {
        $colunas = implode(', ', array_map(fn($c) => "$c = ?", array_keys($campos)));
        $this->executar("UPDATE $tabela SET $colunas WHERE id = ?", [...array_values($campos), $id]);
    }

    public function transacao(callable $trabalho): mixed
    {
        $this->pdo->exec('BEGIN IMMEDIATE');
        try {
            $resultado = $trabalho();
            $this->pdo->exec('COMMIT');
            return $resultado;
        } catch (\Throwable $erro) {
            $this->pdo->exec('ROLLBACK');
            throw $erro;
        }
    }
}
