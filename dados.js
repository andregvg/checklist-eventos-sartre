// Única parte que sabe onde os dados ficam. Na demonstração, no próprio aparelho;
// na versão final, estas funções passam a chamar o servidor.
import { diasAte } from './datas.js';
import { pessoas, dadosDeExemplo } from './exemplo.js';

const CHAVE = 'checklist-eventos-sartre';
const CHAVE_USUARIO = 'checklist-eventos-sartre-usuario';

// Dias antes do prazo em que o responsável pode ser lembrado.
export const OPCOES_DE_LEMBRETE = [15, 7, 3, 1];
export const LEMBRETE_PADRAO = [1];

export const STATUS = { pendente: 'Pendente', andamento: 'Em andamento', feito: 'Feito' };
export { pessoas };

let dados = JSON.parse(localStorage.getItem(CHAVE)) ?? dadosDeExemplo();

const gravar = () => localStorage.setItem(CHAVE, JSON.stringify(dados));
const novoId = () => dados.proximoId++;
const agora = () => new Date().toISOString();

// ---------- Pessoas ----------

export function usuario() {
  const id = localStorage.getItem(CHAVE_USUARIO);
  return id === null ? null : pessoas[id];
}

export const entrar = id => localStorage.setItem(CHAVE_USUARIO, id);
export const sair = () => localStorage.removeItem(CHAVE_USUARIO);

export function nomes(responsaveis) {
  if (!responsaveis.length) return 'Em aberto';
  return responsaveis.map(id => id === 'equipe' ? 'Equipe' : pessoas[id].nome).join(' e ');
}

const ehResponsavel = (d, id) => d.responsaveis.includes('equipe') || d.responsaveis.includes(id);

export const emAberto = d => !d.responsaveis.length && d.status !== 'feito';
export const podeMarcar = d => ehResponsavel(d, usuario().id);
export const podeExcluirEvento = () => usuario().coordena;
export const podeExcluirDemanda = d => usuario().coordena || d.criadoPor === usuario().id;

// ---------- Eventos ----------

export const eventos = () => dados.eventos.toSorted((a, b) => a.datas[0].localeCompare(b.datas[0]));
export const evento = id => dados.eventos.find(e => e.id === id);

export function salvarEvento(campos, id) {
  const atual = evento(id);
  if (atual) Object.assign(atual, campos);
  else dados.eventos.push({ ...campos, id: id = novoId(), criadoPor: usuario().id });
  gravar();
  return id;
}

export function excluirEvento(id) {
  const deOutro = item => item.eventoId !== id;
  dados.eventos = dados.eventos.filter(e => e.id !== id);
  dados.demandas = dados.demandas.filter(deOutro);
  dados.avisos = dados.avisos.filter(deOutro);
  gravar();
}

// ---------- Demandas ----------

const porPrazo = (a, b) =>
  (a.status === 'feito') - (b.status === 'feito') || prazoDe(a).localeCompare(prazoDe(b));

export const demanda = id => dados.demandas.find(d => d.id === id);
export const demandasDoEvento = id => dados.demandas.filter(d => d.eventoId === id).sort(porPrazo);
export const minhasDemandas = () => dados.demandas.filter(podeMarcar).sort(porPrazo);

export function salvarDemanda(campos, id) {
  const atual = demanda(id);
  const antes = atual?.responsaveis ?? [];
  const d = atual ?? { id: novoId(), status: 'pendente', andamento: '', criadoPor: usuario().id, historico: [] };

  Object.assign(d, campos);
  if (!atual) dados.demandas.push(d);
  registrar(d, atual ? 'alterou a demanda' : 'criou a demanda');

  const novos = pessoas.filter(p => ehResponsavel(d, p.id) && !ehResponsavel({ responsaveis: antes }, p.id));
  avisar(novos, d, `${usuario().nome} passou uma demanda para você: ${d.tarefa}`);
  gravar();
}

export function atualizarDemanda(id, { status, andamento, observacoes }) {
  const d = demanda(id);
  const mudouStatus = status !== d.status;
  const mudouTexto = andamento !== d.andamento || observacoes !== d.observacoes;
  if (!mudouStatus && !mudouTexto) return;

  Object.assign(d, { status, andamento, observacoes });
  if (mudouStatus) registrar(d, `mudou para “${STATUS[status]}”`);
  if (mudouTexto) registrar(d, 'atualizou as informações');
  if (mudouStatus && status === 'feito') avisar(pessoas, d, `${usuario().nome} concluiu: ${d.tarefa}`);
  gravar();
}

export function excluirDemanda(id) {
  dados.demandas = dados.demandas.filter(d => d.id !== id);
  dados.avisos = dados.avisos.filter(a => a.demandaId !== id);
  gravar();
}

// Copia o que fazer, as observações e os lembretes: responsável e prazo são próprios de cada evento.
export function copiarDemandas(origem, destino) {
  for (const { tarefa, observacoes, lembretes } of demandasDoEvento(origem)) {
    salvarDemanda({ eventoId: destino, tarefa, observacoes, lembretes, responsaveis: [], prazo: '' });
  }
}

const registrar = (d, texto) => d.historico.unshift({ quem: usuario().id, quando: agora(), texto });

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

export const lembraHoje = d => d.lembretes.includes(diasAte(prazoDe(d)));
export const venceEmBreve = d => diasAte(prazoDe(d)) <= 7;
export const esgotou = d => alertaDePrazo(d)?.tipo === 'esgotada';
// A coordenação acompanha os prazos de todos e o que está sem responsável.
export const demandasComAlerta = () => usuario().coordena
  ? dados.demandas.filter(d => alertaDePrazo(d) || emAberto(d)).sort(porPrazo)
  : minhasDemandas().filter(alertaDePrazo);
export const meusAvisos = () => dados.avisos.filter(a => a.para === usuario().id);
export const totalDeAvisos = () => meusAvisos().filter(a => !a.lido).length + demandasComAlerta().length;

export function marcarAvisosComoLidos() {
  meusAvisos().forEach(a => a.lido = true);
  gravar();
}

function avisar(destinatarios, d, texto) {
  for (const { id } of destinatarios) {
    if (id === usuario().id) continue;
    dados.avisos.unshift({
      id: novoId(), para: id, eventoId: d.eventoId, demandaId: d.id, texto, quando: agora(), lido: false,
    });
  }
}

export function recomecar() {
  dados = dadosDeExemplo();
  gravar();
}
