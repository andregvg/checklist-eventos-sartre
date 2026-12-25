import * as dados from './dados.js';
import { dataAmigavel, dataCompleta, dataCurta, hoje, mesCurto, momento } from './datas.js';
import { html } from './html.js';
import { icone } from './icones.js';

const $ = seletor => document.querySelector(seletor);
const janela = $('#janela');

let filtro = 'todas'; // demandas mostradas na tela do evento

// ---------- Pedaços de tela ----------

const vazio = (desenho, texto) => html`<p class="vazio">${icone(desenho)}${texto}</p>`;
const avatar = pessoa => html`<span class="avatar" aria-hidden="true">${pessoa.nome[0]}</span>`;
const etiqueta = (tipo, desenho, texto) => html`<span class="etiqueta ${tipo}">${icone(desenho)}${texto}</span>`;
const flutuante = (acao, texto, evento) =>
  html`<button class="principal flutuante nao-imprime" data-acao="${acao}" data-evento="${evento}">${icone('mais')}${texto}</button>`;

const grupo = (titulo, lista, conteudo, tipo) => lista.length > 0 && html`
  <section class="grupo ${tipo}"><h2>${titulo} <span class="conta">${lista.length}</span></h2>${conteudo}</section>`;

const recolhido = (titulo, conteudo) =>
  html`<details><summary>${titulo}${icone('seta')}</summary>${conteudo}</details>`;

function linhaDemanda(d, mostrarEvento) {
  const alerta = dados.alertaDePrazo(d);
  const aberta = dados.emAberto(d);
  const feito = d.status === 'feito';
  return html`
    <li class="demanda ${d.status} ${aberta && 'aberta'} ${alerta?.tipo}">
      <button class="check" data-acao="marcar" data-id="${d.id}" ${!dados.podeMarcar(d) && html`disabled`}
        aria-label="${feito ? 'Desmarcar' : 'Marcar como feito'}: ${d.tarefa}"><span>${feito && icone('check')}</span></button>
      <button class="corpo" data-acao="abrirDemanda" data-id="${d.id}">
        <strong>${d.tarefa}</strong>
        ${mostrarEvento && html`<span class="detalhe">${dados.evento(d.eventoId).nome}</span>`}
        <span class="dados">
          ${!aberta && html`<span>${icone('pessoa')}${dados.nomes(d.responsaveis)}</span>`}
          ${d.prazo && html`<span>${icone('calendario')}${dataAmigavel(d.prazo)}</span>`}
        </span>
        <span class="etiquetas">
          ${etiqueta(d.status, d.status, dados.STATUS[d.status])}
          ${aberta && etiqueta('aberta', 'semResponsavel', 'Definir responsável')}
          ${alerta && etiqueta(alerta.tipo, alerta.tipo === 'esgotada' ? 'alerta' : 'relogio', alerta.texto)}
        </span>
        ${d.status === 'andamento' && d.andamento && html`<span class="nota">${d.andamento}</span>`}
        ${d.observacoes && html`<span class="obs">${d.observacoes}</span>`}
      </button>
    </li>`;
}

const listaDemandas = (lista, mostrarEvento = false) =>
  html`<ul class="lista">${lista.map(d => linhaDemanda(d, mostrarEvento))}</ul>`;

const grupoDemandas = (titulo, lista, tipo) => grupo(titulo, lista, listaDemandas(lista, true), tipo);

const feitasRecolhidas = (lista, mostrarEvento) =>
  lista.length > 0 && recolhido(`Feitas (${lista.length})`, listaDemandas(lista, mostrarEvento));

const estaFeita = d => d.status === 'feito';
const naoFeita = d => !estaFeita(d);

function progresso(eventoId) {
  const lista = dados.demandasDoEvento(eventoId);
  const feitas = lista.filter(estaFeita).length;
  const abertas = lista.filter(dados.emAberto).length;
  return html`
    <span class="progresso">
      <progress value="${feitas}" max="${lista.length || 1}" aria-label="Demandas feitas"></progress>
      <span class="detalhe">${lista.length ? `${feitas} de ${lista.length} feitas` : 'Nenhuma demanda ainda'}</span>
      ${abertas > 0 && etiqueta('aberta', 'semResponsavel', `${abertas} sem responsável`)}
    </span>`;
}

function cartaoEvento(e) {
  const data = e.datas.find(dia => dia >= hoje()) ?? e.datas.at(-1);
  return html`
    <a class="cartao evento" href="#/evento/${e.id}">
      <span class="data"><b>${data.slice(8)}</b>${mesCurto(data)}</span>
      <span class="resumo">
        <strong>${e.nome}</strong>
        <span class="detalhe">${e.datas.map(dataCurta).join(', ')}${e.local && ` · ${e.local}`}</span>
        ${progresso(e.id)}
      </span>
      ${icone('seta')}
    </a>`;
}

const fatos = (lista, tipo) => html`
  <dl class="${tipo}">${lista.filter(([, , valor]) => valor).map(([desenho, nome, valor]) =>
    html`<div>${icone(desenho)}<dt>${nome}</dt><dd>${valor}</dd></div>`)}</dl>`;

// ---------- Telas ----------

const FILTROS = {
  todas: ['Todas', () => true],
  minhas: ['Minhas', dados.podeMarcar],
  abertas: ['Sem responsável', dados.emAberto],
};

const telas = {
  entrar: () => ({
    titulo: 'Checklist Eventos Sartre',
    corpo: html`
      <div class="boas-vindas">
        <img src="icones/icone-192.png" alt="" width="72" height="72">
        <h1>Checklist Eventos Sartre</h1>
        <p class="ajuda">Demonstração: os dados ficam só neste aparelho.</p>
      </div>
      <h2>Quem é você?</h2>
      <div class="pessoas">${dados.pessoas.map(p =>
        html`<button data-acao="entrar" data-id="${p.id}">${avatar(p)}${p.nome}</button>`)}</div>`,
  }),

  minhas() {
    const lista = dados.minhasDemandas();
    const abertas = lista.filter(naoFeita);
    const emDia = abertas.filter(d => !dados.esgotou(d));
    return {
      titulo: 'Minhas demandas',
      corpo: html`
        ${!abertas.length && vazio('feito', 'Tudo em dia! Você não tem demandas abertas.')}
        ${grupoDemandas('Prazo esgotado', abertas.filter(dados.esgotou), 'urgente')}
        ${grupoDemandas('Próximos 7 dias', emDia.filter(dados.venceEmBreve))}
        ${grupoDemandas('Depois', emDia.filter(d => !dados.venceEmBreve(d)))}
        ${feitasRecolhidas(lista.filter(estaFeita), true)}`,
    };
  },

  eventos() {
    const lista = dados.eventos();
    const passou = e => e.datas.at(-1) < hoje();
    const proximos = lista.filter(e => !passou(e));
    const passados = lista.filter(passou);
    const cartoes = eventos => html`<div class="cartoes">${eventos.map(cartaoEvento)}</div>`;
    return {
      titulo: 'Eventos',
      corpo: html`
        ${proximos.length ? cartoes(proximos) : vazio('calendario', 'Nenhum evento por vir.')}
        ${passados.length > 0 && recolhido(`Já realizados (${passados.length})`, cartoes(passados))}
        ${flutuante('editarEvento', 'Novo evento')}`,
    };
  },

  evento(id) {
    const e = dados.evento(Number(id));
    if (!e) return { titulo: 'Evento', voltar: true, corpo: vazio('calendario', 'Este evento não existe mais.') };
    const lista = dados.demandasDoEvento(e.id);
    const filtrada = lista.filter(FILTROS[filtro][1]);
    const abertas = filtrada.filter(naoFeita);
    const principais = [
      ['calendario', 'Data', e.datas.map(dataCompleta).join(', ')],
      ['relogio', 'Horário', e.horario],
      ['local', 'Local', e.local],
    ];
    const outros = [
      ['unidade', 'Unidade', e.unidade],
      ['pessoa', 'Direção', e.diretor],
      ['publico', 'Público', e.publico],
      ['participantes', 'Participantes', e.alunos + e.demais > 0 && `${e.alunos} alunos + ${e.demais} demais = ${e.alunos + e.demais}`],
    ];
    return {
      titulo: e.nome,
      voltar: true,
      corpo: html`
        <section class="cartao nao-imprime">
          ${fatos(principais, 'principais')}
          ${outros.some(([, , valor]) => valor) && recolhido('Mais informações', fatos(outros))}
          ${progresso(e.id)}
          <div class="acoes">
            <button data-acao="editarEvento" data-id="${e.id}">${icone('editar')}Editar</button>
            <button data-acao="imprimir">${icone('imprimir')}Imprimir</button>
            <button data-acao="escolherCopia" data-id="${e.id}">${icone('copiar')}Copiar lista</button>
          </div>
        </section>
        ${lista.length > 0 && html`<div class="filtros nao-imprime" role="group" aria-label="Filtrar demandas">
          ${Object.entries(FILTROS).map(([valor, [nome, passa]]) => html`
            <button data-acao="filtrar" data-id="${valor}" aria-pressed="${String(filtro === valor)}">${nome} <span class="conta">${lista.filter(passa).length}</span></button>`)}
        </div>`}
        <div class="grupo nao-imprime">
          ${abertas.length > 0 && listaDemandas(abertas)}
          ${!lista.length && vazio('demandas', 'Adicione a primeira demanda deste evento.')}
          ${lista.length > 0 && !abertas.length && vazio('feito', 'Nenhuma demanda por fazer aqui.')}
          ${feitasRecolhidas(filtrada.filter(estaFeita))}
        </div>
        ${flutuante('editarDemanda', 'Nova demanda', e.id)}
        <div class="so-imprime">
          ${fatos([...principais, ...outros])}
          <table>
            <tr><th>Responsável</th><th>Providenciar</th><th>Prazo</th><th>Observações</th><th>Status</th></tr>
            ${lista.map(d => html`<tr class="${dados.emAberto(d) && 'aberta'}">
              <td>${dados.nomes(d.responsaveis)}</td><td>${d.tarefa}</td><td>${d.prazo && dataCurta(d.prazo)}</td>
              <td>${d.observacoes}</td><td>${dados.STATUS[d.status]}${d.status === 'andamento' && d.andamento && `: ${d.andamento}`}</td>
            </tr>`)}
          </table>
        </div>`,
    };
  },

  avisos() {
    const alertas = dados.demandasComAlerta();
    const avisos = dados.meusAvisos();
    const corpo = html`
      ${!notificacoesAtivas() && html`
        <section class="cartao chamada">${icone('avisos')}
          <p><strong>Não perca um prazo</strong><span class="detalhe">Receba os lembretes neste aparelho.</span></p>
          <button class="principal" data-acao="ativarNotificacoes">Ativar</button>
        </section>`}
      ${!alertas.length && !avisos.length && vazio('feito', 'Nenhum aviso por enquanto.')}
      ${grupoDemandas('Prazo esgotado', alertas.filter(dados.esgotou), 'urgente')}
      ${grupoDemandas('Prazos chegando', alertas.filter(d => dados.alertaDePrazo(d)?.tipo === 'proxima'))}
      ${grupoDemandas('Definir responsável', alertas.filter(d => !dados.alertaDePrazo(d)))}
      ${grupo('Novidades', avisos, avisos.map(a => html`
        <button class="cartao aviso ${!a.lido && 'novo'}" data-acao="abrirDemanda" data-id="${a.demandaId}">
          <span>${a.texto}</span>
          <span class="detalhe">${dados.evento(a.eventoId).nome} · ${momento(a.quando)}</span>
        </button>`))}`;
    dados.marcarAvisosComoLidos();
    return { titulo: 'Avisos', corpo };
  },
};

function desenhar() {
  const pessoa = dados.usuario();
  const [nome, id] = location.hash.slice(2).split('/');
  const rota = !pessoa ? 'entrar' : Object.hasOwn(telas, nome) && nome !== 'entrar' ? nome : 'minhas';
  const { titulo, corpo, voltar } = telas[rota](id);
  const foco = document.activeElement.dataset;

  document.title = titulo;
  $('#topo').hidden = $('#menu').hidden = !pessoa;
  $('#topo').innerHTML = pessoa ? html`
    <div class="barra">
      ${voltar && html`<a class="so-icone" href="#/eventos" aria-label="Voltar aos eventos">${icone('voltar')}</a>`}
      <h1>${titulo}</h1>
      <button class="so-icone" data-acao="abrirConta" aria-label="Sua conta: ${pessoa.nome}">${avatar(pessoa)}</button>
    </div>` : '';
  $('#tela').innerHTML = corpo;

  const total = pessoa ? dados.totalDeAvisos() : 0;
  const item = (destino, desenho, texto, ativo) => html`
    <a href="#/${destino}" ${ativo && html`aria-current="page"`}><span>${icone(desenho)}</span>${texto}</a>`;
  $('#menu').innerHTML = html`
    ${item('minhas', 'demandas', 'Minhas', rota === 'minhas')}
    ${item('eventos', 'calendario', 'Eventos', rota.startsWith('evento'))}
    ${item('avisos', 'avisos', html`Avisos${total > 0 && html` <b>${total}</b>`}`, rota === 'avisos')}`;

  // A tela foi refeita: devolve o foco ao mesmo botão, para quem usa teclado ou leitor de tela.
  if (foco.acao) $(`[data-acao="${foco.acao}"][data-id="${foco.id}"]`)?.focus({ preventScroll: true });
}

// ---------- Janelas ----------

function abrirJanela({ titulo, corpo, rodape, aoSalvar }) {
  janela.innerHTML = html`
    <form>
      <header><h2 id="titulo-janela">${titulo}</h2>
        <button type="button" class="so-icone" data-acao="fechar" aria-label="Fechar">${icone('fechar')}</button></header>
      <div class="miolo">${corpo}</div>
      ${rodape && html`<footer>${rodape}</footer>`}
    </form>`;
  janela.firstElementChild.onsubmit = e => {
    e.preventDefault();
    const campos = new FormData(e.target);
    janela.close();
    aoSalvar(campos);
    desenhar();
  };
  janela.mudou = false;
  if (!janela.open) janela.showModal();
}

const confirmar = (titulo, texto, botao, aoSalvar) => abrirJanela({
  titulo,
  corpo: html`<p>${texto}</p>`,
  rodape: html`<button type="button" data-acao="fechar">Cancelar</button><button class="principal perigo">${botao}</button>`,
  aoSalvar,
});

const SALVAR = html`<button class="principal">Salvar</button>`;

const botaoExcluir = (acao, id) =>
  html`<button type="button" class="perigo" data-acao="${acao}" data-id="${id}">${icone('excluir')}Excluir</button>`;

const texto = (campos, nome) => (campos.get(nome) ?? '').trim();

const campoData = (valor = '', obrigatorio = false) =>
  html`<input type="date" name="datas" value="${valor}" aria-label="Data" ${obrigatorio && html`required`}>`;

const opcao = (nome, valor, rotulo, marcada) =>
  html`<label><input type="checkbox" name="${nome}" value="${valor}" ${marcada && html`checked`}>${rotulo}</label>`;

const acoes = {
  entrar({ id }) {
    dados.entrar(id);
    location.hash = '#/minhas';
    desenhar();
    lembrarPrazos();
  },

  abrirConta() {
    const pessoa = dados.usuario();
    abrirJanela({
      titulo: pessoa.nome,
      corpo: html`
        <p class="ajuda">Demonstração: os dados ficam só neste aparelho.</p>
        <div class="opcoes-conta">
          ${notificacoesAtivas()
            ? html`<button type="button" data-acao="testarNotificacao">${icone('avisos')}Testar notificação</button>`
            : html`<button type="button" data-acao="ativarNotificacoes">${icone('avisos')}Ativar notificações</button>`}
          <button type="button" data-acao="sair">${icone('trocar')}Trocar de pessoa</button>
          <button type="button" data-acao="recomecar">${icone('reabrir')}Recomeçar demonstração</button>
        </div>`,
    });
  },

  sair() {
    dados.sair();
    janela.close();
    esconderRecado();
    desenhar();
  },

  recomecar: () => confirmar('Recomeçar demonstração?', 'O que foi testado será apagado e os exemplos voltam.', 'Recomeçar', () => {
    dados.recomecar();
    recado('Exemplos restaurados.');
  }),

  fechar: () => janela.close(),
  imprimir: () => window.print(),
  outraData: (_, botao) => botao.insertAdjacentHTML('beforebegin', campoData()),

  filtrar({ id }) {
    filtro = id;
    desenhar();
  },

  marcar({ id }) {
    const d = dados.demanda(Number(id));
    const antes = { ...d };
    const status = d.status === 'feito' ? 'pendente' : 'feito';
    dados.atualizarDemanda(d.id, { ...d, status });
    recado(status === 'feito' ? 'Feito! A equipe foi avisada.' : 'Demanda reaberta.',
      () => dados.demanda(d.id) && dados.atualizarDemanda(d.id, antes));
    desenhar();
  },

  desfazer() {
    recado.desfazer();
    esconderRecado();
    desenhar();
  },

  abrirDemanda({ id }) {
    const d = dados.demanda(Number(id));
    const pode = dados.podeMarcar(d);
    abrirJanela({
      titulo: d.tarefa,
      corpo: html`
        <p class="ajuda">${dados.evento(d.eventoId).nome} · ${dados.nomes(d.responsaveis)}${d.prazo && ` · até ${dataCompleta(d.prazo)}`}<br>${dados.textoDosLembretes(d)}</p>
        <fieldset class="status" ${!pode && html`disabled`}>
          <legend>Status</legend>
          ${Object.entries(dados.STATUS).map(([valor, nome]) => html`
            <label class="${valor}"><input type="radio" name="status" value="${valor}" ${d.status === valor && html`checked`}>${icone(valor)}${nome}</label>`)}
        </fieldset>
        ${!pode && html`<p class="ajuda">${dados.emAberto(d) ? 'Demanda em aberto: toque em “Editar” para definir o responsável.' : 'Só quem é responsável muda o status.'}</p>`}
        <label>Em que pé está?
          <input name="andamento" value="${d.andamento}" placeholder="Ex.: em contato com o fornecedor" ${!pode && html`disabled`}></label>
        <label>Observações
          <textarea name="observacoes" rows="3" placeholder="Ex.: alguém na unidade para receber no dia…">${d.observacoes}</textarea></label>
        ${recolhido('Histórico', html`<ul class="historico">${d.historico.map(h =>
          html`<li>${momento(h.quando)} · ${dados.pessoas[h.quem].nome} ${h.texto}</li>`)}</ul>`)}`,
      rodape: html`<button type="button" data-acao="editarDemanda" data-id="${d.id}">${icone('editar')}Editar</button>${SALVAR}`,
      aoSalvar(campos) {
        dados.atualizarDemanda(d.id, {
          status: campos.get('status') ?? d.status,
          andamento: pode ? texto(campos, 'andamento') : d.andamento,
          observacoes: texto(campos, 'observacoes'),
        });
        recado('Salvo.');
      },
    });
  },

  editarDemanda({ id, evento }) {
    const d = dados.demanda(Number(id)) ?? { eventoId: Number(evento), tarefa: '', responsaveis: [], prazo: '', observacoes: '', lembretes: dados.LEMBRETE_PADRAO };
    const outroLembrete = d.lembretes.find(dias => !dados.OPCOES_DE_LEMBRETE.includes(dias));
    const opcoes = [{ id: 'equipe', nome: 'Equipe toda' }, ...dados.pessoas];
    abrirJanela({
      titulo: d.id ? 'Editar demanda' : 'Nova demanda',
      corpo: html`
        <label>O que precisa ser feito?
          <input name="tarefa" value="${d.tarefa}" placeholder="Ex.: alugar 20 mesas" required pattern=".*\\S.*"></label>
        <fieldset class="opcoes"><legend>Responsáveis</legend>
          ${opcoes.map(p => opcao('responsaveis', p.id, p.nome, d.responsaveis.includes(p.id)))}
        </fieldset>
        <label>Prazo <input type="date" name="prazo" value="${d.prazo}"></label>
        <p class="ajuda">Evento: ${dados.evento(d.eventoId).datas.map(dataCompleta).join(', ')}. Sem prazo, vale o primeiro dia do evento.</p>
        <fieldset class="opcoes"><legend>Lembrar o responsável</legend>
          ${dados.OPCOES_DE_LEMBRETE.map(dias =>
            opcao('lembretes', dias, dias === 1 ? 'Na véspera' : `${dias} dias antes`, d.lembretes.includes(dias)))}
        </fieldset>
        <label>Outro lembrete (dias antes)
          <input type="number" name="lembretes" min="1" max="365" inputmode="numeric" value="${outroLembrete}" placeholder="Ex.: 10"></label>
        <label>Observações <textarea name="observacoes" rows="3">${d.observacoes}</textarea></label>`,
      rodape: html`${d.id && dados.podeExcluirDemanda(d) && botaoExcluir('excluirDemanda', d.id)}${SALVAR}`,
      aoSalvar(campos) {
        const marcados = campos.getAll('responsaveis');
        dados.salvarDemanda({
          eventoId: d.eventoId,
          tarefa: texto(campos, 'tarefa'),
          responsaveis: marcados.includes('equipe') ? ['equipe'] : marcados.map(Number),
          prazo: campos.get('prazo'),
          lembretes: [...new Set(campos.getAll('lembretes').filter(Boolean).map(Number))].sort((a, b) => b - a),
          observacoes: texto(campos, 'observacoes'),
        }, d.id);
        recado('Demanda salva.');
      },
    });
  },

  excluirDemanda: ({ id }) => confirmar('Excluir demanda?', 'Esta ação não pode ser desfeita.', 'Excluir', () => {
    dados.excluirDemanda(Number(id));
    recado('Demanda excluída.');
  }),

  editarEvento({ id }) {
    const e = dados.evento(Number(id)) ?? { datas: [''] };
    const campo = (nome, rotulo, extra) => html`<label>${rotulo} <input name="${nome}" value="${e[nome]}" ${extra}></label>`;
    const numero = html`type="number" min="0" inputmode="numeric"`;
    abrirJanela({
      titulo: e.id ? 'Editar evento' : 'Novo evento',
      corpo: html`
        ${campo('nome', 'Nome do evento', html`required pattern=".*\\S.*"`)}
        <fieldset class="datas"><legend>Data</legend>
          ${e.datas.map((data, i) => campoData(data, i === 0))}
          <button type="button" data-acao="outraData">${icone('mais')}Outro dia</button>
        </fieldset>
        ${campo('horario', 'Horário')}
        ${campo('local', 'Local')}
        ${campo('unidade', 'Unidade')}
        ${campo('diretor', 'Direção da unidade')}
        ${campo('publico', 'Público-alvo / segmento')}
        <div class="dupla">${campo('alunos', 'Alunos', numero)}${campo('demais', 'Demais', numero)}</div>`,
      rodape: html`${e.id && dados.podeExcluirEvento() && botaoExcluir('excluirEvento', e.id)}${SALVAR}`,
      aoSalvar(campos) {
        const valores = Object.fromEntries(
          ['nome', 'horario', 'local', 'unidade', 'diretor', 'publico'].map(nome => [nome, texto(campos, nome)]));
        const novo = dados.salvarEvento({
          ...valores,
          datas: [...new Set(campos.getAll('datas').filter(Boolean))].sort(),
          alunos: Number(campos.get('alunos')),
          demais: Number(campos.get('demais')),
        }, e.id);
        location.hash = `#/evento/${novo}`;
        recado('Evento salvo.');
      },
    });
  },

  excluirEvento: ({ id }) => confirmar('Excluir evento?', 'Todas as demandas dele também serão excluídas. Esta ação não pode ser desfeita.', 'Excluir', () => {
    dados.excluirEvento(Number(id));
    location.hash = '#/eventos';
    recado('Evento excluído.');
  }),

  escolherCopia({ id }) {
    const outros = dados.eventos().filter(e => e.id !== Number(id));
    if (!outros.length) return recado('Ainda não há outro evento para copiar.');
    abrirJanela({
      titulo: 'Copiar lista de outro evento',
      corpo: html`
        <p class="ajuda">As demandas chegam sem responsável e sem prazo, para você ajustar. O outro evento não muda.</p>
        <label>Copiar de <select name="origem">${outros.map(e => html`<option value="${e.id}">${e.nome}</option>`)}</select></label>`,
      rodape: html`<button class="principal">Copiar</button>`,
      aoSalvar(campos) {
        dados.copiarDemandas(Number(campos.get('origem')), Number(id));
        recado('Lista copiada.');
      },
    });
  },

  async ativarNotificacoes() {
    janela.close();
    if (!('Notification' in window)) return recado('Abra pelo ícone do aplicativo para ativar as notificações.');
    if (await Notification.requestPermission() !== 'granted') return recado('As notificações estão bloqueadas nos ajustes do celular.');
    desenhar();
    acoes.testarNotificacao();
  },

  testarNotificacao() {
    janela.close();
    notificar('Exemplo de aviso', 'Nova demanda para você: Alugar 20 mesas');
  },
};

// ---------- Avisos na tela e no celular ----------

function recado(mensagem, desfazer) {
  recado.desfazer = desfazer;
  $('#recado').innerHTML = html`<span>${mensagem}</span>${desfazer && html`<button data-acao="desfazer">Desfazer</button>`}`;
  $('#recado').classList.add('visivel');
  clearTimeout(recado.tempo);
  recado.tempo = setTimeout(esconderRecado, desfazer ? 6000 : 3000);
}

const esconderRecado = () => $('#recado').classList.remove('visivel');

const notificacoesAtivas = () => 'Notification' in window && Notification.permission === 'granted';

async function notificar(titulo, corpo) {
  const registro = await navigator.serviceWorker.ready;
  registro.showNotification(titulo, { body: corpo, icon: 'icones/icone-192.png' });
}

// Na demonstração o lembrete aparece ao abrir o app; com o servidor, chegará com ele fechado.
function lembrarPrazos() {
  if (!dados.usuario() || !notificacoesAtivas()) return;
  const tarefas = lista => lista.map(d => d.tarefa).join(', ');
  const alertas = dados.demandasComAlerta();
  const esgotadas = alertas.filter(dados.esgotou);
  const lembretes = alertas.filter(dados.lembraHoje);
  const abertas = alertas.filter(dados.emAberto);
  if (abertas.length) notificar('Demandas sem responsável', tarefas(abertas));
  if (lembretes.length) notificar('Lembrete de prazo', tarefas(lembretes));
  if (esgotadas.length) notificar('Prazo esgotado e ainda não feito', tarefas(esgotadas));
}

// ---------- Início ----------

document.addEventListener('click', e => {
  const alvo = e.target.closest('[data-acao]');
  if (alvo) acoes[alvo.dataset.acao](alvo.dataset, alvo);
});

// Tocar fora fecha a janela, a não ser que haja algo digitado.
janela.addEventListener('input', () => janela.mudou = true);
janela.addEventListener('click', e => {
  if (e.target === janela && !janela.mudou) janela.close();
});

window.addEventListener('hashchange', () => {
  filtro = 'todas';
  desenhar();
  scrollTo(0, 0);
});

navigator.serviceWorker?.register('sw.js');
desenhar();
lembrarPrazos();
