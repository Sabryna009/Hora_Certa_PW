# Hora Certa — Front-end

Sistema web de reserva de salas e equipamentos do ICET/UFAM (projeto ICET-Reserva).
Feito com **HTML5 semântico, CSS3 e JavaScript puro (ES6+)**, sem frameworks, como pede a proposta.

## Como abrir no VS Code

1. Abra a pasta `hora-certa` no VS Code (*Arquivo › Abrir pasta*).
2. Instale a extensão **Live Server** (Ritwick Dey).
3. Clique com o botão direito em `index.html` › **Open with Live Server**.

Também funciona abrindo o `index.html` direto no navegador (dois cliques).
As fontes (Chakra Petch e Inter) vêm do Google Fonts. Sem internet, o navegador usa uma fonte do sistema.

## Contas de demonstração

| Perfil | E-mail | Senha |
|---|---|---|
| Usuário comum | maria.oliveira@ufam.edu.br | Senha123 |
| Técnico | bruno.santos@ufam.edu.br | Tecnico123 |
| Gestor | carlos.lima@ufam.edu.br | Gestor123 |

Cada perfil cai numa tela inicial diferente depois do login:

| Perfil | Entrada | Tela inicial |
|---|---|---|
| Usuário comum | `index.html` | `inicio.html` |
| Técnico | `index.html` | `tecnico-agenda.html` (Agenda do dia) |
| Gestor | `gestor-login.html` (ou `index.html`) | `gestor-painel.html` |

No modo demonstração, os dados ficam no `localStorage` do navegador.
Na tela de login, o botão **Restaurar dados de demonstração** volta tudo ao início
(use-o uma vez para ver os exemplos novos: pedidos pendentes, chamados, entregas atrasadas).

## Estrutura

```
hora-certa/
├── index.html                 Login
├── cadastro.html              Criar conta
├── recuperar-senha.html       Esqueci minha senha
├── redefinir-senha.html       Criar nova senha (link do e-mail)
├── inicio.html                Início do usuário
├── recursos.html              Busca de salas/equipamentos com filtros
├── recurso.html               Detalhe do recurso + agenda da semana
├── nova-reserva.html          Nova reserva (com bloqueio de conflito)
├── reserva-confirmada.html    Confirmação
├── minhas-reservas.html       Reservas ativas + cancelamento
├── historico.html             Histórico (concluídas e canceladas)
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
    ├── mock-db.js             API de demonstração (simula o back-end)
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
- Perfis: **comum**, **técnico** e **gestor**. Servidores com vínculo técnico podem pedir acesso de técnico; docentes e técnicos podem pedir acesso de gestor. Só um gestor aprova (em *Usuários e acessos* ou no painel). Discente é sempre usuário comum.
- O gestor também pode mudar o perfil de qualquer usuário, menos o próprio.

**Reservas**
- **Aprovação do gestor:** toda reserva feita por usuário comum ou técnico nasce como *Aguardando aprovação*. Só o gestor aprova ou recusa (a recusa exige motivo, de 5 a 200 caracteres). Reservas feitas pelo gestor já nascem aprovadas. Para desligar a aprovação, mude `EXIGIR_APROVACAO` para `false` em `js/config.js`.
- O pedido pendente já segura o horário: ninguém consegue reservar por cima enquanto o gestor decide. Se for recusado, o horário fica livre de novo.
- Pedido que não for analisado até o horário de início vira *Não analisada a tempo*.
- O usuário vê um aviso na tela inicial quando o pedido é aprovado ou recusado (com o motivo).
- **Bloqueio de conflito:** não deixa reservar o mesmo recurso em horário que se sobrepõe a outra reserva aprovada ou pendente. A tela avisa na hora e sugere os horários livres do dia, e a API confere de novo ao confirmar.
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

## Ligando no back-end Node.js/Express

1. Em `js/config.js`, troque `USAR_MOCK: true` por `false` e ajuste `API_URL`.
2. A API deve responder em JSON. Em caso de erro, use o status HTTP certo e o corpo `{ "mensagem": "...", "campo": "email" }`. O `campo` é opcional e faz o erro aparecer embaixo do campo certo.
3. O login devolve `{ token, usuario }`. O front envia `Authorization: Bearer <token>` em todas as chamadas. Uma resposta 401 leva o usuário de volta ao login.
4. Habilite CORS no Express se o front rodar em outra porta.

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

O formato exato de cada objeto (usuário, recurso, reserva) está em `js/mock-db.js`, que serve de "contrato" para o back-end.

**Importante para o servidor:** repita todas as validações no back-end. A checagem de conflito precisa ser feita no banco, dentro de uma transação, por exemplo:

```sql
SELECT 1 FROM reservas
WHERE recurso_id = $1 AND status IN ('ativa', 'pendente') AND data = $2
  AND inicio < $4 AND fim > $3;  -- $3 = novo início, $4 = novo fim
```

Guarde as senhas com **bcrypt**. O "hash" do `mock-db.js` serve só para demonstração.
