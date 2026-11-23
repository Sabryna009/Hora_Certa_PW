const reservas = require('../services/reservasService');
const { param } = require('../utils/geral');

const corpo = (req) => req.body || {};
const filtros = (q, nomes) => Object.fromEntries(nomes.map((n) => [n, param(q, n)]));

// ---------- Reservas ----------
async function criar(req, res) {
  res.status(201).json(await reservas.criarReserva(req.usuario, corpo(req)));
}
async function minhas(req, res) {
  res.json(await reservas.minhasReservas(req.usuario, filtros(req.query, ['tipo', 'categoria', 'de', 'ate', 'situacao'])));
}
async function obter(req, res) {
  res.json(await reservas.obterReserva(req.usuario, req.params.id));
}
async function cancelar(req, res) {
  res.json(await reservas.cancelarReserva(req.usuario, req.params.id));
}
async function todas(req, res) {
  res.json(await reservas.todasReservas(req.usuario,
    filtros(req.query, ['busca', 'data', 'categoria', 'de', 'ate', 'situacao', 'ordem'])));
}

// ---------- Aprovação (gestor) ----------
async function aprovar(req, res) {
  res.json(await reservas.decidirReserva(req.usuario, req.params.id, true));
}
async function recusar(req, res) {
  res.json(await reservas.decidirReserva(req.usuario, req.params.id, false, corpo(req).motivo));
}

// ---------- Avisos ----------
async function avisos(req, res) {
  res.json(await reservas.avisos(req.usuario));
}
async function marcarAvisosVistos(req, res) {
  res.json(await reservas.marcarAvisosVistos(req.usuario, corpo(req).ids));
}

// ---------- Painel do gestor ----------
async function estatisticas(req, res) {
  res.json(await reservas.estatisticas());
}

module.exports = { criar, minhas, obter, cancelar, todas, aprovar, recusar, avisos, marcarAvisosVistos, estatisticas };
