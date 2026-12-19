# Design

## Context

- **O usuário em primeira pessoa (`Camera`, em `src/scene.tsx`)**
  - Hoje é só um `pose = {x, z, yaw, pitch}`, guardado no `localStorage` (`person`), com o olho a 1,6 m.
  - O olhar segue o arrasto, e o ponteiro nunca é capturado.
  - `stepPerson(nav, from, delta)` só colide com o grid estático do `Nav`.
  - Com a cidade ligada, `personNav` usa `cityWalkingArea(world)`, que inclui a rampa até a calçada.
- **Os agentes (`Avatar`)**
  - Seguem `routeTo(life.nav, from, goal)`, A* sobre o mesmo grid estático, e andam em linha reta entre os waypoints a 1,25 m/s.
  - Não desviam de ninguém.
  - As posições vivas estão no mapa `where` (id → `Group`).
- **Os lugares das ilhas (`Life`)**
  - São `Spot`s com `pose` (`sit`/`low`/`stand`), `face` e `approach`.
  - `Life.taken` (spot → id) garante a exclusividade entre agentes.
- **Eventos do R3F:** usam a posição do ponteiro no canvas. `tapped(e)` distingue clique de arrasto pela distância percorrida desde o `pointerdown`.
- **O Esc já tem dono:**
  - fecha a `Station`, a lista aberta e o modo foco (`main.tsx`);
  - com pointer lock ativo, o navegador consome o Esc para soltar o ponteiro e não entrega o `keydown` à página.
- **O personagem do usuário:** vem de `add-avatar-builder` (`buildSelf(avatar)`, `useAvatar()`).

## Goals / Non-Goals

**Goals:**
- Mira com pointer lock no desktop, sem quebrar os `onClick` existentes.
- Sentar nos assentos `sit`/`low` das ilhas, com reserva em `Life`.
- Corpo do usuário como obstáculo dinâmico para ele mesmo e para os agentes.
- Personagem do usuário visível na órbita.

**Non-Goals:**
- Sentar nas mesas dos agentes, nas cadeiras de sala ou em lugares `stand` (mesa alta, pingue-pongue).
- Presença compartilhada: outros aparelhos não veem onde o usuário está, porque a posição é por navegador.
- Animação do próprio corpo em primeira pessoa (mãos ou pernas à vista).
- Rua e calçada (ver o delta de `city-surroundings`).

## Decisions

### 1. Pointer lock com o raio saindo do centro
- **Captura:** num `pointerdown` em primeira pessoa, num dispositivo `pointerType === 'mouse'` e sem lock, chamar `canvas.requestPointerLock()` e marcar `swallowNextClick`.
  - O clique que captura não chega aos `onClick`: um handler de captura no canvas engole o `click` seguinte.
  - Ao travar, o `mousemove` usa `movementX/Y` para `yaw`/`pitch`, com sensibilidade menor que a do arrasto (0,0018 contra 0,0045 rad/px): o mouse capturado anda bem mais por gesto e girava rápido demais.
- **Raio do centro:** a `<Canvas>` recebe `events={(store) => ({ ...createPointerEvents(store), compute })}`. O `compute` usa `(0, 0)` em NDC quando `document.pointerLockElement === canvas`, e as coordenadas do ponteiro no resto do tempo.
  - Assim, todos os `onClick` e `onPointerOver` atuais funcionam com a mira sem mudança.
  - **Alternativa descartada:** um raycast manual com despacho próprio, que duplicaria a lógica de seleção.
- **`tapped(e)` com o mouse travado:** o critério passa a ser quanto o olhar girou entre `pointerdown` e `click` (menos que cerca de 2°). Não dá para usar a distância do ponteiro, que não muda.
- **O que está na mira:** a cada frame com o mouse travado, um raycast leve a partir do centro, sobre um conjunto registrado de alvos (agentes, telas, salas, assentos), publica `aim = { kind, label } | null` num store simples, no estilo do `drive`. Um elemento HTML acima do canvas mostra o ponto e a etiqueta.
- **Soltar o mouse:**
  - Esc é tratado pelo próprio navegador.
  - Tab tem um `keydown` que chama `document.exitPointerLock()` e `preventDefault`.
  - Selecionar um agente e sair da primeira pessoa também chamam `exitPointerLock()`.
  - O Esc da página só age quando não havia lock, o que já acontece porque o navegador consome o Esc que solta o lock.
- **Dica:** "Esc solta o mouse" aparece por alguns segundos depois de cada captura.
- **Toque:** sem lock e sem ponto; o arrasto atual continua (requisito "Look around by dragging" modificado).

### 2. Assentos alcançáveis
- **Quais lugares:** os `Spot`s das ilhas com `pose` `sit` ou `low`. `stand` fica de fora.
- **Alvo de clique:** cada spot sentável ganha uma caixa invisível (cerca de 0,6 × 0,9 × 0,6 m) com `onClick` e `userData.seat = spot.id`. Ela só é montada em primeira pessoa.
- **Quando é possível sentar:** distância até o olho de 2,5 m ou menos e `life.isFree(spot)`.
- **Ao sentar:**
  - `life.claim(spot.id, 'me')` (`USER = '\u0000me'`, um id que nunca colide com um `orcaSessionId`);
  - `pose = { x, z do spot, yaw: face, pitch: 0, seat: spot.id }`;
  - olho a 1,15 m (`sit`) ou 0,85 m (`low`);
  - transição suave de cerca de 0,3 s;
  - `yaw` preso a ±100° de `face`.
- **Ao levantar** (movimento, botões de andar, F, ou seleção que teletransporta):
  - `life.release('me')`;
  - o usuário volta ao `approach` do spot, de frente para `face`.
- **No reload:** se `pose.seat` ainda existe e está livre, o usuário continua sentado; senão, fica de pé no `approach`.
- **Prioridade:** `Life.pick()` já filtra `taken`, então a reserva do usuário entra de graça.
  - Um agente que já ia para aquele spot quando o usuário se sentou: não acontece, porque o spot reservado por um agente que está a caminho já aparece em `taken` e não pode ser escolhido pelo usuário.

### 3. O corpo do usuário como obstáculo
- **Representação:** um disco de raio `BODY = 0.35` m em `me.at = [x, z]`, publicado pela `Camera` a cada frame (`me` já é o objeto compartilhado com `eye` e `target`).
  - Na órbita, ele fica onde a primeira pessoa parou.
- **O usuário contra os agentes:** `stepPerson(nav, from, delta, bodies)` recebe as posições dos agentes. Um sub-passo que entraria a menos de `2·BODY` de um corpo é recusado, e o deslizamento atual vale também aqui.
- **Os agentes contra o usuário:** no `Avatar`, antes de andar para o próximo waypoint:
  1. **Segmento bloqueado:** se o segmento até o próximo waypoint passa a menos de 0,6 m de `me.at`, recalcular a rota com `routeTo(nav, from, goal, { around: me.at, radius: 0.6 })`. O A* trata essas células como bloqueadas só nessa busca, num overlay temporário sobre o grid, sem reconstruir o `Nav`.
  2. **Sem rota alternativa ou usuário em cima do destino** (assento da mesa, por exemplo): o agente para a cerca de 1 m e espera. A cada 0,5 s ele verifica se `me.at` saiu da faixa e retoma a rota original.
  3. **Usuário mais perto que 0,5 m de um agente parado:** o agente fica onde está. Empurrar não é necessário, porque o usuário já não consegue entrar no corpo dele.
- **Custo:** o replanejamento só ocorre quando o bloqueio muda, e há poucas dezenas de agentes; o A* atual leva menos de 1 ms por busca.
- **Alternativas descartadas:**
  - Steering local (forças de repulsão): faz os agentes atravessarem divisórias.
  - Reconstruir o grid inteiro a cada movimento do usuário.

### 4. O personagem do usuário na cena
- **Componente `SelfBody`:**
  - monta `buildSelf(avatar)`;
  - posiciona em `me.at`, com a rotação do `yaw`;
  - usa o mesmo `animate()` de `src/motion.ts`, com `Act` `idle`/`relax` e `sit`/`low` conforme o assento.
- **Invisível na primeira pessoa:** `visible = !person`. Com isso a sombra também some na primeira pessoa (aceitável).
- **Sem `Tag`** com nome: é você.
- **Primeiro uso:** sem `pose` salva, o personagem nasce no mesmo ponto onde a primeira pessoa começaria sem seleção (ponta da faixa central).

### 5. Só dentro do escritório
- `personNav` passa a ser sempre `life.nav`.
- **Código da calçada que deixa de ser usado no andar:** `cityWalkingArea`, `streetFloor` no olho e a classe `outside-office`. Sai do caminho de primeira pessoa; a parte visual (porta e janelas, em `cityEntrance`) fica.
- **Pose antiga na calçada:** o `stepPerson`/`nav.snap` já leva uma pose em célula bloqueada para a célula livre mais próxima. A pose `z < z0` é corrigida explicitamente para `[entrance.x, z0 + 0.6]`, como o código atual já faz quando a cidade é desligada.

### 6. Teclas
- **F:** sentar ou levantar com a mira num assento, ou levantar quando já sentado. Registrada em `useDriveKeys` com as mesmas regras de foco (ignorada em inputs, na `Station` e na barra lateral).
- **Q/E:** continuam girando o olhar.
- **Tab:** solta o mouse (só enquanto ele está capturado; fora isso, o Tab do navegador age normalmente).

## Risks / Trade-offs

- [O headless do Playwright pode negar o pointer lock] → `tests/browser.mjs` testa o assento pelo clique sem lock (mesmo caminho do toque) e testa o `compute` do centro chamando a função pura que escolhe NDC. A mira completa é verificada manualmente no Edge.
- [Mudar o `events` do Canvas afeta toda a cena] → o `compute` só difere com o lock ativo, e a órbita nunca ativa o lock.
- [Um agente esperando o usuário sair da cadeira dele fica parado indefinidamente] → é o comportamento pedido; o usuário vê o agente esperando ao lado. Selecionar o agente teletransporta o usuário para o `vantage`, o que libera a cadeira.
- [Remover a saída pela calçada é BREAKING] → a mudança está declarada na proposta e no delta de `city-surroundings`. O código visual da porta fica, para uma volta futura com corpo e colisão na rua.
- [O replanejamento pode gerar rotas que oscilam se o usuário fica andando ao lado de um agente] → histerese: uma nova rota só é calculada se o bloqueio persiste por 0,3 s ou se `me.at` andou mais de 0,4 m desde o último replanejamento.

## Migration Plan

- **`person` no `localStorage`:** ganha o campo opcional `seat`. Uma pose antiga sem `seat` continua válida, e uma pose na calçada é trazida para dentro (decisão 5).
- **Rollback:** reverter o código. A pose com `seat` é lida pela versão anterior, que ignora o campo.
