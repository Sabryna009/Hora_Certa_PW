-- Hora Certa - schema do banco (PostgreSQL 18, Neon)
-- Nomes de tabelas e colunas iguais aos usados no front-end (js/mock-db.js).
-- Ordem: usuarios, recursos, reservas, chamados, tokens, tentativas
-- Uso:   psql "$DATABASE_URL" -f db/schema.sql


-- ============ usuarios ============
CREATE TABLE usuarios (
  id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nome                varchar(80)  NOT NULL,
  email               varchar(120) NOT NULL,
  matricula           varchar(12)  NOT NULL,
  vinculo             varchar(10)  NOT NULL,
  perfil              varchar(10)  NOT NULL DEFAULT 'comum',
  "senhaHash"         varchar(255) NOT NULL,
  "solicitacaoAcesso" varchar(10),
  "solicitadoEm"      timestamptz,
  foto                text,
  "criadoEm"          timestamptz  NOT NULL DEFAULT now(),

  CONSTRAINT usuarios_email_uk     UNIQUE (email),
  CONSTRAINT usuarios_matricula_uk UNIQUE (matricula),

  CONSTRAINT usuarios_nome_ck CHECK (
    char_length(nome) >= 5
    AND nome ~ '^[[:alpha:]''´`^~.-]+( [[:alpha:]''´`^~.-]+)+$'),
  CONSTRAINT usuarios_email_ck CHECK (
    email = lower(email) AND email ~ '^[^[:space:]@]+@ufam\.edu\.br$'),
  CONSTRAINT usuarios_matricula_ck CHECK (matricula ~ '^[0-9]{6,12}$'),
  CONSTRAINT usuarios_vinculo_ck CHECK (vinculo IN ('discente','docente','tecnico')),
  CONSTRAINT usuarios_perfil_ck CHECK (perfil IN ('comum','tecnico','gestor')),
  CONSTRAINT usuarios_pedido_ck CHECK (
    "solicitacaoAcesso" IS NULL OR "solicitacaoAcesso" IN ('tecnico','gestor')),
  CONSTRAINT usuarios_pedido_par_ck CHECK (
    ("solicitacaoAcesso" IS NULL) = ("solicitadoEm" IS NULL)),
  CONSTRAINT usuarios_discente_ck CHECK (
    vinculo <> 'discente' OR (perfil = 'comum' AND "solicitacaoAcesso" IS NULL)),
  CONSTRAINT usuarios_perfil_tecnico_ck CHECK (perfil <> 'tecnico' OR vinculo = 'tecnico'),
  CONSTRAINT usuarios_pedido_tecnico_ck CHECK (
    "solicitacaoAcesso" IS DISTINCT FROM 'tecnico' OR vinculo = 'tecnico'),
  CONSTRAINT usuarios_foto_ck CHECK (
    foto IS NULL OR (length(foto) <= 500000
    AND foto ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$'))
);


-- ============ recursos ============
CREATE TABLE recursos (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nome           varchar(60)  NOT NULL,
  categoria      varchar(12)  NOT NULL,
  patrimonio     varchar(30)  NOT NULL,
  "local"        varchar(80)  NOT NULL,
  capacidade     integer,
  descricao      text         NOT NULL DEFAULT '',
  status         varchar(12)  NOT NULL DEFAULT 'disponivel',
  "criadoEm"     timestamptz  NOT NULL DEFAULT now(),
  "atualizadoEm" timestamptz  NOT NULL DEFAULT now(),

  CONSTRAINT recursos_patrimonio_uk UNIQUE (patrimonio),

  CONSTRAINT recursos_nome_ck CHECK (
    char_length(nome) BETWEEN 3 AND 60 AND nome = btrim(nome) AND nome !~ '[<>]'),
  CONSTRAINT recursos_categoria_ck CHECK (categoria IN ('sala','equipamento')),
  CONSTRAINT recursos_patrimonio_ck CHECK (
    patrimonio = upper(patrimonio) AND patrimonio ~ '^[A-Z0-9][A-Z0-9./ -]{1,29}$'),
  CONSTRAINT recursos_local_ck CHECK (
    char_length("local") BETWEEN 3 AND 80 AND "local" = btrim("local") AND "local" !~ '[<>]'),
  CONSTRAINT recursos_capacidade_ck CHECK (
    (categoria = 'sala' AND capacidade IS NOT NULL AND capacidade BETWEEN 1 AND 500)
    OR (categoria = 'equipamento' AND capacidade IS NULL)),
  CONSTRAINT recursos_descricao_ck CHECK (
    char_length(descricao) <= 300 AND descricao !~ '[<>]'),
  CONSTRAINT recursos_status_ck CHECK (status IN ('disponivel','manutencao','inativo'))
);


-- ============ reservas ============
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE reservas (
  id               integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo           varchar(20)  NOT NULL,
  "recursoId"      bigint       NOT NULL,
  "usuarioId"      bigint       NOT NULL,
  data             date         NOT NULL,
  inicio           time         NOT NULL,
  fim              time         NOT NULL,
  finalidade       varchar(200) NOT NULL,
  status           varchar(10)  NOT NULL DEFAULT 'pendente',
  "canceladoPor"   varchar(20),
  "canceladoEm"    timestamptz,
  "decididoPor"    bigint,
  "decididoEm"     timestamptz,
  "motivoRecusa"   varchar(200),
  "avisoPendente"  boolean      NOT NULL DEFAULT false,
  "retiradaEm"     timestamptz,
  "retiradaPor"    bigint,
  "devolucaoEm"    timestamptz,
  "devolucaoPor"   bigint,
  "estadoDevolucao" varchar(10),
  "obsEntrega"     text,
  "criadoEm"       timestamptz  NOT NULL DEFAULT now(),

  CONSTRAINT reservas_codigo_uk UNIQUE (codigo),
  CONSTRAINT reservas_recurso_fk FOREIGN KEY ("recursoId") REFERENCES recursos(id) ON DELETE RESTRICT,
  CONSTRAINT reservas_usuario_fk FOREIGN KEY ("usuarioId") REFERENCES usuarios(id) ON DELETE RESTRICT,
  CONSTRAINT reservas_decididopor_fk FOREIGN KEY ("decididoPor") REFERENCES usuarios(id) ON DELETE RESTRICT,
  CONSTRAINT reservas_retiradapor_fk FOREIGN KEY ("retiradaPor") REFERENCES usuarios(id) ON DELETE RESTRICT,
  CONSTRAINT reservas_devolucaopor_fk FOREIGN KEY ("devolucaoPor") REFERENCES usuarios(id) ON DELETE RESTRICT,

  CONSTRAINT reservas_codigo_ck CHECK (codigo ~ '^R-[0-9]{4}-[0-9]{4,}$'),
  CONSTRAINT reservas_horario_ck CHECK (
    inicio >= time '07:00' AND fim <= time '22:00' AND fim > inicio),
  CONSTRAINT reservas_passo_ck CHECK (
    extract(minute FROM inicio) IN (0, 30) AND extract(second FROM inicio) = 0
    AND extract(minute FROM fim) IN (0, 30) AND extract(second FROM fim) = 0),
  CONSTRAINT reservas_duracao_ck CHECK (
    fim - inicio BETWEEN interval '30 minutes' AND interval '4 hours'),
  CONSTRAINT reservas_dia_ck CHECK (extract(dow FROM data) <> 0),
  CONSTRAINT reservas_finalidade_ck CHECK (
    char_length(finalidade) BETWEEN 5 AND 200 AND finalidade = btrim(finalidade) AND finalidade !~ '[<>]'),
  CONSTRAINT reservas_status_ck CHECK (status IN ('ativa','pendente','cancelada','recusada')),
  CONSTRAINT reservas_motivo_ck CHECK (
    (status = 'recusada') = ("motivoRecusa" IS NOT NULL)
    AND ("motivoRecusa" IS NULL OR (char_length("motivoRecusa") BETWEEN 5 AND 200 AND "motivoRecusa" !~ '[<>]'))),
  CONSTRAINT reservas_decisao_par_ck CHECK (("decididoPor" IS NULL) = ("decididoEm" IS NULL)),
  CONSTRAINT reservas_cancelamento_par_ck CHECK (("canceladoPor" IS NULL) = ("canceladoEm" IS NULL)),
  CONSTRAINT reservas_retirada_par_ck CHECK (("retiradaPor" IS NULL) = ("retiradaEm" IS NULL)),
  CONSTRAINT reservas_devolucao_par_ck CHECK (
    ("devolucaoPor" IS NULL) = ("devolucaoEm" IS NULL)
    AND ("estadoDevolucao" IS NULL) = ("devolucaoEm" IS NULL)),
  CONSTRAINT reservas_devolucao_ordem_ck CHECK ("devolucaoEm" IS NULL OR "retiradaEm" IS NOT NULL),
  CONSTRAINT reservas_obs_ck CHECK (
    "obsEntrega" IS NULL OR (char_length("obsEntrega") <= 500 AND "obsEntrega" !~ '[<>]')),

  CONSTRAINT reservas_sem_conflito EXCLUDE USING gist (
    "recursoId" WITH =,
    tsrange(data + inicio, data + fim) WITH &&
  ) WHERE (status IN ('ativa','pendente'))
);

CREATE INDEX reservas_usuario_idx ON reservas ("usuarioId");
CREATE INDEX reservas_data_idx ON reservas (data);


-- ============ chamados ============
CREATE TABLE chamados (
  id             integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo         varchar(20)  NOT NULL,
  "recursoId"    bigint       NOT NULL,
  descricao      varchar(300) NOT NULL,
  prioridade     varchar(10)  NOT NULL,
  status         varchar(20)  NOT NULL DEFAULT 'aberto',
  origem         varchar(20)  NOT NULL DEFAULT 'manual',
  "reservaId"    integer,
  "abertoPor"    bigint       NOT NULL,
  "abertoEm"     timestamptz  NOT NULL DEFAULT now(),
  "iniciadoPor"  bigint,
  "iniciadoEm"   timestamptz,
  "concluidoPor" bigint,
  "concluidoEm"  timestamptz,
  solucao        varchar(300),

  CONSTRAINT chamados_codigo_uk UNIQUE (codigo),
  CONSTRAINT chamados_recurso_fk FOREIGN KEY ("recursoId") REFERENCES recursos(id) ON DELETE RESTRICT,
  CONSTRAINT chamados_reserva_fk FOREIGN KEY ("reservaId") REFERENCES reservas(id) ON DELETE RESTRICT,
  CONSTRAINT chamados_abertopor_fk FOREIGN KEY ("abertoPor") REFERENCES usuarios(id) ON DELETE RESTRICT,
  CONSTRAINT chamados_iniciadopor_fk FOREIGN KEY ("iniciadoPor") REFERENCES usuarios(id) ON DELETE RESTRICT,
  CONSTRAINT chamados_concluidopor_fk FOREIGN KEY ("concluidoPor") REFERENCES usuarios(id) ON DELETE RESTRICT,

  CONSTRAINT chamados_codigo_ck CHECK (codigo ~ '^CH-[0-9]{4,}$'),
  CONSTRAINT chamados_descricao_ck CHECK (
    char_length(descricao) BETWEEN 10 AND 300 AND descricao = btrim(descricao) AND descricao !~ '[<>]'),
  CONSTRAINT chamados_prioridade_ck CHECK (prioridade IN ('alta','media','baixa')),
  CONSTRAINT chamados_status_ck CHECK (status ~ '^[a-z_]{4,20}$'),
  CONSTRAINT chamados_origem_ck CHECK (origem ~ '^[a-z_]{4,20}$'),
  CONSTRAINT chamados_inicio_par_ck CHECK (("iniciadoPor" IS NULL) = ("iniciadoEm" IS NULL)),
  CONSTRAINT chamados_conclusao_par_ck CHECK (
    ("concluidoPor" IS NULL) = ("concluidoEm" IS NULL)
    AND ("solucao" IS NULL) = ("concluidoEm" IS NULL)),
  CONSTRAINT chamados_solucao_ck CHECK (
    solucao IS NULL OR (char_length(solucao) BETWEEN 5 AND 300 AND solucao = btrim(solucao) AND solucao !~ '[<>]'))
);

CREATE INDEX chamados_recurso_idx ON chamados ("recursoId") WHERE "concluidoEm" IS NULL;
CREATE INDEX chamados_status_idx ON chamados (status);

-- devolução só aceita 'ok' ou 'defeito' (contrato do front)
ALTER TABLE reservas ADD CONSTRAINT reservas_estadodev_ck
  CHECK ("estadoDevolucao" IS NULL OR "estadoDevolucao" IN ('ok','defeito'));


-- ============ tokens ============
CREATE TABLE tokens (
  id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  "tokenHash" char(64)    NOT NULL,
  "usuarioId" bigint      NOT NULL,
  "criadoEm"  timestamptz NOT NULL DEFAULT now(),
  "expiraEm"  timestamptz NOT NULL,
  usado       boolean     NOT NULL DEFAULT false,

  CONSTRAINT tokens_hash_uk UNIQUE ("tokenHash"),
  CONSTRAINT tokens_usuario_fk FOREIGN KEY ("usuarioId") REFERENCES usuarios(id) ON DELETE CASCADE,
  CONSTRAINT tokens_hash_ck CHECK ("tokenHash" ~ '^[0-9a-f]{64}$'),
  CONSTRAINT tokens_validade_ck CHECK (
    "expiraEm" > "criadoEm" AND "expiraEm" <= "criadoEm" + interval '30 minutes')
);

CREATE INDEX tokens_usuario_idx ON tokens ("usuarioId");


-- ============ tentativas ============
CREATE TABLE tentativas (
  email          varchar(120) PRIMARY KEY,
  contagem       integer      NOT NULL DEFAULT 0,
  "bloqueadoAte" timestamptz,
  "atualizadoEm" timestamptz  NOT NULL DEFAULT now(),

  CONSTRAINT tentativas_email_ck CHECK (
    email = lower(email) AND email = btrim(email) AND char_length(email) >= 3),
  CONSTRAINT tentativas_contagem_ck CHECK (contagem >= 0)
);