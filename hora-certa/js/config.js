/* =========================================================
   Hora Certa — configurações gerais do front-end
   Altere aqui as regras de negócio sem mexer no resto do código.
   ========================================================= */
window.HC = window.HC || {};

HC.config = {
  APP_NOME: 'Hora Certa',

  // true  = usa a "API de demonstração" (dados salvos no navegador, localStorage)
  // false = usa a API real em Node.js/Express (veja API_URL e o README)
  USAR_MOCK: true,
  API_URL: 'http://localhost:3000/api',

  // Cadastro e login
  DOMINIO_EMAIL: 'ufam.edu.br',      // só aceita e-mails @ufam.edu.br
  SENHA_MIN: 8,
  SENHA_MAX: 64,
  MAX_TENTATIVAS_LOGIN: 5,           // depois disso a conta é bloqueada por um tempo
  BLOQUEIO_MIN: 5,                   // minutos de bloqueio
  TOKEN_RECUPERACAO_MIN: 30,         // validade do link de "esqueci minha senha"
  SESSAO_HORAS: 8,                   // sessão normal
  SESSAO_LEMBRAR_DIAS: 7,            // quando marca "Manter conectado"

  // Reservas
  EXIGIR_APROVACAO: true,            // reservas de usuários comuns ficam "Aguardando aprovação" até um gestor decidir
  HORA_ABERTURA: 7,                  // 07:00
  HORA_FECHAMENTO: 22,               // 22:00
  DIAS_PERMITIDOS: [1, 2, 3, 4, 5, 6], // 0 = domingo ... 6 = sábado
  PASSO_MIN: 30,                     // horários de 30 em 30 minutos
  DURACAO_MIN_MIN: 30,               // duração mínima (minutos)
  DURACAO_MAX_MIN: 240,              // duração máxima (minutos) = 4 horas
  ANTECEDENCIA_MAX_DIAS: 60,         // até quantos dias à frente pode reservar

  ITENS_POR_PAGINA: 9,
  LATENCIA_MOCK_MS: 250              // simula o tempo de resposta do servidor
};
