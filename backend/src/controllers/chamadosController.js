/* Controller: chamados de manutenção (rotas /api/chamados/...). */
const chamados = require('../services/chamadosService');
const { param } = require('../utils/geral');

const corpo = (req) => req.body || {};

async function listar(req, res) {
  const q = req.query;
  res.json(await chamados.listarChamados({ status: param(q, 'status'), busca: param(q, 'busca'), prioridade: param(q, 'prioridade') }));
}
async function obter(req, res) {
  res.json(await chamados.obterChamado(req.params.id));
}
async function abrir(req, res) {
  res.status(201).json(await chamados.abrirChamado(req.usuario, corpo(req)));
}
async function iniciar(req, res) {
  res.json(await chamados.iniciarChamado(req.usuario, req.params.id));
}
async function concluir(req, res) {
  res.json(await chamados.concluirChamado(req.usuario, req.params.id, corpo(req)));
}

module.exports = { listar, obter, abrir, iniciar, concluir };
