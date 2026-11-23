const R = require('../config').regras;
const D = require('../utils/datas');

// ---------- Usuário ----------
function usuarioPublico(u) {
  if (!u) return null;
  return {
    id: u.id,
    nome: u.nome,
    email: u.email,
    matricula: u.matricula,
    vinculo: u.vinculo,
    perfil: u.perfil,
    solicitacaoAcesso: u.solicitacaoAcesso || null,
    solicitadoEm: u.solicitadoEm || null,
    solicitouGestor: u.solicitacaoAcesso === 'gestor',
    criadoEm: u.criadoEm,
    foto: u.foto || null
  };
}

// ---------- Reservas ----------
const CAMPOS_RESERVA = [
  'id', 'codigo', 'recursoId', 'usuarioId', 'data', 'inicio', 'fim', 'finalidade', 'status',
  'canceladoPor', 'canceladoEm', 'decididoPor', 'decididoEm', 'motivoRecusa', 'avisoPendente',
  'retiradaEm', 'retiradaPor', 'devolucaoEm', 'devolucaoPor', 'estadoDevolucao', 'obsEntrega', 'criadoEm'
];

function reservaBase(row) {
  const r = {};
  for (const c of CAMPOS_RESERVA) r[c] = row[c] === undefined ? null : row[c];
  return r;
}

const inicioDe = (r) => D.instante(r.data, r.inicio);
const fimDe = (r) => D.instante(r.data, r.fim);

function situacao(r, agora = Date.now()) {
  if (r.status === 'cancelada') return 'cancelada';
  if (r.status === 'recusada') return 'recusada';
  if (r.status === 'pendente') return agora < inicioDe(r) ? 'pendente' : 'expirada';
  if (agora < inicioDe(r)) return 'confirmada';
  if (agora < fimDe(r)) return 'andamento';
  return 'concluida';
}

function reservaPublica(row, u) {
  const gestor = u.perfil === 'gestor';
  const equipe = gestor || u.perfil === 'tecnico';
  const minha = row.usuarioId === u.id;
  const sit = situacao(row);
  return {
    ...reservaBase(row),
    situacao: sit,
    minha,
    recurso: {
      id: row.recursoId,
      nome: row._recNome,
      categoria: row._recCategoria,
      local: row._recLocal,
      status: row._recStatus
    },
    solicitante: equipe || minha
      ? { id: row.usuarioId, nome: row._donoNome, vinculo: row._donoVinculo, email: row._donoEmail }
      : null,
    podeCancelar: (sit === 'confirmada' || sit === 'pendente') && (minha || gestor),
    podeDecidir: gestor && sit === 'pendente'
  };
}

// ---------- Entrega e devolução ----------
function etapaEntrega(r, agora = Date.now()) {
  const ini = inicioDe(r), fim = fimDe(r);
  if (r.devolucaoEm) return 'devolvido';
  if (r.retiradaEm) return agora > fim ? 'atrasado' : 'em_uso';
  if (agora > fim) return 'nao_retirado';
  if (agora >= ini - R.ANTECEDENCIA_RETIRADA_MIN * 60000) return 'retirar';
  return 'agendado';
}

const liberadoEm = (r) => D.hhmm(Math.max(0, D.min(r.inicio) - R.ANTECEDENCIA_RETIRADA_MIN));

function reservaComEntrega(row, u) {
  return {
    ...reservaPublica(row, u),
    etapa: etapaEntrega(row),
    liberadoEm: liberadoEm(row),
    retiradaPorNome: row._retiradaNome || null,
    devolucaoPorNome: row._devolucaoNome || null
  };
}

// ---------- Chamados ----------
function chamadoPublico(row) {
  return {
    id: row.id,
    codigo: row.codigo,
    recursoId: row.recursoId,
    descricao: row.descricao,
    prioridade: row.prioridade,
    status: row.status,
    origem: row.origem,
    reservaId: row.reservaId,
    abertoPor: row.abertoPor,
    abertoEm: row.abertoEm,
    iniciadoPor: row.iniciadoPor,
    iniciadoEm: row.iniciadoEm,
    concluidoPor: row.concluidoPor,
    concluidoEm: row.concluidoEm,
    solucao: row.solucao,
    recurso: {
      id: row.recursoId,
      nome: row._recNome,
      categoria: row._recCategoria,
      local: row._recLocal,
      status: row._recStatus,
      patrimonio: row._recPatrimonio
    },
    abertoPorNome: row._abertoPorNome || null,
    iniciadoPorNome: row._iniciadoPorNome || null,
    concluidoPorNome: row._concluidoPorNome || null,
    reservasFuturas: row._reservasFuturas
  };
}

module.exports = {
  usuarioPublico, reservaBase, situacao, reservaPublica, etapaEntrega, liberadoEm,
  reservaComEntrega, chamadoPublico, inicioDe, fimDe
};
