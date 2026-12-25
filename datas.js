// Datas no formato AAAA-MM-DD, sempre no fuso do aparelho.
export function emDias(dias) {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  const dois = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
}

export const hoje = () => emDias(0);

export const diasAte = data => Math.round((new Date(data) - new Date(hoje())) / 86400000);

export const dataCurta = data => data.split('-').reverse().slice(0, 2).join('/');

export const dataCompleta = data => data.split('-').reverse().join('/');

export const momento = iso =>
  new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

const pelaData = (data, formato) => new Date(`${data}T00:00`).toLocaleDateString('pt-BR', formato).replace('.', '');

export const mesCurto = data => pelaData(data, { month: 'short' });

const DIAS_PROXIMOS = { [-1]: 'ontem', 0: 'hoje', 1: 'amanhã' };

export const dataAmigavel = data =>
  DIAS_PROXIMOS[diasAte(data)] ?? `${pelaData(data, { weekday: 'short' })}, ${dataCurta(data)}`;
