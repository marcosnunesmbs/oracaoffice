# office-navigation Specification

## Purpose

Permitir que o usuário percorra o escritório e chegue rapidamente a qualquer sala, agente ou terminal — pela câmera, pelo teclado, pelos contadores do topo ou pelo diretório lateral — com a maior área possível dedicada ao cenário.

## Scope

Incluído:
- Enquadramento automático, persistência e acompanhamento de agentes pela câmera
- Controle manual da câmera (mouse, botões na tela e teclado)
- Tela cheia do cenário
- Contadores do topo com listas de seleção
- Diretório lateral expansível e busca
- Ocultar projetos do cenário
- Primeira pessoa (andar, olhar, teletransporte até a seleção)
- Paredes que ficam translúcidas quando tapam a vista

Fora do escopo:
- Conteúdo do painel da estação — ver `workstation-access`
- Nomes e retratos — ver `agent-identity`
- Cidade em volta do escritório e saída pela porta — ver `city-surroundings`

## Requirements

### Requirement: Automatic framing

In the orbit view, the office SHALL frame the whole floor in the overview and SHALL move the camera to the selected room, leisure island or agent, restoring the last free camera position on reload when nothing is selected.

#### Scenario: Selecionar uma sala

- **WHEN** o usuário seleciona um projeto na vista em órbita
- **THEN** a câmera se desloca suavemente até a sala desse projeto.

#### Scenario: Recarregar sem seleção

- **GIVEN** o usuário posicionou a câmera manualmente na vista em órbita
- **WHEN** recarrega a página sem nada selecionado
- **THEN** o escritório reabre com a mesma posição de câmera.

### Requirement: Follow the selected agent

In the orbit view, the camera SHALL keep the selected agent in view while it walks, until the user moves the camera sideways or forward; turning and zooming MUST NOT stop the follow.

#### Scenario: Agente caminhando

- **GIVEN** um agente disponível foi selecionado na vista em órbita
- **WHEN** ele caminha do café até outra ilha
- **THEN** a câmera o acompanha e ele permanece enquadrado.

#### Scenario: Usuário desloca a câmera

- **WHEN** o usuário move a câmera pelas setas ou pelos botões de deslocamento
- **THEN** o acompanhamento é interrompido
- **AND** o botão de centralizar ou a tecla Home voltam a enquadrar e acompanhar o agente.

### Requirement: Manual camera control

In the orbit view, the office SHALL let the user orbit and zoom with the mouse, and SHALL provide on-screen buttons and keyboard shortcuts to move, turn, zoom and re-center the camera, keeping it within the office bounds.

#### Scenario: Botões na tela

- **WHEN** o usuário clica em um botão de aproximar, afastar, girar ou mover
- **THEN** a câmera dá um passo visível naquela direção
- **AND** mantendo o botão pressionado, o movimento continua até soltá-lo.

#### Scenario: Teclado

- **WHEN** o usuário pressiona as setas ou W/A/S/D, Shift+setas ou Q/E, +/−, PageUp/PageDown ou Home
- **THEN** a câmera se move, gira, aproxima ou afasta, ou volta a enquadrar a seleção, respectivamente.

#### Scenario: Digitando uma mensagem

- **WHEN** o foco está em um campo de texto, na estação, no diretório ou em uma lista aberta
- **THEN** as teclas não movem a câmera.

#### Scenario: Limite do escritório

- **WHEN** o usuário continua movendo a câmera em direção à borda
- **THEN** o ponto de foco para pouco além das paredes externas.

### Requirement: Fullscreen office

The office SHALL offer a fullscreen mode that shows only the 3D office while keeping the counters, station panel, alerts and camera controls visible inside it.

#### Scenario: Entrar e sair

- **WHEN** o usuário aciona a tela cheia e depois pressiona Esc ou o botão de sair
- **THEN** o cenário ocupa a tela inteira com os painéis sobrepostos e, ao sair, volta ao layout normal.

#### Scenario: Navegador sem API de tela cheia

- **WHEN** o navegador recusa a tela cheia
- **THEN** o cenário ocupa toda a janela como sobreposição, com o mesmo comportamento de saída.

### Requirement: Counter menus

Each counter in the top bar (salas, agentes, trabalhando, terminais, aguardando) SHALL open a list of the items it counts, scoped to the selected room when there is one, and picking an item SHALL select it and move the camera there.

#### Scenario: Da sala ao agente

- **GIVEN** a vista geral está aberta
- **WHEN** o usuário abre "salas" e escolhe um projeto
- **THEN** o escritório foca nessa sala e o contador "agentes" passa a contar só os agentes dela
- **AND** ao abrir "agentes" e escolher um, a estação desse agente abre e a câmera vai até ele.

#### Scenario: Lista vazia

- **WHEN** o usuário abre "trabalhando" e ninguém está trabalhando
- **THEN** a lista informa que não há ninguém nessa condição.

#### Scenario: Fechar a lista

- **WHEN** a lista está aberta e o usuário clica fora dela ou pressiona Esc
- **THEN** a lista fecha sem alterar a seleção
- **AND** com a lista aberta, ↑ e ↓ percorrem os itens.

### Requirement: Project directory

The sidebar SHALL list every project with its agent count and activity indicator, SHALL let each project with agents expand to list them with portrait, name, session title, provider and time since the last update, and SHALL search by project name, agent name, session title or provider.

#### Scenario: Expandir projeto

- **WHEN** o usuário expande um projeto
- **THEN** os agentes dele aparecem abaixo, e o estado expandido é mantido ao recarregar.

#### Scenario: Projeto sem agentes

- **WHEN** o projeto não tem sessões
- **THEN** ele não pode ser expandido, mas continua selecionável.

#### Scenario: Seleção pelo cenário

- **WHEN** o usuário seleciona um agente clicando nele no cenário
- **THEN** o projeto desse agente se expande no diretório e o agente aparece destacado.

#### Scenario: Busca por agente

- **WHEN** a busca corresponde apenas a agentes de um projeto
- **THEN** o projeto aparece expandido mostrando só os agentes encontrados.

### Requirement: Hide projects from the scene

Each project in the directory SHALL have an eye button that hides it from the 3D office or shows it again, remembered across reloads. A hidden project SHALL disappear from the scene and from the counters with its agents and terminals, SHALL stay listed (dimmed) in the directory, and SHALL keep the seats of its agents for when it returns.

#### Scenario: Ocultar um projeto

- **WHEN** o usuário clica no olho de um projeto no diretório
- **THEN** a sala, os agentes e os terminais desse projeto somem do cenário e dos contadores
- **AND** o projeto continua no diretório, esmaecido, com o botão "Mostrar no cenário".

#### Scenario: Seleção dentro do projeto ocultado

- **GIVEN** um agente, terminal, a sala desse projeto ou uma ilha está selecionado
- **WHEN** o usuário oculta o projeto
- **THEN** a seleção é desfeita.

#### Scenario: Escolher algo de um projeto oculto

- **WHEN** o usuário escolhe no diretório um agente de um projeto oculto
- **THEN** o projeto volta a aparecer e o agente é selecionado.

#### Scenario: Mostrar de novo

- **WHEN** o usuário volta a mostrar um projeto
- **THEN** os agentes reaparecem nas mesmas mesas de antes.

### Requirement: First-person mode

The office SHALL offer a first-person mode, toggled from the scene toolbar, that places the user's eye about 1.6 m above the floor inside the office. It SHALL keep the counters, station panel, sidebar, alerts and movement buttons usable, and SHALL restore the mode, position and gaze on reload.

#### Scenario: Entrar sem seleção

- **GIVEN** nada está selecionado
- **WHEN** o usuário aciona "primeira pessoa"
- **THEN** ele aparece de pé numa ponta da faixa central, olhando ao longo dela.

#### Scenario: Entrar com seleção

- **GIVEN** um agente, uma sala ou uma ilha está selecionado
- **WHEN** o usuário aciona "primeira pessoa"
- **THEN** ele aparece junto à seleção, como se a tivesse acabado de selecionar no modo em primeira pessoa.

#### Scenario: Sair

- **WHEN** o usuário aciona de novo o botão
- **THEN** a vista em órbita volta ao enquadramento que tinha antes de entrar, sem perder a seleção.

#### Scenario: Recarregar em primeira pessoa

- **GIVEN** o usuário está em primeira pessoa
- **WHEN** recarrega a página
- **THEN** o escritório reabre em primeira pessoa, na mesma posição e com o mesmo olhar.

#### Scenario: Tela cheia

- **WHEN** o cenário está em tela cheia e o usuário entra ou sai da primeira pessoa
- **THEN** a tela cheia continua ativa e os painéis sobrepostos continuam visíveis.

### Requirement: Look around by dragging

In first-person mode, the user SHALL look around by dragging on the scene, horizontally to turn and vertically to tilt the gaze within a limited range, without the pointer being captured, so a click still selects agents, desks and screens.

#### Scenario: Arrastar para olhar

- **WHEN** o usuário arrasta o mouse ou o dedo sobre o cenário
- **THEN** o olhar segue a direção do arrasto, como em jogos: para a esquerda olha para a esquerda, para cima olha para cima
- **AND** a inclinação para cima ou para baixo para antes de olhar para o teto ou para os próprios pés.

#### Scenario: Clique não é arrasto

- **WHEN** o usuário clica num personagem sem arrastar
- **THEN** o agente é selecionado e sua estação abre
- **AND** um arrasto que começa sobre um personagem só gira o olhar, sem selecioná-lo.

### Requirement: Walking in first person

In first-person mode, the arrow keys, W/A/S/D, Q/E, Shift+←/→ and the on-screen buttons SHALL move the user forward, back and sideways relative to the gaze and turn the gaze, without crossing furniture, partitions or the outer walls; zoom SHALL have no effect.

#### Scenario: Andar pelo corredor

- **WHEN** o usuário mantém W ou ↑ pressionado
- **THEN** ele avança na direção do olhar, em velocidade de caminhada, até soltar a tecla.

#### Scenario: Esbarrar numa mesa

- **WHEN** o usuário anda em direção a uma mesa, divisória, móvel de ilha ou parede externa
- **THEN** ele para junto ao obstáculo, deslizando ao longo dele quando o movimento é diagonal.

#### Scenario: Botões na tela

- **WHEN** o modo em primeira pessoa está ativo
- **THEN** os botões na tela andam e viram como o teclado, e os botões de aproximar e afastar ficam ocultos.

#### Scenario: Digitando uma mensagem

- **WHEN** o foco está em um campo de texto, na estação, no diretório ou em uma lista aberta
- **THEN** as teclas não movem o usuário.

### Requirement: Teleport to the selection

In first-person mode, selecting an agent, room or leisure island by any means SHALL move the user there at once behind a brief fade, landing on a free spot facing the target. The view MUST NOT follow the agent afterwards.

#### Scenario: Selecionar um agente

- **WHEN** o usuário seleciona um agente pelo cenário, por um contador ou pelo diretório
- **THEN** a tela escurece brevemente e ele reaparece a cerca de 1,4 m da posição atual do agente, de frente para ele, num ponto livre de onde o agente é visível
- **AND** a estação do agente abre como na vista em órbita.

#### Scenario: Agente fora da mesa

- **GIVEN** o agente está numa ilha de lazer ou conversando na faixa central
- **WHEN** o usuário o seleciona
- **THEN** o usuário aparece junto ao agente, onde ele estiver, e não junto à mesa vazia.

#### Scenario: Sem espaço em volta do agente

- **WHEN** não há ponto livre com visão do agente a cerca de 1,4 m dele
- **THEN** o usuário aparece no ponto livre mais próximo de onde o agente seja visível.

#### Scenario: Selecionar uma sala ou ilha

- **WHEN** o usuário seleciona um projeto ou uma ilha de lazer
- **THEN** ele aparece na entrada da sala, voltada para a faixa central, olhando para dentro dela, ou na borda da ilha, olhando para o centro dela.

#### Scenario: Agente se afasta

- **GIVEN** o usuário foi levado até um agente
- **WHEN** o agente sai caminhando
- **THEN** o usuário permanece onde está
- **AND** selecioná-lo de novo, ou pressionar Home, o leva de volta até ele.

### Requirement: Walls fade when blocking the view

In the orbit view, an outer wall of the office that stands between the camera and the point it looks at SHALL fade smoothly to a faint translucency and SHALL return to solid when it no longer blocks the view. In first person the walls SHALL stay solid.

#### Scenario: Câmera atrás de uma parede

- **GIVEN** a vista aérea com a câmera baixa, do lado de fora do escritório
- **WHEN** uma parede externa fica entre a câmera e o agente ou sala em foco
- **THEN** essa parede fica quase transparente e o foco continua visível.

#### Scenario: Parede sai da frente

- **WHEN** o usuário gira a câmera e a parede deixa de tapar a vista
- **THEN** ela volta a ficar opaca de forma gradual.

#### Scenario: Primeira pessoa

- **WHEN** o usuário está em primeira pessoa
- **THEN** todas as paredes ficam opacas.
