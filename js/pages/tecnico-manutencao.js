/* Página: Manutenção (técnicos e gestores)
   Abrir, atender e concluir chamados de conserto. Ao concluir, o recurso pode
   voltar a aceitar reservas. */
(function () {
  'use strict';
  const { ui, auth, api, utils: U, validators: V } = HC;
  const usuario = auth.exigirLogin({ perfil: ['tecnico', 'gestor'] });
  if (!usuario) return;
  ui.montarLayout(usuario);

  const f = { busca: U.qs('#busca'), prioridade: U.qs('#prioridade') };
  const lista = U.qs('#lista');
  const p = new URLSearchParams(location.search);
  let status = p.get('status') === 'concluido' ? 'concluido' : 'abertos';
  let chamados = [];

  U.qsa('#abas [data-status]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    status = a.dataset.status;
    marcarAba();
    carregar();
  }));
  U.qs('#filtros').addEventListener('submit', (e) => { e.preventDefault(); carregar(); });
  f.busca.addEventListener('input', U.debounce(carregar, 300));
  f.prioridade.addEventListener('change', carregar);
  U.qs('#novo-chamado').addEventListener('click', () => novoChamado());
  lista.addEventListener('click', acao);

  marcarAba();
  carregar();
  // Veio de outra tela com ?recurso=... → já abre o formulário com o recurso escolhido
  if (p.get('recurso')) novoChamado({ recursoId: p.get('recurso') });

  function marcarAba() {
    U.qsa('#abas [data-status]').forEach((a) => {
      if (a.dataset.status === status) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    U.setParams({ status: status === 'concluido' ? 'concluido' : '' });
  }

  async function carregar() {
    try {
      const [l, abertos] = await Promise.all([
        api.listarChamados({ status, busca: f.busca.value.trim(), prioridade: f.prioridade.value }),
        api.listarChamados({ status: 'abertos' })
      ]);
      chamados = l;
      U.qs('#qtd-abertos').textContent = abertos.length;
      render();
    } catch (e) {
      if (HC.tratarErroApi(e)) return;
      lista.innerHTML = ui.erroHTML(e);
    }
  }

  function render() {
    if (!chamados.length) {
      lista.innerHTML = `<div class="card">${ui.vazio(status === 'concluido' ? 'Nenhum chamado concluído.' : 'Nenhum chamado em aberto.',
        status === 'concluido' ? '' : 'Tudo funcionando! Se algo quebrar, clique em “Abrir chamado”.')}</div>`;
      return;
    }
    lista.innerHTML = chamados.map(cartao).join('');
  }

  function cartao(c) {
    const linhas = [`Aberto por ${U.esc(c.abertoPorNome || '—')} ${U.esc(ui.haQuanto(c.abertoEm))}${c.origem === 'devolucao' ? ' (na devolução de uma reserva)' : ''}`];
    if (c.iniciadoEm && c.status !== 'aberto') linhas.push(`Atendimento iniciado por ${U.esc(c.iniciadoPorNome || '—')} ${U.esc(ui.haQuanto(c.iniciadoEm))}`);
    if (c.concluidoEm) linhas.push(`Concluído por ${U.esc(c.concluidoPorNome || '—')} em ${U.esc(ui.quando(c.concluidoEm))}`);
    let acoes = '';
    if (c.status === 'aberto') acoes += `<button type="button" class="btn btn-secondary" data-iniciar="${c.id}">Iniciar atendimento</button>`;
    if (c.status !== 'concluido') acoes += `<button type="button" class="btn btn-primary" data-concluir="${c.id}">${ui.icone('check', 18, 2.6)}Concluir</button>`;
    const aviso = c.status !== 'concluido' && c.recurso.status === 'manutencao' && c.reservasFuturas
      ? `<div class="alert alert-warning">${ui.icone('alert', 20)}<span>${c.recurso.nome} tem <strong>${c.reservasFuturas} reserva(s) futura(s)</strong>. Se o conserto for demorar, avise o gestor para remanejar.</span></div>` : '';
    return `<article class="card chamado-item prio-${c.prioridade}" aria-labelledby="ch-${c.id}">
      <div class="req-body">
        <div class="req-title"><span class="mono">${U.esc(c.codigo)}</span><strong id="ch-${c.id}">${U.esc(c.recurso.nome)}</strong>${ui.badgeChamado(c.status)}${ui.badgePrioridade(c.prioridade)}</div>
        <p class="req-fin"><strong>Problema:</strong> ${U.esc(c.descricao)}</p>
        ${c.solucao ? `<p class="req-fin ok"><strong>O que foi feito:</strong> ${U.esc(c.solucao)}</p>` : ''}
        <div class="req-meta small"><span>${ui.icone('box', 16)}${U.esc(c.recurso.patrimonio)} · ${U.esc(c.recurso.local)}</span><span>Recurso: ${ui.badgeStatus(c.recurso.status)}</span></div>
        <span class="small muted">${linhas.join(' · ')}</span>
        ${aviso}
      </div>
      ${acoes ? `<div class="req-actions">${acoes}</div>` : ''}
    </article>`;
  }

  async function acao(e) {
    const ini = e.target.closest('[data-iniciar]');
    const con = e.target.closest('[data-concluir]');
    if (ini) {
      ui.carregando(ini, true);
      try { const c = await api.iniciarChamado(ini.dataset.iniciar); ui.toast(`Atendimento do ${c.codigo} iniciado.`); }
      catch (err) { ui.toast(err.message, 'erro'); }
      carregar();
    }
    if (con) await concluir(chamados.find((x) => String(x.id) === con.dataset.concluir));
  }

  async function concluir(c, anterior = {}) {
    if (!c) return;
    const res = await ui.abrirModal({
      titulo: `Concluir ${c.codigo}`, largura: 540,
      corpo: `<p class="modal-text"><strong>${U.esc(c.recurso.nome)}</strong> — ${U.esc(c.descricao)}</p>
        <div class="field"><label class="label" for="solucao">O que foi feito? <span class="req">*</span></label>
          <textarea class="input${anterior.erro ? ' is-invalid' : ''}" id="solucao" name="solucao" rows="3" maxlength="300" placeholder="Ex.: lâmpada trocada e projetor testado">${U.esc(anterior.solucao || '')}</textarea>
          ${anterior.erro ? `<p class="field-error">${ui.icone('x', 16, 2.6)}<span>${U.esc(anterior.erro)}</span></p>` : ''}</div>
        <label class="check top"><input type="checkbox" name="liberar" value="1"${anterior.liberar === undefined || anterior.liberar ? ' checked' : ''}>
          <span>Liberar o recurso para reservas de novo<br><span class="hint">Se houver outro chamado aberto para ele, continua em manutenção.</span></span></label>`,
      botoes: [{ texto: 'Voltar', valor: false, classe: 'btn-secondary' }, { texto: 'Concluir chamado', valor: true, classe: 'btn-primary', submit: true, foco: true }]
    });
    if (res.valor !== true) return;
    const d = { solucao: res.dados.solucao, liberar: res.dados.liberar === '1' };
    const msg = V.solucaoChamado(d.solucao);
    if (msg) { await concluir(c, { ...d, erro: msg }); return; }
    try {
      const out = await api.concluirChamado(c.id, d);
      ui.toast(out.liberado ? `${out.codigo} concluído. ${c.recurso.nome} voltou a aceitar reservas.`
        : out.outrosAbertos ? `${out.codigo} concluído. O recurso continua em manutenção porque tem outro chamado aberto.`
          : `${out.codigo} concluído.`);
    } catch (err) {
      if (err.campo === 'solucao') { await concluir(c, { ...d, erro: err.message }); return; }
      ui.toast(err.message, 'erro');
    }
    carregar();
    ui.atualizarContadores();
  }

  async function novoChamado(anterior = {}) {
    let recursos;
    try { recursos = await api.listarRecursos({}); } catch (e) { ui.toast(e.message, 'erro'); return; }
    const grupos = [['sala', 'Salas'], ['equipamento', 'Equipamentos']];
    const opcoes = grupos.map(([cat, rot]) => {
      const itens = recursos.filter((r) => r.categoria === cat);
      return itens.length ? `<optgroup label="${rot}">${itens.map((r) => `<option value="${U.esc(r.id)}"${r.id === anterior.recursoId ? ' selected' : ''}>${U.esc(r.nome)} — ${U.esc(r.patrimonio)}${r.status === 'manutencao' ? ' (em manutenção)' : ''}</option>`).join('')}</optgroup>` : '';
    }).join('');
    const erro = (campo) => (anterior.campo === campo ? `<p class="field-error">${ui.icone('x', 16, 2.6)}<span>${U.esc(anterior.erro)}</span></p>` : '');
    const prio = anterior.prioridade || 'media';
    const res = await ui.abrirModal({
      titulo: 'Abrir chamado de manutenção', largura: 580,
      corpo: `<div class="field"><label class="label" for="ch-recurso">Recurso <span class="req">*</span></label>
          <select class="input${anterior.campo === 'recurso' ? ' is-invalid' : ''}" id="ch-recurso" name="recursoId"><option value="">Escolha o recurso</option>${opcoes}</select>${erro('recurso')}</div>
        <div class="field"><label class="label" for="ch-desc">Qual é o problema? <span class="req">*</span></label>
          <textarea class="input${anterior.campo === 'descricao' ? ' is-invalid' : ''}" id="ch-desc" name="descricao" rows="3" maxlength="300" placeholder="Ex.: o projetor desliga sozinho depois de 10 minutos">${U.esc(anterior.descricao || '')}</textarea>${erro('descricao')}</div>
        <fieldset><legend>Prioridade</legend><div class="option-cards">
          ${[['alta', 'Alta', 'Muito usado ou risco'], ['media', 'Média', 'Atrapalha o uso'], ['baixa', 'Baixa', 'Dá para esperar']].map(([v, t, d]) =>
            `<label class="option-card"><input type="radio" name="prioridade" value="${v}"${prio === v ? ' checked' : ''}><span><span class="option-title">${t}</span><span class="option-desc">${d}</span></span></label>`).join('')}
        </div></fieldset>
        <label class="check top"><input type="checkbox" name="bloquear" value="1"${anterior.bloquear === false ? '' : ' checked'}>
          <span>Tirar o recurso das reservas até o conserto<br><span class="hint">Ele aparece como “Em manutenção” e ninguém consegue reservar.</span></span></label>`,
      botoes: [{ texto: 'Voltar', valor: false, classe: 'btn-secondary' }, { texto: 'Abrir chamado', valor: true, classe: 'btn-primary', submit: true, foco: true }]
    });
    if (res.valor !== true) return;
    const d = { recursoId: res.dados.recursoId, descricao: res.dados.descricao, prioridade: res.dados.prioridade, bloquear: res.dados.bloquear === '1' };
    if (!d.recursoId) { await novoChamado({ ...d, campo: 'recurso', erro: 'Escolha o recurso com problema.' }); return; }
    const msg = V.descricaoChamado(d.descricao);
    if (msg) { await novoChamado({ ...d, campo: 'descricao', erro: msg }); return; }
    try {
      const c = await api.abrirChamado(d);
      ui.toast(`Chamado ${c.codigo} aberto${d.bloquear ? `; ${c.recurso.nome} está em manutenção` : ''}.`);
      status = 'abertos';
      marcarAba();
    } catch (err) {
      if (err.campo) { await novoChamado({ ...d, campo: err.campo, erro: err.message }); return; }
      ui.toast(err.message, 'erro');
    }
    carregar();
    ui.atualizarContadores();
  }
})();
