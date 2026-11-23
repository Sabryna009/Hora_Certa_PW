/* =========================================================
   Hora Certa — atendimento: entrega (retirada) e devolução de chaves e
   equipamentos das reservas aprovadas (técnicos e gestores)
   ========================================================= */
const db = require('../db');
const V = require('../validacoes');
const D = require('../utils/datas');
const { erro } = require('../erros');
const { texto } = require('../utils/geral');
const F = require('./formatos');
const reservas = require('./reservasService');
const chamados = require('./chamadosService');

const naoEncontrada = () => erro('Reserva não encontrada.', 404);

/** Reservas aprovadas de um dia + devoluções atrasadas de outros dias. */
async function agendaAtendimento(u, data) {
  if (!D.isISODate(data)) throw erro('Data inválida.', 422);
  const agora = D.agoraLocal();
  const [itens, atrasados] = await Promise.all([
    reservas.consultar(db, [`r.status = 'ativa'`, 'r.data = $1'], [data]),
    reservas.consultar(db, [
      `r.status = 'ativa'`, 'r.data <> $1', 'r."retiradaEm" IS NOT NULL', 'r."devolucaoEm" IS NULL',
      '(r.data + r.fim) < $2::timestamp'
    ], [data, agora.timestamp])
  ]);
  return {
    data,
    itens: itens.map((r) => F.reservaComEntrega(r, u)),
    atrasadosOutrosDias: atrasados.map((r) => F.reservaComEntrega(r, u))
  };
}

/** Registra a entrega da chave/equipamento (liberada 1 h antes do início). */
async function registrarRetirada(u, id, obs) {
  return db.transacao(async (c) => {
    const r = await reservas.travar(c, id);
    if (!r) throw naoEncontrada();
    if (r.status !== 'ativa') throw erro('Só é possível entregar reservas aprovadas.', 409);
    const etapa = F.etapaEntrega(r);
    if (r.retiradaEm) throw erro('A retirada desta reserva já foi registrada.', 409);
    if (etapa === 'agendado') throw erro(`A entrega fica liberada a partir das ${F.liberadoEm(r)} (1 hora antes do início).`, 409);
    if (etapa === 'nao_retirado') throw erro('O horário desta reserva já terminou.', 409);
    const o = texto(obs);
    const m = V.observacao(o);
    if (m) throw erro(m, 422, 'obs');
    await c.query(
      `UPDATE reservas
          SET "retiradaEm" = now(), "retiradaPor" = $2,
              "obsEntrega" = CASE WHEN $3::text = '' THEN "obsEntrega" ELSE 'Retirada: ' || $3::text END
        WHERE id = $1`,
      [r.id, u.id, o]);
    return F.reservaComEntrega(await reservas.buscarUma(c, r.id), u);
  });
}

/**
 * Registra a devolução. Com estado "defeito", abre um chamado de manutenção
 * na mesma transação e o recurso sai das reservas até o conserto.
 * Corpo: { estado: 'ok'|'defeito', defeito, prioridade, obs }
 */
async function registrarDevolucao(u, id, d = {}) {
  return db.transacao(async (c) => {
    const r = await reservas.travar(c, id);
    if (!r) throw naoEncontrada();
    if (!r.retiradaEm) throw erro('Registre a retirada antes da devolução.', 409);
    if (r.devolucaoEm) throw erro('A devolução desta reserva já foi registrada.', 409);
    if (!['ok', 'defeito'].includes(d.estado)) throw erro('Informe em que estado o recurso voltou.', 422, 'estado');
    const o = texto(d.obs);
    const m = V.observacao(o);
    if (m) throw erro(m, 422, 'obs');

    let chamadoId = null;
    if (d.estado === 'defeito') {
      chamadoId = await chamados.criar(c, u, {
        recursoId: r.recursoId, descricao: d.defeito, prioridade: d.prioridade || 'media',
        bloquear: true, origem: 'devolucao', reservaId: r.id
      }, 'defeito');
    }
    const obsEntrega = o ? [r.obsEntrega, `Devolução: ${o}`].filter(Boolean).join(' · ') : r.obsEntrega;
    await c.query(
      `UPDATE reservas SET "devolucaoEm" = now(), "devolucaoPor" = $2, "estadoDevolucao" = $3, "obsEntrega" = $4
        WHERE id = $1`,
      [r.id, u.id, d.estado, obsEntrega]);
    return {
      reserva: F.reservaComEntrega(await reservas.buscarUma(c, r.id), u),
      chamado: chamadoId ? await chamados.publico(c, chamadoId) : null
    };
  });
}

/** Números do topo da agenda do técnico. */
async function estatisticasEquipe() {
  const agora = D.agoraLocal();
  const [hoje, { rows: [n] }] = await Promise.all([
    db.query(`SELECT data, inicio, fim, "retiradaEm", "devolucaoEm" FROM reservas WHERE status = 'ativa' AND data = $1`, [agora.data]),
    db.query(`
      SELECT (SELECT count(*)::int FROM reservas
               WHERE status = 'ativa' AND "retiradaEm" IS NOT NULL AND "devolucaoEm" IS NULL
                 AND (data + fim) < $1::timestamp)                              AS atrasados,
             (SELECT count(*)::int FROM chamados WHERE status <> 'concluido')   AS "chamadosAbertos"`,
    [agora.timestamp])
  ]);
  const etapas = hoje.rows.map((r) => F.etapaEntrega(r));
  return {
    reservasHoje: etapas.length,
    paraEntregar: etapas.filter((e) => e === 'retirar' || e === 'agendado').length,
    emUso: etapas.filter((e) => e === 'em_uso').length,
    atrasados: n.atrasados,
    chamadosAbertos: n.chamadosAbertos
  };
}

module.exports = { agendaAtendimento, registrarRetirada, registrarDevolucao, estatisticasEquipe };
