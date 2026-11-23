/* =========================================================
   Hora Certa — validações do servidor
   Mesmas regras e mensagens de js/validators.js (o servidor nunca
   confia só na validação do navegador). Cada função devolve '' quando
   está tudo certo ou a mensagem de erro.
   Também barra os sinais < e >, que o banco recusa (CHECK ... !~ '[<>]').
   ========================================================= */
const R = require('./config').regras;
const D = require('./utils/datas');
const { texto } = require('./utils/geral');
const { erro } = require('./erros');

const RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const RE_NOME = /^[A-Za-zÀ-ÖØ-öø-ÿ'´`^~.\- ]+$/;
const TEM_TAG = /[<>]/;
const MSG_TAG = 'Não use os sinais < e > neste campo.';

const normalizarNome = (v) => texto(v).replace(/\s+/g, ' ');

function nome(v) {
  const s = normalizarNome(v);
  if (!s) return 'Informe seu nome completo.';
  if (!RE_NOME.test(s)) return 'Use apenas letras no nome.';
  if (s.split(' ').length < 2) return 'Informe nome e sobrenome.';
  if (s.length < 5) return 'Nome muito curto.';
  if (s.length > 80) return 'O nome pode ter no máximo 80 caracteres.';
  return '';
}

function email(v) {
  const s = texto(v).toLowerCase();
  if (!s) return 'Informe seu e-mail.';
  if (!RE_EMAIL.test(s) || s.length > 120) return `Digite um e-mail válido, como nome@${R.DOMINIO_EMAIL}.`;
  if (!s.endsWith('@' + R.DOMINIO_EMAIL)) return `Use seu e-mail institucional (@${R.DOMINIO_EMAIL}).`;
  return '';
}

function matricula(v) {
  const s = texto(v);
  if (!s) return 'Informe sua matrícula ou SIAPE.';
  if (!/^\d+$/.test(s)) return 'Use apenas números.';
  if (s.length < 6 || s.length > 12) return 'A matrícula/SIAPE deve ter de 6 a 12 números.';
  return '';
}

function vinculo(v) {
  return ['discente', 'docente', 'tecnico'].includes(v) ? '' : 'Escolha seu vínculo com o instituto.';
}

function senha(v) {
  const s = typeof v === 'string' ? v : '';
  if (!s) return 'Crie uma senha.';
  if (/\s/.test(s)) return 'A senha não pode ter espaços.';
  if (s.length > R.SENHA_MAX) return `A senha pode ter no máximo ${R.SENHA_MAX} caracteres.`;
  const faltam = [];
  if (s.length < R.SENHA_MIN) faltam.push(`${R.SENHA_MIN} caracteres`);
  if (!/[A-ZÀ-Ö]/.test(s)) faltam.push('uma letra maiúscula');
  if (!/\d/.test(s)) faltam.push('um número');
  return faltam.length ? `A senha precisa ter: ${faltam.join(', ')}.` : '';
}

/** Texto livre com tamanho mínimo/máximo e sem < >. */
function textoLivre(v, minimo, maximo, msgCurto, msgLongo) {
  const s = texto(v);
  if (s.length < minimo) return msgCurto;
  if (s.length > maximo) return msgLongo;
  if (TEM_TAG.test(s)) return MSG_TAG;
  return '';
}

const finalidade = (v) => textoLivre(v, 5, 200,
  'Descreva a finalidade (mínimo de 5 caracteres).', 'A finalidade pode ter no máximo 200 caracteres.');
const motivoRecusa = (v) => textoLivre(v, 5, 200,
  'Explique o motivo da recusa (mínimo de 5 caracteres).', 'O motivo pode ter no máximo 200 caracteres.');
const descricaoChamado = (v) => textoLivre(v, 10, 300,
  'Descreva o problema (mínimo de 10 caracteres).', 'A descrição pode ter no máximo 300 caracteres.');
const solucaoChamado = (v) => textoLivre(v, 5, 300,
  'Conte o que foi feito (mínimo de 5 caracteres).', 'O texto pode ter no máximo 300 caracteres.');
const observacao = (v) => textoLivre(v, 0, R.OBS_MAX,
  '', `A observação pode ter no máximo ${R.OBS_MAX} caracteres.`);

/**
 * Regras de data e horário da reserva (igual a HC.validators.reserva).
 * Devolve null quando está tudo certo ou { campo, mensagem }.
 */
function reserva({ data, inicio, fim } = {}) {
  const abre = R.HORA_ABERTURA * 60, fecha = R.HORA_FECHAMENTO * 60;
  if (!D.isISODate(data)) return { campo: 'data', mensagem: 'Escolha a data.' };
  const agora = D.agoraLocal();
  const hoje = agora.data;
  if (data < hoje) return { campo: 'data', mensagem: 'A data não pode estar no passado.' };
  if (D.diffDias(hoje, data) > R.ANTECEDENCIA_MAX_DIAS) {
    return { campo: 'data', mensagem: `Só é possível reservar com até ${R.ANTECEDENCIA_MAX_DIAS} dias de antecedência.` };
  }
  if (!R.DIAS_PERMITIDOS.includes(D.diaDaSemana(data))) {
    return { campo: 'data', mensagem: 'O instituto não funciona neste dia da semana. Escolha outra data.' };
  }
  if (!D.isHora(inicio)) return { campo: 'inicio', mensagem: 'Escolha o horário de início.' };
  if (!D.isHora(fim)) return { campo: 'fim', mensagem: 'Escolha o horário de término.' };
  const i = D.min(inicio), f = D.min(fim);
  if (i % R.PASSO_MIN || f % R.PASSO_MIN) {
    return { campo: 'inicio', mensagem: `Use horários de ${R.PASSO_MIN} em ${R.PASSO_MIN} minutos.` };
  }
  if (i < abre || i >= fecha) return { campo: 'inicio', mensagem: `Escolha um horário entre ${D.hhmm(abre)} e ${D.hhmm(fecha)}.` };
  if (f > fecha) return { campo: 'fim', mensagem: `O instituto fecha às ${D.hhmm(fecha)}.` };
  if (f <= i) return { campo: 'fim', mensagem: 'O término precisa ser depois do início.' };
  if (f - i < R.DURACAO_MIN_MIN) return { campo: 'fim', mensagem: `A reserva precisa ter pelo menos ${D.duracaoTexto(R.DURACAO_MIN_MIN)}.` };
  if (f - i > R.DURACAO_MAX_MIN) return { campo: 'fim', mensagem: `A reserva pode durar no máximo ${D.duracaoTexto(R.DURACAO_MAX_MIN)}.` };
  if (data === hoje && i <= agora.minutos) {
    return { campo: 'inicio', mensagem: 'Esse horário já passou. Escolha um horário mais tarde.' };
  }
  return null;
}

/**
 * Valida e normaliza um recurso (sala ou equipamento), igual a HC.validators.recurso.
 * Devolve { erros: { campo: mensagem }, dados }.
 */
function recurso(d = {}) {
  const erros = {};
  const dados = {
    nome: texto(d.nome).replace(/\s+/g, ' '),
    categoria: d.categoria,
    patrimonio: texto(d.patrimonio).toUpperCase(),
    local: texto(d.local).replace(/\s+/g, ' '),
    capacidade: d.categoria === 'sala' ? Number(d.capacidade) : null,
    descricao: texto(d.descricao),
    status: d.status
  };
  if (!['sala', 'equipamento'].includes(dados.categoria)) erros.categoria = 'Escolha a categoria.';
  if (dados.nome.length < 3) erros.nome = 'Informe o nome (mínimo de 3 caracteres).';
  else if (dados.nome.length > 60) erros.nome = 'O nome pode ter no máximo 60 caracteres.';
  else if (TEM_TAG.test(dados.nome)) erros.nome = MSG_TAG;
  if (!dados.patrimonio) erros.patrimonio = 'Informe o patrimônio ou código de identificação.';
  else if (!/^[A-Z0-9][A-Z0-9\-./ ]{1,29}$/.test(dados.patrimonio)) erros.patrimonio = 'Use letras, números, hífen, ponto ou barra (2 a 30 caracteres).';
  if (dados.local.length < 3) erros.local = 'Informe onde o recurso fica ou é retirado.';
  else if (dados.local.length > 80) erros.local = 'O local pode ter no máximo 80 caracteres.';
  else if (TEM_TAG.test(dados.local)) erros.local = MSG_TAG;
  if (dados.categoria === 'sala') {
    if (!Number.isInteger(dados.capacidade) || dados.capacidade < 1 || dados.capacidade > 500) {
      erros.capacidade = 'Informe a capacidade da sala (1 a 500 pessoas).';
    }
  }
  if (dados.descricao.length > 300) erros.descricao = 'A descrição pode ter no máximo 300 caracteres.';
  else if (TEM_TAG.test(dados.descricao)) erros.descricao = MSG_TAG;
  if (!['disponivel', 'manutencao', 'inativo'].includes(dados.status)) erros.status = 'Escolha o status.';
  return { erros, dados };
}

/**
 * Recebe pares [campo, mensagem] e lança 422 no primeiro que falhou.
 * Ex.: verificar([['nome', nome(x)], ['email', email(y)]])
 */
function verificar(pares) {
  const falha = pares.find(([, msg]) => msg);
  if (falha) throw erro(falha[1], 422, falha[0]);
}

module.exports = {
  normalizarNome, nome, email, matricula, vinculo, senha,
  finalidade, motivoRecusa, descricaoChamado, solucaoChamado, observacao,
  reserva, recurso, verificar
};
