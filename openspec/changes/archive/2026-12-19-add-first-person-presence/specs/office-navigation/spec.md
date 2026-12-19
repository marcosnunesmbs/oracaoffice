# Spec Delta

## MODIFIED Requirements

### Requirement: Look around by dragging

In first-person mode on touch screens, and on desktop while the mouse is not captured by the crosshair, the user SHALL look around by dragging on the scene, horizontally to turn and vertically to tilt the gaze within a limited range, so a tap or click still selects agents, desks and screens.

#### Scenario: Arrastar para olhar

- **WHEN** o usuário arrasta o dedo sobre o cenário, ou arrasta o mouse com ele solto
- **THEN** o olhar segue a direção do arrasto, como em jogos: para a esquerda olha para a esquerda, para cima olha para cima
- **AND** a inclinação para cima ou para baixo para antes de olhar para o teto ou para os próprios pés.

#### Scenario: Clique não é arrasto

- **WHEN** o usuário toca num personagem sem arrastar
- **THEN** o agente é selecionado e sua estação abre
- **AND** um arrasto que começa sobre um personagem só gira o olhar, sem selecioná-lo.

### Requirement: Walking in first person

In first-person mode, the arrow keys, W/A/S/D, Q/E, Shift+←/→ and the on-screen buttons SHALL move the user forward, back and sideways relative to the gaze and turn the gaze, without crossing furniture, partitions, the outer walls or the agents' bodies; zoom SHALL have no effect.

#### Scenario: Andar pelo corredor

- **WHEN** o usuário mantém W ou ↑ pressionado
- **THEN** ele avança na direção do olhar, em velocidade de caminhada, até soltar a tecla.

#### Scenario: Esbarrar numa mesa

- **WHEN** o usuário anda em direção a uma mesa, divisória, móvel de ilha ou parede externa
- **THEN** ele para junto ao obstáculo, deslizando ao longo dele quando o movimento é diagonal.

#### Scenario: Esbarrar num agente

- **WHEN** o usuário anda em direção a um agente, parado ou caminhando
- **THEN** ele para a cerca de meio metro do agente, sem atravessá-lo, e pode contorná-lo andando de lado.

#### Scenario: Botões na tela

- **WHEN** o modo em primeira pessoa está ativo
- **THEN** os botões na tela andam e viram como o teclado, e os botões de aproximar e afastar ficam ocultos.

#### Scenario: Digitando uma mensagem

- **WHEN** o foco está em um campo de texto, na estação, no diretório ou em uma lista aberta
- **THEN** as teclas não movem o usuário.

## ADDED Requirements

### Requirement: Crosshair aim

In first-person mode on a device with a mouse, a click on the scene SHALL capture the pointer: mouse movement then turns and tilts the gaze, a dot marks the centre of the view, and a click acts on what lies under the dot. The click that captures the pointer MUST NOT select anything.

#### Scenario: Capturar o mouse

- **GIVEN** primeira pessoa num computador, com o mouse solto
- **WHEN** o usuário clica no cenário
- **THEN** o mouse é capturado, um ponto aparece no centro da tela e mover o mouse gira o olhar
- **AND** esse clique não seleciona nada, mesmo que haja um agente sob o ponteiro.

#### Scenario: Clicar com a mira

- **GIVEN** o mouse capturado e um agente sob o ponto central
- **WHEN** o usuário clica
- **THEN** o agente é selecionado como se tivesse sido clicado diretamente.

#### Scenario: O que está na mira

- **WHEN** o ponto central passa sobre um agente, uma tela, uma sala ou um assento livre ao alcance
- **THEN** aparece junto ao ponto o nome do agente, da tela ou da sala, ou "Sentar".

#### Scenario: Toque

- **WHEN** o escritório é usado numa tela de toque
- **THEN** não há captura nem ponto central, e o olhar segue o arrasto.

### Requirement: Releasing the crosshair

While the pointer is captured, Esc or Tab SHALL release it without any other effect, and opening an agent's station SHALL release it so the user can type. With the pointer released, Esc SHALL behave as before (closing the station or leaving focus mode). The scene SHALL show a short hint on how to release the pointer while it is captured.

#### Scenario: Esc em dois tempos

- **GIVEN** a estação de um agente aberta e o mouse capturado
- **WHEN** o usuário pressiona Esc
- **THEN** o mouse é solto e a estação continua aberta
- **AND** um segundo Esc fecha a estação.

#### Scenario: Selecionar abre a conversa

- **WHEN** o usuário seleciona um agente com a mira
- **THEN** o mouse é solto e o campo de mensagem da estação pode ser usado em seguida.

#### Scenario: Sair da primeira pessoa

- **WHEN** o usuário sai da primeira pessoa com o mouse capturado
- **THEN** o mouse é solto e a vista em órbita funciona normalmente.

### Requirement: Sitting in common areas

In first-person mode, acting on a free seat of a leisure island (sofa, café chair or bean bag) within about 2.5 m SHALL seat the user there: the eye drops to seated height, the gaze turns to face the seat's front and can only turn within an arc around it. Moving, or acting again, SHALL make the user stand up next to the seat.

#### Scenario: Sentar no sofá

- **GIVEN** um sofá livre a 2 m na mira (ou tocado na tela)
- **WHEN** o usuário clica nele, ou pressiona F com ele na mira
- **THEN** o usuário passa a ver a sala da altura de quem está sentado, de frente para onde o sofá aponta.

#### Scenario: Assento ocupado ou longe

- **WHEN** o assento na mira está ocupado por um agente, ou está a mais de cerca de 2,5 m
- **THEN** "Sentar" não aparece e nada acontece ao clicar.

#### Scenario: Levantar

- **GIVEN** o usuário está sentado
- **WHEN** pressiona uma tecla de movimento, usa os botões de andar ou pressiona F
- **THEN** ele se levanta e fica de pé ao lado do assento, pronto para andar.

#### Scenario: Selecionar algo sentado

- **GIVEN** o usuário está sentado
- **WHEN** seleciona um agente, uma sala ou uma ilha
- **THEN** ele se levanta e é levado até a seleção, como faria de pé.

#### Scenario: Recarregar sentado

- **GIVEN** o usuário está sentado
- **WHEN** recarrega a página e o assento continua livre
- **THEN** ele continua sentado no mesmo assento
- **AND** se um agente ocupou o assento, ele aparece de pé ao lado.

### Requirement: The user's body in the office

The user's character SHALL occupy the place where the user last was in first person, standing or seated: it SHALL be visible in the orbit view, MUST NOT be drawn for the user's own first-person camera, and SHALL count as a body that agents do not walk through. The position SHALL be remembered per browser.

#### Scenario: Voltar para a órbita

- **GIVEN** o usuário estava sentado num pufe em primeira pessoa
- **WHEN** volta para a vista em órbita
- **THEN** o personagem dele aparece sentado naquele pufe, com a aparência salva.

#### Scenario: Em primeira pessoa

- **WHEN** o usuário está em primeira pessoa e olha para baixo
- **THEN** o próprio corpo não tampa a vista.

#### Scenario: Nunca entrou em primeira pessoa

- **GIVEN** o usuário nunca usou a primeira pessoa neste navegador
- **WHEN** olha o escritório na vista em órbita
- **THEN** o personagem dele aparece de pé numa ponta da faixa central.
