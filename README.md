# Hora Certa - Front-end

Sistema web de reserva de salas e equipamentos do ICET/UFAM (projeto ICET-Reserva).
Feito com **HTML5 semântico, CSS3 e JavaScript puro (ES6+)**, sem frameworks, como pede a proposta.

## Como abrir no VS Code

1. Baixe o projeto: `git clone https://github.com/Sabryna009/Hora_Certa_PW.git`
2. Abra a pasta `Hora_Certa_PW` no VS Code (*Arquivo › Abrir pasta*).
3. Instale a extensão **Live Server** (Ritwick Dey).
4. Clique com o botão direito em `index.html` › **Open with Live Server**.

Também funciona abrindo o `index.html` direto no navegador (dois cliques).
As fontes (Chakra Petch e Inter) vêm do Google Fonts. Sem internet, o navegador usa uma fonte do sistema.

## Contas e perfis

Só o **gestor** já vem cadastrado. Usuários comuns e técnicos criam a própria conta em **Criar conta**.

| Perfil | E-mail | Senha |
|---|---|---|
| Gestor | carlos.lima@ufam.edu.br | Gestor123 |

A conta do gestor aparece só na entrada do gestor (`gestor-login.html`), não na tela de login comum.

| Perfil | Como consegue a conta | Entrada | Tela inicial |
|---|---|---|---|
| Usuário comum | Cria em **Criar conta** | `index.html` | `inicio.html` |
| Técnico | Cria a conta como "Técnico administrativo", pede o acesso em **Meu perfil** e um gestor aprova | `index.html` | `tecnico-agenda.html` (Agenda do dia) |
| Gestor | Já vem cadastrado (ou um gestor aprova o pedido de um docente/técnico) | `gestor-login.html` | `gestor-painel.html` |

## Dados de exemplo

No modo demonstração, os dados ficam no `localStorage` do navegador. Cada pessoa tem os seus, no próprio computador.

O sistema já vem com:
- **Bloco A — salas de aula:** 103 a 113, 203 a 213 e 303 a 313 (o primeiro número é o andar). 40 lugares; as salas 111, 112 e 113 de cada andar têm 60. A **Sala 108** está em manutenção.
- **Bloco D — laboratórios:** 107 a 113, 207 a 213 e 307 a 313, cada um com seu tipo (Informática, Física, Química, Eletrônica, Redes ou Biologia).
- **Projetores**, cada um guardado numa sala: Epson 01 (Sala 104 · Bloco A), BenQ 02 (Sala 204 · Bloco A), Epson 03 (Sala 306 · Bloco A), BenQ 04 (Laboratório 208 · Bloco D, em manutenção) e Epson 05 (Laboratório 310 · Bloco D).
- **Notebooks:** Dell 01 e Lenovo 02, na Secretaria acadêmica.
- **Aulas já marcadas pelo gestor** na semana, em cerca de 1 a cada 3 salas, para aparecerem salas livres e ocupadas.
- **Dois chamados de manutenção** abertos (Sala 108 e Projetor BenQ 04).

Na tela de login, o botão **Restaurar dados de demonstração** apaga tudo o que foi criado no navegador e volta para esses dados.
Use-o uma vez depois de atualizar o projeto, para o navegador não ficar com dados de versões antigas.

**Consultar se uma sala está livre:** na tela **Recursos**, escolha a data e o horário e digite na busca o número (`204`), o bloco (`bloco d`) ou o tipo (`química`). Cada cartão mostra se está livre ou ocupado naquele horário e a partir de que horas fica livre.

## Estrutura

```
Hora_Certa_PW/
├── index.html                 Login
├── cadastro.html              Criar conta
├── recuperar-senha.html       Esqueci minha senha
├── redefinir-senha.html       Criar nova senha (link do e-mail)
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
└── js/
    ├── config.js              ← regras ajustáveis (horários, duração, domínio do e-mail…)
    ├── utils.js               Datas, formatação, escape de HTML
    ├── validators.js          Todas as validações
    ├── mock-db.js             API de demonstração (simula o back-end) e dados de exemplo
    ├── auth.js                Sessão, login/logout e proteção de páginas
    ├── api.js                 Chamadas ao servidor (mock ou fetch)
    ├── ui.js                  Logo, menu, modais, avisos, erros de formulário
    └── pages/*.js             Um arquivo por página
```

## Regras implementadas

**Conta e acesso**
- E-mail precisa ser válido e terminar em `@ufam.edu.br`.
- Senha: mínimo de 8 caracteres, com uma letra maiúscula e um número, sem espaços. A lista de requisitos atualiza enquanto a pessoa digita.
- Nome com nome e sobrenome. Matrícula/SIAPE só com números (6 a 12).
- Não aceita e-mail nem matrícula repetidos.
- Depois de 5 senhas erradas, o login fica bloqueado por 5 minutos.
- "Manter conectado": a sessão dura 7 dias; sem marcar, dura 8 horas e some ao fechar o navegador.
- Páginas internas exigem login. Quem não está logado volta para o login e, depois de entrar, retorna à página que tentou abrir.
- Páginas de gestor só abrem para gestores; páginas de atendimento abrem para técnicos e gestores.
- A entrada do gestor (`gestor-login.html`) recusa contas que não sejam de gestor, sem criar sessão.
- Recuperação de senha com link de uso único que vale 30 minutos. A mensagem é a mesma exista ou não a conta, para não revelar quem está cadastrado.
- Foto de perfil: JPG, PNG ou WEBP de até 5 MB. A imagem é recortada em quadrado e reduzida antes de salvar.
- Perfis: **comum**, **técnico** e **gestor**. Toda conta nasce como usuário comum. Técnicos administrativos podem pedir acesso de técnico; docentes e técnicos podem pedir acesso de gestor. Só um gestor aprova (em *Usuários e acessos* ou no painel). Discente é sempre usuário comum.
- O gestor também pode mudar o perfil de qualquer usuário, menos o próprio.

**Reservas**
- **Aprovação do gestor:** toda reserva feita por usuário comum ou técnico nasce como *Aguardando aprovação*. Só o gestor aprova ou recusa (a recusa exige motivo, de 5 a 200 caracteres). Reservas feitas pelo gestor já nascem aprovadas. Para desligar a aprovação, mude `EXIGIR_APROVACAO` para `false` em `js/config.js`.
- O pedido pendente já segura o horário: ninguém consegue reservar por cima enquanto o gestor decide. Se for recusado ou cancelado, o horário fica livre de novo.
- Pedido que não for analisado até o horário de início vira *Não analisada a tempo*.
- O usuário vê um aviso na tela inicial quando o pedido é aprovado ou recusado (com o motivo).
- **Bloqueio de conflito:** não deixa reservar o mesmo recurso em horário que se sobrepõe a outra reserva aprovada ou pendente. A tela avisa na hora e sugere os horários livres do dia, e a API confere de novo ao confirmar. Horários colados são aceitos (08:00–10:00 e 10:00–12:00).
- A mesma pessoa pode reservar recursos diferentes no mesmo horário (por exemplo, uma sala e um projetor).
- O horário de término precisa ser depois do início, com duração de 30 minutos a 4 horas.
- Funcionamento das 07:00 às 22:00, de segunda a sábado, em horários de 30 em 30 minutos.
- Não aceita data passada nem horário que já passou; dá para reservar com até 60 dias de antecedência.
- Finalidade obrigatória (5 a 200 caracteres).
- Recurso em manutenção ou inativo não pode ser reservado.
- Cancelamento só antes do início. O usuário cancela as suas reservas; o gestor cancela qualquer uma.

**Atendimento (técnico)**
- **Agenda do dia:** lista as reservas aprovadas do dia com a etapa de cada uma: agendada, pronta para retirar (a partir de 1 hora antes), em uso, devolução atrasada, devolvida ou não retirada. Mostra também devoluções atrasadas de dias anteriores. Atualiza sozinha a cada minuto.
- **Registrar retirada** e **registrar devolução**, com observação. Na devolução, se o técnico marcar "com defeito", abre um chamado de manutenção na hora e o recurso fica em manutenção.
- **Manutenção:** chamados com prioridade (alta, média, baixa) e situação (aberto, em atendimento, concluído). O técnico inicia o atendimento e conclui informando a solução; ao concluir, pode liberar o recurso para reserva de novo. A tela avisa quando o recurso tem reservas futuras.
- Abrir chamado também pelo detalhe do recurso (link *Abrir chamado*).

**Recursos (gestor)**
- Nome, categoria (sala/equipamento), patrimônio único, local, capacidade (obrigatória para salas), descrição e status (disponível, em manutenção ou inativo).
- Inativar cancela as reservas futuras e mantém o histórico.
- Excluir só é permitido se o recurso nunca teve reservas.

Todos os valores numéricos ficam em `js/config.js`.

## Trabalhando em grupo (Git)

Antes de começar a mexer, baixe o que os outros enviaram:

```bash
git pull
```

Depois de mudar alguma coisa, envie:

```bash
git add .
git commit -m "o que você mudou"
git push
```

## Back-end (Node.js + Express + PostgreSQL)

O back-end fica na pasta [`backend/`](backend/README.md) e usa o banco PostgreSQL do Neon ([`db/schema.sql`](db/schema.sql)).

1. Copie `.env.example` para `.env` (na raiz do repositório) e preencha `DATABASE_URL` e `JWT_SECRET`.
2. Rode:

   ```bash
   cd backend
   npm install
   npm start
   ```
3. Abra **http://localhost:3000**. Aberto por esse endereço, o site usa a API real automaticamente; pelo Live Server, continua no modo demonstração.

- Como funciona por dentro, testes (`npm test`) e variáveis do `.env`: [`backend/README.md`](backend/README.md)
- **Especificação completa das rotas** (métodos, URLs, payloads e respostas): [`backend/API.md`](backend/API.md)

Contrato entre o front e a API:

1. Respostas em JSON. Em caso de erro, o status HTTP certo e o corpo `{ "mensagem": "...", "campo": "email" }`. O `campo` é opcional e faz o erro aparecer embaixo do campo certo.
2. O login devolve `{ token, usuario }`. O front envia `Authorization: Bearer <token>` em todas as chamadas. Uma resposta 401 leva o usuário de volta ao login.
3. Com o back-end, os dados de exemplo deixam de existir. O **primeiro gestor é criado direto no banco de dados**; depois disso, é ele quem aprova os próximos pelo sistema.

Rotas usadas pelo front (todas começam com `/api`):

| Método | Rota | Uso |
|---|---|---|
| POST | /auth/login | `{ email, senha }` → `{ token, usuario }` |
| POST | /auth/cadastro | `{ nome, email, matricula, vinculo, senha }` → `{ token, usuario }` |
| POST | /auth/recuperar-senha | `{ email }` |
| GET | /auth/redefinir-senha/:token | valida o link |
| POST | /auth/redefinir-senha | `{ token, senha }` |
| PUT | /usuarios/me | `{ nome, vinculo }` |
| PUT | /usuarios/me/senha | `{ atual, nova }` |
| PUT | /usuarios/me/foto | `{ foto }` (data URL da imagem) |
| DELETE | /usuarios/me/foto | — |
| POST | /usuarios/me/solicitar-acesso | `{ tipo: 'tecnico'|'gestor' }` |
| DELETE | /usuarios/me/solicitar-acesso | cancela o pedido |
| GET | /usuarios/solicitacoes-acesso | gestor |
| POST | /usuarios/:id/decisao-acesso | `{ aprovar }` (gestor) |
| GET | /usuarios | gestor: `?busca&perfil&vinculo` |
| PATCH | /usuarios/:id/perfil | `{ perfil }` (gestor) |
| GET | /recursos | `?busca&categoria&status&incluirInativos` |
| GET | /recursos/:id | — |
| POST | /recursos | gestor |
| PUT | /recursos/:id | gestor |
| PATCH | /recursos/:id/status | `{ status }` (gestor) |
| GET | /recursos/:id/resumo | `{ total, futuras }` (gestor) |
| DELETE | /recursos/:id | gestor |
| GET | /recursos/:id/ocupacao | `?de&ate` |
| GET | /recursos/disponibilidade | `?data&inicio&fim` → `{ [id]: { livre, proximoLivre } }` |
| POST | /reservas | `{ recursoId, data, inicio, fim, finalidade }` (409 se houver conflito) |
| GET | /reservas/minhas | `?tipo=ativas|historico&categoria&de&ate&situacao` |
| GET | /reservas/:id | — |
| PATCH | /reservas/:id/cancelar | — |
| PATCH | /reservas/:id/aprovar | gestor |
| PATCH | /reservas/:id/recusar | `{ motivo }` (gestor) |
| GET | /reservas/avisos | avisos de aprovação/recusa do usuário |
| POST | /reservas/avisos/vistos | `{ ids }` |
| GET | /reservas | gestor: `?busca&data&categoria&situacao&ordem` |
| GET | /gestor/estatisticas | gestor |
| GET | /atendimento/agenda | técnico/gestor: `?data` |
| PATCH | /reservas/:id/retirada | `{ obs }` (técnico/gestor) |
| PATCH | /reservas/:id/devolucao | `{ estado: 'ok'|'defeito', defeito, prioridade, obs }` |
| GET | /atendimento/estatisticas | técnico/gestor |
| GET | /chamados | `?status&busca&prioridade` |
| POST | /chamados | `{ recursoId, descricao, prioridade }` |
| PATCH | /chamados/:id/iniciar | — |
| PATCH | /chamados/:id/concluir | `{ solucao, liberar }` |

O formato de cada objeto (usuário, recurso, reserva, chamado) segue `js/mock-db.js`, o "contrato" usado pelo front; os detalhes estão em [`backend/API.md`](backend/API.md).

No servidor, todas as validações são repetidas, as senhas são guardadas com **bcrypt** (o "hash" do `mock-db.js` serve só para demonstração) e o conflito de horário é conferido dentro de uma transação e garantido pelo próprio banco (restrição `reservas_sem_conflito`). Como as colunas usam camelCase, os nomes vão entre aspas no SQL:

```sql
SELECT 1 FROM reservas
WHERE "recursoId" = $1 AND status IN ('ativa', 'pendente') AND data = $2
  AND inicio < $4 AND fim > $3;  -- $3 = novo início, $4 = novo fim
```
