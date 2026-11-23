const path = require('path');
const fs = require('fs');
const express = require('express');

const RAIZ = path.resolve(__dirname, '..', '..');
const PASTAS_PUBLICAS = ['css', 'js', 'assets'];

// ---------- Configuração do front ----------
const AJUSTE_CONFIG = `
HC.config.USAR_MOCK = false;
HC.config.API_URL = '/api';
`;

// ---------- Arquivos do site ----------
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

  router.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    const pagina = req.path === '/' ? 'index.html' : req.path.slice(1);
    if (!/^[a-z0-9-]+\.html$/.test(pagina)) return next();
    const arquivo = path.join(RAIZ, pagina);
    fs.access(arquivo, fs.constants.R_OK, (err) => (err ? next() : res.sendFile(arquivo)));
  });

  router.use((req, res) => {
    res.status(404).sendFile(path.join(RAIZ, '404.html'));
  });

  return router;
}

module.exports = { servirFront };
