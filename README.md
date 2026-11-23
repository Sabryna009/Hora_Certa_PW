# Hora Certa

Sistema web de reserva de salas e equipamentos do ICET/UFAM (projeto ICET-Reserva).
Alunos, professores e técnicos reservam salas, laboratórios e equipamentos; o gestor aprova os pedidos e cuida dos
recursos; a equipe técnica entrega as chaves, recebe as devoluções e acompanha a manutenção.

O ponto central do sistema é o **bloqueio de conflito**: o mesmo recurso nunca fica com duas reservas no mesmo horário.

## Sumário

- [Documentação](#documentação)
- [Tecnologias](#tecnologias)
- [Equipe](#equipe)
- [Como rodar](#como-rodar)
- [Contas e perfis](#contas-e-perfis)
- [Funcionalidades e regras](#funcionalidades-e-regras)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Banco de dados](#banco-de-dados)
- [API](#api)
- [Testes](#testes)
- [Trabalhando em grupo (Git)](#trabalhando-em-grupo-git)
- [Limitações conhecidas](#limitações-conhecidas)

## Documentação

| Arquivo | Para quem | O que tem |
|---|---|---|
| `README.md` (este) | Todo mundo | Visão geral, como rodar, regras do sistema e testes |
| [`backend/README.md`](backend/README.md) | Quem mexe no servidor | Como o back-end funciona por dentro, variáveis do `.env` e configuração do e-mail |
| [`backend/API.md`](backend/API.md) | Relatório e integração | Especificação de todas as rotas da API (método, URL, payload, resposta e erros) |
| [`db/schema.sql`](db/schema.sql) | Quem mexe no banco | Tabelas, chaves e regras do PostgreSQL |

## Tecnologias

| Parte | Tecnologias |
|---|---|
| Front-end | HTML5 semântico, CSS3 e JavaScript puro (ES6+), sem frameworks, como pede a proposta. Requisições com **Fetch API**. |
| Back-end | **Node.js** (20 ou mais novo) com **Express 5**, `pg` (PostgreSQL), `jsonwebtoken` (JWT), `bcryptjs`, `nodemailer` (e-mail), `cors` e `dotenv` |
| Banco de dados | **PostgreSQL 18** hospedado no **Neon** |
| Testes | `node:test` (testes da API, com um servidor de e-mail local `smtp-server`) e `db/demo-testes.js` (regras do banco) |

## Equipe

| Integrante | Responsabilidade |
|---|---|
| Sabrina Martins Bezerra | Front-end (telas, estilos e consumo da API) |
| Icaro de Abreu Silva | Banco de dados (DER, modelo lógico e `db/schema.sql`) |
| Joel Carlos Alípio dos Santos Júnior | Back-end e API (servidor Express, rotas, regras de negócio e documentação da API) |

## Como rodar

O site funciona de dois jeitos:

| Jeito | Dados usados | Quando usar |
|---|---|---|
| **Sistema completo** (servidor Node) | Banco PostgreSQL do Neon, compartilhado pelo grupo | Uso real e apresentação |
| **Modo demonstração** (Live Server) | Dados de exemplo salvos no próprio navegador | Mexer só no visual, sem precisar do servidor |

### Sistema completo (com o banco)

1. Baixe o projeto e abra a pasta no VS Code:

   ```bash
   git clone https://github.com/Sabryna009/Hora_Certa_PW.git
   ```
2. Na raiz do projeto, copie o arquivo `.env.example` para `.env` e preencha:
   - `DATABASE_URL`: a connection string do Neon (Neon Console › *Connect*);
   - `JWT_SECRET`: um texto aleatório grande. Para gerar um, rode
     `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.

   - `SMTP_...` e `EMAIL_REMETENTE` (opcional): a conta de e-mail que envia o link de "Esqueci minha senha" para o
     e-mail institucional cadastrado. O passo a passo com o Gmail está em
     [`backend/README.md`](backend/README.md#envio-de-e-mail-esqueci-minha-senha); para conferir, rode
     `npm run email:teste -- seu.nome@ufam.edu.br` dentro de `backend/`. Sem isso, o link aparece na tela e no terminal.

   O `.env` tem senhas e **nunca** vai para o GitHub (está no `.gitignore`).
3. Instale e inicie o servidor:

   ```bash
   cd backend
   npm install
   npm start
   ```
4. Abra **http://localhost:3000**. O terminal mostra cada requisição feita pelo site.

Para parar o servidor: `Ctrl + C`.

### Modo demonstração (só o front)

1. Instale a extensão **Live Server** (Ritwick Dey) no VS Code.
2. Clique com o botão direito em `index.html` › **Open with Live Server**.

Também funciona abrindo o `index.html` direto no navegador (dois cliques). Nesse modo não há servidor nem banco: o
arquivo `js/mock-db.js` simula a API e guarda tudo no `localStorage` do navegador.

> O modo é escolhido sozinho: aberto por `http://localhost:3000`, o site usa a API real; aberto pelo Live Server,
> usa a demonstração. Não é preciso mudar `USAR_MOCK` em `js/config.js`.

As fontes (Chakra Petch e Inter) vêm do Google Fonts. Sem internet, o navegador usa uma fonte do sistema.

## Contas e perfis

| Perfil | Como consegue a conta | Entrada | Tela inicial |
|---|---|---|---|
| Usuário comum | Cria em **Criar conta** | `index.html` | `inicio.html` |
| Técnico | Cria a conta como "Técnico administrativo", pede o acesso em **Meu perfil** e um gestor aprova | `index.html` | `tecnico-agenda.html` (Agenda do dia) |
| Gestor | Um gestor aprova o pedido de um docente ou técnico (ou muda o perfil em *Usuários e acessos*) | `gestor-login.html` | `gestor-painel.html` |

Toda conta nasce como **usuário comum**. Quando o perfil de alguém muda, o site percebe na próxima página aberta e leva
a pessoa para a tela do novo perfil, sem precisar sair e entrar de novo.

**No sistema completo**, o primeiro gestor é criado direto no banco (o banco do grupo já tem um). Para transformar uma
conta de docente em gestor pelo SQL Editor do Neon:

```sql
UPDATE usuarios SET perfil = 'gestor' WHERE email = 'nome.sobrenome@ufam.edu.br';
```

**No modo demonstração**, já vem uma conta de gestor (ela só aparece na entrada do gestor, `gestor-login.html`):

| Perfil | E-mail | Senha |
|---|---|---|
| Gestor (só na demonstração) | carlos.lima@ufam.edu.br | Gestor123 |

### Dados de exemplo (modo demonstração)

O modo demonstração já vem com:
- **Bloco A (salas de aula):** 103 a 113, 203 a 213 e 303 a 313 (o primeiro número é o andar). 40 lugares; as salas 111, 112 e 113 de cada andar têm 60. A **Sala 108** está em manutenção.
- **Bloco D (laboratórios):** 107 a 113, 207 a 213 e 307 a 313, cada um com seu tipo (Informática, Física, Química, Eletrônica, Redes ou Biologia).
- **Projetores**, cada um guardado numa sala: Epson 01 (Sala 104 · Bloco A), BenQ 02 (Sala 204 · Bloco A), Epson 03 (Sala 306 · Bloco A), BenQ 04 (Laboratório 208 · Bloco D, em manutenção) e Epson 05 (Laboratório 310 · Bloco D).
- **Notebooks:** Dell 01 e Lenovo 02, na Secretaria acadêmica.
- **Aulas já marcadas pelo gestor** na semana, em cerca de 1 a cada 3 salas, para aparecerem salas livres e ocupadas.
- **Dois chamados de manutenção** abertos (Sala 108 e Projetor BenQ 04).

Na tela de login, o botão **Restaurar dados de demonstração** apaga tudo o que foi criado no navegador e volta para
esses dados. Use-o depois de atualizar o projeto, para o navegador não ficar com dados de versões antigas.

No sistema completo esses dados não existem: o banco começa vazio e o gestor cadastra os recursos.

**Consultar se uma sala está livre:** na tela **Recursos**, escolha a data e o horário e digite na busca o número
(`204`), o bloco (`bloco d`) ou o tipo (`química`). Cada cartão mostra se está livre ou ocupado naquele horário e a
partir de que horas fica livre.

## Funcionalidades e regras

As regras valem nos dois modos. No sistema completo, o servidor repete todas as validações, e as mais importantes também
são garantidas pelo próprio banco.

**Conta e acesso**
- E-mail precisa ser válido e terminar em `@ufam.edu.br`.
- Senha: mínimo de 8 caracteres, com uma letra maiúscula e um número, sem espaços. A lista de requisitos atualiza enquanto a pessoa digita. No banco, a senha fica guardada com **bcrypt**.
- Nome com nome e sobrenome. Matrícula/SIAPE só com números (6 a 12).
- Não aceita e-mail nem matrícula repetidos.
- Depois de 5 senhas erradas, o login fica bloqueado por 5 minutos.
- "Manter conectado": a sessão dura 7 dias; sem marcar, dura 8 horas e some ao fechar o navegador.
- Páginas internas exigem login. Quem não está logado volta para o login e, depois de entrar, retorna à página que tentou abrir.
- Páginas de gestor só abrem para gestores; páginas de atendimento abrem para técnicos e gestores.
- A entrada do gestor (`gestor-login.html`) recusa contas que não sejam de gestor, sem criar sessão.
- Recuperação de senha: o sistema envia um link de uso único que vale 30 minutos para o e-mail institucional cadastrado na conta (só para endereços `@ufam.edu.br`). A mensagem na tela é a mesma exista ou não a conta, para não revelar quem está cadastrado, e um novo e-mail para a mesma conta só sai depois de 1 minuto. No modo demonstração (ou sem e-mail configurado), o link aparece na própria tela.
- Foto de perfil: JPG, PNG ou WEBP de até 5 MB. A imagem é recortada em quadrado e reduzida antes de salvar.
- Perfis: **comum**, **técnico** e **gestor**. Técnicos administrativos podem pedir acesso de técnico; docentes e técnicos podem pedir acesso de gestor. Só um gestor aprova (em *Usuários e acessos* ou no painel). Discente é sempre usuário comum.
- O gestor também pode mudar o perfil de qualquer usuário, menos o próprio.

**Reservas**
- **Aprovação do gestor:** toda reserva de usuário comum nasce como *Aguardando aprovação*. Só o gestor aprova ou recusa (a recusa exige motivo, de 5 a 200 caracteres). Reservas feitas pelo gestor já nascem aprovadas. Técnicos não fazem reservas.
- O pedido pendente já segura o horário: ninguém consegue reservar por cima enquanto o gestor decide. Se for recusado ou cancelado, o horário fica livre de novo.
- Pedido que não for analisado até o horário de início vira *Não analisada a tempo*.
- O usuário vê um aviso na tela inicial quando o pedido é aprovado ou recusado (com o motivo).
- **Bloqueio de conflito:** não deixa reservar o mesmo recurso em horário que se sobrepõe a outra reserva aprovada ou pendente. A tela avisa na hora e sugere os horários livres do dia; a API confere de novo ao confirmar, e o banco recusa qualquer sobreposição. Horários colados são aceitos (08:00–10:00 e 10:00–12:00).
- A mesma pessoa pode reservar recursos diferentes no mesmo horário (por exemplo, uma sala e um projetor).
- O horário de término precisa ser depois do início, com duração de 30 minutos a 4 horas.
- Funcionamento das 07:00 às 22:00, de segunda a sábado, em horários de 30 em 30 minutos.
- Não aceita data passada nem horário que já passou; dá para reservar com até 60 dias de antecedência.
- Finalidade obrigatória (5 a 200 caracteres).
- Recurso em manutenção ou inativo não pode ser reservado.
- Cancelamento só antes do início. O usuário cancela as suas reservas; o gestor cancela qualquer uma.

**Atendimento (técnicos e gestores)**
- **Agenda do dia:** lista as reservas aprovadas do dia com a etapa de cada uma: agendada, pronta para retirar (a partir de 1 hora antes), em uso, devolução atrasada, devolvida ou não retirada. Mostra também devoluções atrasadas de dias anteriores. Atualiza sozinha a cada minuto.
- **Registrar retirada** e **registrar devolução**, com observação. Na devolução, se o técnico marcar "com defeito", abre um chamado de manutenção na hora e o recurso fica em manutenção.
- **Manutenção:** chamados com prioridade (alta, média, baixa) e situação (aberto, em atendimento, concluído). O técnico inicia o atendimento e conclui informando a solução; ao concluir, pode liberar o recurso para reserva de novo (se não houver outro chamado aberto para ele). A tela avisa quando o recurso tem reservas futuras.
- Abrir chamado também pelo detalhe do recurso (link *Abrir chamado*).

**Recursos (gestor)**
- Nome, categoria (sala/equipamento), patrimônio único, local, capacidade (obrigatória para salas), descrição e status (disponível, em manutenção ou inativo).
- Inativar cancela as reservas futuras e mantém o histórico.
- Excluir só é permitido se o recurso nunca teve reservas nem chamados de manutenção.

Os valores das regras (horários, duração, antecedência, domínio do e-mail...) ficam em `js/config.js` no front e em
`backend/src/config.js` no servidor. Se mudar um, mude o outro também.

## Estrutura do projeto

```
Hora_Certa_PW/
├── index.html                 Login
├── cadastro.html              Criar conta
├── recuperar-senha.html       Esqueci minha senha
├── redefinir-senha.html       Criar nova senha (link de recuperação)
├── inicio.html                Início do usuário (com avisos de aprovação/recusa)
├── recursos.html              Busca de salas/equipamentos por nome, número, bloco e horário
├── recurso.html               Detalhe do recurso + agenda da semana
├── nova-reserva.html          Pedido de reserva (com bloqueio de conflito)
├── reserva-confirmada.html    Confirmação do pedido
├── minhas-reservas.html       Reservas ativas e pendentes + cancelamento
├── historico.html             Histórico (concluídas, canceladas e recusadas)
├── perfil.html                Dados, foto, senha e pedido de acesso (técnico ou gestor)
├── gestor-login.html          Entrada exclusiva do gestor
├── gestor-painel.html         Painel do gestor (pendências, pedidos de acesso, manutenção)
├── gestor-aprovacoes.html     Aprovar ou recusar pedidos de reserva
├── gestor-usuarios.html       Pedidos de acesso + lista de usuários e perfis
├── gestor-recursos.html       CRUD de recursos (listar, inativar, reativar, excluir)
├── gestor-recurso-form.html   Cadastrar / editar recurso
├── gestor-reservas.html       Todas as reservas
├── tecnico-agenda.html        Agenda do dia: entrega (retirada) e devolução
├── tecnico-manutencao.html    Chamados de manutenção
├── 404.html
├── assets/                    favicon.svg e logo-hora-certa.svg
├── css/style.css              Todos os estilos (cores no :root)
├── js/
│   ├── config.js              Regras ajustáveis e escolha entre demonstração e API real
│   ├── utils.js               Datas, formatação, escape de HTML
│   ├── validators.js          Todas as validações
│   ├── mock-db.js             API de demonstração (simula o back-end) e dados de exemplo
│   ├── auth.js                Sessão, login/logout, proteção de páginas e atualização do perfil
│   ├── api.js                 Chamadas ao servidor (demonstração ou fetch para a API)
│   ├── ui.js                  Logo, menu, modais, avisos, erros de formulário
│   └── pages/*.js             Um arquivo por página
├── backend/                   Servidor Node.js + Express (veja backend/README.md)
│   ├── package.json           Dependências e comandos (npm start, npm test, npm run email:teste)
│   ├── README.md              Documentação técnica do servidor
│   ├── API.md                 Especificação completa das rotas
│   ├── src/                   routes → middlewares → controllers → services → banco
│   ├── scripts/               testar-email.js (teste de envio de e-mail)
│   └── testes/                Testes automáticos da API
├── db/
│   ├── package.json           Dependências do teste do banco
│   ├── schema.sql             Criação das tabelas e regras do banco
│   └── demo-testes.js         Demonstração das regras do banco (12 testes)
├── .env.example               Modelo do .env (copie para .env e preencha)
└── .gitignore                 Ignora .env e node_modules
```

## Banco de dados

O banco é PostgreSQL (Neon). O script [`db/schema.sql`](db/schema.sql) cria as 6 tabelas:

| Tabela | Guarda |
|---|---|
| `usuarios` | contas, vínculo, perfil, foto e pedidos de acesso |
| `recursos` | salas e equipamentos |
| `reservas` | pedidos e reservas, com aprovação, cancelamento, retirada e devolução |
| `chamados` | chamados de manutenção |
| `tokens` | links de recuperação de senha (só o hash) |
| `tentativas` | contador de logins errados para o bloqueio |

Além das chaves e restrições `UNIQUE`/`CHECK`, a restrição `reservas_sem_conflito` (`EXCLUDE USING gist`) faz o
próprio banco recusar duas reservas ativas ou pendentes do mesmo recurso em horários que se sobrepõem.

Para criar as tabelas num banco novo:

```bash
psql "$DATABASE_URL" -f db/schema.sql
```

(ou cole o conteúdo do arquivo no SQL Editor do Neon). O banco do grupo já está criado.

## API

O back-end expõe uma API REST em `http://localhost:3000/api`. São 47 rotas, em JSON, com login por token **JWT**
(`Authorization: Bearer <token>`).

| Grupo | Exemplos |
|---|---|
| Autenticação | `POST /auth/login`, `POST /auth/cadastro`, recuperação de senha |
| Usuários | `PUT /usuarios/me`, foto, senha, pedidos de acesso, perfis (gestor) |
| Recursos | `GET /recursos`, disponibilidade, agenda, CRUD do gestor |
| Reservas | `POST /reservas`, minhas reservas, cancelar, aprovar/recusar, avisos |
| Atendimento | agenda do dia, retirada e devolução |
| Chamados | abrir, iniciar e concluir |
| Painel | `GET /gestor/estatisticas` |

Erros voltam com o status HTTP adequado e o corpo `{ "mensagem": "...", "campo": "email" }`, e o site mostra a mensagem
embaixo do campo certo.

- **Especificação completa** (método, URL, permissão, payload, resposta e erros de cada rota): [`backend/API.md`](backend/API.md)
- **Como o servidor funciona por dentro**, variáveis do `.env` e decisões de projeto: [`backend/README.md`](backend/README.md)

## Testes

**Testes automáticos da API** (16 cenários que passam por todas as rotas). Eles criam um schema temporário no banco e o
apagam no final, então não mexem nos dados reais, e recebem o e-mail de nova senha num servidor de e-mail local, sem
enviar nada de verdade:

```bash
cd backend
npm test
```

**Regras do banco** (12 testes, tudo desfeito no final):

```bash
cd db
npm install
node demo-testes.js
```

**Envio de e-mail** (com o SMTP preenchido no `.env`): manda um e-mail de teste para o seu endereço institucional e,
se algo falhar, diz o que corrigir:

```bash
cd backend
npm run email:teste -- seu.nome@ufam.edu.br
```

**Teste pelo site:** com o servidor rodando, siga o fluxo completo: criar conta, reservar, tentar reservar o mesmo
horário com outra conta (conflito), aprovar como gestor, ver o aviso, registrar retirada e devolução com defeito como
técnico e concluir o chamado. Tudo o que for feito pelo site fica gravado no banco; para testar sem sujar os dados do
grupo, crie uma *branch* no Neon (Neon Console › *Branches*) e use a connection string dela no `.env`.

## Trabalhando em grupo (Git)

Antes de começar a mexer, baixe o que os outros enviaram:

```bash
git pull
```

Trabalhe numa branch própria e envie por Pull Request:

```bash
git checkout -b feature/nome-da-tarefa
git status                      # confira o que mudou (o .env nunca deve aparecer)
git add caminho/dos/arquivos
git commit -m "feat: o que você mudou"
git push -u origin feature/nome-da-tarefa
```

Depois abra o Pull Request para a `main` no GitHub. Use mensagens curtas que digam o que mudou, como
`feat(front): ...`, `feat(backend): ...`, `fix(db): ...` e `docs: ...`.

## Limitações conhecidas

- **Link do e-mail:** aponta para `APP_URL` (padrão `http://localhost:3000`), então só abre no computador que roda o
  servidor. Para abrir em outro aparelho da mesma rede, use o IP da máquina em `APP_URL`.
- **Fuso horário:** o servidor calcula "agora" no horário de Manaus (`FUSO_HORARIO` no `.env`); o site usa o relógio
  do computador. Os dois só diferem se o sistema for usado de outro fuso.
- **Validade do login:** o token vale até 7 dias no servidor, mesmo quando "Manter conectado" não está marcado (o site
  encerra a sessão em 8 horas). Trocar a senha não desconecta sessões abertas em outros computadores.
- **Modo demonstração:** os dados ficam só no navegador de cada pessoa e não são compartilhados com o grupo.
