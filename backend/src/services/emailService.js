const nodemailer = require('nodemailer');
const config = require('../config');

const R = config.regras;

// ---------- Conexão SMTP ----------
let transporte = null;

function obterTransporte() {
  if (!config.email.configurado) return null;
  if (!transporte) {
    transporte = nodemailer.createTransport({
      host: config.email.host,
      port: config.email.porta,
      secure: config.email.seguro,
      auth: config.email.usuario ? { user: config.email.usuario, pass: config.email.senha || '' } : undefined,
      connectionTimeout: 15000,
      greetingTimeout: 10000,
      socketTimeout: 20000
    });
  }
  return transporte;
}

async function verificarConexao() {
  const t = obterTransporte();
  if (!t) return false;
  await t.verify();
  return true;
}

async function enviar({ para, assunto, texto, html }) {
  const t = obterTransporte();
  if (!t) throw new Error('O envio de e-mail não está configurado (SMTP_HOST vazio no .env).');
  return t.sendMail({ from: config.email.remetente, to: para, subject: assunto, text: texto, html });
}

// ---------- Endereços e configuração ----------
function enderecoDe(texto) {
  const s = String(texto || '').trim();
  const m = s.match(/<([^<>\s]+@[^<>\s]+)>/);
  return (m ? m[1] : s).toLowerCase();
}

function ehInstitucional(email) {
  return enderecoDe(email).endsWith('@' + R.DOMINIO_EMAIL);
}

function avisosDeConfiguracao() {
  const avisos = [];
  if (!config.email.configurado) return avisos;
  const remetente = enderecoDe(config.email.remetente);
  const usuario = enderecoDe(config.email.usuario);
  if (ehInstitucional(remetente) && remetente !== usuario) {
    avisos.push(`EMAIL_REMETENTE usa um endereço @${R.DOMINIO_EMAIL} (${remetente}), mas o envio é feito por outra conta. `
      + 'A UFAM manda esses e-mails para a quarentena (DMARC). Use como remetente o mesmo endereço do SMTP_USER.');
  } else if (usuario.includes('@') && remetente !== usuario) {
    avisos.push(`EMAIL_REMETENTE (${remetente}) é diferente de SMTP_USER (${usuario}). `
      + 'O provedor pode trocar o remetente ou mandar o e-mail para o spam: use o mesmo endereço nos dois.');
  }
  if (config.email.usuario && !config.email.senha) avisos.push('SMTP_USER está preenchido, mas SMTP_PASS está vazio.');
  if (/gmail\.com$/i.test(config.email.host || '') && /\s/.test(config.email.senha || '')) {
    avisos.push('Cole a senha de app do Gmail sem espaços (16 letras seguidas) em SMTP_PASS.');
  }
  return avisos;
}

function dicaDeErro(err) {
  const msg = `${err.code || ''} ${err.responseCode || ''} ${err.message || ''}`;
  if (/EAUTH|\b53[45]\b|Username and Password not accepted|Invalid login|authentication/i.test(msg)) {
    return 'Usuário ou senha recusados. No Gmail, use uma senha de app (com a verificação em duas etapas ativada), não a senha normal da conta.';
  }
  if (/ENOTFOUND|EDNS|EAI_AGAIN|getaddrinfo/i.test(msg)) return 'Servidor de e-mail não encontrado: confira SMTP_HOST e a internet.';
  if (/certificate|wrong version number|SSL routines|TLS/i.test(msg)) {
    return 'Erro na criptografia: use SMTP_SECURE=true com a porta 465 ou SMTP_SECURE=false com a porta 587.';
  }
  if (/ETIMEDOUT|ECONNREFUSED|ECONNRESET|ESOCKET|ECONNECTION|timeout/i.test(msg)) {
    return 'Sem conexão com o servidor de e-mail: confira SMTP_PORT e SMTP_SECURE (Gmail: 465 com true ou 587 com false) e se a rede bloqueia essa porta.';
  }
  return 'Confira SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER e SMTP_PASS no .env.';
}

// ---------- Modelo dos e-mails ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g,
  (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const P = 'margin:0 0 14px;font-size:15px;line-height:1.55;color:#1C2421;';
const PEQUENO = 'margin:0 0 12px;font-size:13px;line-height:1.5;color:#4A5651;';

function layout(assunto, titulo, conteudo) {
  return `<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(assunto)}</title></head>
<body style="margin:0;padding:0;background:#F2F5F4;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F2F5F4;padding:24px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFFFF;border-radius:12px;overflow:hidden;font-family:Arial,Helvetica,sans-serif;">
<tr><td style="background:#0E1311;padding:20px 28px;font-size:20px;font-weight:bold;letter-spacing:1px;color:#FFFFFF;">
HORA <span style="color:#19B98A;">CERTA</span>
<div style="font-size:11px;font-weight:normal;letter-spacing:2px;color:#9AA8A2;margin-top:4px;">ICET · UFAM</div>
</td></tr>
<tr><td style="padding:28px;">
<h1 style="margin:0 0 18px;font-size:21px;line-height:1.3;color:#0E1311;">${esc(titulo)}</h1>
${conteudo}
</td></tr>
<tr><td style="padding:16px 28px;background:#F7F9F8;font-size:12px;line-height:1.5;color:#7A8782;">
Hora Certa · Reserva de salas e equipamentos do ICET/UFAM<br>Mensagem automática, não responda.
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

function saudacao(nome) {
  const primeiroNome = String(nome || '').trim().split(/\s+/)[0] || '';
  return primeiroNome ? `Olá, ${primeiroNome}!` : 'Olá!';
}

function mensagemRecuperacao({ nome, link, minutos }) {
  const ola = saudacao(nome);
  const assunto = 'Hora Certa — crie uma nova senha';
  const texto = [
    ola,
    '',
    'Recebemos um pedido para criar uma nova senha para a sua conta no Hora Certa.',
    'Abra o link abaixo para escolher a nova senha:',
    '',
    link,
    '',
    `O link vale por ${minutos} minutos e só pode ser usado uma vez.`,
    'Se você não pediu a troca, ignore este e-mail: a sua senha continua a mesma.',
    '',
    'Hora Certa · ICET/UFAM',
    'Mensagem automática, não responda.'
  ].join('\n');
  const html = layout(assunto, 'Crie uma nova senha', `<p style="${P}">${esc(ola)}</p>
<p style="${P}">Recebemos um pedido para criar uma nova senha para a sua conta no Hora Certa. Clique no botão abaixo para escolher a nova senha.</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;">
<tr><td style="border-radius:8px;background:#0B7356;">
<a href="${esc(link)}" style="display:inline-block;padding:13px 26px;font-size:15px;font-weight:bold;color:#FFFFFF;text-decoration:none;border-radius:8px;">Criar nova senha</a>
</td></tr>
</table>
<p style="${PEQUENO}">O link vale por <strong>${minutos} minutos</strong> e só pode ser usado uma vez.</p>
<p style="${PEQUENO}">Se o botão não funcionar, copie e cole este endereço no navegador:<br>
<a href="${esc(link)}" style="color:#0B7356;word-break:break-all;">${esc(link)}</a></p>
<p style="${PEQUENO}border-top:1px solid #E3E8E6;padding-top:16px;margin-top:20px;">Se você não pediu a troca, ignore este e-mail: a sua senha continua a mesma.</p>`);
  return { assunto, texto, html };
}

function mensagemTeste() {
  const assunto = 'Hora Certa — teste de envio de e-mail';
  const texto = [
    'Olá!',
    '',
    'Este é um e-mail de teste do Hora Certa.',
    'Se ele chegou, o envio de e-mails está funcionando: os links de "Esqueci minha senha" vão chegar neste endereço.',
    '',
    'Hora Certa · ICET/UFAM',
    'Mensagem automática, não responda.'
  ].join('\n');
  const html = layout(assunto, 'O envio de e-mails está funcionando', `<p style="${P}">Olá!</p>
<p style="${P}">Este é um e-mail de teste do Hora Certa. Se ele chegou, o envio de e-mails está funcionando: os links de <strong>Esqueci minha senha</strong> vão chegar neste endereço.</p>`);
  return { assunto, texto, html };
}

// ---------- Envios ----------
async function enviarRecuperacao(usuario, link) {
  if (!ehInstitucional(usuario.email)) {
    throw new Error(`o link só é enviado para e-mails @${R.DOMINIO_EMAIL}`);
  }
  const m = mensagemRecuperacao({ nome: usuario.nome, link, minutos: R.TOKEN_RECUPERACAO_MIN });
  return enviar({ para: usuario.email, assunto: m.assunto, texto: m.texto, html: m.html });
}

async function enviarTeste(para) {
  const m = mensagemTeste();
  return enviar({ para, assunto: m.assunto, texto: m.texto, html: m.html });
}

module.exports = {
  verificarConexao, enviar, enviarRecuperacao, enviarTeste,
  mensagemRecuperacao, mensagemTeste, enderecoDe, ehInstitucional, avisosDeConfiguracao, dicaDeErro
};
