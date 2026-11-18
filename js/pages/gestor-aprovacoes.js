/* Página: Aprovações de reserva (gestor) */
(function () {
  'use strict';
  const { ui, auth, api, utils: U } = HC;
  const usuario = auth.exigirLogin({ perfil: 'gestor' });
  if (!usuario) return;
  ui.montarLayout(usuario);

  const f = { busca: U.qs('#busca'), categoria: U.qs('#categoria'), data: U.qs('#data'), ordem: U.qs('#ordem') };
  const lista = U.qs('#lista');
  let pendentes = [];

  U.qs('#filtros').addEventListener('submit', (e) => { e.preventDefault(); carregar(); });
  f.busca.addEventListener('input', U.debounce(carregar, 300));
  [f.categoria, f.data, f.ordem].forEach((el) => el.addEventListener('change', carregar));
  lista.addEventListener('click', acao);

  carregar();
  carregarDecididas();

  async function carregar() {
    try {
      pendentes = await api.todasReservas({
        situacao: 'pendente', busca: f.busca.value.trim(), categoria: f.categoria.value, data: f.data.value, ordem: f.ordem.value
      });
      render();
    } catch (e) {
      if (HC.tratarErroApi(e)) return;
      lista.innerHTML = ui.erroHTML(e);
    }
  }

  function render() {
    const n = pendentes.length;
    U.qs('#contagem').innerHTML = n ? `<strong>${n} ${n === 1 ? 'pedido aguardando' : 'pedidos aguardando'}</strong> a sua decisão` : '';
    if (!n) {
      lista.innerHTML = `<div class="card">${ui.vazio('Nenhum pedido esperando aprovação.', 'Quando alguém fizer uma reserva, ela aparece aqui.')}</div>`;
      return;
    }
    lista.innerHTML = pendentes.map(cartao).join('');
  }

  function cartao(r) {
    const dm = U.diaMes(r.data);
    const inicio = U.dt(r.data, r.inicio);
    const urgente = inicio - Date.now() < 24 * 3600000;
    const dur = U.min(r.fim) - U.min(r.inicio);
    const s = r.solicitante || {};
    return `<article class="card req-item${urgente ? ' urgente' : ''}" aria-labelledby="t-${r.id}">
      <div class="date-chip" aria-hidden="true"><b>${dm.dia}</b><span>${dm.mes}</span></div>
      <div class="req-body">
        <div class="req-title"><strong id="t-${r.id}">${U.esc(r.recurso.nome)}</strong>${ui.tagCategoria(r.recurso.categoria)}
          ${urgente ? `<span class="badge badge-warn">Começa ${U.esc(U.tempoAte(inicio))}</span>` : ''}</div>
        <div class="req-meta">
          <span>${ui.icone('clock', 16)}${U.esc(U.dataLonga(r.data))} · ${r.inicio} – ${r.fim} (${U.duracaoTexto(dur)})</span>
          <span>${ui.icone('user', 16)}${U.esc(s.nome || '—')} · ${U.esc(U.VINCULOS[s.vinculo] || '')}</span>
        </div>
        <p class="req-fin"><strong>Finalidade:</strong> ${U.esc(r.finalidade)}</p>
        <span class="small muted">Pedido feito ${U.esc(ui.haQuanto(r.criadoEm))} · ${U.esc(r.codigo)}${s.email ? ` · ${U.esc(s.email)}` : ''}</span>
      </div>
      <div class="req-actions">
        <button type="button" class="btn btn-primary" data-aprovar="${r.id}" aria-label="Aprovar reserva ${U.esc(r.codigo)}">${ui.icone('check', 18, 2.6)}Aprovar</button>
        <button type="button" class="btn btn-danger-outline" data-recusar="${r.id}" aria-label="Recusar reserva ${U.esc(r.codigo)}">Recusar</button>
        <a class="btn btn-ghost btn-sm" href="recurso.html?id=${encodeURIComponent(r.recurso.id)}&data=${r.data}">Ver agenda do recurso</a>
      </div>
    </article>`;
  }

  async function acao(e) {
    const ap = e.target.closest('[data-aprovar]');
    const rc = e.target.closest('[data-recusar]');
    if (!ap && !rc) return;
    const id = (ap || rc).dataset.aprovar || (ap || rc).dataset.recusar;
    const r = pendentes.find((x) => String(x.id) === id);
    if (!r) return;
    const nome = r.solicitante ? U.primeiroNome(r.solicitante.nome) : 'A pessoa';
    if (ap) {
      ui.carregando(ap, true);
      try {
        await api.aprovarReserva(r.id);
        ui.toast(`Reserva aprovada. ${nome} vai ver o aviso ao entrar no sistema.`);
      } catch (err) { ui.toast(err.message, 'erro'); }
      atualizarTudo();
      return;
    }
    const motivo = await ui.pedirMotivoRecusa(r);
    if (!motivo) return;
    try {
      await api.recusarReserva(r.id, motivo);
      ui.toast(`Reserva recusada. O horário foi liberado e ${nome} vai ver o motivo.`);
    } catch (err) { ui.toast(err.message, 'erro'); }
    atualizarTudo();
  }

  function atualizarTudo() {
    carregar();
    carregarDecididas();
    ui.atualizarContadores();
  }

  async function carregarDecididas() {
    const el = U.qs('#decididas');
    try {
      const todas = await api.todasReservas({ situacao: 'todas' });
      const limite = Date.now() - 7 * 24 * 3600000;
      const itens = todas.filter((r) => r.decididoEm && new Date(r.decididoEm).getTime() >= limite && r.decididoPor !== r.usuarioId)
        .sort((a, b) => b.decididoEm.localeCompare(a.decididoEm)).slice(0, 10);
      if (!itens.length) { el.innerHTML = '<p class="hint card-pad-sm">Nenhuma decisão nos últimos 7 dias.</p>'; return; }
      el.innerHTML = `<div class="table-inner"><table>
        <caption class="sr-only">Decisões recentes</caption>
        <thead><tr><th scope="col">Decidida</th><th scope="col">Recurso</th><th scope="col">Solicitante</th><th scope="col">Data e horário</th><th scope="col">Resultado</th></tr></thead>
        <tbody>${itens.map((r) => `<tr>
          <td class="nowrap small">${U.esc(ui.haQuanto(r.decididoEm))}</td>
          <td><strong>${U.esc(r.recurso.nome)}</strong></td>
          <td>${U.esc(r.solicitante ? r.solicitante.nome : '—')}</td>
          <td class="nowrap">${U.dataCurta(r.data)} · ${r.inicio} – ${r.fim}</td>
          <td>${r.situacao === 'recusada' ? `<span class="badge badge-err">Recusada</span><div class="motivo">${U.esc(r.motivoRecusa || '')}</div>` : '<span class="badge badge-ok">Aprovada</span>'}</td>
        </tr>`).join('')}</tbody></table></div>`;
    } catch (e) {
      el.innerHTML = ui.erroHTML(e);
    }
  }
})();
