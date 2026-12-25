import * as dados from './dados.js';
import { dataCompleta, dataCurta, hoje, momento } from './datas.js';

const $ = seletor => document.querySelector(seletor);
const janela = $('#janela');
const caixa = $('#recado');

// ---------- HTML seguro: todo valor é tratado, menos o que já veio de html`` ----------

class Html extends String {}

const seguro = v => {
  if (v instanceof Html) return v;
  if (Array.isArray(v)) return v.map(seguro).join('');
  if (v === null || v === undefined || v === false) return '';
  return String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
};

const html = (partes, ...valores) => new Html(String.raw({ raw: partes }, ...valores.map(seguro)));

// ---------- Pedaços de tela ----------

const vazio = texto => html`<p class="vazio">${texto}</p>`;

function linhaDemanda(d, mostrarEvento) {
  const alerta = dados.alertaDePrazo(d);
  const feito = d.status === 'feito';
  return html`
    <li class="demanda ${d.status} ${dados.emAberto(d) && 'aberta'} ${alerta?.tipo}">
      <button class="check" data-acao="marcar" data-id="${d.id}" ${!dados.podeMarcar(d) && html`disabled`}
        aria-label="${feito ? 'Desmarcar' : 'Marcar como feito'}: ${d.tarefa}">${feito && '✓'}</button>
      <button class="corpo" data-acao="abrirDemanda" data-id="${d.id}">
        <strong>${d.tarefa}</strong>
        <span class="detalhe">${mostrarEvento && `${dados.evento(d.eventoId).nome} · `}${dados.nomes(d.responsaveis)}${d.prazo && ` · até ${dataCurta(d.prazo)}`}</span>
        <span class="etiquetas">
          <span class="etiqueta ${d.status}">${dados.STATUS[d.status]}</span>
          ${dados.emAberto(d) && html`<span class="etiqueta aberta">Definir responsável</span>`}
          ${alerta && html`<span class="etiqueta ${alerta.tipo}">${alerta.texto}</span>`}
        </span>
        ${d.status === 'andamento' && d.andamento && html`<span class="nota">${d.andamento}</span>`}
        ${d.observacoes && html`<span class="obs">${d.observacoes}</span>`}
      </button>
    </li>`;
}

const listaDemandas = (lista, mostrarEvento = false) =>
  html`<ul class="lista">${lista.map(d => linhaDemanda(d, mostrarEvento))}</ul>`;

function progresso(eventoId) {
  const lista = dados.demandasDoEvento(eventoId);
  const feitas = lista.filter(d => d.status === 'feito').length;
  const abertas = lista.filter(dados.emAberto).length;
  return html`
    <progress value="${feitas}" max="${lista.length || 1}"></progress>
    <span class="detalhe">${lista.length ? `${feitas} de ${lista.length} feitas` : 'Nenhuma demanda ainda'}${abertas > 0 && html` · <mark>${abertas} sem responsável</mark>`}</span>`;
}

const camposDeAcesso = (tipoSenha, regra) => html`
  <label>Usuário <input name="usuario" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>
  <label>Senha <input name="senha" type="password" autocomplete="${tipoSenha}" required ${regra}></label>`;

const datasDoEvento = e => e.datas.map(dataCurta).join(', ');

// ---------- Instalação no celular ----------

let instalador = null; // o Chrome entrega aqui o pedido de instalação

const instalado = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;

function convite() {
  if (instalado()) return '';
  if (instalador) return html`<button class="principal" data-acao="instalar">Instalar no celular</button>`;
  return html`<p class="cartao"><strong>Use como aplicativo</strong>
    <span>iPhone: no Safari, toque em Compartilhar e em “Adicionar à Tela de Início”.</span>
    <span>Android: no Chrome, toque em ⋮ e em “Instalar app”.</span></p>`;
}

// ---------- Telas ----------

const telas = {
  entrar: () => ({
    titulo: 'Checklist Eventos Sartre',
    corpo: html`
      <h2>Entrar</h2>
      <form data-envio="entrar">
        ${camposDeAcesso('current-password')}
        <button class="principal">Entrar</button>
      </form>
      <p class="ajuda">Primeiro acesso ou esqueceu a senha? Peça um convite à coordenação.</p>
      ${convite()}`,
  }),

  convite: codigo => ({
    titulo: 'Checklist Eventos Sartre',
    corpo: html`
      <h2>Crie seu acesso</h2>
      <form data-envio="aceitarConvite">
        <input type="hidden" name="codigo" value="${codigo}">
        ${camposDeAcesso('new-password', html`minlength="10" maxlength="72"`)}
        <p class="ajuda">Use pelo menos 10 caracteres e não repita a senha de outro lugar.</p>
        <button class="principal">Criar e entrar</button>
      </form>`,
  }),

  conta() {
    const eu = dados.usuario();
    return {
      titulo: 'Minha conta',
      corpo: html`
        <section class="cartao">
          <strong>${eu.nome}</strong>
          ${eu.coordena && html`<span class="detalhe">Coordenação</span>`}
          <button data-acao="sair">Sair deste aparelho</button>
        </section>
        ${convite()}
        ${eu.coordena && html`
          <h2>Equipe</h2>
          <button class="principal" data-acao="convidar">+ Convidar pessoa</button>
          ${dados.equipe().map(p => html`
            <section class="cartao">
              <strong>${p.nome}</strong>
              <span class="detalhe">${p.entrou ? 'Já tem acesso' : 'Convite ainda não usado'}</span>
              ${!p.coordena && html`<div class="botoes">
                <button data-acao="novoConvite" data-id="${p.id}">${p.entrou ? 'Trocar senha' : 'Novo convite'}</button>
                <button class="perigo" data-acao="removerPessoa" data-id="${p.id}">Remover</button>
              </div>`}
            </section>`)}`}`,
    };
  },

  minhas() {
    const lista = dados.minhasDemandas();
    const abertas = lista.filter(d => d.status !== 'feito');
    const feitas = lista.filter(d => d.status === 'feito');
    return {
      titulo: 'Minhas demandas',
      corpo: html`
        ${abertas.length ? listaDemandas(abertas, true) : vazio('Tudo em dia! Você não tem demandas abertas.')}
        ${feitas.length > 0 && html`<details><summary>Feitas (${feitas.length})</summary>${listaDemandas(feitas, true)}</details>`}`,
    };
  },

  eventos() {
    const lista = dados.eventos();
    const passou = e => e.datas.at(-1) < hoje();
    const cartao = e => html`
      <a class="cartao" href="#/evento/${e.id}">
        <strong>${e.nome}</strong>
        <span class="detalhe">${datasDoEvento(e)}${e.local && ` · ${e.local}`}</span>
        ${progresso(e.id)}
      </a>`;
    const proximos = lista.filter(e => !passou(e));
    const passados = lista.filter(passou);
    return {
      titulo: 'Eventos',
      corpo: html`
        <button class="principal" data-acao="editarEvento">+ Novo evento</button>
        ${proximos.length ? proximos.map(cartao) : vazio('Nenhum evento por vir.')}
        ${passados.length > 0 && html`<details><summary>Já realizados (${passados.length})</summary>${passados.map(cartao)}</details>`}`,
    };
  },

  evento(id) {
    const e = dados.evento(Number(id));
    if (!e) return { titulo: 'Evento', voltar: true, corpo: vazio('Este evento não existe mais.') };
    const lista = dados.demandasDoEvento(e.id);
    const campo = (nome, valor) => valor && html`<div><dt>${nome}</dt><dd>${valor}</dd></div>`;
    return {
      titulo: e.nome,
      voltar: true,
      corpo: html`
        <section class="cartao">
          <dl>
            ${campo('Data', e.datas.map(dataCompleta).join(', '))}
            ${campo('Horário', e.horario)}
            ${campo('Local', e.local)}
            ${campo('Unidade', e.unidade)}
            ${campo('Direção', e.diretor)}
            ${campo('Público', e.publico)}
            ${campo('Participantes', e.alunos + e.demais > 0 && `${e.alunos} alunos + ${e.demais} demais = ${e.alunos + e.demais}`)}
          </dl>
          ${progresso(e.id)}
          <div class="botoes nao-imprime">
            <button data-acao="editarEvento" data-id="${e.id}">Editar</button>
            <button data-acao="imprimir">Imprimir</button>
            <button data-acao="escolherCopia" data-id="${e.id}">Copiar lista</button>
          </div>
        </section>
        <button class="principal nao-imprime" data-acao="editarDemanda" data-evento="${e.id}">+ Nova demanda</button>
        <div class="nao-imprime">${lista.length ? listaDemandas(lista) : vazio('Adicione a primeira demanda deste evento.')}</div>
        <table class="so-imprime">
          <tr><th>Responsável</th><th>Providenciar</th><th>Prazo</th><th>Observações</th><th>Status</th></tr>
          ${lista.map(d => html`<tr class="${dados.emAberto(d) && 'aberta'}">
            <td>${dados.nomes(d.responsaveis)}</td><td>${d.tarefa}</td><td>${d.prazo && dataCurta(d.prazo)}</td>
            <td>${d.observacoes}</td><td>${dados.STATUS[d.status]}${d.status === 'andamento' && d.andamento && `: ${d.andamento}`}</td>
          </tr>`)}
        </table>`,
    };
  },

  avisos() {
    const alertas = dados.demandasComAlerta();
    const esgotadas = alertas.filter(dados.esgotou);
    const proximas = alertas.filter(d => dados.alertaDePrazo(d)?.tipo === 'proxima');
    const abertas = alertas.filter(d => !dados.alertaDePrazo(d));
    const avisos = dados.avisos();
    const corpo = html`
      ${!notificacoesAtivas() && html`<button class="principal" data-acao="ativarNotificacoes">Ativar notificações neste celular</button>`}
      ${esgotadas.length > 0 && html`<h2 class="urgente">⚠ Prazo esgotado</h2>${listaDemandas(esgotadas, true)}`}
      <h2>Prazos chegando</h2>
      ${proximas.length ? listaDemandas(proximas, true) : vazio('Nenhum prazo chegando.')}
      ${abertas.length > 0 && html`<h2>Em aberto: definir responsável</h2>${listaDemandas(abertas, true)}`}
      <h2>Novidades</h2>
      ${avisos.length ? avisos.map(a => html`
        <button class="cartao aviso ${!a.lido && 'novo'}" data-acao="abrirDemanda" data-id="${a.demandaId}">
          <span>${a.texto}</span>
          <span class="detalhe">${dados.evento(a.eventoId).nome} · ${momento(a.quando)}</span>
        </button>`) : vazio('Nenhuma novidade por enquanto.')}`;
    return { titulo: 'Avisos', corpo };
  },
};

function telaAtual() {
  const [nome, id] = location.hash.slice(2).split('/');
  if (nome === 'convite') return [nome, id];
  if (!dados.usuario()) return ['entrar'];
  return Object.hasOwn(telas, nome) && nome !== 'entrar' ? [nome, id] : ['minhas'];
}

function desenhar() {
  const [rota, id] = telaAtual();
  const pessoa = rota === 'convite' ? null : dados.usuario();
  const { titulo, corpo, voltar } = telas[rota](id);

  $('#topo').innerHTML = html`
    <div class="barra">
      ${voltar && html`<a href="#/eventos" aria-label="Voltar aos eventos">‹</a>`}
      <h1>${titulo}</h1>
      ${pessoa && html`<a class="conta" href="#/conta" aria-label="Minha conta: ${pessoa.nome}">${pessoa.nome.split(' ')[0]}</a>`}
    </div>`;
  $('#tela').innerHTML = corpo;

  const total = pessoa ? dados.totalDeAvisos() : 0;
  const item = (destino, icone, texto, ativo) =>
    html`<a href="#/${destino}" ${ativo && html`aria-current="page"`}><span>${icone}</span>${texto}</a>`;
  $('#menu').hidden = !pessoa;
  $('#menu').innerHTML = html`
    ${item('minhas', '☑', 'Minhas', rota === 'minhas')}
    ${item('eventos', '▦', 'Eventos', rota.startsWith('evento'))}
    ${item('avisos', '◉', html`Avisos${total > 0 && html` <b>${total}</b>`}`, rota === 'avisos')}`;
}

// ---------- Janelas ----------

function abrirJanela(conteudo, aoSalvar) {
  janela.innerHTML = html`<form>${conteudo}</form>`;
  janela.firstElementChild.onsubmit = e => {
    e.preventDefault();
    const campos = new FormData(e.target);
    executar(async () => {
      await aoSalvar(campos);
      janela.close();
    }, e.submitter);
  };
  if (!janela.open) janela.showModal();
  janela.scrollTop = 0;
}

const rodape = excluir => html`
  <div class="botoes">
    <button class="principal">Salvar</button>
    <button type="button" data-acao="fechar">Cancelar</button>
    ${excluir}
  </div>`;

const texto = (campos, nome) => (campos.get(nome) ?? '').trim();

const campoData = (valor = '', obrigatorio = false) =>
  html`<input type="date" name="datas" value="${valor}" aria-label="Data" ${obrigatorio && html`required`}>`;

function mostrarConvite(nome, link) {
  abrirJanela(html`
    <h2>Convite de ${nome}</h2>
    <p class="ajuda">Envie só para essa pessoa. O link funciona uma única vez e vale por 7 dias.</p>
    <label>Link <input name="link" readonly value="${link}"></label>
    <div class="botoes">
      <button type="button" class="principal" data-acao="copiarConvite">Copiar link</button>
      <button type="button" data-acao="fechar">Fechar</button>
    </div>`);
}

const acoes = {
  async instalar() {
    await instalador.prompt();
    instalador = null;
  },

  async sair() {
    await dados.sair();
    location.hash = '';
  },

  convidar() {
    abrirJanela(html`
      <h2>Convidar pessoa</h2>
      <label>Nome <input name="nome" maxlength="60" required pattern=".*\\S.*"></label>
      <div class="botoes"><button class="principal">Criar convite</button><button type="button" data-acao="fechar">Cancelar</button></div>`,
    async campos => {
      const { link } = await dados.convidar(texto(campos, 'nome'));
      setTimeout(() => mostrarConvite(texto(campos, 'nome'), link));
    });
  },

  async novoConvite({ id }) {
    const { nome } = dados.pessoa(Number(id));
    const { link } = await dados.novoConvite(id);
    mostrarConvite(nome, link);
  },

  async copiarConvite(_, botao) {
    await navigator.clipboard.writeText(botao.form.link.value);
    recado('Link copiado. Envie só para essa pessoa.');
  },

  async removerPessoa({ id }) {
    const { nome } = dados.pessoa(Number(id));
    if (!confirm(`Remover ${nome}? O acesso acaba na hora e as demandas não feitas ficam em aberto.`)) return;
    await dados.removerPessoa(id);
  },

  fechar: () => janela.close(),
  imprimir: () => window.print(),
  outraData: (_, botao) => botao.insertAdjacentHTML('beforebegin', campoData()),

  async marcar({ id }) {
    const d = dados.demanda(Number(id));
    const status = d.status === 'feito' ? 'pendente' : 'feito';
    await dados.salvarDemanda({ status }, d);
    recado(status === 'feito' ? 'Feito! A equipe foi avisada.' : 'Demanda reaberta.');
  },

  abrirDemanda({ id }) {
    const d = dados.demanda(Number(id));
    const pode = dados.podeMarcar(d);
    abrirJanela(html`
      <h2>${d.tarefa}</h2>
      <p class="ajuda">${dados.evento(d.eventoId).nome} · ${dados.nomes(d.responsaveis)}${d.prazo && ` · até ${dataCompleta(d.prazo)}`}<br>${dados.textoDosLembretes(d)}</p>
      <fieldset class="status" ${!pode && html`disabled`}>
        <legend>Status</legend>
        ${Object.entries(dados.STATUS).map(([valor, nome]) => html`
          <label class="${valor}"><input type="radio" name="status" value="${valor}" ${d.status === valor && html`checked`}>${nome}</label>`)}
      </fieldset>
      ${!pode && html`<p class="ajuda">${dados.emAberto(d) ? 'Demanda em aberto: toque em “Editar demanda” para definir o responsável.' : 'Só quem é responsável muda o status.'}</p>`}
      <label>Em que pé está?
        <input name="andamento" value="${d.andamento}" placeholder="Ex.: em contato com o fornecedor" ${!pode && html`disabled`}></label>
      <label>Observações
        <textarea name="observacoes" rows="4" placeholder="Ex.: alguém na unidade para receber no dia…">${d.observacoes}</textarea></label>
      ${rodape(html`<button type="button" data-acao="editarDemanda" data-id="${d.id}">Editar demanda</button>`)}
      <details><summary>Histórico</summary>
        <ul class="historico">${d.historico.map(h => html`<li>${momento(h.quando)} · ${dados.pessoa(h.quem).nome} ${h.texto}</li>`)}</ul>
      </details>`,
    async campos => {
      const mudancas = { observacoes: texto(campos, 'observacoes') };
      if (pode) Object.assign(mudancas, { status: campos.get('status'), andamento: texto(campos, 'andamento') });
      await dados.salvarDemanda(mudancas, d);
      recado('Salvo.');
    });
  },

  editarDemanda({ id, evento }) {
    const d = dados.demanda(Number(id)) ?? { eventoId: Number(evento), tarefa: '', responsaveis: [], prazo: '', observacoes: '', lembretes: dados.LEMBRETE_PADRAO };
    const outroLembrete = d.lembretes.find(dias => !dados.OPCOES_DE_LEMBRETE.includes(dias));
    const opcoes = [{ id: 'equipe', nome: 'Equipe toda' }, ...dados.equipe()];
    abrirJanela(html`
      <h2>${d.id ? 'Editar demanda' : 'Nova demanda'}</h2>
      <label>O que precisa ser feito?
        <input name="tarefa" value="${d.tarefa}" placeholder="Ex.: alugar 20 mesas" required pattern=".*\\S.*"></label>
      <fieldset class="opcoes"><legend>Responsáveis</legend>
        ${opcoes.map(p => html`<label><input type="checkbox" name="responsaveis" value="${p.id}" ${d.responsaveis.includes(p.id) && html`checked`}>${p.nome}</label>`)}
      </fieldset>
      <label>Prazo <input type="date" name="prazo" value="${d.prazo}"></label>
      <p class="ajuda">Evento: ${dados.evento(d.eventoId).datas.map(dataCompleta).join(', ')}. Sem prazo, vale o primeiro dia do evento.</p>
      <fieldset class="opcoes"><legend>Lembrar o responsável</legend>
        ${dados.OPCOES_DE_LEMBRETE.map(dias => html`<label><input type="checkbox" name="lembretes" value="${dias}" ${d.lembretes.includes(dias) && html`checked`}>${dias === 1 ? 'Na véspera' : `${dias} dias antes`}</label>`)}
      </fieldset>
      <label>Outro lembrete (dias antes)
        <input type="number" name="lembretes" min="1" max="365" inputmode="numeric" value="${outroLembrete}" placeholder="Ex.: 10"></label>
      <label>Observações <textarea name="observacoes" rows="4">${d.observacoes}</textarea></label>
      ${rodape(d.id && dados.podeExcluirDemanda(d) && html`<button type="button" class="perigo" data-acao="excluirDemanda" data-id="${d.id}">Excluir</button>`)}`,
    async campos => {
      const marcados = campos.getAll('responsaveis');
      await dados.salvarDemanda({
        eventoId: d.eventoId,
        tarefa: texto(campos, 'tarefa'),
        responsaveis: marcados.includes('equipe') ? ['equipe'] : marcados.map(Number),
        prazo: campos.get('prazo'),
        lembretes: [...new Set(campos.getAll('lembretes').filter(Boolean).map(Number))].sort((a, b) => b - a),
        observacoes: texto(campos, 'observacoes'),
      }, d);
      recado('Demanda salva.');
    });
  },

  async excluirDemanda({ id }) {
    if (!confirm('Excluir esta demanda?')) return;
    await dados.excluirDemanda(id);
    janela.close();
  },

  editarEvento({ id }) {
    const e = dados.evento(Number(id)) ?? { datas: [''] };
    const campo = (nome, rotulo, extra) => html`<label>${rotulo} <input name="${nome}" value="${e[nome]}" ${extra}></label>`;
    const numero = html`type="number" min="0" inputmode="numeric"`;
    abrirJanela(html`
      <h2>${e.id ? 'Editar evento' : 'Novo evento'}</h2>
      ${campo('nome', 'Nome do evento', html`required pattern=".*\\S.*"`)}
      <fieldset class="datas"><legend>Data</legend>
        ${e.datas.map((data, i) => campoData(data, i === 0))}
        <button type="button" data-acao="outraData">+ Outro dia</button>
      </fieldset>
      ${campo('horario', 'Horário')}
      ${campo('local', 'Local')}
      ${campo('unidade', 'Unidade')}
      ${campo('diretor', 'Direção da unidade')}
      ${campo('publico', 'Público-alvo / segmento')}
      <div class="dupla">${campo('alunos', 'Alunos', numero)}${campo('demais', 'Demais', numero)}</div>
      ${rodape(e.id && dados.podeExcluirEvento() && html`<button type="button" class="perigo" data-acao="excluirEvento" data-id="${e.id}">Excluir</button>`)}`,
    async campos => {
      const valores = Object.fromEntries(
        ['nome', 'horario', 'local', 'unidade', 'diretor', 'publico'].map(nome => [nome, texto(campos, nome)]));
      const { id: salvo } = await dados.salvarEvento({
        ...valores,
        datas: [...new Set(campos.getAll('datas').filter(Boolean))].sort(),
        alunos: Number(campos.get('alunos')),
        demais: Number(campos.get('demais')),
      }, e.id);
      location.hash = `#/evento/${salvo}`;
      recado('Evento salvo.');
    });
  },

  async excluirEvento({ id }) {
    if (!confirm('Excluir este evento e todas as demandas dele?')) return;
    await dados.excluirEvento(id);
    janela.close();
    location.hash = '#/eventos';
  },

  escolherCopia({ id }) {
    const outros = dados.eventos().filter(e => e.id !== Number(id));
    if (!outros.length) return recado('Ainda não há outro evento para copiar.');
    abrirJanela(html`
      <h2>Copiar lista de outro evento</h2>
      <p class="ajuda">As demandas chegam sem responsável e sem prazo, para você ajustar. O outro evento não muda.</p>
      <label>Copiar de <select name="origem">${outros.map(e => html`<option value="${e.id}">${e.nome}</option>`)}</select></label>
      <div class="botoes"><button class="principal">Copiar</button><button type="button" data-acao="fechar">Cancelar</button></div>`,
    async campos => {
      await dados.copiarDemandas(Number(campos.get('origem')), id);
      recado('Lista copiada.');
    });
  },

  async ativarNotificacoes() {
    if (!('Notification' in window)) return recado('No iPhone, instale o app na Tela de Início e tente de novo.');
    if (await Notification.requestPermission() !== 'granted') return recado('As notificações estão bloqueadas nos ajustes do celular.');
    await dados.receberNotificacoes();
    recado('Pronto! Este celular vai receber os avisos.');
  },
};

// Formulários que ficam na própria tela.
const envios = {
  entrar: campos => dados.entrar(campos.get('usuario'), campos.get('senha')),
  async aceitarConvite(campos) {
    await dados.aceitarConvite(campos.get('codigo'), campos.get('usuario'), campos.get('senha'));
    history.replaceState(null, '', '#/minhas');
  },
};

// ---------- Avisos na tela ----------

function recado(mensagem) {
  caixa.textContent = mensagem;
  // Uma janela aberta cobre a página: o recado precisa aparecer dentro dela.
  (janela.open ? janela : document.body).append(caixa);
  caixa.classList.add('visivel');
  clearTimeout(recado.tempo);
  recado.tempo = setTimeout(() => caixa.classList.remove('visivel'), 4000);
}

janela.addEventListener('close', () => document.body.append(caixa));

const notificacoesAtivas = () => 'Notification' in window && Notification.permission === 'granted';

// ---------- Início ----------

// Todo pedido passa por aqui: evita toque duplo, mostra o erro e redesenha.
async function executar(tarefa, botao) {
  const estavaDentro = dados.usuario();
  if (botao) botao.disabled = true;
  try {
    await tarefa();
    desenhar();
  } catch (erro) {
    recado(erro.message);
    if (estavaDentro && !dados.usuario()) {
      janela.close();
      desenhar();
    }
  } finally {
    if (botao) botao.disabled = false;
  }
}

document.addEventListener('click', e => {
  const alvo = e.target.closest('[data-acao]');
  if (!alvo) return;
  const resultado = acoes[alvo.dataset.acao](alvo.dataset, alvo);
  if (resultado instanceof Promise) executar(() => resultado, alvo);
});

document.addEventListener('submit', e => {
  const envio = envios[e.target.dataset.envio];
  if (!envio) return;
  e.preventDefault();
  executar(async () => {
    await envio(new FormData(e.target));
    religarNotificacoes();
  }, e.submitter);
});

window.addEventListener('hashchange', () => {
  desenhar();
  scrollTo(0, 0);
  lerAvisos();
});

window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  instalador = e;
});

// Ao abrir a tela de avisos, eles passam a contar como lidos na próxima atualização.
function lerAvisos() {
  if (telaAtual()[0] === 'avisos' && dados.temAvisoNovo()) dados.marcarAvisosComoLidos().catch(() => {});
}

const religarNotificacoes = () => {
  if (dados.usuario() && notificacoesAtivas()) dados.receberNotificacoes().catch(() => {});
};

// Busca novidades ao voltar para o app e a cada 20 segundos, só com ele na tela.
async function sincronizar() {
  if (document.hidden || !dados.usuario()) return;
  try {
    if (await dados.atualizar()) desenhar();
  } catch {
    if (!dados.usuario()) desenhar();
  }
}

document.addEventListener('visibilitychange', sincronizar);
setInterval(sincronizar, 20000);

navigator.serviceWorker?.register('sw.js');
try {
  await dados.atualizar();
} catch (erro) {
  if (erro.message.startsWith('Sem conexão')) recado(erro.message);
}
desenhar();
religarNotificacoes();
lerAvisos();
