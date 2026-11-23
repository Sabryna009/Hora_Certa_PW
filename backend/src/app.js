const express = require('express');
const cors = require('cors');
const config = require('./config');
const rotas = require('./routes');
const { servirFront } = require('./front');
const { registrarRequisicoes, cabecalhosSeguranca } = require('./middlewares/registro');
const { rotaNaoEncontrada, tratarErros } = require('./middlewares/erros');

// ---------- Middlewares ----------
function semCache(req, res, next) {
  res.set('Cache-Control', 'no-store');
  next();
}

// ---------- Aplicação Express ----------
function criarApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(cabecalhosSeguranca);

  app.use('/api',
    cors({ origin: config.corsOrigens.length ? config.corsOrigens : '*' }),
    semCache,
    express.json({ limit: '1mb' }),
    registrarRequisicoes,
    rotas,
    rotaNaoEncontrada);

  if (config.servirFront) app.use(servirFront());

  app.use(tratarErros);
  return app;
}

module.exports = { criarApp };
