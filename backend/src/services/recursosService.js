/* =========================================================
   Hora Certa — recursos (salas e equipamentos): CRUD, agenda e disponibilidade
   ========================================================= */
const config = require('../config');
const db = require('../db');
const V = require('../validacoes');
const D = require('../utils/datas');
const { erro } = require('../erros');
const { idTexto, norm } = require('../utils/geral');

const R = config.regras;
const STATUS = ['disponivel', 'manutencao', 'inativo'];
const naoEncontrado = () => erro('Recurso não encontrado.', 404);
const ehGestor = (u) => u.perfil === 'gestor';
const ehEquipe = (u) => u.perfil === 'gestor' || u.perfil === 'tecnico';

async function buscarPorId(id, executor = db, travar = false) {
  const valido = idTexto(id);
  if (!valido) return null;
  const { rows: [r] } = await executor.query(
    `SELECT * FROM recursos WHERE id = $1 ${travar ? 'FOR UPDATE' : ''}`, [valido]);
  return r || null;
}

/** Lista com filtros ?busca&categoria&status&incluirInativos (inativos só para gestor). */
async function listarRecursos(u, f = {}) {
  const params = [];
  const conds = [];
  if (!(ehGestor(u) && f.incluirInativos)) conds.push(`status <> 'inativo'`);
  if (f.categoria) conds.push(`categoria = $${params.push(f.categoria)}`);
  if (f.status) conds.push(`status = $${params.push(f.status)}`);
  const { rows } = await db.query(
    `SELECT * FROM recursos ${conds.length ? 'WHERE ' + conds.join(' AND ') : ''}`, params);
  let lista = rows;
  if (f.busca) {
    const b = norm(f.busca);
    lista = lista.filter((r) => norm(`${r.nome} ${r.patrimonio} ${r.local}`).includes(b));
  }
  return lista.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true }));
}

/** Um recurso. Inativos só aparecem para o gestor. */
async function obterRecurso(u, id) {
  const r = await buscarPorId(id);
  if (!r || (r.status === 'inativo' && !ehGestor(u))) throw naoEncontrado();
  return r;
}

/** Valida os dados e confere se o patrimônio já existe em outro recurso. */
async function validarRecurso(executor, d, ignorarId = null) {
  const { erros, dados } = V.recurso(d);
  const campo = Object.keys(erros)[0];
  if (campo) throw erro(erros[campo], 422, campo, { erros });
  const { rowCount } = await executor.query(
    'SELECT 1 FROM recursos WHERE upper(patrimonio) = $1 AND ($2::bigint IS NULL OR id <> $2::bigint)',
    [dados.patrimonio, ignorarId]);
  if (rowCount) throw erro('Já existe um recurso com este patrimônio/identificação.', 409, 'patrimonio');
  return dados;
}

/** Cancela as reservas futuras (ativas ou pendentes) de um recurso que foi inativado. */
async function cancelarFuturas(c, recursoId) {
  const { rowCount } = await c.query(
    `UPDATE reservas SET status = 'cancelada', "canceladoPor" = 'gestor', "canceladoEm" = now()
      WHERE "recursoId" = $1 AND status IN ('ativa','pendente') AND (data + inicio) > $2::timestamp`,
    [recursoId, D.agoraLocal().timestamp]);
  return rowCount;
}

async function criarRecurso(d = {}) {
  return db.transacao(async (c) => {
    const dados = await validarRecurso(c, d);
    const { rows: [r] } = await c.query(
      `INSERT INTO recursos (nome, categoria, patrimonio, "local", capacidade, descricao, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [dados.nome, dados.categoria, dados.patrimonio, dados.local, dados.capacidade, dados.descricao, dados.status]);
    return r;
  });
}

/** Atualiza todos os campos. Se virar "inativo", cancela as reservas futuras. */
async function atualizarRecurso(id, d = {}) {
  return db.transacao(async (c) => {
    const atual = await buscarPorId(id, c, true);
    if (!atual) throw naoEncontrado();
    const dados = await validarRecurso(c, d, atual.id);
    const canceladas = dados.status === 'inativo' && atual.status !== 'inativo' ? await cancelarFuturas(c, atual.id) : 0;
    const { rows: [r] } = await c.query(
      `UPDATE recursos SET nome = $1, categoria = $2, patrimonio = $3, "local" = $4, capacidade = $5,
              descricao = $6, status = $7, "atualizadoEm" = now()
        WHERE id = $8 RETURNING *`,
      [dados.nome, dados.categoria, dados.patrimonio, dados.local, dados.capacidade, dados.descricao, dados.status, atual.id]);
    return { ...r, canceladas };
  });
}

/** Só muda o status (disponível, manutenção ou inativo). */
async function alterarStatusRecurso(id, status) {
  return db.transacao(async (c) => {
    const atual = await buscarPorId(id, c, true);
    if (!atual) throw naoEncontrado();
    if (!STATUS.includes(status)) throw erro('Status inválido.', 422);
    const canceladas = status === 'inativo' && atual.status !== 'inativo' ? await cancelarFuturas(c, atual.id) : 0;
    const { rows: [r] } = await c.query(
      `UPDATE recursos SET status = $1, "atualizadoEm" = now() WHERE id = $2 RETURNING *`, [status, atual.id]);
    return { ...r, canceladas };
  });
}

/** Quantas reservas o recurso tem (usado antes de inativar/excluir). */
async function resumoRecurso(id) {
  const r = await buscarPorId(id);
  if (!r) throw naoEncontrado();
  const { rows: [res] } = await db.query(
    `SELECT count(*)::int AS total,
            count(*) FILTER (WHERE status IN ('ativa','pendente') AND (data + inicio) > $2::timestamp)::int AS futuras
       FROM reservas WHERE "recursoId" = $1`,
    [r.id, D.agoraLocal().timestamp]);
  return res;
}

/** Exclui de vez. Só é possível se o recurso nunca teve reservas nem chamados. */
async function excluirRecurso(id) {
  const r = await buscarPorId(id);
  if (!r) throw naoEncontrado();
  const { rows: [uso] } = await db.query(
    `SELECT EXISTS (SELECT 1 FROM reservas WHERE "recursoId" = $1) AS reservas,
            EXISTS (SELECT 1 FROM chamados WHERE "recursoId" = $1) AS chamados`, [r.id]);
  if (uso.reservas) {
    throw erro('Este recurso tem reservas registradas e não pode ser excluído. Inative-o para manter o histórico.', 409);
  }
  if (uso.chamados) {
    throw erro('Este recurso tem chamados de manutenção registrados e não pode ser excluído. Inative-o para manter o histórico.', 409);
  }
  await db.query('DELETE FROM recursos WHERE id = $1', [r.id]);
  return { ok: true };
}

/** Reservas que ocupam o recurso entre duas datas (agenda da página do recurso). */
async function ocupacao(u, id, de, ate) {
  const r = await obterRecurso(u, id);
  const fimPeriodo = ate || de;
  if (!D.isISODate(de) || !D.isISODate(fimPeriodo)) throw erro('Data inválida.', 422);
  const { rows } = await db.query(
    `SELECT r.id, r.data, r.inicio, r.fim, r.status, r."usuarioId", u.nome AS "donoNome"
       FROM reservas r JOIN usuarios u ON u.id = r."usuarioId"
      WHERE r."recursoId" = $1 AND r.status IN ('ativa','pendente') AND r.data BETWEEN $2 AND $3
      ORDER BY r.data, r.inicio`,
    [r.id, de, fimPeriodo]);
  const equipe = ehEquipe(u);
  return rows.map((x) => ({
    id: x.id,
    data: x.data,
    inicio: x.inicio,
    fim: x.fim,
    minha: x.usuarioId === u.id,
    pendente: x.status === 'pendente',
    solicitante: equipe ? x.donoNome : null
  }));
}

/** Para cada recurso: está livre no horário? Se não, a partir de quando fica livre? */
async function disponibilidade({ data, inicio, fim } = {}) {
  if (!D.isISODate(data) || !D.isHora(inicio) || !D.isHora(fim)) throw erro('Informe a data e o horário.', 422);
  const fecha = R.HORA_FECHAMENTO * 60;
  const [{ rows: recursos }, { rows: ocupadas }] = await Promise.all([
    db.query(`SELECT id FROM recursos WHERE status <> 'inativo'`),
    db.query(`SELECT "recursoId", inicio, fim FROM reservas WHERE data = $1 AND status IN ('ativa','pendente')`, [data])
  ]);
  const porRecurso = {};
  for (const o of ocupadas) (porRecurso[o.recursoId] = porRecurso[o.recursoId] || []).push(o);
  const conflitos = (lista, i, f) => lista.filter((o) => i < D.min(o.fim) && D.min(o.inicio) < f);

  const res = {};
  for (const rec of recursos) {
    const lista = porRecurso[rec.id] || [];
    const livre = conflitos(lista, D.min(inicio), D.min(fim)).length === 0;
    let proximoLivre = null;
    if (!livre) {
      let t = D.min(inicio);
      for (let guarda = 0; guarda < 100; guarda++) {
        const c = conflitos(lista, t, Math.min(t + R.PASSO_MIN, fecha));
        if (!c.length) break;
        t = Math.max(...c.map((o) => D.min(o.fim)));
        if (t >= fecha) break;
      }
      proximoLivre = t < fecha ? D.hhmm(t) : null;
    }
    res[rec.id] = { livre, proximoLivre };
  }
  return res;
}

module.exports = {
  buscarPorId, listarRecursos, obterRecurso, criarRecurso, atualizarRecurso, alterarStatusRecurso,
  resumoRecurso, excluirRecurso, ocupacao, disponibilidade
};
