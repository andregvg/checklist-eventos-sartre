// Dados fictícios da demonstração. As datas são calculadas a partir de hoje.
import { emDias } from './datas.js';

export const pessoas = [
  'Coordenação', 'André', 'Beatriz', 'Caio', 'Daniela', 'Eduarda', 'Fábio', 'Gustavo',
  'Helena', 'Isabel', 'Lucas', 'Marina', 'Otávio', 'Patrícia', 'Renato',
].map((nome, id) => ({ id, nome, coordena: id === 0 }));

export function dadosDeExemplo() {
  const eventos = [
    evento(1, 'Simulação da ONU', [7, 10, 11], 'Unidades Centro e Jardim', '06h30 às 18h30', 'Ensino Médio', 180, 40),
    evento(2, 'Formatura do 9º ano', [24], 'Teatro (fictício)', '19h às 22h', 'Ensino Fundamental', 90, 270),
    evento(3, 'Excursão ao museu', [38], 'Museu (fictício)', '07h às 13h', '6º ano', 60, 6),
    evento(4, 'Encontro de famílias', [0], 'Unidade Centro', '18h às 20h', 'Famílias', 0, 80),
  ];

  const demandas = [
    demanda(1, 'Acompanhar as impressões', [2], -1, 'Solicitar todos os arquivos prontos.', 'andamento', 'Aguardando a gráfica'),
    demanda(1, 'Montagem das salas e da quadra', ['equipe'], 6),
    demanda(1, 'Buffet', [1], 0, 'Aprovar valores com a coordenação.', 'andamento', 'Em contato com o fornecedor'),
    demanda(1, 'Palco e box truss', [1], 3, 'Confirmar se a montagem será em uma ou nas duas unidades.'),
    demanda(1, 'Escala da equipe', [0], 1, 'Abertura, sábado e domingo.'),
    demanda(1, 'Solicitar som', [5], 2, 'Montagem de manhã para o encerramento à tarde.'),
    demanda(1, 'Separar bandeiras, banner e tripé', [6], -2, 'Verificar o estado de cada um.', 'feito'),
    demanda(1, 'Fazer o pedido dos martelos', [7], -3, '', 'feito'),
    demanda(1, 'Impressões, bótons e acrílicos dos comitês', [], 4),
    demanda(2, 'Alugar 20 mesas', [1], 10, 'Alguém na unidade para receber na véspera e para acompanhar a retirada no dia seguinte.', 'andamento', 'Comparando orçamentos', [15, 7, 3, 1]),
    demanda(2, 'Receber as mesas na unidade', [8, 9], 23, 'Entrega entre 8h e 11h.'),
    demanda(2, 'Acompanhar a retirada das mesas', [8], 25),
    demanda(2, 'Contratar fotógrafo', [11], 8, '', 'feito'),
    demanda(3, 'Reservar o ônibus', [10], 15),
    demanda(3, 'Enviar autorizações às famílias', [13], 20, 'Recolher assinadas até a semana anterior.'),
    demanda(4, 'Alugar cadeiras', [1], -1, 'Fechar com o fornecedor.', 'pendente', '', [7, 3, 1]),
  ].map((d, i) => ({ ...d, id: i + 1 }));

  const avisos = [{
    id: 1, para: 1, eventoId: 2, demandaId: 10, lido: false, quando: new Date().toISOString(),
    texto: 'Coordenação passou uma demanda para você: Alugar 20 mesas',
  }];

  return { eventos, demandas, avisos, proximoId: 100 };
}

function evento(id, nome, dias, local, horario, publico, alunos, demais) {
  return {
    id, nome, local, horario, publico, alunos, demais, datas: dias.map(emDias),
    unidade: 'Centro e Jardim', diretor: '', criadoPor: 0,
  };
}

function demanda(eventoId, tarefa, responsaveis, prazo, observacoes = '', status = 'pendente', andamento = '', lembretes = [3, 1]) {
  const historico = [{ quem: 0, quando: new Date().toISOString(), texto: 'criou a demanda' }];
  return { eventoId, tarefa, responsaveis, prazo: emDias(prazo), observacoes, lembretes, status, andamento, criadoPor: 0, historico };
}
