/* Página: Minhas reservas (ativas) */
(function () {
  'use strict';
  const { ui, auth, api, utils: U } = HC;
  const usuario = auth.exigirLogin();
  if (!usuario) return;
  ui.montarLayout(usuario);

  const lista = U.qs('#lista');
  const categoria = U.qs('#categoria');
  const nova = U.param('nova');
  let reservas = [];

  categoria.addEventListener('change', render);
  lista.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-cancelar]');
    if (!b) return;
    const r = reservas.find((x) => String(x.id) === b.dataset.cancelar);
    if (!r || !(await ui.confirmarCancelamento(r))) return;
    ui.carregando(b, true);
    try {
      await api.cancelarReserva(r.id);
      ui.toast('Reserva cancelada. O horário foi liberado.');
      carregar();
    } catch (err) {
      ui.carregando(b, false);
      ui.toast(err.message, 'erro');
    }
  });

  carregar();

  async function carregar() {
    try {
      reservas = await api.minhasReservas({ tipo: 'ativas' });
      render();
    } catch (e) {
      if (HC.tratarErroApi(e)) return;
      lista.innerHTML = ui.erroHTML(e);
    }
  }

  function render() {
    U.qs('#qtd').textContent = reservas.length;
    const itens = reservas.filter((r) => !categoria.value || r.recurso.categoria === categoria.value);
    if (!itens.length) {
      lista.innerHTML = `<div class="card">${ui.vazio(categoria.value ? 'Nenhuma reserva ativa nesta categoria.' : 'Você não tem reservas ativas.', '',
        '<a class="btn btn-primary" href="recursos.html">Encontrar um recurso</a>')}</div>`;
      return;
    }
    lista.innerHTML = `<div class="table-wrap"><table>
      <caption class="sr-only">Reservas ativas</caption>
      <thead><tr><th scope="col">Recurso</th><th scope="col">Data</th><th scope="col">Horário</th><th scope="col">Finalidade</th><th scope="col">Situação</th><th scope="col"><span class="sr-only">Ações</span></th></tr></thead>
      <tbody>${itens.map(linha).join('')}</tbody></table></div>`;
  }

  function linha(r) {
    const nome = U.esc(r.recurso.nome);
    const acao = r.podeCancelar
      ? `<button type="button" class="btn btn-danger-outline btn-sm" data-cancelar="${r.id}" aria-label="Cancelar reserva de ${nome} em ${U.dataCurta(r.data)}">Cancelar</button>`
      : '<span class="small muted">Em uso agora</span>';
    return `<tr${String(r.id) === nova ? ' class="is-highlight"' : ''}>
      <td><div class="cell-title"><strong>${nome}</strong>${ui.tagCategoria(r.recurso.categoria)}</div></td>
      <td><strong>${U.esc(U.diaRelativo(r.data))}</strong><br><span class="muted">${U.dataCurta(r.data)}</span></td>
      <td class="nowrap">${r.inicio} – ${r.fim}</td>
      <td>${U.esc(r.finalidade)}</td>
      <td>${ui.badgeSituacao(r)}${String(r.id) === nova ? ' <span class="badge badge-ok">Nova</span>' : ''}</td>
      <td class="td-actions">${acao}</td>
    </tr>`;
  }
})();
