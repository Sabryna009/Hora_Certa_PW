/* Página: Detalhe do recurso + agenda semanal */
(function () {
  'use strict';
  const { ui, auth, api, utils: U, config: cfg } = HC;
  const usuario = auth.exigirLogin();
  if (!usuario) return;
  ui.montarLayout(usuario);

  const gestor = usuario.perfil === 'gestor';
  const equipe = gestor || usuario.perfil === 'tecnico';
  const id = U.param('id');
  const el = U.qs('#detalhe');
  const abre = cfg.HORA_ABERTURA * 60, fecha = cfg.HORA_FECHAMENTO * 60, passo = cfg.PASSO_MIN;
  const SLOT = 22; // mesma altura de --slot no CSS
  const dias = cfg.DIAS_PERMITIDOS.slice().sort((a, b) => (a === 0 ? 7 : a) - (b === 0 ? 7 : b));
  const dataParam = U.param('data');
  let semana = U.segundaDaSemana(U.isISODate(dataParam) ? U.parseISO(dataParam) : new Date());
  let recurso = null;
  let ocupacao = [];

  if (!id) { naoEncontrado(); return; }
  iniciar();

  async function iniciar() {
    try {
      recurso = await api.obterRecurso(id);
    } catch (e) {
      if (HC.tratarErroApi(e)) return;
      naoEncontrado(e.message);
      return;
    }
    document.title = `${recurso.nome} · Hora Certa`;
    U.qs('#bc-nome').textContent = recurso.nome;
    renderEstrutura();
    carregarSemana();
  }

  function naoEncontrado(msg) {
    el.innerHTML = ui.vazio('Recurso não encontrado.', msg || 'Ele pode ter sido removido.', '<a class="btn btn-primary" href="recursos.html">Ver recursos</a>');
  }

  function renderEstrutura() {
    const r = recurso;
    const reservavel = r.status === 'disponivel';
    let aviso = '';
    if (r.status === 'manutencao') {
      aviso = `<div class="alert alert-warning" role="status">${ui.icone('alert', 22)}<div><strong>Em manutenção</strong><span>Este recurso não pode ser reservado no momento.</span></div></div>`;
    } else if (r.status === 'inativo') {
      aviso = `<div class="alert alert-info" role="status">${ui.icone('info', 22)}<div><strong>Recurso inativo</strong><span>Ele não aparece para os usuários e não aceita reservas.</span></div></div>`;
    }
    el.innerHTML = `
      <header class="page-header">
        <div class="stack tight">
          <div class="badges">${ui.tagCategoria(r.categoria)}${ui.badgeStatus(r.status)}</div>
          <h1 class="page-title">${U.esc(r.nome)}</h1>
        </div>
        <div class="badges">
          ${gestor ? `<a class="btn btn-secondary" href="gestor-recurso-form.html?id=${encodeURIComponent(r.id)}">Editar recurso</a>` : ''}
          ${gestor || usuario.perfil === 'tecnico' ? `<a class="btn btn-secondary" href="tecnico-manutencao.html?recurso=${encodeURIComponent(r.id)}">Abrir chamado</a>` : ''}
          ${reservavel ? `<a class="btn btn-primary" href="nova-reserva.html?recurso=${encodeURIComponent(r.id)}">Reservar este recurso</a>`
            : '<button type="button" class="btn" disabled>Reserva indisponível</button>'}
        </div>
      </header>
      ${aviso}
      <div class="split">
        <section class="card card-pad col-side stack" aria-labelledby="t-info">
          <div class="info-tile" aria-hidden="true">${ui.icone(r.categoria === 'sala' ? 'grid' : 'box', 64, 1.5)}</div>
          <h2 id="t-info" class="section-title">Informações</h2>
          <dl class="summary">
            <div><dt>Patrimônio / identificação</dt><dd class="mono">${U.esc(r.patrimonio)}</dd></div>
            <div><dt>${r.categoria === 'sala' ? 'Localização' : 'Onde retirar'}</dt><dd>${U.esc(r.local)}</dd></div>
            ${r.categoria === 'sala' ? `<div><dt>Capacidade</dt><dd>${r.capacidade} pessoas</dd></div>` : ''}
            ${r.descricao ? `<div><dt>Descrição</dt><dd class="normal">${U.esc(r.descricao)}</dd></div>` : ''}
          </dl>
        </section>
        <section class="card card-pad col-main stack" aria-labelledby="t-agenda">
          <div class="card-head">
            <h2 id="t-agenda" class="section-title">Agenda da semana</h2>
            <div class="badges">
              <button type="button" class="btn btn-secondary" id="sem-ant" aria-label="Semana anterior">${ui.icone('left', 18)}</button>
              <span class="strong" id="sem-label" aria-live="polite"></span>
              <button type="button" class="btn btn-secondary" id="sem-prox" aria-label="Próxima semana">${ui.icone('right', 18)}</button>
              <button type="button" class="btn btn-secondary" id="sem-hoje">Hoje</button>
            </div>
          </div>
          <ul class="legend" aria-label="Legenda">
            <li><i class="lg-free"></i>Livre</li>
            <li><i class="lg-busy"></i>${equipe ? 'Reservado (com o nome de quem reservou)' : 'Reservado por outra pessoa'}</li>
            <li><i class="lg-pend"></i>Aguardando aprovação</li>
            <li><i class="lg-mine"></i>Sua reserva</li>
          </ul>
          <div class="agenda-scroll"><div class="agenda" id="agenda">${ui.carregandoHTML()}</div></div>
          <p class="hint">${reservavel ? 'Clique em um espaço livre da agenda (ou no nome do dia) para reservar. ' : ''}${equipe ? 'Como parte da equipe, você vê o nome de quem reservou.' : 'Por privacidade, reservas de outras pessoas aparecem só como “Reservado”.'}</p>
        </section>
      </div>`;
    U.qs('#sem-ant').addEventListener('click', () => { semana = U.addDays(semana, -7); carregarSemana(); });
    U.qs('#sem-prox').addEventListener('click', () => { semana = U.addDays(semana, 7); carregarSemana(); });
    U.qs('#sem-hoje').addEventListener('click', () => { semana = U.segundaDaSemana(new Date()); carregarSemana(); });
  }

  async function carregarSemana() {
    const datas = dias.map((d) => U.toISO(U.addDays(semana, d === 0 ? 6 : d - 1)));
    const de = datas[0], ate = datas[datas.length - 1];
    U.qs('#sem-label').textContent = `${U.dataCurta(de).slice(0, 5)} – ${U.dataCurta(ate)}`;
    const ag = U.qs('#agenda');
    try {
      ocupacao = await api.ocupacao(recurso.id, de, ate);
    } catch (e) {
      if (HC.tratarErroApi(e)) return;
      ag.innerHTML = ui.erroHTML(e);
      return;
    }
    renderAgenda(ag, datas);
  }

  function renderAgenda(ag, datas) {
    const hoje = U.hojeISO(), agora = U.agoraMin();
    const reservavel = recurso.status === 'disponivel';
    ag.style.setProperty('--dias', datas.length);
    ag.style.setProperty('--slots', (fecha - abre) / passo);

    let cab = '<span></span>';
    datas.forEach((d) => {
      const rotulo = `${U.diaSemanaCurto(d).toUpperCase()} ${U.parseISO(d).getDate()}${d === hoje ? ' · HOJE' : ''}`;
      const pode = reservavel && d >= hoje && U.diffDias(hoje, d) <= cfg.ANTECEDENCIA_MAX_DIAS;
      const cls = d === hoje ? ' class="is-today"' : '';
      cab += pode
        ? `<a href="nova-reserva.html?recurso=${encodeURIComponent(recurso.id)}&data=${d}"${cls} aria-label="Reservar em ${U.esc(U.dataLonga(d))}">${rotulo}</a>`
        : `<span${cls}>${rotulo}</span>`;
    });

    let corpo = '';
    for (let h = abre; h < fecha; h += 60) {
      corpo += `<span class="agenda-hour" style="grid-row:${(h - abre) / passo + 1} / span ${60 / passo}">${U.hhmm(h)}</span>`;
    }
    datas.forEach((d, i) => {
      const bloqueado = !reservavel || d < hoje || U.diffDias(hoje, d) > cfg.ANTECEDENCIA_MAX_DIAS;
      let blocos = '';
      if (d === hoje) {
        const corte = Math.min(Math.max(agora - abre, 0), fecha - abre);
        if (corte > 0) blocos += `<div class="agenda-past" style="height:${(corte / passo) * SLOT}px"></div>`;
      }
      ocupacao.filter((o) => o.data === d).forEach((o) => {
        const a = U.min(o.inicio), b = U.min(o.fim);
        const txt = o.minha ? (o.pendente ? 'Seu pedido (aguardando)' : 'Sua reserva') : (o.solicitante || (o.pendente ? 'Pedido pendente' : 'Reservado'));
        const curto = b - a <= 60; // bloco baixo: mostra só o horário em uma linha
        blocos += `<div class="blk${o.minha ? ' mine' : ''}${o.pendente ? ' pend' : ''}${curto ? ' blk-curto' : ''}" style="top:${((a - abre) / passo) * SLOT + 2}px;height:${((b - a) / passo) * SLOT - 4}px" title="${U.esc(txt)} · ${o.inicio}–${o.fim}">` +
          (curto ? `${o.inicio}–${o.fim}` : `${U.esc(txt)}<br>${o.inicio}–${o.fim}`) + '</div>';
      });
      corpo += `<div class="agenda-day${bloqueado ? ' is-locked' : ''}" style="grid-column:${i + 2};grid-row:1 / -1" data-data="${d}">${blocos}</div>`;
    });

    ag.innerHTML = `<div class="agenda-head">${cab}</div><div class="agenda-body" role="img" aria-label="${U.esc(resumoAcessivel(datas))}">${corpo}</div>`;
    U.qs('.agenda-body', ag).addEventListener('click', clicarAgenda);
  }

  function resumoAcessivel(datas) {
    const partes = datas.map((d) => {
      const doDia = ocupacao.filter((o) => o.data === d);
      return `${U.diaSemanaCurto(d)} ${U.dataCurta(d).slice(0, 5)}: ${doDia.length ? doDia.map((o) => `${o.inicio} às ${o.fim}${o.minha ? ' (sua)' : ''}`).join(', ') : 'livre'}`;
    });
    return `Ocupação da semana. ${partes.join('. ')}.`;
  }

  function clicarAgenda(e) {
    if (e.target.closest('.blk')) return;
    const col = e.target.closest('.agenda-day');
    if (!col) return;
    if (col.classList.contains('is-locked')) {
      if (recurso.status !== 'disponivel') ui.toast('Este recurso não aceita reservas agora.', 'aviso');
      return;
    }
    const d = col.dataset.data;
    const ret = col.getBoundingClientRect();
    const inicio = abre + Math.floor((e.clientY - ret.top) / SLOT) * passo;
    if (d === U.hojeISO() && inicio <= U.agoraMin()) { ui.toast('Esse horário já passou. Escolha um horário mais tarde.', 'aviso'); return; }
    const proximos = ocupacao.filter((o) => o.data === d && U.min(o.inicio) > inicio).map((o) => U.min(o.inicio));
    let fim = Math.min(fecha, inicio + 60, ...proximos);
    if (fim <= inicio) fim = inicio + passo;
    location.href = `nova-reserva.html?${new URLSearchParams({ recurso: recurso.id, data: d, inicio: U.hhmm(inicio), fim: U.hhmm(fim) })}`;
  }
})();
