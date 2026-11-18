/* Página: Agenda do dia (técnicos e gestores)
   Lista as reservas aprovadas do dia para registrar a retirada e a devolução
   de cada recurso. Devolução com defeito abre um chamado de manutenção. */
(function () {
  'use strict';
  const { ui, auth, api, utils: U, validators: V } = HC;
  const usuario = auth.exigirLogin({ perfil: ['tecnico', 'gestor'] });
  if (!usuario) return;
  ui.montarLayout(usuario);

  const campoDia = U.qs('#dia');
  const lista = U.qs('#lista');
  const seg = U.qs('#seg-etapa');
  const p = new URLSearchParams(location.search);
  let dia = U.isISODate(p.get('data')) ? p.get('data') : U.hojeISO();
  let filtro = '';
  let agenda = { itens: [], atrasadosOutrosDias: [] };

  campoDia.value = dia;
  campoDia.addEventListener('change', () => { if (U.isISODate(campoDia.value)) { dia = campoDia.value; carregar(); } });
  U.qs('#dia-ant').addEventListener('click', () => mudarDia(-1));
  U.qs('#dia-prox').addEventListener('click', () => mudarDia(1));
  U.qs('#dia-hoje').addEventListener('click', () => { dia = U.hojeISO(); carregar(); });
  seg.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    filtro = b.dataset.f;
    U.qsa('button', seg).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    render();
  });
  document.addEventListener('click', acao);

  carregar();
  // Atualiza sozinho a cada minuto (as etapas mudam com o horário)
  setInterval(() => { if (!document.body.classList.contains('modal-aberto') && document.visibilityState === 'visible') carregar(); }, 60000);

  function mudarDia(n) {
    dia = U.toISO(U.addDays(U.parseISO(dia), n));
    carregar();
  }

  async function carregar() {
    campoDia.value = dia;
    U.setParams({ data: dia === U.hojeISO() ? '' : dia });
    U.qs('#hoje-ext').textContent = dia === U.hojeISO() ? U.hojeExtenso() : U.dataLonga(dia);
    try {
      const [a, est] = await Promise.all([api.agendaAtendimento(dia), api.estatisticasEquipe()]);
      agenda = a;
      renderKpis(est);
      renderAtrasadosOutros();
      render();
      const agora = new Date();
      U.qs('#atualizado').textContent = `Atualizado às ${U.pad(agora.getHours())}:${U.pad(agora.getMinutes())}`;
    } catch (e) {
      if (HC.tratarErroApi(e)) return;
      lista.innerHTML = ui.erroHTML(e);
    }
  }

  function contar(...etapas) { return agenda.itens.filter((r) => etapas.includes(r.etapa)).length; }

  function renderKpis(est) {
    U.qs('#kpis').innerHTML = `
      <div class="card kpi"><span class="kpi-label">Reservas do dia</span><span class="kpi-value">${agenda.itens.length}</span><span class="kpi-foot">aprovadas</span></div>
      <div class="card kpi"><span class="kpi-label">Para entregar</span><span class="kpi-value">${contar('retirar', 'agendado')}</span><span class="kpi-foot">${contar('retirar')} já liberadas</span></div>
      <div class="card kpi"><span class="kpi-label">Em uso agora</span><span class="kpi-value">${contar('em_uso')}</span><span class="kpi-foot">com as pessoas</span></div>
      <div class="card kpi${est.atrasados ? ' dark' : ''}"><span class="kpi-label">Devoluções atrasadas</span><span class="kpi-value">${est.atrasados}</span><span class="kpi-foot">em todos os dias</span></div>
      <a class="card kpi" href="tecnico-manutencao.html"><span class="kpi-label">Chamados abertos</span><span class="kpi-value">${est.chamadosAbertos}</span><span class="kpi-link">Ver manutenção →</span></a>`;
  }

  function renderAtrasadosOutros() {
    const el = U.qs('#atrasados-outros');
    const l = agenda.atrasadosOutrosDias;
    if (!l.length) { el.innerHTML = ''; return; }
    el.innerHTML = `<section class="card card-pad stack alerta-borda" aria-labelledby="t-atr">
      <div><h2 id="t-atr" class="section-title">Devoluções atrasadas de outros dias</h2>
      <p class="hint">Estes recursos foram retirados e ainda não voltaram. Entre em contato com a pessoa.</p></div>
      <div class="req-list">${l.map((r) => item(r, true)).join('')}</div></section>`;
  }

  function render() {
    const mapa = { entregar: ['retirar', 'agendado'], em_uso: ['em_uso'], atrasado: ['atrasado'], fim: ['devolvido', 'nao_retirado'] };
    const itens = filtro ? agenda.itens.filter((r) => mapa[filtro].includes(r.etapa)) : agenda.itens;
    if (!itens.length) {
      lista.innerHTML = `<div class="card">${ui.vazio(agenda.itens.length ? 'Nada nesta lista.' : 'Nenhuma reserva aprovada neste dia.',
        agenda.itens.length ? 'Escolha outro filtro.' : 'Use as setas para ver outro dia.')}</div>`;
      return;
    }
    lista.innerHTML = itens.map((r) => item(r, false)).join('');
  }

  function item(r, mostrarData) {
    const s = r.solicitante || {};
    let info = '';
    if (r.retiradaEm) info += `<span>${ui.icone('arrowUp', 16)}Retirado ${U.esc(ui.quando(r.retiradaEm))}${r.retiradaPorNome ? ` por ${U.esc(r.retiradaPorNome)}` : ''}</span>`;
    if (r.devolucaoEm) {
      info += `<span>${ui.icone('arrowDown', 16)}Devolvido ${U.esc(ui.quando(r.devolucaoEm))}${r.devolucaoPorNome ? ` para ${U.esc(r.devolucaoPorNome)}` : ''}</span>`;
      info += r.estadoDevolucao === 'defeito' ? '<span class="badge badge-err">Voltou com defeito</span>' : '<span class="badge badge-ok">Voltou em ordem</span>';
    }
    let acao = '';
    if (r.etapa === 'retirar') acao = `<button type="button" class="btn btn-primary" data-retirar="${r.id}">${ui.icone('arrowUp', 18, 2.4)}Registrar retirada</button>`;
    else if (r.etapa === 'agendado') acao = `<button type="button" class="btn" disabled>Liberado às ${r.liberadoEm}</button>`;
    else if (r.etapa === 'em_uso') acao = `<button type="button" class="btn btn-secondary" data-devolver="${r.id}">${ui.icone('arrowDown', 18, 2.4)}Registrar devolução</button>`;
    else if (r.etapa === 'atrasado') acao = `<button type="button" class="btn btn-danger" data-devolver="${r.id}">${ui.icone('arrowDown', 18, 2.4)}Registrar devolução</button>`;
    else if (r.etapa === 'nao_retirado') acao = '<span class="small muted">Ninguém retirou no horário.</span>';
    return `<article class="card atd-item etapa-${r.etapa}" aria-labelledby="atd-${r.id}">
      <div class="atd-hora"><b>${r.inicio}</b><span>até ${r.fim}</span>${mostrarData ? `<span>${U.dataCurta(r.data).slice(0, 5)}</span>` : ''}</div>
      <div class="req-body">
        <div class="req-title"><strong id="atd-${r.id}">${U.esc(r.recurso.nome)}</strong>${ui.tagCategoria(r.recurso.categoria)}${ui.badgeEtapa(r.etapa)}</div>
        <div class="req-meta">
          <span>${ui.icone('user', 16)}${U.esc(s.nome || '—')} · ${U.esc(U.VINCULOS[s.vinculo] || '')}</span>
          <span>${ui.icone('box', 16)}${U.esc(r.recurso.local)}</span>
        </div>
        <span class="small muted">${U.esc(r.finalidade)} · ${U.esc(r.codigo)}</span>
        ${info ? `<div class="req-meta small">${info}</div>` : ''}
        ${r.obsEntrega ? `<span class="small muted">Obs.: ${U.esc(r.obsEntrega)}</span>` : ''}
      </div>
      <div class="req-actions">${acao}</div>
    </article>`;
  }

  function acharReserva(id) {
    return agenda.itens.concat(agenda.atrasadosOutrosDias).find((x) => String(x.id) === String(id));
  }
  function resumo(r) {
    const s = r.solicitante || {};
    return `<dl class="summary summary-box">
      <div class="span-2"><dt>Recurso</dt><dd>${U.esc(r.recurso.nome)}</dd></div>
      <div><dt>Pessoa</dt><dd>${U.esc(s.nome || '—')}</dd></div>
      <div><dt>Horário</dt><dd>${U.dataCurta(r.data).slice(0, 5)} · ${r.inicio} – ${r.fim}</dd></div></dl>`;
  }

  async function acao(e) {
    const ret = e.target.closest('[data-retirar]');
    const dev = e.target.closest('[data-devolver]');
    if (ret) await retirar(acharReserva(ret.dataset.retirar));
    if (dev) await devolver(acharReserva(dev.dataset.devolver));
  }

  async function retirar(r) {
    if (!r) return;
    const res = await ui.abrirModal({
      titulo: 'Registrar retirada',
      corpo: `${resumo(r)}
        <div class="alert alert-info">${ui.icone('info', 20)}<span>Confira o crachá ou um documento de quem está retirando.</span></div>
        <div class="field"><label class="label" for="obs-ret">Observação (opcional)</label>
        <textarea class="input" id="obs-ret" name="obs" rows="2" maxlength="200" placeholder="Ex.: levou o cabo HDMI e o controle"></textarea></div>`,
      botoes: [{ texto: 'Voltar', valor: false, classe: 'btn-secondary' }, { texto: 'Confirmar retirada', valor: true, classe: 'btn-primary', submit: true, foco: true }]
    });
    if (res.valor !== true) return;
    try {
      await api.registrarRetirada(r.id, res.dados.obs);
      ui.toast(`Retirada registrada: ${r.recurso.nome} está com ${r.solicitante ? U.primeiroNome(r.solicitante.nome) : 'a pessoa'}.`);
    } catch (err) { ui.toast(err.message, 'erro'); }
    carregar();
    ui.atualizarContadores();
  }

  async function devolver(r, anterior = {}) {
    if (!r) return;
    const defeito = anterior.estado === 'defeito';
    const prom = ui.abrirModal({
      titulo: 'Registrar devolução', largura: 560,
      corpo: `${resumo(r)}
        <fieldset><legend>Como o recurso voltou?</legend><div class="option-cards">
          <label class="option-card"><input type="radio" name="estado" value="ok"${defeito ? '' : ' checked'}><span><span class="option-title">Em ordem</span><span class="option-desc">Funcionando e completo</span></span></label>
          <label class="option-card"><input type="radio" name="estado" value="defeito"${defeito ? ' checked' : ''}><span><span class="option-title">Com defeito ou dano</span><span class="option-desc">Abre um chamado de manutenção</span></span></label>
        </div></fieldset>
        <div class="stack" data-defeito${defeito ? '' : ' hidden'}>
          <div class="alert alert-warning">${ui.icone('alert', 20)}<span>O recurso vai para <strong>manutenção</strong> e não aceita novas reservas até o conserto.</span></div>
          <div class="field"><label class="label" for="dev-defeito">O que aconteceu? <span class="req">*</span></label>
            <textarea class="input${anterior.erro ? ' is-invalid' : ''}" id="dev-defeito" name="defeito" rows="3" maxlength="300" placeholder="Ex.: lâmpada não acende, cabo HDMI quebrado">${U.esc(anterior.defeito || '')}</textarea>
            ${anterior.erro ? `<p class="field-error">${ui.icone('x', 16, 2.6)}<span>${U.esc(anterior.erro)}</span></p>` : ''}</div>
          <div class="field"><label class="label" for="dev-prio">Prioridade do conserto</label>
            <select class="input" id="dev-prio" name="prioridade"><option value="media">Média</option><option value="alta"${anterior.prioridade === 'alta' ? ' selected' : ''}>Alta — o recurso é muito usado</option><option value="baixa"${anterior.prioridade === 'baixa' ? ' selected' : ''}>Baixa — dá para esperar</option></select></div>
        </div>
        <div class="field"><label class="label" for="dev-obs">Observação (opcional)</label>
          <textarea class="input" id="dev-obs" name="obs" rows="2" maxlength="200">${U.esc(anterior.obs || '')}</textarea></div>`,
      botoes: [{ texto: 'Voltar', valor: false, classe: 'btn-secondary' }, { texto: 'Confirmar devolução', valor: true, classe: 'btn-primary', submit: true, foco: true }]
    });
    // Mostra os campos de defeito só quando "Com defeito" estiver marcado
    const fundo = U.qsa('.modal-backdrop').pop();
    const modal = fundo && fundo.querySelector('.modal');
    if (modal) {
      const area = modal.querySelector('[data-defeito]');
      modal.addEventListener('change', (ev) => {
        if (ev.target.name === 'estado') area.hidden = ev.target.value !== 'defeito';
      });
    }
    const res = await prom;
    if (res.valor !== true) return;
    const d = res.dados;
    if (d.estado === 'defeito') {
      const msg = V.descricaoChamado(d.defeito);
      if (msg) { await devolver(r, { ...d, erro: msg }); return; }
    }
    try {
      const out = await api.registrarDevolucao(r.id, { estado: d.estado, defeito: d.defeito, prioridade: d.prioridade, obs: d.obs });
      ui.toast(out.chamado
        ? `Devolução registrada. Chamado ${out.chamado.codigo} aberto e ${r.recurso.nome} foi para manutenção.`
        : `Devolução registrada: ${r.recurso.nome} voltou em ordem.`);
    } catch (err) {
      if (err.campo === 'defeito') { await devolver(r, { ...d, erro: err.message }); return; }
      ui.toast(err.message, 'erro');
    }
    carregar();
    ui.atualizarContadores();
  }
})();
