/* =========================================================
   Hora Certa — interface compartilhada
   Logo, ícones, menu lateral, avisos (toast), modais, erros de
   formulário, selos de status e paginação.
   ========================================================= */
(function () {
  'use strict';
  const cfg = HC.config, U = HC.utils, esc = U.esc;

  // ---------------- Ícones (SVG de traço) ----------------
  const ICONES = {
    home: '<path d="M4 11l8-7 8 7v9H4z"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
    calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 9h16M9 3v4M15 3v4"/>',
    history: '<path d="M4 12a8 8 0 1 0 2.3-5.6"/><path d="M4 4v4h4"/><path d="M12 8v4l3 2"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
    dashboard: '<path d="M4 13h6V4H4zM14 20h6v-9h-6zM14 4v4h6V4zM4 20h6v-3H4z"/>',
    box: '<path d="M3 7l9-4 9 4-9 4z"/><path d="M3 7v10l9 4 9-4V7"/><path d="M12 11v10"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    logout: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',
    check: '<path d="M5 12l5 5L20 7"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    alert: '<path d="M12 3l9 16H3z"/><path d="M12 10v4M12 17v.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/>',
    error: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.01"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    left: '<path d="M15 18l-6-6 6-6"/>',
    right: '<path d="M9 18l6-6-6-6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    mail: '<path d="M4 6h16v12H4z"/><path d="M4 7l8 6 8-6"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    wrench: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18v3h3l6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.3-5.5 6.5-5.5s5.7 2 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c1.9.7 3 2.5 3.5 5.2"/>',
    arrowUp: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    arrowDown: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>'
  };
  function icone(nome, tam = 20, traco = 2) {
    return `<svg class="icon" width="${tam}" height="${tam}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${traco}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONES[nome] || ''}</svg>`;
  }

  // ---------------- Logo Hora Certa ----------------
  /** Símbolo: relógio hexagonal com ponteiros em 10:10 formando um ✓. */
  function logoSimbolo(tam = 40, claro = false) {
    const hex = claro ? '#0B7356' : '#19B98A';
    const traco = claro ? '#0E1311' : '#FFFFFF';
    const marcas = claro ? '#0E1311' : '#E8EEEC';
    const alt = Math.round(tam * 104 / 120);
    return `<svg class="logo-mark" width="${tam}" height="${alt}" viewBox="0 0 120 104" aria-hidden="true" focusable="false">` +
      `<polygon points="30,3 90,3 117,52 90,101 30,101 3,52" fill="none" stroke="${hex}" stroke-width="7" stroke-linejoin="round"/>` +
      `<path d="M60 14v7M106 52h-7M60 90v-7M14 52h7" stroke="${marcas}" stroke-width="4" stroke-linecap="round"/>` +
      `<path d="M43 44L58 61L85 30" fill="none" stroke="${traco}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<circle cx="58" cy="61" r="5.5" fill="#19B98A"/></svg>`;
  }
  function logoHTML({ tam = 40, claro = false, sub = true } = {}) {
    return `${logoSimbolo(tam, claro)}<span class="logo-words"><span class="logo-text" style="font-size:${Math.round(tam * 0.55)}px">HORA <span>CERTA</span></span>` +
      `${sub ? '<span class="logo-sub">ICET · UFAM</span>' : ''}</span>`;
  }
  /** Preenche todo elemento com data-logo="escuro|claro" (data-tam, data-sub="nao"). */
  function renderizarLogos() {
    U.qsa('[data-logo]').forEach((el) => {
      el.classList.add('logo');
      if (el.dataset.logo === 'claro') el.classList.add('logo-claro');
      el.innerHTML = logoHTML({ tam: Number(el.dataset.tam) || 40, claro: el.dataset.logo === 'claro', sub: el.dataset.sub !== 'nao' });
    });
  }

  // ---------------- Avisos rápidos (toast) e mensagens entre páginas ----------------
  function toast(mensagem, tipo = 'sucesso') {
    let box = U.qs('.toasts');
    if (!box) {
      box = document.createElement('div');
      box.className = 'toasts';
      box.setAttribute('aria-live', 'polite');
      box.setAttribute('role', 'status');
      document.body.appendChild(box);
    }
    const el = document.createElement('div');
    el.className = `toast toast-${tipo}`;
    el.innerHTML = `${icone(tipo === 'erro' ? 'error' : tipo === 'aviso' ? 'alert' : 'check', 20, 2.4)}<span></span>` +
      `<button type="button" class="toast-close" aria-label="Fechar aviso">${icone('x', 16, 2.4)}</button>`;
    el.querySelector('span').textContent = mensagem;
    const fechar = () => el.remove();
    el.querySelector('button').addEventListener('click', fechar);
    box.appendChild(el);
    setTimeout(fechar, tipo === 'erro' ? 8000 : 5000);
  }
  /** Guarda uma mensagem para mostrar na próxima página. */
  function flash(mensagem, tipo = 'sucesso') {
    sessionStorage.setItem('hc_flash', JSON.stringify({ mensagem, tipo }));
  }
  function mostrarFlash() {
    const f = sessionStorage.getItem('hc_flash');
    if (!f) return;
    sessionStorage.removeItem('hc_flash');
    try { const { mensagem, tipo } = JSON.parse(f); toast(mensagem, tipo); } catch (e) { /* ignora */ }
  }

  // ---------------- Caixas de alerta dentro da página ----------------
  const CLASSE_ALERTA = { erro: 'alert-error', sucesso: 'alert-success', aviso: 'alert-warning', info: 'alert-info' };
  const ICONE_ALERTA = { erro: 'error', sucesso: 'check', aviso: 'alert', info: 'info' };
  /** Mostra (ou limpa, se tipo = null) uma caixa de alerta. mensagem é texto; use opcoes.html para HTML seguro. */
  function alerta(alvo, tipo, mensagem = '', opcoes = {}) {
    const el = typeof alvo === 'string' ? U.qs(alvo) : alvo;
    if (!el) return;
    if (!tipo) { el.innerHTML = ''; return; }
    const corpo = opcoes.html ? mensagem : esc(mensagem);
    el.innerHTML = `<div class="alert ${CLASSE_ALERTA[tipo]}" role="${tipo === 'erro' ? 'alert' : 'status'}">${icone(ICONE_ALERTA[tipo], 22, 2.2)}` +
      `<div>${opcoes.titulo ? `<strong>${esc(opcoes.titulo)}</strong>` : ''}<span>${corpo}</span></div></div>`;
    if (opcoes.rolar) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  // ---------------- Erros de campo ----------------
  function setErro(input, mensagem) {
    if (!input) return;
    limparErro(input);
    if (!mensagem) return;
    const campo = input.closest('.field') || input.parentElement;
    const id = (input.id || input.name) + '-erro';
    const p = document.createElement('p');
    p.className = 'field-error';
    p.id = id;
    p.innerHTML = icone('x', 16, 2.6) + '<span></span>';
    p.querySelector('span').textContent = mensagem;
    campo.appendChild(p);
    input.classList.add('is-invalid');
    input.setAttribute('aria-invalid', 'true');
    if (input.dataset.descOrig === undefined) input.dataset.descOrig = input.getAttribute('aria-describedby') || '';
    input.setAttribute('aria-describedby', (input.dataset.descOrig + ' ' + id).trim());
  }
  function limparErro(input) {
    if (!input) return;
    const campo = input.closest('.field') || input.parentElement;
    const p = campo && campo.querySelector('#' + CSS.escape((input.id || input.name) + '-erro'));
    if (p) p.remove();
    input.classList.remove('is-invalid');
    input.removeAttribute('aria-invalid');
    if (input.dataset.descOrig !== undefined) {
      if (input.dataset.descOrig) input.setAttribute('aria-describedby', input.dataset.descOrig);
      else input.removeAttribute('aria-describedby');
      delete input.dataset.descOrig;
    }
  }
  function limparErros(form) {
    U.qsa('.is-invalid, [aria-invalid]', form).forEach(limparErro);
    U.qsa('.field-error', form).forEach((p) => p.remove());
  }
  /** Mostra ou limpa o erro; devolve true se o campo está válido. */
  function validarCampo(input, mensagem) {
    if (mensagem) setErro(input, mensagem); else limparErro(input);
    return !mensagem;
  }

  function carregando(botao, ligado) {
    if (!botao) return;
    botao.disabled = !!ligado;
    botao.classList.toggle('is-loading', !!ligado);
    botao.setAttribute('aria-busy', ligado ? 'true' : 'false');
  }

  // ---------------- Senha: mostrar/ocultar e lista de requisitos ----------------
  function iniciarMostrarSenha(raiz = document) {
    U.qsa('[data-toggle-senha]', raiz).forEach((btn) => {
      if (btn.dataset.pronto) return;
      btn.dataset.pronto = '1';
      btn.addEventListener('click', () => {
        const input = document.getElementById(btn.dataset.toggleSenha);
        const mostrar = input.type === 'password';
        input.type = mostrar ? 'text' : 'password';
        btn.textContent = mostrar ? 'Ocultar' : 'Mostrar';
        btn.setAttribute('aria-pressed', String(mostrar));
        btn.setAttribute('aria-label', mostrar ? 'Ocultar senha' : 'Mostrar senha');
      });
    });
  }
  function atualizarRegrasSenha(lista, senha, confirmacao) {
    if (!lista) return;
    const r = HC.validators.senhaRegras(senha);
    r.iguais = !!confirmacao && senha === confirmacao;
    U.qsa('[data-regra]', lista).forEach((li) => {
      const ok = !!r[li.dataset.regra];
      li.classList.toggle('ok', ok);
      const sr = li.querySelector('.sr-only');
      if (sr) sr.textContent = ok ? ' (atendido)' : ' (pendente)';
    });
  }
  function contador(textarea, saida, max) {
    const at = () => { saida.textContent = `${textarea.value.length} / ${max} caracteres`; };
    textarea.addEventListener('input', at);
    at();
  }

  // ---------------- Modal acessível ----------------
  /**
   * abrirModal({ titulo, corpo (HTML), botoes: [{texto, valor, classe, submit, foco}] })
   * Devolve uma Promise com { valor, dados } (dados = campos do formulário do modal).
   * Fechar no X, no fundo ou com Esc devolve valor null.
   */
  function abrirModal({ titulo, corpo = '', botoes = [], largura = 500 }) {
    return new Promise((resolve) => {
      const anterior = document.activeElement;
      const id = 'modal-' + Date.now();
      const fundo = document.createElement('div');
      fundo.className = 'modal-backdrop';
      fundo.innerHTML = `<form class="modal" role="dialog" aria-modal="true" aria-labelledby="${id}-t" novalidate style="max-width:${largura}px">
        <div class="modal-head"><h2 class="modal-title" id="${id}-t">${esc(titulo)}</h2>
        <button type="button" class="icon-btn" data-fechar aria-label="Fechar">${icone('x', 20, 2.4)}</button></div>
        <div class="modal-body">${corpo}</div>
        <div class="modal-actions">${botoes.map((b, i) => `<button type="${b.submit ? 'submit' : 'button'}" class="btn btn-lg ${b.classe || 'btn-secondary'}" data-indice="${i}"${b.foco ? ' data-foco' : ''}>${esc(b.texto)}</button>`).join('')}</div>
      </form>`;
      document.body.appendChild(fundo);
      document.body.classList.add('modal-aberto');
      const form = fundo.querySelector('form');

      function fechar(valor) {
        const dados = Object.fromEntries(new FormData(form));
        document.removeEventListener('keydown', teclado, true);
        fundo.remove();
        document.body.classList.remove('modal-aberto');
        if (anterior && anterior.focus) anterior.focus();
        resolve({ valor, dados });
      }
      function teclado(e) {
        if (e.key === 'Escape') { e.preventDefault(); fechar(null); return; }
        if (e.key === 'Tab') {
          const foco = U.qsa('button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])', form);
          if (!foco.length) return;
          const primeiro = foco[0], ultimo = foco[foco.length - 1];
          if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
          else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
        }
      }
      fundo.addEventListener('mousedown', (e) => { if (e.target === fundo) fechar(null); });
      fundo.addEventListener('click', (e) => {
        if (e.target.closest('[data-fechar]')) { fechar(null); return; }
        const b = e.target.closest('[data-indice]');
        if (b && b.type === 'button') fechar(botoes[Number(b.dataset.indice)].valor);
      });
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const b = e.submitter || form.querySelector('[type=submit]');
        fechar(botoes[Number(b.dataset.indice)].valor);
      });
      document.addEventListener('keydown', teclado, true);
      (form.querySelector('[data-foco]') || form.querySelector('.modal-actions .btn')).focus();
    });
  }
  async function confirmar({ titulo, mensagem, html = '', sim = 'Confirmar', nao = 'Voltar', perigo = false }) {
    const corpo = `${html}${mensagem ? `<p class="modal-text">${esc(mensagem)}</p>` : ''}`;
    const r = await abrirModal({
      titulo, corpo,
      botoes: [
        { texto: nao, valor: false, classe: 'btn-secondary', foco: true },
        { texto: sim, valor: true, classe: perigo ? 'btn-danger' : 'btn-primary' }
      ]
    });
    return r.valor === true;
  }
  function resumoReservaHTML(r, comSolicitante = false) {
    return `<dl class="summary summary-box">
      <div class="span-2"><dt>Recurso</dt><dd>${esc(r.recurso.nome)}</dd></div>
      ${comSolicitante && r.solicitante ? `<div class="span-2"><dt>Solicitante</dt><dd>${esc(r.solicitante.nome)}</dd></div>` : ''}
      <div><dt>Data</dt><dd>${esc(U.diaRelativo(r.data))}, ${esc(U.dataCurta(r.data))}</dd></div>
      <div><dt>Horário</dt><dd>${esc(r.inicio)} – ${esc(r.fim)}</dd></div></dl>`;
  }
  /** Modal padrão para cancelar uma reserva. Devolve true se confirmou. */
  function confirmarCancelamento(r, { comoGestor = false } = {}) {
    return confirmar({
      titulo: 'Cancelar esta reserva?',
      html: resumoReservaHTML(r, comoGestor),
      mensagem: comoGestor && !r.minha
        ? 'A reserva é de outra pessoa. O horário ficará livre imediatamente e ela verá a reserva como "Cancelada pelo gestor". Essa ação não pode ser desfeita.'
        : 'O horário ficará livre para outras pessoas imediatamente. Essa ação não pode ser desfeita: se mudar de ideia, será preciso fazer uma nova reserva.',
      sim: 'Sim, cancelar', nao: 'Manter reserva', perigo: true
    });
  }

  /**
   * Pede ao gestor o motivo da recusa. Devolve o texto do motivo ou null (desistiu).
   * Se o motivo não for válido, reabre o modal mostrando o erro.
   */
  const MOTIVOS_RECUSA = [
    'O recurso será usado em uma atividade do instituto nesse horário.',
    'O recurso estará em manutenção nessa data.',
    'A finalidade não está de acordo com as regras de uso.'
  ];
  async function pedirMotivoRecusa(r, anterior = {}) {
    const opcoes = MOTIVOS_RECUSA.map((m, i) => `<label class="option-card"><input type="radio" name="motivo" value="${esc(m)}"${anterior.escolha === m || (!anterior.escolha && i === 0) ? ' checked' : ''}>
      <span><span class="option-title">${esc(m)}</span></span></label>`).join('');
    const corpo = `${resumoReservaHTML(r, true)}
      <fieldset><legend>Motivo da recusa (a pessoa vai ver esta mensagem)</legend>
        <div class="option-cards vertical">${opcoes}
          <label class="option-card"><input type="radio" name="motivo" value="outro"${anterior.escolha === 'outro' ? ' checked' : ''}>
            <span><span class="option-title">Outro motivo</span><span class="option-desc">Escreva abaixo.</span></span></label>
        </div>
      </fieldset>
      <div class="field">
        <label class="label" for="motivo-outro">Explique (opcional, ou obrigatório em “Outro motivo”)</label>
        <textarea class="input${anterior.erro ? ' is-invalid' : ''}" id="motivo-outro" name="outro" rows="3" maxlength="200">${esc(anterior.outro || '')}</textarea>
        ${anterior.erro ? `<p class="field-error">${icone('x', 16, 2.6)}<span>${esc(anterior.erro)}</span></p>` : ''}
      </div>`;
    const res = await abrirModal({
      titulo: 'Recusar esta solicitação?', corpo, largura: 560,
      botoes: [
        { texto: 'Voltar', valor: false, classe: 'btn-secondary', foco: true },
        { texto: 'Recusar reserva', valor: true, classe: 'btn-danger', submit: true }
      ]
    });
    if (res.valor !== true) return null;
    const escolha = res.dados.motivo || 'outro';
    const outro = String(res.dados.outro || '').trim();
    let motivo = escolha === 'outro' ? outro : escolha;
    if (escolha !== 'outro' && outro) motivo = `${escolha} ${outro}`;
    const erro = HC.validators.motivoRecusa(motivo);
    if (erro) return pedirMotivoRecusa(r, { escolha, outro, erro });
    return motivo;
  }

  // ---------------- Selos e etiquetas ----------------
  function badgeSituacao(r, visao = 'usuario') {
    const mapa = {
      pendente: ['badge-warn', 'Aguardando aprovação'],
      recusada: ['badge-err', 'Recusada'],
      expirada: ['badge-off', 'Não analisada a tempo'],
      confirmada: ['badge-ok', visao === 'gestor' ? 'Aprovada' : 'Confirmada'],
      andamento: ['badge-info', 'Em andamento'],
      concluida: ['badge-off', 'Concluída'],
      cancelada: ['badge-err', visao === 'gestor' ? (r.canceladoPor === 'gestor' ? 'Cancelada pelo gestor' : 'Cancelada pelo solicitante')
        : (r.canceladoPor === 'gestor' ? 'Cancelada pelo gestor' : 'Cancelada por você')]
    };
    let [classe, texto] = mapa[r.situacao] || ['badge-off', r.situacao];
    if (r.situacao === 'confirmada' && r.data === U.hojeISO()) { classe = 'badge-info'; texto = 'Começa ' + U.tempoAte(U.dt(r.data, r.inicio)); }
    return `<span class="badge ${classe}">${esc(texto)}</span>`;
  }
  /** Etapa de entrega de uma reserva aprovada (tela do técnico). */
  function badgeEtapa(etapa) {
    const mapa = {
      agendado: ['badge-off', 'Agendado'], retirar: ['badge-info', 'Aguardando retirada'], em_uso: ['badge-ok', 'Em uso'],
      atrasado: ['badge-err', 'Devolução atrasada'], devolvido: ['badge-off', 'Devolvido'], nao_retirado: ['badge-warn', 'Não retirado']
    };
    const [c, t] = mapa[etapa] || ['badge-off', etapa];
    return `<span class="badge ${c}">${t}</span>`;
  }
  function badgeChamado(status) {
    const mapa = { aberto: ['badge-warn', 'Aberto'], andamento: ['badge-info', 'Em atendimento'], concluido: ['badge-ok', 'Concluído'] };
    const [c, t] = mapa[status] || ['badge-off', status];
    return `<span class="badge ${c}">${t}</span>`;
  }
  function badgePrioridade(p) {
    const mapa = { alta: ['badge-err', 'Prioridade alta'], media: ['badge-warn', 'Prioridade média'], baixa: ['badge-off', 'Prioridade baixa'] };
    const [c, t] = mapa[p] || ['badge-off', p];
    return `<span class="badge ${c}">${t}</span>`;
  }
  const PERFIS = { comum: 'Usuário comum', tecnico: 'Técnico', gestor: 'Gestor' };
  function badgePerfil(p) {
    const c = p === 'gestor' ? 'badge-ok' : p === 'tecnico' ? 'badge-info' : 'badge-off';
    return `<span class="badge ${c}">${PERFIS[p] || p}</span>`;
  }
  /** "18/11 às 14:05" a partir de uma data ISO completa. */
  function quando(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    return `${U.pad(d.getDate())}/${U.pad(d.getMonth() + 1)} às ${U.pad(d.getHours())}:${U.pad(d.getMinutes())}`;
  }
  /** "há 5 min", "há 3 h", "há 2 dias". */
  function haQuanto(iso) {
    if (!iso) return '';
    const min = Math.max(0, Math.round((Date.now() - new Date(iso)) / 60000));
    if (min < 1) return 'agora mesmo';
    if (min < 60) return `há ${min} min`;
    const h = Math.round(min / 60);
    if (h < 24) return `há ${h} h`;
    const d = Math.round(h / 24);
    return `há ${d} ${d === 1 ? 'dia' : 'dias'}`;
  }

  function badgeStatus(status) {
    const mapa = { disponivel: ['badge-ok', 'Disponível'], manutencao: ['badge-warn', 'Em manutenção'], inativo: ['badge-off', 'Inativo'] };
    const [c, t] = mapa[status] || ['badge-off', status];
    return `<span class="badge ${c}">${t}</span>`;
  }
  function tagCategoria(c) { return `<span class="tag">${esc(U.CATEGORIAS[c] || c)}</span>`; }

  // ---------------- Horários (selects de 30 em 30 min) ----------------
  function preencherHorarios(select, deMin, ateMin, selecionado) {
    let html = '';
    for (let m = deMin; m <= ateMin; m += cfg.PASSO_MIN) {
      const h = U.hhmm(m);
      html += `<option value="${h}"${h === selecionado ? ' selected' : ''}>${h}</option>`;
    }
    select.innerHTML = html;
    if (selecionado && select.value !== selecionado) select.value = U.hhmm(deMin);
  }

  // ---------------- Paginação ----------------
  function paginar(lista, pagina, porPagina = cfg.ITENS_POR_PAGINA) {
    const paginas = Math.max(1, Math.ceil(lista.length / porPagina));
    const p = Math.min(Math.max(1, pagina || 1), paginas);
    const ini = (p - 1) * porPagina;
    return { itens: lista.slice(ini, ini + porPagina), pagina: p, paginas, total: lista.length, de: lista.length ? ini + 1 : 0, ate: Math.min(ini + porPagina, lista.length) };
  }
  function renderPaginacao(el, info, aoMudar) {
    if (!el) return;
    if (info.paginas <= 1) { el.innerHTML = ''; return; }
    let html = `<button type="button" class="btn btn-secondary" data-pg="${info.pagina - 1}" aria-label="Página anterior"${info.pagina === 1 ? ' disabled' : ''}>${icone('left', 18)}</button>`;
    for (let i = 1; i <= info.paginas; i++) {
      if (info.paginas > 7 && i !== 1 && i !== info.paginas && Math.abs(i - info.pagina) > 1) {
        if (i === 2 || i === info.paginas - 1) html += '<span class="pg-gap" aria-hidden="true">…</span>';
        continue;
      }
      html += `<button type="button" class="btn ${i === info.pagina ? 'btn-primary' : 'btn-secondary'}" data-pg="${i}"${i === info.pagina ? ' aria-current="page"' : ''} aria-label="Página ${i}">${i}</button>`;
    }
    html += `<button type="button" class="btn btn-secondary" data-pg="${info.pagina + 1}" aria-label="Próxima página"${info.pagina === info.paginas ? ' disabled' : ''}>${icone('right', 18)}</button>`;
    el.innerHTML = html;
    el.onclick = (e) => {
      const b = e.target.closest('[data-pg]');
      if (b && !b.disabled) aoMudar(Number(b.dataset.pg));
    };
  }

  // ---------------- Estados vazios e carregando ----------------
  function vazio(titulo, texto = '', acaoHTML = '') {
    return `<div class="empty">${icone('search', 36, 1.6)}<strong>${esc(titulo)}</strong>${texto ? `<p>${esc(texto)}</p>` : ''}${acaoHTML}</div>`;
  }
  function carregandoHTML(texto = 'Carregando…') {
    return `<div class="loading" role="status"><span class="spinner" aria-hidden="true"></span>${esc(texto)}</div>`;
  }
  function erroHTML(e) {
    return `<div class="alert alert-error" role="alert">${icone('error', 22)}<div><strong>Não foi possível carregar.</strong><span>${esc(e && e.message ? e.message : 'Tente novamente.')}</span></div></div>`;
  }

  // ---------------- Avatar (foto ou iniciais) ----------------
  /** Conteúdo de um .avatar: a foto da pessoa, se tiver, ou as iniciais do nome. */
  function avatarConteudo(usuario) {
    if (usuario && usuario.foto) return `<img src="${esc(usuario.foto)}" alt="">`;
    return esc(U.iniciais(usuario ? usuario.nome : ''));
  }
  /** Atualiza todos os avatares da página (menu, barra do celular e perfil). */
  function atualizarAvatares(usuario) {
    U.qsa('.sidebar .avatar, .topbar .avatar, #avatar').forEach((a) => {
      a.innerHTML = avatarConteudo(usuario);
      a.classList.toggle('has-photo', !!usuario.foto);
    });
  }

  // ---------------- Layout das páginas internas ----------------
  /**
   * Monta o menu lateral (computador), a barra de cima e a de baixo (celular).
   * Cada perfil vê grupos diferentes:
   *  - usuário comum: RESERVAS
   *  - técnico: ATENDIMENTO + RESERVAS
   *  - gestor: GESTÃO + ATENDIMENTO + RESERVAS
   */
  function montarLayout(usuario) {
    const app = U.qs('.app');
    const ativo = app.dataset.menu;
    const gestor = usuario.perfil === 'gestor';
    const tecnico = usuario.perfil === 'tecnico';
    const equipe = gestor || tecnico;
    const itens = [
      ['inicio', 'Início', 'inicio.html', 'home'],
      ['recursos', 'Recursos', 'recursos.html', 'grid'],
      ['reservas', 'Minhas reservas', 'minhas-reservas.html', 'calendar'],
      ['historico', 'Histórico', 'historico.html', 'history'],
      ['perfil', 'Meu perfil', 'perfil.html', 'user']
    ];
    const itensEquipe = [
      ['agenda', 'Agenda do dia', 'tecnico-agenda.html', 'clock'],
      ['manutencao', 'Manutenção', 'tecnico-manutencao.html', 'wrench']
    ];
    const itensGestor = [
      ['painel', 'Painel do gestor', 'gestor-painel.html', 'dashboard'],
      ['aprovacoes', 'Aprovações', 'gestor-aprovacoes.html', 'check'],
      ['gerenciar', 'Gerenciar recursos', 'gestor-recursos.html', 'box'],
      ['todas', 'Todas as reservas', 'gestor-reservas.html', 'list'],
      ['usuarios', 'Usuários e acessos', 'gestor-usuarios.html', 'users']
    ];
    const link = ([id, rotulo, href, ic]) =>
      `<a class="nav-link" href="${href}"${id === ativo ? ' aria-current="page"' : ''}>${icone(ic)}<span>${rotulo}</span></a>`;
    const grupo = (titulo, lista) => `<div class="nav-group"><p class="nav-label">${titulo}</p>${lista.map(link).join('')}</div>`;
    const papel = PERFIS[usuario.perfil] || 'Usuário comum';

    const lateral = document.createElement('aside');
    lateral.className = 'sidebar';
    lateral.id = 'menu-lateral';
    lateral.setAttribute('aria-label', 'Menu');
    lateral.innerHTML = `
      <div class="sidebar-top">
        <a href="${HC.auth.paginaInicial(usuario)}" class="sidebar-logo" aria-label="Hora Certa — início" data-logo="escuro" data-tam="38"></a>
        <button type="button" class="icon-btn icon-btn-dark sidebar-fechar" data-fechar-menu aria-label="Fechar menu">${icone('x', 22, 2.4)}</button>
      </div>
      ${tecnico ? '' : `<a href="nova-reserva.html" class="btn btn-primary btn-block">${icone('plus', 18, 2.6)}Nova reserva</a>`}
      <nav class="nav" aria-label="Menu principal">
        ${gestor ? grupo('GESTÃO', itensGestor) : ''}
        ${equipe ? grupo('ATENDIMENTO', itensEquipe) : ''}
        ${tecnico ? grupo('CONTA', itens.filter(([id]) => id === 'perfil')) : grupo('RESERVAS', itens)}
      </nav>
      <div class="user-box">
        <a class="user-info" href="perfil.html">
          <span class="avatar${usuario.foto ? ' has-photo' : ''}" aria-hidden="true">${avatarConteudo(usuario)}</span>
          <span class="user-text"><strong>${esc(usuario.nome)}</strong><small>${papel} · ${esc(U.VINCULOS[usuario.vinculo] || '')}</small></span>
        </a>
        <button type="button" class="nav-link nav-button" data-sair>${icone('logout')}<span>Sair</span></button>
      </div>`;

    const topo = document.createElement('header');
    topo.className = 'topbar';
    topo.innerHTML = `<div class="topbar-start">
        <button type="button" class="icon-btn icon-btn-dark" data-abrir-menu aria-label="Abrir menu" aria-controls="menu-lateral" aria-expanded="false">${icone('menu', 24)}</button>
        <a href="${HC.auth.paginaInicial(usuario)}" aria-label="Hora Certa — início" data-logo="escuro" data-tam="30" data-sub="nao"></a>
      </div>
      <div class="topbar-actions">
        <a href="perfil.html" class="avatar${usuario.foto ? ' has-photo' : ''}" aria-label="Meu perfil">${avatarConteudo(usuario)}</a>
      </div>`;

    // Barra de baixo (celular): os atalhos mais usados de cada perfil. O resto fica no menu (☰).
    let inferior;
    if (gestor) {
      inferior = [['painel', 'Painel', 'gestor-painel.html', 'dashboard'], ['aprovacoes', 'Aprovações', 'gestor-aprovacoes.html', 'check'],
        ['agenda', 'Agenda', 'tecnico-agenda.html', 'clock'], ['reservas', 'Reservas', 'minhas-reservas.html', 'calendar'], ['perfil', 'Perfil', 'perfil.html', 'user']];
    } else if (tecnico) {
      inferior = [['agenda', 'Agenda', 'tecnico-agenda.html', 'clock'], ['manutencao', 'Manutenção', 'tecnico-manutencao.html', 'wrench'],
        ['perfil', 'Perfil', 'perfil.html', 'user']];
    } else {
      inferior = [['inicio', 'Início', 'inicio.html', 'home'], ['recursos', 'Recursos', 'recursos.html', 'grid'],
        ['reservas', 'Reservas', 'minhas-reservas.html', 'calendar'], ['perfil', 'Perfil', 'perfil.html', 'user']];
    }
    const atInf = ({ historico: 'reservas' })[ativo] || ativo;
    const baixo = document.createElement('nav');
    baixo.className = 'bottom-nav';
    baixo.setAttribute('aria-label', 'Atalhos (celular)');
    baixo.innerHTML = inferior.map(([id, rot, href, ic]) =>
      `<a href="${href}"${id === atInf ? ' aria-current="page"' : ''}>${icone(ic, 22)}<span>${rot}</span></a>`).join('');

    app.prepend(topo);
    app.prepend(lateral);
    app.appendChild(baixo);
    U.qsa('[data-sair]').forEach((b) => b.addEventListener('click', () => HC.auth.sair()));
    iniciarMenuCelular();
    iniciarPagina();
    if (equipe) atualizarContadores();
    HC.auth.sincronizar();
  }

  /** No celular, o botão ☰ abre o menu lateral por cima da tela. */
  function iniciarMenuCelular() {
    const botao = U.qs('[data-abrir-menu]');
    const lateral = U.qs('#menu-lateral');
    if (!botao || !lateral) return;
    let fundo = null;
    const fechar = () => {
      document.body.classList.remove('menu-aberto');
      botao.setAttribute('aria-expanded', 'false');
      if (fundo) { fundo.remove(); fundo = null; }
      document.removeEventListener('keydown', teclado);
      botao.focus();
    };
    const teclado = (e) => { if (e.key === 'Escape') fechar(); };
    botao.addEventListener('click', () => {
      document.body.classList.add('menu-aberto');
      botao.setAttribute('aria-expanded', 'true');
      fundo = document.createElement('div');
      fundo.className = 'menu-fundo';
      fundo.addEventListener('click', fechar);
      document.body.appendChild(fundo);
      document.addEventListener('keydown', teclado);
      lateral.querySelector('[data-fechar-menu]').focus();
    });
    lateral.querySelector('[data-fechar-menu]').addEventListener('click', fechar);
  }

  /** Números no menu: aprovações pendentes (gestor), devoluções atrasadas e chamados abertos (equipe). */
  function atualizarContadores() {
    const u = HC.auth.usuario();
    if (!u) return;
    const colocar = (href, n, alerta) => {
      U.qsa(`.sidebar .nav-link[href="${href}"] .nav-count, .bottom-nav a[href="${href}"] .nav-count`).forEach((c) => c.remove());
      if (!n) return;
      const a = U.qs(`.sidebar .nav-link[href="${href}"]`);
      if (a) a.insertAdjacentHTML('beforeend', `<span class="nav-count${alerta ? ' nav-count-alerta' : ''}">${n}</span>`);
      const b = U.qs(`.bottom-nav a[href="${href}"]`);
      if (b) b.insertAdjacentHTML('beforeend', `<span class="nav-count nav-count-dot${alerta ? ' nav-count-alerta' : ''}" aria-hidden="true">${n}</span>`);
    };
    HC.api.estatisticasEquipe().then((e) => {
      colocar('tecnico-agenda.html', e.atrasados, true);
      colocar('tecnico-manutencao.html', e.chamadosAbertos);
    }).catch(() => { /* o contador é só um extra */ });
    if (u.perfil === 'gestor') {
      HC.api.estatisticas().then((e) => {
        colocar('gestor-aprovacoes.html', e.pendentes);
        colocar('gestor-usuarios.html', e.solicitacoesAcesso);
      }).catch(() => { /* idem */ });
    }
  }

  function iniciarPagina() {
    renderizarLogos();
    iniciarMostrarSenha();
    mostrarFlash();
  }

  HC.ui = {
    icone, logoSimbolo, logoHTML, renderizarLogos, toast, flash, mostrarFlash, alerta,
    setErro, limparErro, limparErros, validarCampo, carregando, iniciarMostrarSenha, atualizarRegrasSenha, contador,
    abrirModal, confirmar, confirmarCancelamento, resumoReservaHTML, badgeSituacao, badgeStatus, tagCategoria,
    preencherHorarios, paginar, renderPaginacao, vazio, carregandoHTML, erroHTML, montarLayout, iniciarPagina,
    avatarConteudo, atualizarAvatares, pedirMotivoRecusa, atualizarContadores, atualizarContadorAprovacoes: atualizarContadores,
    badgeEtapa, badgeChamado, badgePrioridade, badgePerfil, PERFIS, quando, haQuanto
  };
})();
