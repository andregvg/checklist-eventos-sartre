CREATE TABLE pessoas (
    id INTEGER PRIMARY KEY,
    nome TEXT NOT NULL,
    coordena INTEGER NOT NULL DEFAULT 0,
    ativo INTEGER NOT NULL DEFAULT 1,
    login TEXT UNIQUE,
    senha TEXT,
    convite TEXT UNIQUE,
    convite_ate INTEGER
);

CREATE TABLE sessoes (
    id INTEGER PRIMARY KEY,
    chave TEXT NOT NULL UNIQUE,
    pessoa_id INTEGER NOT NULL REFERENCES pessoas(id),
    expira INTEGER NOT NULL
);

CREATE TABLE tentativas (chave TEXT NOT NULL, quando INTEGER NOT NULL);

CREATE TABLE eventos (
    id INTEGER PRIMARY KEY,
    nome TEXT NOT NULL,
    datas TEXT NOT NULL,
    horario TEXT NOT NULL,
    local TEXT NOT NULL,
    unidade TEXT NOT NULL,
    diretor TEXT NOT NULL,
    publico TEXT NOT NULL,
    alunos INTEGER NOT NULL,
    demais INTEGER NOT NULL,
    criado_por INTEGER NOT NULL REFERENCES pessoas(id),
    excluido_por INTEGER REFERENCES pessoas(id)
);

CREATE TABLE demandas (
    id INTEGER PRIMARY KEY,
    evento_id INTEGER NOT NULL REFERENCES eventos(id),
    tarefa TEXT NOT NULL,
    responsaveis TEXT NOT NULL,
    prazo TEXT NOT NULL,
    lembretes TEXT NOT NULL,
    observacoes TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pendente',
    andamento TEXT NOT NULL DEFAULT '',
    criado_por INTEGER NOT NULL REFERENCES pessoas(id),
    excluido_por INTEGER REFERENCES pessoas(id)
);

CREATE TABLE historico (
    id INTEGER PRIMARY KEY,
    demanda_id INTEGER NOT NULL REFERENCES demandas(id),
    quem INTEGER NOT NULL REFERENCES pessoas(id),
    quando TEXT NOT NULL,
    texto TEXT NOT NULL
);

CREATE TABLE avisos (
    id INTEGER PRIMARY KEY,
    para INTEGER NOT NULL REFERENCES pessoas(id),
    demanda_id INTEGER NOT NULL REFERENCES demandas(id),
    texto TEXT NOT NULL,
    quando TEXT NOT NULL,
    lido INTEGER NOT NULL DEFAULT 0
);

-- Celulares que recebem notificação. Ao sair da conta, o celular deixa de receber.
CREATE TABLE inscricoes (
    endereco TEXT PRIMARY KEY,
    chaves TEXT NOT NULL,
    sessao_id INTEGER NOT NULL REFERENCES sessoes(id) ON DELETE CASCADE
);

CREATE TABLE lembretes_enviados (dia TEXT PRIMARY KEY);

CREATE INDEX historico_demanda ON historico(demanda_id);
CREATE INDEX avisos_para ON avisos(para);
