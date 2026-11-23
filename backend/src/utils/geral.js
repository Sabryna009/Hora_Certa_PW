// ---------- Ids ----------
function idTexto(v) {
  const s = String(v ?? '').trim();
  return /^[1-9]\d{0,17}$/.test(s) ? s : null;
}

function idNumero(v) {
  const s = String(v ?? '').trim();
  if (!/^[1-9]\d{0,9}$/.test(s)) return null;
  const n = Number(s);
  return n <= 2147483647 ? n : null;
}

// ---------- Textos ----------
function texto(v) {
  if (typeof v === 'string') return v.trim();
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  return '';
}

function norm(s) {
  return String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

// ---------- Parâmetros da requisição ----------
function param(query, nome) {
  let v = query ? query[nome] : undefined;
  if (Array.isArray(v)) v = v[0];
  return typeof v === 'string' ? v.trim() : '';
}

function paramBool(query, nome) {
  return ['true', '1', 'sim'].includes(param(query, nome).toLowerCase());
}

function bool(v) {
  return v === true || v === 1 || v === 'true' || v === '1';
}

module.exports = { idTexto, idNumero, texto, norm, param, paramBool, bool };
