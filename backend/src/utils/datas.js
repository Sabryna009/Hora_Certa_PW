/* =========================================================
   Hora Certa — datas e horários no fuso da instituição
   As reservas guardam data e hora "de relógio" (ex.: 2026-11-23 08:00).
   Para comparar com o momento atual usamos o fuso de config.fuso,
   independente do fuso do computador onde o servidor roda.
   ========================================================= */
const { fuso } = require('../config');

const pad = (n) => String(n).padStart(2, '0');

const formatador = new Intl.DateTimeFormat('en-CA', {
  timeZone: fuso,
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit',
  hourCycle: 'h23'
});

function partes(ms) {
  const p = {};
  for (const x of formatador.formatToParts(new Date(ms))) p[x.type] = x.value;
  return p;
}

/** Data e hora atuais no fuso da instituição. */
function agoraLocal(ms = Date.now()) {
  const p = partes(ms);
  const data = `${p.year}-${p.month}-${p.day}`;
  const hora = `${p.hour}:${p.minute}`;
  return {
    data,
    hora,
    minutos: Number(p.hour) * 60 + Number(p.minute),
    timestamp: `${data} ${hora}:${p.second}` // para comparar com (data + inicio) no SQL
  };
}
const hojeISO = () => agoraLocal().data;
const agoraMin = () => agoraLocal().minutos;

/** Diferença (ms) entre o relógio local do fuso e o UTC num instante. */
function deslocamento(ms) {
  const p = partes(ms);
  const comoUTC = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return comoUTC - Math.floor(ms / 1000) * 1000;
}

/** Instante (ms desde 1970) de uma data + hora de relógio do fuso. */
function instante(data, hora) {
  const [a, m, d] = data.split('-').map(Number);
  const mins = min(hora);
  const comoUTC = Date.UTC(a, m - 1, d, Math.floor(mins / 60), mins % 60);
  let t = comoUTC - deslocamento(comoUTC);
  const ajuste = deslocamento(t); // corrige perto de mudança de horário de verão
  if (comoUTC - ajuste !== t) t = comoUTC - ajuste;
  return t;
}

// ---------- Mesmas funções de js/utils.js ----------
function isISODate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [a, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(a, m - 1, d));
  return dt.getUTCFullYear() === a && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}
const isHora = (s) => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
function min(hhmm) { const [h, m] = String(hhmm).split(':').map(Number); return h * 60 + m; }
const hhmm = (minutos) => `${pad(Math.floor(minutos / 60))}:${pad(minutos % 60)}`;
/** 0 = domingo ... 6 = sábado */
function diaDaSemana(iso) { const [a, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(a, m - 1, d)).getUTCDay(); }
function diffDias(isoA, isoB) {
  const t = (iso) => { const [a, m, d] = iso.split('-').map(Number); return Date.UTC(a, m - 1, d); };
  return Math.round((t(isoB) - t(isoA)) / 86400000);
}
function somarDias(iso, n) {
  const [a, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(a, m - 1, d + n));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}
function dataCurta(iso) { const [a, m, d] = iso.split('-'); return `${d}/${m}/${a}`; }
function duracaoTexto(minutos) {
  if (minutos < 60) return `${minutos} min`;
  const h = Math.floor(minutos / 60), m = minutos % 60;
  if (!m) return h === 1 ? '1 hora' : `${h} horas`;
  return `${h}h${pad(m)}`;
}

module.exports = {
  pad, agoraLocal, hojeISO, agoraMin, instante,
  isISODate, isHora, min, hhmm, diaDaSemana, diffDias, somarDias, dataCurta, duracaoTexto
};
