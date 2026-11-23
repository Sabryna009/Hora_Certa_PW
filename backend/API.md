# Hora Certa — Especificação da API REST

API do sistema de reserva de salas e equipamentos do ICET/UFAM.
Feita em **Node.js + Express 5**, com banco **PostgreSQL** (Neon) e autenticação por **JWT**.

- **URL base:** `http://localhost:3000/api`
- **Formato:** JSON (UTF-8). Requisições com corpo enviam `Content-Type: application/json`.
- **Total:** 47 rotas — 42 usadas pelo front-end (`js/api.js`) e 5 extras (marcadas com *extra*).

---

## 1. Convenções

### 1.1 Autenticação

1. `POST /auth/login` (ou `POST /auth/cadastro`) devolve um `token`.
2. Nas demais rotas, o cliente envia o token no cabeçalho:

   ```
   Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
   ```
3. O token vale até 7 dias (`JWT_EXPIRA_EM`). A cada requisição a API busca o usuário no banco, então
   uma mudança de perfil feita pelo gestor vale na hora, e conta excluída perde o acesso.

### 1.2 Perfis e níveis de acesso

| Acesso (nesta documentação) | Quem pode chamar |
|---|---|
| **Público** | qualquer pessoa, sem token |
| **Logado** | qualquer usuário com token válido |
| **Equipe** | perfis `tecnico` e `gestor` |
| **Gestor** | só o perfil `gestor` |

Toda conta nasce com perfil `comum`. O vínculo (`discente`, `docente`, `tecnico`) é a relação da pessoa com o instituto;
o perfil (`comum`, `tecnico`, `gestor`) é o que ela pode fazer no sistema.

### 1.3 Formato dos erros

Todo erro volta com o status HTTP adequado e este corpo:

```json
{ "mensagem": "Texto pronto para mostrar ao usuário.", "campo": "email" }
```

`campo` é opcional: indica o campo do formulário com problema. Alguns erros trazem dados a mais
(ex.: `conflito` na reserva, `erros` no cadastro de recurso).

| Status | Quando acontece |
|---|---|
| `200 OK` | sucesso |
| `201 Created` | registro criado (cadastro, recurso, reserva, chamado) |
| `400 Bad Request` | corpo inválido (JSON quebrado), e-mail/senha vazios no login, link de senha inválido |
| `401 Unauthorized` | sem token, token vencido/inválido, ou e-mail/senha incorretos no login |
| `403 Forbidden` | logado, mas o perfil não tem permissão para a ação |
| `404 Not Found` | registro ou rota não encontrados |
| `409 Conflict` | conflito com o estado atual (horário ocupado, e-mail repetido, já cancelada...) |
| `413 Payload Too Large` | foto ou corpo grande demais |
| `422 Unprocessable Entity` | dado não passou na validação (mensagem + `campo`) |
| `429 Too Many Requests` | login bloqueado após 5 tentativas erradas |
| `500 Internal Server Error` | erro inesperado (detalhes só no terminal do servidor) |
| `503 Service Unavailable` | banco de dados fora do ar |

### 1.4 Tipos de dados

| Dado | Formato | Exemplo |
|---|---|---|
| id de usuário e de recurso | texto (bigint no banco) | `"12"` |
| id de reserva e de chamado | número (integer no banco) | `7` |
| data | `AAAA-MM-DD` | `"2026-11-24"` |
| hora | `HH:MM` | `"08:00"` |
| data/hora de registro | ISO 8601 em UTC | `"2026-11-23T18:10:03.512Z"` |

"Agora" e "hoje" são calculados no fuso da instituição (`FUSO_HORARIO`, padrão `America/Manaus`).

---

## 2. Resumo das rotas

| # | Método | URL | Acesso | Descrição |
|---|---|---|---|---|
| 1 | GET | `/saude` | Público | Situação da API e do banco *(extra)* |
| 2 | POST | `/auth/login` | Público | Entrar |
| 3 | POST | `/auth/cadastro` | Público | Criar conta |
| 4 | POST | `/auth/recuperar-senha` | Público | Pedir link de nova senha |
| 5 | GET | `/auth/redefinir-senha/:token` | Público | Validar o link |
| 6 | POST | `/auth/redefinir-senha` | Público | Criar nova senha com o link |
| 7 | GET | `/usuarios/me` | Logado | Dados do próprio usuário *(extra)* |
| 8 | PUT | `/usuarios/me` | Logado | Alterar nome e vínculo |
| 9 | PUT | `/usuarios/me/senha` | Logado | Alterar senha |
| 10 | PUT | `/usuarios/me/foto` | Logado | Enviar foto de perfil |
| 11 | DELETE | `/usuarios/me/foto` | Logado | Remover foto |
| 12 | POST | `/usuarios/me/solicitar-acesso` | Logado | Pedir acesso de técnico ou gestor |
| 13 | DELETE | `/usuarios/me/solicitar-acesso` | Logado | Cancelar o pedido |
| 14 | GET | `/usuarios/solicitacoes-acesso` | Gestor | Pedidos de acesso pendentes |
| 15 | POST | `/usuarios/:id/decisao-acesso` | Gestor | Aprovar/recusar pedido de acesso |
| 16 | GET | `/usuarios` | Gestor | Listar pessoas |
| 17 | GET | `/usuarios/:id` | Gestor | Ver uma pessoa *(extra)* |
| 18 | PATCH | `/usuarios/:id/perfil` | Gestor | Mudar o perfil de alguém |
| 19 | DELETE | `/usuarios/:id` | Gestor | Excluir conta sem histórico *(extra)* |
| 20 | GET | `/recursos` | Logado | Listar recursos |
| 21 | GET | `/recursos/disponibilidade` | Logado | Livre/ocupado num horário |
| 22 | GET | `/recursos/:id` | Logado | Ver um recurso |
| 23 | GET | `/recursos/:id/ocupacao` | Logado | Agenda do recurso |
| 24 | POST | `/recursos` | Gestor | Cadastrar recurso |
| 25 | PUT | `/recursos/:id` | Gestor | Editar recurso |
| 26 | PATCH | `/recursos/:id/status` | Gestor | Mudar status |
| 27 | GET | `/recursos/:id/resumo` | Gestor | Contar reservas do recurso |
| 28 | DELETE | `/recursos/:id` | Gestor | Excluir recurso |
| 29 | POST | `/reservas` | Logado* | Criar reserva (*técnico não reserva) |
| 30 | GET | `/reservas/minhas` | Logado | Minhas reservas |
| 31 | GET | `/reservas/avisos` | Logado | Avisos de aprovação/recusa |
| 32 | POST | `/reservas/avisos/vistos` | Logado | Marcar avisos como vistos |
| 33 | GET | `/reservas` | Gestor | Todas as reservas |
| 34 | GET | `/reservas/:id` | Logado | Ver uma reserva (dono ou gestor) |
| 35 | PATCH | `/reservas/:id/cancelar` | Logado | Cancelar (dono ou gestor) |
| 36 | PATCH | `/reservas/:id/aprovar` | Gestor | Aprovar pedido |
| 37 | PATCH | `/reservas/:id/recusar` | Gestor | Recusar pedido |
| 38 | PATCH | `/reservas/:id/retirada` | Equipe | Registrar entrega |
| 39 | PATCH | `/reservas/:id/devolucao` | Equipe | Registrar devolução |
| 40 | GET | `/atendimento/agenda` | Equipe | Agenda do dia |
| 41 | GET | `/atendimento/estatisticas` | Equipe | Números da agenda |
| 42 | GET | `/chamados` | Equipe | Listar chamados |
| 43 | GET | `/chamados/:id` | Equipe | Ver um chamado *(extra)* |
| 44 | POST | `/chamados` | Equipe | Abrir chamado |
| 45 | PATCH | `/chamados/:id/iniciar` | Equipe | Iniciar atendimento |
| 46 | PATCH | `/chamados/:id/concluir` | Equipe | Concluir chamado |
| 47 | GET | `/gestor/estatisticas` | Gestor | Números do painel do gestor |

---

## 3. Objetos devolvidos

### 3.1 Usuário

Nunca inclui o hash da senha.

```json
{
  "id": "2",
  "nome": "Maria Souza",
  "email": "maria.souza@ufam.edu.br",
  "matricula": "2024001",
  "vinculo": "discente",
  "perfil": "comum",
  "solicitacaoAcesso": null,
  "solicitadoEm": null,
  "solicitouGestor": false,
  "criadoEm": "2026-11-23T18:09:40.120Z",
  "foto": null
}
```

| Campo | Valores |
|---|---|
| `vinculo` | `discente`, `docente`, `tecnico` (técnico administrativo) |
| `perfil` | `comum`, `tecnico`, `gestor` |
| `solicitacaoAcesso` | `null`, `tecnico` ou `gestor` (pedido aguardando o gestor) |
| `foto` | `null` ou data URL `data:image/(jpeg\|png\|webp);base64,...` |

Na lista do gestor (`GET /usuarios` e `GET /usuarios/:id`) vem também `"totalReservas": 3`.

### 3.2 Recurso

```json
{
  "id": "1",
  "nome": "Sala 103",
  "categoria": "sala",
  "patrimonio": "A-103",
  "local": "Bloco A · 1º andar",
  "capacidade": 40,
  "descricao": "Sala de aula com quadro branco e ar-condicionado.",
  "status": "disponivel",
  "criadoEm": "2026-11-23T18:00:00.000Z",
  "atualizadoEm": "2026-11-23T18:00:00.000Z"
}
```

| Campo | Regras |
|---|---|
| `categoria` | `sala` ou `equipamento` |
| `patrimonio` | único, guardado em maiúsculas, 2 a 30 caracteres (letras, números, `-` `.` `/` e espaço) |
| `capacidade` | obrigatória para sala (1 a 500); sempre `null` para equipamento |
| `status` | `disponivel`, `manutencao` ou `inativo` |

### 3.3 Reserva

```json
{
  "id": 1,
  "codigo": "R-2026-0001",
  "recursoId": "1",
  "usuarioId": "2",
  "data": "2026-11-24",
  "inicio": "08:00",
  "fim": "10:00",
  "finalidade": "Estudo em grupo de Banco de Dados",
  "status": "pendente",
  "canceladoPor": null,
  "canceladoEm": null,
  "decididoPor": null,
  "decididoEm": null,
  "motivoRecusa": null,
  "avisoPendente": false,
  "retiradaEm": null,
  "retiradaPor": null,
  "devolucaoEm": null,
  "devolucaoPor": null,
  "estadoDevolucao": null,
  "obsEntrega": null,
  "criadoEm": "2026-11-23T18:10:03.512Z",

  "situacao": "pendente",
  "minha": true,
  "recurso": { "id": "1", "nome": "Sala 103", "categoria": "sala", "local": "Bloco A · 1º andar", "status": "disponivel" },
  "solicitante": { "id": "2", "nome": "Maria Souza", "vinculo": "discente", "email": "maria.souza@ufam.edu.br" },
  "podeCancelar": true,
  "podeDecidir": false
}
```

Os campos da segunda parte são **calculados na hora**, conforme quem pediu:

| Campo | Significado |
|---|---|
| `status` (gravado) | `pendente`, `ativa` (aprovada), `cancelada`, `recusada` |
| `situacao` (calculada) | `pendente` · `expirada` (pendente cujo horário passou) · `confirmada` (aprovada, ainda não começou) · `andamento` · `concluida` · `cancelada` · `recusada` |
| `minha` | a reserva é de quem fez a requisição |
| `solicitante` | só aparece para o dono e para a equipe; para os outros é `null` |
| `podeCancelar` | situação `confirmada`/`pendente` e quem pede é o dono ou gestor |
| `podeDecidir` | quem pede é gestor e a situação é `pendente` |
| `canceladoPor` | `usuario` (o próprio dono) ou `gestor` |

**Reserva na agenda da equipe** (retirada, devolução e `/atendimento/agenda`) traz ainda:

```json
{
  "etapa": "retirar",
  "liberadoEm": "07:00",
  "retiradaPorNome": null,
  "devolucaoPorNome": null
}
```

`etapa`: `agendado` (antes de liberar) · `retirar` (a partir de 1 h antes do início) · `em_uso` · `atrasado`
(passou do fim sem devolver) · `devolvido` · `nao_retirado` (acabou sem retirada).

### 3.4 Chamado de manutenção

```json
{
  "id": 1,
  "codigo": "CH-0001",
  "recursoId": "3",
  "descricao": "Imagem do projetor muito fraca.",
  "prioridade": "media",
  "status": "aberto",
  "origem": "manual",
  "reservaId": null,
  "abertoPor": "4",
  "abertoEm": "2026-11-23T18:20:11.004Z",
  "iniciadoPor": null,
  "iniciadoEm": null,
  "concluidoPor": null,
  "concluidoEm": null,
  "solucao": null,
  "recurso": { "id": "3", "nome": "Projetor Epson 01", "categoria": "equipamento", "local": "Sala 104 · Bloco A", "status": "manutencao", "patrimonio": "PAT-004811" },
  "abertoPorNome": "Carla Dias",
  "iniciadoPorNome": null,
  "concluidoPorNome": null,
  "reservasFuturas": 2
}
```

| Campo | Valores |
|---|---|
| `prioridade` | `alta`, `media`, `baixa` |
| `status` | `aberto`, `andamento`, `concluido` |
| `origem` | `manual` (aberto pela tela) ou `devolucao` (devolução com defeito) |
| `reservasFuturas` | reservas ativas/pendentes ainda por vir no recurso (para avisar o gestor) |

---

## 4. Rotas em detalhe

### 4.1 Saúde

#### `GET /saude` — *extra* · Público

Confere se a API e o banco estão no ar.

**200**
```json
{ "status": "ok", "banco": "conectado", "horario": "2026-11-23T18:09:24.189Z" }
```
**Erros:** `503` banco fora do ar.

---

### 4.2 Autenticação (`/auth`)

#### `POST /auth/login` · Público

**Corpo**
```json
{ "email": "maria.souza@ufam.edu.br", "senha": "Senha123" }
```
**200**
```json
{ "token": "eyJhbGciOiJIUzI1NiIs...", "usuario": { "id": "2", "nome": "Maria Souza", "perfil": "comum", "...": "..." } }
```
**Erros**
- `400` "Informe e-mail e senha."
- `401` "E-mail ou senha incorretos." — a mesma mensagem para e-mail inexistente e senha errada. Da 3ª tentativa
  errada em diante, acrescenta "Restam N tentativa(s) antes do bloqueio."
- `429` "Acesso bloqueado por 5 minutos após 5 tentativas erradas." e, enquanto durar o bloqueio,
  "Muitas tentativas sem sucesso. Tente de novo em N min ou redefina sua senha."

#### `POST /auth/cadastro` · Público

Cria a conta sempre com perfil `comum` e já devolve o login.

**Corpo**
```json
{
  "nome": "Maria Souza",
  "email": "maria.souza@ufam.edu.br",
  "matricula": "2024001",
  "vinculo": "discente",
  "senha": "Senha123"
}
```
**201** `{ "token": "...", "usuario": { ...Usuário } }`

**Erros**
- `422` campo `nome`: nome e sobrenome, só letras, 5 a 80 caracteres.
- `422` campo `email`: precisa terminar em `@ufam.edu.br`.
- `422` campo `matricula`: só números, 6 a 12 dígitos.
- `422` campo `vinculo`: `discente`, `docente` ou `tecnico`.
- `422` campo `senha`: 8 a 64 caracteres, sem espaços, com uma letra maiúscula e um número.
- `409` campo `email`: "Já existe uma conta com este e-mail..."; `409` campo `matricula`: "Esta matrícula/SIAPE já está cadastrada."

#### `POST /auth/recuperar-senha` · Público

Gera um link de uso único que vale 30 minutos e **envia por e-mail** para o endereço institucional **cadastrado na
conta** (`APP_URL/redefinir-senha.html?token=...`). Só endereços `@ufam.edu.br` recebem. O banco guarda só o SHA-256
do token.
A resposta é igual exista ou não a conta, para não revelar quem está cadastrado.

**Corpo** `{ "email": "maria.souza@ufam.edu.br" }`

**200**
```json
{
  "mensagem": "Se o e-mail estiver cadastrado, você receberá um link para criar uma nova senha.",
  "linkDemo": null
}
```

- O e-mail sai em segundo plano, depois da resposta, com assunto "Hora Certa — crie uma nova senha", versão em HTML e em
  texto simples. Uma falha no envio aparece só no terminal do servidor.
- Um novo pedido para a mesma conta em menos de **1 minuto** não gera outro link nem outro e-mail (a resposta é a mesma).
- `linkDemo` traz o link (`"redefinir-senha.html?token=9f2c...e41a"`) só quando o envio de e-mail **não** está
  configurado (`SMTP_HOST` vazio) e o servidor não está em produção. Nesse caso o link também aparece no terminal.
  `MOSTRAR_LINK_RECUPERACAO=true|false` força o comportamento.

**Erros:** `422` campo `email`.

#### `GET /auth/redefinir-senha/:token` · Público

**200** `{ "emailMascarado": "ma•••@ufam.edu.br" }`

**Erros:** `400` "Este link é inválido ou já expirou. Peça um novo."

#### `POST /auth/redefinir-senha` · Público

**Corpo** `{ "token": "9f2c...e41a", "senha": "NovaSenha1" }`

**200** `{ "ok": true }` — o link fica usado, e o bloqueio de login daquele e-mail é zerado.

**Erros:** `400` link inválido/vencido/já usado · `422` campo `senha`.

---

### 4.3 Usuários (`/usuarios`)

#### `GET /usuarios/me` — *extra* · Logado
**200** Usuário logado.

#### `PUT /usuarios/me` · Logado

**Corpo** `{ "nome": "Maria Souza Lima", "vinculo": "discente" }`

**200** Usuário atualizado. Ao virar discente, um pedido de acesso pendente é cancelado.

**Erros**
- `422` campos `nome` / `vinculo`.
- `403` campo `vinculo`: "O vínculo de técnico administrativo não pode ser alterado pelo perfil. Procure a secretaria."
- `403` campo `vinculo`: gestor não pode mudar o próprio vínculo para discente.

#### `PUT /usuarios/me/senha` · Logado

**Corpo** `{ "atual": "Senha123", "nova": "NovaSenha1" }`

**200** `{ "ok": true }`

**Erros:** `422` campo `atual` ("Informe sua senha atual." / "Senha atual incorreta.") · `422` campo `nova`
(regras de senha, ou "A nova senha precisa ser diferente da atual.").

> A senha atual errada volta como `422`, e não `401`: no front, um `401` fora de `/auth` significa sessão expirada
> e levaria o usuário de volta ao login.

#### `PUT /usuarios/me/foto` · Logado

**Corpo** `{ "foto": "data:image/jpeg;base64,/9j/4AAQSkZJRg..." }` (o front já reduz para 256×256)

**200** Usuário com a foto. **Erros:** `422` campo `foto` (formato) · `413` campo `foto` (mais de 500 mil caracteres).

#### `DELETE /usuarios/me/foto` · Logado
**200** Usuário com `"foto": null`.

#### `POST /usuarios/me/solicitar-acesso` · Logado

**Corpo** `{ "tipo": "gestor" }` (`tecnico` ou `gestor`)

**200** Usuário com `solicitacaoAcesso` preenchido.

**Erros**
- `422` "Tipo de acesso inválido."
- `409` "Você já é gestor." / "Você já tem esse acesso."
- `403` "Alunos não podem pedir acessos da equipe."
- `403` "O acesso de técnico é só para técnicos administrativos."

#### `DELETE /usuarios/me/solicitar-acesso` · Logado
**200** Usuário com `solicitacaoAcesso: null`.

#### `GET /usuarios/solicitacoes-acesso` · Gestor
**200** Lista de Usuários com pedido pendente, do mais antigo para o mais novo.

#### `POST /usuarios/:id/decisao-acesso` · Gestor

**Corpo** `{ "aprovar": true }`

**200** Usuário (com o novo perfil, se aprovado). **Erros:** `404` "Solicitação não encontrada."

#### `GET /usuarios` · Gestor

**Query (opcionais):** `busca` (nome, e-mail ou matrícula, sem diferenciar acentos), `perfil`, `vinculo`.

**200** Lista de Usuários + `totalReservas`, em ordem alfabética.

#### `GET /usuarios/:id` — *extra* · Gestor
**200** Usuário + `totalReservas`. **Erros:** `404`.

#### `PATCH /usuarios/:id/perfil` · Gestor

**Corpo** `{ "perfil": "tecnico" }` (`comum`, `tecnico` ou `gestor`)

**200** Usuário atualizado.

**Erros**
- `422` "Perfil inválido." / "Alunos só podem ter o perfil de usuário comum." / "O perfil de técnico é só para técnicos administrativos."
- `403` "Você não pode mudar o seu próprio perfil. Peça a outro gestor."
- `404` "Usuário não encontrado."

#### `DELETE /usuarios/:id` — *extra* · Gestor

Exclui só contas **sem histórico**, isto é, sem reservas, decisões ou chamados ligados a elas.

**200** `{ "ok": true }`

**Erros:** `403` própria conta · `404` · `409` "Esta pessoa tem reservas ou registros no sistema e não pode ser excluída..."

---

### 4.4 Recursos (`/recursos`)

#### `GET /recursos` · Logado

**Query (opcionais):** `busca` (nome, patrimônio ou local), `categoria`, `status`, `incluirInativos=true` (só gestor).

**200** Lista de Recursos em ordem de nome ("Sala 2" vem antes de "Sala 10"). Inativos não aparecem, a não ser
para o gestor com `incluirInativos`.

#### `GET /recursos/disponibilidade` · Logado

**Query:** `data=2026-11-24&inicio=09:00&fim=10:00`

**200** Para cada recurso não inativo: livre no horário? Se não, a partir de quando fica livre.
```json
{
  "1": { "livre": false, "proximoLivre": "10:00" },
  "3": { "livre": true,  "proximoLivre": null }
}
```
**Erros:** `422` "Informe a data e o horário."

#### `GET /recursos/:id` · Logado
**200** Recurso. **Erros:** `404` (inclusive recurso inativo para quem não é gestor).

#### `GET /recursos/:id/ocupacao` · Logado

**Query:** `de=2026-11-23&ate=2026-11-28` (`ate` é opcional; sem ele, vale só o dia `de`).

**200** Reservas ativas e pendentes do recurso no período:
```json
[
  { "id": 1, "data": "2026-11-24", "inicio": "08:00", "fim": "10:00", "minha": false, "pendente": false, "solicitante": "Maria Souza" }
]
```
`solicitante` (nome) só aparece para a equipe. **Erros:** `404` · `422` "Data inválida."

#### `POST /recursos` · Gestor

**Corpo**
```json
{
  "nome": "Sala 205",
  "categoria": "sala",
  "patrimonio": "a-205",
  "local": "Bloco A · 2º andar",
  "capacidade": 35,
  "descricao": "Sala de aula com projetor fixo.",
  "status": "disponivel"
}
```
**201** Recurso criado (patrimônio salvo como `A-205`).

**Erros**
- `422` com `campo` e a lista `erros` de todos os campos com problema:
  ```json
  { "mensagem": "Informe a capacidade da sala (1 a 500 pessoas).", "campo": "capacidade",
    "erros": { "capacidade": "Informe a capacidade da sala (1 a 500 pessoas)." } }
  ```
- `409` campo `patrimonio`: "Já existe um recurso com este patrimônio/identificação."

#### `PUT /recursos/:id` · Gestor

**Corpo:** igual ao `POST`. **200** Recurso + `"canceladas": 0`. Se o status mudar para `inativo`, as reservas
futuras são canceladas e `canceladas` diz quantas.

**Erros:** `404` · `422` · `409`.

#### `PATCH /recursos/:id/status` · Gestor

**Corpo** `{ "status": "inativo" }` · **200** Recurso + `canceladas` · **Erros:** `404` · `422` "Status inválido."

#### `GET /recursos/:id/resumo` · Gestor
**200** `{ "total": 4, "futuras": 2 }` (usado para avisar antes de inativar/excluir). **Erros:** `404`.

#### `DELETE /recursos/:id` · Gestor

**200** `{ "ok": true }`

**Erros:** `404` · `409` "Este recurso tem reservas registradas e não pode ser excluído. Inative-o para manter o histórico."
(o mesmo vale para recurso com chamados de manutenção).

---

### 4.5 Reservas (`/reservas`)

#### `POST /reservas` · Logado (menos técnico)

**Corpo**
```json
{ "recursoId": "1", "data": "2026-11-24", "inicio": "08:00", "fim": "10:00", "finalidade": "Estudo em grupo" }
```
**201** Reserva. Usuário comum → `status: "pendente"` (aguarda o gestor). Gestor → `status: "ativa"` (já aprovada).

**Erros**
- `403` "Técnicos não fazem reservas. Se precisar de uma sala ou equipamento, peça ao gestor."
- `422` campo `recurso`: "Escolha um recurso válido." (não existe ou está inativo)
- `409` campo `recurso`: "Sala 104 está em manutenção e não pode ser reservado agora."
- `422` campo `data`: data no passado, mais de 60 dias à frente, domingo ou data inválida.
- `422` campo `inicio`/`fim`: fora de 07:00–22:00, fora do passo de 30 min, fim antes do início, duração fora de 30 min–4 h, horário que já passou.
- `422` campo `finalidade`: 5 a 200 caracteres, sem `<` e `>`.
- `409` campo `horario` — **bloqueio de conflito**:
  ```json
  {
    "mensagem": "Esse horário já está reservado: Sala 103 tem uma solicitação aguardando aprovação em 24/11/2026, das 08:00 às 10:00.",
    "campo": "horario",
    "conflito": { "inicio": "08:00", "fim": "10:00" }
  }
  ```

#### `GET /reservas/minhas` · Logado

**Query (opcionais):**
- `tipo=ativas` (pendente, confirmada, andamento) ou `tipo=historico` (concluída, cancelada, recusada, expirada; da mais nova para a mais antiga);
- `situacao`, `categoria`, `de`, `ate`.

**200** Lista de Reservas do usuário logado.

#### `GET /reservas/avisos` · Logado
**200** Reservas do usuário aprovadas/recusadas que ele ainda não viu (`avisoPendente: true`), da decisão mais recente para a mais antiga.

#### `POST /reservas/avisos/vistos` · Logado
**Corpo** `{ "ids": [1, 4] }` · **200** `{ "ok": true }`

#### `GET /reservas` · Gestor

**Query (opcionais):**
- `busca` (código, recurso ou solicitante), `data`, `categoria`, `de`, `ate`;
- `situacao`: `ativas` · `aprovadas` · `pendente` · `confirmada` · `andamento` · `concluida` · `cancelada` · `recusada` · `expirada` · `todas`;
- `ordem=solicitacao` (por data do pedido; o padrão é data e horário da reserva).

**200** Lista de Reservas.

#### `GET /reservas/:id` · Logado (dono ou gestor)
**200** Reserva. **Erros:** `404` (também quando a reserva é de outra pessoa).

#### `PATCH /reservas/:id/cancelar` · Logado (dono ou gestor)

**200** Reserva com `status: "cancelada"` e `canceladoPor` = `usuario` ou `gestor`.

**Erros:** `404` · `403` "Você só pode cancelar as suas reservas." · `409` "Esta reserva já foi cancelada." /
"Esta solicitação foi recusada e não precisa ser cancelada." / "Não é possível cancelar uma reserva que já começou ou terminou."

#### `PATCH /reservas/:id/aprovar` · Gestor

**200** Reserva com `status: "ativa"` e `avisoPendente: true` (o usuário vê o aviso no Início).

**Erros:** `404` · `409` "Esta solicitação já foi analisada." / "O horário desta solicitação já passou. Ela não pode mais ser aprovada."

#### `PATCH /reservas/:id/recusar` · Gestor

**Corpo** `{ "motivo": "Sala reservada para evento." }` (5 a 200 caracteres)

**200** Reserva com `status: "recusada"` e `motivoRecusa`. O horário volta a ficar livre.

**Erros:** `422` campo `motivo` · `404` · `409` (como no aprovar).

#### `PATCH /reservas/:id/retirada` · Equipe

Registra a entrega da chave/equipamento. Liberada a partir de 1 hora antes do início.

**Corpo** `{ "obs": "Chave entregue" }` (opcional, até 200 caracteres)

**200** Reserva da agenda (`etapa: "em_uso"`, `retiradaPorNome`, `obsEntrega: "Retirada: Chave entregue"`).

**Erros:** `404` · `409` "Só é possível entregar reservas aprovadas." / "A retirada desta reserva já foi registrada." /
"A entrega fica liberada a partir das 07:00 (1 hora antes do início)." / "O horário desta reserva já terminou." · `422` campo `obs`.

#### `PATCH /reservas/:id/devolucao` · Equipe

**Corpo**
```json
{ "estado": "defeito", "defeito": "Dois computadores não ligam mais.", "prioridade": "alta", "obs": "Avisado ao professor" }
```
`estado`: `ok` ou `defeito`. Com `defeito`, a API abre um chamado de manutenção **na mesma transação**
(`origem: "devolucao"`) e o recurso passa para `manutencao`.

**200**
```json
{ "reserva": { "...": "Reserva da agenda, etapa devolvido" }, "chamado": { "...": "Chamado criado, ou null" } }
```

**Erros:** `404` · `409` "Registre a retirada antes da devolução." / "A devolução desta reserva já foi registrada." ·
`422` campo `estado` / `obs` / `defeito` (10 a 300 caracteres) / `prioridade`.

---

### 4.6 Atendimento (`/atendimento`) · Equipe

#### `GET /atendimento/agenda`

**Query:** `data=2026-11-23`

**200**
```json
{
  "data": "2026-11-23",
  "itens": [ { "...": "Reservas aprovadas do dia, com etapa" } ],
  "atrasadosOutrosDias": [ { "...": "Retiradas de outros dias ainda não devolvidas" } ]
}
```
**Erros:** `422` "Data inválida."

#### `GET /atendimento/estatisticas`

**200** `{ "reservasHoje": 5, "paraEntregar": 3, "emUso": 1, "atrasados": 0, "chamadosAbertos": 2 }`

---

### 4.7 Chamados de manutenção (`/chamados`) · Equipe

#### `GET /chamados`

**Query (opcionais):** `status` (`aberto`, `andamento`, `concluido` ou `abertos` = não concluídos), `prioridade`,
`busca` (código, descrição, recurso ou patrimônio).

**200** Lista de Chamados: por prioridade (alta → baixa) e, empatados, do mais antigo; com `status=concluido`, do concluído mais recente.

#### `GET /chamados/:id` — *extra*
**200** Chamado. **Erros:** `404`.

#### `POST /chamados`

**Corpo**
```json
{ "recursoId": "3", "descricao": "Imagem do projetor muito fraca.", "prioridade": "media", "bloquear": true }
```
`bloquear` (padrão `true`): o recurso disponível passa para `manutencao` até o conserto. `origem` e `reservaId` não são
aceitos do cliente (o chamado aberto pela tela é sempre `manual`).

**201** Chamado. **Erros:** `422` campos `recurso` / `descricao` (10 a 300 caracteres) / `prioridade`.

#### `PATCH /chamados/:id/iniciar`
**200** Chamado com `status: "andamento"`. **Erros:** `404` · `409` "Este chamado já está em atendimento ou concluído."

#### `PATCH /chamados/:id/concluir`

**Corpo** `{ "solucao": "Lâmpada trocada e projetor testado.", "liberar": true }`

**200** Chamado + `liberado` (o recurso voltou a `disponivel`) + `outrosAbertos` (há outro chamado aberto no mesmo recurso; nesse caso ele não é liberado).

**Erros:** `404` · `409` "Este chamado já foi concluído." · `422` campo `solucao` (5 a 300 caracteres).

---

### 4.8 Painel do gestor

#### `GET /gestor/estatisticas` · Gestor

**200**
```json
{
  "reservasHoje": 4,
  "emAndamento": 1,
  "recursosAtivos": 3,
  "salasAtivas": 2,
  "equipamentosAtivos": 1,
  "emManutencao": 1,
  "inativos": 0,
  "solicitacoesAcesso": 1,
  "chamadosAbertos": 2,
  "pendentes": 3
}
```

---

## 5. Regras de negócio garantidas pela API

| Regra | Onde é garantida |
|---|---|
| Só e-mails `@ufam.edu.br`; e-mail e matrícula únicos | `validacoes.js` + `UNIQUE`/`CHECK` no banco |
| Senha com 8+ caracteres, maiúscula e número, guardada com **bcrypt** | `authService` |
| Bloqueio de 5 minutos após 5 logins errados | `authService` + tabela `tentativas` |
| Link de nova senha de uso único, válido por 30 min, só o hash no banco | `authService` + tabela `tokens` (`CHECK` de validade) |
| Link enviado por e-mail (SMTP) só para o e-mail institucional cadastrado, no máximo um e-mail por minuto para a mesma conta | `authService` + `emailService` (Nodemailer) |
| Perfis: discente é sempre comum; técnico só para técnico administrativo; ninguém muda o próprio perfil | `usuariosService` + `CHECK` no banco |
| Reservas: 07:00–22:00, segunda a sábado, passo de 30 min, 30 min a 4 h, até 60 dias à frente, nada no passado | `validacoes.js` + `CHECK` no banco |
| **Sem conflito de horário** no mesmo recurso (pendentes também seguram o horário) | consulta na transação com `SELECT ... FOR UPDATE` + `EXCLUDE USING gist` (`reservas_sem_conflito`) no banco |
| Pedido de usuário comum aguarda aprovação; recusa exige motivo | `reservasService` |
| Cancelar só antes do início (dono ou gestor) | `reservasService` |
| Recurso em manutenção ou inativo não aceita reserva; inativar cancela as reservas futuras | `recursosService` / `reservasService` |
| Excluir recurso/conta só sem histórico | services + `FOREIGN KEY ... ON DELETE RESTRICT` |
| Entrega liberada 1 h antes; devolução com defeito abre chamado e bloqueia o recurso | `atendimentoService` + `chamadosService` (uma transação) |
| Textos livres sem `<` e `>` | `validacoes.js` + `CHECK` no banco |

Operações com mais de uma escrita (ex.: devolução + chamado + recurso em manutenção) rodam numa **transação**:
ou tudo é gravado, ou nada.

---

## 6. Testando a API

**Testes automáticos** (16 cenários com todas as rotas, num schema temporário que é apagado no final):

```bash
cd backend
npm test
```

**Na mão, com curl** (servidor rodando com `npm start`):

```bash
# login
curl -X POST http://localhost:3000/api/auth/login \
     -H "Content-Type: application/json" \
     -d '{"email":"maria.souza@ufam.edu.br","senha":"Senha123"}'

# listar recursos (troque TOKEN pelo token recebido)
curl http://localhost:3000/api/recursos -H "Authorization: Bearer TOKEN"

# criar reserva
curl -X POST http://localhost:3000/api/reservas \
     -H "Authorization: Bearer TOKEN" -H "Content-Type: application/json" \
     -d '{"recursoId":"1","data":"2026-11-24","inicio":"08:00","fim":"10:00","finalidade":"Estudo em grupo"}'
```
