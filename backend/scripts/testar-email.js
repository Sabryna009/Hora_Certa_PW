const config = require('../src/config');
const V = require('../src/validacoes');
const correio = require('../src/services/emailService');

// ---------- Teste de envio de e-mail ----------
async function principal() {
  const para = String(process.argv[2] || '').trim().toLowerCase();
  console.log('Hora Certa — teste de envio de e-mail\n');

  if (!config.email.configurado) {
    console.log('O envio de e-mail não está configurado: preencha SMTP_HOST, SMTP_USER, SMTP_PASS e EMAIL_REMETENTE no .env.');
    console.log('Passo a passo do Gmail: backend/README.md, seção "Envio de e-mail".');
    process.exitCode = 1;
    return;
  }
  const erroEmail = V.email(para);
  if (erroEmail) {
    console.log('Uso: npm run email:teste -- nome.sobrenome@ufam.edu.br');
    if (para) console.log(`\n${erroEmail}`);
    process.exitCode = 1;
    return;
  }

  console.log(`Servidor:   ${config.email.host}:${config.email.porta} (${config.email.seguro ? 'SSL/TLS' : 'STARTTLS'})`);
  console.log(`Usuário:    ${config.email.usuario || '(sem login)'}`);
  console.log(`Remetente:  ${config.email.remetente}`);
  console.log(`Para:       ${para}\n`);
  for (const aviso of correio.avisosDeConfiguracao()) console.log(`ATENÇÃO: ${aviso}\n`);

  try {
    process.stdout.write('1/2 Conectando ao servidor de e-mail... ');
    await correio.verificarConexao();
    console.log('ok');
    process.stdout.write('2/2 Enviando o e-mail de teste... ');
    const info = await correio.enviarTeste(para);
    if (info.rejected && info.rejected.length) throw new Error(`o servidor recusou o destinatário ${info.rejected.join(', ')}`);
    console.log('ok');
    console.log(`\nE-mail enviado. Confira a caixa de entrada de ${para} e também a pasta de spam.`);
  } catch (e) {
    console.log('falhou');
    console.log(`\nErro: ${e.message}`);
    console.log(correio.dicaDeErro(e));
    process.exitCode = 1;
  }
}

principal();
