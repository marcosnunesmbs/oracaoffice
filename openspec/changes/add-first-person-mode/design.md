# Design

## Context

A câmera de hoje fica toda em `Camera` (`src/scene.tsx`). Ela combina três peças:
- `OrbitControls` (drei), para arrastar e girar com o mouse;
- os eixos de `drive` (`src/drive.ts`), lidos a cada quadro, que o teclado e o `NavPad` só pressionam e soltam;
- a lógica de enquadrar e acompanhar a seleção (`frame()`, `wanted`, `follow`), cuja posição livre é salva em `camera2`.

A posição viva de cada personagem fica no mapa `where`, preenchido pelo `Avatar`.

O mundo já tem tudo de que a colisão precisa. O `Nav` (`src/life.ts`) monta uma grade de 0,2 m sobre `world.bounds` e `world.obstacles`, com raio de 0,22 m, e oferece:
- `free(x, z)`, que diz se um ponto está livre;
- `clear(a, b)`, que diz se o segmento entre dois pontos tem linha de visão.

As salas têm `x`, `z`, `dir` e `front`, e as ilhas têm `spots` com `approach`. A cabeça dos personagens é orientada em `src/motion.ts` pelos alvos `headX`/`headY`, aplicados com `turn(b.Head, …)`, e o tronco por `spineY`.

Os requisitos estão em `specs/office-navigation/spec.md` e `specs/office-life/spec.md`.

## Goals / Non-Goals

**Goals:**
- O modo primeira pessoa reaproveita `drive`, `Nav`, `where`, a seleção e o painel, sem duplicar a lógica de entrada nem a do mundo.
- As peças que dá para testar sem navegador (ponto de chegada, passo com colisão, ângulo do olhar) ficam em funções puras, testáveis no Node como o resto de `life.ts`.
- A vista em órbita não muda de comportamento, e voltar a ela restaura exatamente o enquadramento anterior.

**Non-Goals:**
- Física, gravidade, pulo, degraus ou balanço da cabeça ao andar.
- Fazer o usuário ocupar lugar no `Life`. O `Nav` dos agentes não sabe que o usuário existe, então os agentes podem atravessá-lo.
- Suporte a gamepad e captura do ponteiro.

## Decisions

### 1. Um único `Camera` com dois modos, não um segundo componente de câmera

O modo vem de uma flag (`view: 'orbit' | 'person'`) guardada no `drive`, para a interface e a cena enxergarem o mesmo valor, e persistida em `localStorage`.

Em primeira pessoa, o `Camera` faz quatro coisas:
- desliga o `OrbitControls` (`enabled={false}`);
- passa a controlar diretamente `camera.position` (olho) e um par `yaw`/`pitch`;
- grava a pose na chave `orca-office:person` (`{ x, z, yaw, pitch }`), sem tocar em `camera2`;
- ao sair, aplica `camera2` com o mesmo caminho usado ao recarregar, então a órbita volta igual.

*Alternativa considerada:* o `PointerLockControls` ou o `FirstPersonControls` do drei/three. Foi descartada porque os dois capturam ou dominam o ponteiro e brigam com o clique nos personagens e com o painel, justamente o que o modo precisa preservar.

### 2. Olhar por arrasto com limiar de clique

O arrasto é tratado com `pointerdown`/`pointermove`/`pointerup` no canvas:
- o `yaw` acompanha o deslocamento horizontal e o `pitch` o vertical;
- o `pitch` fica entre −60° e +35°, para não olhar para o teto nem para os pés.

O clique nos personagens continua sendo o `onClick` do R3F. Para que um arrasto que começa sobre um personagem não o selecione, os `onClick` da cena passam a ignorar eventos com `e.delta` acima de ~4 px. Isso já vale hoje, implicitamente, para a órbita, e agora fica explícito nos dois modos.

### 3. Andar com colisão: deslizar por eixo usando `Nav.free`

A cada quadro, os eixos `z` (frente) e `x` (lado) viram um deslocamento relativo ao `yaw`, a cerca de 2,2 m/s, e o `turn` gira o `yaw`. O passo usa uma função pura `stepPerson(nav, from, delta)`:
1. tenta o passo inteiro;
2. se bater, tenta só o componente X e depois só o Z, o que faz o usuário deslizar ao longo da parede;
3. se tudo bater, fica parado.

O raio do `Nav` (0,22 m) é o raio do usuário. Quadros longos são divididos em passos de no máximo 0,1 m, para não atravessar quinas finas, como as divisórias de 0,12 m. O eixo `zoom` é ignorado.

*Alternativa considerada:* uma biblioteca de física, como o Rapier, para a colisão. Seria uma dependência pesada para algo que a grade já resolve.

### 4. Ponto de chegada do teletransporte: anel em volta do alvo

Uma função pura em `life.ts`, `vantage(nav, target, prefer, ring = 1.4)`, procura um ponto de chegada:
1. amostra 16 direções num anel em volta de `target`, começando pela direção `prefer`. Para agentes, `prefer` aponta para a faixa central. Para quem está à mesa, aponta para a frente da mesa;
2. aceita o primeiro ponto com `nav.free` e `nav.clear(ponto, target)`;
3. se nenhum servir, repete com anéis de 1,0 m, 1,8 m e 2,4 m;
4. por fim, procura na grade o ponto livre mais próximo que tenha linha de visão.

O alvo de agente é a posição viva em `where`, que cai para a mesa (`seatPos`) se o agente ainda não tiver sido renderizado.

Os outros alvos são fixos:
- **sala:** um ponto na faixa central diante de `room.front`, olhando para dentro (`dir`);
- **ilha:** o `approach` mais próximo da faixa, olhando para o centro da ilha.

O olhar de chegada aponta para a altura do rosto do agente: ~1,1 m se ele estiver sentado e ~1,6 m se estiver de pé.

O escurecimento é um overlay CSS sobre o stage: opacidade 0 → 1 em ~120 ms, o movimento acontece no meio, e 1 → 0 em ~180 ms. Isso evita mexer na cena para o efeito.

O teletransporte reage à mudança de `selection`, no mesmo efeito que hoje chama `frame()`. Também reage ao `Home`, pelo `drive.reframe`. Não existe `follow` nesse modo.

### 5. O agente selecionado olha o usuário: alvo opcional em `animate`

`animate` (`src/motion.ts`) ganha um parâmetro opcional `look?: { yaw: number; pitch: number }`, com ângulos relativos ao corpo do personagem e já limitados. O `Avatar` calcula esse alvo só quando três condições valem ao mesmo tempo:
- o modo é primeira pessoa;
- o personagem é a seleção;
- o olho do usuário está a menos de ~4 m e dentro de ±100° da frente do corpo.

A divisão entre cabeça e tronco fica assim:
- a cabeça leva até ±70° de `yaw` e ±25° de `pitch`;
- o que passar de 70° vai para o `spineY`, até ±30°;
- o resto da pose (braços, pernas, atividade) não muda;
- sem `look`, valem os `headX`/`headY` habituais.

O amortecimento existente do `turn` deixa a virada e o retorno suaves. A geometria do ângulo é uma função pura (`gaze(body, eye)`), testada no Node.

*Alternativa considerada:* fazer o personagem inteiro girar para o usuário. Foi descartada porque quebraria a postura de quem está digitando à mesa ou sentado no sofá.

### 6. Interface

- Na barra de ferramentas (`.tools`), um botão alterna "primeira pessoa" e "vista aérea".
- O `NavPad` oculta os botões de zoom em primeira pessoa e mantém os de mover e virar.
- O `Home` reenquadra, ou seja, teletransporta de novo até a seleção.
- O `Esc` mantém os papéis atuais: fecha listas e sai da tela cheia. Ele não sai da primeira pessoa, para não conflitar com a tela cheia.
- Os atalhos ignorados ao digitar seguem a mesma função `typing()`.

## Risks / Trade-offs

- **[Os modelos ficam muito perto e o plano de corte próximo (`near: 0.1`) recorta objetos]** → O olho fica pelo menos a 0,22 m de qualquer obstáculo, pelo raio do `Nav`, então 0,1 m basta. Se aparecer recorte nas paredes baixas, reduzir para 0,05 só no modo primeira pessoa.
- **[Os agentes atravessam o usuário]** → Isso foi aceito na v1 enxuta e está documentado como fora do escopo. O teletransporte prefere pontos fora das rotas mais usadas, na frente da mesa, então é raro.
- **[A grade de 0,2 m deixa a colisão "em degraus" perto de quinas]** → O deslizamento por eixo e os passos curtos suavizam isso. Ajustar o passo máximo se for perceptível.
- **[Enjoo de movimento]** → Não há aceleração brusca, nem balanço de câmera, nem campo de visão estreito. A velocidade é de caminhada, ~2,2 m/s, e o giro do teclado usa a mesma velocidade angular da órbita.
- **[Desempenho com sombras vistas de perto]** → Nenhuma mudança de iluminação está prevista. Se o custo de quadro subir no modo, reduzir a resolução do mapa de sombras só nele.
- **[Arrasto em toque conflita com rolagem da página]** → O stage já ocupa a área toda e não rola. Usar `touch-action: none` no canvas, que o `OrbitControls` já exige hoje.

## Migration Plan

Não há migração. A chave nova é `orca-office:person`, e a `camera2` fica intacta. Sem a chave nova, o modo começa em órbita, como hoje. Para desfazer, basta remover o botão: os dados salvos ficam inertes.
