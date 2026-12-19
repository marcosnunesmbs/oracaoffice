# office-life Specification

## Purpose

Dar vida ao escritório: organizar os projetos numa planta aberta com áreas de lazer e fazer os agentes que não estão trabalhando circularem, descansarem e conversarem de forma crível, sem esconder o estado real de cada sessão.

## Scope

Incluído:
- Planta aberta em blocos de projetos com uma ilha de lazer por bloco
- Rotina dos agentes ociosos (ilhas, conversas, troca periódica de atividade)
- Repouso em sofás e gestos característicos de cada atividade
- Deslocamento pelo escritório sem atravessar móveis

Fora do escopo:
- Como o estado de cada sessão é obtido e exibido nas mesas (ver `office-presence`)
- Aparência e nome dos personagens (ver `agent-identity`)
- Câmera e navegação (ver `office-navigation`)

## Requirements

### Requirement: Open-plan floor

The office SHALL arrange project rooms in blocks of up to four around a central band and SHALL place one leisure island per block in that band, cycling through lounge, games, café and garden.

#### Scenario: Nove projetos

- **GIVEN** o inventário tem nove projetos
- **WHEN** o escritório é montado
- **THEN** há três blocos, cada um com até duas salas acima e duas abaixo da faixa central
- **AND** a faixa tem três ilhas, na ordem lounge, games e café.

#### Scenario: Novo projeto

- **WHEN** um projeto passa a existir no Orca
- **THEN** a planta ganha a sala correspondente, e um novo bloco com sua ilha quando os blocos existentes estão cheios
- **AND** os agentes das outras salas mantêm suas mesas.

### Requirement: Idle routine

The office SHALL let available agents leave their desks after a short pause, occupy a leisure spot near their block for a random period between 20 and 60 seconds, and then change activity, while agents reported as working or awaiting the user stay at their desks.

#### Scenario: Turno terminado

- **WHEN** um agente passa de trabalhando para disponível
- **THEN** ele permanece alguns segundos à mesa e depois caminha até um lugar livre de uma ilha do seu bloco ou de um bloco vizinho, com preferência pelo próprio bloco.

#### Scenario: Ociosidade prolongada

- **GIVEN** um agente continua disponível por vários minutos
- **WHEN** o tempo da atividade atual se esgota
- **THEN** ele troca de lugar ou de atividade
- **AND** nunca permanece mais de um minuto na mesma atividade de lazer.

#### Scenario: Volta ao trabalho

- **GIVEN** um agente está em uma ilha
- **WHEN** o Orca informa atividade ou pedido de intervenção para a sessão
- **THEN** ele interrompe o lazer e volta à sua mesa.

### Requirement: Conversations between agents

The office SHALL occasionally pair two idle agents for a standing conversation in the central band, animated with talking, nodding, laughing and waving gestures.

#### Scenario: Encontro na faixa central

- **GIVEN** dois agentes estão disponíveis e fora das mesas
- **WHEN** um deles é sorteado para conversar
- **THEN** ambos caminham até um ponto livre da faixa central, param frente a frente e gesticulam alternando fala e escuta.

#### Scenario: Conversa interrompida

- **WHEN** um dos participantes volta a trabalhar ou é removido do inventário
- **THEN** a conversa termina e o outro agente escolhe uma nova atividade.

### Requirement: Exclusive leisure spots

The office MUST NOT assign the same leisure spot to more than one agent at a time, nor a spot where the user is seated, and shared activities SHALL only play out when enough participants are present.

#### Scenario: Lugar ocupado

- **GIVEN** um agente ocupa um pufe da área de games
- **WHEN** outro agente escolhe uma atividade
- **THEN** ele recebe um lugar diferente.

#### Scenario: Pingue-pongue

- **WHEN** apenas um jogador está na mesa de pingue-pongue
- **THEN** a bola fica parada até o segundo jogador chegar.

#### Scenario: Usuário sentado

- **GIVEN** o usuário está sentado num sofá
- **WHEN** um agente em repouso procura um sofá livre, ou um agente ocioso escolhe uma atividade
- **THEN** o sofá do usuário não é escolhido
- **AND** volta a poder ser escolhido quando o usuário se levanta.

### Requirement: Rest

The office SHALL send sessions reported as sleeping to a free sofa to rest, and SHALL keep them at their desk when no sofa is free.

#### Scenario: Sofá livre

- **WHEN** o Orca confirma que a sessão está em repouso e há um sofá livre
- **THEN** o personagem caminha até o sofá e dorme ali.

#### Scenario: Sem sofá livre

- **WHEN** todos os sofás estão ocupados
- **THEN** o personagem descansa na própria mesa.

### Requirement: Recognizable activities

The office SHALL animate each activity with a distinct posture or gesture so the user can tell what an agent is doing at a glance.

#### Scenario: Atividades visíveis

- **WHEN** um agente está trabalhando, pedindo intervenção, tomando café, jogando, lendo, escrevendo no flipchart, jogando pingue-pongue ou dormindo
- **THEN** o personagem digita, ergue a mão, segura uma xícara, segura um controle, consulta a estante, escreve, rebate com a raquete ou se recosta, respectivamente.

### Requirement: Obstacle-free movement

Agents SHALL walk between any desk and any leisure spot along paths that do not cross furniture or walls.

#### Scenario: Caminho até a ilha

- **WHEN** um agente se desloca da mesa até um lugar de uma ilha
- **THEN** o trajeto contorna mesas, divisórias e móveis das ilhas
- **AND** todo lugar de lazer é alcançável a partir de todas as mesas.

### Requirement: Selected agent looks at the visitor

In third-person mode, the selected agent SHALL turn its head, and its upper body if needed, towards the face of the user's character while the character is within about 4 m and in front of it. It MUST keep its current activity, posture and position, and SHALL return to its usual gaze when deselected, when the character moves away or when the user leaves third-person mode.

#### Scenario: Chegar até o agente

- **GIVEN** o usuário está em terceira pessoa
- **WHEN** seleciona um agente e o personagem dele aparece diante do agente
- **THEN** o agente vira o rosto para o personagem do usuário e continua na mesma atividade, digitando, sentado no sofá ou segurando a xícara, por exemplo.

#### Scenario: Usuário se move em volta

- **WHEN** o personagem do usuário anda de um lado para o outro diante do agente selecionado
- **THEN** a cabeça do agente acompanha o personagem, sem girar além do que um pescoço e um tronco girariam.

#### Scenario: Usuário se afasta ou fica atrás

- **WHEN** o personagem do usuário se afasta mais de cerca de 4 m ou passa para trás do agente
- **THEN** o agente volta suavemente ao olhar habitual da atividade.

#### Scenario: Outros agentes

- **WHEN** o personagem do usuário passa perto de um agente que não está selecionado
- **THEN** esse agente não reage a ele.

#### Scenario: Vista em órbita

- **WHEN** o usuário está na vista em órbita
- **THEN** nenhum agente olha para a câmera nem para o personagem do usuário.

### Requirement: Agents give way to the user

Walking agents SHALL treat the user's character as an obstacle, in both views: they SHALL route around it, and when it blocks the only way they SHALL wait close by and continue once the way is clear, without walking through the user.

#### Scenario: Usuário no corredor

- **GIVEN** o personagem do usuário está parado no meio da faixa central
- **WHEN** um agente caminha da mesa até uma ilha passando por ali
- **THEN** o agente contorna o usuário, sem atravessá-lo.

#### Scenario: Passagem bloqueada

- **GIVEN** o personagem do usuário está parado na única passagem entre duas mesas
- **WHEN** um agente precisa passar por ali
- **THEN** o agente espera a cerca de um metro, sem atravessar o usuário, e segue assim que o usuário sai.

#### Scenario: Usuário na mesa do agente

- **GIVEN** o personagem do usuário está de pé sobre o lugar da cadeira de um agente
- **WHEN** o agente volta para a mesa para trabalhar
- **THEN** ele espera ao lado até o usuário sair, e então se senta.
