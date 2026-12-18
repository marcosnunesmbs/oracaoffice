# Tasks

## 1. Leitura dos limites no servidor

- [x] 1.1 Permitir em `server/orca.ts:call()` omitir `--environment local` (mantendo `--json`, timeout e erros em pt-BR) e verificar com `npm test` que as chamadas existentes não mudam e que `account list` retorna `rateLimits` numa execução manual.
- [x] 1.2 Criar `server/usage.ts` com a normalização por lista branca (`session`→5h, `weekly`→semana, `monthly`/buckets mensais→mês, provedores sem janelas omitidos) e verificar com `tests/usage.test.ts` usando um exemplo anonimizado do formato atual (Claude, Codex, Antigravity, Copilot, provedores `unavailable` e flags não-provedor).
- [x] 1.3 Garantir no mesmo teste que a saída serializada não contém `@`, ids de conta, `usageMetadata`, `credentialSource` nem `authProvenance`, mesmo quando a entrada traz esses campos.
- [x] 1.4 Implementar o último valor bom por provedor (`stale: true` com `updatedAt` original em erro do provedor ou falha da consulta; ausência para quem nunca teve dados) e verificar com testes de falha e recuperação em `tests/usage.test.ts`.
- [x] 1.5 Implementar o cache com leitura única em andamento (refresca só se a última leitura tem mais de ~55 s) e verificar com teste que duas requisições simultâneas disparam uma única chamada à CLI.

## 2. Endpoint

- [x] 2.1 Adicionar `GET /api/usage` em `server/index.ts` sob a verificação de Host/Origin e verificar com `curl` local que responde JSON e que uma requisição com `Origin` estranho recebe 403.
- [x] 2.2 Documentar no `CLAUDE.md` a rota, a origem (`orca account list` sem `--environment`) e a regra de lista branca, e verificar que a seção de arquitetura cita `/api/usage`.

## 3. Chips de uso no HUD

- [x] 3.1 Criar o hook do cliente que consulta `/api/usage` a cada 60 s e ao focar a janela, e verificar no navegador que os chips atualizam sem recarregar.
- [x] 3.2 Criar `UsageChip` no HUD (após contadores e "aguardando"), reaproveitando `.chip`/`.chip-menu` e o estado `menu` com id `usage:<provedor>`, com os rótulos "claude 20% · 51%", "copilot mês N%" e "esgotado · volta HH:MM", e verificar visualmente em tela normal e em tela cheia.
- [x] 3.3 Aplicar a severidade (`ok` < 70, `warn` 70–89, `crit` ≥ 90, nova cor fixa `--crit`) e o estado esmaecido de `stale` em `src/style.css`, e verificar com dados simulados nas três faixas.
- [x] 3.4 Implementar a lista de detalhes (plano, barra por janela com percentual e reset, reset formatado em pt-BR quando falta `resetDescription`, "atualizado há N min", "desatualizado desde HH:MM") e verificar que fecha com clique fora e Esc e que ↑/↓ não movem a câmera.
- [x] 3.5 Estender `tests/browser.mjs` com `/api/usage` simulado (um provedor normal, um esgotado, um mensal, um desatualizado) e verificar os rótulos, a abertura da lista e a ausência de chip para provedor sem dados; `node tests/browser.mjs` deve passar.

## 4. Verificação integrada

- [x] 4.1 Rodar `npm run build`, `npm test` e `node tests/browser.mjs` e confirmar que tudo passa.
- [x] 4.2 Com a Orca real, abrir o escritório e conferir que os percentuais e horários dos chips batem com `orca account list`, e que nenhuma requisição ao Orca para limites ocorre com o escritório fechado.

## Workflow follow-up

- Sincronizar a spec `usage-limits` e arquivar a change após a revisão.
