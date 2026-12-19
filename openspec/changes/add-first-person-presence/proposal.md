# Proposal

## Why

Em primeira pessoa, o usuário hoje é só uma câmera:
- atravessa os agentes, e os agentes atravessam ele;
- não consegue se sentar nos sofás, cadeiras e pufes das ilhas que os agentes usam;
- olha em volta arrastando o mouse, o que é desconfortável para andar e mirar ao mesmo tempo.

Com o personagem montável de `add-avatar-builder`, o usuário pode passar a ocupar espaço no escritório como os agentes.

## What Changes

- **Mira em primeira pessoa (desktop).**
  - **Captura:** um clique no cenário captura o mouse. O mouse passa a girar o olhar, como num jogo em primeira pessoa, e um ponto no centro da tela marca a mira. O clique que captura não seleciona nada.
  - **Clique:** age sobre o que está sob a mira: agente, mesa, tela, sala ou assento.
  - **Etiqueta:** sob a mira aparece o nome do que será acionado ("Sentar" num assento livre).
  - **Soltar o mouse:** Esc ou Tab soltam o mouse para usar topo, barra lateral e painéis. Abrir a conversa de um agente também solta, para poder digitar. Com o mouse solto, o Esc volta a fazer o que fazia (fechar a conversa, sair do foco).
  - **Celular e telas de toque:** continuam com o arrastar e o toque atuais.
- **Sentar nas áreas comuns.**
  - **Como:** com a mira (ou um toque) num assento livre das ilhas (sofá, cadeira do café, pufe), a até cerca de 2,5 m, o usuário se senta. O olhar desce à altura de quem está sentado, vira para a frente do assento e gira só dentro de um arco.
  - **Levantar:** andar, ou acionar de novo, faz o usuário se levantar.
  - **Exclusividade:** o assento passa a ser dele, e nenhum agente o escolhe enquanto ele estiver sentado.
- **Corpo do usuário.** O usuário passa a ocupar espaço:
  - não atravessa agentes;
  - os agentes que caminham contornam ele ou esperam ele sair do caminho;
  - o personagem dele (montado em `add-avatar-builder`) aparece na vista em órbita, de pé ou sentado, no último lugar onde esteve em primeira pessoa;
  - em primeira pessoa, o próprio corpo não aparece para a câmera.
- **Só dentro do escritório. BREAKING:** com a cidade ligada, a primeira pessoa não sai mais pela porta até a calçada. Andar fica restrito ao piso do escritório, e a porta e as janelas continuam como cenário.
- **Posição por aparelho.** Posição, olhar e assento continuam guardados em cada navegador, como hoje. A aparência vem do servidor.

## Capabilities

### New Capabilities
<!-- Nenhuma: tudo cabe nas capacidades de navegação, vida do escritório e cidade. -->

### Modified Capabilities
- `office-navigation`:
  - nova mira com o ponteiro capturado, substituindo o "sem capturar o ponteiro" do arrastar;
  - sentar;
  - corpo do usuário visível na vista em órbita;
  - andar sem atravessar agentes;
  - restauração do assento ao recarregar.
- `office-life`: lugares de lazer exclusivos também em relação ao usuário, e agentes que dão passagem ao usuário.
- `city-surroundings`: a saída pela porta até a calçada deixa de existir; andar fica dentro do escritório mesmo com a cidade ligada.

## Impact

- **Depende de `add-avatar-builder`:** aparência do usuário, `buildSelf` e `useAvatar`.
- **`src/scene.tsx`:**
  - `Camera`: pointer lock, mira, assento e altura sentada;
  - componente novo do corpo do usuário;
  - eventos do R3F com o raio saindo do centro da tela enquanto o mouse está capturado;
  - o `Avatar` dos agentes passa a desviar do usuário;
  - a navegação em primeira pessoa deixa de usar a área da calçada.
- **`src/life.ts`:**
  - `Life` reserva o assento do usuário;
  - funções puras para o desvio (bloqueio temporário em volta do usuário na rota) e para achar o assento sob a mira;
  - `stepPerson` passa a considerar corpos.
- **`src/drive.ts`:** ação de sentar/levantar (F; E já gira o olhar) e Tab para soltar o mouse.
- **`src/main.tsx`:**
  - ponto da mira e etiqueta;
  - dica "Esc solta o mouse";
  - Esc em dois tempos;
  - soltar o mouse ao abrir a `Station`.
- **`src/style.css` e i18n:** estilos e textos da mira, da dica e da etiqueta "Sentar".
- **Testes:**
  - `tests/life.test.ts`: reserva do assento e desvio;
  - `tests/browser.mjs`: sentar, mira (o pointer lock pode não estar disponível no headless, então o roteiro usa o modo de toque/clique) e o corpo na vista em órbita.
- **Documentação:**
  - CLAUDE.md: `drive.ts`, `life.ts`, `scene.tsx` e o trecho sobre a cidade e a calçada;
  - README: controles de primeira pessoa.
