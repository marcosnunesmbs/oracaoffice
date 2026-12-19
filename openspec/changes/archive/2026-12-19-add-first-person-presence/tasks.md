# Tasks

## 1. Só dentro do escritório

- [x] 1.1 Em `src/scene.tsx`, fazer `personNav` usar sempre `life.nav`, tirar `streetFloor` do olho e o toggle `outside-office`, e trazer para dentro, junto à porta, uma pose salva com `z < z0`. Verificar em `tests/browser.mjs` que, com a cidade ligada, andar contra a porta para na parede.
- [x] 1.2 Atualizar CLAUDE.md (trecho da cidade e da primeira pessoa) e README: não se sai mais pela porta. Ajustar o `## Purpose` e o `## Scope` de `openspec/specs/city-surroundings/spec.md` para não falar mais em sair pela porta. Verificar com `openspec validate --specs --strict`.

## 2. Corpo do usuário e desvio dos agentes (puro, em `src/life.ts`)

- [x] 2.1 Estender `stepPerson(nav, from, delta, bodies, radius)` para recusar sub-passos que entrem em outro corpo, mantendo o deslizamento. Verificar com testes em `tests/life.test.ts`: para diante de um agente e desliza de lado.
- [x] 2.2 Adicionar ao A* um bloqueio temporário (`routeTo(..., { around, radius })`) sem reconstruir o grid, e uma função pura `giveWay(from, path, me)` que decide entre seguir, replanejar ou esperar, com histerese. Verificar com testes: contorna o usuário no corredor, espera quando ele bloqueia a única passagem e quando está sobre o destino.
- [x] 2.3 Adicionar a `Life` os métodos `claim(spotId, USER)`, `release(USER)` e `isFree(spotId)`, com o usuário fora dos agentes. Verificar com testes que um sofá reservado pelo usuário não é escolhido para repouso nem para atividade, e volta a ser escolhido depois do `release`.

## 3. Corpo na cena

- [x] 3.1 Publicar `me.at` (posição do corpo) na `Camera` a cada frame em primeira pessoa e mantê-lo na órbita. Ligar `stepPerson` às posições de `where`. Verificar em `tests/browser.mjs` (com `window.officeCamera`) que andar contra um agente para a cerca de 0,7 m dele.
- [x] 3.2 No `Avatar`, aplicar `giveWay` antes de cada passo (replanejar ou esperar). Verificar no navegador, e com um teste no `browser.mjs` se viável, que um agente a caminho de uma ilha contorna o usuário parado na faixa.
- [x] 3.3 Criar `SelfBody` com `buildSelf(avatar)` de `add-avatar-builder`: posição em `me.at`, pose em pé ou sentado, invisível em primeira pessoa, nascendo na ponta da faixa quando não há pose salva. Verificar em `tests/browser.mjs` que, ao voltar para a órbita, existe um personagem do usuário na posição da última pose.

## 4. Sentar

- [x] 4.1 Montar, só em primeira pessoa, um alvo invisível por spot `sit`/`low` das ilhas, com `onClick` sujeito a alcance (2,5 m) e a `life.isFree`. Ao sentar: `claim`, olho a 1,15 m ou 0,85 m, `yaw` virado para `face` e preso a ±100°, e `pose.seat` salvo. Verificar em `tests/browser.mjs` que clicar num sofá livre baixa o olho e grava `seat`.
- [x] 4.2 Implementar o levantar (movimento, botões, F, teletransporte por seleção), voltando ao `approach`, e a restauração do assento no reload (ocupado → de pé ao lado). Verificar em `tests/browser.mjs`: levantar com W e recarregar sentado.
- [x] 4.3 Registrar a tecla F em `useDriveKeys`, com as regras de foco atuais. Verificar que F não age com o foco no campo de mensagem.

## 5. Mira

- [x] 5.1 Trocar os eventos da `<Canvas>` por um `compute` que usa o centro (NDC 0,0) quando `document.pointerLockElement` é o canvas, extraindo a escolha de coordenadas para uma função pura testável. Verificar com um teste unitário da função e com a órbita sem regressão em `tests/browser.mjs`.
- [x] 5.2 Implementar a captura no clique (o primeiro clique não seleciona), o olhar por `movementX/Y`, o `tapped()` baseado no giro do olhar e a liberação no Tab, ao selecionar um agente e ao sair da primeira pessoa. Verificar manualmente no Edge (o pointer lock pode não estar disponível no headless) e registrar o resultado na PR ou no commit.
- [x] 5.3 Adicionar o store `aim` (raycast do centro sobre os alvos registrados), o ponto central e a etiqueta (nome do agente, da tela ou da sala, ou "Sentar"), e a dica "Esc solta o mouse". Usar só variáveis do tema no `style.css`. Verificar manualmente no Edge que a etiqueta acompanha a mira.
- [ ] 5.4 Fazer o Esc em dois tempos: conferir que, com o mouse capturado, o primeiro Esc só solta (a `Station` continua aberta) e o segundo fecha. Verificar manualmente no Edge.
- [x] 5.5 Incluir as chaves novas (`aim.sit`, `aim.releaseHint`, dicas de F/Tab) em `src/i18n/pt-BR.ts` e `src/i18n/en.ts`. Verificar com `npm test` (`tests/i18n.test.ts`).
- [x] 5.6 Documentar a mira, o F, o Tab e o sentar no CLAUDE.md (`drive.ts`, `scene.tsx`, `life.ts`) e nos controles do README. Verificar que as teclas descritas batem com `useDriveKeys`.

## 6. Integração

- [ ] 6.1 Rodar `npx tsc --noEmit`, `npm test`, `npm run build`, `openspec validate add-first-person-presence --strict` e `node tests/browser.mjs` contra o servidor dev, e confirmar que todos passam. No Edge real, com o mouse capturado, percorrer: sentar num pufe, ver um agente desviar, abrir a conversa com a mira e digitar.

## Workflow follow-up

- Implementar depois de `add-avatar-builder`, que fornece `buildSelf` e `useAvatar`.
- Arquivar a change depois da revisão.
