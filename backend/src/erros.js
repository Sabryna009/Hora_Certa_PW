// ---------- Erro padrão da API ----------
class ApiError extends Error {
  constructor(mensagem, status = 400, campo = null, extras = null) {
    super(mensagem);
    this.name = 'ApiError';
    this.status = status;
    this.campo = campo;
    this.extras = extras;
  }
}

const erro = (mensagem, status, campo, extras) => new ApiError(mensagem, status, campo, extras);

module.exports = { ApiError, erro };
