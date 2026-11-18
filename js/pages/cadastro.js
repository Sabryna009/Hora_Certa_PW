/* Página: Criar conta */
(function () {
  'use strict';
  const { ui, auth, api, validators: V, utils: U } = HC;

  if (auth.sessao()) { location.replace('inicio.html'); return; }
  ui.iniciarPagina();

  const form = U.qs('#form-cadastro');
  const campos = {
    nome: U.qs('#nome'), email: U.qs('#email'), matricula: U.qs('#matricula'),
    senha: U.qs('#senha'), confirmar: U.qs('#confirmar'), termos: U.qs('#termos')
  };
  const regras = U.qs('#regras');
  const botao = form.querySelector('[type=submit]');
  const vinculoAtual = () => (form.querySelector('[name=vinculo]:checked') || {}).value;

  const validar = {
    nome: () => V.nome(campos.nome.value),
    email: () => V.email(campos.email.value),
    matricula: () => V.matricula(campos.matricula.value),
    senha: () => V.senha(campos.senha.value),
    confirmar: () => V.confirmarSenha(campos.senha.value, campos.confirmar.value),
    termos: () => (campos.termos.checked ? '' : 'Para continuar, aceite as regras de uso.')
  };

  // Validação ao sair do campo e limpeza do erro ao digitar
  Object.entries(campos).forEach(([nome, el]) => {
    el.addEventListener('blur', () => { if (el.type !== 'checkbox' && el.value) ui.validarCampo(el, validar[nome]()); });
    el.addEventListener('input', () => { if (el.classList.contains('is-invalid')) ui.validarCampo(el, validar[nome]()); });
  });
  campos.termos.addEventListener('change', () => ui.validarCampo(campos.termos, validar.termos()));
  // Matrícula: só números
  campos.matricula.addEventListener('input', () => { campos.matricula.value = campos.matricula.value.replace(/\D/g, ''); });
  // Lista de requisitos da senha em tempo real
  const atualizarRegras = () => ui.atualizarRegrasSenha(regras, campos.senha.value, campos.confirmar.value);
  campos.senha.addEventListener('input', atualizarRegras);
  campos.confirmar.addEventListener('input', atualizarRegras);

  U.qs('#ver-regras').addEventListener('click', () => {
    ui.abrirModal({
      titulo: 'Regras de uso dos recursos',
      corpo: `<ul class="modal-text modal-list">
        <li>Reserve apenas o tempo de que realmente precisa.</li>
        <li>Se não for mais usar, cancele a reserva para liberar o horário a outras pessoas.</li>
        <li>Retire e devolva equipamentos e chaves no local indicado, dentro do horário reservado.</li>
        <li>Você é responsável pelo recurso enquanto estiver com ele. Comunique qualquer defeito à coordenação.</li>
        <li>Os gestores podem cancelar reservas em caso de manutenção ou uso indevido.</li>
      </ul>`,
      botoes: [{ texto: 'Entendi', valor: true, classe: 'btn-primary', foco: true }]
    });
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    ui.alerta('#form-alerta', null);
    let primeiro = null;
    Object.entries(campos).forEach(([nome, el]) => {
      if (!ui.validarCampo(el, validar[nome]()) && !primeiro) primeiro = el;
    });
    const radio = form.querySelector('[name=vinculo]');
    if (!ui.validarCampo(radio, V.vinculo(vinculoAtual())) && !primeiro) primeiro = radio;
    if (primeiro) { primeiro.focus(); return; }

    ui.carregando(botao, true);
    try {
      const resp = await api.cadastrar({
        nome: campos.nome.value, email: campos.email.value, matricula: campos.matricula.value,
        vinculo: vinculoAtual(), senha: campos.senha.value
      });
      auth.salvar(resp, false);
      ui.flash(`Conta criada! Bem-vindo(a) ao Hora Certa, ${U.primeiroNome(resp.usuario.nome)}.`);
      location.href = 'inicio.html';
    } catch (err) {
      ui.carregando(botao, false);
      const alvo = err.campo && (campos[err.campo] || form.querySelector(`[name=${err.campo}]`));
      if (alvo) { ui.setErro(alvo, err.message); alvo.focus(); }
      else ui.alerta('#form-alerta', 'erro', err.message, { rolar: true });
    }
  });
})();
