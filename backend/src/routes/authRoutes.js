/* Rotas públicas de autenticação: /api/auth/... */
const { Router } = require('express');
const c = require('../controllers/authController');

const router = Router();

router.post('/login', c.login);
router.post('/cadastro', c.cadastrar);
router.post('/recuperar-senha', c.solicitarRecuperacao);
router.get('/redefinir-senha/:token', c.validarToken);
router.post('/redefinir-senha', c.redefinirSenha);

module.exports = router;
