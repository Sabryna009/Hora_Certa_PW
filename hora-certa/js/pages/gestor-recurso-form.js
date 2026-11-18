/* Página: Cadastrar / editar recurso (gestor) */
(function () {
  'use strict';
  const { ui, auth, api, utils: U, validators: V } = HC;
  const usuario = auth.exigirLogin({ perfil: 'gestor' });
  if (!usuario) return;
  ui.montarLayout(usuario);

  const id = U.param('id');
  const form = U.qs('#form-recurso');
  const campos = {
    nome: U.qs('#nome'), patrimonio: U.qs('#patrimonio'), local: U.qs('#local'),
    capacidade: U.qs('#capacidade'), descricao: U.qs('#descricao')
  };
  const botao = form.querySelector('[type=submit]');
  const radio = (nome) => (form.querySelector(`[name=${nome}]:checked`) || {}).value;
  let original = null;
  let resumo = { total: 0, futuras: 0 };
  let alterado = false;

  ui.contador(campos.descricao, U.qs('#cont-desc'), 300);
  campos.patrimonio.addEventListener('input', () => {
    const pos = campos.patrimonio.selectionStart;
    campos.patrimonio.value = campos.patrimonio.value.toUpperCase();
    campos.patrimonio.setSelectionRange(pos, pos);
  });
  form.addEventListener('input', () => { alterado = true; renderPrevia(); });
  form.addEventListener('change', () => { alterado = true; ajustarCapacidade(); renderPrevia(); });
  Object.values(campos).forEach((el) => el.addEventListener('input', () => ui.limparErro(el)));
  window.addEventListener('beforeunload', (e) => { if (alterado) { e.preventDefault(); e.returnValue = ''; } });

  function ajustarCapacidade() {
    const sala = radio('categoria') === 'sala';
    campos.capacidade.disabled = !sala;
    if (!sala) { campos.capacidade.value = ''; ui.limparErro(campos.capacidade); }
    U.qs('label[for=capacidade]').innerHTML = `Capacidade (pessoas)${sala ? ' <span class="req">*</span>' : ''}`;
    U.qs('#h-cap').textContent = sala ? 'Quantas pessoas cabem na sala.' : 'Só é preciso para salas.';
  }

  function dados() {
    return {
      nome: campos.nome.value, categoria: radio('categoria'), patrimonio: campos.patrimonio.value,
      local: campos.local.value, capacidade: campos.capacidade.value === '' ? null : Number(campos.capacidade.value),
      descricao: campos.descricao.value, status: radio('status')
    };
  }

  function renderPrevia() {
    const d = dados();
    const nome = d.nome.trim() || 'Nome do recurso';
    const meta = d.categoria === 'sala'
      ? `${d.local.trim() || 'Local'}${d.capacidade ? ` · ${d.capacidade} lugares` : ''}`
      : `${d.patrimonio.trim().toUpperCase() || 'PATRIMÔNIO'} · ${d.local.trim() || 'Local'}`;
    let faixa = '', acoes = '<span class="btn btn-secondary btn-sm">Ver agenda</span><span class="btn btn-primary btn-sm">Reservar</span>';
    if (d.status === 'manutencao') {
      faixa = `<div class="avail avail-maint">${ui.icone('alert', 18, 2.4)}Em manutenção · não pode ser reservado</div>`;
      acoes = '<span class="btn btn-secondary btn-sm">Ver detalhes</span><span class="btn btn-sm" aria-disabled="true">Indisponível</span>';
    } else if (d.status === 'inativo') {
      faixa = `<div class="avail avail-maint">${ui.icone('info', 18, 2.4)}Inativo · não aparece para os usuários</div>`;
      acoes = '';
    } else {
      faixa = `<div class="avail avail-free">${ui.icone('check', 18, 2.6)}Disponível para reserva</div>`;
    }
    U.qs('#previa').innerHTML = `<article class="card res-card" aria-label="Prévia">
      <div class="res-card-head"><div><h2>${U.esc(nome)}</h2><span class="meta">${U.esc(meta)}</span></div>${ui.tagCategoria(d.categoria)}</div>
      ${faixa}${acoes ? `<div class="card-actions">${acoes}</div>` : ''}</article>`;
  }

  async function iniciar() {
    if (id) {
      U.qs('#titulo').textContent = 'Editar recurso';
      U.qs('#bc-atual').textContent = 'Editar recurso';
      document.title = 'Editar recurso — Hora Certa';
      form.setAttribute('aria-busy', 'true');
      try {
        [original, resumo] = await Promise.all([api.obterRecurso(id), api.resumoRecurso(id)]);
      } catch (e) {
        if (HC.tratarErroApi(e)) return;
        form.hidden = true;
        ui.alerta('#form-alerta', 'erro', `${U.esc(e.message)} <a href="gestor-recursos.html">Voltar para a lista</a>.`, { html: true });
        return;
      } finally {
        form.removeAttribute('aria-busy');
      }
      campos.nome.value = original.nome;
      campos.patrimonio.value = original.patrimonio;
      campos.local.value = original.local;
      campos.capacidade.value = original.capacidade || '';
      campos.descricao.value = original.descricao || '';
      campos.descricao.dispatchEvent(new Event('input'));
      form.querySelector(`[name=categoria][value=${original.categoria}]`).checked = true;
      form.querySelector(`[name=status][value=${original.status}]`).checked = true;
      U.qs('#bc-atual').textContent = original.nome;
      if (resumo.futuras) {
        ui.alerta('#form-alerta', 'info', `Este recurso tem ${resumo.futuras} reserva(s) futura(s). Se ele for inativado, essas reservas serão canceladas.`);
      }
    }
    ajustarCapacidade();
    renderPrevia();
    alterado = false;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    ui.alerta('#form-alerta', null);
    ui.limparErros(form);
    const d = dados();
    const { erros } = V.recurso(d);
    const ordem = ['categoria', 'nome', 'patrimonio', 'local', 'capacidade', 'descricao', 'status'];
    let primeiro = null;
    ordem.forEach((c) => {
      if (!erros[c]) return;
      const el = campos[c] || form.querySelector(`[name=${c}]`);
      ui.setErro(el, erros[c]);
      if (!primeiro) primeiro = el;
    });
    if (primeiro) { primeiro.focus(); return; }

    if (original && d.status === 'inativo' && original.status !== 'inativo' && resumo.futuras) {
      const ok = await ui.confirmar({
        titulo: 'Inativar este recurso?',
        mensagem: `As ${resumo.futuras} reserva(s) futura(s) serão canceladas e o recurso deixará de aparecer na busca.`,
        sim: 'Inativar e salvar', perigo: true
      });
      if (!ok) return;
    }

    ui.carregando(botao, true);
    try {
      const salvo = original ? await api.atualizarRecurso(original.id, d) : await api.criarRecurso(d);
      alterado = false;
      ui.flash(original
        ? `${salvo.nome} foi atualizado.${salvo.canceladas ? ` ${salvo.canceladas} reserva(s) futura(s) cancelada(s).` : ''}`
        : `${salvo.nome} foi cadastrado.`);
      location.href = 'gestor-recursos.html';
    } catch (err) {
      ui.carregando(botao, false);
      if (HC.tratarErroApi(err)) return;
      const el = err.campo && (campos[err.campo] || form.querySelector(`[name=${err.campo}]`));
      if (el) { ui.setErro(el, err.message); el.focus(); }
      else ui.alerta('#form-alerta', 'erro', err.message, { rolar: true });
    }
  });

  iniciar();
})();
