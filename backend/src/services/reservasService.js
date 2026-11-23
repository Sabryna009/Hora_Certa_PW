/* =========================================================
   Hora Certa — reservas: criar, listar, cancelar, aprovar/recusar e avisos
   Regra principal: o mesmo recurso não pode ter duas reservas (ativas ou
   pendentes) com horários que se sobrepõem. O serviço confere antes de
   gravar e o banco garante com a restrição EXCLUDE reservas_sem_conflito.
   ========================================================= */
const config = require('../config');
const db = require('../db');
const V = require('../validacoes');
const D = require('../utils/datas');
const { erro } = require('../erros');
const { idTexto, idNumero, norm, texto } = require('../utils/geral');
const F = require('./formatos');

const R = config.regras;
const naoEncontrada = () => erro('Reserva não encontrada.', 404);

/** Consulta base: reserva + recurso + quem pediu + quem retirou/devolveu. */
const SELECT_RESERVAS = `
  SELECT r.*,
         rec.nome       AS "_recNome",
         rec.categoria  AS "_recCategoria",
         rec."local"    AS "_recLocal",
         rec.status     AS "_recStatus",
         dono.nome      AS "_donoNome",
         dono.vinculo   AS "_donoVinculo",
         dono.email     AS "_donoEmail",
         ret.nome       AS "_retiradaNome",
         dev.nome       AS "_devolucaoNome"
    FROM reservas r
    JOIN recursos rec  ON rec.id  = r."recursoId"
    JOIN usuarios dono ON dono.id = r."usuarioId"
    LEFT JOIN usuarios ret ON ret.id = r."retiradaPor"
    LEFT JOIN usuarios dev ON dev.id = r."devolucaoPor"`;

async function consultar(executor, conds = [], params = [], ordem = 'r.data, r.inicio, r.id') {
  const { rows } = await executor.query(
    `${SELECT_RESERVAS} ${conds.length ? 'WHERE ' + conds.join(' AND ') : ''} ORDER BY ${ordem}`, params);
  return rows;
}

async function buscarUma(executor, id) {
  const valido = idNumero(id);
  if (!valido) return null;
  const [row] = await consultar(executor, ['r.id = $1'], [valido]);
  return row || null;
}

/** Trava a linha da reserva até o fim da transação (evita duas decisões ao mesmo tempo). */
async function travar(c, id) {
  const valido = idNumero(id);
  if (!valido) return null;
  const { rows: [r] } = await c.query('SELECT * FROM reservas WHERE id = $1 FOR UPDATE', [valido]);
  return r || null;
}

/** Filtros usados nas listas: ?categoria&de&ate (e ?data para o gestor). */
function filtrosComuns(conds, params, f) {
  if (f.categoria) conds.push(`rec.categoria = $${params.push(f.categoria)}`);
  if (D.isISODate(f.de)) conds.push(`r.data >= $${params.push(f.de)}`);
  if (D.isISODate(f.ate)) conds.push(`r.data <= $${params.push(f.ate)}`);
}

// ---------------------------------------------------------------------
// Criar
// ---------------------------------------------------------------------
async function criarReserva(u, d = {}) {
  if (u.perfil === 'tecnico') {
    throw erro('Técnicos não fazem reservas. Se precisar de uma sala ou equipamento, peça ao gestor.', 403);
  }
  return db.transacao(async (c) => {
    // FOR UPDATE: dois pedidos para o mesmo recurso esperam um pelo outro.
    const recursoId = idTexto(d.recursoId);
    const { rows: [rec] } = recursoId
      ? await c.query('SELECT id, nome, status FROM recursos WHERE id = $1 FOR UPDATE', [recursoId])
      : { rows: [] };
    if (!rec || rec.status === 'inativo') throw erro('Escolha um recurso válido.', 422, 'recurso');
    if (rec.status === 'manutencao') throw erro(`${rec.nome} está em manutenção e não pode ser reservado agora.`, 409, 'recurso');

    const regra = V.reserva(d);
    if (regra) throw erro(regra.mensagem, 422, regra.campo);
    const mf = V.finalidade(d.finalidade);
    if (mf) throw erro(mf, 422, 'finalidade');

    // REGRA DE NEGÓCIO PRINCIPAL: bloqueio de conflito de horário
    const { rows: [x] } = await c.query(
      `SELECT data, inicio, fim, status FROM reservas
        WHERE "recursoId" = $1 AND status IN ('ativa','pendente') AND data = $2
          AND inicio < $4 AND fim > $3
        ORDER BY inicio LIMIT 1`,
      [rec.id, d.data, d.inicio, d.fim]);
    if (x) {
      const tipo = x.status === 'pendente' ? 'uma solicitação aguardando aprovação' : 'uma reserva';
      throw erro(`Esse horário já está reservado: ${rec.nome} tem ${tipo} em ${D.dataCurta(x.data)}, das ${x.inicio} às ${x.fim}.`,
        409, 'horario', { conflito: { inicio: x.inicio, fim: x.fim } });
    }

    // Usuário comum: fica aguardando aprovação. Gestor: já sai aprovada.
    const precisaAprovar = R.EXIGIR_APROVACAO && u.perfil !== 'gestor';
    const { rows: [{ id }] } = await c.query(`SELECT nextval(pg_get_serial_sequence('reservas', 'id'))::int AS id`);
    const codigo = `R-${D.hojeISO().slice(0, 4)}-${String(id).padStart(4, '0')}`;
    await c.query(
      `INSERT INTO reservas (id, codigo, "recursoId", "usuarioId", data, inicio, fim, finalidade, status, "decididoPor", "decididoEm")
       OVERRIDING SYSTEM VALUE
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::bigint, CASE WHEN $10::bigint IS NULL THEN NULL ELSE now() END)`,
      [id, codigo, rec.id, u.id, d.data, d.inicio, d.fim, texto(d.finalidade),
        precisaAprovar ? 'pendente' : 'ativa', precisaAprovar ? null : u.id]);
    return F.reservaPublica(await buscarUma(c, id), u);
  });
}

// ---------------------------------------------------------------------
// Listar e consultar
// ---------------------------------------------------------------------
const ATIVAS = ['confirmada', 'andamento', 'pendente'];
const HISTORICO = ['concluida', 'cancelada', 'recusada', 'expirada'];

/** Reservas do próprio usuário: ?tipo=ativas|historico&categoria&de&ate&situacao */
async function minhasReservas(u, f = {}) {
  const params = [u.id];
  const conds = ['r."usuarioId" = $1'];
  filtrosComuns(conds, params, f);
  const historico = f.tipo === 'historico';
  const rows = await consultar(db, conds, params, historico ? 'r.data DESC, r.inicio DESC, r.id DESC' : 'r.data, r.inicio, r.id');
  let lista = rows.map((r) => F.reservaPublica(r, u));
  if (f.tipo === 'ativas') lista = lista.filter((r) => ATIVAS.includes(r.situacao));
  if (historico) lista = lista.filter((r) => HISTORICO.includes(r.situacao));
  if (f.situacao) lista = lista.filter((r) => r.situacao === f.situacao);
  return lista;
}

/** Uma reserva: o dono ou um gestor podem ver. */
async function obterReserva(u, id) {
  const r = await buscarUma(db, id);
  if (!r || (r.usuarioId !== u.id && u.perfil !== 'gestor')) throw naoEncontrada();
  return F.reservaPublica(r, u);
}

/** Todas as reservas (gestor): ?busca&data&categoria&de&ate&situacao&ordem */
async function todasReservas(u, f = {}) {
  const params = [];
  const conds = [];
  if (D.isISODate(f.data)) conds.push(`r.data = $${params.push(f.data)}`);
  filtrosComuns(conds, params, f);
  const ordem = f.ordem === 'solicitacao' ? 'r."criadoEm", r.id' : 'r.data, r.inicio, r.id';
  let lista = (await consultar(db, conds, params, ordem)).map((r) => F.reservaPublica(r, u));
  if (f.situacao === 'ativas') lista = lista.filter((r) => ATIVAS.includes(r.situacao));
  else if (f.situacao === 'aprovadas') lista = lista.filter((r) => r.situacao === 'confirmada' || r.situacao === 'andamento');
  else if (f.situacao && f.situacao !== 'todas') lista = lista.filter((r) => r.situacao === f.situacao);
  if (f.busca) {
    const b = norm(f.busca);
    lista = lista.filter((r) => norm(`${r.codigo} ${r.recurso.nome} ${r.solicitante ? r.solicitante.nome : ''}`).includes(b));
  }
  return lista;
}

// ---------------------------------------------------------------------
// Cancelar, aprovar e recusar
// ---------------------------------------------------------------------
async function cancelarReserva(u, id) {
  return db.transacao(async (c) => {
    const r = await travar(c, id);
    if (!r) throw naoEncontrada();
    const dono = r.usuarioId === u.id;
    if (!dono && u.perfil !== 'gestor') throw erro('Você só pode cancelar as suas reservas.', 403);
    if (r.status === 'cancelada') throw erro('Esta reserva já foi cancelada.', 409);
    if (r.status === 'recusada') throw erro('Esta solicitação foi recusada e não precisa ser cancelada.', 409);
    if (F.inicioDe(r) <= Date.now()) throw erro('Não é possível cancelar uma reserva que já começou ou terminou.', 409);
    await c.query(
      `UPDATE reservas SET status = 'cancelada', "canceladoPor" = $2, "canceladoEm" = now() WHERE id = $1`,
      [r.id, dono ? 'usuario' : 'gestor']);
    return F.reservaPublica(await buscarUma(c, r.id), u);
  });
}

/** Gestor aprova (vira "ativa") ou recusa (com motivo) um pedido pendente. */
async function decidirReserva(g, id, aprovar, motivo) {
  return db.transacao(async (c) => {
    const r = await travar(c, id);
    if (!r) throw naoEncontrada();
    const sit = F.situacao(r);
    if (sit === 'expirada') throw erro('O horário desta solicitação já passou. Ela não pode mais ser aprovada.', 409);
    if (sit !== 'pendente') throw erro('Esta solicitação já foi analisada.', 409);
    if (!aprovar) {
      const m = V.motivoRecusa(motivo);
      if (m) throw erro(m, 422, 'motivo');
    }
    await c.query(
      `UPDATE reservas
          SET status = $2, "motivoRecusa" = $3, "decididoPor" = $4, "decididoEm" = now(), "avisoPendente" = $5
        WHERE id = $1`,
      [r.id, aprovar ? 'ativa' : 'recusada', aprovar ? null : texto(motivo), g.id, r.usuarioId !== g.id]);
    return F.reservaPublica(await buscarUma(c, r.id), g);
  });
}

// ---------------------------------------------------------------------
// Avisos de aprovação/recusa
// ---------------------------------------------------------------------
async function avisos(u) {
  const rows = await consultar(db, ['r."usuarioId" = $1', 'r."avisoPendente"'], [u.id], 'r."decididoEm" DESC NULLS LAST, r.id DESC');
  return rows.map((r) => F.reservaPublica(r, u));
}

async function marcarAvisosVistos(u, ids) {
  const lista = (Array.isArray(ids) ? ids : []).map(idNumero).filter(Boolean);
  if (lista.length) {
    await db.query(
      `UPDATE reservas SET "avisoPendente" = false WHERE "usuarioId" = $1 AND id = ANY($2::int[])`, [u.id, lista]);
  }
  return { ok: true };
}

// ---------------------------------------------------------------------
// Painel do gestor
// ---------------------------------------------------------------------
async function estatisticas() {
  const agora = D.agoraLocal();
  const [deHoje, { rows: [rec] }, { rows: [outros] }] = await Promise.all([
    consultar(db, ['r.data = $1', `r.status IN ('ativa','pendente')`], [agora.data]),
    db.query(`
      SELECT count(*) FILTER (WHERE status = 'disponivel')::int                          AS "recursosAtivos",
             count(*) FILTER (WHERE status = 'disponivel' AND categoria = 'sala')::int     AS "salasAtivas",
             count(*) FILTER (WHERE status = 'disponivel' AND categoria = 'equipamento')::int AS "equipamentosAtivos",
             count(*) FILTER (WHERE status = 'manutencao')::int                          AS "emManutencao",
             count(*) FILTER (WHERE status = 'inativo')::int                             AS inativos
        FROM recursos`),
    db.query(`
      SELECT (SELECT count(*)::int FROM usuarios WHERE "solicitacaoAcesso" IS NOT NULL) AS "solicitacoesAcesso",
             (SELECT count(*)::int FROM chamados WHERE status <> 'concluido')            AS "chamadosAbertos",
             (SELECT count(*)::int FROM reservas
               WHERE status = 'pendente' AND (data + inicio) > $1::timestamp)            AS pendentes`,
    [agora.timestamp])
  ]);
  return {
    reservasHoje: deHoje.length,
    emAndamento: deHoje.filter((r) => F.situacao(r) === 'andamento').length,
    recursosAtivos: rec.recursosAtivos,
    salasAtivas: rec.salasAtivas,
    equipamentosAtivos: rec.equipamentosAtivos,
    emManutencao: rec.emManutencao,
    inativos: rec.inativos,
    solicitacoesAcesso: outros.solicitacoesAcesso,
    chamadosAbertos: outros.chamadosAbertos,
    pendentes: outros.pendentes
  };
}

module.exports = {
  SELECT_RESERVAS, consultar, buscarUma, travar,
  criarReserva, minhasReservas, obterReserva, todasReservas,
  cancelarReserva, decidirReserva, avisos, marcarAvisosVistos, estatisticas
};
