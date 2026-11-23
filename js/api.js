/* =========================================================
   Hora Certa — camada de comunicação com o servidor
   Todas as páginas chamam HC.api.*. Com USAR_MOCK = true as chamadas
   vão para a API de demonstração (mock-db.js); com false viram
   requisições fetch() para a API Express (rotas listadas no README).
   ========================================================= */
(function () {
  'use strict';
  const cfg = HC.config, ApiError = HC.ApiError, U = HC.utils;

  /** Executa uma função da API de demonstração com um pequeno atraso. */
  function mock(fn) {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        try { resolve(U.clone(fn(HC.mockDb, idUsuario()))); }
        catch (e) {
          if (e instanceof ApiError) reject(e);
          else { console.error(e); reject(new ApiError('Erro inesperado. Tente novamente.', 500)); }
        }
      }, cfg.LATENCIA_MOCK_MS);
    });
  }
  function idUsuario() {
    const u = HC.auth.usuario();
    return u ? u.id : null;
  }

  /** Requisição real para a API Express. */
  async function request(metodo, caminho, corpo, query) {
    let url = cfg.API_URL + caminho;
    if (query) {
      const p = new URLSearchParams();
      Object.entries(query).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') p.append(k, v); });
      const s = p.toString();
      if (s) url += '?' + s;
    }
    const headers = { Accept: 'application/json' };
    if (corpo !== undefined) headers['Content-Type'] = 'application/json';
    const t = HC.auth.token();
    if (t) headers.Authorization = 'Bearer ' + t;

    let resp;
    try {
      resp = await fetch(url, { method: metodo, headers, body: corpo !== undefined ? JSON.stringify(corpo) : undefined });
    } catch (e) {
      throw new ApiError('Não foi possível conectar ao servidor. Verifique sua conexão e tente de novo.', 0);
    }
    let dados = null;
    const texto = await resp.text();
    if (texto) { try { dados = JSON.parse(texto); } catch (e) { dados = null; } }
    if (resp.status === 401 && !caminho.startsWith('/auth/')) HC.auth.expirou();
    if (!resp.ok) {
      throw new ApiError((dados && dados.mensagem) || `Erro ${resp.status}. Tente novamente.`, resp.status, dados && dados.campo, dados);
    }
    return dados;
  }

  const M = cfg.USAR_MOCK;

  HC.api = {
    // ---------------- Autenticação ----------------
    login: (email, senha) => M ? mock((db) => db.login(email, senha)) : request('POST', '/auth/login', { email, senha }),
    cadastrar: (dados) => M ? mock((db) => db.cadastrar(dados)) : request('POST', '/auth/cadastro', dados),
    solicitarRecuperacao: (email) => M ? mock((db) => db.solicitarRecuperacao(email)) : request('POST', '/auth/recuperar-senha', { email }),
    validarToken: (token) => M ? mock((db) => db.validarToken(token)) : request('GET', '/auth/redefinir-senha/' + encodeURIComponent(token)),
    redefinirSenha: (token, senha) => M ? mock((db) => db.redefinirSenha(token, senha)) : request('POST', '/auth/redefinir-senha', { token, senha }),

    // ---------------- Usuário ----------------
    meusDados: () => M ? mock((db, uid) => db.usuarioPublico(uid)) : request('GET', '/usuarios/me'),
    atualizarPerfil: (dados) => M ? mock((db, uid) => db.atualizarPerfil(uid, dados)) : request('PUT', '/usuarios/me', dados),
    alterarSenha: (atual, nova) => M ? mock((db, uid) => db.alterarSenha(uid, { atual, nova })) : request('PUT', '/usuarios/me/senha', { atual, nova }),
    atualizarFoto: (foto) => M ? mock((db, uid) => db.atualizarFoto(uid, foto)) : request('PUT', '/usuarios/me/foto', { foto }),
    removerFoto: () => M ? mock((db, uid) => db.removerFoto(uid)) : request('DELETE', '/usuarios/me/foto'),
    // Pedidos de acesso: tipo = 'tecnico' ou 'gestor'
    solicitarAcesso: (tipo) => M ? mock((db, uid) => db.solicitarAcesso(uid, tipo)) : request('POST', '/usuarios/me/solicitar-acesso', { tipo }),
    cancelarSolicitacaoAcesso: () => M ? mock((db, uid) => db.cancelarSolicitacaoAcesso(uid)) : request('DELETE', '/usuarios/me/solicitar-acesso'),
    listarSolicitacoesAcesso: () => M ? mock((db, uid) => db.listarSolicitacoesAcesso(uid)) : request('GET', '/usuarios/solicitacoes-acesso'),
    decidirSolicitacaoAcesso: (id, aprovar) => M ? mock((db, uid) => db.decidirSolicitacaoAcesso(uid, id, aprovar)) : request('POST', `/usuarios/${id}/decisao-acesso`, { aprovar }),
    listarUsuarios: (f = {}) => M ? mock((db, uid) => db.listarUsuarios(uid, f)) : request('GET', '/usuarios', undefined, f),
    alterarPerfilUsuario: (id, perfil) => M ? mock((db, uid) => db.alterarPerfilUsuario(uid, id, perfil)) : request('PATCH', `/usuarios/${id}/perfil`, { perfil }),

    // ---------------- Recursos ----------------
    listarRecursos: (f = {}) => M ? mock((db, uid) => db.listarRecursos(uid, f)) : request('GET', '/recursos', undefined, f),
    obterRecurso: (id) => M ? mock((db, uid) => db.obterRecurso(uid, id)) : request('GET', '/recursos/' + id),
    criarRecurso: (dados) => M ? mock((db, uid) => db.criarRecurso(uid, dados)) : request('POST', '/recursos', dados),
    atualizarRecurso: (id, dados) => M ? mock((db, uid) => db.atualizarRecurso(uid, id, dados)) : request('PUT', '/recursos/' + id, dados),
    alterarStatusRecurso: (id, status) => M ? mock((db, uid) => db.alterarStatusRecurso(uid, id, status)) : request('PATCH', `/recursos/${id}/status`, { status }),
    resumoRecurso: (id) => M ? mock((db, uid) => db.resumoRecurso(uid, id)) : request('GET', `/recursos/${id}/resumo`),
    excluirRecurso: (id) => M ? mock((db, uid) => db.excluirRecurso(uid, id)) : request('DELETE', '/recursos/' + id),
    ocupacao: (id, de, ate) => M ? mock((db, uid) => db.ocupacao(uid, id, de, ate)) : request('GET', `/recursos/${id}/ocupacao`, undefined, { de, ate: ate || de }),
    disponibilidade: (q) => M ? mock((db, uid) => db.disponibilidade(uid, q)) : request('GET', '/recursos/disponibilidade', undefined, q),

    // ---------------- Reservas ----------------
    criarReserva: (dados) => M ? mock((db, uid) => db.criarReserva(uid, dados)) : request('POST', '/reservas', dados),
    minhasReservas: (f = {}) => M ? mock((db, uid) => db.minhasReservas(uid, f)) : request('GET', '/reservas/minhas', undefined, f),
    obterReserva: (id) => M ? mock((db, uid) => db.obterReserva(uid, id)) : request('GET', '/reservas/' + id),
    cancelarReserva: (id) => M ? mock((db, uid) => db.cancelarReserva(uid, id)) : request('PATCH', `/reservas/${id}/cancelar`, {}),
    todasReservas: (f = {}) => M ? mock((db, uid) => db.todasReservas(uid, f)) : request('GET', '/reservas', undefined, f),
    estatisticas: () => M ? mock((db, uid) => db.estatisticas(uid)) : request('GET', '/gestor/estatisticas'),

    // ---------------- Aprovação de reservas ----------------
    aprovarReserva: (id) => M ? mock((db, uid) => db.decidirReserva(uid, id, true)) : request('PATCH', `/reservas/${id}/aprovar`, {}),
    recusarReserva: (id, motivo) => M ? mock((db, uid) => db.decidirReserva(uid, id, false, motivo)) : request('PATCH', `/reservas/${id}/recusar`, { motivo }),
    avisos: () => M ? mock((db, uid) => db.avisos(uid)) : request('GET', '/reservas/avisos'),
    marcarAvisosVistos: (ids) => M ? mock((db, uid) => db.marcarAvisosVistos(uid, ids)) : request('POST', '/reservas/avisos/vistos', { ids }),

    // ---------------- Atendimento (técnicos e gestores) ----------------
    agendaAtendimento: (data) => M ? mock((db, uid) => db.agendaAtendimento(uid, data)) : request('GET', '/atendimento/agenda', undefined, { data }),
    registrarRetirada: (id, obs) => M ? mock((db, uid) => db.registrarRetirada(uid, id, obs)) : request('PATCH', `/reservas/${id}/retirada`, { obs }),
    registrarDevolucao: (id, dados) => M ? mock((db, uid) => db.registrarDevolucao(uid, id, dados)) : request('PATCH', `/reservas/${id}/devolucao`, dados),
    estatisticasEquipe: () => M ? mock((db, uid) => db.estatisticasEquipe(uid)) : request('GET', '/atendimento/estatisticas'),
    listarChamados: (f = {}) => M ? mock((db, uid) => db.listarChamados(uid, f)) : request('GET', '/chamados', undefined, f),
    abrirChamado: (dados) => M ? mock((db, uid) => db.abrirChamado(uid, dados)) : request('POST', '/chamados', dados),
    iniciarChamado: (id) => M ? mock((db, uid) => db.iniciarChamado(uid, id)) : request('PATCH', `/chamados/${id}/iniciar`, {}),
    concluirChamado: (id, dados) => M ? mock((db, uid) => db.concluirChamado(uid, id, dados)) : request('PATCH', `/chamados/${id}/concluir`, dados)
  };

  /** Em caso de 401 na demonstração, manda para o login. */
  HC.tratarErroApi = function (e) {
    if (e && e.status === 401 && !e.campo) { HC.auth.expirou(); return true; }
    return false;
  };
})();
