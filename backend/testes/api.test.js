const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const fs = require('fs');
const { once } = require('events');

// ---------- Ambiente de teste ----------
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env'), quiet: true });
if (!process.env.DATABASE_URL) throw new Error('Defina DATABASE_URL no .env da raiz para rodar os testes.');
const SCHEMA = 'api_teste_' + Date.now().toString(36);
const URL_DIRETA = process.env.DATABASE_URL.replace('-pooler.', '.');
const APP_URL = 'http://hora-certa.test';
Object.assign(process.env, {
  DATABASE_URL: URL_DIRETA,
  DB_SCHEMA: SCHEMA,
  LOG_REQUISICOES: 'false',
  BCRYPT_CUSTO: '4',
  SERVIR_FRONT: 'true',
  JWT_SECRET: process.env.JWT_SECRET || 'segredo-dos-testes',
  APP_URL,
  SMTP_HOST: '127.0.0.1',
  SMTP_SECURE: 'false',
  SMTP_USER: '',
  SMTP_PASS: '',
  EMAIL_REMETENTE: 'Hora Certa <nao-responda@horacerta.test>'
});
delete process.env.MOSTRAR_LINK_RECUPERACAO;

const { Client } = require('pg');
const bcrypt = require('bcryptjs');
const { SMTPServer } = require('smtp-server');

let criarApp;
let db;
let D;
let admin;
let servidor;
let smtp;
let BASE;
const s = {};
const emails = [];

// ---------- Servidor de e-mail de teste ----------
function iniciarSmtp() {
  smtp = new SMTPServer({
    secure: false,
    hideSTARTTLS: true,
    disabledCommands: ['STARTTLS', 'AUTH'],
    logger: false,
    onData(stream, session, callback) {
      const partes = [];
      stream.on('data', (c) => partes.push(c));
      stream.on('end', () => {
        emails.push({
          de: session.envelope.mailFrom.address,
          para: session.envelope.rcptTo.map((r) => r.address),
          bruto: Buffer.concat(partes).toString('utf8')
        });
        callback();
      });
    }
  });
  return new Promise((ok, falha) => {
    smtp.server.once('error', falha);
    smtp.listen(0, '127.0.0.1', () => ok(smtp.server.address().port));
  });
}

async function esperarEmail(quantidade, ms = 10000) {
  const limite = Date.now() + ms;
  while (emails.length < quantidade) {
    if (Date.now() > limite) throw new Error(`o e-mail não chegou em ${ms} ms`);
    await new Promise((ok) => setTimeout(ok, 50));
  }
  return emails[quantidade - 1];
}

const latin1 = (txt) => txt.replace(/=\r?\n/g, '').replace(/=([0-9A-F]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));

function corpoDoEmail(bruto) {
  return bruto.split(/\r?\n--[^\r\n]+\r?\n/).map((parte) => {
    const [cab, ...resto] = parte.split(/\r?\n\r?\n/);
    const corpo = resto.join('\n\n');
    if (/content-transfer-encoding:\s*base64/i.test(cab)) return Buffer.from(corpo.replace(/\s+/g, ''), 'base64').toString('utf8');
    if (/content-transfer-encoding:\s*quoted-printable/i.test(cab)) return Buffer.from(latin1(corpo), 'latin1').toString('utf8');
    return corpo;
  }).join('\n');
}

function cabecalhoDoEmail(bruto, nome) {
  const m = bruto.match(new RegExp(`^${nome}:[ \\t]*(.*(?:\\r?\\n[ \\t].*)*)`, 'mi'));
  if (!m) return '';
  return m[1].replace(/\r?\n[ \t]+/g, ' ').replace(/\?=\s+=\?/g, '?==?')
    .replace(/=\?utf-8\?([qb])\?([^?]*)\?=/gi, (_, tipo, txt) => (tipo.toUpperCase() === 'B'
      ? Buffer.from(txt, 'base64').toString('utf8')
      : Buffer.from(latin1(txt.replace(/_/g, ' ')), 'latin1').toString('utf8')));
}

// ---------- Ajudantes ----------
async function api(metodo, caminho, { token, corpo, query, bruto } = {}) {
  let url = BASE + caminho;
  if (query) url += '?' + new URLSearchParams(query);
  const headers = { Accept: 'application/json' };
  if (corpo !== undefined || bruto !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = 'Bearer ' + token;
  const resp = await fetch(url, {
    method: metodo, headers,
    body: bruto !== undefined ? bruto : corpo !== undefined ? JSON.stringify(corpo) : undefined
  });
  const texto = await resp.text();
  let dados = texto;
  try { dados = texto ? JSON.parse(texto) : null; } catch (e) {  }
  return { status: resp.status, dados, tipo: resp.headers.get('content-type') || '' };
}
function esperar(r, status) {
  assert.equal(r.status, status, `esperava ${status}, veio ${r.status}: ${JSON.stringify(r.dados)}`);
  return r.dados;
}
function proximoDiaUtil(apos = 1) {
  let d = D.somarDias(D.hojeISO(), apos);
  while (D.diaDaSemana(d) === 0) d = D.somarDias(d, 1);
  return d;
}
function diaUtilAnterior() {
  let d = D.somarDias(D.hojeISO(), -1);
  while (D.diaDaSemana(d) === 0) d = D.somarDias(d, -1);
  return d;
}
function proximoDomingo() {
  let d = D.somarDias(D.hojeISO(), 1);
  while (D.diaDaSemana(d) !== 0) d = D.somarDias(d, 1);
  return d;
}
const PNG_1PX = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

// ---------- Preparação e limpeza ----------
before(async () => {
  process.env.SMTP_PORT = String(await iniciarSmtp());
  ({ criarApp } = require('../src/app'));
  db = require('../src/db');
  D = require('../src/utils/datas');

  admin = new Client({ connectionString: URL_DIRETA });
  await admin.connect();
  await admin.query(`CREATE SCHEMA ${SCHEMA}`);
  await admin.query(`SET search_path TO ${SCHEMA}, public`);
  await admin.query(fs.readFileSync(path.resolve(__dirname, '..', '..', 'db', 'schema.sql'), 'utf8'));
  const { rows: [g] } = await admin.query(
    `INSERT INTO usuarios (nome, email, matricula, vinculo, perfil, "senhaHash")
     VALUES ('Gestor Teste', 'gestor.teste@ufam.edu.br', '9000001', 'docente', 'gestor', $1) RETURNING id`,
    [bcrypt.hashSync('Gestor123', 4)]);
  s.gestorId = g.id;

  const { rows: [{ schema }] } = await db.query('SELECT current_schema() AS schema');
  assert.equal(schema, SCHEMA, 'a API não está usando o schema de teste');

  servidor = criarApp().listen(0, '127.0.0.1');
  await once(servidor, 'listening');
  BASE = `http://127.0.0.1:${servidor.address().port}`;
});

after(async () => {
  if (servidor) await new Promise((ok) => servidor.close(ok));
  if (smtp) await new Promise((ok) => smtp.close(ok));
  if (db) await db.encerrar().catch(() => {});
  if (admin) {
    await admin.query(`DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE`).catch((e) => console.error('Falha ao apagar o schema de teste:', e.message));
    await admin.end();
  }
});

// ---------- Testes ----------
test('saúde: API e banco no ar', async () => {
  const d = esperar(await api('GET', '/api/saude'), 200);
  assert.equal(d.status, 'ok');
  assert.equal(d.banco, 'conectado');
});

test('site: entrega as páginas e esconde os arquivos internos', async () => {
  const index = await api('GET', '/');
  assert.equal(index.status, 200);
  assert.match(index.tipo, /text\/html/);
  const config = await api('GET', '/js/config.js');
  assert.equal(config.status, 200);
  assert.match(config.dados, /HC\.config\.USAR_MOCK = false/);
  assert.equal((await api('GET', '/gestor-painel.html')).status, 200);
  for (const proibido of ['/.env', '/backend/src/config.js', '/db/schema.sql', '/package.json', '/README.md', '/js/../.env']) {
    assert.equal((await api('GET', proibido)).status, 404, proibido);
  }
  const semRota = await api('GET', '/api/nao-existe');
  assert.equal(semRota.status, 404);
  assert.equal(semRota.dados.mensagem, 'Rota não encontrada.');
});

test('cadastro: valida os campos e cria contas com perfil comum', async () => {
  let r = await api('POST', '/api/auth/cadastro', { corpo: { nome: 'Ana', email: 'ana@gmail.com', matricula: '2024001', vinculo: 'discente', senha: 'Senha123' } });
  assert.equal(esperar(r, 422).campo, 'nome');
  r = await api('POST', '/api/auth/cadastro', { corpo: { nome: 'Ana Souza', email: 'ana@gmail.com', matricula: '2024001', vinculo: 'discente', senha: 'Senha123' } });
  assert.equal(esperar(r, 422).campo, 'email');
  r = await api('POST', '/api/auth/cadastro', { corpo: { nome: 'Ana Souza', email: 'ana.souza@ufam.edu.br', matricula: '2024001', vinculo: 'discente', senha: 'senha' } });
  assert.equal(esperar(r, 422).campo, 'senha');

  r = await api('POST', '/api/auth/cadastro', { corpo: { nome: '  Ana   Souza ', email: 'Ana.Souza@UFAM.edu.br', matricula: '2024001', vinculo: 'discente', senha: 'Senha123' } });
  const ana = esperar(r, 201);
  assert.ok(ana.token);
  assert.equal(ana.usuario.nome, 'Ana Souza');
  assert.equal(ana.usuario.email, 'ana.souza@ufam.edu.br');
  assert.equal(ana.usuario.perfil, 'comum');
  assert.equal(typeof ana.usuario.id, 'string', 'id de usuário é texto no contrato do front');
  assert.equal(ana.usuario.senhaHash, undefined, 'o hash da senha nunca sai da API');
  s.aluno = ana.token; s.alunoId = ana.usuario.id;

  r = await api('POST', '/api/auth/cadastro', { corpo: { nome: 'Outra Pessoa', email: 'ana.souza@ufam.edu.br', matricula: '2024999', vinculo: 'discente', senha: 'Senha123' } });
  assert.equal(esperar(r, 409).campo, 'email');
  r = await api('POST', '/api/auth/cadastro', { corpo: { nome: 'Outra Pessoa', email: 'outra@ufam.edu.br', matricula: '2024001', vinculo: 'discente', senha: 'Senha123' } });
  assert.equal(esperar(r, 409).campo, 'matricula');

  const bruno = esperar(await api('POST', '/api/auth/cadastro', { corpo: { nome: 'Bruno Lima', email: 'bruno.lima@ufam.edu.br', matricula: '3001001', vinculo: 'docente', senha: 'Senha123' } }), 201);
  s.docente = bruno.token; s.docenteId = bruno.usuario.id;
  const carla = esperar(await api('POST', '/api/auth/cadastro', { corpo: { nome: 'Carla Dias', email: 'carla.dias@ufam.edu.br', matricula: '4001001', vinculo: 'tecnico', senha: 'Senha123' } }), 201);
  s.tecnico = carla.token; s.tecnicoId = carla.usuario.id;
});

test('login: erros, bloqueio após 5 tentativas e sucesso', async () => {
  assert.equal((await api('POST', '/api/auth/login', { corpo: { email: '', senha: '' } })).status, 400);

  const g = esperar(await api('POST', '/api/auth/login', { corpo: { email: 'gestor.teste@ufam.edu.br', senha: 'Gestor123' } }), 200);
  assert.equal(g.usuario.perfil, 'gestor');
  s.gestor = g.token;

  let r = await api('POST', '/api/auth/login', { corpo: { email: 'bruno.lima@ufam.edu.br', senha: 'Errada123' } });
  assert.equal(esperar(r, 401).mensagem, 'E-mail ou senha incorretos.');
  await api('POST', '/api/auth/login', { corpo: { email: 'bruno.lima@ufam.edu.br', senha: 'Errada123' } });
  r = await api('POST', '/api/auth/login', { corpo: { email: 'bruno.lima@ufam.edu.br', senha: 'Errada123' } });
  assert.match(esperar(r, 401).mensagem, /Restam 2 tentativa/);
  esperar(await api('POST', '/api/auth/login', { corpo: { email: 'bruno.lima@ufam.edu.br', senha: 'Senha123' } }), 200);
  const { rows } = await admin.query(`SELECT count(*)::int AS n FROM tentativas WHERE email = 'bruno.lima@ufam.edu.br'`);
  assert.equal(rows[0].n, 0, 'login certo zera as tentativas');

  for (let i = 1; i <= 4; i++) esperar(await api('POST', '/api/auth/login', { corpo: { email: 'ninguem@ufam.edu.br', senha: 'Errada123' } }), 401);
  r = await api('POST', '/api/auth/login', { corpo: { email: 'ninguem@ufam.edu.br', senha: 'Errada123' } });
  assert.match(esperar(r, 429).mensagem, /Acesso bloqueado por 5 minutos/);
  r = await api('POST', '/api/auth/login', { corpo: { email: 'ninguem@ufam.edu.br', senha: 'Errada123' } });
  assert.match(esperar(r, 429).mensagem, /Muitas tentativas/);
});

test('permissões: sem login 401, sem perfil 403', async () => {
  assert.equal((await api('GET', '/api/recursos')).status, 401);
  assert.match(esperar(await api('GET', '/api/recursos', { token: 'token.invalido.x' }), 401).mensagem, /sessão expirou/);
  assert.equal(esperar(await api('GET', '/api/usuarios', { token: s.aluno }), 403).mensagem, 'Acesso permitido apenas para gestores.');
  assert.equal(esperar(await api('GET', '/api/chamados', { token: s.aluno }), 403).mensagem, 'Acesso permitido apenas para técnicos e gestores.');
  assert.equal((await api('GET', '/api/gestor/estatisticas', { token: s.docente })).status, 403);
});

test('perfil: dados, vínculo, senha e foto', async () => {
  assert.equal(esperar(await api('GET', '/api/usuarios/me', { token: s.aluno }), 200).email, 'ana.souza@ufam.edu.br');
  let r = await api('PUT', '/api/usuarios/me', { token: s.aluno, corpo: { nome: 'Ana Souza Lima', vinculo: 'discente' } });
  assert.equal(esperar(r, 200).nome, 'Ana Souza Lima');
  r = await api('PUT', '/api/usuarios/me', { token: s.aluno, corpo: { nome: 'Ana Souza Lima', vinculo: 'tecnico' } });
  assert.equal(esperar(r, 403).campo, 'vinculo');

  r = await api('PUT', '/api/usuarios/me/senha', { token: s.aluno, corpo: { atual: 'Errada123', nova: 'Nova12345' } });
  assert.equal(esperar(r, 422).campo, 'atual', 'senha atual errada é 422 (401 faria o front sair da conta)');
  r = await api('PUT', '/api/usuarios/me/senha', { token: s.aluno, corpo: { atual: 'Senha123', nova: 'Senha123' } });
  assert.equal(esperar(r, 422).campo, 'nova');
  esperar(await api('PUT', '/api/usuarios/me/senha', { token: s.aluno, corpo: { atual: 'Senha123', nova: 'Nova12345' } }), 200);
  esperar(await api('POST', '/api/auth/login', { corpo: { email: 'ana.souza@ufam.edu.br', senha: 'Nova12345' } }), 200);

  r = await api('PUT', '/api/usuarios/me/foto', { token: s.aluno, corpo: { foto: 'data:text/html;base64,AAAA' } });
  assert.equal(esperar(r, 422).campo, 'foto');
  assert.equal(esperar(await api('PUT', '/api/usuarios/me/foto', { token: s.aluno, corpo: { foto: PNG_1PX } }), 200).foto, PNG_1PX);
  assert.equal(esperar(await api('DELETE', '/api/usuarios/me/foto', { token: s.aluno }), 200).foto, null);
});

test('pedidos de acesso e perfis da equipe (gestor)', async () => {
  assert.equal((await api('POST', '/api/usuarios/me/solicitar-acesso', { token: s.aluno, corpo: { tipo: 'gestor' } })).status, 403);
  assert.equal(esperar(await api('POST', '/api/usuarios/me/solicitar-acesso', { token: s.tecnico, corpo: { tipo: 'tecnico' } }), 200).solicitacaoAcesso, 'tecnico');
  assert.equal((await api('POST', '/api/usuarios/me/solicitar-acesso', { token: s.docente, corpo: { tipo: 'tecnico' } })).status, 403);
  esperar(await api('POST', '/api/usuarios/me/solicitar-acesso', { token: s.docente, corpo: { tipo: 'gestor' } }), 200);
  assert.equal(esperar(await api('DELETE', '/api/usuarios/me/solicitar-acesso', { token: s.docente }), 200).solicitacaoAcesso, null);
  const pedido = esperar(await api('POST', '/api/usuarios/me/solicitar-acesso', { token: s.docente, corpo: { tipo: 'gestor' } }), 200);
  assert.equal(pedido.solicitouGestor, true);

  const lista = esperar(await api('GET', '/api/usuarios/solicitacoes-acesso', { token: s.gestor }), 200);
  assert.deepEqual(lista.map((u) => u.id).sort(), [s.tecnicoId, s.docenteId].sort());

  assert.equal(esperar(await api('POST', `/api/usuarios/${s.tecnicoId}/decisao-acesso`, { token: s.gestor, corpo: { aprovar: true } }), 200).perfil, 'tecnico');
  const recusado = esperar(await api('POST', `/api/usuarios/${s.docenteId}/decisao-acesso`, { token: s.gestor, corpo: { aprovar: false } }), 200);
  assert.equal(recusado.perfil, 'comum');
  assert.equal(recusado.solicitacaoAcesso, null);
  assert.equal((await api('POST', `/api/usuarios/${s.docenteId}/decisao-acesso`, { token: s.gestor, corpo: { aprovar: true } })).status, 404);

  esperar(await api('GET', '/api/chamados', { token: s.tecnico }), 200);

  const busca = esperar(await api('GET', '/api/usuarios', { token: s.gestor, query: { busca: 'SOUZA' } }), 200);
  assert.equal(busca.length, 1);
  assert.equal(busca[0].totalReservas, 0);
  assert.equal(esperar(await api('GET', '/api/usuarios', { token: s.gestor, query: { perfil: 'tecnico' } }), 200).length, 1);

  assert.equal((await api('PATCH', `/api/usuarios/${s.gestorId}/perfil`, { token: s.gestor, corpo: { perfil: 'comum' } })).status, 403);
  assert.equal((await api('PATCH', `/api/usuarios/${s.alunoId}/perfil`, { token: s.gestor, corpo: { perfil: 'gestor' } })).status, 422);
  assert.equal((await api('PATCH', `/api/usuarios/${s.docenteId}/perfil`, { token: s.gestor, corpo: { perfil: 'tecnico' } })).status, 422);
  assert.equal(esperar(await api('PATCH', `/api/usuarios/${s.docenteId}/perfil`, { token: s.gestor, corpo: { perfil: 'gestor' } }), 200).perfil, 'gestor');
  assert.equal(esperar(await api('PUT', '/api/usuarios/me', { token: s.docente, corpo: { nome: 'Bruno Lima', vinculo: 'discente' } }), 403).campo, 'vinculo');
  assert.equal(esperar(await api('PATCH', `/api/usuarios/${s.docenteId}/perfil`, { token: s.gestor, corpo: { perfil: 'comum' } }), 200).perfil, 'comum');
  assert.equal(esperar(await api('GET', `/api/usuarios/${s.docenteId}`, { token: s.gestor }), 200).nome, 'Bruno Lima');
});

test('recursos: CRUD do gestor e consultas', async () => {
  const sala = { nome: 'Sala 103', categoria: 'sala', patrimonio: 'a-103', local: 'Bloco A · 1º andar', capacidade: 40, descricao: 'Sala com quadro branco.', status: 'disponivel' };
  assert.equal((await api('POST', '/api/recursos', { token: s.aluno, corpo: sala })).status, 403);
  let r = await api('POST', '/api/recursos', { token: s.gestor, corpo: { ...sala, capacidade: '' } });
  const e = esperar(r, 422);
  assert.equal(e.campo, 'capacidade');
  assert.ok(e.erros.capacidade);
  assert.equal(esperar(await api('POST', '/api/recursos', { token: s.gestor, corpo: { ...sala, nome: 'Sala <b>' } }), 422).campo, 'nome');

  const criada = esperar(await api('POST', '/api/recursos', { token: s.gestor, corpo: sala }), 201);
  assert.equal(criada.patrimonio, 'A-103');
  assert.equal(typeof criada.id, 'string', 'id de recurso é texto no contrato do front');
  s.sala = criada.id;
  assert.equal(esperar(await api('POST', '/api/recursos', { token: s.gestor, corpo: { ...sala, nome: 'Outra sala' } }), 409).campo, 'patrimonio');

  s.projetor = esperar(await api('POST', '/api/recursos', { token: s.gestor, corpo: { nome: 'Projetor Epson 01', categoria: 'equipamento', patrimonio: 'PAT-0001', local: 'Sala 104 · Bloco A', capacidade: 99, descricao: '', status: 'disponivel' } }), 201).id;
  s.salaManut = esperar(await api('POST', '/api/recursos', { token: s.gestor, corpo: { ...sala, nome: 'Sala 104', patrimonio: 'A-104', status: 'manutencao' } }), 201).id;
  s.lab = esperar(await api('POST', '/api/recursos', { token: s.gestor, corpo: { ...sala, nome: 'Laboratório 107', patrimonio: 'D-107', local: 'Bloco D', capacidade: 30 } }), 201).id;

  const lista = esperar(await api('GET', '/api/recursos', { token: s.aluno }), 200);
  assert.deepEqual(lista.map((x) => x.nome), ['Laboratório 107', 'Projetor Epson 01', 'Sala 103', 'Sala 104']);
  assert.equal(lista.find((x) => x.id === s.projetor).capacidade, null);
  assert.equal(esperar(await api('GET', '/api/recursos', { token: s.aluno, query: { busca: 'projetor' } }), 200).length, 1);
  assert.equal(esperar(await api('GET', '/api/recursos', { token: s.aluno, query: { categoria: 'sala', status: 'manutencao' } }), 200).length, 1);
  assert.equal(esperar(await api('GET', `/api/recursos/${s.sala}`, { token: s.aluno }), 200).nome, 'Sala 103');
  assert.equal((await api('GET', '/api/recursos/999999', { token: s.aluno })).status, 404);
  assert.equal((await api('GET', '/api/recursos/abc', { token: s.aluno })).status, 404);

  r = await api('PUT', `/api/recursos/${s.sala}`, { token: s.gestor, corpo: { ...sala, descricao: 'Sala com quadro branco e projetor.' } });
  const atualizada = esperar(r, 200);
  assert.equal(atualizada.descricao, 'Sala com quadro branco e projetor.');
  assert.equal(atualizada.canceladas, 0);
  assert.equal((await api('PATCH', `/api/recursos/${s.sala}/status`, { token: s.gestor, corpo: { status: 'quebrado' } })).status, 422);
});

test('reservas: regras de data/horário e bloqueio de conflito', async () => {
  s.dia = proximoDiaUtil();
  const base = { recursoId: s.sala, data: s.dia, inicio: '08:00', fim: '10:00', finalidade: 'Estudo em grupo' };
  const r1 = esperar(await api('POST', '/api/reservas', { token: s.aluno, corpo: base }), 201);
  assert.equal(r1.status, 'pendente');
  assert.equal(r1.situacao, 'pendente');
  assert.match(r1.codigo, /^R-\d{4}-\d{4,}$/);
  assert.equal(typeof r1.id, 'number', 'id de reserva é número no contrato do front');
  assert.equal(r1.minha, true);
  assert.equal(r1.recurso.nome, 'Sala 103');
  assert.equal(r1.podeCancelar, true);
  s.reservaAluno = r1.id;

  let r = await api('POST', '/api/reservas', { token: s.docente, corpo: { ...base, inicio: '09:00', fim: '11:00', finalidade: 'Reunião de pesquisa' } });
  const conflito = esperar(r, 409);
  assert.equal(conflito.campo, 'horario');
  assert.deepEqual(conflito.conflito, { inicio: '08:00', fim: '10:00' });
  assert.match(conflito.mensagem, /aguardando aprovação/);

  const casos = [
    [{ data: proximoDomingo() }, 'data'],
    [{ data: '2020-01-06' }, 'data'],
    [{ data: '2026-02-31' }, 'data'],
    [{ inicio: '08:15' }, 'inicio'],
    [{ inicio: '06:00' }, 'inicio'],
    [{ inicio: '08:00', fim: '13:00' }, 'fim'],
    [{ finalidade: '<script>alert(1)</script>' }, 'finalidade'],
    [{ recursoId: '999999' }, 'recurso']
  ];
  for (const [mudanca, campo] of casos) {
    const e = await api('POST', '/api/reservas', { token: s.docente, corpo: { ...base, inicio: '14:00', fim: '15:00', ...mudanca } });
    assert.equal(e.status, 422, JSON.stringify(mudanca) + ' ' + JSON.stringify(e.dados));
    assert.equal(e.dados.campo, campo, JSON.stringify(mudanca));
  }
  assert.equal(esperar(await api('POST', '/api/reservas', { token: s.docente, corpo: { ...base, recursoId: s.salaManut } }), 409).campo, 'recurso');
  assert.equal((await api('POST', '/api/reservas', { token: s.tecnico, corpo: { ...base, inicio: '16:00', fim: '17:00' } })).status, 403);

  const g = esperar(await api('POST', '/api/reservas', { token: s.gestor, corpo: { ...base, inicio: '10:00', fim: '12:00', finalidade: 'Aula de Cálculo I' } }), 201);
  assert.equal(g.status, 'ativa', 'reserva do gestor já sai aprovada');
  assert.equal(g.situacao, 'confirmada');
  assert.equal(g.decididoPor, s.gestorId);
  s.reservaGestor = g.id;
});

test('reservas: listas, aprovação, recusa, avisos e cancelamento', async () => {
  const minhas = esperar(await api('GET', '/api/reservas/minhas', { token: s.aluno, query: { tipo: 'ativas' } }), 200);
  assert.deepEqual(minhas.map((r) => r.id), [s.reservaAluno]);
  esperar(await api('GET', `/api/reservas/${s.reservaAluno}`, { token: s.aluno }), 200);
  assert.equal((await api('GET', `/api/reservas/${s.reservaGestor}`, { token: s.aluno })).status, 404);

  const pendentes = esperar(await api('GET', '/api/reservas', { token: s.gestor, query: { situacao: 'pendente' } }), 200);
  assert.deepEqual(pendentes.map((r) => r.id), [s.reservaAluno]);
  assert.equal(pendentes[0].podeDecidir, true);
  assert.equal(pendentes[0].solicitante.nome, 'Ana Souza Lima');
  assert.equal(esperar(await api('GET', '/api/reservas', { token: s.gestor, query: { busca: 'calculo' } }), 200).length, 0, 'busca procura código, recurso e nome');
  assert.equal(esperar(await api('GET', '/api/reservas', { token: s.gestor, query: { busca: 'souza', data: s.dia } }), 200).length, 1);

  assert.equal(esperar(await api('PATCH', `/api/reservas/${s.reservaAluno}/recusar`, { token: s.gestor, corpo: { motivo: 'abc' } }), 422).campo, 'motivo');
  assert.equal((await api('PATCH', `/api/reservas/${s.reservaAluno}/aprovar`, { token: s.aluno, corpo: {} })).status, 403);
  const aprovada = esperar(await api('PATCH', `/api/reservas/${s.reservaAluno}/aprovar`, { token: s.gestor, corpo: {} }), 200);
  assert.equal(aprovada.status, 'ativa');
  assert.equal(aprovada.situacao, 'confirmada');
  assert.equal(aprovada.avisoPendente, true);
  assert.equal(esperar(await api('PATCH', `/api/reservas/${s.reservaAluno}/aprovar`, { token: s.gestor, corpo: {} }), 409).mensagem, 'Esta solicitação já foi analisada.');

  assert.equal(esperar(await api('GET', '/api/reservas/avisos', { token: s.aluno }), 200).length, 1);
  esperar(await api('POST', '/api/reservas/avisos/vistos', { token: s.aluno, corpo: { ids: [s.reservaAluno, 'x'] } }), 200);
  assert.equal(esperar(await api('GET', '/api/reservas/avisos', { token: s.aluno }), 200).length, 0);

  const segunda = esperar(await api('POST', '/api/reservas', { token: s.aluno, corpo: { recursoId: s.sala, data: s.dia, inicio: '12:00', fim: '13:00', finalidade: 'Monitoria de Física' } }), 201);
  const recusada = esperar(await api('PATCH', `/api/reservas/${segunda.id}/recusar`, { token: s.gestor, corpo: { motivo: 'Sala reservada para evento.' } }), 200);
  assert.equal(recusada.status, 'recusada');
  assert.equal(recusada.motivoRecusa, 'Sala reservada para evento.');
  const historico = esperar(await api('GET', '/api/reservas/minhas', { token: s.aluno, query: { tipo: 'historico' } }), 200);
  assert.deepEqual(historico.map((r) => r.situacao), ['recusada']);

  const terceira = esperar(await api('POST', '/api/reservas', { token: s.aluno, corpo: { recursoId: s.sala, data: s.dia, inicio: '14:00', fim: '15:00', finalidade: 'Grupo de estudos' } }), 201);
  assert.equal((await api('PATCH', `/api/reservas/${terceira.id}/cancelar`, { token: s.docente, corpo: {} })).status, 403);
  const cancelada = esperar(await api('PATCH', `/api/reservas/${terceira.id}/cancelar`, { token: s.aluno, corpo: {} }), 200);
  assert.equal(cancelada.status, 'cancelada');
  assert.equal(cancelada.canceladoPor, 'usuario');
  assert.equal((await api('PATCH', `/api/reservas/${terceira.id}/cancelar`, { token: s.aluno, corpo: {} })).status, 409);

  const disp = esperar(await api('GET', '/api/recursos/disponibilidade', { token: s.aluno, query: { data: s.dia, inicio: '09:00', fim: '10:00' } }), 200);
  assert.deepEqual(disp[s.sala], { livre: false, proximoLivre: '12:00' });
  assert.deepEqual(disp[s.projetor], { livre: true, proximoLivre: null });
  assert.equal((await api('GET', '/api/recursos/disponibilidade', { token: s.aluno, query: { data: 'amanha' } })).status, 422);

  const ocupAluno = esperar(await api('GET', `/api/recursos/${s.sala}/ocupacao`, { token: s.aluno, query: { de: s.dia, ate: s.dia } }), 200);
  assert.deepEqual(ocupAluno.map((o) => [o.inicio, o.fim, o.minha, o.solicitante]), [['08:00', '10:00', true, null], ['10:00', '12:00', false, null]]);
  const ocupGestor = esperar(await api('GET', `/api/recursos/${s.sala}/ocupacao`, { token: s.gestor, query: { de: s.dia } }), 200);
  assert.deepEqual(ocupGestor.map((o) => o.solicitante), ['Ana Souza Lima', 'Gestor Teste']);

  const est = esperar(await api('GET', '/api/gestor/estatisticas', { token: s.gestor }), 200);
  for (const k of ['reservasHoje', 'emAndamento', 'recursosAtivos', 'salasAtivas', 'equipamentosAtivos', 'emManutencao', 'inativos', 'solicitacoesAcesso', 'chamadosAbertos', 'pendentes']) {
    assert.equal(typeof est[k], 'number', k);
  }
  assert.equal(est.recursosAtivos, 3);
  assert.equal(est.emManutencao, 1);
  assert.equal(est.pendentes, 0);

  assert.deepEqual(esperar(await api('GET', `/api/recursos/${s.sala}/resumo`, { token: s.gestor }), 200), { total: 4, futuras: 2 });
});

test('recursos: inativar cancela as reservas futuras; exclusão só sem histórico', async () => {
  const temp = esperar(await api('POST', '/api/recursos', { token: s.gestor, corpo: { nome: 'Sala 999', categoria: 'sala', patrimonio: 'Z-999', local: 'Bloco Z', capacidade: 10, descricao: '', status: 'disponivel' } }), 201);
  esperar(await api('POST', '/api/reservas', { token: s.gestor, corpo: { recursoId: temp.id, data: s.dia, inicio: '08:00', fim: '09:00', finalidade: 'Reunião de colegiado' } }), 201);
  const inativo = esperar(await api('PATCH', `/api/recursos/${temp.id}/status`, { token: s.gestor, corpo: { status: 'inativo' } }), 200);
  assert.equal(inativo.status, 'inativo');
  assert.equal(inativo.canceladas, 1);
  assert.equal((await api('GET', `/api/recursos/${temp.id}`, { token: s.aluno })).status, 404, 'inativo some para quem não é gestor');
  esperar(await api('GET', `/api/recursos/${temp.id}`, { token: s.gestor }), 200);
  const comInativos = esperar(await api('GET', '/api/recursos', { token: s.gestor, query: { incluirInativos: 'true' } }), 200);
  assert.ok(comInativos.some((x) => x.id === temp.id));
  assert.match(esperar(await api('DELETE', `/api/recursos/${temp.id}`, { token: s.gestor }), 409).mensagem, /Inative-o/);

  const nb = esperar(await api('POST', '/api/recursos', { token: s.gestor, corpo: { nome: 'Notebook Dell 01', categoria: 'equipamento', patrimonio: 'PAT-5101', local: 'Secretaria', descricao: '', status: 'disponivel' } }), 201);
  assert.deepEqual(esperar(await api('DELETE', `/api/recursos/${nb.id}`, { token: s.gestor }), 200), { ok: true });
  assert.equal((await api('GET', `/api/recursos/${nb.id}`, { token: s.gestor })).status, 404);
});

test('atendimento: retirada, devolução com defeito e agenda', async (t) => {
  const agora = D.agoraLocal();
  const slot = Math.floor(agora.minutos / 30) * 30;
  if (D.diaDaSemana(agora.data) === 0 || slot < 7 * 60 || slot + 60 > 22 * 60) {
    t.skip('instituto fechado neste horário');
    return;
  }
  const { rows: [r] } = await admin.query(
    `INSERT INTO reservas (codigo, "recursoId", "usuarioId", data, inicio, fim, finalidade, status, "decididoPor", "decididoEm")
     VALUES ('R-2026-9001', $1, $2, $3, $4, $5, 'Aula prática de Redes', 'ativa', $6, now()) RETURNING id`,
    [s.lab, s.alunoId, agora.data, D.hhmm(slot), D.hhmm(slot + 60), s.gestorId]);
  const antigo = diaUtilAnterior();
  const { rows: [velha] } = await admin.query(
    `INSERT INTO reservas (codigo, "recursoId", "usuarioId", data, inicio, fim, finalidade, status, "decididoPor", "decididoEm", "retiradaEm", "retiradaPor")
     VALUES ('R-2026-9002', $1, $2, $3, '08:00', '09:00', 'Apresentação de TCC', 'ativa', $4, now(), now() - interval '2 days', $5) RETURNING id`,
    [s.projetor, s.alunoId, antigo, s.gestorId, s.tecnicoId]);

  assert.equal((await api('GET', '/api/atendimento/agenda', { token: s.aluno, query: { data: agora.data } })).status, 403);
  const agenda = esperar(await api('GET', '/api/atendimento/agenda', { token: s.tecnico, query: { data: agora.data } }), 200);
  const item = agenda.itens.find((x) => x.id === r.id);
  assert.equal(item.etapa, 'retirar');
  assert.equal(item.solicitante.nome, 'Ana Souza Lima');
  assert.deepEqual(agenda.atrasadosOutrosDias.map((x) => [x.id, x.etapa]), [[velha.id, 'atrasado']]);

  assert.match(esperar(await api('PATCH', `/api/reservas/${s.reservaAluno}/retirada`, { token: s.tecnico, corpo: {} }), 409).mensagem, /liberada a partir das 07:00/);
  assert.match(esperar(await api('PATCH', `/api/reservas/${r.id}/devolucao`, { token: s.tecnico, corpo: { estado: 'ok' } }), 409).mensagem, /Registre a retirada/);
  const ret = esperar(await api('PATCH', `/api/reservas/${r.id}/retirada`, { token: s.tecnico, corpo: { obs: 'Chave entregue' } }), 200);
  assert.equal(ret.etapa, 'em_uso');
  assert.equal(ret.retiradaPorNome, 'Carla Dias');
  assert.equal(ret.obsEntrega, 'Retirada: Chave entregue');
  assert.equal((await api('PATCH', `/api/reservas/${r.id}/retirada`, { token: s.tecnico, corpo: {} })).status, 409);

  assert.equal(esperar(await api('PATCH', `/api/reservas/${r.id}/devolucao`, { token: s.tecnico, corpo: { estado: 'defeito', defeito: 'curto' } }), 422).campo, 'defeito');
  const dev = esperar(await api('PATCH', `/api/reservas/${r.id}/devolucao`, { token: s.tecnico, corpo: { estado: 'defeito', defeito: 'Dois computadores não ligam mais.', prioridade: 'alta', obs: 'Avisado ao professor' } }), 200);
  assert.equal(dev.reserva.etapa, 'devolvido');
  assert.equal(dev.reserva.estadoDevolucao, 'defeito');
  assert.equal(dev.reserva.obsEntrega, 'Retirada: Chave entregue · Devolução: Avisado ao professor');
  assert.match(dev.chamado.codigo, /^CH-\d{4,}$/);
  assert.equal(dev.chamado.origem, 'devolucao');
  assert.equal(dev.chamado.reservaId, r.id);
  assert.equal(dev.chamado.recurso.status, 'manutencao', 'recurso com defeito sai das reservas');

  const est = esperar(await api('GET', '/api/atendimento/estatisticas', { token: s.tecnico }), 200);
  assert.equal(est.atrasados, 1);
  assert.ok(est.chamadosAbertos >= 1);
});

test('chamados: abrir, iniciar e concluir liberando o recurso', async () => {
  assert.equal(esperar(await api('POST', '/api/chamados', { token: s.tecnico, corpo: { recursoId: s.projetor, descricao: 'Fraco', prioridade: 'media' } }), 422).campo, 'descricao');
  assert.equal(esperar(await api('POST', '/api/chamados', { token: s.tecnico, corpo: { recursoId: s.projetor, descricao: 'Imagem do projetor muito fraca.', prioridade: 'urgente' } }), 422).campo, 'prioridade');
  const ch = esperar(await api('POST', '/api/chamados', { token: s.tecnico, corpo: { recursoId: s.projetor, descricao: 'Imagem do projetor muito fraca.', prioridade: 'media', bloquear: true, origem: 'hacker' } }), 201);
  assert.equal(ch.status, 'aberto');
  assert.equal(ch.origem, 'manual', 'origem não vem do cliente');
  assert.equal(ch.recurso.status, 'manutencao');
  assert.equal(ch.abertoPorNome, 'Carla Dias');
  assert.equal(typeof ch.id, 'number');

  const abertos = esperar(await api('GET', '/api/chamados', { token: s.gestor, query: { status: 'abertos' } }), 200);
  assert.ok(abertos.some((c) => c.id === ch.id));
  assert.ok(abertos.every((c, i) => i === 0 || ({ alta: 0, media: 1, baixa: 2 })[abertos[i - 1].prioridade] <= ({ alta: 0, media: 1, baixa: 2 })[c.prioridade]), 'ordenado por prioridade');
  assert.equal(esperar(await api('GET', '/api/chamados', { token: s.tecnico, query: { busca: 'PAT-0001' } }), 200).length, 1);
  esperar(await api('GET', `/api/chamados/${ch.id}`, { token: s.tecnico }), 200);

  const ini = esperar(await api('PATCH', `/api/chamados/${ch.id}/iniciar`, { token: s.tecnico, corpo: {} }), 200);
  assert.equal(ini.status, 'andamento');
  assert.equal(ini.iniciadoPorNome, 'Carla Dias');
  assert.equal((await api('PATCH', `/api/chamados/${ch.id}/iniciar`, { token: s.tecnico, corpo: {} })).status, 409);
  assert.equal(esperar(await api('PATCH', `/api/chamados/${ch.id}/concluir`, { token: s.tecnico, corpo: { solucao: 'ok' } }), 422).campo, 'solucao');
  const fim = esperar(await api('PATCH', `/api/chamados/${ch.id}/concluir`, { token: s.gestor, corpo: { solucao: 'Lâmpada trocada e projetor testado.', liberar: true } }), 200);
  assert.equal(fim.status, 'concluido');
  assert.equal(fim.concluidoPorNome, 'Gestor Teste');
  assert.equal(fim.liberado, true);
  assert.equal(fim.outrosAbertos, false);
  assert.equal(esperar(await api('GET', `/api/recursos/${s.projetor}`, { token: s.aluno }), 200).status, 'disponivel');
  assert.equal((await api('PATCH', `/api/chamados/${ch.id}/concluir`, { token: s.gestor, corpo: { solucao: 'De novo.' } })).status, 409);
  assert.equal(esperar(await api('GET', '/api/chamados', { token: s.gestor, query: { status: 'concluido' } }), 200)[0].id, ch.id);
});

test('recuperação de senha: e-mail com o link, validação e troca', async () => {
  assert.equal(esperar(await api('POST', '/api/auth/recuperar-senha', { corpo: { email: 'x@gmail.com' } }), 422).campo, 'email');
  const antes = emails.length;
  const nada = esperar(await api('POST', '/api/auth/recuperar-senha', { corpo: { email: 'naoexiste@ufam.edu.br' } }), 200);
  assert.equal(nada.linkDemo, null);
  const r = esperar(await api('POST', '/api/auth/recuperar-senha', { corpo: { email: 'bruno.lima@ufam.edu.br' } }), 200);
  assert.equal(r.mensagem, nada.mensagem, 'mesma mensagem para quem tem e quem não tem conta');
  assert.equal(r.linkDemo, null, 'com o e-mail configurado, o link não aparece na tela');

  const msg = await esperarEmail(antes + 1);
  assert.deepEqual(msg.para, ['bruno.lima@ufam.edu.br'], 'só a conta que existe recebe e-mail');
  assert.equal(msg.de, 'nao-responda@horacerta.test');
  assert.match(cabecalhoDoEmail(msg.bruto, 'Subject'), /Hora Certa — crie uma nova senha/);
  const corpo = corpoDoEmail(msg.bruto);
  assert.match(corpo, /Olá, Bruno!/);
  assert.match(corpo, /vale por 30 minutos/);
  const link = corpo.match(/http:\/\/hora-certa\.test\/redefinir-senha\.html\?token=([0-9a-f]{64})/);
  assert.ok(link, 'o e-mail traz o link completo de redefinição');
  const token = link[1];

  esperar(await api('POST', '/api/auth/recuperar-senha', { corpo: { email: 'bruno.lima@ufam.edu.br' } }), 200);
  await new Promise((ok) => setTimeout(ok, 1500));
  assert.equal(emails.length, antes + 1, 'pedido repetido em menos de 1 minuto não manda outro e-mail');
  await assert.rejects(
    require('../src/services/emailService').enviarRecuperacao({ nome: 'Fulano Teste', email: 'fulano@gmail.com' }, APP_URL),
    /só é enviado para e-mails @ufam\.edu\.br/);
  assert.equal(emails.length, antes + 1, 'nenhum e-mail sai para endereço fora do domínio institucional');

  const { rows } = await admin.query('SELECT "tokenHash" FROM tokens');
  assert.notEqual(rows[0].tokenHash, token, 'o banco guarda só o hash do token');

  assert.equal(esperar(await api('GET', `/api/auth/redefinir-senha/${token}`), 200).emailMascarado, 'br•••@ufam.edu.br');
  assert.equal((await api('GET', `/api/auth/redefinir-senha/${'f'.repeat(64)}`)).status, 400);
  assert.equal(esperar(await api('POST', '/api/auth/redefinir-senha', { corpo: { token, senha: 'fraca' } }), 422).campo, 'senha');
  esperar(await api('POST', '/api/auth/redefinir-senha', { corpo: { token, senha: 'Bruno2026' } }), 200);
  assert.equal((await api('POST', '/api/auth/redefinir-senha', { corpo: { token, senha: 'Bruno2027' } })).status, 400, 'o link vale uma vez só');
  esperar(await api('POST', '/api/auth/login', { corpo: { email: 'bruno.lima@ufam.edu.br', senha: 'Bruno2026' } }), 200);
});

test('usuários: exclusão só de contas sem histórico', async () => {
  const davi = esperar(await api('POST', '/api/auth/cadastro', { corpo: { nome: 'Davi Rocha', email: 'davi.rocha@ufam.edu.br', matricula: '5001001', vinculo: 'discente', senha: 'Senha123' } }), 201);
  assert.deepEqual(esperar(await api('DELETE', `/api/usuarios/${davi.usuario.id}`, { token: s.gestor }), 200), { ok: true });
  assert.equal((await api('GET', `/api/usuarios/${davi.usuario.id}`, { token: s.gestor })).status, 404);
  assert.equal((await api('GET', '/api/usuarios/me', { token: davi.token })).status, 401, 'token de conta excluída deixa de valer');
  assert.equal((await api('DELETE', `/api/usuarios/${s.alunoId}`, { token: s.gestor })).status, 409);
  assert.equal((await api('DELETE', `/api/usuarios/${s.gestorId}`, { token: s.gestor })).status, 403);
});

test('erros: JSON inválido e ids inválidos', async () => {
  assert.match(esperar(await api('POST', '/api/auth/login', { bruto: '{nao é json' }), 400).mensagem, /JSON válido/);
  assert.equal((await api('GET', '/api/reservas/abc', { token: s.aluno })).status, 404);
  assert.equal((await api('PATCH', '/api/chamados/99999999999/iniciar', { token: s.tecnico, corpo: {} })).status, 404);
  assert.equal((await api('PATCH', '/api/reservas/0/cancelar', { token: s.aluno, corpo: {} })).status, 404);
});
