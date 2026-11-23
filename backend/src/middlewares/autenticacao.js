/* =========================================================
   Hora Certa — middlewares de autenticação e permissão
   O front envia "Authorization: Bearer <token>" em todas as chamadas.
   ========================================================= */
const jwt = require('jsonwebtoken');
const config = require('../config');
const db = require('../db');
const { erro } = require('../erros');
const { idTexto } = require('../utils/geral');

/**
 * Confere o token e carrega o usuário do banco em req.usuario.
 * Buscar no banco a cada chamada garante que o perfil está atualizado
 * (ex.: o gestor acabou de mudar o acesso da pessoa).
 */
async function autenticar(req, res, next) {
  const [tipo, token] = String(req.get('authorization') || '').split(' ');
  if (tipo !== 'Bearer' || !token) throw erro('Faça login para continuar.', 401);
  let dados;
  try {
    dados = jwt.verify(token, config.jwt.segredo, { algorithms: ['HS256'] });
  } catch (e) {
    throw erro('Sua sessão expirou. Entre novamente.', 401);
  }
  const id = idTexto(dados.sub);
  const { rows: [u] } = id ? await db.query('SELECT * FROM usuarios WHERE id = $1', [id]) : { rows: [] };
  if (!u) throw erro('Sua sessão expirou. Entre novamente.', 401);
  req.usuario = u;
  next();
}

/** Só deixa passar os perfis informados. Ex.: exigirPerfil('gestor') */
function exigirPerfil(...perfis) {
  const mensagem = perfis.length === 1 && perfis[0] === 'gestor'
    ? 'Acesso permitido apenas para gestores.'
    : 'Acesso permitido apenas para técnicos e gestores.';
  return (req, res, next) => {
    if (req.usuario && perfis.includes(req.usuario.perfil)) return next();
    next(erro(mensagem, 403));
  };
}

const exigirGestor = exigirPerfil('gestor');
const exigirEquipe = exigirPerfil('tecnico', 'gestor');

module.exports = { autenticar, exigirPerfil, exigirGestor, exigirEquipe };
