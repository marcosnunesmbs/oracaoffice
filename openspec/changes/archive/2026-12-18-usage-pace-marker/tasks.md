# Tasks

## 1. Cálculo do ritmo (src/usage.ts)

- [x] 1.1 Adicionar `pace(w, now)` que devolve `{ mark, state }`, com `mark` em 0–100 para janelas `5h` (5 h) e `week` (7 d), e `null` para `month`, sem `resetsAt` ou com reset passado. Verificar: testes unitários em `tests/usage.test.ts` cobrindo 4 h restantes em 5 h → 20%, janela mensal → `null`, reset passado → `null`.
- [x] 1.2 Adicionar `windowSeverity(w, now)`: `crit` quando `used >= 90` ou esgotada; `warn` quando `used >= 70` ou `used > mark`; senão `ok`. (Ou seja, o maior entre a regra de ritmo e a de limiares, para que 90% continue crítico mesmo acima do ritmo.) Verificar: testes cobrindo 35% com marcador 20% → `warn`; 15% com marcador 20% → `ok`; 100% → `crit`; 75% sem marcador → `warn`; 95% acima do ritmo → `crit`.
- [x] 1.3 Trocar `severity(p)` para usar o pior `windowSeverity` entre as janelas, com `now` opcional. Verificar: testes existentes de `severity` continuam passando e o novo caso do chip (uma janela acima do ritmo) retorna `warn`.

## 2. Interface (src/main.tsx)

- [x] 2.1 Criar um hook `useNow(30_000)` para o `UsageChip` re-renderizar a cada 30 s sem nova leitura da API. Verificar: com o escritório aberto, o marcador muda de posição entre duas leituras sem nova chamada a `/api/usage` (conferir pela aba Rede do navegador).
- [x] 2.2 Renderizar o marcador de ritmo como traço vertical sobre cada barra de janela `5h` e `week`, sem marcador no mensal. Verificar: inspeção visual no painel do chip de um provedor com janela de 5 h e uma semanal.
- [x] 2.3 Usar `windowSeverity` na cor de cada barra (substituir a comparação inline `w.used >= 90 ? ...`) e na cor do botão do chip. Verificar: a barra acima do ritmo fica laranja abaixo de 70%; a esgotada fica vermelha.
- [x] 2.4 Adicionar `aria-valuetext` ao `role="meter"` com uso e ritmo ideal quando houver marcador. Verificar: atributo presente no DOM para uma janela com marcador.

## 3. Estilo (src/style.css)

- [x] 3.1 Estilizar o traço do marcador (`.usage-panel .bar i.pace`) com cor de texto (`--foreground`, para aparecer sobre a barra laranja) e usar a classe `warn` (já em `var(--ask)`) para a barra acima do ritmo. Verificar: visual no painel e no tema claro e escuro.

## 4. Especificação e verificação

- [x] 4.1 Rodar `npm test` e `npm run build`. Verificar: ambos passam sem erro.
- [x] 4.2 Rodar `openspec validate usage-pace-marker --strict` e `openspec validate --specs --strict`. Verificar: ambos passam.
- [ ] 4.3 Confirmar no navegador com o escritório aberto (sem `tests/browser.mjs` real, que exige sessão). Verificar: screenshot ou descrição do marcador e da cor em pelo menos um chip.

## Workflow follow-up

- Arquivar a change com `openspec archive usage-pace-marker` depois que as tarefas estiverem concluídas e o delta de `usage-limits` sincronizado.
