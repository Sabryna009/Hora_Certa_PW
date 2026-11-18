/* Página: Entrada do gestor (gestor-login.html)
   Só aceita contas com perfil de gestor e já abre o Painel do gestor. */
(function () {
  'use strict';
  const { ui, auth, api, validators: V, utils: U, config: cfg } = HC;
  ui.iniciarPagina();

  const form = U.qs('#form-login');
  const email = U.qs('#email');
  const senha = U.qs('#senha');
  const lembrar = U.qs('#lembrar');
  const botao = form.querySelector('[type=submit]');

  // Já está conectado?
  const atual = auth.sessao();
  if (atual) {
    const ehGestor = atual.usuario.perfil === 'gestor';
    const aviso = document.createElement('div');
    aviso.className = 'stack';
    aviso.innerHTML = ehGestor
      ? `<div class="alert alert-success" role="status">${ui.icone('check', 22, 2.4)}<div><strong>Você já está conectado como gestor</strong><span>${U.esc(atual.usuario.nome)} (${U.esc(atual.usuario.email)}).</span></div></div>
         <a class="btn btn-primary btn-lg btn-block" href="gestor-painel.html">Ir para o painel do gestor</a>
         <button type="button" class="btn btn-secondary btn-lg btn-block" data-trocar>Sair e entrar com outra conta</button>`
      : `<div class="alert alert-info" role="status">${ui.icone('info', 22)}<div><strong>Você está conectado como ${U.esc(ui.PERFIS[atual.usuario.perfil] || 'usuário')}</strong><span>${U.esc(atual.usuario.nome)}. Para usar a área do gestor, entre com uma conta de gestor.</span></div></div>
         <a class="btn btn-secondary btn-lg btn-block" href="${auth.paginaInicial(atual.usuario)}">Voltar para o sistema</a>
         <button type="button" class="btn btn-primary btn-lg btn-block" data-trocar>Sair e entrar como gestor</button>`;
    form.hidden = true;
    form.before(aviso);
    aviso.querySelector('[data-trocar]').addEventListener('click', () => {
      auth.limpar();
      aviso.remove();
      form.hidden = false;
      email.focus();
    });
  }

  email.addEventListener('blur', () => { if (email.value.trim()) ui.validarCampo(email, V.email(email.value)); });
  email.addEventListener('input', () => ui.limparErro(email));
  senha.addEventListener('input', () => ui.limparErro(senha));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    ui.alerta('#form-alerta', null);
    ui.limparErros(form);
    const invalidos = [];
    if (!ui.validarCampo(email, V.email(email.value))) invalidos.push(email);
    if (!ui.validarCampo(senha, senha.value ? '' : 'Informe sua senha.')) invalidos.push(senha);
    if (invalidos.length) { invalidos[0].focus(); return; }

    ui.carregando(botao, true);
    try {
      const resp = await api.login(email.value.trim().toLowerCase(), senha.value);
      if (resp.usuario.perfil !== 'gestor') {
        // Não guarda a sessão: esta entrada é só para gestores.
        ui.carregando(botao, false);
        const msg = resp.usuario.perfil === 'tecnico'
          ? 'Esta conta é de técnico. Entre pela página comum: você vai direto para a Agenda do dia.'
          : 'Esta conta não tem acesso de gestor. Docentes e técnicos podem pedir esse acesso em “Meu perfil”.';
        ui.alerta('#form-alerta', 'erro', `${U.esc(msg)} <a href="index.html">Ir para a entrada comum</a>.`, { html: true, titulo: 'Acesso só para gestores' });
        senha.value = '';
        return;
      }
      auth.salvar(resp, lembrar.checked);
      ui.flash(`Bem-vindo(a) à área do gestor, ${U.primeiroNome(resp.usuario.nome)}!`);
      location.href = 'gestor-painel.html';
    } catch (err) {
      ui.carregando(botao, false);
      ui.alerta('#form-alerta', 'erro', err.message);
      senha.value = '';
      senha.focus();
    }
  });

  if (cfg.USAR_MOCK) {
    const demo = U.qs('#demo');
    demo.hidden = false;
    demo.innerHTML = `<strong>Modo demonstração</strong>
      <div class="demo-row"><span><b>Gestor:</b> carlos.lima@ufam.edu.br · Gestor123</span>
        <button type="button" class="btn btn-sm btn-secondary" data-demo>Preencher</button></div>`;
    demo.querySelector('[data-demo]').addEventListener('click', () => {
      email.value = 'carlos.lima@ufam.edu.br';
      senha.value = 'Gestor123';
      ui.limparErros(form);
      botao.focus();
    });
  }
})();
