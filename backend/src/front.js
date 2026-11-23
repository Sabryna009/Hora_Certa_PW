/* =========================================================
   Hora Certa — serve o site (HTML, CSS e JS) pelo mesmo servidor
   Assim basta "npm start" e abrir http://localhost:3000.
   Só as pastas do site são públicas: .env, backend/, db/ e
   node_modules/ nunca são servidos.
   ========================================================= */
const path = require('path');
const fs = require('fs');
const express = require('express');

const RAIZ = path.resolve(__dirname, '..', '..'); // raiz do repositório
const PASTAS_PUBLICAS = ['css', 'js', 'assets'];

// Quando o site é aberto por este servidor, ele usa a API real.
// O arquivo js/config.js não é alterado: aberto de outro jeito (ex.: Live Server),
// o site continua no modo demonstração.
const AJUSTE_CONFIG = `

// ---- Acrescentado pelo servidor Node (backend/src/front.js) ----
// O site foi aberto pelo servidor da API: usa os dados reais do banco.
HC.config.USAR_MOCK = false;
HC.config.API_URL = '/api';
`;

function servirFront() {
  const router = express.Router();

  router.get('/js/config.js', (req, res, next) => {
    fs.readFile(path.join(RAIZ, 'js', 'config.js'), 'utf8', (err, conteudo) => {
      if (err) return next(err);
      res.type('application/javascript').set('Cache-Control', 'no-cache').send(conteudo + AJUSTE_CONFIG);
    });
  });

  for (const pasta of PASTAS_PUBLICAS) {
    router.use('/' + pasta, express.static(path.join(RAIZ, pasta), { index: false, dotfiles: 'deny' }));
  }

  // Páginas .html da raiz (index.html, inicio.html, gestor-painel.html...)
  router.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    const pagina = req.path === '/' ? 'index.html' : req.path.slice(1);
    if (!/^[a-z0-9-]+\.html$/.test(pagina)) return next();
    const arquivo = path.join(RAIZ, pagina);
    fs.access(arquivo, fs.constants.R_OK, (err) => (err ? next() : res.sendFile(arquivo)));
  });

  // Qualquer outro endereço: página 404 do site
  router.use((req, res) => {
    res.status(404).sendFile(path.join(RAIZ, '404.html'));
  });

  return router;
}

module.exports = { servirFront };
