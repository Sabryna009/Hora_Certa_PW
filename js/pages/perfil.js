/* Página: Meu perfil (dados, foto, senha e pedido de acesso de gestor) */
(function () {
  'use strict';
  const { ui, auth, api, utils: U, validators: V } = HC;
  let usuario = auth.exigirLogin();
  if (!usuario) return;
  ui.montarLayout(usuario);

  // ---------- Cabeçalho ----------
  function renderCabecalho() {
    U.qs('#nome-titulo').textContent = usuario.nome;
    const desde = usuario.criadoEm ? new Date(usuario.criadoEm) : null;
    U.qs('#perfil-badges').innerHTML =
      ui.badgePerfil(usuario.perfil) +
      `<span class="small muted">${U.esc(U.VINCULOS[usuario.vinculo] || '')}${desde ? ` · conta criada em ${U.pad(desde.getMonth() + 1)}/${desde.getFullYear()}` : ''}</span>`;
    // Atualiza nome, foto e iniciais no menu
    U.qsa('.user-text strong').forEach((s) => { s.textContent = usuario.nome; });
    ui.atualizarAvatares(usuario);
    U.qs('#btn-remover-foto').hidden = !usuario.foto;
    U.qs('#btn-foto').textContent = usuario.foto ? 'Trocar foto' : 'Adicionar foto';
  }

  // ---------- Foto de perfil ----------
  const TIPOS_FOTO = ['image/jpeg', 'image/png', 'image/webp'];
  const MAX_MB = 5;
  const inputFoto = U.qs('#foto-input');
  const escolherFoto = () => inputFoto.click();
  U.qs('#btn-foto').addEventListener('click', escolherFoto);
  U.qs('#avatar-btn').addEventListener('click', escolherFoto);

  inputFoto.addEventListener('change', async () => {
    const arquivo = inputFoto.files[0];
    inputFoto.value = ''; // permite escolher o mesmo arquivo de novo
    if (!arquivo) return;
    if (!TIPOS_FOTO.includes(arquivo.type)) { ui.toast('Formato não aceito. Use uma imagem JPG, PNG ou WEBP.', 'erro'); return; }
    if (arquivo.size > MAX_MB * 1024 * 1024) { ui.toast(`A imagem tem mais de ${MAX_MB} MB. Escolha um arquivo menor.`, 'erro'); return; }
    let foto;
    try { foto = await recortarQuadrado(arquivo, 256); }
    catch (e) { ui.toast(e.message, 'erro'); return; }

    const r = await ui.abrirModal({
      titulo: 'Usar esta foto?',
      corpo: `<div class="foto-previa"><img src="${foto}" alt="Prévia da nova foto de perfil"></div>
        <p class="hint center">A foto é cortada em quadrado, pelo centro, e aparece redonda no sistema.</p>`,
      botoes: [
        { texto: 'Escolher outra', valor: 'outra', classe: 'btn-secondary' },
        { texto: 'Salvar foto', valor: 'salvar', classe: 'btn-primary', foco: true }
      ]
    });
    if (r.valor === 'outra') { escolherFoto(); return; }
    if (r.valor !== 'salvar') return;
    try {
      usuario = await api.atualizarFoto(foto);
      auth.atualizarUsuario(usuario);
      renderCabecalho();
      ui.toast('Foto de perfil atualizada.');
    } catch (err) {
      ui.toast(err.message, 'erro');
    }
  });

  U.qs('#btn-remover-foto').addEventListener('click', async () => {
    const ok = await ui.confirmar({ titulo: 'Remover a foto de perfil?', mensagem: 'No lugar dela vão aparecer as iniciais do seu nome.', sim: 'Remover foto', perigo: true });
    if (!ok) return;
    try {
      usuario = await api.removerFoto();
      auth.atualizarUsuario(usuario);
      renderCabecalho();
      U.qs('#btn-foto').focus();
      ui.toast('Foto removida.');
    } catch (err) {
      ui.toast(err.message, 'erro');
    }
  });

  /** Abre a imagem, corta um quadrado no centro e reduz para tam×tam (JPEG leve). */
  function recortarQuadrado(arquivo, tam) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(arquivo);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        const lado = Math.min(img.naturalWidth, img.naturalHeight);
        if (lado < 64) { reject(new Error('A imagem é muito pequena. Use uma foto com pelo menos 64 × 64 pixels.')); return; }
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = tam;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, tam, tam);
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, (img.naturalWidth - lado) / 2, (img.naturalHeight - lado) / 2, lado, lado, 0, 0, tam, tam);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Não foi possível abrir esta imagem. Tente outro arquivo.')); };
      img.src = url;
    });
  }

  // ---------- Dados pessoais ----------
  const formDados = U.qs('#form-dados');
  const nome = U.qs('#nome'), vinculo = U.qs('#vinculo');
  function preencher() {
    nome.value = usuario.nome;
    U.qs('#email').value = usuario.email;
    U.qs('#matricula').value = usuario.matricula;
    // A lista só tem Discente e Docente: ninguém vira "Técnico administrativo" pelo perfil.
    // Quem se cadastrou como técnico administrativo vê o vínculo travado, como o SIAPE.
    const ehTecnicoAdm = usuario.vinculo === 'tecnico';
    if (ehTecnicoAdm && !vinculo.querySelector('option[value="tecnico"]')) {
      vinculo.insertAdjacentHTML('beforeend', '<option value="tecnico">Técnico administrativo</option>');
    }
    vinculo.value = usuario.vinculo;
    vinculo.disabled = ehTecnicoAdm;
    U.qs('#h-vinc').hidden = !ehTecnicoAdm;
  }
  nome.addEventListener('input', () => { if (nome.classList.contains('is-invalid')) ui.validarCampo(nome, V.nome(nome.value)); });
  formDados.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!ui.validarCampo(nome, V.nome(nome.value))) { nome.focus(); return; }
    const botao = formDados.querySelector('[type=submit]');
    ui.carregando(botao, true);
    try {
      usuario = await api.atualizarPerfil({ nome: nome.value, vinculo: vinculo.value });
      auth.atualizarUsuario(usuario);
      renderCabecalho();
      renderGestor();
      ui.toast('Dados atualizados.');
    } catch (err) {
      if (err.campo === 'nome') ui.setErro(nome, err.message);
      else ui.toast(err.message, 'erro');
    } finally {
      ui.carregando(botao, false);
    }
  });

  // ---------- Senha ----------
  const formSenha = U.qs('#form-senha');
  const atual = U.qs('#atual'), nova = U.qs('#senha'), confirmar = U.qs('#confirmar');
  const regras = U.qs('#regras');
  const atualizarRegras = () => ui.atualizarRegrasSenha(regras, nova.value, confirmar.value);
  [atual, nova, confirmar].forEach((i) => i.addEventListener('input', () => { ui.limparErro(i); atualizarRegras(); }));
  formSenha.addEventListener('submit', async (e) => {
    e.preventDefault();
    const ok = [
      ui.validarCampo(atual, atual.value ? '' : 'Informe sua senha atual.'),
      ui.validarCampo(nova, V.senha(nova.value) || (nova.value && nova.value === atual.value ? 'A nova senha precisa ser diferente da atual.' : '')),
      ui.validarCampo(confirmar, V.confirmarSenha(nova.value, confirmar.value))
    ];
    const primeiro = [atual, nova, confirmar][ok.indexOf(false)];
    if (primeiro) { primeiro.focus(); return; }
    const botao = formSenha.querySelector('[type=submit]');
    ui.carregando(botao, true);
    try {
      await api.alterarSenha(atual.value, nova.value);
      formSenha.reset();
      atualizarRegras();
      ui.toast('Senha alterada com sucesso.');
    } catch (err) {
      const alvo = err.campo === 'atual' ? atual : err.campo === 'nova' ? nova : null;
      if (alvo) { ui.setErro(alvo, err.message); alvo.focus(); } else ui.toast(err.message, 'erro');
    } finally {
      ui.carregando(botao, false);
    }
  });

  // ---------- Acesso da equipe (técnico ou gestor) ----------
  function renderGestor() {
    const sec = U.qs('#secao-gestor');
    const titulo = '<h2 id="t-gestor" class="section-title">Acesso da equipe</h2>';
    const pedido = usuario.solicitacaoAcesso;
    const nomeTipo = (t) => (t === 'gestor' ? 'gestor' : 'técnico');
    let texto = '';
    let botoes = '';
    if (usuario.perfil === 'gestor') {
      texto = 'Você é <strong>gestor</strong>: aprova reservas, cadastra recursos, muda perfis e vê o atendimento.';
      botoes = '<a class="btn btn-secondary" href="gestor-painel.html">Ir para o painel do gestor</a>';
    } else if (pedido) {
      texto = `Seu pedido de acesso de <strong>${nomeTipo(pedido)}</strong> foi enviado ${U.esc(ui.haQuanto(usuario.solicitadoEm || ''))}. Assim que um gestor aprovar, as novas telas aparecem no menu.`;
      botoes = '<span class="badge badge-info">Aguardando aprovação</span><button type="button" class="btn btn-ghost btn-sm" id="cancelar-pedido">Cancelar pedido</button>';
    } else if (usuario.vinculo === 'discente') {
      texto = 'Acessos da equipe são para docentes e técnicos administrativos que cuidam de salas e equipamentos.';
    } else {
      if (usuario.perfil === 'tecnico') {
        texto = 'Você é <strong>técnico</strong>: registra entregas e devoluções e cuida dos chamados de manutenção.';
        botoes = '<a class="btn btn-secondary" href="tecnico-agenda.html">Ir para a Agenda do dia</a>';
      } else {
        texto = usuario.vinculo === 'tecnico'
          ? 'Técnicos podem pedir acesso às telas de <strong>atendimento</strong> (entregas, devoluções e manutenção) ou de <strong>gestor</strong>.'
          : 'Docentes podem pedir acesso de <strong>gestor</strong> para aprovar reservas e cadastrar recursos.';
        if (usuario.vinculo === 'tecnico') botoes += '<button type="button" class="btn btn-secondary" data-pedir="tecnico">Pedir acesso de técnico</button>';
      }
      botoes += '<button type="button" class="btn btn-secondary" data-pedir="gestor">Pedir acesso de gestor</button>';
    }
    sec.innerHTML = `<div class="card-head"><div class="stack tight">${titulo}<p class="hint">${texto}</p></div><div class="badges">${botoes}</div></div>`;

    U.qsa('[data-pedir]', sec).forEach((b) => b.addEventListener('click', async () => {
      const tipo = b.dataset.pedir;
      const ok = await ui.confirmar({
        titulo: `Pedir acesso de ${nomeTipo(tipo)}?`,
        mensagem: tipo === 'gestor'
          ? 'Um gestor vai analisar o seu pedido. Com o acesso, você poderá aprovar reservas, cadastrar recursos e cancelar reservas de outras pessoas.'
          : 'Um gestor vai analisar o seu pedido. Com o acesso, você verá a Agenda do dia (entregas e devoluções) e os chamados de manutenção.',
        sim: 'Enviar pedido'
      });
      if (!ok) return;
      ui.carregando(b, true);
      try {
        usuario = await api.solicitarAcesso(tipo);
        auth.atualizarUsuario(usuario);
        renderGestor();
        ui.toast('Pedido enviado.');
      } catch (err) {
        ui.carregando(b, false);
        ui.toast(err.message, 'erro');
      }
    }));
    const cancelar = U.qs('#cancelar-pedido');
    if (cancelar) cancelar.addEventListener('click', async () => {
      try {
        usuario = await api.cancelarSolicitacaoAcesso();
        auth.atualizarUsuario(usuario);
        renderGestor();
        ui.toast('Pedido cancelado.');
      } catch (err) { ui.toast(err.message, 'erro'); }
    });
  }

  preencher();
  renderCabecalho();
  renderGestor();
})();