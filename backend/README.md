# Hora Certa — Back-end (Node.js + Express + PostgreSQL)

API REST do sistema de reservas do ICET/UFAM. O mesmo servidor também entrega o site, então basta um comando para
usar o sistema com o banco de verdade.

- **Especificação completa das rotas** (métodos, URLs, payloads e respostas): [API.md](API.md)
- **Banco de dados** (tabelas e regras): [`../db/schema.sql`](../db/schema.sql)

## Como rodar

Pré-requisitos: **Node.js 20 ou mais novo** e o arquivo `.env` na raiz do repositório.

1. Na raiz do repositório, copie `.env.example` para `.env` e preencha `DATABASE_URL` (Neon Console › *Connect*) e
   `JWT_SECRET`. Para o envio de e-mail, veja [Envio de e-mail](#envio-de-e-mail-esqueci-minha-senha).
2. Instale as dependências e inicie:

   ```bash
   cd backend
   npm install
   npm start
   ```
3. Abra **http://localhost:3000**. O terminal mostra cada requisição:

   ```
   Banco conectado: Hora_Certa_BD (schema public)
   API pronta em http://localhost:3000/api
   Site em        http://localhost:3000
   E-mail: smtp.gmail.com:465 · remetente Hora Certa <conta.do.projeto@gmail.com>
   E-mail: conexão com o servidor SMTP ok
   14:10:03  POST   /api/reservas  201  422 ms
   ```

Para parar: `Ctrl + C`. Durante o desenvolvimento, `npm run dev` reinicia sozinho a cada alteração.

### Front-end: demonstração × API real

| Como o site é aberto | Dados usados |
|---|---|
| `http://localhost:3000` (este servidor) | **API real / banco Neon**. O servidor acrescenta `USAR_MOCK = false` ao `js/config.js` que ele entrega, sem mudar o arquivo. |
| Live Server ou dois cliques no `index.html` | **Demonstração** (dados no `localStorage`), como antes. |

Para usar a API a partir do Live Server, mude `USAR_MOCK` para `false` em `js/config.js`. O CORS já está liberado
(veja `CORS_ORIGENS` no `.env.example`).

### Primeiro gestor

O cadastro pelo site sempre cria contas com perfil **comum**. O primeiro gestor é criado direto no banco (o banco
do Neon já tem um). Depois disso, os gestores aprovam os próximos pelo sistema, em *Usuários e acessos*.

### Envio de e-mail ("Esqueci minha senha")

Quando alguém pede uma nova senha, a API envia um e-mail com o botão **Criar nova senha** (link de uso único, válido por
30 minutos). O envio usa **SMTP** com o pacote Nodemailer, então funciona com qualquer provedor de e-mail.

| `SMTP_HOST` no `.env` | O que acontece |
|---|---|
| vazio | Nada é enviado. O link aparece no terminal do servidor e na própria tela, como no modo demonstração. |
| preenchido | O link vai **só por e-mail**: não aparece na tela nem no terminal. |

**Para quem vai o e-mail:** sempre para o e-mail **institucional cadastrado na conta** (o que está no banco), nunca para
um endereço digitado ou informado por outra pessoa. O sistema só envia para endereços `@ufam.edu.br`.

**Sobre os e-mails da UFAM:** as caixas `@ufam.edu.br` ficam no Google (Google Workspace), e a UFAM usa uma regra DMARC
que manda para a quarentena e-mails "de" `@ufam.edu.br` enviados por outra conta. Por isso:
- envie por uma **conta Gmail do projeto** e use **esse mesmo endereço** em `EMAIL_REMETENTE`;
- **não** coloque um endereço `@ufam.edu.br` como remetente se o `SMTP_USER` for outra conta (o servidor avisa ao
  iniciar se isso acontecer).

Também dá para enviar pela própria conta institucional de alguém do grupo (`SMTP_USER` e `EMAIL_REMETENTE` com o mesmo
`@ufam.edu.br`), se a UFAM permitir criar senha de app nessa conta.

**Configurando com o Gmail** (o jeito mais simples para o grupo):

1. Use uma conta Gmail do projeto (por exemplo, uma conta criada só para o Hora Certa).
2. Nessa conta, ative a **Verificação em duas etapas** (Conta Google › *Segurança*).
3. Abra <https://myaccount.google.com/apppasswords>, crie uma **senha de app** com o nome "Hora Certa" e copie as
   16 letras. Ela é diferente da senha normal da conta e só serve para o envio.
4. Preencha no `.env` (cada integrante no seu):

   ```
   APP_URL=http://localhost:3000
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=465
   SMTP_SECURE=true
   SMTP_USER=conta.do.projeto@gmail.com
   SMTP_PASS=abcdefghijklmnop
   EMAIL_REMETENTE="Hora Certa <conta.do.projeto@gmail.com>"
   ```
   Cole a senha de app **sem espaços**.
5. Mande um e-mail de teste para o **seu** e-mail institucional (ele não precisa ter conta no sistema):

   ```bash
   cd backend
   npm run email:teste -- seu.nome@ufam.edu.br
   ```
   O comando confere a conexão, envia o teste e, se algo der errado, diz o que corrigir (senha de app, porta, remetente).
6. Rode `npm start`. O terminal deve mostrar `E-mail: conexão com o servidor SMTP ok`.
7. Teste pelo site: crie a sua conta com o seu e-mail institucional e use *Esqueci minha senha*. O e-mail chega com o
   botão **Criar nova senha**. Confira também a caixa de spam: no primeiro envio, o e-mail pode cair lá.

**Outros provedores:** basta trocar `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER` e `SMTP_PASS` pelos dados do
serviço (por exemplo Brevo, ou Mailtrap para testes, que guarda os e-mails sem entregar).

**`APP_URL`** é o endereço que vai no link do e-mail. Com `http://localhost:3000`, o link só abre no mesmo computador
que roda o servidor. Para abrir no celular ou em outro computador da mesma rede, use o IP da máquina, por exemplo
`http://192.168.0.10:3000`.

## Testes automáticos

```bash
cd backend
npm test
```

São 16 cenários que passam por todas as rotas: cadastro, login e bloqueio, permissões, perfil, pedidos de acesso,
CRUD de recursos, reservas (regras de horário e conflito), aprovação, cancelamento, retirada, devolução com defeito,
chamados, recuperação de senha e erros.

Os testes **não mexem nas tabelas reais**: criam um schema temporário (`api_teste_...`) no mesmo banco, rodam o
`db/schema.sql` nele e o apagam no final. Por isso usam a conexão direta do Neon (sem `-pooler`), montada
automaticamente a partir da `DATABASE_URL`.

Os testes também **não enviam e-mails de verdade**: sobem um servidor SMTP local (pacote `smtp-server`), recebem nele
o e-mail de recuperação, conferem o destinatário, o assunto e o texto, e usam o link do e-mail para trocar a senha.

## Estrutura

```
backend/
├── package.json
├── API.md                     especificação das rotas (para o relatório)
├── src/
│   ├── server.js              inicia o servidor (porta, conexão, encerramento)
│   ├── app.js                 monta o Express: CORS, JSON, rotas, site e erros
│   ├── config.js              lê o .env e reúne as regras de negócio (mesmos valores de js/config.js)
│   ├── db.js                  pool de conexões do PostgreSQL e transações
│   ├── erros.js               ApiError: erro padrão { mensagem, campo }
│   ├── validacoes.js          validações (mesmas regras e mensagens de js/validators.js)
│   ├── front.js               entrega o HTML/CSS/JS (nunca .env, backend/ ou db/)
│   ├── routes/                URLs → middlewares → controllers
│   │   ├── index.js           junta tudo em /api (rotas públicas e as que exigem login)
│   │   ├── authRoutes.js
│   │   ├── usuariosRoutes.js
│   │   ├── recursosRoutes.js
│   │   ├── reservasRoutes.js
│   │   └── equipeRoutes.js    atendimento, chamados e painel do gestor
│   ├── middlewares/
│   │   ├── autenticacao.js    autenticar (JWT) e exigirPerfil / exigirGestor / exigirEquipe
│   │   ├── erros.js           404 da API e tradução dos erros (inclusive do PostgreSQL)
│   │   └── registro.js        log das requisições e cabeçalhos de segurança
│   ├── controllers/           leem a requisição, chamam o service e respondem
│   ├── services/              regras de negócio e SQL
│   │   ├── authService.js
│   │   ├── usuariosService.js
│   │   ├── recursosService.js
│   │   ├── reservasService.js
│   │   ├── atendimentoService.js
│   │   ├── chamadosService.js
│   │   ├── emailService.js    envio por SMTP (Nodemailer), modelos dos e-mails e avisos de configuração
│   │   └── formatos.js        formato dos objetos (igual ao contrato do js/mock-db.js)
│   └── utils/
│       ├── datas.js           datas e horas no fuso da instituição
│       └── geral.js           ids, textos e parâmetros
├── scripts/
│   └── testar-email.js        npm run email:teste: confere a configuração e manda um e-mail de teste
└── testes/
    └── api.test.js            testes automáticos (node:test)
```

Fluxo de uma requisição:

```
requisição → routes (URL) → middlewares (login, perfil) → controller → service (regras + SQL) → PostgreSQL
                                                                     ↘ erro → middlewares/erros.js → { mensagem, campo }
```

## Decisões importantes

- **Contrato do front:** as respostas têm exatamente os campos de `js/mock-db.js`, que o front já usava. Ids de usuários
  e recursos saem como texto (`bigint` no banco) e ids de reservas e chamados como número (`integer`), como o front espera.
- **Senhas:** guardadas com bcrypt. O login conta as tentativas erradas na tabela `tentativas` e bloqueia por 5 minutos
  após 5 erros. A mensagem de erro é a mesma para e-mail inexistente e senha errada.
- **Login (JWT):** o token leva só o id do usuário. A cada requisição a API busca o usuário no banco, então mudanças de
  perfil valem na hora.
- **Conflito de reservas:** conferido dentro de uma transação, com o recurso travado (`SELECT ... FOR UPDATE`), e
  garantido pelo próprio banco com a restrição `EXCLUDE` (`reservas_sem_conflito`). Duas pessoas clicando ao mesmo
  tempo não conseguem reservar o mesmo horário.
- **Transações:** toda operação com mais de uma escrita (ex.: devolução com defeito + chamado + recurso em manutenção)
  grava tudo ou nada.
- **E-mail de nova senha:** enviado em segundo plano, depois da resposta. Assim a resposta é igual (e leva o mesmo tempo)
  para e-mails com e sem conta, e uma falha no provedor de e-mail não trava o site (ela aparece só no terminal). Um novo
  pedido para a mesma conta só gera outro e-mail depois de 1 minuto, o que evita encher a caixa de alguém de mensagens.
- **Fuso horário:** "agora" e "hoje" são calculados em `America/Manaus` (`FUSO_HORARIO`), não no fuso do computador.
- **Erros do banco:** violações de `UNIQUE`, `CHECK`, `EXCLUDE` e `FOREIGN KEY` viram mensagens amigáveis (409/422).
  Erros inesperados mostram detalhes só no terminal, nunca para o usuário.
- **Segurança:** consultas sempre parametrizadas (`$1, $2...`, sem montar SQL com texto do usuário); respostas da API
  com `Cache-Control: no-store`; o servidor só entrega as pastas do site (`css/`, `js/`, `assets/` e os `.html`).

## Variáveis do `.env`

| Variável | Obrigatória | Padrão | Para que serve |
|---|---|---|---|
| `DATABASE_URL` | sim | — | conexão com o PostgreSQL (Neon) |
| `JWT_SECRET` | sim em produção | aleatório a cada início | assina os tokens de login |
| `PORT` | não | `3000` | porta do servidor |
| `FUSO_HORARIO` | não | `America/Manaus` | fuso usado em "agora" e "hoje" |
| `JWT_EXPIRA_EM` | não | `7d` | validade máxima do login |
| `APP_URL` | não | `http://localhost:PORT` | endereço do site usado no link do e-mail |
| `SMTP_HOST` | para enviar e-mail | vazio (sem envio) | servidor SMTP, ex.: `smtp.gmail.com` |
| `SMTP_PORT` | não | `587` | porta do SMTP (Gmail: `465`) |
| `SMTP_SECURE` | não | `true` se a porta for 465 | conexão já criptografada (SSL/TLS) |
| `SMTP_USER` / `SMTP_PASS` | se o provedor pedir | — | login do SMTP (no Gmail, a senha de app) |
| `EMAIL_REMETENTE` | não | `Hora Certa <SMTP_USER>` | nome e e-mail que aparecem como remetente |
| `MOSTRAR_LINK_RECUPERACAO` | não | `true` só sem e-mail e fora de produção | devolve o link de nova senha na resposta |
| `CORS_ORIGENS` | não | qualquer origem | origens aceitas, separadas por vírgula |
| `SERVIR_FRONT` | não | `true` | entregar também o site |
| `LOG_REQUISICOES` | não | `true` | mostrar as requisições no terminal |
| `NODE_ENV` | não | `development` | `production` exige `JWT_SECRET` e esconde o link de senha |

> O `pg` mostra um aviso sobre `sslmode` ao conectar. É só um aviso sobre versões futuras do pacote; a conexão já usa
> SSL com verificação completa.
