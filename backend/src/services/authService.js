const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config');
const db = require('../db');
const V = require('../validacoes');
const { erro } = require('../erros');
const { texto } = require('../utils/geral');
const { usuarioPublico } = require('./formatos');
const correio = require('./emailService');

const R = config.regras;
const MSG_LINK = 'Este link é inválido ou já expirou. Peça um novo.';

const HASH_FALSO = bcrypt.hashSync('nao-existe-' + crypto.randomBytes(8).toString('hex'), config.bcryptCusto);

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

// ---------- Token de login ----------
function gerarToken(u) {
  return jwt.sign({ perfil: u.perfil }, config.jwt.segredo, {
    subject: String(u.id),
    expiresIn: config.jwt.expiraEm,
    algorithm: 'HS256'
  });
}

// ---------- Login ----------
async function login(email, senha) {
  const e = texto(email).toLowerCase();
  if (!e || typeof senha !== 'string' || !senha) throw erro('Informe e-mail e senha.');
  const contar = e.length >= 3 && e.length <= 120;

  if (contar) {
    const { rows: [reg] } = await db.query(
      `SELECT "bloqueadoAte" IS NOT NULL AND "bloqueadoAte" > now() AS bloqueado,
              "bloqueadoAte" IS NOT NULL AND "bloqueadoAte" <= now() AS venceu,
              ceil(extract(epoch FROM "bloqueadoAte" - now()) / 60)::int AS minutos
         FROM tentativas WHERE email = $1`, [e]);
    if (reg && reg.venceu) await db.query('DELETE FROM tentativas WHERE email = $1', [e]);
    else if (reg && reg.bloqueado) {
      throw erro(`Muitas tentativas sem sucesso. Tente de novo em ${Math.max(1, reg.minutos)} min ou redefina sua senha.`, 429);
    }
  }

  const { rows: [u] } = await db.query('SELECT * FROM usuarios WHERE email = $1', [e]);
  const senhaCerta = await bcrypt.compare(senha, u ? u.senhaHash : HASH_FALSO);

  if (!u || !senhaCerta) {
    if (!contar) throw erro('E-mail ou senha incorretos.', 401);
    const { rows: [t] } = await db.query(
      `INSERT INTO tentativas (email, contagem, "atualizadoEm") VALUES ($1, 1, now())
       ON CONFLICT (email) DO UPDATE SET contagem = tentativas.contagem + 1, "atualizadoEm" = now()
       RETURNING contagem`, [e]);
    if (t.contagem >= R.MAX_TENTATIVAS_LOGIN) {
      await db.query(
        `UPDATE tentativas SET "bloqueadoAte" = now() + make_interval(mins => $2), "atualizadoEm" = now() WHERE email = $1`,
        [e, R.BLOQUEIO_MIN]);
      throw erro(`Acesso bloqueado por ${R.BLOQUEIO_MIN} minutos após ${R.MAX_TENTATIVAS_LOGIN} tentativas erradas.`, 429);
    }
    const restam = R.MAX_TENTATIVAS_LOGIN - t.contagem;
    throw erro(`E-mail ou senha incorretos.${restam <= 2 ? ` Restam ${restam} tentativa(s) antes do bloqueio.` : ''}`, 401);
  }

  if (contar) await db.query('DELETE FROM tentativas WHERE email = $1', [e]);
  return { token: gerarToken(u), usuario: usuarioPublico(u) };
}

// ---------- Cadastro ----------
async function cadastrar(d = {}) {
  const dados = {
    nome: V.normalizarNome(d.nome),
    email: texto(d.email).toLowerCase(),
    matricula: texto(d.matricula),
    vinculo: d.vinculo,
    senha: typeof d.senha === 'string' ? d.senha : ''
  };
  V.verificar([
    ['nome', V.nome(dados.nome)],
    ['email', V.email(dados.email)],
    ['matricula', V.matricula(dados.matricula)],
    ['vinculo', V.vinculo(dados.vinculo)],
    ['senha', V.senha(dados.senha)]
  ]);

  const { rows: existentes } = await db.query(
    'SELECT email = $1 AS mesmo_email FROM usuarios WHERE email = $1 OR matricula = $2', [dados.email, dados.matricula]);
  if (existentes.some((x) => x.mesmo_email)) {
    throw erro('Já existe uma conta com este e-mail. Tente entrar ou recuperar a senha.', 409, 'email');
  }
  if (existentes.length) throw erro('Esta matrícula/SIAPE já está cadastrada.', 409, 'matricula');

  const senhaHash = await bcrypt.hash(dados.senha, config.bcryptCusto);
  const { rows: [u] } = await db.query(
    `INSERT INTO usuarios (nome, email, matricula, vinculo, "senhaHash")
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [dados.nome, dados.email, dados.matricula, dados.vinculo, senhaHash]);
  return { token: gerarToken(u), usuario: usuarioPublico(u) };
}

// ---------- Recuperação de senha ----------
async function solicitarRecuperacao(email) {
  const e = texto(email).toLowerCase();
  const msg = V.email(e);
  if (msg) throw erro(msg, 422, 'email');

  const { rows: [u] } = await db.query('SELECT id, nome, email FROM usuarios WHERE email = $1', [e]);
  let linkDemo = null;
  if (u) {
    const token = crypto.randomBytes(32).toString('hex');
    const criado = await db.transacao(async (c) => {
      const { rowCount: recente } = await c.query(
        `SELECT 1 FROM tokens WHERE "usuarioId" = $1 AND "criadoEm" > now() - make_interval(secs => $2)`,
        [u.id, R.REENVIO_RECUPERACAO_SEG]);
      if (recente) return false;
      await c.query('DELETE FROM tokens WHERE "usuarioId" = $1', [u.id]);
      await c.query(
        `INSERT INTO tokens ("tokenHash", "usuarioId", "expiraEm")
         VALUES ($1, $2, now() + make_interval(mins => $3))`,
        [sha256(token), u.id, R.TOKEN_RECUPERACAO_MIN]);
      return true;
    });
    if (criado) {
      const caminho = 'redefinir-senha.html?token=' + token;
      const link = `${config.appUrl}/${caminho}`;
      if (config.email.configurado) enviarEmailRecuperacao(u, link);
      else if (!config.producao) console.log(`[recuperação de senha] ${u.email}: ${link}`);
      if (config.mostrarLinkRecuperacao) linkDemo = caminho;
    }
  }
  return { mensagem: 'Se o e-mail estiver cadastrado, você receberá um link para criar uma nova senha.', linkDemo };
}

function enviarEmailRecuperacao(u, link) {
  correio.enviarRecuperacao(u, link)
    .then(() => {
      if (config.logRequisicoes) console.log(`[e-mail] link de recuperação enviado para ${u.email}`);
    })
    .catch((err) => console.error(`[e-mail] não foi possível enviar para ${u.email}: ${err.message}`));
}

async function buscarToken(executor, token, travar = false) {
  if (typeof token !== 'string' || token.length < 16 || token.length > 200) return null;
  const { rows: [t] } = await executor.query(
    `SELECT t.id, t."usuarioId", u.email
       FROM tokens t JOIN usuarios u ON u.id = t."usuarioId"
      WHERE t."tokenHash" = $1 AND NOT t.usado AND t."expiraEm" > now()
      ${travar ? 'FOR UPDATE OF t' : ''}`, [sha256(token)]);
  return t || null;
}

async function validarToken(token) {
  const t = await buscarToken(db, token);
  if (!t) throw erro(MSG_LINK, 400);
  const [nomeEmail, dominio] = t.email.split('@');
  return { emailMascarado: nomeEmail.slice(0, 2) + '•••@' + dominio };
}

async function redefinirSenha(token, senha) {
  return db.transacao(async (c) => {
    const t = await buscarToken(c, token, true);
    if (!t) throw erro(MSG_LINK, 400);
    const msg = V.senha(senha);
    if (msg) throw erro(msg, 422, 'senha');
    const senhaHash = await bcrypt.hash(senha, config.bcryptCusto);
    await c.query('UPDATE usuarios SET "senhaHash" = $1 WHERE id = $2', [senhaHash, t.usuarioId]);
    await c.query('UPDATE tokens SET usado = true WHERE "usuarioId" = $1', [t.usuarioId]);
    await c.query('DELETE FROM tentativas WHERE email = $1', [t.email]);
    return { ok: true };
  });
}

module.exports = { login, cadastrar, solicitarRecuperacao, validarToken, redefinirSenha, gerarToken };
