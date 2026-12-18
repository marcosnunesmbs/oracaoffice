# Proposal

## Why

Para acionar uma skill de um agente pelo escritório hoje, o usuário precisa saber o nome exato e digitá-lo no campo de mensagem da estação. O Orca já lista as skills instaladas por provedor. Um teste real com uma sessão de chat Claude confirmou que uma mensagem enviada pelo canal do escritório começando com `/nome-da-skill` carrega a skill de verdade, e que um nome inexistente é ignorado. Também foi informado como verificado para o Antigravity. Os dois testes bastam para validar o mecanismo; a lista deve valer para todos os provedores de agente que o usuário tiver.

## What Changes

- No campo de mensagem da estação, digitar `/` no início abre uma lista das skills disponíveis para o provedor daquele agente, com nome e descrição curta. Vale para qualquer provedor de chat (Claude, Codex, Antigravity, Copilot e outros que o Orca listar).
- A lista é filtrada conforme o texto após `/`. Ela pode ser navegada pelo teclado (setas, Enter ou Tab para escolher, Esc para fechar) e pelo mouse.
- Escolher uma skill substitui o início do campo pela forma de invocação do provedor (`/nome `, ou `$nome ` no Codex) e mantém o foco para o usuário completar a mensagem. O envio continua pelo fluxo atual, com rascunho, idempotência e recusa com inventário desatualizado.
- Agentes de terminal ficam de fora: suas mensagens chegam embrulhadas como orquestração, então o comando não seria executado. Um provedor sem skills listadas mostra a lista vazia.
- Um novo endpoint local expõe as skills instaladas. Ele traz apenas nome, descrição e provedores, com cache curto, e lê o Orca só quando um painel pede.
- Fora de escopo: abrir skills direto pelo avatar, comandos embutidos dos agentes (`/compact`, `/model`…) e skills que ficam dentro de cada projeto, que o Orca não lista.

## Capabilities

### New Capabilities

_Nenhuma._

### Modified Capabilities

- `workstation-access`: adiciona um requisito de sugestão de skills no campo de mensagem da estação, para sessões de chat de qualquer provedor.

## Impact

- `server/orca.ts` ou um novo `server/skills.ts`: leitura de `orca skills installed --json`, normalizada campo a campo (nome, descrição, provedores) e com cache de cerca de 60 s.
- `server/index.ts`: rota `GET /api/skills`, sob a mesma verificação de origem local.
- `src/main.tsx` (`Station`): lista de sugestões acoplada ao `textarea#message`.
- `src/style.css`: estilo da lista, com as variáveis do tema.
- Testes: unitário da normalização e do filtro por provedor, e passo no `tests/browser.mjs` com `/api/skills` simulado.
