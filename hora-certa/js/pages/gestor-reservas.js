/* Página: Todas as reservas (gestor) */
(function () {
  'use strict';
  const { ui, auth, api, utils: U } = HC;
  const usuario = auth.exigirLogin({ perfil: 'gestor' });
  if (!usuario) return;
  ui.montarLayout(usuario);

  const POR_PAGINA = 10;
  const f = { busca: U.qs('#busca'), data: U.qs('#data'), categoria: U.qs('#categoria'), situacao: U.qs('#situacao') };
  const lista = U.qs('#lista');
  const p = new URLSearchParams(location.search);
  f.busca.value = p.get('busca') || '';
  f.data.value = p.has('data') ? (U.isISODate(p.get('data')) ? p.get('data') : '') : U.hojeISO();
  if (['sala', 'equipamento'].includes(p.get('categoria'))) f.categoria.value = p.get('categoria');
  if (['ativas', 'pendente', 'aprovadas', 'concluida', 'recusada', 'cancelada', 'expirada', 'todas'].includes(p.get('situacao'))) f.situacao.value = p.get('situacao');
  let itens = [];
  let pagina = 1;

  U.qs('#filtros').addEventListener('submit', (e) => { e.preventDefault(); pagina = 1; carregar(); });
  f.busca.addEventListener('input', U.debounce(() => { pagina = 1; carregar(); }, 300));
  [f.data, f.categoria, f.situacao].forEach((s) => s.addEventListener('change', () => { pagina = 1; carregar(); }));
  U.qs('#limpar').addEventListener('click', () => {
    f.busca.value = ''; f.data.value = ''; f.categoria.value = ''; f.situacao.value = 'ativas';
    pagina = 1;
    carregar();
  });
  lista.addEventListener('click', async (e) => {
    const ap = e.target.closest('[data-aprovar]');
    const rc = e.target.closest('[data-recusar]');
    if (ap || rc) {
      const r = itens.find((x) => String(x.id) === (ap || rc).dataset[ap ? 'aprovar' : 'recusar']);
      if (!r) return;
      try {
        if (ap) { ui.carregando(ap, true); await api.aprovarReserva(r.id); ui.toast(`Reserva ${r.codigo} aprovada.`); }
        else {
          const motivo = await ui.pedirMotivoRecusa(r);
          if (!motivo) return;
          await api.recusarReserva(r.id, motivo);
          ui.toast(`Reserva ${r.codigo} recusada.`);
        }
      } catch (err) { ui.toast(err.message, 'erro'); }
      carregar();
      ui.atualizarContadores();
      return;
    }
    const b = e.target.closest('[data-cancelar]');
    if (!b) return;
    const r = itens.find((x) => String(x.id) === b.dataset.cancelar);
    if (!r || !(await ui.confirmarCancelamento(r, { comoGestor: true }))) return;
    ui.carregando(b, true);
    try { await api.cancelarReserva(r.id); ui.toast(`Reserva ${r.codigo} cancelada.`); carregar(); }
    catch (err) { ui.carregando(b, false); ui.toast(err.message, 'erro'); }
  });

  carregar();

  async function carregar() {
    U.setParams({ busca: f.busca.value.trim(), data: f.data.value || 'todas', categoria: f.categoria.value, situacao: f.situacao.value });
    try {
      itens = await api.todasReservas({ busca: f.busca.value.trim(), data: f.data.value, categoria: f.categoria.value, situacao: f.situacao.value });
      render();
    } catch (e) {
      if (HC.tratarErroApi(e)) return;
      lista.innerHTML = ui.erroHTML(e);
    }
  }

  function render() {
    const pg = ui.paginar(itens, pagina, POR_PAGINA);
    pagina = pg.pagina;
    U.qs('#contagem').innerHTML = `<strong>${itens.length} ${itens.length === 1 ? 'reserva' : 'reservas'}</strong>${f.data.value ? ` em ${U.dataCurta(f.data.value)}` : ' em todas as datas'}`;
    U.qs('#faixa').textContent = itens.length ? `Mostrando ${pg.de}–${pg.ate} de ${pg.total}` : '';
    if (!itens.length) {
      lista.innerHTML = `<div class="card">${ui.vazio('Nenhuma reserva encontrada.', 'Tente outra data ou limpe os filtros.')}</div>`;
    } else {
      lista.innerHTML = `<div class="table-wrap"><table>
        <caption class="sr-only">Reservas</caption>
        <thead><tr><th scope="col">Código</th><th scope="col">Recurso</th><th scope="col">Solicitante</th><th scope="col">Data e horário</th><th scope="col">Finalidade</th><th scope="col">Situação</th><th scope="col"><span class="sr-only">Ações</span></th></tr></thead>
        <tbody>${pg.itens.map((r) => `<tr>
          <td class="mono nowrap">${U.esc(r.codigo)}</td>
          <td><div class="cell-title"><strong>${U.esc(r.recurso.nome)}</strong>${ui.tagCategoria(r.recurso.categoria)}</div></td>
          <td>${r.solicitante ? `${U.esc(r.solicitante.nome)}<br><span class="small muted">${U.esc(U.VINCULOS[r.solicitante.vinculo] || '')}</span>` : '—'}</td>
          <td class="nowrap">${U.dataCurta(r.data)}<br><span class="small muted">${r.inicio} – ${r.fim}</span></td>
          <td>${U.esc(r.finalidade)}</td>
          <td>${ui.badgeSituacao(r, 'gestor')}${r.motivoRecusa ? `<div class="motivo">${U.esc(r.motivoRecusa)}</div>` : ''}</td>
          <td class="td-actions">${r.podeDecidir
            ? `<button type="button" class="btn btn-danger-outline btn-sm" data-recusar="${r.id}" aria-label="Recusar reserva ${U.esc(r.codigo)}">Recusar</button><button type="button" class="btn btn-primary btn-sm" data-aprovar="${r.id}" aria-label="Aprovar reserva ${U.esc(r.codigo)}">Aprovar</button>`
            : r.podeCancelar ? `<button type="button" class="btn btn-danger-outline btn-sm" data-cancelar="${r.id}" aria-label="Cancelar reserva ${U.esc(r.codigo)}">Cancelar</button>` : ''}</td>
        </tr>`).join('')}</tbody></table></div>`;
    }
    ui.renderPaginacao(U.qs('#paginacao'), pg, (n) => { pagina = n; render(); });
  }
})();
