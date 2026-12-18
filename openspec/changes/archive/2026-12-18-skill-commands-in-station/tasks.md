# Tasks

## 1. Leitura das skills no servidor

- [x] 1.1 Criar `server/skills.ts` com `normalizeSkills()`, que guarda só nome válido de comando, descrição de até cerca de 200 caracteres e provedores, e remove repetições por nome + provedor. Criar também `SkillReader`, com leitura única em andamento, cache de cerca de 60 s e última lista boa ou vazia com `error` em caso de falha. Verificar com testes em `tests/office.test.ts` (ou `tests/skills.test.ts`): campos extras (`id`, `sourceLabel`, caminhos) não aparecem, nomes inválidos são descartados, repetições somem, duas leituras em menos de 60 s chamam o Orca uma vez e uma falha devolve a última lista. Rodar `npm test`.
- [x] 1.2 Adicionar `GET /api/skills` em `server/index.ts`, usando `SkillReader` com `call(['skills', 'installed'])` e mantendo a checagem de origem local. Verificar com `npm run dev` que a rota devolve só `{ skills: [{ name, description, providers }], error }` e que uma requisição com `Origin` externo é recusada.

## 2. Sugestões no campo de mensagem

- [x] 2.1 Na `Station` (`src/main.tsx`), buscar `/api/skills` na primeira "/" digitada (com cache no módulo) e filtrar pelo provedor com `skillsFor(provider)` (próprio id, com alias `antigravity → agent-skills`), para todo `kind === 'chat'`, e definir o prefixo de invocação com `INVOKE` (`codex → $`, padrão `/`). Extrair filtro, ordenação e prefixo para funções puras testáveis, e verificar em teste unitário: correspondência por "contém" sem diferenciar maiúsculas, quem começa pelo texto vem primeiro, limite de itens, skills de Claude/Codex/Antigravity separadas por provedor, provedor desconhecido usando o próprio id, prefixo `$` só no Codex e nenhuma lista para terminal. Rodar `npm test`.
- [x] 2.2 Renderizar a lista (`role="listbox"`) acima do `textarea#message`, abrindo com `^/([^\s]*)$` (e também com `$` no início em sessões Codex). Navegar com ↑/↓, escolher com Enter/Tab ou clique (rascunho vira `<prefixo><nome> `, atualiza `drafts`, mantém foco) e fechar com Esc. Os atalhos só são capturados com a lista aberta. Estilizar em `src/style.css` só com variáveis do tema. Verificar com `npm run build` e manualmente no `npm run dev` que Enter com a lista fechada continua quebrando a linha.

## 3. Verificação integrada e documentação

- [x] 3.1 Estender `tests/browser.mjs` com `/api/skills` simulado via `page.route`. Checar que, num chat Claude, digitar "/op" mostra só as skills Claude que contêm "op", que ↓ + Enter insere `/<nome> ` sem enviar nada (`sends` inalterado) e que Esc fecha. Checar também que num chat Codex a escolha insere `$<nome> ` e que num agente de terminal "/" não abre a lista. Rodar `node tests/browser.mjs` com o servidor em execução.
- [x] 3.2 Atualizar `CLAUDE.md` (lista de endpoints e parágrafo do Client) com `/api/skills`, `SkillReader` e as sugestões na `Station`, citando o alias do Antigravity e o prefixo `$` do Codex. Verificar a leitura do trecho.

## Workflow follow-up

- Quando houver limite de uso no Codex, enviar `$nome` (e, para comparação, `/nome`) numa sessão de chat Codex de teste e ajustar `INVOKE` se necessário.
