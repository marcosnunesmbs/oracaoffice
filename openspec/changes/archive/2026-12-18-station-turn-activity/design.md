# Design

## Context

- `/api/history/:id` chama `agent read` com o limite padrão (20 registros mais novos) e filtra só `kind === 'message'`. Num turno em andamento, o `agent read` devolve mensagens intermediárias, registros `{ kind: 'tool', name, state: 'running' | 'completed' }` e um `state` de topo (`working` quando o turno ainda não terminou). O limite máximo é 100.
- A `Station` relê o histórico a cada 4 s enquanto está aberta. O campo de mensagem hoje só fica desabilitado durante um envio pendente (`busy`). O botão Enviar também fica desabilitado para sessões `unknown`/`sleeping`.
- O estado do inventário (`person.state`: `working`, `attention`, `done`…) é o que move o avatar e chega pelo SSE a cada rodada (cerca de 4–5 s).
- Para chats, o Orca não expõe o conteúdo nem a resposta de pedidos de permissão ou perguntas. `orchestration approve`/`deny` valem só para workers de orquestração, com `--dispatch` e o id da aprovação.
- `agent show <id>` devolve `places[]`, com `worktreeId` e `paneKey` (`<tabId>:<leafId>`; num chat, `tabId` é `structured-agent-session-<id>`). `terminal switch --terminal <handle>` pede a uma janela do Orca para mostrar um terminal, e a ajuda pede que só seja usado quando o usuário pediu. Ainda não foi confirmado que ele aceite a aba de um chat.

## Goals / Non-Goals

**Goals:**
- Mostrar o turno em andamento de forma fiel ao que o Orca registra, sem expor mais do que nome e estado das ferramentas.
- Uma única regra de travamento do campo, baseada no estado que o resto do escritório já usa.

**Non-Goals:**
- Responder pedidos de permissão, perguntas ou seleções pelo escritório.
- "Orientar agora" (`agent send --now`) durante o turno.
- Trocar o polling do histórico por streaming.

## Decisions

1. **Resumo do histórico no servidor.** Uma função pura `historyView(read)` (em `server/history.ts`, testável) gera `{ messages, limited, working, tool }`.
   - `messages`: as mensagens, como hoje.
   - `working`: `read.state === 'working'`.
   - `tool`: o `name` do registro de ferramenta mais recente com `state === 'running'`, só se o turno estiver em andamento e só se o nome for curto e sem espaços (até 40 caracteres de `[\w.:-]`). Caso contrário, vazio.
   - A rota passa a chamar `agent read … --limit 100`.
   - *Alternativa:* devolver todos os registros de ferramenta para o cliente. Foi descartada porque basta o nome da ferramenta em uso, e menos dados saem do servidor.
2. **Travamento pelo estado do inventário.** O campo e o botão Enviar ficam desabilitados quando `person.state === 'working'` (chats e terminais), com o aviso "Aguarde o agente terminar o turno." no lugar do placeholder. O rascunho fica em `drafts`, como hoje.
   - O indicador aparece quando `person.state === 'working'` ou `history.working`. O nome da ferramenta vem do histórico.
   - Enquanto o agente trabalha, o histórico é relido a cada 2 s (4 s nos outros casos), para o indicador acompanhar.
   - *Alternativa:* travar pelo `state` do histórico. Foi descartada porque ele chega por outro polling, e o avatar, a placa e o campo poderiam discordar.
3. **Aviso de atenção.** Com `person.state === 'attention'`, o formulário mostra um bloco `role="status"` no lugar do campo: "Este agente aguarda uma confirmação, permissão ou escolha. Responda no Orca."
   - O botão "Abrir no Orca" chama `POST /api/reveal/:id`.
     - Agente de terminal com tela viva: `terminal switch --terminal <handle da tela>`, devolvendo `{ shown: true }`.
     - Chat: `agent show`, pega o primeiro `place` com `worktreeId` e chama `worktree activate --worktree id:<worktreeId>`, devolvendo `{ shown: false, opened: true, where }`. A estação diz que o projeto foi aberto e qual aba procurar.
     - Qualquer falha devolve `{ shown: false, where: { project, title } }`.
   - A rota aceita só ids presentes no inventário, com o mesmo `Origin` exigido nos POSTs.
   - **Resultado do teste manual (2026-12-18):** a primeira versão chamava `terminal switch --terminal <tabId do chat>` e caía no retorno com projeto e título. O `terminal switch` só aceita handles de terminal (`term_…`), e a CLI do Orca 1.4.312 não tem comando para focar uma aba de chat (`chat` só tem `rename`). Por isso a estratégia passou a ser a descrita acima. No reteste, com um chat real em "Aguardando você", o Orca foi para o projeto e a estação mostrou "Projeto … aberto no Orca. Procure a aba …".
4. **Indicador visual.** Três pontos com animação CSS (`@keyframes` de opacidade escalonada), em `--muted-foreground`, como última linha da conversa, com o texto da ferramenta ao lado. Sob `prefers-reduced-motion`, os pontos ficam estáticos.

## Risks / Trade-offs

- [`terminal switch` não aceita aba de chat — confirmado] → Para chats, a rota abre o worktree, e o usuário escolhe a aba pelo título. Se uma versão futura do Orca ganhar um comando para focar chats, só a rota muda.
- [O inventário e o histórico divergem por alguns segundos] → O travamento segue só o inventário. O indicador aceita qualquer uma das duas fontes, então no pior caso ele some alguns segundos depois do fim do turno.
- [100 registros por leitura a cada 2 s] → A leitura é local, e o polling só acontece com o painel aberto. Já é o padrão do mirror de terminal, que relê a cada 1,5 s.
- [Mensagem enviada logo antes do turno começar] → Continua coberta pelo cenário "Chat ocupado" (na fila), sem mudança no servidor.

## Migration Plan

Nenhuma. Para reverter, basta voltar a rota de histórico, remover `/api/reveal` e a interface.
