<?php

namespace App;

/** Confere tudo o que chega do aplicativo antes de gravar. */
class Entrada
{
    public static function texto(array $dados, string $campo, int $maximo = 200, bool $obrigatorio = false): string
    {
        $valor = $dados[$campo] ?? '';
        if (!is_string($valor)) throw new Recusa("Campo inválido: $campo.");
        $valor = trim($valor);
        if ($obrigatorio && $valor === '') throw new Recusa("Preencha o campo: $campo.");
        if (mb_strlen($valor) > $maximo) throw new Recusa("Texto longo demais em: $campo.");
        return $valor;
    }

    public static function data(mixed $valor): string
    {
        $data = is_string($valor) ? \DateTimeImmutable::createFromFormat('!Y-m-d', $valor) : false;
        if (!$data || $data->format('Y-m-d') !== $valor) throw new Recusa('Data inválida.');
        return $valor;
    }

    public static function numero(mixed $valor, int $minimo, int $maximo): int
    {
        if (!is_int($valor) || $valor < $minimo || $valor > $maximo) throw new Recusa('Número inválido.');
        return $valor;
    }

    public static function lista(mixed $valor, callable $conferir, int $maximo = 60): array
    {
        if (!is_array($valor) || count($valor) > $maximo) throw new Recusa('Lista inválida.');
        return array_values(array_unique(array_map($conferir, $valor)));
    }
}
