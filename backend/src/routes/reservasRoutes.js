/* Rotas de reservas: /api/reservas/... (todas exigem login) */
const { Router } = require('express');
const c = require('../controllers/reservasController');
const atendimento = require('../controllers/atendimentoController');
const { exigirGestor, exigirEquipe } = require('../middlewares/autenticacao');

const router = Router();

// Caminhos fixos antes de "/:id"
router.post('/', c.criar);
router.get('/minhas', c.minhas);
router.get('/avisos', c.avisos);
router.post('/avisos/vistos', c.marcarAvisosVistos);
router.get('/', exigirGestor, c.todas);

router.get('/:id', c.obter);
router.patch('/:id/cancelar', c.cancelar);

// Aprovação (gestor)
router.patch('/:id/aprovar', exigirGestor, c.aprovar);
router.patch('/:id/recusar', exigirGestor, c.recusar);

// Entrega e devolução (técnicos e gestores)
router.patch('/:id/retirada', exigirEquipe, atendimento.retirada);
router.patch('/:id/devolucao', exigirEquipe, atendimento.devolucao);

module.exports = router;
