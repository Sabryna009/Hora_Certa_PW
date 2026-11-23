const { Pool, types } = require('pg');
const config = require('./config');

if (!config.databaseUrl) {
  throw new Error('Defina DATABASE_URL no arquivo .env da raiz do repositório (veja .env.example).');
}

// ---------- Formato dos dados ----------
types.setTypeParser(1082, (v) => v);
types.setTypeParser(1083, (v) => v.slice(0, 5));

// ---------- Pool de conexões ----------
const pool = new Pool({
  connectionString: config.databaseUrl,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 15000,
  options: config.dbSchema ? `-c search_path=${config.dbSchema},public` : undefined
});

pool.on('error', (err) => {
  console.error('[banco] conexão ociosa encerrada:', err.message);
});

// ---------- Consultas e transações ----------
function query(texto, params) {
  return pool.query(texto, params);
}

async function transacao(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const resultado = await fn(client);
    await client.query('COMMIT');
    return resultado;
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

// ---------- Verificação da conexão ----------
async function verificarConexao() {
  const { rows: [info] } = await pool.query(`
    SELECT current_database() AS banco,
           current_schema()   AS schema,
           (SELECT count(*)::int FROM information_schema.tables
             WHERE table_schema = current_schema()
               AND table_name IN ('usuarios','recursos','reservas','chamados','tokens','tentativas')) AS tabelas`);
  return info;
}

function encerrar() {
  return pool.end();
}

module.exports = { query, transacao, verificarConexao, encerrar, pool };
