/* =========================================================
   Hora Certa — erro padrão da API
   Toda resposta de erro sai no formato que o front espera:
   { "mensagem": "...", "campo": "email" }   (campo é opcional)
   ========================================================= */
class ApiError extends Error {
  /**
   * @param {string} mensagem  texto mostrado ao usuário
   * @param {number} status    código HTTP (400, 401, 403, 404, 409, 422, 429...)
   * @param {string|null} campo  nome do campo do formulário com problema
   * @param {object|null} extras dados a mais que vão junto na resposta (ex.: { conflito })
   */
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
