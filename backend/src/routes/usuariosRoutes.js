/* Rotas de usuários: /api/usuarios/... (todas exigem login) */
const { Router } = require('express');
const c = require('../controllers/usuariosController');
const { exigirGestor } = require('../middlewares/autenticacao');

const router = Router();

// Próprio usuário
router.get('/me', c.meusDados);
router.put('/me', c.atualizarPerfil);
router.put('/me/senha', c.alterarSenha);
router.put('/me/foto', c.atualizarFoto);
router.delete('/me/foto', c.removerFoto);
router.post('/me/solicitar-acesso', c.solicitarAcesso);
router.delete('/me/solicitar-acesso', c.cancelarSolicitacaoAcesso);

// Gestor
router.get('/solicitacoes-acesso', exigirGestor, c.listarSolicitacoesAcesso);
router.get('/', exigirGestor, c.listarUsuarios);
router.get('/:id', exigirGestor, c.obterUsuario);
router.post('/:id/decisao-acesso', exigirGestor, c.decidirSolicitacaoAcesso);
router.patch('/:id/perfil', exigirGestor, c.alterarPerfilUsuario);
router.delete('/:id', exigirGestor, c.excluirUsuario);

module.exports = router;
