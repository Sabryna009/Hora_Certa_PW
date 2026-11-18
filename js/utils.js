/* =========================================================
   Hora Certa — funções utilitárias (datas, texto, URL)
   ========================================================= */
(function () {
  'use strict';
  const cfg = HC.config;

  /** Erro padrão retornado pela API (real ou de demonstração). */
  class ApiError extends Error {
    constructor(mensagem, status = 400, campo = null, dados = null) {
      super(mensagem);
      this.name = 'ApiError';
      this.status = status;
      this.campo = campo;
      this.dados = dados;
    }
  }
  HC.ApiError = ApiError;

  const DIAS_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const DIAS_LONGOS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
  const MESES_CURTOS = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
  const MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

  const pad = (n) => String(n).padStart(2, '0');

  /** Escapa texto antes de colocar no HTML (evita XSS). */
  function esc(valor) {
    return String(valor ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /** Remove acentos e deixa minúsculo, para buscas. */
  function norm(s) {
    return String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  }

  // ---------- Datas (sempre no fuso local) ----------
  function toISO(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
  function parseISO(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
  function isISODate(s) { return /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !isNaN(parseISO(s)); }
  function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function hojeISO() { return toISO(new Date()); }
  function min(hhmm) { const [h, m] = String(hhmm).split(':').map(Number); return h * 60 + m; }
  function hhmm(minutos) { return `${pad(Math.floor(minutos / 60))}:${pad(minutos % 60)}`; }
  function isHora(s) { return /^([01]\d|2[0-3]):[0-5]\d$/.test(s || ''); }
  function dt(data, hora) { const d = parseISO(data); const m = min(hora); d.setHours(Math.floor(m / 60), m % 60, 0, 0); return d; }
  function agoraMin() { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); }
  function segundaDaSemana(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); const dow = x.getDay(); x.setDate(x.getDate() - (dow === 0 ? 6 : dow - 1)); return x; }
  function diffDias(isoA, isoB) { return Math.round((parseISO(isoB) - parseISO(isoA)) / 86400000); }

  function dataCurta(iso) { const d = parseISO(iso); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`; }
  function dataLonga(iso) { const d = parseISO(iso); const dia = DIAS_LONGOS[d.getDay()]; return `${dia.charAt(0).toUpperCase() + dia.slice(1)}, ${dataCurta(iso)}`; }
  function diaSemanaCurto(iso) { return DIAS_CURTOS[parseISO(iso).getDay()]; }
  function diaMes(iso) { const d = parseISO(iso); return { dia: pad(d.getDate()), mes: MESES_CURTOS[d.getMonth()] }; }
  function hojeExtenso() {
    const d = new Date(); const dia = DIAS_LONGOS[d.getDay()];
    return `${dia.charAt(0).toUpperCase() + dia.slice(1)}, ${d.getDate()} de ${MESES_LONGOS[d.getMonth()]} de ${d.getFullYear()}`;
  }
  /** "Hoje", "Amanhã", "Ontem" ou o dia da semana abreviado. */
  function diaRelativo(iso) {
    const dif = diffDias(hojeISO(), iso);
    if (dif === 0) return 'Hoje';
    if (dif === 1) return 'Amanhã';
    if (dif === -1) return 'Ontem';
    return diaSemanaCurto(iso);
  }
  function duracaoTexto(minutos) {
    if (minutos < 60) return `${minutos} min`;
    const h = Math.floor(minutos / 60), m = minutos % 60;
    if (!m) return h === 1 ? '1 hora' : `${h} horas`;
    return `${h}h${pad(m)}`;
  }
  /** Texto do tipo "em 3h30" ou "em 20 min" até uma data. */
  function tempoAte(data) {
    const diff = Math.max(0, Math.round((data - Date.now()) / 60000));
    if (diff < 60) return `em ${diff} min`;
    const h = Math.floor(diff / 60), m = diff % 60;
    return m ? `em ${h}h${pad(m)}` : `em ${h}h`;
  }

  /**
   * Próximo horário que dá para reservar (arredondado para o passo),
   * respeitando horário de funcionamento e dias permitidos.
   */
  function proximoSlot(duracao = 120) {
    const abre = cfg.HORA_ABERTURA * 60, fecha = cfg.HORA_FECHAMENTO * 60, passo = cfg.PASSO_MIN;
    let dia = new Date();
    let inicio = Math.ceil(agoraMin() / passo) * passo;
    for (let i = 0; i < 14; i++) {
      const permitido = cfg.DIAS_PERMITIDOS.includes(dia.getDay());
      if (i > 0) inicio = abre;
      if (inicio < abre) inicio = abre;
      if (permitido && inicio + cfg.DURACAO_MIN_MIN <= fecha) {
        return { data: toISO(dia), inicio: hhmm(inicio), fim: hhmm(Math.min(inicio + duracao, fecha)) };
      }
      dia = addDays(dia, 1);
    }
    return { data: hojeISO(), inicio: hhmm(abre), fim: hhmm(abre + duracao) };
  }

  // ---------- Texto ----------
  function iniciais(nome) {
    const p = String(nome || '').trim().split(/\s+/).filter(Boolean);
    if (!p.length) return '?';
    return ((p[0][0] || '') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase();
  }
  function primeiroNome(nome) { return String(nome || '').trim().split(/\s+/)[0] || ''; }
  const VINCULOS = { discente: 'Discente', docente: 'Docente', tecnico: 'Técnico administrativo' };
  const CATEGORIAS = { sala: 'Sala', equipamento: 'Equipamento' };

  // ---------- URL e DOM ----------
  function param(nome) { return new URLSearchParams(location.search).get(nome); }
  function qs(sel, raiz = document) { return raiz.querySelector(sel); }
  function qsa(sel, raiz = document) { return Array.from(raiz.querySelectorAll(sel)); }
  function debounce(fn, ms = 300) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
  function clone(o) { return o === undefined ? undefined : JSON.parse(JSON.stringify(o)); }
  /** Atualiza a URL (sem recarregar) com os filtros atuais, para poder compartilhar/voltar. */
  function setParams(obj) {
    const p = new URLSearchParams();
    Object.entries(obj).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '' && v !== false) p.set(k, v); });
    const s = p.toString();
    history.replaceState(null, '', location.pathname + (s ? '?' + s : ''));
  }

  HC.utils = {
    pad, esc, norm, toISO, parseISO, isISODate, addDays, hojeISO, min, hhmm, isHora, dt, agoraMin,
    segundaDaSemana, diffDias, dataCurta, dataLonga, diaSemanaCurto, diaMes, hojeExtenso, diaRelativo,
    duracaoTexto, tempoAte, proximoSlot, iniciais, primeiroNome, VINCULOS, CATEGORIAS, DIAS_CURTOS,
    param, qs, qsa, debounce, clone, setParams
  };
})();
