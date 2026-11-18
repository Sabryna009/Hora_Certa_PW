/* =========================================================
   Hora Certa — regras de validação
   Cada função devolve '' quando está tudo certo ou a mensagem de erro.
   As mesmas regras são usadas no formulário e na API de demonstração.
   (No back-end Express, repita estas regras: o servidor nunca deve
   confiar só na validação do navegador.)
   ========================================================= */
(function () {
  'use strict';
  const cfg = HC.config;
  const U = HC.utils;

  const RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const RE_NOME = /^[A-Za-zÀ-ÖØ-öø-ÿ'´`^~.\- ]+$/;

  function obrigatorio(v, msg = 'Campo obrigatório.') {
    return String(v ?? '').trim() ? '' : msg;
  }

  function nome(v) {
    const s = String(v ?? '').trim().replace(/\s+/g, ' ');
    if (!s) return 'Informe seu nome completo.';
    if (!RE_NOME.test(s)) return 'Use apenas letras no nome.';
    if (s.split(' ').length < 2) return 'Informe nome e sobrenome.';
    if (s.length < 5) return 'Nome muito curto.';
    if (s.length > 80) return 'O nome pode ter no máximo 80 caracteres.';
    return '';
  }

  function email(v) {
    const s = String(v ?? '').trim().toLowerCase();
    if (!s) return 'Informe seu e-mail.';
    if (!RE_EMAIL.test(s)) return `Digite um e-mail válido, como nome@${cfg.DOMINIO_EMAIL}.`;
    if (!s.endsWith('@' + cfg.DOMINIO_EMAIL)) return `Use seu e-mail institucional (@${cfg.DOMINIO_EMAIL}).`;
    return '';
  }

  function matricula(v) {
    const s = String(v ?? '').trim();
    if (!s) return 'Informe sua matrícula ou SIAPE.';
    if (!/^\d+$/.test(s)) return 'Use apenas números.';
    if (s.length < 6 || s.length > 12) return 'A matrícula/SIAPE deve ter de 6 a 12 números.';
    return '';
  }

  function vinculo(v) {
    return ['discente', 'docente', 'tecnico'].includes(v) ? '' : 'Escolha seu vínculo com o instituto.';
  }

  /** Situação de cada regra de senha (usada na lista de requisitos). */
  function senhaRegras(v) {
    const s = String(v ?? '');
    return {
      tamanho: s.length >= cfg.SENHA_MIN,
      maiuscula: /[A-ZÀ-Ö]/.test(s),
      numero: /\d/.test(s)
    };
  }

  function senha(v) {
    const s = String(v ?? '');
    if (!s) return 'Crie uma senha.';
    if (/\s/.test(s)) return 'A senha não pode ter espaços.';
    if (s.length > cfg.SENHA_MAX) return `A senha pode ter no máximo ${cfg.SENHA_MAX} caracteres.`;
    const r = senhaRegras(s);
    const faltam = [];
    if (!r.tamanho) faltam.push(`${cfg.SENHA_MIN} caracteres`);
    if (!r.maiuscula) faltam.push('uma letra maiúscula');
    if (!r.numero) faltam.push('um número');
    return faltam.length ? `A senha precisa ter: ${faltam.join(', ')}.` : '';
  }

  function confirmarSenha(a, b) {
    if (!b) return 'Repita a senha.';
    return a === b ? '' : 'As senhas não são iguais.';
  }

  function finalidade(v) {
    const s = String(v ?? '').trim();
    if (s.length < 5) return 'Descreva a finalidade (mínimo de 5 caracteres).';
    if (s.length > 200) return 'A finalidade pode ter no máximo 200 caracteres.';
    return '';
  }

  function motivoRecusa(v) {
    const s = String(v ?? '').trim();
    if (s.length < 5) return 'Explique o motivo da recusa (mínimo de 5 caracteres).';
    if (s.length > 200) return 'O motivo pode ter no máximo 200 caracteres.';
    return '';
  }

  function descricaoChamado(v) {
    const s = String(v ?? '').trim();
    if (s.length < 10) return 'Descreva o problema (mínimo de 10 caracteres).';
    if (s.length > 300) return 'A descrição pode ter no máximo 300 caracteres.';
    return '';
  }
  function solucaoChamado(v) {
    const s = String(v ?? '').trim();
    if (s.length < 5) return 'Conte o que foi feito (mínimo de 5 caracteres).';
    if (s.length > 300) return 'O texto pode ter no máximo 300 caracteres.';
    return '';
  }

  /**
   * Regras de data e horário da reserva.
   * Devolve null quando está tudo certo ou { campo, mensagem }.
   */
  function reserva({ data, inicio, fim }) {
    const abre = cfg.HORA_ABERTURA * 60, fecha = cfg.HORA_FECHAMENTO * 60;
    if (!U.isISODate(data)) return { campo: 'data', mensagem: 'Escolha a data.' };
    const hoje = U.hojeISO();
    if (data < hoje) return { campo: 'data', mensagem: 'A data não pode estar no passado.' };
    if (U.diffDias(hoje, data) > cfg.ANTECEDENCIA_MAX_DIAS) {
      return { campo: 'data', mensagem: `Só é possível reservar com até ${cfg.ANTECEDENCIA_MAX_DIAS} dias de antecedência.` };
    }
    if (!cfg.DIAS_PERMITIDOS.includes(U.parseISO(data).getDay())) {
      return { campo: 'data', mensagem: 'O instituto não funciona neste dia da semana. Escolha outra data.' };
    }
    if (!U.isHora(inicio)) return { campo: 'inicio', mensagem: 'Escolha o horário de início.' };
    if (!U.isHora(fim)) return { campo: 'fim', mensagem: 'Escolha o horário de término.' };
    const i = U.min(inicio), f = U.min(fim);
    if (i % cfg.PASSO_MIN || f % cfg.PASSO_MIN) {
      return { campo: 'inicio', mensagem: `Use horários de ${cfg.PASSO_MIN} em ${cfg.PASSO_MIN} minutos.` };
    }
    if (i < abre || i >= fecha) return { campo: 'inicio', mensagem: `Escolha um horário entre ${U.hhmm(abre)} e ${U.hhmm(fecha)}.` };
    if (f > fecha) return { campo: 'fim', mensagem: `O instituto fecha às ${U.hhmm(fecha)}.` };
    if (f <= i) return { campo: 'fim', mensagem: 'O término precisa ser depois do início.' };
    if (f - i < cfg.DURACAO_MIN_MIN) return { campo: 'fim', mensagem: `A reserva precisa ter pelo menos ${U.duracaoTexto(cfg.DURACAO_MIN_MIN)}.` };
    if (f - i > cfg.DURACAO_MAX_MIN) return { campo: 'fim', mensagem: `A reserva pode durar no máximo ${U.duracaoTexto(cfg.DURACAO_MAX_MIN)}.` };
    if (data === hoje && i <= U.agoraMin()) {
      return { campo: 'inicio', mensagem: 'Esse horário já passou. Escolha um horário mais tarde.' };
    }
    return null;
  }

  /**
   * Valida e normaliza os dados de um recurso (sala ou equipamento).
   * Devolve { erros: {campo: mensagem}, dados }.
   */
  function recurso(d) {
    const erros = {};
    const dados = {
      nome: String(d.nome ?? '').trim().replace(/\s+/g, ' '),
      categoria: d.categoria,
      patrimonio: String(d.patrimonio ?? '').trim().toUpperCase(),
      local: String(d.local ?? '').trim().replace(/\s+/g, ' '),
      capacidade: d.categoria === 'sala' ? Number(d.capacidade) : null,
      descricao: String(d.descricao ?? '').trim(),
      status: d.status
    };
    if (!['sala', 'equipamento'].includes(dados.categoria)) erros.categoria = 'Escolha a categoria.';
    if (dados.nome.length < 3) erros.nome = 'Informe o nome (mínimo de 3 caracteres).';
    else if (dados.nome.length > 60) erros.nome = 'O nome pode ter no máximo 60 caracteres.';
    if (!dados.patrimonio) erros.patrimonio = 'Informe o patrimônio ou código de identificação.';
    else if (!/^[A-Z0-9][A-Z0-9\-./ ]{1,29}$/.test(dados.patrimonio)) erros.patrimonio = 'Use letras, números, hífen, ponto ou barra (2 a 30 caracteres).';
    if (dados.local.length < 3) erros.local = 'Informe onde o recurso fica ou é retirado.';
    else if (dados.local.length > 80) erros.local = 'O local pode ter no máximo 80 caracteres.';
    if (dados.categoria === 'sala') {
      if (!Number.isInteger(dados.capacidade) || dados.capacidade < 1 || dados.capacidade > 500) {
        erros.capacidade = 'Informe a capacidade da sala (1 a 500 pessoas).';
      }
    }
    if (dados.descricao.length > 300) erros.descricao = 'A descrição pode ter no máximo 300 caracteres.';
    if (!['disponivel', 'manutencao', 'inativo'].includes(dados.status)) erros.status = 'Escolha o status.';
    return { erros, dados };
  }

  HC.validators = { obrigatorio, nome, email, matricula, vinculo, senhaRegras, senha, confirmarSenha, finalidade, motivoRecusa, descricaoChamado, solucaoChamado, reserva, recurso };
})();
