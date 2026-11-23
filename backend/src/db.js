/* =========================================================
   Hora Certa — conexão com o PostgreSQL (Neon)
   Usa um pool de conexões do pacote "pg".
   ========================================================= */
const { Pool, types } = require('pg');
const config = require('./config');

if (!config.databaseUrl) {
  throw new Error('Defina DATABASE_URL no arquivo .env da raiz do repositório (veja .env.example).');
}

// Formato dos valores que vêm do banco, iguais ao contrato do front (js/mock-db.js):
// - date  -> 'AAAA-MM-DD' (sem virar Date, para não mudar de dia por causa do fuso)
// - time  -> 'HH:MM'
// - bigint fica como texto (padrão do pg): ids de usuários e recursos são strings no front;
//   ids de reservas e chamados são integer e chegam como número.
types.setTypeParser(1082, (v) => v);
types.setTypeParser(1083, (v) => v.slice(0, 5));

const pool = new Pool({
  connectionString: config.databaseUrl,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 15000,
  // Com DB_SCHEMA as tabelas são procuradas primeiro nesse schema (usado nos testes).
  options: config.dbSchema ? `-c search_path=${config.dbSchema},public` : undefined
});

// O Neon desliga conexões paradas; sem este aviso o processo inteiro cairia.
pool.on('error', (err) => {
  console.error('[banco] conexão ociosa encerrada:', err.message);
});

/** Executa uma consulta usando uma conexão livre do pool. */
function query(texto, params) {
  return pool.query(texto, params);
}

/**
 * Executa várias consultas numa transação (tudo ou nada).
 * A função recebe o "client" e deve usar client.query(...).
 */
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

/** Confere a conexão e se as 6 tabelas do schema.sql existem. */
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
