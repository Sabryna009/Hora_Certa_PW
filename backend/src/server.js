/* =========================================================
   Hora Certa — inicia o servidor
   Uso: npm start   (dentro da pasta backend/)
   ========================================================= */
const config = require('./config');
const db = require('./db');
const { criarApp } = require('./app');

async function iniciar() {
  console.log('Hora Certa — iniciando a API...');
  try {
    const info = await db.verificarConexao();
    console.log(`Banco conectado: ${info.banco} (schema ${info.schema})`);
    if (info.tabelas < 6) {
      console.warn(`ATENÇÃO: só ${info.tabelas} de 6 tabelas encontradas. Rode o db/schema.sql no banco.`);
    }
  } catch (e) {
    console.error('Não foi possível conectar ao banco de dados:', e.message);
    console.error('Confira a DATABASE_URL no arquivo .env da raiz do repositório.');
    process.exit(1);
  }
  if (config.jwt.temporario) {
    console.warn('ATENÇÃO: JWT_SECRET não está no .env. Os logins vão deixar de valer quando o servidor reiniciar.');
  }

  const app = criarApp();
  const servidor = app.listen(config.porta, () => {
    console.log(`API pronta em http://localhost:${config.porta}/api`);
    if (config.servirFront) console.log(`Site em        http://localhost:${config.porta}`);
    console.log('Para parar: Ctrl + C');
  });
  servidor.on('error', (e) => {
    if (e.code === 'EADDRINUSE') console.error(`A porta ${config.porta} já está em uso. Feche o outro servidor ou mude PORT no .env.`);
    else console.error(e);
    process.exit(1);
  });

  const encerrar = () => {
    console.log('\nEncerrando...');
    servidor.close(() => db.encerrar().finally(() => process.exit(0)));
    setTimeout(() => process.exit(0), 3000).unref();
  };
  process.on('SIGINT', encerrar);
  process.on('SIGTERM', encerrar);
}

iniciar();
