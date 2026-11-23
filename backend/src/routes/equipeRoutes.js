/* Rotas da equipe e do painel do gestor:
   /api/atendimento/..., /api/chamados/... e /api/gestor/... (todas exigem login) */
const { Router } = require('express');
const atendimento = require('../controllers/atendimentoController');
const chamados = require('../controllers/chamadosController');
const reservas = require('../controllers/reservasController');
const { exigirGestor, exigirEquipe } = require('../middlewares/autenticacao');

const atendimentoRoutes = Router();
atendimentoRoutes.use(exigirEquipe);
atendimentoRoutes.get('/agenda', atendimento.agenda);
atendimentoRoutes.get('/estatisticas', atendimento.estatisticas);

const chamadosRoutes = Router();
chamadosRoutes.use(exigirEquipe);
chamadosRoutes.get('/', chamados.listar);
chamadosRoutes.post('/', chamados.abrir);
chamadosRoutes.get('/:id', chamados.obter);
chamadosRoutes.patch('/:id/iniciar', chamados.iniciar);
chamadosRoutes.patch('/:id/concluir', chamados.concluir);

const gestorRoutes = Router();
gestorRoutes.use(exigirGestor);
gestorRoutes.get('/estatisticas', reservas.estatisticas);

module.exports = { atendimentoRoutes, chamadosRoutes, gestorRoutes };
