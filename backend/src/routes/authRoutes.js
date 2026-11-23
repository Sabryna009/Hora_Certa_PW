const { Router } = require('express');
const c = require('../controllers/authController');

const router = Router();

// ---------- Autenticação (públicas) ----------
router.post('/login', c.login);
router.post('/cadastro', c.cadastrar);
router.post('/recuperar-senha', c.solicitarRecuperacao);
router.get('/redefinir-senha/:token', c.validarToken);
router.post('/redefinir-senha', c.redefinirSenha);

module.exports = router;
