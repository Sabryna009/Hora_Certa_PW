const auth = require('../services/authService');

const corpo = (req) => req.body || {};

// ---------- Autenticação ----------
async function login(req, res) {
  const { email, senha } = corpo(req);
  res.json(await auth.login(email, senha));
}

async function cadastrar(req, res) {
  res.status(201).json(await auth.cadastrar(corpo(req)));
}

async function solicitarRecuperacao(req, res) {
  res.json(await auth.solicitarRecuperacao(corpo(req).email));
}

async function validarToken(req, res) {
  res.json(await auth.validarToken(req.params.token));
}

async function redefinirSenha(req, res) {
  const { token, senha } = corpo(req);
  res.json(await auth.redefinirSenha(token, senha));
}

module.exports = { login, cadastrar, solicitarRecuperacao, validarToken, redefinirSenha };
