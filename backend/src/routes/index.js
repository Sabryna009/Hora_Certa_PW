/* =========================================================
   Hora Certa — todas as rotas da API (montadas em /api)
   ========================================================= */
const { Router } = require('express');
const db = require('../db');
const { autenticar } = require('../middlewares/autenticacao');
const authRoutes = require('./authRoutes');
const usuariosRoutes = require('./usuariosRoutes');
const recursosRoutes = require('./recursosRoutes');
const reservasRoutes = require('./reservasRoutes');
const { atendimentoRoutes, chamadosRoutes, gestorRoutes } = require('./equipeRoutes');

const router = Router();

/** GET /api/saude — confere se a API e o banco estão no ar (público). */
router.get('/saude', async (req, res) => {
  await db.query('SELECT 1');
  res.json({ status: 'ok', banco: 'conectado', horario: new Date().toISOString() });
});

// Públicas
router.use('/auth', authRoutes);

// Exigem login (token JWT no cabeçalho Authorization)
router.use('/usuarios', autenticar, usuariosRoutes);
router.use('/recursos', autenticar, recursosRoutes);
router.use('/reservas', autenticar, reservasRoutes);
router.use('/atendimento', autenticar, atendimentoRoutes);
router.use('/chamados', autenticar, chamadosRoutes);
router.use('/gestor', autenticar, gestorRoutes);

module.exports = router;
