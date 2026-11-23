/* Controller: autenticação (rotas /api/auth/...). Só lê a requisição e chama o service. */
const auth = require('../services/authService');

const corpo = (req) => req.body || {};

/** POST /auth/login — { email, senha } -> { token, usuario } */
async function login(req, res) {
  const { email, senha } = corpo(req);
  res.json(await auth.login(email, senha));
}

/** POST /auth/cadastro — { nome, email, matricula, vinculo, senha } -> 201 { token, usuario } */
async function cadastrar(req, res) {
  res.status(201).json(await auth.cadastrar(corpo(req)));
}

/** POST /auth/recuperar-senha — { email } -> { mensagem, linkDemo } */
async function solicitarRecuperacao(req, res) {
  res.json(await auth.solicitarRecuperacao(corpo(req).email));
}

/** GET /auth/redefinir-senha/:token -> { emailMascarado } */
async function validarToken(req, res) {
  res.json(await auth.validarToken(req.params.token));
}

/** POST /auth/redefinir-senha — { token, senha } -> { ok: true } */
async function redefinirSenha(req, res) {
  const { token, senha } = corpo(req);
  res.json(await auth.redefinirSenha(token, senha));
}

module.exports = { login, cadastrar, solicitarRecuperacao, validarToken, redefinirSenha };
