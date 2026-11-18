/* Página: Login (index.html) */
(function () {
  'use strict';
  const { ui, auth, api, validators: V, utils: U, config: cfg } = HC;

  ui.iniciarPagina();

  const form = U.qs('#form-login');

  // Já está logado? Em vez de pular direto para o sistema, pergunta o que fazer.
  const sessaoAtual = auth.sessao();
  if (sessaoAtual) {
    form.hidden = true;
    const aviso = document.createElement('div');
    aviso.className = 'stack';
    aviso.id = 'ja-logado';
    aviso.innerHTML = `
      <div class="alert alert-success" role="status">${ui.icone('check', 22, 2.4)}
        <div><strong>Você já está conectado</strong><span>como ${U.esc(sessaoAtual.usuario.nome)} (${U.esc(sessaoAtual.usuario.email)}).</span></div>
      </div>
      <a class="btn btn-primary btn-lg btn-block" href="${auth.destinoPosLogin()}">Continuar para o sistema</a>
      <button type="button" class="btn btn-secondary btn-lg btn-block" id="trocar-conta">Sair e entrar com outra conta</button>`;
    form.before(aviso);
    U.qs('#trocar-conta').addEventListener('click', () => {
      auth.limpar();
      aviso.remove();
      form.hidden = false;
      U.qs('#email').focus();
      ui.toast('Você saiu da sua conta.');
    });
  }

  const email = U.qs('#email');
  const senha = U.qs('#senha');
  const lembrar = U.qs('#lembrar');
  const botao = form.querySelector('[type=submit]');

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
      auth.salvar(resp, lembrar.checked);
      ui.flash(`Bem-vindo(a), ${U.primeiroNome(resp.usuario.nome)}!`);
      location.href = auth.destinoPosLogin();
    } catch (err) {
      ui.carregando(botao, false);
      ui.alerta('#form-alerta', 'erro', err.message);
      senha.value = '';
      senha.focus();
    }
  });

  // Caixa do modo demonstração (só aparece quando USAR_MOCK = true).
  // Não mostra a conta do gestor aqui: ela aparece só na entrada do gestor.
  if (cfg.USAR_MOCK) {
    const demo = U.qs('#demo');
    demo.hidden = false;
    demo.innerHTML = `
      <strong>Modo demonstração</strong>
      <span class="muted">Os dados ficam salvos neste navegador. Para começar, crie sua conta em “Criar conta”.</span>
      <button type="button" class="btn btn-sm btn-ghost" id="resetar-demo">Restaurar dados de demonstração</button>`;
    U.qs('#resetar-demo').addEventListener('click', async () => {
      const ok = await ui.confirmar({
        titulo: 'Restaurar dados de demonstração?',
        mensagem: 'Todas as contas, recursos e reservas criados neste navegador serão apagados. Ficam só os recursos de exemplo.',
        sim: 'Restaurar', perigo: true
      });
      if (ok) { HC.mockDb.resetar(); auth.limpar(); ui.toast('Dados de demonstração restaurados.'); }
    });
  }
})();