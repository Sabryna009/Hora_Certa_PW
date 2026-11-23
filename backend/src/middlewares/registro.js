/* =========================================================
   Hora Certa — registro das requisições no terminal
   Ex.: 14:05:12  POST /api/reservas  201  85 ms
   ========================================================= */
const config = require('../config');

function registrarRequisicoes(req, res, next) {
  if (!config.logRequisicoes) return next();
  const inicio = process.hrtime.bigint();
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - inicio) / 1e6;
    // Não mostra a query string nem o token do link de redefinição de senha.
    const caminho = req.originalUrl.split('?')[0].replace(/(redefinir-senha\/)[^/]+/, '$1***');
    const hora = new Date().toLocaleTimeString('pt-BR', { timeZone: config.fuso });
    console.log(`${hora}  ${req.method.padEnd(6)} ${caminho}  ${res.statusCode}  ${ms.toFixed(0)} ms`);
  });
  next();
}

/** Cabeçalhos básicos de segurança em todas as respostas. */
function cabecalhosSeguranca(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  // O link de redefinição de senha leva o token na URL: não repassar para outros sites.
  res.setHeader('Referrer-Policy', 'same-origin');
  next();
}

module.exports = { registrarRequisicoes, cabecalhosSeguranca };
