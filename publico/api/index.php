<?php

use App\Acesso;
use App\Entrada;
use App\Recusa;
use App\Sistema;
use Psr\Http\Message\ResponseInterface as Resposta;
use Psr\Http\Message\ServerRequestInterface as Pedido;
use Slim\Factory\AppFactory;
use Slim\Routing\RouteCollectorProxy as Grupo;

require __DIR__ . '/../../vendor/autoload.php';

ini_set('display_errors', '0'); // erros vão para o registro do servidor, nunca para a tela

$sistema = new Sistema();
$app = AppFactory::create();
$app->setBasePath(rtrim(dirname($_SERVER['SCRIPT_NAME']), '/'));

// ---------- Apoio ----------

$json = function (Resposta $r, array $dados = ['ok' => true], int $codigo = 200): Resposta {
    $r->getBody()->write(json_encode($dados, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));
    return $r->withStatus($codigo)->withHeader('Content-Type', 'application/json');
};

$cookie = function (Resposta $r, string $codigo, int $duracao) use ($sistema): Resposta {
    $seguro = str_starts_with($sistema->config['endereco'], 'https://') ? '; Secure' : '';
    return $r->withHeader('Set-Cookie', "sessao=$codigo; Path=/; Max-Age=$duracao; HttpOnly; SameSite=Strict$seguro");
};

$abrirSessao = fn(Resposta $r, string $codigo) => $json($cookie($r, $codigo, Acesso::DIAS_DE_SESSAO * 86400));

$link = fn(string $codigo) => ['link' => "{$sistema->config['endereco']}/#/convite/$codigo"];

// ---------- Quem pode passar ----------

$exigirLogin = function (Pedido $p, $proximo) use ($sistema) {
    $codigo = $p->getCookieParams()['sessao'] ?? '';
    $eu = $sistema->acesso->pessoa($codigo) ?? throw new Recusa('Entre para continuar.', 401);
    return $proximo->handle($p->withAttribute('eu', $eu));
};

$exigirCoordenacao = function (Pedido $p, $proximo) {
    if (!$p->getAttribute('eu')['coordena']) throw new Recusa('Só a coordenação pode fazer isso.', 403);
    return $proximo->handle($p);
};

// Outro site não consegue enviar JSON em nome da pessoa.
$exigirJson = function (Pedido $p, $proximo) {
    if ($p->getMethod() !== 'GET') {
        if (!str_starts_with($p->getHeaderLine('Content-Type'), 'application/json')) throw new Recusa('Pedido inválido.', 415);
        $dados = json_decode((string) $p->getBody(), true);
        if (!is_array($dados)) throw new Recusa('Pedido inválido.', 400);
        $p = $p->withParsedBody($dados);
    }
    return $proximo->handle($p)->withHeader('Cache-Control', 'no-store');
};

// ---------- Entrada ----------

$app->post('/entrar', function (Pedido $p, Resposta $r) use ($sistema, $abrirSessao) {
    $dados = $p->getParsedBody();
    $ip = $p->getServerParams()['REMOTE_ADDR'] ?? '';
    return $abrirSessao($r, $sistema->acesso->entrar(Entrada::texto($dados, 'usuario'), (string) ($dados['senha'] ?? ''), $ip));
});

$app->post('/convite', function (Pedido $p, Resposta $r) use ($sistema, $abrirSessao) {
    $dados = $p->getParsedBody();
    return $abrirSessao($r, $sistema->acesso->aceitarConvite(
        Entrada::texto($dados, 'codigo'), Entrada::texto($dados, 'usuario'), (string) ($dados['senha'] ?? '')));
});

// ---------- Para quem entrou ----------

$app->group('', function (Grupo $g) use ($sistema, $json, $cookie, $link, $exigirCoordenacao) {
    $g->get('/estado', function (Pedido $p, Resposta $r) use ($sistema, $json) {
        $eu = $p->getAttribute('eu');
        $r = $json($r, [
            'eu' => $eu['id'],
            'chavePush' => $sistema->config['vapid']['publicKey'],
            'pessoas' => $sistema->equipe->todas(),
            'eventos' => $sistema->eventos->todos(),
            'demandas' => $sistema->demandas->todas(),
            'avisos' => $sistema->avisos->de($eu['id']),
        ]);
        // Se nada mudou, responde vazio e economiza a internet do celular.
        $versao = '"' . md5((string) $r->getBody()) . '"';
        if ($p->getHeaderLine('If-None-Match') === $versao) return (new \Slim\Psr7\Response(304))->withHeader('ETag', $versao);
        return $r->withHeader('ETag', $versao);
    });

    $g->post('/sair', function (Pedido $p, Resposta $r) use ($sistema, $json, $cookie) {
        $sistema->acesso->sair($p->getAttribute('eu')['sessao']);
        return $json($cookie($r, '', 0));
    });

    $g->post('/eventos', fn(Pedido $p, Resposta $r) =>
        $json($r, ['id' => $sistema->eventos->criar($p->getParsedBody(), $p->getAttribute('eu'))], 201));

    $g->put('/eventos/{id:\d+}', function (Pedido $p, Resposta $r, array $a) use ($sistema, $json) {
        $sistema->eventos->alterar((int) $a['id'], $p->getParsedBody());
        return $json($r, ['id' => (int) $a['id']]);
    });

    $g->post('/eventos/{id:\d+}/copiar', function (Pedido $p, Resposta $r, array $a) use ($sistema, $json) {
        $origem = Entrada::numero($p->getParsedBody()['origem'] ?? null, 1, PHP_INT_MAX);
        $sistema->demandas->copiar($origem, (int) $a['id'], $p->getAttribute('eu'));
        return $json($r);
    });

    $g->post('/demandas', function (Pedido $p, Resposta $r) use ($sistema, $json) {
        $sistema->demandas->criar($p->getParsedBody(), $p->getAttribute('eu'));
        return $json($r, codigo: 201);
    });

    $g->put('/demandas/{id:\d+}', function (Pedido $p, Resposta $r, array $a) use ($sistema, $json) {
        $sistema->demandas->alterar((int) $a['id'], $p->getParsedBody(), $p->getAttribute('eu'));
        return $json($r);
    });

    $g->delete('/demandas/{id:\d+}', function (Pedido $p, Resposta $r, array $a) use ($sistema, $json) {
        $sistema->demandas->excluir((int) $a['id'], $p->getAttribute('eu'));
        return $json($r);
    });

    $g->post('/avisos/lidos', function (Pedido $p, Resposta $r) use ($sistema, $json) {
        $sistema->avisos->lerTodos($p->getAttribute('eu')['id']);
        return $json($r);
    });

    $g->post('/inscricoes', function (Pedido $p, Resposta $r) use ($sistema, $json) {
        $sistema->avisos->inscrever($p->getParsedBody(), $p->getAttribute('eu')['sessao']);
        return $json($r);
    });

    // ---------- Só a coordenação ----------

    $g->group('', function (Grupo $g) use ($sistema, $json, $link) {
        $g->delete('/eventos/{id:\d+}', function (Pedido $p, Resposta $r, array $a) use ($sistema, $json) {
            $sistema->eventos->excluir((int) $a['id'], $p->getAttribute('eu'));
            return $json($r);
        });

        $g->post('/pessoas', fn(Pedido $p, Resposta $r) =>
            $json($r, $link($sistema->equipe->incluir($p->getParsedBody())), 201));

        $g->post('/pessoas/{id:\d+}/convite', fn(Pedido $p, Resposta $r, array $a) =>
            $json($r, $link($sistema->equipe->novoConvite((int) $a['id']))));

        $g->delete('/pessoas/{id:\d+}', function (Pedido $p, Resposta $r, array $a) use ($sistema, $json) {
            $sistema->equipe->remover((int) $a['id'], $p->getAttribute('eu'));
            return $json($r);
        });
    })->add($exigirCoordenacao);
})->add($exigirLogin);

// ---------- Erros ----------

$app->add($exigirJson);
$app->addRoutingMiddleware();
$app->addErrorMiddleware(false, true, false)->setDefaultErrorHandler(function (Pedido $p, Throwable $erro) use ($app, $json) {
    $codigo = match (true) {
        $erro instanceof Recusa => $erro->codigo,
        $erro instanceof \Slim\Exception\HttpException => $erro->getCode(),
        default => 500,
    };
    if ($codigo === 500) error_log((string) $erro);
    $mensagem = $erro instanceof Recusa ? $erro->getMessage() : 'Algo deu errado. Tente de novo.';
    return $json($app->getResponseFactory()->createResponse(), ['erro' => $mensagem], $codigo);
});

$app->run();
