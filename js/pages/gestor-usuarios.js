/* Página: Usuários e acessos (gestor)
   Responde pedidos de acesso e muda o perfil das pessoas (comum, técnico ou gestor). */
(function () {
  'use strict';
  const { ui, auth, api, utils: U } = HC;
  const usuario = auth.exigirLogin({ perfil: 'gestor' });
  if (!usuario) return;
  ui.montarLayout(usuario);

  const POR_PAGINA = 10;
  const f = { busca: U.qs('#busca'), perfil: U.qs('#perfil'), vinculo: U.qs('#vinculo') };
  const lista = U.qs('#lista');
  const p = new URLSearchParams(location.search);
  if (['comum', 'tecnico', 'gestor'].includes(p.get('perfil'))) f.perfil.value = p.get('perfil');
  let pessoas = [];
  let pedidos = [];
  let pagina = 1;

  U.qs('#filtros').addEventListener('submit', (e) => { e.preventDefault(); pagina = 1; carregar(); });
  f.busca.addEventListener('input', U.debounce(() => { pagina = 1; carregar(); }, 300));
  [f.perfil, f.vinculo].forEach((s) => s.addEventListener('change', () => { pagina = 1; carregar(); }));
  lista.addEventListener('click', mudarPerfil);
  U.qs('#pedidos').addEventListener('click', decidirPedido);

  carregarPedidos();
  carregar();

  // ---------- Pedidos de acesso ----------
  async function carregarPedidos() {
    try {
      pedidos = await api.listarSolicitacoesAcesso();
    } catch (e) { if (HC.tratarErroApi(e)) return; pedidos = []; }
    const sec = U.qs('#sec-pedidos');
    sec.hidden = !pedidos.length;
    U.qs('#pedidos').innerHTML = pedidos.map((u) => `<div class="req-card">
      <div class="list-row-body">
        <strong>${U.esc(u.nome)} <span class="badge ${u.solicitacaoAcesso === 'gestor' ? 'badge-ok' : 'badge-info'}">Pede acesso de ${u.solicitacaoAcesso === 'gestor' ? 'gestor' : 'técnico'}</span></strong>
        <span class="small muted">${U.esc(u.email)} · ${U.esc(U.VINCULOS[u.vinculo] || '')} · pedido ${U.esc(ui.haQuanto(u.solicitadoEm))}</span>
      </div>
      <div class="badges">
        <button type="button" class="btn btn-secondary btn-sm" data-decidir="${U.esc(u.id)}" data-aprovar="0">Recusar</button>
        <button type="button" class="btn btn-primary btn-sm" data-decidir="${U.esc(u.id)}" data-aprovar="1">Aprovar</button>
      </div></div>`).join('');
  }

  async function decidirPedido(e) {
    const b = e.target.closest('[data-decidir]');
    if (!b) return;
    const aprovar = b.dataset.aprovar === '1';
    const u = pedidos.find((x) => x.id === b.dataset.decidir);
    if (!u) return;
    const tipo = u.solicitacaoAcesso === 'gestor' ? 'gestor' : 'técnico';
    const ok = await ui.confirmar({
      titulo: aprovar ? `Dar acesso de ${tipo} para ${u.nome}?` : 'Recusar o pedido?',
      mensagem: aprovar
        ? (tipo === 'gestor'
          ? 'A pessoa poderá aprovar reservas, cadastrar recursos, mudar perfis e ver todas as reservas.'
          : 'A pessoa verá a Agenda do dia (entregas e devoluções) e os chamados de manutenção.')
        : 'A pessoa continua com o perfil atual e pode pedir de novo depois.',
      sim: aprovar ? 'Aprovar' : 'Recusar', perigo: !aprovar
    });
    if (!ok) return;
    try {
      await api.decidirSolicitacaoAcesso(u.id, aprovar);
      ui.toast(aprovar ? `${u.nome} agora é ${tipo}.` : 'Pedido recusado.');
    } catch (err) { ui.toast(err.message, 'erro'); }
    carregarPedidos();
    carregar();
    ui.atualizarContadores();
  }

  // ---------- Lista de pessoas ----------
  async function carregar() {
    try {
      pessoas = await api.listarUsuarios({ busca: f.busca.value.trim(), perfil: f.perfil.value, vinculo: f.vinculo.value });
      render();
    } catch (e) {
      if (HC.tratarErroApi(e)) return;
      lista.innerHTML = ui.erroHTML(e);
    }
  }

  function render() {
    const pg = ui.paginar(pessoas, pagina, POR_PAGINA);
    pagina = pg.pagina;
    U.qs('#faixa').textContent = pessoas.length ? `Mostrando ${pg.de}–${pg.ate} de ${pg.total} pessoas` : '';
    if (!pessoas.length) {
      lista.innerHTML = `<div class="card">${ui.vazio('Ninguém encontrado.', 'Mude a busca ou os filtros.')}</div>`;
    } else {
      lista.innerHTML = `<div class="table-wrap"><table>
        <caption class="sr-only">Pessoas cadastradas</caption>
        <thead><tr><th scope="col">Pessoa</th><th scope="col">Vínculo</th><th scope="col">Matrícula / SIAPE</th><th scope="col">Perfil</th><th scope="col">Reservas</th><th scope="col"><span class="sr-only">Ações</span></th></tr></thead>
        <tbody>${pg.itens.map(linha).join('')}</tbody></table></div>`;
    }
    ui.renderPaginacao(U.qs('#paginacao'), pg, (n) => { pagina = n; render(); });
  }

  function linha(u) {
    const eu = u.id === usuario.id;
    return `<tr>
      <td><div class="pessoa"><span class="avatar avatar-sm${u.foto ? ' has-photo' : ''}" aria-hidden="true">${ui.avatarConteudo(u)}</span>
        <div class="cell-title"><strong>${U.esc(u.nome)}${eu ? ' <span class="small muted">(você)</span>' : ''}</strong><span class="small muted">${U.esc(u.email)}</span></div></div></td>
      <td>${U.esc(U.VINCULOS[u.vinculo] || '')}</td>
      <td class="mono">${U.esc(u.matricula)}</td>
      <td>${ui.badgePerfil(u.perfil)}${u.solicitacaoAcesso ? `<div class="small muted">pediu ${u.solicitacaoAcesso === 'gestor' ? 'gestor' : 'técnico'}</div>` : ''}</td>
      <td>${u.totalReservas}</td>
      <td class="td-actions">${eu ? '' : `<button type="button" class="btn btn-secondary btn-sm" data-perfil="${U.esc(u.id)}" aria-label="Mudar perfil de ${U.esc(u.nome)}">Mudar perfil</button>`}</td>
    </tr>`;
  }

  async function mudarPerfil(e) {
    const b = e.target.closest('[data-perfil]');
    if (!b) return;
    const u = pessoas.find((x) => x.id === b.dataset.perfil);
    if (!u) return;
    const opcoes = [
      ['comum', 'Usuário comum', 'Faz e acompanha as próprias reservas.', ''],
      ['tecnico', 'Técnico', 'Agenda do dia (entregas e devoluções) e manutenção.', u.vinculo !== 'tecnico' ? 'Só para técnicos administrativos.' : ''],
      ['gestor', 'Gestor', 'Aprova reservas, cadastra recursos e muda perfis.', u.vinculo === 'discente' ? 'Alunos não podem ser gestores.' : '']
    ];
    const corpo = `<p class="modal-text">${U.esc(u.nome)} · ${U.esc(U.VINCULOS[u.vinculo] || '')}</p>
      <fieldset><legend>Perfil</legend><div class="option-cards vertical">
      ${opcoes.map(([v, t, d, bloqueio]) => `<label class="option-card"><input type="radio" name="perfil" value="${v}"${u.perfil === v ? ' checked' : ''}${bloqueio ? ' disabled' : ''}>
        <span><span class="option-title">${t}</span><span class="option-desc">${bloqueio || d}</span></span></label>`).join('')}
      </div></fieldset>`;
    const r = await ui.abrirModal({
      titulo: 'Mudar perfil', corpo,
      botoes: [{ texto: 'Voltar', valor: false, classe: 'btn-secondary', foco: true }, { texto: 'Salvar perfil', valor: true, classe: 'btn-primary', submit: true }]
    });
    if (r.valor !== true || !r.dados.perfil || r.dados.perfil === u.perfil) return;
    try {
      await api.alterarPerfilUsuario(u.id, r.dados.perfil);
      ui.toast(`${u.nome} agora é ${ui.PERFIS[r.dados.perfil].toLowerCase()}.`);
    } catch (err) { ui.toast(err.message, 'erro'); }
    carregarPedidos();
    carregar();
    ui.atualizarContadores();
  }
})();
