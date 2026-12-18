# Proposal

## Why

Hoje o escritório só é visto de cima, por uma câmera em órbita. Isso serve para ter uma visão geral, mas não dá a sensação de estar entre os agentes nem de ir até um deles para conversar. Um modo em primeira pessoa coloca o usuário dentro do escritório, na altura dos personagens, sem perder nada do que já funciona para trabalhar com eles: o painel da estação, o HUD, os contadores e o diretório lateral.

## What Changes

- Novo botão "primeira pessoa" na barra de ferramentas do cenário, que coloca o usuário dentro do escritório com o olho a cerca de 1,6 m do chão. O mesmo botão volta à vista em órbita, no enquadramento que havia antes.
- O usuário olha em volta arrastando o mouse, ou o dedo em telas de toque. O ponteiro não fica capturado, então clicar num personagem, na mesa ou no terminal seleciona como hoje, e o painel, o HUD e o diretório continuam utilizáveis.
- O usuário anda pelo escritório:
  - teclado: W/S e ↑/↓ para frente e para trás, A/D e ←/→ para os lados, Q/E e Shift+←/→ para virar;
  - botões na tela: os mesmos movimentos, sem zoom;
  - não atravessa mesas, divisórias, móveis das ilhas nem as paredes externas.
- Selecionar um agente, por clique, contador ou diretório, teletransporta o usuário com um escurecimento breve. Ele aparece a cerca de 1,4 m da posição atual do agente, de frente para ele, num ponto livre e com visão desimpedida. Selecionar uma sala leva à entrada do pod olhando para dentro, e uma ilha leva à borda dela. A câmera não segue o agente quando ele se afasta.
- Enquanto selecionado e com o usuário por perto, o agente vira a cabeça para olhar o usuário.
- A posição e a direção do olhar em primeira pessoa são mantidas ao recarregar, assim como o modo ativo.
- Fora do escopo:
  - corpo visível do usuário;
  - agentes que desviam do usuário ou reagem a quem passa (o usuário não ocupa lugar no `Life`);
  - captura do ponteiro;
  - caminhar automaticamente até o agente;
  - sentar ou interagir com objetos.

## Capabilities

### New Capabilities

_Nenhuma._ O modo em primeira pessoa é outra forma de percorrer o escritório e chegar a uma sala ou agente, que é exatamente o propósito de `office-navigation`.

### Modified Capabilities

- `office-navigation`:
  - Novos requisitos para o modo em primeira pessoa: entrar e sair, olhar arrastando, andar com colisão, teletransporte ao selecionar e persistência.
  - Os requisitos de enquadramento automático, acompanhamento do agente e controle manual da câmera passam a valer explicitamente para a vista em órbita.
- `office-life`: novo requisito para o agente selecionado olhar para o usuário quando ele está perto, em primeira pessoa.

## Impact

- `src/scene.tsx`:
  - O `Camera` ganha o modo primeira pessoa: olho a 1,6 m, arrastar para olhar, deslocamento com colisão e teletransporte com escurecimento.
  - O `OrbitControls` é desativado nesse modo.
  - O `Avatar` recebe o ponto para onde o agente selecionado deve olhar.
- `src/drive.ts`: o eixo de zoom fica sem efeito em primeira pessoa, e o modo ativo é compartilhado entre a interface e a câmera.
- `src/life.ts`:
  - Uma consulta pura para achar um ponto livre, com linha de visão, em volta de uma posição.
  - O `Nav.free` e o `Nav.clear` já existentes são reutilizados para a colisão.
- `src/motion.ts`: a cabeça e o tronco do agente selecionado são orientados para o usuário, sem trocar a atividade em curso.
- `src/main.tsx`: botão de alternância na barra de ferramentas e `NavPad` sem os botões de zoom em primeira pessoa.
- `localStorage`: nova chave para a posição e o olhar em primeira pessoa. A chave `camera2` continua guardando o enquadramento da órbita.
- Testes:
  - `tests/life.test.ts`: o ponto de chegada do teletransporte é livre e tem visão do agente.
  - `tests/browser.mjs`: entrar e sair do modo, andar sem atravessar mesas, selecionar e aparecer diante do agente, painel utilizável.
- Sem mudanças no servidor nem na API.
