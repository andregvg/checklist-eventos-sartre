<?php

// Agende para rodar uma vez por dia, de manhã. Repetir no mesmo dia não duplica avisos.

use App\Sistema;

if (PHP_SAPI !== 'cli') exit;
require __DIR__ . '/vendor/autoload.php';

$sistema = new Sistema();
$mensagens = $sistema->avisos->lembrarPrazos($sistema->eventos->todos(), $sistema->demandas->todas(), date('Y-m-d'));
echo count($mensagens) . " pessoa(s) com lembrete hoje.\n";
