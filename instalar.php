<?php

// Instala o sistema e mostra o convite da coordenação.
// Se a coordenação esquecer a senha, rode de novo: nada é apagado e sai um convite novo.
// Uso: php instalar.php https://endereco-do-sistema "Nome da coordenação"

use App\Banco;
use App\Sistema;
use Minishlink\WebPush\VAPID;

if (PHP_SAPI !== 'cli') exit;
require __DIR__ . '/vendor/autoload.php';

$pasta = Sistema::PASTA;

if (!file_exists("$pasta/config.php")) {
    [, $endereco, $nome] = $argv + [1 => '', 2 => ''];
    $local = str_starts_with($endereco, 'http://localhost');
    if ($nome === '' || !filter_var($endereco, FILTER_VALIDATE_URL) || !(str_starts_with($endereco, 'https://') || $local)) {
        exit("Uso: php instalar.php https://endereco-do-sistema \"Nome da coordenação\"\n");
    }
    umask(0077);
    is_dir($pasta) || mkdir($pasta);
    $banco = new Banco("$pasta/banco.sqlite");
    $banco->criar();
    $banco->inserir('pessoas', ['nome' => $nome, 'coordena' => 1]);

    $endereco = rtrim($endereco, '/');
    $config = [
        'endereco' => $endereco,
        'fuso' => 'America/Bahia',
        'vapid' => ['subject' => $local ? 'https://localhost' : $endereco] + VAPID::createVapidKeys(),
    ];
    file_put_contents("$pasta/config.php", "<?php\n\nreturn " . var_export($config, true) . ";\n");
}

$sistema = new Sistema();
$coordenacao = $sistema->banco->um('SELECT id, nome FROM pessoas WHERE coordena = 1');
$codigo = $sistema->acesso->convidar($coordenacao['id']);
echo "Convite de {$coordenacao['nome']} (uso único, vale 7 dias):\n{$sistema->config['endereco']}/#/convite/$codigo\n";
