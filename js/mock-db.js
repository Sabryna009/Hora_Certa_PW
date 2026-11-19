/* =========================================================
   Hora Certa — API DE DEMONSTRAÇÃO (simula o back-end)
   Guarda tudo no localStorage do navegador para o front funcionar
   sozinho. Quando o back-end Node/Express estiver pronto, mude
   HC.config.USAR_MOCK para false: este arquivo deixa de ser usado.

   ATENÇÃO: aqui a senha usa um "hash" simples só para demonstração.
   No servidor de verdade use bcrypt e nunca guarde senha em texto.
   ========================================================= */
(function () {
  'use strict';
  const cfg = HC.config, U = HC.utils, V = HC.validators, ApiError = HC.ApiError;
  const CHAVE = 'hc_db_v1';
  let db = null;

  const erro = (msg, status = 400, campo = null, dados = null) => new ApiError(msg, status, campo, dados);

  function hash(s) {
    const str = 'hc$' + s;
    let h1 = 0x811c9dc5, h2 = 5381;
    for (let i = 0; i < str.length; i++) {
      h1 ^= str.charCodeAt(i); h1 = Math.imul(h1, 0x01000193) >>> 0;
      h2 = (Math.imul(h2, 33) ^ str.charCodeAt(i)) >>> 0;
    }
    return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
  }
  function tokenAleatorio() {
    const a = new Uint8Array(16);
    (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach((_, i) => { a[i] = Math.floor(Math.random() * 256); });
    return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
  }

  function salvar() {
    try { localStorage.setItem(CHAVE, JSON.stringify(db)); } catch (e) { console.error('Não foi possível salvar os dados', e); }
  }
  function carregar() {
    if (db) return db;
    try { db = JSON.parse(localStorage.getItem(CHAVE)); } catch (e) { db = null; }
    if (db && (db.versao === 1 || db.versao === 2)) migrar(); // mantém os dados que você já criou
    if (!db || db.versao !== 3) { db = semente(); salvar(); }
    return db;
  }
  /** Atualiza dados salvos por versões antigas do site, sem apagar nada. */
  function migrar() {
    db.usuarios.forEach((u) => {
      if (u.solicitacaoAcesso === undefined) u.solicitacaoAcesso = u.solicitouGestor ? 'gestor' : null;
      delete u.solicitouGestor;
    });
    db.reservas.forEach((r) => {
      ['decididoPor', 'decididoEm', 'motivoRecusa', 'retiradaEm', 'retiradaPor', 'devolucaoEm', 'devolucaoPor', 'estadoDevolucao', 'obsEntrega']
        .forEach((k) => { if (r[k] === undefined) r[k] = null; });
      if (r.avisoPendente === undefined) r.avisoPendente = false;
    });
    db.chamados = db.chamados || [];
    db.seq.chamado = db.seq.chamado || 0;
    db.versao = 3;
    salvar();
  }
  function codigo(n) { return `R-${new Date().getFullYear()}-${String(n).padStart(4, '0')}`; }

  // ---------- Dados iniciais (datas relativas ao dia em que o site é aberto) ----------
  function semente() {
    const hoje = new Date();
    const d = (n) => U.toISO(U.addDays(hoje, n));
    const agora = new Date().toISOString();
    const horasAtras = (h) => new Date(Date.now() - h * 3600000).toISOString();

    // Só o gestor vem cadastrado. Usuários comuns e técnicos criam a própria conta
    // em "Criar conta"; o acesso de técnico é liberado pelo gestor.
    const usuarios = [{
      id: 'u1', nome: 'Carlos Lima', email: 'carlos.lima@ufam.edu.br', matricula: '1784512',
      vinculo: 'docente', perfil: 'gestor', senhaHash: hash('Gestor123'),
      solicitacaoAcesso: null, solicitadoEm: null, criadoEm: agora
    }];

    // ---------- Recursos ----------
    const recursos = [];
    const R = (nome, categoria, patrimonio, local, capacidade, descricao, status = 'disponivel') => {
      const r = { id: 'r' + (recursos.length + 1), nome, categoria, patrimonio, local, capacidade, descricao, status, criadoEm: agora, atualizadoEm: agora };
      recursos.push(r);
      return r;
    };
    const andar = (num) => `${Math.floor(num / 100)}º andar`;

    // Bloco A: salas de aula 103–113, 203–213 e 303–313 (o primeiro número é o andar)
    [1, 2, 3].forEach((a) => {
      for (let s = 3; s <= 13; s++) {
        const num = a * 100 + s;
        const grande = s >= 11; // as últimas de cada andar são maiores
        R(`Sala ${num}`, 'sala', `A-${num}`, `Bloco A · ${andar(num)}`, grande ? 60 : 40,
          grande ? 'Sala de aula grande com quadro branco, ar-condicionado e caixa de som.' : 'Sala de aula com quadro branco e ar-condicionado.');
      }
    });

    // Bloco D: laboratórios 107–113, 207–213 e 307–313
    const tiposLab = [
      ['Informática', 30, 'Laboratório com 30 computadores, projetor fixo e ar-condicionado.'],
      ['Física', 25, 'Bancadas para experimentos de Física e armário de equipamentos.'],
      ['Química', 20, 'Bancadas com pia, capela de exaustão e chuveiro de emergência.'],
      ['Eletrônica', 25, 'Bancadas com osciloscópios, fontes e multímetros.'],
      ['Redes', 25, 'Computadores, racks e equipamentos de rede para práticas.'],
      ['Biologia', 20, 'Microscópios e bancadas para práticas de Biologia.'],
      ['Informática', 30, 'Laboratório com 30 computadores e ar-condicionado.']
    ];
    [1, 2, 3].forEach((a) => {
      for (let s = 7; s <= 13; s++) {
        const num = a * 100 + s;
        const [tipo, cap, desc] = tiposLab[s - 7];
        R(`Laboratório ${num}`, 'sala', `D-${num}`, `Bloco D · ${andar(num)} · Lab. de ${tipo}`, cap, desc);
      }
    });

    // Projetores: cada um fica guardado em uma sala ou laboratório
    R('Projetor Epson 01', 'equipamento', 'PAT-004811', 'Sala 104 · Bloco A', null, 'Projetor multimídia com cabo HDMI, adaptador VGA e controle remoto.');
    R('Projetor BenQ 02', 'equipamento', 'PAT-004812', 'Sala 204 · Bloco A', null, 'Projetor multimídia com cabo HDMI.');
    R('Projetor Epson 03', 'equipamento', 'PAT-004813', 'Sala 306 · Bloco A', null, 'Projetor multimídia com cabo HDMI e controle remoto.');
    const projD = R('Projetor BenQ 04', 'equipamento', 'PAT-004814', 'Laboratório 208 · Bloco D', null, 'Projetor multimídia com cabo HDMI.', 'manutencao');
    R('Projetor Epson 05', 'equipamento', 'PAT-004815', 'Laboratório 310 · Bloco D', null, 'Projetor multimídia com cabo HDMI e adaptador VGA.');
    // Outros equipamentos
    R('Notebook Dell 01', 'equipamento', 'PAT-005101', 'Secretaria acadêmica · Bloco A', null, 'Notebook com carregador e mouse.');
    R('Notebook Lenovo 02', 'equipamento', 'PAT-005102', 'Secretaria acadêmica · Bloco A', null, 'Notebook com carregador.');

    // Uma sala em manutenção
    const sala108 = recursos.find((r) => r.patrimonio === 'A-108');
    sala108.status = 'manutencao';

    // ---------- Aulas já marcadas pelo gestor (mostram salas ocupadas) ----------
    const reservas = [];
    let n = 0;
    const aulas = [['08:00', '10:00'], ['10:00', '12:00'], ['14:00', '16:00'], ['16:00', '18:00'], ['19:00', '21:00']];
    const disciplinas = ['Aula de Cálculo I', 'Aula de Programação', 'Aula de Física Geral', 'Aula de Estruturas de Dados',
      'Aula de Banco de Dados', 'Aula de Química Geral', 'Aula de Engenharia de Software', 'Aula de Redes de Computadores'];
    const salas = recursos.filter((r) => r.categoria === 'sala' && r.status === 'disponivel');
    for (let dia = 0; dia <= 6; dia++) {
      const data = U.addDays(hoje, dia);
      if (!cfg.DIAS_PERMITIDOS.includes(data.getDay())) continue; // não marca aula em dia sem funcionamento
      salas.forEach((r, i) => {
        if ((i + dia) % 3 !== 0) return; // mais ou menos 1 a cada 3 salas tem aula no dia
        const [inicio, fim] = aulas[(i + dia) % aulas.length];
        n++;
        reservas.push({
          id: n, codigo: codigo(n), recursoId: r.id, usuarioId: 'u1', data: d(dia), inicio, fim,
          finalidade: disciplinas[(i + dia) % disciplinas.length], status: 'ativa',
          canceladoPor: null, canceladoEm: null, decididoPor: 'u1', decididoEm: agora,
          motivoRecusa: null, avisoPendente: false,
          retiradaEm: null, retiradaPor: null, devolucaoEm: null, devolucaoPor: null, estadoDevolucao: null, obsEntrega: null,
          criadoEm: horasAtras(72)
        });
      });
    }
    // Aulas de hoje que já começaram: a chave já foi retirada (e devolvida, se a aula acabou)
    const agoraMs = Date.now();
    reservas.forEach((r) => {
      const ini = U.dt(r.data, r.inicio).getTime(), fim = U.dt(r.data, r.fim).getTime();
      if (ini > agoraMs) return;
      r.retiradaEm = new Date(ini - 5 * 60000).toISOString(); r.retiradaPor = 'u1';
      if (fim <= agoraMs) { r.devolucaoEm = new Date(fim - 5 * 60000).toISOString(); r.devolucaoPor = 'u1'; r.estadoDevolucao = 'ok'; }
    });

    // ---------- Chamados de manutenção ----------
    const chamados = [
      { id: 1, codigo: 'CH-0001', recursoId: sala108.id, descricao: 'Ar-condicionado pingando água em cima das carteiras.', prioridade: 'media', status: 'aberto',
        origem: 'manual', reservaId: null, abertoPor: 'u1', abertoEm: horasAtras(2 * 24), iniciadoPor: null, iniciadoEm: null,
        concluidoPor: null, concluidoEm: null, solucao: null },
      { id: 2, codigo: 'CH-0002', recursoId: projD.id, descricao: 'Projetor desliga sozinho depois de 10 minutos.', prioridade: 'alta', status: 'aberto',
        origem: 'manual', reservaId: null, abertoPor: 'u1', abertoEm: horasAtras(3 * 24), iniciadoPor: null, iniciadoEm: null,
        concluidoPor: null, concluidoEm: null, solucao: null }
    ];

    return { versao: 3, usuarios, recursos, reservas, chamados, tokens: [], tentativas: {}, seq: { reserva: n, recurso: recursos.length, usuario: usuarios.length, chamado: chamados.length } };
  }

  // ---------- Ajudantes ----------
  const publico = (u) => u && ({
    id: u.id, nome: u.nome, email: u.email, matricula: u.matricula, vinculo: u.vinculo,
    perfil: u.perfil, solicitacaoAcesso: u.solicitacaoAcesso || null, solicitadoEm: u.solicitadoEm || null, solicitouGestor: u.solicitacaoAcesso === 'gestor',
    criadoEm: u.criadoEm, foto: u.foto || null
  });
  const usuarioPor = (id) => carregar().usuarios.find((u) => u.id === id);
  function exigirUsuario(uid) {
    const u = usuarioPor(uid);
    if (!u) throw erro('Sua sessão expirou. Entre novamente.', 401);
    return u;
  }
  function exigirGestor(uid) {
    const u = exigirUsuario(uid);
    if (u.perfil !== 'gestor') throw erro('Acesso permitido apenas para gestores.', 403);
    return u;
  }
  /** Equipe de atendimento: técnicos e gestores. */
  function exigirEquipe(uid) {
    const u = exigirUsuario(uid);
    if (u.perfil !== 'tecnico' && u.perfil !== 'gestor') throw erro('Acesso permitido apenas para técnicos e gestores.', 403);
    return u;
  }
  const recursoPor = (id) => carregar().recursos.find((r) => r.id === id);
  const inicioDe = (r) => U.dt(r.data, r.inicio).getTime();
  const fimDe = (r) => U.dt(r.data, r.fim).getTime();
  /** Estados que seguram o horário (ninguém mais pode reservar por cima). */
  const OCUPA = ['ativa', 'pendente'];
  function situacao(r) {
    if (r.status === 'cancelada') return 'cancelada';
    if (r.status === 'recusada') return 'recusada';
    const agora = Date.now();
    if (r.status === 'pendente') return agora < inicioDe(r) ? 'pendente' : 'expirada';
    if (agora < inicioDe(r)) return 'confirmada';
    if (agora < fimDe(r)) return 'andamento';
    return 'concluida';
  }
  function enriquecer(r, u) {
    const rec = recursoPor(r.recursoId);
    const dono = usuarioPor(r.usuarioId);
    const gestor = u.perfil === 'gestor';
    const equipe = gestor || u.perfil === 'tecnico';
    const minha = r.usuarioId === u.id;
    const sit = situacao(r);
    return {
      ...r,
      situacao: sit,
      minha,
      recurso: rec ? { id: rec.id, nome: rec.nome, categoria: rec.categoria, local: rec.local, status: rec.status }
        : { id: r.recursoId, nome: 'Recurso removido', categoria: '', local: '', status: 'inativo' },
      solicitante: (equipe || minha) && dono ? { id: dono.id, nome: dono.nome, vinculo: dono.vinculo, email: dono.email } : null,
      podeCancelar: (sit === 'confirmada' || sit === 'pendente') && (minha || gestor),
      podeDecidir: gestor && sit === 'pendente'
    };
  }
  const sobrepoe = (a1, a2, b1, b2) => a1 < b2 && b1 < a2;
  function conflitos(recursoId, data, inicio, fim, ignorarId = null) {
    const i = U.min(inicio), f = U.min(fim);
    return carregar().reservas.filter((r) => r.recursoId === recursoId && OCUPA.includes(r.status) && r.data === data &&
      r.id !== ignorarId && sobrepoe(i, f, U.min(r.inicio), U.min(r.fim)));
  }
  function cancelarFuturas(recursoId) {
    const agora = Date.now();
    let n = 0;
    db.reservas.forEach((r) => {
      if (r.recursoId === recursoId && OCUPA.includes(r.status) && inicioDe(r) > agora) {
        r.status = 'cancelada'; r.canceladoPor = 'gestor'; r.canceladoEm = new Date().toISOString(); n++;
      }
    });
    return n;
  }

  // =====================================================================
  // AUTENTICAÇÃO
  // =====================================================================
  function login(email, senha) {
    carregar();
    const e = String(email || '').trim().toLowerCase();
    if (!e || !senha) throw erro('Informe e-mail e senha.');
    const agora = Date.now();
    let reg = db.tentativas[e];
    if (reg && reg.ate && reg.ate <= agora) { reg = null; delete db.tentativas[e]; }
    if (reg && reg.ate) {
      const m = Math.ceil((reg.ate - agora) / 60000);
      throw erro(`Muitas tentativas sem sucesso. Tente de novo em ${m} min ou redefina sua senha.`, 429);
    }
    const u = db.usuarios.find((x) => x.email === e);
    if (!u || u.senhaHash !== hash(senha)) {
      reg = reg || { count: 0 };
      reg.count++;
      if (reg.count >= cfg.MAX_TENTATIVAS_LOGIN) {
        reg.ate = agora + cfg.BLOQUEIO_MIN * 60000;
        db.tentativas[e] = reg; salvar();
        throw erro(`Acesso bloqueado por ${cfg.BLOQUEIO_MIN} minutos após ${cfg.MAX_TENTATIVAS_LOGIN} tentativas erradas.`, 429);
      }
      db.tentativas[e] = reg; salvar();
      const restam = cfg.MAX_TENTATIVAS_LOGIN - reg.count;
      throw erro(`E-mail ou senha incorretos.${restam <= 2 ? ` Restam ${restam} tentativa(s) antes do bloqueio.` : ''}`, 401);
    }
    delete db.tentativas[e]; salvar();
    return { token: 'mock.' + u.id, usuario: publico(u) };
  }

  function cadastrar(d) {
    carregar();
    const dados = {
      nome: String(d.nome || '').trim().replace(/\s+/g, ' '),
      email: String(d.email || '').trim().toLowerCase(),
      matricula: String(d.matricula || '').trim(),
      vinculo: d.vinculo,
      senha: d.senha
    };
    const checks = [['nome', V.nome(dados.nome)], ['email', V.email(dados.email)], ['matricula', V.matricula(dados.matricula)],
      ['vinculo', V.vinculo(dados.vinculo)], ['senha', V.senha(dados.senha)]];
    const falha = checks.find(([, m]) => m);
    if (falha) throw erro(falha[1], 422, falha[0]);
    if (db.usuarios.some((u) => u.email === dados.email)) throw erro('Já existe uma conta com este e-mail. Tente entrar ou recuperar a senha.', 409, 'email');
    if (db.usuarios.some((u) => u.matricula === dados.matricula)) throw erro('Esta matrícula/SIAPE já está cadastrada.', 409, 'matricula');
    db.seq.usuario++;
    const u = {
      id: 'u' + db.seq.usuario, nome: dados.nome, email: dados.email, matricula: dados.matricula, vinculo: dados.vinculo,
      perfil: 'comum', senhaHash: hash(dados.senha), solicitacaoAcesso: null, solicitadoEm: null, criadoEm: new Date().toISOString()
    };
    db.usuarios.push(u); salvar();
    return { token: 'mock.' + u.id, usuario: publico(u) };
  }

  function solicitarRecuperacao(email) {
    carregar();
    const e = String(email || '').trim().toLowerCase();
    const msg = V.email(e);
    if (msg) throw erro(msg, 422, 'email');
    const u = db.usuarios.find((x) => x.email === e);
    let linkDemo = null;
    if (u) {
      const token = tokenAleatorio();
      db.tokens = db.tokens.filter((t) => t.usuarioId !== u.id);
      db.tokens.push({ token, usuarioId: u.id, expira: Date.now() + cfg.TOKEN_RECUPERACAO_MIN * 60000, usado: false });
      salvar();
      linkDemo = 'redefinir-senha.html?token=' + token;
    }
    // A mensagem é sempre a mesma, para não revelar quais e-mails têm conta.
    return { mensagem: 'Se o e-mail estiver cadastrado, você receberá um link para criar uma nova senha.', linkDemo };
  }

  function tokenValido(token) {
    const t = carregar().tokens.find((x) => x.token === token);
    if (!t || t.usado || t.expira < Date.now()) throw erro('Este link é inválido ou já expirou. Peça um novo.', 400);
    return t;
  }
  function validarToken(token) {
    const t = tokenValido(token);
    const u = usuarioPor(t.usuarioId);
    const [nomeEmail, dominio] = u.email.split('@');
    return { emailMascarado: nomeEmail.slice(0, 2) + '•••@' + dominio };
  }
  function redefinirSenha(token, senha) {
    const t = tokenValido(token);
    const msg = V.senha(senha);
    if (msg) throw erro(msg, 422, 'senha');
    const u = usuarioPor(t.usuarioId);
    u.senhaHash = hash(senha);
    t.usado = true;
    delete db.tentativas[u.email];
    salvar();
    return { ok: true };
  }

  // =====================================================================
  // USUÁRIO
  // =====================================================================
  function atualizarPerfil(uid, d) {
    const u = exigirUsuario(uid);
    const nome = String(d.nome || '').trim().replace(/\s+/g, ' ');
    const m1 = V.nome(nome); if (m1) throw erro(m1, 422, 'nome');
    const m2 = V.vinculo(d.vinculo); if (m2) throw erro(m2, 422, 'vinculo');
    // "Técnico administrativo" só é escolhido no cadastro: pelo perfil não dá para virar nem deixar de ser.
    if (d.vinculo !== u.vinculo && (d.vinculo === 'tecnico' || u.vinculo === 'tecnico')) {
      throw erro('O vínculo de técnico administrativo não pode ser alterado pelo perfil. Procure a secretaria.', 403, 'vinculo');
    }
    u.nome = nome; u.vinculo = d.vinculo;
    if (u.vinculo === 'discente') { u.solicitacaoAcesso = null; u.solicitadoEm = null; }
    if (u.vinculo === 'docente' && u.solicitacaoAcesso === 'tecnico') { u.solicitacaoAcesso = null; u.solicitadoEm = null; }
    salvar();
    return publico(u);
  }
  function alterarSenha(uid, { atual, nova }) {
    const u = exigirUsuario(uid);
    if (!atual) throw erro('Informe sua senha atual.', 422, 'atual');
    if (u.senhaHash !== hash(atual)) throw erro('Senha atual incorreta.', 401, 'atual');
    const m = V.senha(nova); if (m) throw erro(m, 422, 'nova');
    if (nova === atual) throw erro('A nova senha precisa ser diferente da atual.', 422, 'nova');
    u.senhaHash = hash(nova); salvar();
    return { ok: true };
  }
  /** Foto de perfil: recebe a imagem já reduzida (256×256) em data URL. */
  function atualizarFoto(uid, foto) {
    const u = exigirUsuario(uid);
    if (typeof foto !== 'string' || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(foto)) {
      throw erro('Envie uma imagem JPG, PNG ou WEBP.', 422, 'foto');
    }
    if (foto.length > 500000) throw erro('A foto ficou grande demais. Escolha outra imagem.', 413, 'foto');
    const anterior = u.foto || null;
    u.foto = foto;
    try { localStorage.setItem(CHAVE, JSON.stringify(db)); }
    catch (e) { u.foto = anterior; throw erro('O armazenamento do navegador está cheio. Não foi possível salvar a foto.', 507, 'foto'); }
    return publico(u);
  }
  function removerFoto(uid) {
    const u = exigirUsuario(uid);
    u.foto = null; salvar();
    return publico(u);
  }

  /**
   * Pedido de acesso: 'tecnico' (só vínculo técnico administrativo) ou 'gestor' (docentes e técnicos).
   * Um gestor aprova ou recusa em "Usuários e acessos".
   */
  function solicitarAcesso(uid, tipo) {
    const u = exigirUsuario(uid);
    if (!['tecnico', 'gestor'].includes(tipo)) throw erro('Tipo de acesso inválido.', 422);
    if (u.perfil === 'gestor') throw erro('Você já é gestor.', 409);
    if (u.perfil === tipo) throw erro('Você já tem esse acesso.', 409);
    if (u.vinculo === 'discente') throw erro('Alunos não podem pedir acessos da equipe.', 403);
    if (tipo === 'tecnico' && u.vinculo !== 'tecnico') throw erro('O acesso de técnico é só para técnicos administrativos.', 403);
    u.solicitacaoAcesso = tipo; u.solicitadoEm = new Date().toISOString(); salvar();
    return publico(u);
  }
  function cancelarSolicitacaoAcesso(uid) {
    const u = exigirUsuario(uid);
    u.solicitacaoAcesso = null; u.solicitadoEm = null; salvar();
    return publico(u);
  }
  function listarSolicitacoesAcesso(uid) {
    exigirGestor(uid);
    return db.usuarios.filter((u) => u.solicitacaoAcesso)
      .map((u) => ({ ...publico(u), solicitadoEm: u.solicitadoEm }))
      .sort((a, b) => (a.solicitadoEm || '').localeCompare(b.solicitadoEm || ''));
  }
  function decidirSolicitacaoAcesso(uid, alvoId, aprovar) {
    exigirGestor(uid);
    const alvo = usuarioPor(alvoId);
    if (!alvo || !alvo.solicitacaoAcesso) throw erro('Solicitação não encontrada.', 404);
    if (aprovar) alvo.perfil = alvo.solicitacaoAcesso;
    alvo.solicitacaoAcesso = null; alvo.solicitadoEm = null; salvar();
    return publico(alvo);
  }
  /** Lista de pessoas cadastradas (gestor). */
  function listarUsuarios(uid, f = {}) {
    exigirGestor(uid);
    let lista = db.usuarios.map((u) => {
      const minhas = db.reservas.filter((r) => r.usuarioId === u.id);
      return { ...publico(u), solicitadoEm: u.solicitadoEm, totalReservas: minhas.length };
    });
    if (f.perfil) lista = lista.filter((u) => u.perfil === f.perfil);
    if (f.vinculo) lista = lista.filter((u) => u.vinculo === f.vinculo);
    if (f.busca) {
      const b = U.norm(f.busca);
      lista = lista.filter((u) => U.norm(`${u.nome} ${u.email} ${u.matricula}`).includes(b));
    }
    return lista.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  }
  /** Gestor muda o perfil de alguém (comum, técnico ou gestor). */
  function alterarPerfilUsuario(uid, alvoId, perfil) {
    exigirGestor(uid);
    if (!['comum', 'tecnico', 'gestor'].includes(perfil)) throw erro('Perfil inválido.', 422);
    if (alvoId === uid) throw erro('Você não pode mudar o seu próprio perfil. Peça a outro gestor.', 403);
    const alvo = usuarioPor(alvoId);
    if (!alvo) throw erro('Usuário não encontrado.', 404);
    if (perfil !== 'comum' && alvo.vinculo === 'discente') throw erro('Alunos só podem ter o perfil de usuário comum.', 422);
    if (perfil === 'tecnico' && alvo.vinculo !== 'tecnico') throw erro('O perfil de técnico é só para técnicos administrativos.', 422);
    alvo.perfil = perfil;
    if (alvo.solicitacaoAcesso === perfil || perfil === 'gestor') { alvo.solicitacaoAcesso = null; alvo.solicitadoEm = null; }
    salvar();
    return publico(alvo);
  }

  // =====================================================================
  // RECURSOS
  // =====================================================================
  function listarRecursos(uid, f = {}) {
    const u = exigirUsuario(uid);
    const gestor = u.perfil === 'gestor';
    let lista = db.recursos.slice();
    if (!(gestor && f.incluirInativos)) lista = lista.filter((r) => r.status !== 'inativo');
    if (f.categoria) lista = lista.filter((r) => r.categoria === f.categoria);
    if (f.status) lista = lista.filter((r) => r.status === f.status);
    if (f.busca) {
      const b = U.norm(f.busca);
      lista = lista.filter((r) => U.norm(r.nome + ' ' + r.patrimonio + ' ' + r.local).includes(b));
    }
    return lista.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true }));
  }
  function obterRecurso(uid, id) {
    const u = exigirUsuario(uid);
    const r = recursoPor(id);
    if (!r || (r.status === 'inativo' && u.perfil !== 'gestor')) throw erro('Recurso não encontrado.', 404);
    return r;
  }
  function validarRecurso(d, ignorarId = null) {
    const { erros, dados } = V.recurso(d);
    const campo = Object.keys(erros)[0];
    if (campo) throw erro(erros[campo], 422, campo, { erros });
    if (db.recursos.some((r) => r.id !== ignorarId && r.patrimonio.toUpperCase() === dados.patrimonio)) {
      throw erro('Já existe um recurso com este patrimônio/identificação.', 409, 'patrimonio');
    }
    return dados;
  }
  function criarRecurso(uid, d) {
    exigirGestor(uid);
    const dados = validarRecurso(d);
    db.seq.recurso++;
    const agora = new Date().toISOString();
    const r = { id: 'r' + db.seq.recurso, ...dados, criadoEm: agora, atualizadoEm: agora };
    db.recursos.push(r); salvar();
    return r;
  }
  function atualizarRecurso(uid, id, d) {
    exigirGestor(uid);
    const r = recursoPor(id);
    if (!r) throw erro('Recurso não encontrado.', 404);
    const dados = validarRecurso(d, id);
    let canceladas = 0;
    if (dados.status === 'inativo' && r.status !== 'inativo') canceladas = cancelarFuturas(id);
    Object.assign(r, dados, { atualizadoEm: new Date().toISOString() });
    salvar();
    return { ...r, canceladas };
  }
  function alterarStatusRecurso(uid, id, status) {
    exigirGestor(uid);
    const r = recursoPor(id);
    if (!r) throw erro('Recurso não encontrado.', 404);
    if (!['disponivel', 'manutencao', 'inativo'].includes(status)) throw erro('Status inválido.', 422);
    let canceladas = 0;
    if (status === 'inativo' && r.status !== 'inativo') canceladas = cancelarFuturas(id);
    r.status = status; r.atualizadoEm = new Date().toISOString(); salvar();
    return { ...r, canceladas };
  }
  function resumoRecurso(uid, id) {
    exigirGestor(uid);
    if (!recursoPor(id)) throw erro('Recurso não encontrado.', 404);
    const agora = Date.now();
    const lista = db.reservas.filter((r) => r.recursoId === id);
    return {
      total: lista.length,
      futuras: lista.filter((r) => OCUPA.includes(r.status) && inicioDe(r) > agora).length
    };
  }
  function excluirRecurso(uid, id) {
    exigirGestor(uid);
    if (!recursoPor(id)) throw erro('Recurso não encontrado.', 404);
    if (db.reservas.some((r) => r.recursoId === id)) {
      throw erro('Este recurso tem reservas registradas e não pode ser excluído. Inative-o para manter o histórico.', 409);
    }
    db.recursos = db.recursos.filter((r) => r.id !== id); salvar();
    return { ok: true };
  }

  /** Reservas ativas de um recurso entre duas datas (para a agenda). */
  function ocupacao(uid, recursoId, de, ate = de) {
    const u = exigirUsuario(uid);
    obterRecurso(uid, recursoId);
    const gestor = u.perfil === 'gestor' || u.perfil === 'tecnico';
    return db.reservas
      .filter((r) => r.recursoId === recursoId && OCUPA.includes(r.status) && r.data >= de && r.data <= ate)
      .sort((a, b) => (a.data + a.inicio).localeCompare(b.data + b.inicio))
      .map((r) => {
        const dono = usuarioPor(r.usuarioId);
        return {
          id: r.id, data: r.data, inicio: r.inicio, fim: r.fim, minha: r.usuarioId === u.id, pendente: r.status === 'pendente',
          solicitante: gestor && dono ? dono.nome : null
        };
      });
  }

  /** Para cada recurso: está livre no horário? Se não, a partir de quando? */
  function disponibilidade(uid, { data, inicio, fim }) {
    exigirUsuario(uid);
    const fecha = cfg.HORA_FECHAMENTO * 60;
    const res = {};
    db.recursos.forEach((rec) => {
      if (rec.status === 'inativo') return;
      const livre = conflitos(rec.id, data, inicio, fim).length === 0;
      let proximoLivre = null;
      if (!livre) {
        let t = U.min(inicio);
        for (let guarda = 0; guarda < 100; guarda++) {
          const c = conflitos(rec.id, data, U.hhmm(t), U.hhmm(Math.min(t + cfg.PASSO_MIN, fecha)));
          if (!c.length) break;
          t = Math.max(...c.map((r) => U.min(r.fim)));
          if (t >= fecha) break;
        }
        proximoLivre = t < fecha ? U.hhmm(t) : null;
      }
      res[rec.id] = { livre, proximoLivre };
    });
    return res;
  }

  // =====================================================================
  // RESERVAS
  // =====================================================================
  function criarReserva(uid, d) {
    const u = exigirUsuario(uid);
        if (u.perfil === 'tecnico') throw erro('Técnicos não fazem reservas. Se precisar de uma sala ou equipamento, peça ao gestor.', 403);
    const rec = recursoPor(d.recursoId);
    if (!rec || rec.status === 'inativo') throw erro('Escolha um recurso válido.', 422, 'recurso');
    if (rec.status === 'manutencao') throw erro(`${rec.nome} está em manutenção e não pode ser reservado agora.`, 409, 'recurso');
    const regra = V.reserva(d);
    if (regra) throw erro(regra.mensagem, 422, regra.campo);
    const mf = V.finalidade(d.finalidade);
    if (mf) throw erro(mf, 422, 'finalidade');
    // REGRA DE NEGÓCIO PRINCIPAL: bloqueio de conflito de horário
    const c = conflitos(rec.id, d.data, d.inicio, d.fim);
    if (c.length) {
      const x = c[0];
      const tipo = x.status === 'pendente' ? 'uma solicitação aguardando aprovação' : 'uma reserva';
      throw erro(`Esse horário já está reservado: ${rec.nome} tem ${tipo} em ${U.dataCurta(x.data)}, das ${x.inicio} às ${x.fim}.`,
        409, 'horario', { conflito: { inicio: x.inicio, fim: x.fim } });
    }
    db.seq.reserva++;
    // Usuário comum: fica aguardando aprovação. Gestor: já sai aprovada.
    const precisaAprovar = cfg.EXIGIR_APROVACAO && u.perfil !== 'gestor';
    const agora = new Date().toISOString();
    const r = {
      id: db.seq.reserva, codigo: codigo(db.seq.reserva), recursoId: rec.id, usuarioId: u.id, data: d.data,
      inicio: d.inicio, fim: d.fim, finalidade: String(d.finalidade).trim(), status: precisaAprovar ? 'pendente' : 'ativa',
      canceladoPor: null, canceladoEm: null, decididoPor: precisaAprovar ? null : u.id, decididoEm: precisaAprovar ? null : agora,
      motivoRecusa: null, avisoPendente: false, criadoEm: agora
    };
    db.reservas.push(r); salvar();
    return enriquecer(r, u);
  }

  function filtrarComum(lista, f) {
    let l = lista;
    if (f.categoria) l = l.filter((r) => r.recurso.categoria === f.categoria);
    if (f.de) l = l.filter((r) => r.data >= f.de);
    if (f.ate) l = l.filter((r) => r.data <= f.ate);
    return l;
  }
  function minhasReservas(uid, f = {}) {
    const u = exigirUsuario(uid);
    let lista = db.reservas.filter((r) => r.usuarioId === u.id).map((r) => enriquecer(r, u));
    if (f.tipo === 'ativas') lista = lista.filter((r) => ['confirmada', 'andamento', 'pendente'].includes(r.situacao));
    if (f.tipo === 'historico') lista = lista.filter((r) => ['concluida', 'cancelada', 'recusada', 'expirada'].includes(r.situacao));
    if (f.situacao) lista = lista.filter((r) => r.situacao === f.situacao);
    lista = filtrarComum(lista, f);
    const ordem = (a, b) => (a.data + a.inicio).localeCompare(b.data + b.inicio);
    return f.tipo === 'historico' ? lista.sort((a, b) => ordem(b, a)) : lista.sort(ordem);
  }
  function obterReserva(uid, id) {
    const u = exigirUsuario(uid);
    const r = db.reservas.find((x) => x.id === Number(id));
    if (!r || (r.usuarioId !== u.id && u.perfil !== 'gestor')) throw erro('Reserva não encontrada.', 404);
    return enriquecer(r, u);
  }
  function cancelarReserva(uid, id) {
    const u = exigirUsuario(uid);
    const r = db.reservas.find((x) => x.id === Number(id));
    if (!r) throw erro('Reserva não encontrada.', 404);
    const dono = r.usuarioId === u.id;
    if (!dono && u.perfil !== 'gestor') throw erro('Você só pode cancelar as suas reservas.', 403);
    if (r.status === 'cancelada') throw erro('Esta reserva já foi cancelada.', 409);
    if (r.status === 'recusada') throw erro('Esta solicitação foi recusada e não precisa ser cancelada.', 409);
    if (inicioDe(r) <= Date.now()) throw erro('Não é possível cancelar uma reserva que já começou ou terminou.', 409);
    r.status = 'cancelada'; r.canceladoPor = dono ? 'usuario' : 'gestor'; r.canceladoEm = new Date().toISOString();
    salvar();
    return enriquecer(r, u);
  }
  function todasReservas(uid, f = {}) {
    const u = exigirGestor(uid);
    let lista = db.reservas.map((r) => enriquecer(r, u));
    if (f.data) lista = lista.filter((r) => r.data === f.data);
    if (f.situacao === 'ativas') lista = lista.filter((r) => ['confirmada', 'andamento', 'pendente'].includes(r.situacao));
    else if (f.situacao === 'aprovadas') lista = lista.filter((r) => r.situacao === 'confirmada' || r.situacao === 'andamento');
    else if (f.situacao && f.situacao !== 'todas') lista = lista.filter((r) => r.situacao === f.situacao);
    if (f.busca) {
      const b = U.norm(f.busca);
      lista = lista.filter((r) => U.norm(`${r.codigo} ${r.recurso.nome} ${r.solicitante ? r.solicitante.nome : ''}`).includes(b));
    }
    lista = filtrarComum(lista, f);
    if (f.ordem === 'solicitacao') return lista.sort((a, b) => a.criadoEm.localeCompare(b.criadoEm));
    return lista.sort((a, b) => (a.data + a.inicio).localeCompare(b.data + b.inicio));
  }

  // =====================================================================
  // APROVAÇÃO DE RESERVAS (gestor)
  // =====================================================================
  function decidirReserva(uid, id, aprovar, motivo) {
    const g = exigirGestor(uid);
    const r = db.reservas.find((x) => x.id === Number(id));
    if (!r) throw erro('Reserva não encontrada.', 404);
    const sit = situacao(r);
    if (sit === 'expirada') throw erro('O horário desta solicitação já passou. Ela não pode mais ser aprovada.', 409);
    if (sit !== 'pendente') throw erro('Esta solicitação já foi analisada.', 409);
    if (!aprovar) {
      const m = V.motivoRecusa(motivo);
      if (m) throw erro(m, 422, 'motivo');
    }
    r.status = aprovar ? 'ativa' : 'recusada';
    r.motivoRecusa = aprovar ? null : String(motivo).trim();
    r.decididoPor = g.id;
    r.decididoEm = new Date().toISOString();
    r.avisoPendente = r.usuarioId !== g.id; // a pessoa vê o aviso quando abrir o sistema
    salvar();
    return enriquecer(r, g);
  }
  /** Reservas do usuário que foram aprovadas ou recusadas e ele ainda não viu. */
  function avisos(uid) {
    const u = exigirUsuario(uid);
    return db.reservas.filter((r) => r.usuarioId === u.id && r.avisoPendente)
      .map((r) => enriquecer(r, u))
      .sort((a, b) => (b.decididoEm || '').localeCompare(a.decididoEm || ''));
  }
  function marcarAvisosVistos(uid, ids) {
    const u = exigirUsuario(uid);
    const lista = (ids || []).map(Number);
    db.reservas.forEach((r) => { if (r.usuarioId === u.id && lista.includes(r.id)) r.avisoPendente = false; });
    salvar();
    return { ok: true };
  }

  function estatisticas(uid) {
    exigirGestor(uid);
    const hoje = U.hojeISO();
    const u = usuarioPor(uid);
    const deHoje = db.reservas.filter((r) => r.data === hoje && OCUPA.includes(r.status)).map((r) => enriquecer(r, u));
    const ativos = db.recursos.filter((r) => r.status === 'disponivel');
    return {
      reservasHoje: deHoje.length,
      emAndamento: deHoje.filter((r) => r.situacao === 'andamento').length,
      recursosAtivos: ativos.length,
      salasAtivas: ativos.filter((r) => r.categoria === 'sala').length,
      equipamentosAtivos: ativos.filter((r) => r.categoria === 'equipamento').length,
      emManutencao: db.recursos.filter((r) => r.status === 'manutencao').length,
      inativos: db.recursos.filter((r) => r.status === 'inativo').length,
      solicitacoesAcesso: db.usuarios.filter((x) => x.solicitacaoAcesso).length,
      chamadosAbertos: db.chamados.filter((c) => c.status !== 'concluido').length,
      pendentes: db.reservas.filter((r) => situacao(r) === 'pendente').length
    };
  }

  // =====================================================================
  // ATENDIMENTO: ENTREGA E DEVOLUÇÃO (técnicos e gestores)
  // =====================================================================
  const ANTECEDENCIA_RETIRADA_MIN = 60; // pode retirar até 1 hora antes do início
  /** Em que pé está a entrega de uma reserva aprovada. */
  function etapaEntrega(r) {
    const agora = Date.now(), ini = inicioDe(r), fim = fimDe(r);
    if (r.devolucaoEm) return 'devolvido';
    if (r.retiradaEm) return agora > fim ? 'atrasado' : 'em_uso';
    if (agora > fim) return 'nao_retirado';
    if (agora >= ini - ANTECEDENCIA_RETIRADA_MIN * 60000) return 'retirar';
    return 'agendado';
  }
  const nomeDe = (id) => { const x = id && usuarioPor(id); return x ? x.nome : null; };
  function comEntrega(r, u) {
    return {
      ...enriquecer(r, u),
      etapa: etapaEntrega(r),
      liberadoEm: U.hhmm(Math.max(0, U.min(r.inicio) - ANTECEDENCIA_RETIRADA_MIN)),
      retiradaPorNome: nomeDe(r.retiradaPor),
      devolucaoPorNome: nomeDe(r.devolucaoPor)
    };
  }
  const reservaPor = (id) => {
    const r = db.reservas.find((x) => x.id === Number(id));
    if (!r) throw erro('Reserva não encontrada.', 404);
    return r;
  };
  /** Reservas aprovadas de um dia + devoluções atrasadas de outros dias. */
  function agendaAtendimento(uid, data) {
    const u = exigirEquipe(uid);
    if (!U.isISODate(data)) throw erro('Data inválida.', 422);
    const ordem = (a, b) => (a.data + a.inicio).localeCompare(b.data + b.inicio);
    const itens = db.reservas.filter((r) => r.status === 'ativa' && r.data === data).sort(ordem).map((r) => comEntrega(r, u));
    const atrasadosOutrosDias = db.reservas
      .filter((r) => r.status === 'ativa' && r.data !== data && r.retiradaEm && !r.devolucaoEm && fimDe(r) < Date.now())
      .sort(ordem).map((r) => comEntrega(r, u));
    return { data, itens, atrasadosOutrosDias };
  }
  function registrarRetirada(uid, id, obs) {
    const u = exigirEquipe(uid);
    const r = reservaPor(id);
    if (r.status !== 'ativa') throw erro('Só é possível entregar reservas aprovadas.', 409);
    const et = etapaEntrega(r);
    if (r.retiradaEm) throw erro('A retirada desta reserva já foi registrada.', 409);
    if (et === 'agendado') throw erro(`A entrega fica liberada a partir das ${comEntrega(r, u).liberadoEm} (1 hora antes do início).`, 409);
    if (et === 'nao_retirado') throw erro('O horário desta reserva já terminou.', 409);
    const o = String(obs || '').trim();
    if (o.length > 200) throw erro('A observação pode ter no máximo 200 caracteres.', 422, 'obs');
    r.retiradaEm = new Date().toISOString(); r.retiradaPor = u.id;
    if (o) r.obsEntrega = `Retirada: ${o}`;
    salvar();
    return comEntrega(r, u);
  }
  function registrarDevolucao(uid, id, d = {}) {
    const u = exigirEquipe(uid);
    const r = reservaPor(id);
    if (!r.retiradaEm) throw erro('Registre a retirada antes da devolução.', 409);
    if (r.devolucaoEm) throw erro('A devolução desta reserva já foi registrada.', 409);
    if (!['ok', 'defeito'].includes(d.estado)) throw erro('Informe em que estado o recurso voltou.', 422, 'estado');
    const o = String(d.obs || '').trim();
    if (o.length > 200) throw erro('A observação pode ter no máximo 200 caracteres.', 422, 'obs');
    let chamado = null;
    if (d.estado === 'defeito') {
      chamado = criarChamado(u, { recursoId: r.recursoId, descricao: d.defeito, prioridade: d.prioridade || 'media', bloquear: true, origem: 'devolucao', reservaId: r.id }, 'defeito');
    }
    r.devolucaoEm = new Date().toISOString(); r.devolucaoPor = u.id; r.estadoDevolucao = d.estado;
    if (o) r.obsEntrega = [r.obsEntrega, `Devolução: ${o}`].filter(Boolean).join(' · ');
    salvar();
    return { reserva: comEntrega(r, u), chamado: chamado ? chamadoPublico(chamado) : null };
  }

  // =====================================================================
  // CHAMADOS DE MANUTENÇÃO (técnicos e gestores)
  // =====================================================================
  function futurasDoRecurso(id) {
    const agora = Date.now();
    return db.reservas.filter((r) => r.recursoId === id && OCUPA.includes(r.status) && inicioDe(r) > agora).length;
  }
  function chamadoPublico(c) {
    const rec = recursoPor(c.recursoId);
    return {
      ...c,
      recurso: rec ? { id: rec.id, nome: rec.nome, categoria: rec.categoria, local: rec.local, status: rec.status, patrimonio: rec.patrimonio }
        : { id: c.recursoId, nome: 'Recurso removido', categoria: '', local: '', status: 'inativo', patrimonio: '' },
      abertoPorNome: nomeDe(c.abertoPor), iniciadoPorNome: nomeDe(c.iniciadoPor), concluidoPorNome: nomeDe(c.concluidoPor),
      reservasFuturas: futurasDoRecurso(c.recursoId)
    };
  }
  function chamadoPor(id) {
    const c = db.chamados.find((x) => x.id === Number(id));
    if (!c) throw erro('Chamado não encontrado.', 404);
    return c;
  }
  function criarChamado(u, d, campoDescricao = 'descricao') {
    const rec = recursoPor(d.recursoId);
    if (!rec || rec.status === 'inativo') throw erro('Escolha um recurso válido.', 422, 'recurso');
    const m = V.descricaoChamado(d.descricao);
    if (m) throw erro(m, 422, campoDescricao);
    if (!['baixa', 'media', 'alta'].includes(d.prioridade)) throw erro('Escolha a prioridade.', 422, 'prioridade');
    db.seq.chamado++;
    const agora = new Date().toISOString();
    const c = {
      id: db.seq.chamado, codigo: `CH-${String(db.seq.chamado).padStart(4, '0')}`, recursoId: rec.id,
      descricao: String(d.descricao).trim(), prioridade: d.prioridade, status: 'aberto', origem: d.origem || 'manual',
      reservaId: d.reservaId || null, abertoPor: u.id, abertoEm: agora, iniciadoPor: null, iniciadoEm: null,
      concluidoPor: null, concluidoEm: null, solucao: null
    };
    db.chamados.push(c);
    // Por padrão o recurso sai da lista de reservas até o conserto.
    if (d.bloquear !== false && rec.status === 'disponivel') { rec.status = 'manutencao'; rec.atualizadoEm = agora; }
    return c;
  }
  function abrirChamado(uid, d) {
    const u = exigirEquipe(uid);
    const c = criarChamado(u, d);
    salvar();
    return chamadoPublico(c);
  }
  function listarChamados(uid, f = {}) {
    exigirEquipe(uid);
    let lista = db.chamados.slice();
    if (f.status === 'abertos') lista = lista.filter((c) => c.status !== 'concluido');
    else if (f.status) lista = lista.filter((c) => c.status === f.status);
    if (f.prioridade) lista = lista.filter((c) => c.prioridade === f.prioridade);
    if (f.busca) {
      const b = U.norm(f.busca);
      lista = lista.filter((c) => {
        const rec = recursoPor(c.recursoId);
        return U.norm(`${c.codigo} ${c.descricao} ${rec ? rec.nome + ' ' + rec.patrimonio : ''}`).includes(b);
      });
    }
    const peso = { alta: 0, media: 1, baixa: 2 };
    if (f.status === 'concluido') lista.sort((a, b) => (b.concluidoEm || '').localeCompare(a.concluidoEm || ''));
    else lista.sort((a, b) => peso[a.prioridade] - peso[b.prioridade] || a.abertoEm.localeCompare(b.abertoEm));
    return lista.map(chamadoPublico);
  }
  function iniciarChamado(uid, id) {
    const u = exigirEquipe(uid);
    const c = chamadoPor(id);
    if (c.status !== 'aberto') throw erro('Este chamado já está em atendimento ou concluído.', 409);
    c.status = 'andamento'; c.iniciadoPor = u.id; c.iniciadoEm = new Date().toISOString();
    salvar();
    return chamadoPublico(c);
  }
  function concluirChamado(uid, id, d = {}) {
    const u = exigirEquipe(uid);
    const c = chamadoPor(id);
    if (c.status === 'concluido') throw erro('Este chamado já foi concluído.', 409);
    const m = V.solucaoChamado(d.solucao);
    if (m) throw erro(m, 422, 'solucao');
    const agora = new Date().toISOString();
    if (!c.iniciadoEm) { c.iniciadoEm = agora; c.iniciadoPor = u.id; }
    c.status = 'concluido'; c.solucao = String(d.solucao).trim(); c.concluidoPor = u.id; c.concluidoEm = agora;
    const rec = recursoPor(c.recursoId);
    const outrosAbertos = db.chamados.some((x) => x.id !== c.id && x.recursoId === c.recursoId && x.status !== 'concluido');
    let liberado = false;
    if (d.liberar && rec && rec.status === 'manutencao' && !outrosAbertos) { rec.status = 'disponivel'; rec.atualizadoEm = agora; liberado = true; }
    salvar();
    return { ...chamadoPublico(c), liberado, outrosAbertos };
  }
  function estatisticasEquipe(uid) {
    exigirEquipe(uid);
    const hoje = U.hojeISO();
    const etapas = db.reservas.filter((r) => r.status === 'ativa' && r.data === hoje).map(etapaEntrega);
    return {
      reservasHoje: etapas.length,
      paraEntregar: etapas.filter((e) => e === 'retirar' || e === 'agendado').length,
      emUso: etapas.filter((e) => e === 'em_uso').length,
      atrasados: db.reservas.filter((r) => r.status === 'ativa' && r.retiradaEm && !r.devolucaoEm && fimDe(r) < Date.now()).length,
      chamadosAbertos: db.chamados.filter((c) => c.status !== 'concluido').length
    };
  }

  function resetar() {
    localStorage.removeItem(CHAVE);
    db = null;
    carregar();
  }

  HC.mockDb = {
    carregar, resetar, usuarioPublico: (id) => publico(usuarioPor(id)),
    login, cadastrar, solicitarRecuperacao, validarToken, redefinirSenha,
    atualizarPerfil, alterarSenha, atualizarFoto, removerFoto,
    solicitarAcesso, cancelarSolicitacaoAcesso, listarSolicitacoesAcesso, decidirSolicitacaoAcesso, listarUsuarios, alterarPerfilUsuario,
    agendaAtendimento, registrarRetirada, registrarDevolucao, listarChamados, abrirChamado, iniciarChamado, concluirChamado, estatisticasEquipe,
    listarRecursos, obterRecurso, criarRecurso, atualizarRecurso, alterarStatusRecurso, resumoRecurso, excluirRecurso,
    ocupacao, disponibilidade,
    criarReserva, minhasReservas, obterReserva, cancelarReserva, todasReservas, estatisticas,
    decidirReserva, avisos, marcarAvisosVistos
  };
})();
