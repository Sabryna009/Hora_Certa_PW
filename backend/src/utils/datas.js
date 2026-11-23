const { fuso } = require('../config');

const pad = (n) => String(n).padStart(2, '0');

// ---------- Fuso da instituição ----------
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

function agoraLocal(ms = Date.now()) {
  const p = partes(ms);
  const data = `${p.year}-${p.month}-${p.day}`;
  const hora = `${p.hour}:${p.minute}`;
  return {
    data,
    hora,
    minutos: Number(p.hour) * 60 + Number(p.minute),
    timestamp: `${data} ${hora}:${p.second}`
  };
}
const hojeISO = () => agoraLocal().data;
const agoraMin = () => agoraLocal().minutos;

function deslocamento(ms) {
  const p = partes(ms);
  const comoUTC = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return comoUTC - Math.floor(ms / 1000) * 1000;
}

function instante(data, hora) {
  const [a, m, d] = data.split('-').map(Number);
  const mins = min(hora);
  const comoUTC = Date.UTC(a, m - 1, d, Math.floor(mins / 60), mins % 60);
  let t = comoUTC - deslocamento(comoUTC);
  const ajuste = deslocamento(t);
  if (comoUTC - ajuste !== t) t = comoUTC - ajuste;
  return t;
}

// ---------- Datas e horários ----------
function isISODate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [a, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(a, m - 1, d));
  return dt.getUTCFullYear() === a && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}
const isHora = (s) => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
function min(hhmm) { const [h, m] = String(hhmm).split(':').map(Number); return h * 60 + m; }
const hhmm = (minutos) => `${pad(Math.floor(minutos / 60))}:${pad(minutos % 60)}`;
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
