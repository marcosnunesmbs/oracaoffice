# Tasks

## 1. Geometria pura (Node)

- [x] 1.1 Criar em `src/life.ts` a função `stepPerson(nav, from, delta)`, que faz o passo com colisão: tenta o passo inteiro, depois só o eixo X e depois só o Z, e divide passos maiores que 0,1 m. Verificar em `tests/life.test.ts` três casos: o usuário não atravessa uma mesa nem uma divisória de pod, desliza ao longo de uma parede num movimento diagonal e não sai de `world.bounds`.
- [x] 1.2 Criar em `src/life.ts` a função `vantage(nav, target, prefer, ring)`, que escolhe o ponto de chegada:
  - anel de 16 direções começando por `prefer`;
  - anéis de 1,0, 1,8 e 2,4 m como reserva;
  - por último, o ponto livre mais próximo com linha de visão.

  Verificar em `tests/life.test.ts`, num mundo de 9 projetos, que o ponto devolvido é livre e tem `nav.clear` até o alvo em três situações: um agente à mesa, um agente num lugar de ilha e um alvo encostado em obstáculos.
- [x] 1.3 Criar em `src/motion.ts` a função pura `gaze(body, eye)`, que devolve o `yaw` e o `pitch` relativos ao corpo. A cabeça leva até ±70° de `yaw` e ±25° de `pitch`, o excedente vai para o tronco até ±30°, e a função devolve `null` acima de ~4 m ou fora de ±100° da frente. Verificar com testes os limites, o caso de o usuário estar atrás e a distância máxima.

## 2. Câmera em primeira pessoa

- [x] 2.1 Adicionar ao `drive` o modo da vista (`orbit`/`person`), com persistência em `localStorage`, e a pose em primeira pessoa na chave `orca-office:person` (`x`, `z`, `yaw`, `pitch`). No `Camera`, desligar o `OrbitControls` em primeira pessoa e posicionar o olho a 1,6 m a partir da pose. Ao sair, restaurar `camera2`. Verificar manualmente com `npm run dev` que entrar e sair volta ao mesmo enquadramento de órbita e que recarregar mantém o modo e a pose.
- [x] 2.2 Implementar o olhar por arrasto no canvas (`pointerdown`/`move`/`up`), com `pitch` limitado entre −60° e +35°, e fazer os `onClick` da cena ignorarem eventos com `e.delta` acima de ~4 px. Verificar manualmente que um arrasto iniciado sobre um personagem não o seleciona e que um clique simples seleciona, nos dois modos.
- [x] 2.3 Ligar os eixos de `drive` ao `stepPerson` (~2,2 m/s, com `turn` girando o `yaw`), ignorar o eixo `zoom` e salvar a pose ao soltar. Verificar manualmente que W/A/S/D, as setas, Q/E e Shift+←/→ andam e viram, que o usuário não atravessa mesas e que as teclas não agem com o foco no painel ou na busca.
- [x] 2.4 Implementar o teletransporte ao mudar a seleção e com `Home` (`drive.reframe`):
  - **agente:** posição viva em `where`, ou a mesa como reserva, passada ao `vantage`, com o olhar na altura do rosto (sentado ou de pé);
  - **sala:** diante de `room.front`, olhando para dentro;
  - **ilha:** no `approach` mais próximo da faixa central;
  - **nada selecionado ao entrar:** numa ponta da faixa central;
  - escurecimento CSS de ~300 ms no stage;
  - sem acompanhar o agente depois.

  Verificar manualmente os quatro alvos e a seleção pelo diretório e pelos contadores.

## 3. Agente que olha o usuário

- [x] 3.1 Adicionar a `animate` o alvo opcional `look`, que substitui `headX`/`headY` e soma ao `spineY` sem alterar o resto da pose. No `Avatar`, calcular `look` com `gaze` só quando o modo é primeira pessoa, o personagem é a seleção e o olho está no alcance. Verificar em `npm run dev`, com `tests/pose.html` e no escritório, que o agente selecionado vira o rosto enquanto digita, sentado no sofá e de pé com a xícara, e volta ao olhar normal quando o usuário se afasta, fica atrás, desmarca ou sai do modo. Verificar também que nenhum outro agente reage.

## 4. Interface e documentação

- [x] 4.1 Adicionar à barra de ferramentas o botão "primeira pessoa" / "vista aérea", com `aria-pressed`, e ocultar os botões de zoom do `NavPad` em primeira pessoa. Verificar que o botão continua visível e funcional em tela cheia e que entrar ou sair do modo não fecha a tela cheia nem a estação aberta.
- [x] 4.2 Atualizar o `CLAUDE.md`: na seção do cliente, o modo primeira pessoa (`drive` com o modo, a chave `orca-office:person`, o `stepPerson`, o `vantage` e o `gaze`, e o arrasto sem captura do ponteiro). Verificar que os nomes citados existem no código.
- [x] 4.3 Estender o `tests/browser.mjs`:
  - entrar em primeira pessoa e confirmar que a câmera fica a ~1,6 m;
  - selecionar um agente pelo diretório e confirmar que a câmera fica a ~1,4 m da posição dele, olhando para ele, com a estação aberta;
  - segurar W em direção a uma mesa e confirmar que a câmera não entra no retângulo do obstáculo;
  - sair e confirmar que a câmera de órbita volta à pose anterior.

  Verificar que `node tests/browser.mjs` passa.

## 5. Integração

- [x] 5.1 Rodar `npm run build`, `npm test` e `node tests/browser.mjs` e confirmar que todos passam.
- [ ] 5.2 Com o Orca real e `npm run dev`, percorrer o escritório em primeira pessoa até agentes trabalhando, em ilhas e conversando na faixa central. Confirmar que é possível enviar uma mensagem pela estação sem sair do modo e que a vista em órbita segue funcionando como antes.

## Workflow follow-up

- Revisar e então arquivar a change, sincronizando os deltas de `office-navigation` e `office-life` nas specs principais.
