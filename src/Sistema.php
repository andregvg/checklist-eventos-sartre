<?php

namespace App;

/** Junta as peças do sistema. */
class Sistema
{
    public const PASTA = __DIR__ . '/../privado';

    public readonly array $config;
    public readonly Banco $banco;
    public readonly Acesso $acesso;
    public readonly Eventos $eventos;
    public readonly Avisos $avisos;
    public readonly Demandas $demandas;
    public readonly Equipe $equipe;

    public function __construct()
    {
        $this->config = require self::PASTA . '/config.php';
        date_default_timezone_set($this->config['fuso']);
        $this->banco = new Banco(self::PASTA . '/banco.sqlite');
        $this->acesso = new Acesso($this->banco);
        $this->eventos = new Eventos($this->banco);
        $this->avisos = new Avisos($this->banco, $this->config);
        $this->demandas = new Demandas($this->banco, $this->eventos, $this->avisos);
        $this->equipe = new Equipe($this->banco, $this->acesso, $this->demandas);
    }
}
