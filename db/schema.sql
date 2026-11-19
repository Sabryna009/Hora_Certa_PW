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
    (categoria = 'sala' AND capacidade BETWEEN 1 AND 500)
    OR (categoria = 'equipamento' AND capacidade IS NULL)),
  CONSTRAINT recursos_descricao_ck CHECK (
    char_length(descricao) <= 300 AND descricao !~ '[<>]'),
  CONSTRAINT recursos_status_ck CHECK (status IN ('disponivel','manutencao','inativo'))
);