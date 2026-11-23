const recursos = require('../services/recursosService');
const { param, paramBool } = require('../utils/geral');

const corpo = (req) => req.body || {};

// ---------- Consultas ----------
async function listar(req, res) {
  const q = req.query;
  res.json(await recursos.listarRecursos(req.usuario, {
    busca: param(q, 'busca'),
    categoria: param(q, 'categoria'),
    status: param(q, 'status'),
    incluirInativos: paramBool(q, 'incluirInativos')
  }));
}
async function obter(req, res) {
  res.json(await recursos.obterRecurso(req.usuario, req.params.id));
}

// ---------- CRUD do gestor ----------
async function criar(req, res) {
  res.status(201).json(await recursos.criarRecurso(corpo(req)));
}
async function atualizar(req, res) {
  res.json(await recursos.atualizarRecurso(req.params.id, corpo(req)));
}
async function alterarStatus(req, res) {
  res.json(await recursos.alterarStatusRecurso(req.params.id, corpo(req).status));
}
async function resumo(req, res) {
  res.json(await recursos.resumoRecurso(req.params.id));
}
async function excluir(req, res) {
  res.json(await recursos.excluirRecurso(req.params.id));
}

// ---------- Agenda e disponibilidade ----------
async function ocupacao(req, res) {
  res.json(await recursos.ocupacao(req.usuario, req.params.id, param(req.query, 'de'), param(req.query, 'ate')));
}
async function disponibilidade(req, res) {
  const q = req.query;
  res.json(await recursos.disponibilidade({ data: param(q, 'data'), inicio: param(q, 'inicio'), fim: param(q, 'fim') }));
}

module.exports = { listar, obter, criar, atualizar, alterarStatus, resumo, excluir, ocupacao, disponibilidade };
