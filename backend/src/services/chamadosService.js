/* =========================================================
   Hora Certa — chamados de manutenção (técnicos e gestores)
   Abrir um chamado tira o recurso das reservas (status "manutencao")
   até o conserto; ao concluir, o técnico pode liberar o recurso.
   ========================================================= */
const db = require('../db');
const V = require('../validacoes');
const D = require('../utils/datas');
const { erro } = require('../erros');
const { idTexto, idNumero, norm, texto, bool } = require('../utils/geral');
const { chamadoPublico } = require('./formatos');

const PRIORIDADES = ['baixa', 'media', 'alta'];
const naoEncontrado = () => erro('Chamado não encontrado.', 404);

/** Consulta base. $1 = agora (horário local) para contar as reservas futuras do recurso. */
const SELECT_CHAMADOS = `
  SELECT c.*,
         rec.nome       AS "_recNome",
         rec.categoria  AS "_recCategoria",
         rec."local"    AS "_recLocal",
         rec.status     AS "_recStatus",
         rec.patrimonio AS "_recPatrimonio",
         ab.nome  AS "_abertoPorNome",
         ini.nome AS "_iniciadoPorNome",
         con.nome AS "_concluidoPorNome",
         (SELECT count(*)::int FROM reservas r
           WHERE r."recursoId" = c."recursoId" AND r.status IN ('ativa','pendente')
             AND (r.data + r.inicio) > $1::timestamp) AS "_reservasFuturas"
    FROM chamados c
    JOIN recursos rec ON rec.id = c."recursoId"
    JOIN usuarios ab  ON ab.id  = c."abertoPor"
    LEFT JOIN usuarios ini ON ini.id = c."iniciadoPor"
    LEFT JOIN usuarios con ON con.id = c."concluidoPor"`;

async function consultar(executor, conds = [], params = []) {
  const { rows } = await executor.query(
    `${SELECT_CHAMADOS} ${conds.length ? 'WHERE ' + conds.join(' AND ') : ''} ORDER BY c.id`,
    [D.agoraLocal().timestamp, ...params]);
  return rows;
}

async function publico(executor, id) {
  const [row] = await consultar(executor, ['c.id = $2'], [id]);
  return row ? chamadoPublico(row) : null;
}

async function travar(c, id) {
  const valido = idNumero(id);
  if (!valido) return null;
  const { rows: [ch] } = await c.query('SELECT * FROM chamados WHERE id = $1 FOR UPDATE', [valido]);
  return ch || null;
}

/**
 * Cria o chamado dentro de uma transação já aberta (também usado na devolução com defeito).
 * campoDescricao: nome do campo do formulário que recebe o erro da descrição.
 */
async function criar(c, u, d, campoDescricao = 'descricao') {
  const recursoId = idTexto(d.recursoId);
  const { rows: [rec] } = recursoId
    ? await c.query('SELECT id, status FROM recursos WHERE id = $1 FOR UPDATE', [recursoId])
    : { rows: [] };
  if (!rec || rec.status === 'inativo') throw erro('Escolha um recurso válido.', 422, 'recurso');
  const m = V.descricaoChamado(d.descricao);
  if (m) throw erro(m, 422, campoDescricao);
  if (!PRIORIDADES.includes(d.prioridade)) throw erro('Escolha a prioridade.', 422, 'prioridade');

  const { rows: [{ id }] } = await c.query(`SELECT nextval(pg_get_serial_sequence('chamados', 'id'))::int AS id`);
  await c.query(
    `INSERT INTO chamados (id, codigo, "recursoId", descricao, prioridade, origem, "reservaId", "abertoPor")
     OVERRIDING SYSTEM VALUE VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [id, `CH-${String(id).padStart(4, '0')}`, rec.id, texto(d.descricao), d.prioridade,
      d.origem || 'manual', d.reservaId || null, u.id]);
  // Por padrão o recurso sai da lista de reservas até o conserto.
  if (d.bloquear !== false && rec.status === 'disponivel') {
    await c.query(`UPDATE recursos SET status = 'manutencao', "atualizadoEm" = now() WHERE id = $1`, [rec.id]);
  }
  return id;
}

/** POST /chamados — { recursoId, descricao, prioridade, bloquear } */
async function abrirChamado(u, d = {}) {
  return db.transacao(async (c) => {
    // origem e reservaId não vêm do cliente: chamado aberto pela tela é sempre "manual".
    const id = await criar(c, u, {
      recursoId: d.recursoId, descricao: d.descricao, prioridade: d.prioridade,
      bloquear: d.bloquear === undefined ? true : bool(d.bloquear), origem: 'manual', reservaId: null
    });
    return publico(c, id);
  });
}

/** Lista com filtros ?status (aberto|andamento|concluido|abertos)&busca&prioridade */
async function listarChamados(f = {}) {
  const params = [];
  const conds = [];
  // $1 é o "agora" da consulta base, então os filtros começam em $2.
  if (f.status === 'abertos') conds.push(`c.status <> 'concluido'`);
  else if (f.status) conds.push(`c.status = $${params.push(f.status) + 1}`);
  if (f.prioridade) conds.push(`c.prioridade = $${params.push(f.prioridade) + 1}`);
  let lista = (await consultar(db, conds, params)).map(chamadoPublico);
  if (f.busca) {
    const b = norm(f.busca);
    lista = lista.filter((c) => norm(`${c.codigo} ${c.descricao} ${c.recurso.nome} ${c.recurso.patrimonio}`).includes(b));
  }
  const peso = { alta: 0, media: 1, baixa: 2 };
  const iso = (d) => (d ? new Date(d).toISOString() : '');
  if (f.status === 'concluido') lista.sort((a, b) => iso(b.concluidoEm).localeCompare(iso(a.concluidoEm)));
  else lista.sort((a, b) => peso[a.prioridade] - peso[b.prioridade] || iso(a.abertoEm).localeCompare(iso(b.abertoEm)));
  return lista;
}

async function obterChamado(id) {
  const valido = idNumero(id);
  const ch = valido && (await publico(db, valido));
  if (!ch) throw naoEncontrado();
  return ch;
}

/** Técnico começa o atendimento. */
async function iniciarChamado(u, id) {
  return db.transacao(async (c) => {
    const ch = await travar(c, id);
    if (!ch) throw naoEncontrado();
    if (ch.status !== 'aberto') throw erro('Este chamado já está em atendimento ou concluído.', 409);
    await c.query(
      `UPDATE chamados SET status = 'andamento', "iniciadoPor" = $2, "iniciadoEm" = now() WHERE id = $1`, [ch.id, u.id]);
    return publico(c, ch.id);
  });
}

/** Conclui com a solução. Com "liberar", o recurso volta a aceitar reservas (se não houver outro chamado aberto). */
async function concluirChamado(u, id, d = {}) {
  return db.transacao(async (c) => {
    const ch = await travar(c, id);
    if (!ch) throw naoEncontrado();
    if (ch.status === 'concluido') throw erro('Este chamado já foi concluído.', 409);
    const m = V.solucaoChamado(d.solucao);
    if (m) throw erro(m, 422, 'solucao');
    await c.query(
      `UPDATE chamados
          SET status = 'concluido', solucao = $2, "concluidoPor" = $3, "concluidoEm" = now(),
              "iniciadoPor" = COALESCE("iniciadoPor", $3), "iniciadoEm" = COALESCE("iniciadoEm", now())
        WHERE id = $1`,
      [ch.id, texto(d.solucao), u.id]);
    const { rows: [{ outros }] } = await c.query(
      `SELECT EXISTS (SELECT 1 FROM chamados WHERE id <> $1 AND "recursoId" = $2 AND status <> 'concluido') AS outros`,
      [ch.id, ch.recursoId]);
    let liberado = false;
    if (bool(d.liberar) && !outros) {
      const { rowCount } = await c.query(
        `UPDATE recursos SET status = 'disponivel', "atualizadoEm" = now() WHERE id = $1 AND status = 'manutencao'`, [ch.recursoId]);
      liberado = rowCount > 0;
    }
    return { ...(await publico(c, ch.id)), liberado, outrosAbertos: outros };
  });
}

module.exports = { SELECT_CHAMADOS, criar, abrirChamado, listarChamados, obterChamado, iniciarChamado, concluirChamado, publico };
