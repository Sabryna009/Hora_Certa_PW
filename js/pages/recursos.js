/* Página: Recursos (busca com filtros e disponibilidade no horário) */
(function () {
  'use strict';
  const { ui, auth, api, utils: U, config: cfg } = HC;
  const usuario = auth.exigirLogin();
  if (!usuario) return;
  ui.montarLayout(usuario);

  const abre = cfg.HORA_ABERTURA * 60, fecha = cfg.HORA_FECHAMENTO * 60;
  const f = {
    busca: U.qs('#busca'), data: U.qs('#data'), inicio: U.qs('#inicio'), fim: U.qs('#fim'),
    livres: U.qs('#so-livres'), ordem: U.qs('#ordem')
  };
  const seg = U.qs('#seg-cat');
  const lista = U.qs('#lista');

  // ---- Valores iniciais (vêm da URL ou do próximo horário livre) ----
  const p = new URLSearchParams(location.search);
  const slot = U.proximoSlot(120);
  const estado = {
    categoria: ['sala', 'equipamento'].includes(p.get('categoria')) ? p.get('categoria') : '',
    pagina: Number(p.get('pagina')) || 1
  };
  f.busca.value = p.get('busca') || '';
  f.data.min = U.hojeISO();
  f.data.max = U.toISO(U.addDays(new Date(), cfg.ANTECEDENCIA_MAX_DIAS));
  f.data.value = U.isISODate(p.get('data')) && p.get('data') >= U.hojeISO() ? p.get('data') : slot.data;
  ui.preencherHorarios(f.inicio, abre, fecha - cfg.PASSO_MIN, U.isHora(p.get('inicio')) ? p.get('inicio') : slot.inicio);
  ui.preencherHorarios(f.fim, abre + cfg.PASSO_MIN, fecha, U.isHora(p.get('fim')) ? p.get('fim') : slot.fim);
  f.livres.checked = p.get('livres') === '1';
  if (p.get('ordem') === 'nome') f.ordem.value = 'nome';

  let recursos = [];
  let disp = {};
  let filtrosValidos = true;

  // ---- Eventos ----
  const marcarSeg = () => U.qsa('button', seg).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cat === estado.categoria)));
  marcarSeg();
  seg.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    estado.categoria = b.dataset.cat;
    estado.pagina = 1;
    marcarSeg();
    buscar();
  });
  f.busca.addEventListener('input', U.debounce(() => { estado.pagina = 1; buscar(); }, 300));
  [f.data, f.inicio, f.fim, f.livres, f.ordem].forEach((el) => el.addEventListener('change', () => {
    if (el === f.inicio && U.min(f.fim.value) <= U.min(f.inicio.value)) f.fim.value = U.hhmm(Math.min(U.min(f.inicio.value) + 60, fecha));
    estado.pagina = 1;
    buscar();
  }));
  U.qs('#filtros').addEventListener('submit', (e) => { e.preventDefault(); buscar(); });

  buscar();

  function validarFiltros() {
    [f.data, f.inicio, f.fim].forEach(ui.limparErro);
    if (!U.isISODate(f.data.value)) { ui.setErro(f.data, 'Escolha uma data.'); return false; }
    if (f.data.value < U.hojeISO()) { ui.setErro(f.data, 'A data não pode estar no passado.'); return false; }
    if (U.min(f.fim.value) <= U.min(f.inicio.value)) { ui.setErro(f.fim, 'Precisa ser depois do horário inicial.'); return false; }
    return true;
  }

  async function buscar() {
    U.setParams({
      busca: f.busca.value.trim(), categoria: estado.categoria, data: f.data.value, inicio: f.inicio.value, fim: f.fim.value,
      livres: f.livres.checked ? '1' : '', ordem: f.ordem.value === 'nome' ? 'nome' : '', pagina: estado.pagina > 1 ? estado.pagina : ''
    });
    filtrosValidos = validarFiltros();
    lista.setAttribute('aria-busy', 'true');
    try {
      [recursos, disp] = await Promise.all([
        api.listarRecursos({ busca: f.busca.value.trim(), categoria: estado.categoria }),
        filtrosValidos ? api.disponibilidade({ data: f.data.value, inicio: f.inicio.value, fim: f.fim.value }) : Promise.resolve({})
      ]);
      render();
    } catch (e) {
      if (HC.tratarErroApi(e)) return;
      lista.innerHTML = ui.erroHTML(e);
    } finally {
      lista.removeAttribute('aria-busy');
    }
  }

  function situacaoDe(r) {
    if (r.status === 'manutencao') return 'manut';
    const d = disp[r.id];
    if (!d) return 'semhorario';
    return d.livre ? 'livre' : 'ocupado';
  }

  function render() {
    let itens = recursos.map((r) => ({ ...r, est: situacaoDe(r) }));
    if (f.livres.checked) itens = itens.filter((r) => r.est === 'livre');
    const peso = { livre: 0, semhorario: 1, ocupado: 2, manut: 3 };
    if (f.ordem.value === 'disponiveis') {
      itens.sort((a, b) => peso[a.est] - peso[b.est] || a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true }));
    }
    const pg = ui.paginar(itens, estado.pagina);
    estado.pagina = pg.pagina;
    const faixa = filtrosValidos ? ` · ${U.dataCurta(f.data.value)}, ${f.inicio.value} – ${f.fim.value}` : '';
    U.qs('#contagem').innerHTML = `<strong>${itens.length} ${itens.length === 1 ? 'recurso' : 'recursos'}</strong>${U.esc(faixa)}`;

    if (!itens.length) {
      lista.innerHTML = ui.vazio('Nenhum recurso encontrado.', 'Tente outra busca, outra categoria ou outro horário.');
    } else {
      lista.innerHTML = `<div class="grid-cards">${pg.itens.map(cartao).join('')}</div>`;
    }
    ui.renderPaginacao(U.qs('#paginacao'), pg, (n) => {
      estado.pagina = n;
      buscar();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  function cartao(r) {
    const meta = r.categoria === 'sala' ? `${r.local} · ${r.capacidade} lugares` : `${r.patrimonio} · ${r.local}`;
    const id = encodeURIComponent(r.id);
    const agenda = `recurso.html?id=${id}&data=${f.data.value}`;
    const reservar = `nova-reserva.html?${new URLSearchParams({ recurso: r.id, data: f.data.value, inicio: f.inicio.value, fim: f.fim.value })}`;
    const nome = U.esc(r.nome);
    let faixa = '';
    let acoes = '';
    if (r.est === 'livre') {
      faixa = `<div class="avail avail-free">${ui.icone('check', 18, 2.6)}Livre das ${f.inicio.value} às ${f.fim.value}</div>`;
      acoes = `<a class="btn btn-secondary" href="${agenda}">Ver agenda</a><a class="btn btn-primary" href="${reservar}" aria-label="Reservar ${nome}">Reservar</a>`;
    } else if (r.est === 'ocupado') {
      const d = disp[r.id];
      faixa = `<div class="avail avail-busy">${ui.icone('clock', 18, 2.4)}Ocupado nesse horário · ${d.proximoLivre ? `livre a partir das ${d.proximoLivre}` : 'sem horário livre depois'}</div>`;
      acoes = `<a class="btn btn-secondary" href="${agenda}">Ver agenda</a><a class="btn btn-secondary" href="nova-reserva.html?recurso=${id}&data=${f.data.value}">Outro horário</a>`;
    } else if (r.est === 'manut') {
      faixa = `<div class="avail avail-maint">${ui.icone('alert', 18, 2.4)}Em manutenção · não pode ser reservado</div>`;
      acoes = `<a class="btn btn-secondary" href="${agenda}">Ver detalhes</a><button type="button" class="btn" disabled>Indisponível</button>`;
    } else {
      acoes = `<a class="btn btn-secondary" href="${agenda}">Ver agenda</a><a class="btn btn-primary" href="nova-reserva.html?recurso=${id}" aria-label="Reservar ${nome}">Reservar</a>`;
    }
    return `<article class="card res-card">
      <div class="res-card-head"><div><h2>${nome}</h2><span class="meta">${U.esc(meta)}</span></div>${ui.tagCategoria(r.categoria)}</div>
      ${faixa}
      <div class="card-actions">${acoes}</div>
    </article>`;
  }
})();
