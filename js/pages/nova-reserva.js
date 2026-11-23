/* Página: Nova reserva
   Mostra a ocupação do dia, avisa conflitos na hora e sugere horários livres.
   A confirmação final é sempre checada de novo pela API (regra de conflito). */
(function () {
  'use strict';
  const { ui, auth, api, utils: U, config: cfg, validators: V } = HC;
  const usuario = auth.exigirLogin();
  if (!usuario) return;
  ui.montarLayout(usuario);

  const abre = cfg.HORA_ABERTURA * 60, fecha = cfg.HORA_FECHAMENTO * 60, passo = cfg.PASSO_MIN;
  const form = U.qs('#form-reserva');
  const f = { recurso: U.qs('#recurso'), data: U.qs('#data'), inicio: U.qs('#inicio'), fim: U.qs('#fim'), finalidade: U.qs('#finalidade') };
  const botao = U.qs('#btn-confirmar');
  // Usuário comum: a reserva vira um pedido que o gestor aprova. Gestor: já sai aprovada.
  const precisaAprovar = cfg.EXIGIR_APROVACAO && usuario.perfil !== 'gestor';
  if (precisaAprovar) {
    botao.textContent = 'Enviar pedido de reserva';
    U.qs('.page-sub').textContent = 'Escolha o recurso, o dia e o horário. Depois de enviar, um gestor analisa o seu pedido.';
  }
  const p = new URLSearchParams(location.search);

  let recursos = [];
  let ocupacao = [];
  let carregandoOcup = false;
  let pedido = 0;

  // ---- Valores iniciais ----
  const slot = U.proximoSlot(120);
  f.data.min = U.hojeISO();
  f.data.max = U.toISO(U.addDays(new Date(), cfg.ANTECEDENCIA_MAX_DIAS));
  const dataParam = p.get('data');
  f.data.value = U.isISODate(dataParam) && dataParam >= U.hojeISO() ? dataParam : slot.data;
  let ini = p.get('inicio'), fim = p.get('fim');
  if (!U.isHora(ini) || !U.isHora(fim)) {
    if (f.data.value === slot.data) { ini = slot.inicio; fim = slot.fim; }
    else { ini = U.hhmm(Math.max(abre, 8 * 60)); fim = U.hhmm(Math.min(U.min(ini) + 120, fecha)); }
  }
  ui.preencherHorarios(f.inicio, abre, fecha - passo, ini);
  ui.preencherHorarios(f.fim, abre + passo, fecha, fim);
  let duracao = Math.max(passo, U.min(f.fim.value) - U.min(f.inicio.value));
  ui.contador(f.finalidade, U.qs('#cont-fin'), 200);

  // Escala da linha do tempo
  const horas = cfg.HORA_FECHAMENTO - cfg.HORA_ABERTURA;
  const passoEscala = [3, 2, 4, 5, 1].find((s) => horas % s === 0 && horas / s <= 8) || 1;
  let escala = '';
  for (let h = cfg.HORA_ABERTURA; h <= cfg.HORA_FECHAMENTO; h += passoEscala) escala += `<span>${String(h).padStart(2, '0')}h</span>`;
  U.qs('#escala').innerHTML = escala;
  U.qs('#faixa-horario').textContent = `${U.hhmm(abre)} às ${U.hhmm(fecha)}`;

  // ---- Eventos ----
  f.recurso.addEventListener('change', () => {
    ui.alerta('#form-alerta', null);
    ui.limparErro(f.recurso);
    U.qs('#btn-voltar').href = f.recurso.value ? `recurso.html?id=${encodeURIComponent(f.recurso.value)}` : 'recursos.html';
    carregarOcupacao();
  });
  f.data.addEventListener('change', carregarOcupacao);
  f.inicio.addEventListener('change', () => {
    // Mantém a duração escolhida ao mudar o início
    f.fim.value = U.hhmm(Math.min(U.min(f.inicio.value) + duracao, fecha));
    atualizar();
  });
  f.fim.addEventListener('change', () => {
    const d = U.min(f.fim.value) - U.min(f.inicio.value);
    if (d > 0) duracao = d;
    atualizar();
  });
  f.finalidade.addEventListener('input', () => {
    if (f.finalidade.classList.contains('is-invalid')) ui.validarCampo(f.finalidade, V.finalidade(f.finalidade.value));
  });
  U.qs('#sugestoes').addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const a = Number(b.dataset.a), z = Number(b.dataset.b);
    const d = Math.max(cfg.DURACAO_MIN_MIN, Math.min(duracao, cfg.DURACAO_MAX_MIN));
    f.inicio.value = U.hhmm(a);
    f.fim.value = U.hhmm(Math.min(z, a + d));
    atualizar();
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    ui.alerta('#form-alerta', null);
    if (!f.recurso.value) { ui.setErro(f.recurso, 'Escolha o recurso que deseja reservar.'); f.recurso.focus(); return; }
    const { dados, regra, conflito } = estado();
    if (regra) { f[regra.campo].focus(); return; }
    if (conflito) { f.inicio.focus(); return; }
    if (!ui.validarCampo(f.finalidade, V.finalidade(f.finalidade.value))) { f.finalidade.focus(); return; }

    ui.carregando(botao, true);
    try {
      const r = await api.criarReserva({ recursoId: f.recurso.value, ...dados, finalidade: f.finalidade.value.trim() });
      location.href = `reserva-confirmada.html?id=${encodeURIComponent(r.id)}`;
    } catch (err) {
      ui.carregando(botao, false);
      if (HC.tratarErroApi(err)) return;
      if (err.status === 409 && err.campo === 'horario') {
        ui.alerta('#form-alerta', 'erro', err.message + ' Escolha um dos horários livres abaixo.', { titulo: 'Esse horário já está reservado', rolar: true });
        await carregarOcupacao();
        return;
      }
      const alvo = f[err.campo];
      if (alvo) { ui.setErro(alvo, err.message); alvo.focus(); }
      else ui.alerta('#form-alerta', 'erro', err.message, { rolar: true });
    }
  });

  iniciar();

  // ---- Funções ----
  async function iniciar() {
    try {
      recursos = await api.listarRecursos({});
    } catch (e) {
      if (HC.tratarErroApi(e)) return;
      ui.alerta('#form-alerta', 'erro', e.message);
      return;
    }
    const disponiveis = recursos.filter((r) => r.status === 'disponivel');
    const grupos = [['sala', 'Salas'], ['equipamento', 'Equipamentos']];
    f.recurso.innerHTML = '<option value="">Escolha um recurso</option>' + grupos.map(([cat, rotulo]) => {
      const itens = disponiveis.filter((r) => r.categoria === cat);
      if (!itens.length) return '';
      return `<optgroup label="${rotulo}">${itens.map((r) => `<option value="${U.esc(r.id)}">${U.esc(r.nome)} · ${U.esc(cat === 'sala' ? `${r.capacidade} lugares` : r.patrimonio)}</option>`).join('')}</optgroup>`;
    }).join('');
    const pedidoRecurso = p.get('recurso');
    if (pedidoRecurso) {
      const r = recursos.find((x) => x.id === pedidoRecurso);
      if (r && r.status === 'disponivel') {
        f.recurso.value = r.id;
        U.qs('#btn-voltar').href = `recurso.html?id=${encodeURIComponent(r.id)}`;
      } else if (r && r.status === 'manutencao') {
        ui.alerta('#form-alerta', 'aviso', `${r.nome} está em manutenção e não pode ser reservado agora. Escolha outro recurso.`);
      }
    }
    await carregarOcupacao();
  }

  async function carregarOcupacao() {
    ocupacao = [];
    if (!f.recurso.value || !U.isISODate(f.data.value)) { carregandoOcup = false; atualizar(); return; }
    const meu = ++pedido;
    carregandoOcup = true;
    atualizar();
    try {
      const o = await api.ocupacao(f.recurso.value, f.data.value);
      if (meu !== pedido) return;
      ocupacao = o;
    } catch (e) {
      if (meu !== pedido) return;
      if (HC.tratarErroApi(e)) return;
      ui.toast(e.message, 'erro');
    }
    carregandoOcup = false;
    atualizar();
  }

  function estado() {
    const dados = { data: f.data.value, inicio: f.inicio.value, fim: f.fim.value };
    const regra = V.reserva(dados);
    let conflito = null;
    if (!regra && f.recurso.value) {
      const i = U.min(dados.inicio), z = U.min(dados.fim);
      conflito = ocupacao.find((o) => i < U.min(o.fim) && U.min(o.inicio) < z) || null;
    }
    return { dados, regra, conflito };
  }

  function atualizar() {
    const { dados, regra, conflito } = estado();
    [f.data, f.inicio, f.fim].forEach(ui.limparErro);
    if (regra) ui.setErro(f[regra.campo], regra.mensagem);
    else if (conflito) ui.setErro(f.fim, `Conflita com ${conflito.pendente ? 'um pedido aguardando aprovação' : 'uma reserva existente'} (${conflito.inicio} – ${conflito.fim}).`);
    renderLinhaDoTempo(dados, conflito);
    renderSugestoes(dados, conflito);
    renderResumo(dados, regra, conflito);
    botao.disabled = !!conflito || carregandoOcup;
  }

  const pct = (m) => `${(((m - abre) / (fecha - abre)) * 100).toFixed(3)}%`;
  const larg = (a, b) => `${(((b - a) / (fecha - abre)) * 100).toFixed(3)}%`;

  function renderLinhaDoTempo(dados, conflito) {
    const tl = U.qs('#timeline');
    U.qs('#t-ocupacao').textContent = U.isISODate(dados.data)
      ? `Ocupação em ${U.diaSemanaCurto(dados.data).toLowerCase()}, ${U.dataCurta(dados.data)}` : 'Ocupação do dia';
    if (!f.recurso.value) { tl.innerHTML = ''; tl.setAttribute('aria-label', 'Escolha um recurso para ver a ocupação do dia.'); return; }
    let html = '';
    if (dados.data === U.hojeISO()) {
      const a = Math.min(Math.max(U.agoraMin(), abre), fecha);
      if (a > abre) html += `<div class="tl-past" style="width:${larg(abre, a)}"></div>`;
    }
    ocupacao.forEach((o) => {
      const a = U.min(o.inicio), b = U.min(o.fim);
      html += `<div class="tl-busy${o.minha ? ' mine' : ''}${o.pendente ? ' pend' : ''}" style="left:${pct(a)};width:${larg(a, b)}" title="${o.minha ? 'Sua reserva' : o.pendente ? 'Pedido aguardando aprovação' : 'Reservado'} ${o.inicio} – ${o.fim}"></div>`;
    });
    const i = U.min(dados.inicio), z = U.min(dados.fim);
    if (U.isHora(dados.inicio) && U.isHora(dados.fim) && z > i) {
      html += `<div class="tl-sel${conflito ? ' conflict' : ''}" style="left:${pct(i)};width:${larg(i, Math.min(z, fecha))}"></div>`;
    }
    tl.innerHTML = html;
    const ocupTxt = ocupacao.length ? `Ocupado: ${ocupacao.map((o) => `${o.inicio} às ${o.fim}`).join(', ')}.` : 'Nenhuma reserva neste dia.';
    tl.setAttribute('aria-label', `${ocupTxt} Horário escolhido: ${dados.inicio} às ${dados.fim}${conflito ? ', em conflito' : ''}.`);
  }

  /** Intervalos livres do dia (respeitando o horário atual, se for hoje). */
  function lacunas(data) {
    let t = abre;
    if (data === U.hojeISO()) t = Math.max(abre, Math.ceil((U.agoraMin() + 1) / passo) * passo);
    const ocup = ocupacao.map((o) => [U.min(o.inicio), U.min(o.fim)]).sort((a, b) => a[0] - b[0]);
    const res = [];
    ocup.forEach(([a, b]) => { if (a > t) res.push([t, a]); t = Math.max(t, b); });
    if (t < fecha) res.push([t, fecha]);
    return res.filter(([a, b]) => b - a >= cfg.DURACAO_MIN_MIN);
  }

  function renderSugestoes(dados, conflito) {
    const box = U.qs('#sugestoes-box'), el = U.qs('#sugestoes');
    const regraData = V.reserva({ data: dados.data, inicio: U.hhmm(fecha - passo), fim: U.hhmm(fecha) });
    if (!f.recurso.value || carregandoOcup || (regraData && regraData.campo === 'data')) { box.hidden = true; return; }
    box.hidden = false;
    const gaps = lacunas(dados.data);
    const outros = `<a class="chip chip-dashed" href="recursos.html?${new URLSearchParams({ data: dados.data, inicio: dados.inicio, fim: dados.fim, livres: '1' })}">Ver outros recursos livres às ${dados.inicio}</a>`;
    if (!gaps.length) {
      el.innerHTML = `<p class="hint">Não há horários livres neste dia.</p>${outros}`;
      return;
    }
    el.innerHTML = gaps.map(([a, b]) => `<button type="button" class="chip" data-a="${a}" data-b="${b}">${U.hhmm(a)} – ${U.hhmm(b)}</button>`).join('') + (conflito ? outros : '');
  }

  function renderResumo(dados, regra, conflito) {
    const r = recursos.find((x) => x.id === f.recurso.value);
    const dur = U.min(dados.fim) - U.min(dados.inicio);
    U.qs('#resumo').innerHTML = `
      <div><dt>Recurso</dt><dd>${r ? U.esc(r.nome) : '-'}</dd></div>
      ${r ? `<div><dt>${r.categoria === 'sala' ? 'Local' : 'Onde retirar'}</dt><dd>${U.esc(r.local)}</dd></div>` : ''}
      <div><dt>Data</dt><dd>${U.isISODate(dados.data) ? U.esc(U.dataLonga(dados.data)) : '-'}</dd></div>
      <div><dt>Horário</dt><dd>${dur > 0 ? `${dados.inicio} às ${dados.fim} (${U.duracaoTexto(dur)})` : '-'}</dd></div>
      <div><dt>Solicitante</dt><dd>${U.esc(usuario.nome)}</dd></div>`;
    let classe = 'status-neutral', ic = 'info', texto;
    if (!r) texto = 'Escolha um recurso para ver a disponibilidade.';
    else if (carregandoOcup) { texto = 'Verificando disponibilidade…'; ic = 'clock'; }
    else if (regra) { classe = 'status-err'; ic = 'error'; texto = regra.mensagem; }
    else if (conflito) { classe = 'status-err'; ic = 'x'; texto = `Conflito de horário: já existe ${conflito.pendente ? 'um pedido aguardando aprovação' : 'reserva'} das ${conflito.inicio} às ${conflito.fim}.`; }
    else { classe = 'status-ok'; ic = 'check'; texto = precisaAprovar ? 'Horário livre. Depois de enviar, um gestor aprova o pedido.' : 'Horário livre para reserva.'; }
    U.qs('#status').innerHTML = `<div class="status-box ${classe}">${ui.icone(ic, 20, 2.4)}<span>${U.esc(texto)}</span></div>`;
    U.qs('#resumo-card').classList.toggle('is-error', !!(r && (regra || conflito)));
  }
})();
