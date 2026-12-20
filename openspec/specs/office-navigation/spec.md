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
- Terceira pessoa (andar com o próprio personagem, girar a câmera, mira, sentar, teletransporte até a seleção)
- Paredes e móveis altos que ficam translúcidos quando tapam a vista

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

### Requirement: Third-person mode

The scene toolbar SHALL offer a third-person mode ("Terceira pessoa") in which the user walks the office, and only the office, as their own saved character, followed by a camera behind and above it, slightly to the right of its shoulder so its head never covers the centre of the view. Counters, station, sidebar, alerts and movement buttons SHALL stay usable, and a reload SHALL restore the mode, the character's position, the camera angle and the camera distance.

#### Scenario: Entrar sem seleção

- **GIVEN** nada está selecionado e o usuário nunca usou a terceira pessoa neste navegador
- **WHEN** o usuário aciona "Terceira pessoa"
- **THEN** o personagem dele aparece de pé numa ponta da faixa central, com a câmera atrás dele olhando ao longo dela.

#### Scenario: Entrar com seleção

- **GIVEN** um agente, uma sala ou uma ilha está selecionado
- **WHEN** o usuário aciona "Terceira pessoa"
- **THEN** o personagem aparece junto à seleção, como se ela tivesse acabado de ser escolhida em terceira pessoa.

#### Scenario: Sair

- **WHEN** o usuário aciona de novo o botão
- **THEN** a vista em órbita volta ao enquadramento que tinha antes de entrar, sem perder a seleção
- **AND** o personagem continua no escritório onde estava.

#### Scenario: Recarregar em terceira pessoa

- **GIVEN** o usuário está em terceira pessoa
- **WHEN** recarrega a página
- **THEN** o escritório reabre em terceira pessoa, com o personagem na mesma posição e a câmera no mesmo ângulo e à mesma distância.

#### Scenario: Tela cheia

- **WHEN** o cenário está em tela cheia e o usuário entra ou sai da terceira pessoa
- **THEN** a tela cheia continua ativa e os painéis sobrepostos continuam visíveis.

### Requirement: Turning the camera by dragging

In third-person mode on touch screens, and on desktop while the mouse is not captured by the crosshair, the user SHALL turn the camera around the character by dragging on the scene: horizontally to turn, vertically to raise or lower the camera within a limited range. A tap or click without dragging SHALL still select agents, desks and screens.

#### Scenario: Arrastar para girar

- **WHEN** o usuário arrasta o dedo sobre o cenário, ou arrasta o mouse com ele solto
- **THEN** a vista segue a direção do arrasto, como em jogos: para a esquerda olha para a esquerda, para cima olha mais à frente
- **AND** a câmera vai de quase à altura do personagem até quase por cima dele, sem passar para baixo do chão nem virar para o teto.

#### Scenario: Clique não é arrasto

- **WHEN** o usuário toca num personagem sem arrastar
- **THEN** o agente é selecionado e sua estação abre
- **AND** um arrasto que começa sobre um personagem só gira o olhar, sem selecioná-lo.

### Requirement: Walking in third person

In third-person mode, the arrow keys, W/A/S/D, Q/E, Shift+←/→ and the on-screen buttons SHALL walk the user's character forward, back and sideways relative to where the camera faces and turn the camera, without crossing furniture, partitions, the outer walls or the agents' bodies; zoom SHALL change the camera distance (see "Camera distance in third person"). While moving, the character SHALL play its walk and face the direction it walks; standing still, it SHALL stand idle.

#### Scenario: Andar pelo corredor

- **WHEN** o usuário mantém W ou ↑ pressionado
- **THEN** o personagem caminha para onde a câmera aponta, em velocidade de caminhada, até soltar a tecla, e a câmera o acompanha por trás.

#### Scenario: Andar de lado

- **WHEN** o usuário mantém A ou D pressionado
- **THEN** o personagem vira para o lado e caminha nessa direção, enquanto a câmera mantém o ângulo.

#### Scenario: Esbarrar numa mesa

- **WHEN** o personagem anda em direção a uma mesa, divisória, móvel de ilha ou parede externa
- **THEN** ele para junto ao obstáculo, deslizando ao longo dele quando o movimento é diagonal.

#### Scenario: Esbarrar num agente

- **WHEN** o personagem anda em direção a um agente, parado ou caminhando
- **THEN** ele para antes de encostar no agente, sem atravessá-lo, e pode contorná-lo andando de lado.

#### Scenario: Botões na tela

- **WHEN** o modo em terceira pessoa está ativo
- **THEN** os botões na tela andam e viram como o teclado, e os botões de aproximar e afastar aproximam ou afastam a câmera do personagem.

#### Scenario: Digitando uma mensagem

- **WHEN** o foco está em um campo de texto, na estação, no diretório ou em uma lista aberta
- **THEN** as teclas não movem o usuário.

### Requirement: Camera distance in third person

In third-person mode, the mouse wheel over the scene, +/−, PageUp/PageDown, Shift+↑/↓ and the on-screen zoom buttons SHALL move the camera closer to or farther from the character along the same angle, between about 1.6 m and 8 m, starting at about 3.65 m. The change SHALL be smooth, MUST NOT scroll the page, and the chosen distance SHALL be saved with the third-person pose, so a reload or another device restores it. Aiming SHALL keep ignoring anything between the camera and the character.

#### Scenario: Aproximar com a roda

- **GIVEN** o modo em terceira pessoa está ativo
- **WHEN** o usuário gira a roda do mouse para frente sobre o cenário
- **THEN** a câmera se aproxima do personagem mantendo o ângulo, até o limite mínimo.

#### Scenario: Afastar com a roda

- **WHEN** o usuário gira a roda do mouse para trás
- **THEN** a câmera se afasta do personagem, até o limite máximo, e a página não rola.

#### Scenario: Distância lembrada

- **GIVEN** o usuário afastou a câmera em terceira pessoa
- **WHEN** recarrega a página
- **THEN** a câmera volta à mesma distância do personagem.

### Requirement: Teleport to the selection

In third-person mode, selecting an agent, room or leisure island by any means SHALL move the user's character there at once behind a brief fade, landing on a free spot facing the target, with the camera behind the character. The view MUST NOT follow the agent afterwards.

#### Scenario: Selecionar um agente

- **WHEN** o usuário seleciona um agente pelo cenário, por um contador ou pelo diretório
- **THEN** a tela escurece brevemente e o personagem reaparece a cerca de 1,4 m da posição atual do agente, de frente para ele, num ponto livre de onde o agente é visível, com o agente alinhado à mira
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

### Requirement: Walls and furniture fade when blocking the view

What blocks the view SHALL fade smoothly and return to solid just as smoothly. In the orbit view, an outer wall between the camera and the point it looks at SHALL fade to a faint translucency. In third person, an outer wall or tall furniture (shelves, cupboards, fridges, tall plants and lamps, sofas) between the camera and the character's head or either hip SHALL fade out: fully while standing, to a faint trace while seated. Desks, tables and chairs MUST NOT fade.

#### Scenario: Câmera atrás de uma parede

- **GIVEN** a vista aérea com a câmera baixa, do lado de fora do escritório
- **WHEN** uma parede externa fica entre a câmera e o agente ou sala em foco
- **THEN** essa parede fica quase transparente e o foco continua visível.

#### Scenario: Parede sai da frente

- **WHEN** o usuário gira a câmera e a parede deixa de tapar a vista
- **THEN** ela volta a ficar opaca de forma gradual.

#### Scenario: Estante atrás do personagem

- **GIVEN** o usuário está em terceira pessoa, de costas para uma estante alta
- **WHEN** a estante fica entre a câmera e o personagem, mesmo que tape só a cabeça ou só um lado do corpo
- **THEN** a estante some da vista e o personagem fica visível
- **AND** ao se afastar, ela volta a aparecer aos poucos.

#### Scenario: Sentado no sofá

- **GIVEN** o usuário está sentado num sofá em terceira pessoa
- **WHEN** o encosto fica entre a câmera e o personagem
- **THEN** o encosto fica quase invisível, deixando só um contorno leve, e o personagem sentado aparece.

#### Scenario: Ao sair da terceira pessoa

- **WHEN** o usuário volta para a vista em órbita
- **THEN** os móveis voltam a ficar opacos e só as paredes externas continuam sujeitas a desaparecer.

### Requirement: Crosshair aim

In third-person mode with a mouse, a click on the scene SHALL capture the pointer: the mouse then turns and tilts the camera, a dot marks the centre of the view and a click acts on what lies under it, beyond the user's own character and never behind a wall or tall furniture. The capturing click MUST NOT select anything. On entering third person, a hint SHALL say for a few seconds that a click aims with the mouse.

#### Scenario: Capturar o mouse

- **GIVEN** terceira pessoa num computador, com o mouse solto
- **WHEN** o usuário clica no cenário
- **THEN** o mouse é capturado, um ponto aparece no centro da tela e mover o mouse gira a câmera
- **AND** esse clique não seleciona nada, mesmo que haja um agente sob o ponteiro.

#### Scenario: Clicar com a mira

- **GIVEN** o mouse capturado e um agente sob o ponto central
- **WHEN** o usuário clica
- **THEN** o agente é selecionado como se tivesse sido clicado diretamente.

#### Scenario: O que está na mira

- **WHEN** o ponto central passa sobre um agente, uma tela, uma sala, um gato ou um assento livre ao alcance
- **THEN** aparece junto ao ponto o nome do agente, da tela ou da sala, o gato, ou "Sentar".

#### Scenario: Mira sobre o próprio personagem

- **WHEN** o ponto central fica sobre o personagem do usuário
- **THEN** a mira o ignora e indica o que estiver logo depois dele.

#### Scenario: Toque

- **WHEN** o escritório é usado numa tela de toque
- **THEN** não há captura nem ponto central, e a câmera segue o arrasto.

### Requirement: Releasing the crosshair

While the pointer is captured, Esc or Tab SHALL release it without any other effect, and opening an agent's station SHALL release it so the user can type. With the pointer released, Esc SHALL behave as before (closing the station or leaving focus mode). Right after each capture, the scene SHALL show for a few seconds a hint that Esc or Tab release the pointer.

#### Scenario: Esc em dois tempos

- **GIVEN** a estação de um agente aberta e o mouse capturado
- **WHEN** o usuário pressiona Esc
- **THEN** o mouse é solto e a estação continua aberta
- **AND** um segundo Esc fecha a estação.

#### Scenario: Dica ao capturar

- **WHEN** o mouse é capturado
- **THEN** aparece por alguns segundos a dica "Esc ou Tab soltam o mouse".

#### Scenario: Selecionar abre a conversa

- **WHEN** o usuário seleciona um agente com a mira
- **THEN** o mouse é solto e o campo de mensagem da estação pode ser usado em seguida.

#### Scenario: Sair da terceira pessoa

- **WHEN** o usuário sai da terceira pessoa com o mouse capturado
- **THEN** o mouse é solto e a vista em órbita funciona normalmente.

### Requirement: Sitting in common areas

In third-person mode, acting on a free seat of a leisure island (sofa, café chair or bean bag) within about 2.5 m of the character and in its sight SHALL seat the character there, facing the seat's front, with the camera lowered to follow it. The camera SHALL then turn only within about 100° to each side of the seat's front. Moving, or acting again, SHALL make the character stand up next to the seat; while seated, the scene SHALL show a hint that F or walking stands up.

#### Scenario: Sentar no sofá

- **GIVEN** um sofá livre a 2 m do personagem, na mira (ou tocado na tela)
- **WHEN** o usuário clica nele, ou pressiona F com ele na mira
- **THEN** o personagem se senta no sofá, de frente para onde ele aponta, e a câmera desce junto, atrás dele.

#### Scenario: Assento ocupado ou longe

- **WHEN** o assento na mira está ocupado por um agente, está a mais de cerca de 2,5 m do personagem ou atrás de um móvel alto
- **THEN** "Sentar" não aparece e nada acontece ao clicar.

#### Scenario: Levantar

- **GIVEN** o personagem está sentado
- **WHEN** o usuário pressiona uma tecla de movimento, usa os botões de andar ou pressiona F
- **THEN** o personagem se levanta e fica de pé ao lado do assento, pronto para andar.

#### Scenario: Selecionar algo sentado

- **GIVEN** o personagem está sentado
- **WHEN** o usuário seleciona um agente, uma sala ou uma ilha
- **THEN** o personagem se levanta e é levado até a seleção, como faria de pé.

#### Scenario: Recarregar sentado

- **GIVEN** o personagem está sentado
- **WHEN** o usuário recarrega a página e o assento continua livre
- **THEN** o personagem continua sentado no mesmo assento
- **AND** se um agente ocupou o assento, ele aparece de pé ao lado.

### Requirement: The user's body in the office

The user's character SHALL always stand or sit where the user last was in third person, with the saved appearance, in both views: in third person it is the character the camera follows, and in the orbit view it stays where it was left. It SHALL count as a body that agents do not walk through. The position SHALL be remembered per browser.

#### Scenario: Voltar para a órbita

- **GIVEN** o personagem estava sentado num pufe em terceira pessoa
- **WHEN** o usuário volta para a vista em órbita
- **THEN** o personagem aparece sentado naquele pufe, com a aparência salva.

#### Scenario: Trocar a aparência

- **WHEN** o usuário salva uma nova aparência em "Meu personagem"
- **THEN** o personagem no escritório passa a usá-la, sem mudar de lugar.

#### Scenario: Nunca entrou em terceira pessoa

- **GIVEN** o usuário nunca usou a terceira pessoa neste navegador
- **WHEN** olha o escritório na vista em órbita
- **THEN** o personagem dele aparece de pé numa ponta da faixa central.
