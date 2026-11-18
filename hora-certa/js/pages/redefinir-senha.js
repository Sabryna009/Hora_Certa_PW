/* Página: Criar nova senha (link recebido por e-mail) */
(function () {
  'use strict';
  const { ui, api, validators: V, utils: U, auth } = HC;
  ui.iniciarPagina();

  const token = U.param('token');
  const form = U.qs('#form-redefinir');
  const senha = U.qs('#senha');
  const confirmar = U.qs('#confirmar');
  const regras = U.qs('#regras');
  const sub = U.qs('#subtitulo');
  const botao = form.querySelector('[type=submit]');

  function linkInvalido(msg) {
    sub.textContent = 'Não foi possível usar este link.';
    ui.alerta('#form-alerta', 'erro', `${U.esc(msg)} <a href="recuperar-senha.html">Pedir um novo link</a>.`, { html: true });
  }

  if (!token) { linkInvalido('O link está incompleto.'); return; }

  api.validarToken(token)
    .then((r) => {
      sub.textContent = `Crie uma nova senha para a conta ${r.emailMascarado}.`;
      form.hidden = false;
      senha.focus();
    })
    .catch((e) => linkInvalido(e.message));

  const atualizar = () => ui.atualizarRegrasSenha(regras, senha.value, confirmar.value);
  senha.addEventListener('input', () => { atualizar(); ui.limparErro(senha); });
  confirmar.addEventListener('input', () => { atualizar(); ui.limparErro(confirmar); });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    ui.alerta('#form-alerta', null);
    const ok1 = ui.validarCampo(senha, V.senha(senha.value));
    const ok2 = ui.validarCampo(confirmar, V.confirmarSenha(senha.value, confirmar.value));
    if (!ok1) { senha.focus(); return; }
    if (!ok2) { confirmar.focus(); return; }
    ui.carregando(botao, true);
    try {
      await api.redefinirSenha(token, senha.value);
      auth.limpar();
      ui.flash('Senha alterada! Entre com a nova senha.');
      location.href = 'index.html';
    } catch (err) {
      ui.carregando(botao, false);
      if (err.campo === 'senha') ui.setErro(senha, err.message);
      else linkInvalido(err.message);
    }
  });
})();
