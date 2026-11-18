/* Página: Gerenciar recursos (lista com editar, inativar, reativar e excluir) */
(function () {
  'use strict';
  const { ui, auth, api, utils: U } = HC;
  const usuario = auth.exigirLogin({ perfil: 'gestor' });
  if (!usuario) return;
  ui.montarLayout(usuario);

  const POR_PAGINA = 10;
  const f = { busca: U.qs('#busca'), categoria: U.qs('#categoria'), status: U.qs('#status') };
  const lista = U.qs('#lista');
  const p = new URLSearchParams(location.search);
  f.busca.value = p.get('busca') || '';
  if (['sala', 'equipamento'].includes(p.get('categoria'))) f.categoria.value = p.get('categoria');
  if (['disponivel', 'manutencao', 'inativo'].includes(p.get('status'))) f.status.value = p.get('status');
  let itens = [];
  let pagina = 1;

  U.qs('#filtros').addEventListener('submit', (e) => { e.preventDefault(); pagina = 1; carregar(); });
  f.busca.addEventListener('input', U.debounce(() => { pagina = 1; carregar(); }, 300));
  [f.categoria, f.status].forEach((s) => s.addEventListener('change', () => { pagina = 1; carregar(); }));
  lista.addEventListener('click', acao);

  carregar();

  async function carregar() {
    U.setParams({ busca: f.busca.value.trim(), categoria: f.categoria.value, status: f.status.value });
    try {
      itens = await api.listarRecursos({ busca: f.busca.value.trim(), categoria: f.categoria.value, status: f.status.value, incluirInativos: true });
      render();
    } catch (e) {
      if (HC.tratarErroApi(e)) return;
      lista.innerHTML = ui.erroHTML(e);
    }
  }

  function render() {
    const pg = ui.paginar(itens, pagina, POR_PAGINA);
    pagina = pg.pagina;
    U.qs('#faixa').textContent = itens.length ? `Mostrando ${pg.de}–${pg.ate} de ${pg.total} recursos` : '';
    if (!itens.length) {
      lista.innerHTML = `<div class="card">${ui.vazio('Nenhum recurso encontrado.', 'Mude os filtros ou cadastre um novo recurso.', '<a class="btn btn-primary" href="gestor-recurso-form.html">Cadastrar recurso</a>')}</div>`;
    } else {
      lista.innerHTML = `<div class="table-wrap"><table>
        <caption class="sr-only">Recursos cadastrados</caption>
        <thead><tr><th scope="col">Recurso</th><th scope="col">Categoria</th><th scope="col">Patrimônio / ID</th><th scope="col">Local</th><th scope="col">Status</th><th scope="col" class="td-actions">Ações</th></tr></thead>
        <tbody>${pg.itens.map(linha).join('')}</tbody></table></div>`;
    }
    ui.renderPaginacao(U.qs('#paginacao'), pg, (n) => { pagina = n; render(); });
  }

  function linha(r) {
    const nome = U.esc(r.nome);
    const id = U.esc(r.id);
    const acoes = r.status === 'inativo'
      ? `<button type="button" class="btn btn-secondary btn-sm" data-acao="reativar" data-id="${id}" aria-label="Reativar ${nome}">Reativar</button>
         <button type="button" class="btn btn-danger-outline btn-sm" data-acao="remover" data-id="${id}" aria-label="Excluir ${nome}">Excluir</button>`
      : `<button type="button" class="btn btn-danger-outline btn-sm" data-acao="remover" data-id="${id}" aria-label="Inativar ou excluir ${nome}">Inativar / excluir</button>`;
    return `<tr>
      <td><a href="recurso.html?id=${encodeURIComponent(r.id)}" class="strong">${nome}</a>${r.categoria === 'sala' ? `<br><span class="small muted">${r.capacidade} lugares</span>` : ''}</td>
      <td>${ui.tagCategoria(r.categoria)}</td>
      <td class="mono">${U.esc(r.patrimonio)}</td>
      <td>${U.esc(r.local)}</td>
      <td>${ui.badgeStatus(r.status)}</td>
      <td class="td-actions"><a class="btn btn-secondary btn-sm" href="gestor-recurso-form.html?id=${encodeURIComponent(r.id)}" aria-label="Editar ${nome}">Editar</a>${acoes}</td>
    </tr>`;
  }

  async function acao(e) {
    const b = e.target.closest('[data-acao]');
    if (!b) return;
    const r = itens.find((x) => x.id === b.dataset.id);
    if (!r) return;
    if (b.dataset.acao === 'reativar') {
      ui.carregando(b, true);
      try { await api.alterarStatusRecurso(r.id, 'disponivel'); ui.toast(`${r.nome} voltou a aceitar reservas.`); carregar(); }
      catch (err) { ui.carregando(b, false); ui.toast(err.message, 'erro'); }
      return;
    }
    // Inativar ou excluir: busca quantas reservas o recurso tem antes de abrir o modal
    ui.carregando(b, true);
    let resumo;
    try { resumo = await api.resumoRecurso(r.id); }
    catch (err) { ui.toast(err.message, 'erro'); return; }
    finally { ui.carregando(b, false); }
    await modalRemover(r, resumo);
  }

  async function modalRemover(r, resumo) {
    const podeInativar = r.status !== 'inativo';
    const podeExcluir = resumo.total === 0;
    if (!podeInativar && !podeExcluir) {
      await ui.abrirModal({
        titulo: `Não é possível excluir ${r.nome}`,
        corpo: `<p class="modal-text">Este recurso tem ${resumo.total} reserva(s) no histórico. Para manter o registro de quem usou, ele fica apenas inativo.</p>`,
        botoes: [{ texto: 'Entendi', valor: null, classe: 'btn-primary', foco: true }]
      });
      return;
    }
    const aviso = resumo.total
      ? `<div class="alert alert-warning">${ui.icone('alert', 20)}<span>Este recurso tem <strong>${resumo.futuras} reserva(s) futura(s)</strong> e <strong>${resumo.total} no total</strong>.</span></div>` : '';
    const corpo = `<p class="small muted">${U.esc(r.patrimonio)} · ${U.esc(U.CATEGORIAS[r.categoria])}</p>${aviso}
      <fieldset><legend>O que você quer fazer?</legend><div class="option-cards vertical">
        ${podeInativar ? `<label class="option-card"><input type="radio" name="acao" value="inativar" checked>
          <span><span class="option-title">Inativar (recomendado)</span><span class="option-desc">Some da busca e não aceita novas reservas. O histórico é mantido e você pode reativar depois.${resumo.futuras ? ` As ${resumo.futuras} reserva(s) futura(s) serão canceladas.` : ''}</span></span></label>` : ''}
        <label class="option-card"><input type="radio" name="acao" value="excluir"${podeExcluir ? (podeInativar ? '' : ' checked') : ' disabled'}>
          <span><span class="option-title">Excluir permanentemente</span><span class="option-desc">${podeExcluir ? 'Apaga o recurso de vez. Não pode ser desfeito.' : 'Indisponível: só é possível excluir recursos sem nenhuma reserva registrada.'}</span></span></label>
      </div></fieldset>`;
    const res = await ui.abrirModal({
      titulo: `Remover ${r.nome}?`,
      corpo,
      botoes: [
        { texto: 'Voltar', valor: false, classe: 'btn-secondary', foco: true },
        { texto: 'Confirmar', valor: true, classe: 'btn-danger', submit: true }
      ]
    });
    if (res.valor !== true) return;
    try {
      if (res.dados.acao === 'excluir') {
        await api.excluirRecurso(r.id);
        ui.toast(`${r.nome} foi excluído.`);
      } else {
        const out = await api.alterarStatusRecurso(r.id, 'inativo');
        ui.toast(`${r.nome} foi inativado.${out.canceladas ? ` ${out.canceladas} reserva(s) futura(s) cancelada(s).` : ''}`);
      }
      carregar();
    } catch (err) {
      ui.toast(err.message, 'erro');
    }
  }
})();
