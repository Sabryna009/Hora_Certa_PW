/* Controller: atendimento da equipe (agenda, retirada e devolução). */
const atendimento = require('../services/atendimentoService');
const { param } = require('../utils/geral');

const corpo = (req) => req.body || {};

async function agenda(req, res) {
  res.json(await atendimento.agendaAtendimento(req.usuario, param(req.query, 'data')));
}
async function retirada(req, res) {
  res.json(await atendimento.registrarRetirada(req.usuario, req.params.id, corpo(req).obs));
}
async function devolucao(req, res) {
  res.json(await atendimento.registrarDevolucao(req.usuario, req.params.id, corpo(req)));
}
async function estatisticas(req, res) {
  res.json(await atendimento.estatisticasEquipe());
}

module.exports = { agenda, retirada, devolucao, estatisticas };
