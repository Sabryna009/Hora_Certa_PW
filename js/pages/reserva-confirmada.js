/* Página: Reserva confirmada */
(function () {
  'use strict';
  const { ui, auth, api, utils: U } = HC;
  const usuario = auth.exigirLogin();
  if (!usuario) return;
  ui.montarLayout(usuario);

  const el = U.qs('#confirmacao');
  const id = U.param('id');
  if (!id) { semReserva(); return; }

  api.obterReserva(id).then((r) => {
    if (r.situacao === 'cancelada') { semReserva('Esta reserva foi cancelada.'); return; }
    const dur = U.min(r.fim) - U.min(r.inicio);
    const pend = r.situacao === 'pendente';
    if (pend) document.title = 'Pedido enviado — Hora Certa';
    const simbolo = pend
      ? '<polygon points="24,3 72,3 93,42 72,81 24,81 3,42" fill="#F5B544"/><path d="M48 22v21l13 8" fill="none" stroke="#0E1311" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>'
      : '<polygon points="24,3 72,3 93,42 72,81 24,81 3,42" fill="#19B98A"/><path d="M30 43l12 12 25-26" fill="none" stroke="#0E1311" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>';
    el.innerHTML = `
      <section class="card success-card" aria-labelledby="t-ok">
        <div class="success-top">
          <svg width="96" height="84" viewBox="0 0 96 84" aria-hidden="true">
            ${simbolo}
          </svg>
          <h1 id="t-ok" tabindex="-1">${pend ? 'Pedido enviado!' : 'Reserva confirmada!'}</h1>
          <p>${pend ? 'Um gestor vai analisar o seu pedido. Enquanto isso, o horário fica guardado para você.' : 'O horário já está bloqueado para você.'}</p>
        </div>
        <div class="success-body">
          <dl class="summary summary-box">
            <div><dt>Recurso</dt><dd>${U.esc(r.recurso.nome)}</dd></div>
            <div><dt>Código da reserva</dt><dd class="mono">${U.esc(r.codigo)}</dd></div>
            <div><dt>Data</dt><dd>${U.esc(U.dataLonga(r.data))}</dd></div>
            <div><dt>Horário</dt><dd>${r.inicio} às ${r.fim} (${U.duracaoTexto(dur)})</dd></div>
            <div class="span-2"><dt>Finalidade</dt><dd class="normal">${U.esc(r.finalidade)}</dd></div>
            <div class="span-2"><dt>${r.recurso.categoria === 'sala' ? 'Local' : 'Onde retirar'}</dt><dd class="normal">${U.esc(r.recurso.local)}</dd></div>
          </dl>
          ${pend ? `<div class="alert alert-warning">${ui.icone('clock', 20)}<span>Situação: <strong>aguardando aprovação</strong>. Quando o gestor decidir, você verá um aviso no Início. Se for recusado, o motivo aparece no Histórico.</span></div>` : ''}
          <div class="alert alert-info">${ui.icone('info', 20)}<span>Não vai mais precisar? Cancele em “Minhas reservas” antes do início para liberar o horário a outras pessoas.</span></div>
          <div class="row">
            <a class="btn btn-primary btn-lg" href="minhas-reservas.html?nova=${encodeURIComponent(r.id)}">Ver minhas reservas</a>
            <a class="btn btn-secondary btn-lg" href="recursos.html">Fazer outra reserva</a>
          </div>
        </div>
      </section>`;
    U.qs('#t-ok').focus();
  }).catch((e) => {
    if (HC.tratarErroApi(e)) return;
    semReserva(e.message);
  });

  function semReserva(msg) {
    el.innerHTML = ui.vazio('Reserva não encontrada.', msg || '', '<a class="btn btn-primary" href="minhas-reservas.html">Ver minhas reservas</a>');
  }
})();
