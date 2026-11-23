/* =========================================================
   Hora Certa — aplicação Express
   Separada do server.js para os testes poderem subir a API
   sem abrir a porta 3000.
   ========================================================= */
const express = require('express');
const cors = require('cors');
const config = require('./config');
const rotas = require('./routes');
const { servirFront } = require('./front');
const { registrarRequisicoes, cabecalhosSeguranca } = require('./middlewares/registro');
const { rotaNaoEncontrada, tratarErros } = require('./middlewares/erros');

/** Respostas da API têm dados pessoais e mudam a toda hora: o navegador não guarda cópia. */
function semCache(req, res, next) {
  res.set('Cache-Control', 'no-store');
  next();
}

function criarApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(cabecalhosSeguranca);

  // API: CORS (front em outra porta, ex.: Live Server), JSON e registro no terminal
  app.use('/api',
    cors({ origin: config.corsOrigens.length ? config.corsOrigens : '*' }),
    semCache,
    express.json({ limit: '1mb' }), // a foto de perfil chega em base64 (até ~500 KB)
    registrarRequisicoes,
    rotas,
    rotaNaoEncontrada);

  // Site (HTML/CSS/JS) no mesmo endereço
  if (config.servirFront) app.use(servirFront());

  app.use(tratarErros);
  return app;
}

module.exports = { criarApp };
