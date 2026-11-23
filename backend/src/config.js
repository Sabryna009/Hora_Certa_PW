/* =========================================================
   Hora Certa — configurações do servidor
   Lê o arquivo .env da raiz do repositório e reúne as regras de
   negócio (os mesmos valores de js/config.js do front-end).
   ========================================================= */
const path = require('path');
const crypto = require('crypto');

// O .env fica na raiz do repositório (um nível acima de backend/).
// Variáveis já definidas no sistema têm prioridade sobre o arquivo.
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

// Fuso usado para saber "que horas são" na instituição (UFAM = Manaus, UTC-4).
const fuso = process.env.FUSO_HORARIO || 'America/Manaus';
try {
  new Intl.DateTimeFormat('pt-BR', { timeZone: fuso });
} catch (e) {
  throw new Error(`FUSO_HORARIO inválido: "${fuso}". Use um nome como America/Manaus.`);
}

// Schema opcional (usado pelos testes automáticos para não mexer nas tabelas reais).
const dbSchema = process.env.DB_SCHEMA || null;
if (dbSchema && !/^[a-z_][a-z0-9_]{0,62}$/.test(dbSchema)) {
  throw new Error('DB_SCHEMA inválido: use só letras minúsculas, números e _.');
}

// Segredo que assina os tokens de login (JWT).
let jwtSegredo = process.env.JWT_SECRET;
let jwtTemporario = false;
if (!jwtSegredo) {
  if (producao) throw new Error('Defina JWT_SECRET no .env antes de rodar em produção.');
  jwtSegredo = crypto.randomBytes(48).toString('hex');
  jwtTemporario = true; // os logins deixam de valer quando o servidor reinicia
}

const corsOrigens = (process.env.CORS_ORIGENS || '')
  .split(',').map((s) => s.trim()).filter(Boolean);

module.exports = {
  ambiente,
  producao,
  porta: inteiro('PORT', 3000),
  databaseUrl: process.env.DATABASE_URL,
  dbSchema,
  fuso,
  jwt: {
    segredo: jwtSegredo,
    expiraEm: process.env.JWT_EXPIRA_EM || '7d', // o front ainda controla 8 h ou 7 dias ("Manter conectado")
    temporario: jwtTemporario
  },
  bcryptCusto: inteiro('BCRYPT_CUSTO', 10),
  corsOrigens, // vazio = aceita qualquer origem
  servirFront: booleano('SERVIR_FRONT', true),
  // Sem serviço de e-mail, o link de "esqueci minha senha" volta na resposta (como no modo demonstração).
  mostrarLinkRecuperacao: booleano('MOSTRAR_LINK_RECUPERACAO', !producao),
  logRequisicoes: booleano('LOG_REQUISICOES', true),

  // Regras de negócio — mesmos valores de js/config.js
  regras: Object.freeze({
    DOMINIO_EMAIL: 'ufam.edu.br',
    SENHA_MIN: 8,
    SENHA_MAX: 64,
    MAX_TENTATIVAS_LOGIN: 5,
    BLOQUEIO_MIN: 5,
    TOKEN_RECUPERACAO_MIN: 30,
    EXIGIR_APROVACAO: true,
    HORA_ABERTURA: 7,
    HORA_FECHAMENTO: 22,
    DIAS_PERMITIDOS: [1, 2, 3, 4, 5, 6], // 0 = domingo ... 6 = sábado
    PASSO_MIN: 30,
    DURACAO_MIN_MIN: 30,
    DURACAO_MAX_MIN: 240,
    ANTECEDENCIA_MAX_DIAS: 60,
    ANTECEDENCIA_RETIRADA_MIN: 60, // a chave/equipamento pode ser retirado até 1 h antes
    FOTO_MAX: 500000,
    OBS_MAX: 200
  })
};
