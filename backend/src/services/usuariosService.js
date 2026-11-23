/* =========================================================
   Hora Certa — usuários: perfil, senha, foto e pedidos de acesso
   ========================================================= */
const bcrypt = require('bcryptjs');
const config = require('../config');
const db = require('../db');
const V = require('../validacoes');
const { erro } = require('../erros');
const { idTexto, norm } = require('../utils/geral');
const { usuarioPublico } = require('./formatos');

const R = config.regras;
const PERFIS = ['comum', 'tecnico', 'gestor'];
const RE_FOTO = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

async function buscarPorId(id, executor = db) {
  const valido = idTexto(id);
  if (!valido) return null;
  const { rows: [u] } = await executor.query('SELECT * FROM usuarios WHERE id = $1', [valido]);
  return u || null;
}

// ---------------------------------------------------------------------
// Dados do próprio usuário (/usuarios/me)
// ---------------------------------------------------------------------
function meusDados(u) {
  return usuarioPublico(u);
}

/** Muda nome e vínculo. Vínculo de técnico administrativo só muda pela secretaria. */
async function atualizarPerfil(u, d = {}) {
  const nome = V.normalizarNome(d.nome);
  const m1 = V.nome(nome);
  if (m1) throw erro(m1, 422, 'nome');
  const m2 = V.vinculo(d.vinculo);
  if (m2) throw erro(m2, 422, 'vinculo');
  if (d.vinculo !== u.vinculo && (d.vinculo === 'tecnico' || u.vinculo === 'tecnico')) {
    throw erro('O vínculo de técnico administrativo não pode ser alterado pelo perfil. Procure a secretaria.', 403, 'vinculo');
  }
  // Regra do banco: discente só pode ter o perfil comum.
  if (d.vinculo === 'discente' && u.perfil !== 'comum') {
    throw erro('Quem tem acesso de gestor não pode mudar o vínculo para discente. Peça a outro gestor para mudar seu perfil antes.', 403, 'vinculo');
  }
  let pedido = u.solicitacaoAcesso;
  if (d.vinculo === 'discente') pedido = null;                   // aluno não pede acesso da equipe
  if (d.vinculo === 'docente' && pedido === 'tecnico') pedido = null; // acesso de técnico é só para técnicos
  const { rows: [novo] } = await db.query(
    `UPDATE usuarios SET nome = $1, vinculo = $2, "solicitacaoAcesso" = $3, "solicitadoEm" = $4
      WHERE id = $5 RETURNING *`,
    [nome, d.vinculo, pedido, pedido ? u.solicitadoEm : null, u.id]);
  return usuarioPublico(novo);
}

async function alterarSenha(u, { atual, nova } = {}) {
  if (typeof atual !== 'string' || !atual) throw erro('Informe sua senha atual.', 422, 'atual');
  // 422 e não 401: no front, 401 fora de /auth significa "sessão expirada" e faria logout.
  if (!(await bcrypt.compare(atual, u.senhaHash))) throw erro('Senha atual incorreta.', 422, 'atual');
  const m = V.senha(nova);
  if (m) throw erro(m, 422, 'nova');
  if (nova === atual) throw erro('A nova senha precisa ser diferente da atual.', 422, 'nova');
  const senhaHash = await bcrypt.hash(nova, config.bcryptCusto);
  await db.query('UPDATE usuarios SET "senhaHash" = $1 WHERE id = $2', [senhaHash, u.id]);
  return { ok: true };
}

/** Foto de perfil: a imagem já chega reduzida (256×256) em data URL. */
async function atualizarFoto(u, foto) {
  if (typeof foto !== 'string' || !RE_FOTO.test(foto)) throw erro('Envie uma imagem JPG, PNG ou WEBP.', 422, 'foto');
  if (foto.length > R.FOTO_MAX) throw erro('A foto ficou grande demais. Escolha outra imagem.', 413, 'foto');
  const { rows: [novo] } = await db.query('UPDATE usuarios SET foto = $1 WHERE id = $2 RETURNING *', [foto, u.id]);
  return usuarioPublico(novo);
}

async function removerFoto(u) {
  const { rows: [novo] } = await db.query('UPDATE usuarios SET foto = NULL WHERE id = $1 RETURNING *', [u.id]);
  return usuarioPublico(novo);
}

/**
 * Pedido de acesso: 'tecnico' (só vínculo técnico administrativo) ou
 * 'gestor' (docentes e técnicos). Um gestor aprova ou recusa.
 */
async function solicitarAcesso(u, tipo) {
  if (!['tecnico', 'gestor'].includes(tipo)) throw erro('Tipo de acesso inválido.', 422);
  if (u.perfil === 'gestor') throw erro('Você já é gestor.', 409);
  if (u.perfil === tipo) throw erro('Você já tem esse acesso.', 409);
  if (u.vinculo === 'discente') throw erro('Alunos não podem pedir acessos da equipe.', 403);
  if (tipo === 'tecnico' && u.vinculo !== 'tecnico') throw erro('O acesso de técnico é só para técnicos administrativos.', 403);
  const { rows: [novo] } = await db.query(
    `UPDATE usuarios SET "solicitacaoAcesso" = $1, "solicitadoEm" = now() WHERE id = $2 RETURNING *`, [tipo, u.id]);
  return usuarioPublico(novo);
}

async function cancelarSolicitacaoAcesso(u) {
  const { rows: [novo] } = await db.query(
    `UPDATE usuarios SET "solicitacaoAcesso" = NULL, "solicitadoEm" = NULL WHERE id = $1 RETURNING *`, [u.id]);
  return usuarioPublico(novo);
}

// ---------------------------------------------------------------------
// Gestão de pessoas (somente gestor)
// ---------------------------------------------------------------------
async function listarSolicitacoesAcesso() {
  const { rows } = await db.query(
    `SELECT * FROM usuarios WHERE "solicitacaoAcesso" IS NOT NULL ORDER BY "solicitadoEm", id`);
  return rows.map(usuarioPublico);
}

async function decidirSolicitacaoAcesso(alvoId, aprovar) {
  return db.transacao(async (c) => {
    const alvo = await buscarPorId(alvoId, c);
    if (!alvo || !alvo.solicitacaoAcesso) throw erro('Solicitação não encontrada.', 404);
    const perfil = aprovar ? alvo.solicitacaoAcesso : alvo.perfil;
    const { rows: [novo] } = await c.query(
      `UPDATE usuarios SET perfil = $1, "solicitacaoAcesso" = NULL, "solicitadoEm" = NULL WHERE id = $2 RETURNING *`,
      [perfil, alvo.id]);
    return usuarioPublico(novo);
  });
}

/** Pessoas cadastradas, com filtros ?busca&perfil&vinculo. */
async function listarUsuarios(f = {}) {
  const params = [];
  const conds = [];
  if (f.perfil) conds.push(`u.perfil = $${params.push(f.perfil)}`);
  if (f.vinculo) conds.push(`u.vinculo = $${params.push(f.vinculo)}`);
  const { rows } = await db.query(
    `SELECT u.*, (SELECT count(*)::int FROM reservas r WHERE r."usuarioId" = u.id) AS "totalReservas"
       FROM usuarios u ${conds.length ? 'WHERE ' + conds.join(' AND ') : ''}`, params);
  let lista = rows.map((u) => ({ ...usuarioPublico(u), totalReservas: u.totalReservas }));
  if (f.busca) {
    const b = norm(f.busca);
    lista = lista.filter((u) => norm(`${u.nome} ${u.email} ${u.matricula}`).includes(b));
  }
  return lista.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

async function obterUsuario(id) {
  const u = await buscarPorId(id);
  if (!u) throw erro('Usuário não encontrado.', 404);
  const { rows: [{ total }] } = await db.query('SELECT count(*)::int AS total FROM reservas WHERE "usuarioId" = $1', [u.id]);
  return { ...usuarioPublico(u), totalReservas: total };
}

/** Gestor muda o perfil de alguém (comum, técnico ou gestor). */
async function alterarPerfilUsuario(gestor, alvoId, perfil) {
  if (!PERFIS.includes(perfil)) throw erro('Perfil inválido.', 422);
  if (idTexto(alvoId) === gestor.id) throw erro('Você não pode mudar o seu próprio perfil. Peça a outro gestor.', 403);
  return db.transacao(async (c) => {
    const alvo = await buscarPorId(alvoId, c);
    if (!alvo) throw erro('Usuário não encontrado.', 404);
    if (perfil !== 'comum' && alvo.vinculo === 'discente') throw erro('Alunos só podem ter o perfil de usuário comum.', 422);
    if (perfil === 'tecnico' && alvo.vinculo !== 'tecnico') throw erro('O perfil de técnico é só para técnicos administrativos.', 422);
    const limparPedido = alvo.solicitacaoAcesso === perfil || perfil === 'gestor';
    const { rows: [novo] } = await c.query(
      `UPDATE usuarios SET perfil = $1,
              "solicitacaoAcesso" = CASE WHEN $2 THEN NULL ELSE "solicitacaoAcesso" END,
              "solicitadoEm"      = CASE WHEN $2 THEN NULL ELSE "solicitadoEm" END
        WHERE id = $3 RETURNING *`,
      [perfil, limparPedido, alvo.id]);
    return usuarioPublico(novo);
  });
}

/**
 * Exclui uma conta sem histórico (sem reservas nem chamados ligados a ela).
 * Contas com histórico continuam no banco: mude o perfil para "comum".
 */
async function excluirUsuario(gestor, alvoId) {
  if (idTexto(alvoId) === gestor.id) throw erro('Você não pode excluir a sua própria conta.', 403);
  const alvo = await buscarPorId(alvoId);
  if (!alvo) throw erro('Usuário não encontrado.', 404);
  try {
    await db.transacao(async (c) => {
      await c.query('DELETE FROM usuarios WHERE id = $1', [alvo.id]); // tokens saem junto (ON DELETE CASCADE)
      await c.query('DELETE FROM tentativas WHERE email = $1', [alvo.email]);
    });
  } catch (e) {
    // 23001 = restrict_violation (FK com ON DELETE RESTRICT), 23503 = foreign_key_violation
    if (e.code === '23001' || e.code === '23503') {
      throw erro('Esta pessoa tem reservas ou registros no sistema e não pode ser excluída. Mude o perfil para usuário comum se quiser tirar o acesso.', 409);
    }
    throw e;
  }
  return { ok: true };
}

module.exports = {
  buscarPorId, meusDados, atualizarPerfil, alterarSenha, atualizarFoto, removerFoto,
  solicitarAcesso, cancelarSolicitacaoAcesso, listarSolicitacoesAcesso, decidirSolicitacaoAcesso,
  listarUsuarios, obterUsuario, alterarPerfilUsuario, excluirUsuario
};
