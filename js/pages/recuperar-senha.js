/* Página: Recuperar senha */
(function () {
  'use strict';
  const { ui, api, validators: V, utils: U, config: cfg } = HC;
  ui.iniciarPagina();

  const form = U.qs('#form-recuperar');
  const email = U.qs('#email');
  const botao = form.querySelector('[type=submit]');
  const resultado = U.qs('#resultado');

  email.addEventListener('input', () => ui.limparErro(email));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    ui.alerta('#form-alerta', null);
    if (!ui.validarCampo(email, V.email(email.value))) { email.focus(); return; }
    ui.carregando(botao, true);
    try {
      const r = await api.solicitarRecuperacao(email.value.trim().toLowerCase());
      form.hidden = true;
      let html = `${U.esc(r.mensagem)} Confira também a caixa de spam. O link vale por ${cfg.TOKEN_RECUPERACAO_MIN} minutos.`;
      if (r.linkDemo) {
        html += `<br><br><b>Modo demonstração:</b> não enviamos e-mail de verdade. <a href="${U.esc(r.linkDemo)}">Abrir o link de redefinição</a>.`;
      }
      ui.alerta(resultado, 'sucesso', html, { titulo: 'Verifique seu e-mail', html: true });
    } catch (err) {
      if (err.campo === 'email') ui.setErro(email, err.message);
      else ui.alerta('#form-alerta', 'erro', err.message);
    } finally {
      ui.carregando(botao, false);
    }
  });
})();