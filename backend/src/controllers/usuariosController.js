/* Controller: usuários (rotas /api/usuarios/...). */
const usuarios = require('../services/usuariosService');
const { param, bool } = require('../utils/geral');

const corpo = (req) => req.body || {};

// ---------- Próprio usuário ----------
async function meusDados(req, res) {
  res.json(usuarios.meusDados(req.usuario));
}
async function atualizarPerfil(req, res) {
  res.json(await usuarios.atualizarPerfil(req.usuario, corpo(req)));
}
async function alterarSenha(req, res) {
  res.json(await usuarios.alterarSenha(req.usuario, corpo(req)));
}
async function atualizarFoto(req, res) {
  res.json(await usuarios.atualizarFoto(req.usuario, corpo(req).foto));
}
async function removerFoto(req, res) {
  res.json(await usuarios.removerFoto(req.usuario));
}
async function solicitarAcesso(req, res) {
  res.json(await usuarios.solicitarAcesso(req.usuario, corpo(req).tipo));
}
async function cancelarSolicitacaoAcesso(req, res) {
  res.json(await usuarios.cancelarSolicitacaoAcesso(req.usuario));
}

// ---------- Gestor ----------
async function listarSolicitacoesAcesso(req, res) {
  res.json(await usuarios.listarSolicitacoesAcesso());
}
async function decidirSolicitacaoAcesso(req, res) {
  res.json(await usuarios.decidirSolicitacaoAcesso(req.params.id, bool(corpo(req).aprovar)));
}
async function listarUsuarios(req, res) {
  const q = req.query;
  res.json(await usuarios.listarUsuarios({
    busca: param(q, 'busca'), perfil: param(q, 'perfil'), vinculo: param(q, 'vinculo')
  }));
}
async function obterUsuario(req, res) {
  res.json(await usuarios.obterUsuario(req.params.id));
}
async function alterarPerfilUsuario(req, res) {
  res.json(await usuarios.alterarPerfilUsuario(req.usuario, req.params.id, corpo(req).perfil));
}
async function excluirUsuario(req, res) {
  res.json(await usuarios.excluirUsuario(req.usuario, req.params.id));
}

module.exports = {
  meusDados, atualizarPerfil, alterarSenha, atualizarFoto, removerFoto, solicitarAcesso, cancelarSolicitacaoAcesso,
  listarSolicitacoesAcesso, decidirSolicitacaoAcesso, listarUsuarios, obterUsuario, alterarPerfilUsuario, excluirUsuario
};
