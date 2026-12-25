<?php

// Testa o servidor de ponta a ponta em uma cópia temporária, sem tocar nos dados reais.
// Uso: php testes/api.php

const SITE = 'http://localhost:8199';
const PUSH = 'http://localhost:8198';

$raiz = dirname(__DIR__);
$copia = sys_get_temp_dir() . '/checklist-teste-' . bin2hex(random_bytes(4));
mkdir($copia);
exec('cp -r ' . implode(' ', array_map(fn($i) => escapeshellarg("$raiz/$i"), ['src', 'publico', 'vendor', 'instalar.php', 'lembretes.php'])) . ' ' . escapeshellarg($copia));
file_put_contents("$copia/push.php", '<?php file_put_contents(__DIR__ . "/push.log", $_SERVER["REQUEST_URI"] . "\n", FILE_APPEND); http_response_code(str_contains($_SERVER["REQUEST_URI"], "sumiu") ? 410 : 201);');

$servidores = [];
foreach ([['localhost:8199', '-t', 'publico'], ['localhost:8198', 'push.php']] as $args) {
    $servidores[] = proc_open(['php', '-S', ...$args], [1 => ['file', "$copia/saida.log", 'a'], 2 => ['file', "$copia/saida.log", 'a']], $canos, $copia);
}
register_shutdown_function(function () use (&$servidores, $copia) {
    foreach ($servidores as $s) proc_terminate($s);
    exec('rm -rf ' . escapeshellarg($copia));
});
usleep(500000);

$falhas = 0;
function confere(bool $certo, string $texto): void
{
    global $falhas;
    if (!$certo) $falhas++;
    echo $certo ? 'ok     ' : 'FALHA  ', $texto, "\n";
}

function pedir(string $quem, string $metodo, string $caminho, array $corpo = [], array $cabecalhos = ['Content-Type: application/json']): array
{
    static $cookies = [];
    $c = curl_init(SITE . "/api/$caminho");
    curl_setopt_array($c, [CURLOPT_CUSTOMREQUEST => $metodo, CURLOPT_RETURNTRANSFER => true, CURLOPT_HEADER => true,
        CURLOPT_HTTPHEADER => [...$cabecalhos, 'Cookie: sessao=' . ($cookies[$quem] ?? '')]]);
    if ($metodo !== 'GET') curl_setopt($c, CURLOPT_POSTFIELDS, json_encode((object) $corpo));
    [$topo, $texto] = explode("\r\n\r\n", curl_exec($c), 2) + [1 => ''];
    if (preg_match('/sessao=(\w*)/', $topo, $achou)) $cookies[$quem] = $achou[1];
    return ['codigo' => curl_getinfo($c, CURLINFO_RESPONSE_CODE), 'topo' => $topo] + (json_decode($texto, true) ?? []);
}

$codigo = fn(string $texto) => preg_match('~convite/(\w+)~', $texto, $achou) ? $achou[1] : '';
$entrarComo = fn(string $quem, string $convite) => pedir($quem, 'POST', 'convite', ['codigo' => $convite, 'usuario' => $quem, 'senha' => "senha-longa-$quem"]);
$demanda = function (string $quem, string $tarefa) {
    foreach (pedir($quem, 'GET', 'estado')['demandas'] as $d) if ($d['tarefa'] === $tarefa) return $d;
    return null;
};

// ---------- Acesso ----------
$instalar = 'php ' . escapeshellarg("$copia/instalar.php") . ' ' . SITE . ' Coordenação';
$convite = $codigo(shell_exec($instalar));
confere((fileperms("$copia/privado/banco.sqlite") & 0077) === 0, 'banco fechado para outros usuários da máquina');
confere(pedir('x', 'GET', 'estado')['codigo'] === 401, 'sem login não vê nada');
confere(pedir('coord', 'POST', 'convite', ['codigo' => $convite, 'usuario' => 'coord', 'senha' => 'curta'])['codigo'] === 422, 'senha curta recusada');
$r = $entrarComo('coord', $convite);
confere($r['codigo'] === 200 && str_contains($r['topo'], 'HttpOnly; SameSite=Strict'), 'convite cria acesso com cookie protegido');
confere($entrarComo('xavier', $convite)['codigo'] === 403, 'convite só funciona uma vez');
$conviteAndre = $codigo(pedir('coord', 'POST', 'pessoas', ['nome' => 'André'])['link']);
$entrarComo('andre', $conviteAndre);
$entrarComo('bia', $codigo(pedir('coord', 'POST', 'pessoas', ['nome' => 'Bia'])['link']));
confere(pedir('andre', 'POST', 'pessoas', ['nome' => 'Intruso'])['codigo'] === 403, 'só a coordenação convida');
$estado = pedir('andre', 'GET', 'estado');
confere(!preg_match('/senha|login|convite|\$2y/', json_encode($estado)), 'senhas e logins nunca saem do servidor');
confere(pedir('andre', 'POST', 'eventos', ['nome' => 'X'], ['Content-Type: text/plain'])['codigo'] === 415, 'recusa pedido vindo de outro site');
for ($i = 0; $i < 5; $i++) $r = pedir('x', 'POST', 'entrar', ['usuario' => 'bia', 'senha' => 'errada']);
confere($r['codigo'] === 401 && pedir('x', 'POST', 'entrar', ['usuario' => 'bia', 'senha' => 'senha-longa-bia'])['codigo'] === 429, 'bloqueia após 5 senhas erradas');
confere(pedir('x', 'POST', 'entrar', ['usuario' => 'ANDRE ', 'senha' => 'senha-longa-andre'])['codigo'] === 200, 'entra com usuário e senha');

// ---------- Trabalho em equipe ----------
$ids = array_column($estado['pessoas'], 'id', 'nome');
$dia = fn(int $dias) => date('Y-m-d', strtotime("$dias days"));
$evento = pedir('andre', 'POST', 'eventos', ['nome' => 'Formatura', 'datas' => [$dia(30)], 'alunos' => 10])['id'];
confere(pedir('andre', 'POST', 'eventos', ['nome' => 'Y', 'datas' => ['2026-02-31']])['codigo'] === 422, 'data impossível recusada');
pedir('coord', 'POST', 'demandas', ['eventoId' => $evento, 'tarefa' => 'Mesas', 'responsaveis' => [$ids['André']], 'prazo' => $dia(7), 'lembretes' => [7, 1]]);
$mesas = $demanda('andre', 'Mesas');
$avisos = pedir('andre', 'GET', 'estado')['avisos'];
confere($mesas && str_contains($avisos[0]['texto'], 'passou uma demanda para você'), 'André vê a demanda e o aviso');
confere(pedir('bia', 'PUT', "demandas/{$mesas['id']}", ['status' => 'feito'])['codigo'] === 403, 'Bia não marca a demanda do André');
confere(pedir('bia', 'PUT', "demandas/{$mesas['id']}", ['observacoes' => 'Receber cedo'])['codigo'] === 200, 'Bia escreve observação');
pedir('andre', 'PUT', "demandas/{$mesas['id']}", ['status' => 'andamento', 'andamento' => 'Cotando']);
$mesas = $demanda('coord', 'Mesas');
confere($mesas['observacoes'] === 'Receber cedo' && $mesas['andamento'] === 'Cotando', 'mudanças de duas pessoas convivem');
confere(array_column($mesas['historico'], 'quem')[0] === $ids['André'], 'histórico registra quem mudou');
confere(pedir('bia', 'DELETE', "demandas/{$mesas['id']}")['codigo'] === 403, 'Bia não exclui o que não criou');
confere(pedir('andre', 'DELETE', "eventos/$evento")['codigo'] === 403, 'quem criou o evento não o exclui');
confere(pedir('coord', 'PUT', "demandas/{$mesas['id']}", ['responsaveis' => [999]])['codigo'] === 422, 'responsável inexistente recusado');
confere(pedir('coord', 'PUT', "demandas/{$mesas['id']}", ['criado_por' => 1, 'excluido_por' => 1])['codigo'] === 200 && $demanda('coord', 'Mesas'), 'campos internos são ignorados');
pedir('bia', 'POST', 'demandas', ['eventoId' => $evento, 'tarefa' => 'Som']);
confere(str_contains(pedir('coord', 'GET', 'estado')['avisos'][0]['texto'], 'Definir responsável'), 'coordenação avisada da demanda em aberto');
$outro = pedir('bia', 'POST', 'eventos', ['nome' => 'Outro', 'datas' => [$dia(0)]])['id'];
pedir('bia', 'POST', "eventos/$outro/copiar", ['origem' => $evento]);
confere(count(array_filter(pedir('bia', 'GET', 'estado')['demandas'], fn($d) => $d['eventoId'] === $outro)) === 2, 'lista copiada');
$r = pedir('bia', 'GET', 'estado');
preg_match('/ETag: (\S+)/i', $r['topo'], $etag);
confere(pedir('bia', 'GET', 'estado', [], ["If-None-Match: $etag[1]"])['codigo'] === 304, 'sem novidade, não gasta internet');
confere(str_contains($r['topo'], 'no-store'), 'dados não ficam gravados no aparelho');

// ---------- Notificações ----------
$chaves = ['p256dh' => rtrim(strtr(base64_encode("\x04" . chavePublica()), '+/', '-_'), '='), 'auth' => rtrim(strtr(base64_encode(random_bytes(16)), '+/', '-_'), '=')];
function chavePublica(): string
{
    $ec = openssl_pkey_get_details(openssl_pkey_new(['curve_name' => 'prime256v1', 'private_key_type' => OPENSSL_KEYTYPE_EC]))['ec'];
    return str_pad($ec['x'], 32, "\0", STR_PAD_LEFT) . str_pad($ec['y'], 32, "\0", STR_PAD_LEFT);
}
confere(pedir('andre', 'POST', 'inscricoes', ['endpoint' => 'https://site-qualquer.com/x', 'keys' => $chaves])['codigo'] === 422, 'endereço de notificação desconhecido recusado');
confere(pedir('andre', 'POST', 'inscricoes', ['endpoint' => 'https://fcm.googleapis.com/x', 'keys' => $chaves])['codigo'] === 200, 'celular inscrito');
$banco = new PDO("sqlite:$copia/privado/banco.sqlite");
$sessao = $banco->query('SELECT sessao_id FROM inscricoes')->fetchColumn();
$banco->exec("UPDATE inscricoes SET endereco = '" . PUSH . "/andre'");
$banco->prepare('INSERT INTO inscricoes VALUES (?, ?, ?)')->execute([PUSH . '/sumiu', json_encode($chaves), $sessao]);
$enviadas = fn() => substr_count(@file_get_contents("$copia/push.log") ?: '', '/andre');
pedir('coord', 'POST', 'demandas', ['eventoId' => $evento, 'tarefa' => 'Cadeiras', 'responsaveis' => [$ids['André']], 'prazo' => $dia(-1)]);
confere($enviadas() === 1, 'notificação enviada na hora ao André');
confere((int) $banco->query('SELECT COUNT(*) FROM inscricoes')->fetchColumn() === 1, 'celular que sumiu é esquecido');
$lembrar = 'php ' . escapeshellarg("$copia/lembretes.php");
$saida = shell_exec($lembrar);
confere(str_starts_with($saida, '2 ') && $enviadas() === 3, 'lembrete do dia: prazo chegando e prazo esgotado (André e coordenação)');
confere(str_starts_with(shell_exec($lembrar), '0 ') && $enviadas() === 3, 'repetir no mesmo dia não duplica');

// ---------- Saída ----------
pedir('coord', 'DELETE', "eventos/$outro");
confere(count(pedir('bia', 'GET', 'estado')['eventos']) === 1, 'coordenação exclui evento');
pedir('coord', 'DELETE', "pessoas/{$ids['André']}");
confere(pedir('andre', 'GET', 'estado')['codigo'] === 401, 'removido perde o acesso na hora');
confere((int) $banco->query('SELECT COUNT(*) FROM inscricoes')->fetchColumn() === 0, 'e deixa de receber notificações');
confere($demanda('coord', 'Mesas')['responsaveis'] === [], 'demandas dele ficam em aberto');
confere(pedir('bia', 'POST', 'sair')['codigo'] === 200 && pedir('bia', 'GET', 'estado')['codigo'] === 401, 'sair encerra a sessão');
confere($codigo(shell_exec($instalar)) !== '' && count(pedir('coord', 'GET', 'estado')['demandas']) === 3, 'reinstalar só gera convite, sem apagar nada');

if (preg_match_all('/^.*(PHP (Fatal|Warning|Deprecated|Notice)|Exception|recusada|não enviada).*$/m', file_get_contents("$copia/saida.log"), $erros)) {
    $graves = array_filter($erros[0], fn($e) => !preg_match('/Gone|GMP or BCMath/', $e));
    confere(!$graves, 'nenhum erro no servidor' . implode("\n", array_slice($graves, 0, 5)));
}
echo $falhas ? "\n$falhas falha(s)\n" : "\nTudo certo\n";
exit($falhas ? 1 : 0);
