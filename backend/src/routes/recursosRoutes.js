const { Router } = require('express');
const c = require('../controllers/recursosController');
const { exigirGestor } = require('../middlewares/autenticacao');

const router = Router();

// ---------- Consultas ----------
router.get('/disponibilidade', c.disponibilidade);
router.get('/', c.listar);
router.get('/:id', c.obter);
router.get('/:id/ocupacao', c.ocupacao);

// ---------- CRUD do gestor ----------
router.post('/', exigirGestor, c.criar);
router.put('/:id', exigirGestor, c.atualizar);
router.patch('/:id/status', exigirGestor, c.alterarStatus);
router.get('/:id/resumo', exigirGestor, c.resumo);
router.delete('/:id', exigirGestor, c.excluir);

module.exports = router;
