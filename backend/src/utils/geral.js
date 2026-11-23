/* =========================================================
   Hora Certa — ajudantes gerais (ids, textos e filtros)
   ========================================================= */

/**
 * Id de usuário ou recurso (bigint no banco, texto no JSON).
 * Devolve o id como string ou null se não for um número válido.
 */
function idTexto(v) {
  const s = String(v ?? '').trim();
  return /^[1-9]\d{0,17}$/.test(s) ? s : null;
}

/** Id de reserva ou chamado (integer no banco, número no JSON). */
function idNumero(v) {
  const s = String(v ?? '').trim();
  if (!/^[1-9]\d{0,9}$/.test(s)) return null;
  const n = Number(s);
  return n <= 2147483647 ? n : null;
}

/** Texto aparado. Objetos e listas viram '' (o servidor não confia no formato recebido). */
function texto(v) {
  if (typeof v === 'string') return v.trim();
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  return '';
}

/** Remove acentos e deixa minúsculo, para buscas (igual a HC.utils.norm). */
function norm(s) {
  return String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/** Valor de um parâmetro da query string (?nome=valor) como texto. */
function param(query, nome) {
  let v = query ? query[nome] : undefined;
  if (Array.isArray(v)) v = v[0];
  return typeof v === 'string' ? v.trim() : '';
}

/** "true", "1" ou "sim" na query string. */
function paramBool(query, nome) {
  return ['true', '1', 'sim'].includes(param(query, nome).toLowerCase());
}

/** true/false enviado no corpo (aceita também "true"/"1" e 1). */
function bool(v) {
  return v === true || v === 1 || v === 'true' || v === '1';
}

module.exports = { idTexto, idNumero, texto, norm, param, paramBool, bool };
