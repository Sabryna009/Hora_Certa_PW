require('dotenv').config({ path: require('path').resolve(__dirname, '..', '.env') });
const { Client } = require('pg');

const RAPIDO = process.argv.includes('--rapido');
const esperar = (ms) => new Promise((r) => setTimeout(r, RAPIDO ? 0 : ms));
const cor = { verde: '\x1b[32m', vermelho: '\x1b[31m', amarelo: '\x1b[33m', cinza: '\x1b[90m', azul: '\x1b[36m', negrito: '\x1b[1m', fim: '\x1b[0m' };
const p = (c, txt) => console.log(cor[c] + txt + cor.fim);

const c = new Client({ connectionString: process.env.DATABASE_URL });
const resumo = [];
let n = 0;

const USUARIO = `(SELECT id FROM usuarios WHERE matricula = '2024001')`;
const RECURSO = `(SELECT id FROM recursos WHERE patrimonio = 'A-103')`;

async function teste({ tabela, titulo, explicacao, sql, esperado, porque, manter = false }) {
  n++;
  const deveDarCerto = !esperado;
  console.log();
  p('azul', `── Teste ${n} de 12 · tabela ${tabela} ─────────────────────────`);
  p('negrito', (deveDarCerto ? '✔ Este teste DEVE DAR CERTO: ' : '✖ Este teste DEVE DAR ERRADO: ') + titulo);
  console.log('  O que estamos tentando: ' + explicacao);
  p('cinza', '  Comando enviado ao banco: ' + sql.replace(/\s+/g, ' ').trim().slice(0, 110) + '...');
  await esperar(1800);
  await c.query('SAVEPOINT t');
  let ok;
  try {
    const r = await c.query(sql);
    if (deveDarCerto) {
      p('verde', '  ✅ ACEITO: o banco gravou o dado, como esperado. Veja o que ficou salvo:');
      if (r.rows && r.rows.length) console.table(r.rows);
      ok = true;
    } else {
      p('vermelho', '  ❌ PROBLEMA: o banco aceitou um dado que deveria ter recusado.');
      ok = false;
    }
    await c.query(manter && deveDarCerto ? 'RELEASE SAVEPOINT t' : 'ROLLBACK TO t');
  } catch (e) {
    await c.query('ROLLBACK TO t');
    if (!deveDarCerto && e.constraint === esperado) {
      p('amarelo', '  🚫 RECUSADO pelo banco, como esperado. Nada foi gravado.');
      console.log('  Regra que barrou: ' + esperado);
      console.log('  Por quê: ' + porque);
      ok = true;
    } else {
      p('vermelho', '  ❌ Resultado inesperado: ' + (e.constraint || e.message));
      ok = false;
    }
  }
  resumo.push({ Tabela: tabela, Teste: titulo, Esperado: deveDarCerto ? 'aceitar' : 'recusar', Resultado: ok ? 'OK' : 'FALHOU' });
  await esperar(1500);
}

async function contagens() {
  const linhas = [];
  for (const t of ['usuarios', 'recursos', 'reservas', 'chamados', 'tokens', 'tentativas']) {
    const r = await c.query(`SELECT count(*) AS n FROM ${t}`);
    linhas.push({ tabela: t, linhas: Number(r.rows[0].n) });
  }
  return linhas;
}

(async () => {
  await c.connect();
  console.log();
  p('negrito', '=== Hora Certa · demonstração do banco de dados ===');
  console.log('Um banco de dados é como um conjunto de planilhas (as "tabelas") com regras.');
  console.log('Cada regra impede dados errados de entrarem, mesmo que o site ou a API falhem.');
  console.log('Vamos fazer 2 testes em cada uma das 6 tabelas: um que deve dar certo e um que deve dar errado.');
  console.log('Tudo roda numa "área de teste": no final, nada fica salvo no banco.\n');

  const info = (await c.query('SELECT current_database() AS banco, current_user AS usuario')).rows[0];
  p('verde', `Conectado ao Neon (banco na nuvem). Banco: ${info.banco} | Usuário: ${info.usuario}`);
  const tabelas = (await c.query(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY 1")).rows;
  console.log(`Tabelas encontradas (${tabelas.length}): ` + tabelas.map((t) => t.table_name).join(', '));
  console.log('\nQuantas linhas cada tabela tem ANTES dos testes:');
  console.table(await contagens());
  await esperar(2500);

  await c.query('BEGIN');

  await teste({
    tabela: 'usuarios',
    titulo: 'cadastrar uma aluna com e-mail da UFAM',
    explicacao: 'cadastrar Maria Souza, e-mail maria.souza@ufam.edu.br, vínculo discente.',
    sql: `INSERT INTO usuarios (nome, email, matricula, vinculo, "senhaHash")
          VALUES ('Maria Souza', 'maria.souza@ufam.edu.br', '2024001', 'discente', 'hash-falso')
          RETURNING id, nome, email, vinculo, perfil`,
    manter: true
  });
  await teste({
    tabela: 'usuarios',
    titulo: 'cadastrar alguém com e-mail @gmail.com',
    explicacao: 'cadastrar João Pereira com um e-mail que não é da UFAM.',
    sql: `INSERT INTO usuarios (nome, email, matricula, vinculo, "senhaHash")
          VALUES ('João Pereira', 'joao@gmail.com', '2024002', 'discente', 'x')`,
    esperado: 'usuarios_email_ck',
    porque: 'o sistema só aceita e-mails @ufam.edu.br (regra RN01).'
  });

  await teste({
    tabela: 'recursos',
    titulo: 'cadastrar uma sala com capacidade',
    explicacao: 'cadastrar a Sala 103 do Bloco A, com 40 lugares.',
    sql: `INSERT INTO recursos (nome, categoria, patrimonio, "local", capacidade)
          VALUES ('Sala 103', 'sala', 'A-103', 'Bloco A · 1º andar', 40)
          RETURNING id, nome, categoria, capacidade, status`,
    manter: true
  });
  await teste({
    tabela: 'recursos',
    titulo: 'cadastrar uma sala sem informar a capacidade',
    explicacao: 'cadastrar a Sala 104 sem dizer quantos lugares ela tem.',
    sql: `INSERT INTO recursos (nome, categoria, patrimonio, "local")
          VALUES ('Sala 104', 'sala', 'A-104', 'Bloco A · 1º andar')`,
    esperado: 'recursos_capacidade_ck',
    porque: 'toda sala precisa ter capacidade entre 1 e 500 pessoas (regra RN34).'
  });

  await teste({
    tabela: 'reservas',
    titulo: 'reservar a Sala 103 na segunda, das 08:00 às 10:00',
    explicacao: 'Maria pede a Sala 103 no dia 23/11/2026, das 08:00 às 10:00.',
    sql: `INSERT INTO reservas (codigo, "recursoId", "usuarioId", data, inicio, fim, finalidade)
          VALUES ('R-2026-0001', ${RECURSO}, ${USUARIO}, '2026-11-23', '08:00', '10:00', 'Aula de Banco de Dados')
          RETURNING codigo, to_char(data, 'DD/MM/YYYY') AS dia, to_char(inicio, 'HH24:MI') AS inicio,
                    to_char(fim, 'HH24:MI') AS fim, status`,
    manter: true
  });
  await teste({
    tabela: 'reservas',
    titulo: 'reservar a mesma sala num horário que já está ocupado',
    explicacao: 'outra pessoa tenta a Sala 103 no mesmo dia, das 09:00 às 11:00 (sobrepõe a reserva anterior).',
    sql: `INSERT INTO reservas (codigo, "recursoId", "usuarioId", data, inicio, fim, finalidade)
          VALUES ('R-2026-0002', ${RECURSO}, ${USUARIO}, '2026-11-23', '09:00', '11:00', 'Reunião de grupo')`,
    esperado: 'reservas_sem_conflito',
    porque: 'a mesma sala não pode ter duas reservas ao mesmo tempo (regra RN18). O próprio banco impede isso.'
  });

  await teste({
    tabela: 'chamados',
    titulo: 'abrir um chamado de manutenção com descrição completa',
    explicacao: 'registrar que o ar-condicionado da Sala 103 está pingando água.',
    sql: `INSERT INTO chamados (codigo, "recursoId", descricao, prioridade, "abertoPor")
          VALUES ('CH-0001', ${RECURSO}, 'Ar-condicionado pingando água.', 'media', ${USUARIO})
          RETURNING codigo, descricao, prioridade, status`,
    manter: true
  });
  await teste({
    tabela: 'chamados',
    titulo: 'abrir um chamado com descrição curta demais',
    explicacao: 'registrar um chamado cuja descrição é só a palavra "Quebrado".',
    sql: `INSERT INTO chamados (codigo, "recursoId", descricao, prioridade, "abertoPor")
          VALUES ('CH-0002', ${RECURSO}, 'Quebrado', 'alta', ${USUARIO})`,
    esperado: 'chamados_descricao_ck',
    porque: 'a descrição do chamado precisa ter de 10 a 300 caracteres (regra RN31).'
  });

  await teste({
    tabela: 'tokens',
    titulo: 'criar um link de recuperação de senha que vale 30 minutos',
    explicacao: 'gerar o link de "esqueci minha senha" para a Maria, válido por 30 minutos.',
    sql: `INSERT INTO tokens ("tokenHash", "usuarioId", "expiraEm")
          VALUES (encode(sha256('token-demo-1'::bytea), 'hex'), ${USUARIO}, now() + interval '30 minutes')
          RETURNING left("tokenHash", 12) AS inicio_do_codigo_guardado, usado,
                    extract(epoch FROM ("expiraEm" - "criadoEm")) / 60 AS validade_em_minutos`,
    manter: true
  });
  await teste({
    tabela: 'tokens',
    titulo: 'criar um link de recuperação que vale 2 horas',
    explicacao: 'gerar um link de recuperação de senha válido por 2 horas.',
    sql: `INSERT INTO tokens ("tokenHash", "usuarioId", "expiraEm")
          VALUES (encode(sha256('token-demo-2'::bytea), 'hex'), ${USUARIO}, now() + interval '2 hours')`,
    esperado: 'tokens_validade_ck',
    porque: 'o link de recuperação só pode valer até 30 minutos (regra RN06).'
  });

  await teste({
    tabela: 'tentativas',
    titulo: 'registrar 3 senhas erradas de um e-mail',
    explicacao: 'anotar que o e-mail da Maria errou a senha 3 vezes (o bloqueio só vem na 5ª).',
    sql: `INSERT INTO tentativas (email, contagem)
          VALUES ('maria.souza@ufam.edu.br', 3)
          RETURNING email, contagem, "bloqueadoAte"`,
    manter: true
  });
  await teste({
    tabela: 'tentativas',
    titulo: 'registrar um número negativo de tentativas',
    explicacao: 'anotar -1 tentativas de login para um e-mail.',
    sql: `INSERT INTO tentativas (email, contagem) VALUES ('outra@ufam.edu.br', -1)`,
    esperado: 'tentativas_contagem_ck',
    porque: 'o contador de tentativas nunca pode ser negativo.'
  });

  await c.query('ROLLBACK');
  for (const t of ['usuarios', 'recursos', 'reservas', 'chamados', 'tokens']) {
    await c.query(`SELECT setval(pg_get_serial_sequence('${t}', 'id'),
      COALESCE((SELECT max(id) FROM ${t}), 1), (SELECT max(id) IS NOT NULL FROM ${t}))`);
  }

  console.log();
  p('negrito', '=== Resultado final ===');
  console.table(resumo);
  const certos = resumo.filter((x) => x.Resultado === 'OK').length;
  const cor_ = certos === resumo.length ? 'verde' : 'vermelho';
  p(cor_, `${certos} de ${resumo.length} testes se comportaram como esperado.`);
  console.log('\nLimpeza: a área de teste foi descartada. Linhas em cada tabela DEPOIS dos testes:');
  console.table(await contagens());
  console.log('Os números são os mesmos de antes: nenhum dado de teste ficou salvo.');
  await c.end();
})().catch(async (e) => {
  console.error('ERRO:', e.message);
  await c.end().catch(() => {});
  process.exit(1);
});