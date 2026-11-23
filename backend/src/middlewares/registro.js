const config = require('../config');

// ---------- Registro das requisições ----------
function registrarRequisicoes(req, res, next) {
  if (!config.logRequisicoes) return next();
  const inicio = process.hrtime.bigint();
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - inicio) / 1e6;
    const caminho = req.originalUrl.split('?')[0].replace(/(redefinir-senha\/)[^/]+/, '$1***');
    const hora = new Date().toLocaleTimeString('pt-BR', { timeZone: config.fuso });
    console.log(`${hora}  ${req.method.padEnd(6)} ${caminho}  ${res.statusCode}  ${ms.toFixed(0)} ms`);
  });
  next();
}

// ---------- Cabeçalhos de segurança ----------
function cabecalhosSeguranca(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'same-origin');
  next();
}

module.exports = { registrarRequisicoes, cabecalhosSeguranca };
