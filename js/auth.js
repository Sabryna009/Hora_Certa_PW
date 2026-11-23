(function () {
  'use strict';
  const cfg = HC.config;
  const CHAVE = 'hc_sessao';

  function limpar() {
    localStorage.removeItem(CHAVE);
    sessionStorage.removeItem(CHAVE);
  }
  function ler() {
    const bruto = localStorage.getItem(CHAVE) || sessionStorage.getItem(CHAVE);
    if (!bruto) return null;
    try {
      const s = JSON.parse(bruto);
      if (!s || !s.usuario || Date.now() > s.expiraEm) { limpar(); return null; }
      return s;
    } catch (e) { limpar(); return null; }
  }
  function gravar(s) {
    (s.lembrar ? localStorage : sessionStorage).setItem(CHAVE, JSON.stringify(s));
  }

  function salvar({ token, usuario }, lembrar = false) {
    limpar();
    const horas = lembrar ? cfg.SESSAO_LEMBRAR_DIAS * 24 : cfg.SESSAO_HORAS;
    gravar({ token, usuario, lembrar: !!lembrar, expiraEm: Date.now() + horas * 3600000 });
  }

  function sessao() {
    const s = ler();
    if (s && cfg.USAR_MOCK && HC.mockDb) {
      const u = HC.mockDb.usuarioPublico(s.usuario.id);
      if (!u) { limpar(); return null; }
      s.usuario = u;
    }
    return s;
  }
  const usuario = () => { const s = sessao(); return s ? s.usuario : null; };
  const token = () => { const s = ler(); return s ? s.token : null; };
  const ehGestor = () => { const u = usuario(); return !!u && u.perfil === 'gestor'; };

  function atualizarUsuario(u) {
    const s = ler();
    if (!s) return;
    s.usuario = u;
    gravar(s);
  }

  function destinoPosLogin() {
    const next = new URLSearchParams(location.search).get('next');
    if (next && /^[a-z0-9-]+\.html(\?[^#<>"']*)?$/i.test(next) && !/^(index|cadastro|recuperar-senha|redefinir-senha|gestor-login)\.html/i.test(next)) {
      return next;
    }
    return paginaInicial((ler() || {}).usuario);
  }

  function paginaInicial(usuario) {
    if (!usuario) return 'inicio.html';
    if (usuario.perfil === 'gestor') return 'gestor-painel.html';
    if (usuario.perfil === 'tecnico') return 'tecnico-agenda.html';
    return 'inicio.html';
  }

  const PAGINAS_LIVRES_TECNICO = ['perfil.html'];

  function exigirLogin(opcoes = {}) {
    const s = sessao();
    if (!s) {
      const atual = (location.pathname.split('/').pop() || 'inicio.html') + location.search;
      location.replace('index.html?next=' + encodeURIComponent(atual));
      return null;
    }
    const pagina = location.pathname.split('/').pop() || 'inicio.html';
    if (!opcoes.perfil && s.usuario.perfil === 'tecnico' && !PAGINAS_LIVRES_TECNICO.includes(pagina)) {
      HC.ui && HC.ui.flash('Técnicos não fazem reservas. Use a Agenda do dia e a Manutenção.', 'info');
      location.replace(paginaInicial(s.usuario));
      return null;
    }
    const aceitos = opcoes.perfil ? [].concat(opcoes.perfil) : null;
    if (aceitos && !aceitos.includes(s.usuario.perfil)) {
      const msg = aceitos.length === 1 && aceitos[0] === 'gestor' ? 'Essa página é só para gestores.' : 'Essa página é só para a equipe (técnicos e gestores).';
      HC.ui && HC.ui.flash(msg, 'erro');
      location.replace(paginaInicial(s.usuario));
      return null;
    }
    return s.usuario;
  }

  function sair(mensagem = 'Você saiu da sua conta.') {
    limpar();
    HC.ui && HC.ui.flash(mensagem, 'sucesso');
    location.href = 'index.html';
  }

  function expirou() {
    limpar();
    HC.ui && HC.ui.flash('Sua sessão expirou. Entre novamente.', 'erro');
    const atual = (location.pathname.split('/').pop() || 'inicio.html') + location.search;
    location.replace('index.html?next=' + encodeURIComponent(atual));
  }

  let sincronizando = null;
  function sincronizar() {
    if (cfg.USAR_MOCK || !HC.api || !ler()) return Promise.resolve();
    if (sincronizando) return sincronizando;
    sincronizando = HC.api.meusDados().then((atual) => {
      const s = ler();
      if (!s || !atual || JSON.stringify(s.usuario) === JSON.stringify(atual)) return;
      const perfilAntes = s.usuario.perfil;
      atualizarUsuario(atual);
      if (atual.perfil !== perfilAntes) {
        const nomes = { comum: 'usuário comum', tecnico: 'técnico', gestor: 'gestor' };
        HC.ui && HC.ui.flash(`Seu acesso foi atualizado: agora você é ${nomes[atual.perfil] || atual.perfil}.`, 'info');
        location.replace(paginaInicial(atual));
      }
    }).catch(() => {  });
    return sincronizando;
  }

  HC.auth = { salvar, sessao, usuario, token, ehGestor, atualizarUsuario, destinoPosLogin, paginaInicial, exigirLogin, sair, expirou, limpar, sincronizar };
})();
