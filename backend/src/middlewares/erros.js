const { ApiError } = require('../erros');

// ---------- Erros do PostgreSQL ----------
const UNICOS = {
  usuarios_email_uk: [409, 'email', 'Já existe uma conta com este e-mail. Tente entrar ou recuperar a senha.'],
  usuarios_matricula_uk: [409, 'matricula', 'Esta matrícula/SIAPE já está cadastrada.'],
  recursos_patrimonio_uk: [409, 'patrimonio', 'Já existe um recurso com este patrimônio/identificação.']
};

const CHECKS = {
  usuarios_nome_ck: 'nome', usuarios_email_ck: 'email', usuarios_matricula_ck: 'matricula',
  usuarios_vinculo_ck: 'vinculo', usuarios_discente_ck: 'vinculo', usuarios_foto_ck: 'foto',
  recursos_nome_ck: 'nome', recursos_categoria_ck: 'categoria', recursos_patrimonio_ck: 'patrimonio',
  recursos_local_ck: 'local', recursos_capacidade_ck: 'capacidade', recursos_descricao_ck: 'descricao',
  recursos_status_ck: 'status',
  reservas_horario_ck: 'inicio', reservas_passo_ck: 'inicio', reservas_duracao_ck: 'fim', reservas_dia_ck: 'data',
  reservas_finalidade_ck: 'finalidade', reservas_motivo_ck: 'motivo', reservas_obs_ck: 'obs',
  chamados_descricao_ck: 'descricao', chamados_prioridade_ck: 'prioridade', chamados_solucao_ck: 'solucao'
};

const ERROS_CONEXAO = ['ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT', 'ECONNRESET', 'EAI_AGAIN', '57P01', '57P03', '08000', '08001', '08006'];

// ---------- Conversão de erros ----------
function converter(err) {
  if (err instanceof ApiError) return err;

  if (err.type === 'entity.parse.failed') return new ApiError('O corpo da requisição não é um JSON válido.', 400);
  if (err.type === 'entity.too.large') return new ApiError('Os dados enviados são grandes demais.', 413);

  switch (err.code) {
    case '23505': {
      const u = UNICOS[err.constraint];
      return u ? new ApiError(u[2], u[0], u[1]) : new ApiError('Este registro já existe.', 409);
    }
    case '23P01':
      return new ApiError('Esse horário acabou de ser reservado por outra pessoa. Escolha outro horário.', 409, 'horario');
    case '23514':
      return new ApiError('Algum dado não segue as regras do sistema. Confira os campos e tente de novo.', 422, CHECKS[err.constraint] || null);
    case '23503':
    case '23001':
      return new ApiError('Este registro está ligado a outros dados e não pode ser alterado ou removido.', 409);
    case '23502':
      return new ApiError('Preencha todos os campos obrigatórios.', 422, err.column || null);
    case '22P02': case '22007': case '22008': case '22003': case '22001':
      return new ApiError('Algum dado está em um formato inválido.', 422);
    default:
      break;
  }
  if (ERROS_CONEXAO.includes(err.code) || /timeout|terminated|Connection/i.test(err.message || '')) {
    return new ApiError('Não foi possível falar com o banco de dados agora. Tente de novo em instantes.', 503, null, { interno: err });
  }
  return new ApiError('Erro inesperado. Tente novamente.', 500, null, { interno: err });
}

// ---------- Respostas de erro ----------
function rotaNaoEncontrada(req, res) {
  res.status(404).json({ mensagem: 'Rota não encontrada.' });
}

function tratarErros(err, req, res, next) {
  if (res.headersSent) return next(err);
  const e = converter(err);
  const extras = { ...(e.extras || {}) };
  if (extras.interno) {
    console.error(`[erro ${e.status}] ${req.method} ${req.originalUrl.split('?')[0]}:`, extras.interno);
    delete extras.interno;
  }
  res.status(e.status).json({ mensagem: e.message, ...(e.campo ? { campo: e.campo } : {}), ...extras });
}

module.exports = { rotaNaoEncontrada, tratarErros, converter };
