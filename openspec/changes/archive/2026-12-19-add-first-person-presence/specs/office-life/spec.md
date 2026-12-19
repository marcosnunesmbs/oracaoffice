# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: Agents give way to the user

Walking agents SHALL treat the user's body as an obstacle: they SHALL route around it, and when it blocks the only way they SHALL wait close by and continue once the way is clear, without walking through the user.

#### Scenario: Usuário no corredor

- **GIVEN** o usuário está parado no meio da faixa central
- **WHEN** um agente caminha da mesa até uma ilha passando por ali
- **THEN** o agente contorna o usuário, sem atravessá-lo.

#### Scenario: Passagem bloqueada

- **GIVEN** o usuário está parado na única passagem entre duas mesas
- **WHEN** um agente precisa passar por ali
- **THEN** o agente espera a cerca de um metro, sem atravessar o usuário, e segue assim que o usuário sai.

#### Scenario: Usuário na mesa do agente

- **GIVEN** o usuário está de pé sobre o lugar da cadeira de um agente
- **WHEN** o agente volta para a mesa para trabalhar
- **THEN** ele espera ao lado até o usuário sair, e então se senta.
