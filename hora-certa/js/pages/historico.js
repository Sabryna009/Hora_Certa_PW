/* Página: Histórico de reservas (concluídas e canceladas) */
(function () {
  'use strict';
  const { ui, auth, api, utils: U } = HC;
  const usuario = auth.exigirLogin();
  if (!usuario) return;
  ui.montarLayout(usuario);

  const POR_PAGINA = 10;
  const form = U.qs('#filtros');
  const f = { de: U.qs('#de'), ate: U.qs('#ate'), categoria: U.qs('#categoria'), situacao: U.qs('#situacao') };
  const lista = U.qs('#lista');
  let itens = [];
  let pagina = 1;

  function padrao() {
    f.de.value = U.toISO(U.addDays(new Date(), -180));
    f.ate.value = U.hojeISO();
    f.categoria.value = '';
    f.situacao.value = '';
  }
  padrao();
  f.ate.max = U.hojeISO();

  form.addEventListener('submit', (e) => { e.preventDefault(); pagina = 1; carregar(); });
  U.qs('#limpar').addEventListener('click', () => { padrao(); ui.limparErros(form); pagina = 1; carregar(); });
  [f.categoria, f.situacao].forEach((s) => s.addEventListener('change', () => { pagina = 1; carregar(); }));

  carregar();

  async function carregar() {
    ui.limparErros(form);
    if (f.de.value && f.ate.value && f.de.value > f.ate.value) {
      ui.setErro(f.ate, 'A data final precisa ser depois da inicial.');
      f.ate.focus();
      return;
    }
    try {
      itens = await api.minhasReservas({ tipo: 'historico', de: f.de.value, ate: f.ate.value, categoria: f.categoria.value, situacao: f.situacao.value });
      render();
    } catch (e) {
      if (HC.tratarErroApi(e)) return;
      lista.innerHTML = ui.erroHTML(e);
    }
  }

  function render() {
    const pg = ui.paginar(itens, pagina, POR_PAGINA);
    pagina = pg.pagina;
    U.qs('#contagem').innerHTML = `<strong>${itens.length} ${itens.length === 1 ? 'reserva' : 'reservas'}</strong>` +
      (f.de.value && f.ate.value ? ` entre ${U.dataCurta(f.de.value)} e ${U.dataCurta(f.ate.value)}` : '');
    U.qs('#faixa').textContent = itens.length ? `Mostrando ${pg.de}–${pg.ate} de ${pg.total}` : '';
    if (!itens.length) {
      lista.innerHTML = `<div class="card">${ui.vazio('Nenhuma reserva no período.', 'Mude as datas ou os filtros para ver mais resultados.')}</div>`;
    } else {
      lista.innerHTML = `<div class="table-wrap"><table>
        <caption class="sr-only">Histórico de reservas</caption>
        <thead><tr><th scope="col">Recurso</th><th scope="col">Data</th><th scope="col">Horário</th><th scope="col">Finalidade</th><th scope="col">Situação</th><th scope="col"><span class="sr-only">Ações</span></th></tr></thead>
        <tbody>${pg.itens.map((r) => `<tr>
          <td><div class="cell-title"><strong>${U.esc(r.recurso.nome)}</strong>${ui.tagCategoria(r.recurso.categoria)}</div></td>
          <td class="nowrap">${U.diaSemanaCurto(r.data)}, ${U.dataCurta(r.data)}</td>
          <td class="nowrap">${r.inicio} – ${r.fim}</td>
          <td>${U.esc(r.finalidade)}</td>
          <td>${ui.badgeSituacao(r)}${r.motivoRecusa ? `<div class="motivo">Motivo: ${U.esc(r.motivoRecusa)}</div>` : ''}</td>
          <td class="td-actions">${r.recurso.status === 'disponivel'
            ? `<a class="btn btn-ghost btn-sm" href="nova-reserva.html?recurso=${encodeURIComponent(r.recurso.id)}" aria-label="Reservar ${U.esc(r.recurso.nome)} de novo">Reservar de novo</a>` : ''}</td>
        </tr>`).join('')}</tbody></table></div>`;
    }
    ui.renderPaginacao(U.qs('#paginacao'), pg, (n) => { pagina = n; render(); lista.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  }
})();
