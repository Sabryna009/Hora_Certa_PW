/* Página: Início (painel do usuário) */
(function () {
  'use strict';
  const { ui, auth, api, utils: U } = HC;
  const usuario = auth.exigirLogin();
  if (!usuario) return;
  ui.montarLayout(usuario);

  const hora = new Date().getHours();
  const saudacao = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
  U.qs('#saudacao').textContent = `${saudacao}, ${U.primeiroNome(usuario.nome)}`;
  U.qs('#hoje').textContent = U.hojeExtenso();

  const campoData = U.qs('#data');
  campoData.value = U.proximoSlot().data;
  campoData.min = U.hojeISO();

  carregar();

  async function carregar() {
    try {
      const [ativas, concluidas] = await Promise.all([
        api.minhasReservas({ tipo: 'ativas' }),
        api.minhasReservas({ tipo: 'historico', situacao: 'concluida' })
      ]);
      renderKpis(ativas, concluidas);
      renderProximas(ativas);
    } catch (e) {
      if (HC.tratarErroApi(e)) return;
      U.qs('#kpis').innerHTML = '';
      U.qs('#proximas').innerHTML = ui.erroHTML(e);
    }
    carregarLivres();
    carregarAvisos();
  }

  // Avisos: reservas que o gestor aprovou ou recusou desde a última visita
  async function carregarAvisos() {
    const el = U.qs('#avisos');
    let avisos = [];
    try { avisos = await api.avisos(); } catch (e) { return; }
    if (!avisos.length) { el.innerHTML = ''; return; }
    el.innerHTML = avisos.map((r) => {
      const quando = `${U.diaRelativo(r.data)}, ${U.dataCurta(r.data)} · ${r.inicio} – ${r.fim}`;
      return r.situacao === 'recusada'
        ? `<div class="alert alert-error" role="status">${ui.icone('x', 22, 2.4)}<div><strong>Reserva recusada: ${U.esc(r.recurso.nome)}</strong><span>${U.esc(quando)}. Motivo: ${U.esc(r.motivoRecusa || '—')}</span></div></div>`
        : `<div class="alert alert-success" role="status">${ui.icone('check', 22, 2.4)}<div><strong>Reserva aprovada: ${U.esc(r.recurso.nome)}</strong><span>${U.esc(quando)}. Está confirmada para você.</span></div></div>`;
    }).join('') + '<div class="aviso-acoes"><button type="button" class="btn btn-secondary btn-sm" id="avisos-ok">Entendi, esconder avisos</button></div>';
    U.qs('#avisos-ok').addEventListener('click', async () => {
      try { await api.marcarAvisosVistos(avisos.map((a) => a.id)); } catch (e) { /* tenta de novo na próxima visita */ }
      el.innerHTML = '';
    });
  }

  function renderKpis(ativas, concluidas) {
    const prox = ativas[0];
    const proxTexto = prox ? `${U.diaRelativo(prox.data)}, ${prox.inicio}` : 'Nenhuma';
    const proxSub = prox ? prox.recurso.nome : 'Que tal reservar algo?';
    U.qs('#kpis').innerHTML = `
      <a class="card kpi" href="minhas-reservas.html"><span class="kpi-label">Reservas ativas</span><span class="kpi-value">${ativas.length}</span><span class="kpi-link">${ativas.filter((r) => r.situacao === 'pendente').length ? `${ativas.filter((r) => r.situacao === 'pendente').length} aguardando aprovação →` : 'Ver minhas reservas →'}</span></a>
      <div class="card kpi"><span class="kpi-label">Próxima reserva</span><span class="kpi-value md">${U.esc(proxTexto)}</span><span class="kpi-foot">${U.esc(proxSub)}</span></div>
      <a class="card kpi" href="historico.html"><span class="kpi-label">Reservas concluídas</span><span class="kpi-value">${concluidas.length}</span><span class="kpi-link">Ver histórico →</span></a>`;
  }

  function itemReserva(r) {
    const dm = U.diaMes(r.data);
    return `<li class="res-item">
      <div class="date-chip" aria-hidden="true"><b>${dm.dia}</b><span>${dm.mes}</span></div>
      <div class="res-item-body">
        <div class="res-item-title"><strong>${U.esc(r.recurso.nome)}</strong>${ui.tagCategoria(r.recurso.categoria)}</div>
        <span class="muted small">${U.esc(U.diaRelativo(r.data))}, ${U.dataCurta(r.data)} · ${r.inicio} – ${r.fim} · ${U.esc(r.finalidade)}</span>
      </div>
      ${ui.badgeSituacao(r)}
      ${r.podeCancelar ? `<button type="button" class="btn btn-ghost" data-cancelar="${r.id}" aria-label="Cancelar reserva de ${U.esc(r.recurso.nome)}">Cancelar</button>` : ''}
    </li>`;
  }

  function renderProximas(ativas) {
    const el = U.qs('#proximas');
    if (!ativas.length) {
      el.innerHTML = ui.vazio('Você não tem reservas ativas.', 'Encontre um recurso livre e faça sua primeira reserva.',
        '<a class="btn btn-primary" href="recursos.html">Ver recursos</a>');
      return;
    }
    el.innerHTML = `<ul class="list-plain stack">${ativas.slice(0, 4).map(itemReserva).join('')}</ul>`;
    el.onclick = async (e) => {
      const b = e.target.closest('[data-cancelar]');
      if (!b) return;
      const r = ativas.find((x) => String(x.id) === b.dataset.cancelar);
      if (!r || !(await ui.confirmarCancelamento(r))) return;
      try {
        await api.cancelarReserva(r.id);
        ui.toast('Reserva cancelada. O horário foi liberado.');
        carregar();
      } catch (err) { ui.toast(err.message, 'erro'); }
    };
  }

  async function carregarLivres() {
    const el = U.qs('#livres');
    const slot = U.proximoSlot(120);
    U.qs('#livres-sub').textContent = slot.data === U.hojeISO()
      ? `Disponíveis hoje das ${slot.inicio} às ${slot.fim}`
      : `Disponíveis em ${U.dataCurta(slot.data)}, das ${slot.inicio} às ${slot.fim}`;
    try {
      const [recursos, disp] = await Promise.all([api.listarRecursos({ status: 'disponivel' }), api.disponibilidade(slot)]);
      const livres = recursos.filter((r) => disp[r.id] && disp[r.id].livre).slice(0, 5);
      if (!livres.length) { el.innerHTML = ui.vazio('Nada livre nesse horário.'); return; }
      el.innerHTML = `<ul class="list-plain">${livres.map((r) => {
        const q = new URLSearchParams({ recurso: r.id, data: slot.data, inicio: slot.inicio, fim: slot.fim });
        const meta = r.categoria === 'sala' ? `Sala · ${r.local} · ${r.capacidade} lugares` : `Equipamento · ${r.patrimonio}`;
        return `<li class="list-row"><div class="list-row-body"><strong>${U.esc(r.nome)}</strong><span class="small muted">${U.esc(meta)}</span></div>
          <a class="btn btn-secondary btn-sm" href="nova-reserva.html?${q}" aria-label="Reservar ${U.esc(r.nome)}">Reservar</a></li>`;
      }).join('')}</ul>`;
    } catch (e) {
      el.innerHTML = ui.erroHTML(e);
    }
  }
})();
