const path = require('path');
const crypto = require('crypto');

// ---------- Variáveis de ambiente (.env) ----------
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env'), quiet: true });

const ambiente = process.env.NODE_ENV || 'development';
const producao = ambiente === 'production';

function inteiro(nome, padrao) {
  const v = process.env[nome];
  if (v === undefined || v === '') return padrao;
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0) throw new Error(`A variável ${nome} precisa ser um número inteiro positivo.`);
  return n;
}
function booleano(nome, padrao) {
  const v = process.env[nome];
  if (v === undefined || v === '') return padrao;
  return ['true', '1', 'sim'].includes(String(v).toLowerCase());
}

// ---------- Fuso horário ----------
const fuso = process.env.FUSO_HORARIO || 'America/Manaus';
try {
  new Intl.DateTimeFormat('pt-BR', { timeZone: fuso });
} catch (e) {
  throw new Error(`FUSO_HORARIO inválido: "${fuso}". Use um nome como America/Manaus.`);
}

// ---------- Banco de dados ----------
const dbSchema = process.env.DB_SCHEMA || null;
if (dbSchema && !/^[a-z_][a-z0-9_]{0,62}$/.test(dbSchema)) {
  throw new Error('DB_SCHEMA inválido: use só letras minúsculas, números e _.');
}

// ---------- Login (JWT) ----------
let jwtSegredo = process.env.JWT_SECRET;
let jwtTemporario = false;
if (!jwtSegredo) {
  if (producao) throw new Error('Defina JWT_SECRET no .env antes de rodar em produção.');
  jwtSegredo = crypto.randomBytes(48).toString('hex');
  jwtTemporario = true;
}

// ---------- CORS ----------
const corsOrigens = (process.env.CORS_ORIGENS || '')
  .split(',').map((s) => s.trim()).filter(Boolean);

// ---------- Endereço do site ----------
const porta = inteiro('PORT', 3000);
const appUrl = (process.env.APP_URL || `http://localhost:${porta}`).trim().replace(/\/+$/, '');
if (!/^https?:\/\/[^\s/]+/.test(appUrl)) {
  throw new Error('APP_URL inválido: use o endereço completo do site, como http://localhost:3000.');
}

// ---------- E-mail (recuperação de senha) ----------
const smtpHost = (process.env.SMTP_HOST || '').trim();
const smtpUsuario = (process.env.SMTP_USER || '').trim();
const smtpPorta = inteiro('SMTP_PORT', 587);
const email = {
  configurado: Boolean(smtpHost),
  host: smtpHost || null,
  porta: smtpPorta,
  seguro: booleano('SMTP_SECURE', smtpPorta === 465),
  usuario: smtpUsuario || null,
  senha: process.env.SMTP_PASS || null,
  remetente: (process.env.EMAIL_REMETENTE || '').trim()
    || `Hora Certa <${smtpUsuario || 'nao-responda@horacerta.local'}>`
};

module.exports = {
  ambiente,
  producao,
  porta,
  appUrl,
  email,
  databaseUrl: process.env.DATABASE_URL,
  dbSchema,
  fuso,
  jwt: {
    segredo: jwtSegredo,
    expiraEm: process.env.JWT_EXPIRA_EM || '7d',
    temporario: jwtTemporario
  },
  bcryptCusto: inteiro('BCRYPT_CUSTO', 10),
  corsOrigens,
  servirFront: booleano('SERVIR_FRONT', true),
  mostrarLinkRecuperacao: booleano('MOSTRAR_LINK_RECUPERACAO', !producao && !email.configurado),
  logRequisicoes: booleano('LOG_REQUISICOES', true),

  // ---------- Regras de negócio ----------
  regras: Object.freeze({
    DOMINIO_EMAIL: 'ufam.edu.br',
    SENHA_MIN: 8,
    SENHA_MAX: 64,
    MAX_TENTATIVAS_LOGIN: 5,
    BLOQUEIO_MIN: 5,
    TOKEN_RECUPERACAO_MIN: 30,
    REENVIO_RECUPERACAO_SEG: 60,
    EXIGIR_APROVACAO: true,
    HORA_ABERTURA: 7,
    HORA_FECHAMENTO: 22,
    DIAS_PERMITIDOS: [1, 2, 3, 4, 5, 6],
    PASSO_MIN: 30,
    DURACAO_MIN_MIN: 30,
    DURACAO_MAX_MIN: 240,
    ANTECEDENCIA_MAX_DIAS: 60,
    ANTECEDENCIA_RETIRADA_MIN: 60,
    FOTO_MAX: 500000,
    OBS_MAX: 200
  })
};
