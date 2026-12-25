<?php

namespace App;

/** Pedido recusado: a mensagem é mostrada para a pessoa. */
class Recusa extends \RuntimeException
{
    public function __construct(string $mensagem, public readonly int $codigo = 422)
    {
        parent::__construct($mensagem);
    }
}
