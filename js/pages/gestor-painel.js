/* Página: Painel do gestor */
(function () {
  'use strict';
  const { ui, auth, api, utils: U } = HC;
  const usuario = auth.exigirLogin({ perfil: 'gestor' });
  if (!usuario) return;
  ui.montarLayout(usuario);

  U.qs('#hoje').textContent = U.hojeExtenso();
  const dataCurtaDe = (iso) => (iso ? U.dataCurta(U.toISO(new Date(iso))) : '');
  let reservasHoje = [];
  let pendentes = [];

  carregar();

  async function carregar() {
    try {
      const [est, hoje, manut, pedidos, pend] = await Promise.all([
        api.estatisticas(),
        api.todasReservas({ data: U.hojeISO(), situacao: 'todas' }),
        api.listarRecursos({ status: 'manutencao', incluirInativos: true }),
        api.listarSolicitacoesAcesso(),
        api.todasReservas({ situacao: 'pendente' })
      ]);
      reservasHoje = hoje;
      pendentes = pend;
      renderKpis(est);
      renderPendentes();
      renderHoje(hoje);
      renderManutencao(manut);
      renderPedidos(pedidos);
    } catch (e) {
      if (HC.tratarErroApi(e)) return;
      U.qs('#kpis').innerHTML = ui.erroHTML(e);
    }
  }

  function renderKpis(est) {
    U.qs('#kpis').innerHTML = `
      <a class="card kpi${est.pendentes ? ' dark' : ''}" href="gestor-aprovacoes.html"><span class="kpi-label">Aguardando aprovação</span><span class="kpi-value">${est.pendentes}</span><span class="kpi-foot">${est.pendentes ? 'Clique para decidir' : 'Nada pendente'}</span></a>
      <a class="card kpi" href="gestor-reservas.html"><span class="kpi-label">Reservas hoje</span><span class="kpi-value">${est.reservasHoje}</span><span class="kpi-foot">${est.emAndamento} em andamento agora</span></a>
      <a class="card kpi" href="gestor-recursos.html?status=disponivel"><span class="kpi-label">Recursos disponíveis</span><span class="kpi-value">${est.recursosAtivos}</span><span class="kpi-foot">${est.salasAtivas} salas · ${est.equipamentosAtivos} equipamentos</span></a>
      <a class="card kpi" href="tecnico-manutencao.html"><span class="kpi-label">Em manutenção</span><span class="kpi-value">${est.emManutencao}</span><span class="kpi-foot">${est.chamadosAbertos} chamado(s) aberto(s)</span></a>
      <a class="card kpi" href="gestor-usuarios.html"><span class="kpi-label">Pedidos de acesso</span><span class="kpi-value">${est.solicitacoesAcesso}</span><span class="kpi-foot">técnicos e gestores</span></a>`;
  }

  // ---------- Reservas aguardando aprovação (as 4 mais próximas) ----------
  function renderPendentes() {
    const el = U.qs('#pendentes');
    if (!pendentes.length) { el.innerHTML = '<p class="hint card-pad-sm">Nenhuma reserva esperando aprovação.</p>'; return; }
    const itens = pendentes.slice(0, 4);
    el.innerHTML = `<div class="table-inner"><table>
      <caption class="sr-only">Reservas aguardando aprovação</caption>
      <thead><tr><th scope="col">Data e horário</th><th scope="col">Recurso</th><th scope="col">Solicitante</th><th scope="col">Finalidade</th><th scope="col"><span class="sr-only">Ações</span></th></tr></thead>
      <tbody>${itens.map((r) => `<tr>
        <td class="nowrap"><strong>${U.esc(U.diaRelativo(r.data))}</strong>, ${U.dataCurta(r.data).slice(0, 5)}<br><span class="small muted">${r.inicio} – ${r.fim}</span></td>
        <td><strong>${U.esc(r.recurso.nome)}</strong></td>
        <td>${r.solicitante ? `${U.esc(r.solicitante.nome)}<br><span class="small muted">${U.esc(U.VINCULOS[r.solicitante.vinculo] || '')}</span>` : '—'}</td>
        <td>${U.esc(r.finalidade)}</td>
        <td class="td-actions">
          <button type="button" class="btn btn-danger-outline btn-sm" data-recusar="${r.id}" aria-label="Recusar ${U.esc(r.codigo)}">Recusar</button>
          <button type="button" class="btn btn-primary btn-sm" data-aprovar="${r.id}" aria-label="Aprovar ${U.esc(r.codigo)}">Aprovar</button>
        </td></tr>`).join('')}</tbody></table></div>
      ${pendentes.length > 4 ? `<p class="small muted card-pad-sm">E mais ${pendentes.length - 4}. <a href="gestor-aprovacoes.html" class="strong">Ver todas</a></p>` : ''}`;
    el.onclick = async (e) => {
      const ap = e.target.closest('[data-aprovar]');
      const rc = e.target.closest('[data-recusar]');
      if (!ap && !rc) return;
      const r = pendentes.find((x) => String(x.id) === (ap || rc).dataset[ap ? 'aprovar' : 'recusar']);
      if (!r) return;
      try {
        if (ap) {
          ui.carregando(ap, true);
          await api.aprovarReserva(r.id);
          ui.toast('Reserva aprovada.');
        } else {
          const motivo = await ui.pedirMotivoRecusa(r);
          if (!motivo) return;
          await api.recusarReserva(r.id, motivo);
          ui.toast('Reserva recusada e horário liberado.');
        }
      } catch (err) { ui.toast(err.message, 'erro'); }
      carregar();
      ui.atualizarContadores();
    };
  }

  function renderHoje(lista) {
    const el = U.qs('#hoje-lista');
    if (!lista.length) { el.innerHTML = ui.vazio('Nenhuma reserva para hoje.'); return; }
    el.innerHTML = `<div class="table-inner"><table>
      <caption class="sr-only">Reservas de hoje</caption>
      <thead><tr><th scope="col">Horário</th><th scope="col">Recurso</th><th scope="col">Solicitante</th><th scope="col">Situação</th><th scope="col"><span class="sr-only">Ações</span></th></tr></thead>
      <tbody>${lista.map((r) => `<tr>
        <td class="nowrap">${r.inicio} – ${r.fim}</td>
        <td><strong>${U.esc(r.recurso.nome)}</strong></td>
        <td>${r.solicitante ? `${U.esc(r.solicitante.nome)}<br><span class="small muted">${U.esc(U.VINCULOS[r.solicitante.vinculo] || '')}</span>` : '—'}</td>
        <td>${ui.badgeSituacao(r, 'gestor')}</td>
        <td class="td-actions">${r.podeCancelar ? `<button type="button" class="btn btn-danger-outline btn-sm" data-cancelar="${r.id}" aria-label="Cancelar reserva ${U.esc(r.codigo)}">Cancelar</button>` : ''}</td>
      </tr>`).join('')}</tbody></table></div>`;
    el.onclick = async (e) => {
      const b = e.target.closest('[data-cancelar]');
      if (!b) return;
      const r = reservasHoje.find((x) => String(x.id) === b.dataset.cancelar);
      if (!r || !(await ui.confirmarCancelamento(r, { comoGestor: true }))) return;
      try { await api.cancelarReserva(r.id); ui.toast('Reserva cancelada.'); carregar(); ui.atualizarContadores(); }
      catch (err) { ui.toast(err.message, 'erro'); }
    };
  }

  function renderManutencao(lista) {
    const el = U.qs('#manutencao');
    if (!lista.length) { el.innerHTML = '<p class="hint">Nenhum recurso em manutenção.</p>'; return; }
    el.innerHTML = lista.map((r) => `<div class="maint-item">
      <div class="res-card-head"><div><strong>${U.esc(r.nome)}</strong><div class="small muted">${U.esc(r.patrimonio)} · desde ${dataCurtaDe(r.atualizadoEm)}</div></div>${ui.badgeStatus(r.status)}</div>
      <div class="card-actions">
        <a class="btn btn-secondary btn-sm" href="tecnico-manutencao.html">Ver chamados</a>
        <button type="button" class="btn btn-secondary btn-sm" data-liberar="${U.esc(r.id)}">Marcar disponível</button>
      </div></div>`).join('');
    el.onclick = async (e) => {
      const b = e.target.closest('[data-liberar]');
      if (!b) return;
      ui.carregando(b, true);
      try { const r = await api.alterarStatusRecurso(b.dataset.liberar, 'disponivel'); ui.toast(`${r.nome} está disponível para reservas.`); carregar(); }
      catch (err) { ui.carregando(b, false); ui.toast(err.message, 'erro'); }
    };
  }

  function renderPedidos(lista) {
    const sec = U.qs('#sec-solicitacoes');
    sec.hidden = !lista.length;
    if (!lista.length) return;
    const el = U.qs('#solicitacoes');
    el.innerHTML = lista.map((u) => `<div class="req-card">
      <div class="list-row-body"><strong>${U.esc(u.nome)} <span class="badge ${u.solicitacaoAcesso === 'gestor' ? 'badge-ok' : 'badge-info'}">Pede acesso de ${u.solicitacaoAcesso === 'gestor' ? 'gestor' : 'técnico'}</span></strong>
        <span class="small muted">${U.esc(u.email)} · ${U.esc(U.VINCULOS[u.vinculo] || '')}${u.solicitadoEm ? ` · pedido em ${dataCurtaDe(u.solicitadoEm)}` : ''}</span></div>
      <div class="badges">
        <button type="button" class="btn btn-secondary btn-sm" data-decidir="${U.esc(u.id)}" data-aprovar="0">Recusar</button>
        <button type="button" class="btn btn-primary btn-sm" data-decidir="${U.esc(u.id)}" data-aprovar="1">Aprovar</button>
      </div></div>`).join('');
    el.onclick = async (e) => {
      const b = e.target.closest('[data-decidir]');
      if (!b) return;
      const aprovar = b.dataset.aprovar === '1';
      const u = lista.find((x) => x.id === b.dataset.decidir);
      const tipo = u.solicitacaoAcesso === 'gestor' ? 'gestor' : 'técnico';
      const ok = await ui.confirmar({
        titulo: aprovar ? `Dar acesso de ${tipo} para ${u.nome}?` : 'Recusar pedido?',
        mensagem: aprovar
          ? (tipo === 'gestor' ? 'A pessoa poderá aprovar reservas, cadastrar recursos e mudar perfis.' : 'A pessoa verá a Agenda do dia e os chamados de manutenção.')
          : 'A pessoa continua com o perfil atual e pode pedir de novo depois.',
        sim: aprovar ? 'Aprovar' : 'Recusar', perigo: !aprovar
      });
      if (!ok) return;
      try { await api.decidirSolicitacaoAcesso(u.id, aprovar); ui.toast(aprovar ? `${u.nome} agora é ${tipo}.` : 'Pedido recusado.'); carregar(); ui.atualizarContadores(); }
      catch (err) { ui.toast(err.message, 'erro'); }
    };
  }
})();
