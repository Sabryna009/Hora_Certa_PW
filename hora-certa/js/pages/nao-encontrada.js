/* Página: 404 */
(function () {
  'use strict';
  HC.ui.iniciarPagina();
  if (!HC.auth.sessao()) {
    const b = document.querySelector('.notfound .btn');
    b.href = 'index.html';
    b.textContent = 'Ir para o login';
  }
})();
