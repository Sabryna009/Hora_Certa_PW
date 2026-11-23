const { Router } = require('express');
const atendimento = require('../controllers/atendimentoController');
const chamados = require('../controllers/chamadosController');
const reservas = require('../controllers/reservasController');
const { exigirGestor, exigirEquipe } = require('../middlewares/autenticacao');

// ---------- Atendimento ----------
const atendimentoRoutes = Router();
atendimentoRoutes.use(exigirEquipe);
atendimentoRoutes.get('/agenda', atendimento.agenda);
atendimentoRoutes.get('/estatisticas', atendimento.estatisticas);

// ---------- Chamados ----------
const chamadosRoutes = Router();
chamadosRoutes.use(exigirEquipe);
chamadosRoutes.get('/', chamados.listar);
chamadosRoutes.post('/', chamados.abrir);
chamadosRoutes.get('/:id', chamados.obter);
chamadosRoutes.patch('/:id/iniciar', chamados.iniciar);
chamadosRoutes.patch('/:id/concluir', chamados.concluir);

// ---------- Painel do gestor ----------
const gestorRoutes = Router();
gestorRoutes.use(exigirGestor);
gestorRoutes.get('/estatisticas', reservas.estatisticas);

module.exports = { atendimentoRoutes, chamadosRoutes, gestorRoutes };
