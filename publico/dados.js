// Guarda em memória o que veio do servidor e envia as mudanças.
// Quem decide se algo é permitido é sempre o servidor; aqui só escondemos o que não se aplica.
import { diasAte } from './datas.js';

export const STATUS = { pendente: 'Pendente', andamento: 'Em andamento', feito: 'Feito' };

// Dias antes do prazo em que o responsável pode ser lembrado.
export const OPCOES_DE_LEMBRETE = [15, 7, 3, 1];
export const LEMBRETE_PADRAO = [1];

let dados = null;
let versao = '';

// ---------- Conversa com o servidor ----------

async function pedir(metodo, caminho, corpo = {}) {
  const opcoes = { method: metodo, headers: { 'If-None-Match': versao } };
  if (metodo !== 'GET') {
    opcoes.headers = { 'Content-Type': 'application/json' };
    opcoes.body = JSON.stringify(corpo);
  }
  const resposta = await fetch(`api/${caminho}`, opcoes).catch(() => {
    throw new Error('Sem conexão. Verifique a internet e tente de novo.');
  });
  if (resposta.status === 304) return null;
  const conteudo = await resposta.json().catch(() => ({ erro: 'O servidor não respondeu. Tente de novo.' }));
  if (resposta.status === 401) esquecer();
  if (conteudo.erro) throw new Error(conteudo.erro);
  if (caminho === 'estado') versao = resposta.headers.get('ETag');
  return conteudo;
}

const esquecer = () => { dados = null; versao = ''; };

/** Busca as novidades. Devolve se algo mudou. */
export async function atualizar() {
  const novidades = await pedir('GET', 'estado');
  if (novidades) dados = novidades;
  return novidades !== null;
}

async function enviar(metodo, caminho, corpo) {
  const resposta = await pedir(metodo, caminho, corpo);
  await atualizar();
  return resposta;
}

// ---------- Pessoas ----------

export const entrar = (usuario, senha) => enviar('POST', 'entrar', { usuario, senha });
export const aceitarConvite = (codigo, usuario, senha) => enviar('POST', 'convite', { codigo, usuario, senha });
export const sair = () => pedir('POST', 'sair').then(esquecer);

export const pessoa = id => dados.pessoas.find(p => p.id === id);
export const usuario = () => dados && pessoa(dados.eu);
export const equipe = () => dados.pessoas.filter(p => p.ativo);

export const convidar = nome => enviar('POST', 'pessoas', { nome });
export const novoConvite = id => enviar('POST', `pessoas/${id}/convite`);
export const removerPessoa = id => enviar('DELETE', `pessoas/${id}`);

export const nomes = responsaveis =>
  responsaveis.map(id => id === 'equipe' ? 'Equipe' : pessoa(id).nome).join(' e ') || 'Em aberto';

export const emAberto = d => !d.responsaveis.length && d.status !== 'feito';
export const podeMarcar = d => d.responsaveis.includes('equipe') || d.responsaveis.includes(dados.eu);
export const podeExcluirEvento = () => usuario().coordena;
export const podeExcluirDemanda = d => usuario().coordena || d.criadoPor === dados.eu;

// ---------- Eventos ----------

export const eventos = () => dados.eventos.toSorted((a, b) => a.datas[0].localeCompare(b.datas[0]));
export const evento = id => dados.eventos.find(e => e.id === id);

export const salvarEvento = (campos, id) =>
  id ? enviar('PUT', `eventos/${id}`, campos) : enviar('POST', 'eventos', campos);
export const excluirEvento = id => enviar('DELETE', `eventos/${id}`);
export const copiarDemandas = (origem, destino) => enviar('POST', `eventos/${destino}/copiar`, { origem });

// ---------- Demandas ----------

const porPrazo = (a, b) =>
  (a.status === 'feito') - (b.status === 'feito') || prazoDe(a).localeCompare(prazoDe(b));

export const demanda = id => dados.demandas.find(d => d.id === id);
export const demandasDoEvento = id => dados.demandas.filter(d => d.eventoId === id).sort(porPrazo);
export const minhasDemandas = () => dados.demandas.filter(podeMarcar).sort(porPrazo);

/** Envia só o que a pessoa mudou em relação ao que ela viu, para não desfazer o trabalho de outra. */
export function salvarDemanda(campos, antes) {
  if (!antes.id) return enviar('POST', 'demandas', campos);
  const igual = ([campo, valor]) => JSON.stringify(valor) === JSON.stringify(antes[campo]);
  const mudancas = Object.fromEntries(Object.entries(campos).filter(par => !igual(par)));
  return enviar('PUT', `demandas/${antes.id}`, mudancas);
}

export const excluirDemanda = id => enviar('DELETE', `demandas/${id}`);

// ---------- Prazos e avisos ----------

// Sem prazo próprio, vale o primeiro dia do evento.
const prazoDe = d => d.prazo || evento(d.eventoId).datas[0];

// Devolve { tipo, texto } ou null quando não há o que alertar.
export function alertaDePrazo(d) {
  if (d.status === 'feito') return null;
  const dias = diasAte(prazoDe(d));
  const eventoComecou = diasAte(evento(d.eventoId).datas[0]) <= 0;

  if (dias <= 0 && eventoComecou) return { tipo: 'esgotada', texto: 'Prazo esgotado: o evento já começou!' };
  if (dias < 0) return { tipo: 'esgotada', texto: `Prazo esgotado há ${contarDias(-dias)}` };
  if (dias === 0) return { tipo: 'esgotada', texto: 'O prazo se esgota hoje!' };
  if (dias <= Math.max(...d.lembretes)) return { tipo: 'proxima', texto: `Vence em ${contarDias(dias)}` };
  return null;
}

const contarDias = n => n === 1 ? '1 dia' : `${n} dias`;

export const textoDosLembretes = d =>
  d.lembretes.length ? `Lembretes: ${d.lembretes.map(contarDias).join(', ')} antes` : 'Sem lembretes antes do prazo';

export const esgotou = d => alertaDePrazo(d)?.tipo === 'esgotada';

// A coordenação acompanha os prazos de todos e o que está sem responsável.
export const demandasComAlerta = () => usuario().coordena
  ? dados.demandas.filter(d => alertaDePrazo(d) || emAberto(d)).sort(porPrazo)
  : minhasDemandas().filter(alertaDePrazo);

export const avisos = () => dados.avisos;
export const temAvisoNovo = () => dados.avisos.some(a => !a.lido);
export const totalDeAvisos = () => dados.avisos.filter(a => !a.lido).length + demandasComAlerta().length;
export const marcarAvisosComoLidos = () => enviar('POST', 'avisos/lidos');

/** Liga este celular às notificações da pessoa. */
export async function receberNotificacoes() {
  const registro = await navigator.serviceWorker.ready;
  const chave = Uint8Array.from(atob(dados.chavePush.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt());
  const inscricao = await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chave });
  await pedir('POST', 'inscricoes', inscricao.toJSON());
}
