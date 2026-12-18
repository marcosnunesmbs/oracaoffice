# Spec Delta

## ADDED Requirements

### Requirement: Selected agent looks at the visitor

In first-person mode, the selected agent SHALL turn its head, and its upper body if needed, towards the user's eye while the user is within about 4 m and in front of it. It MUST keep its current activity, posture and position, and SHALL return to its usual gaze when deselected, when the user moves away or when the user leaves first-person mode.

#### Scenario: Chegar até o agente

- **GIVEN** o usuário está em primeira pessoa
- **WHEN** seleciona um agente e aparece diante dele
- **THEN** o agente vira o rosto para o usuário e continua na mesma atividade, digitando, sentado no sofá ou segurando a xícara, por exemplo.

#### Scenario: Usuário se move em volta

- **WHEN** o usuário anda de um lado para o outro diante do agente selecionado
- **THEN** a cabeça do agente acompanha o usuário, sem girar além do que um pescoço e um tronco girariam.

#### Scenario: Usuário se afasta ou fica atrás

- **WHEN** o usuário se afasta mais de cerca de 4 m ou passa para trás do agente
- **THEN** o agente volta suavemente ao olhar habitual da atividade.

#### Scenario: Outros agentes

- **WHEN** o usuário passa perto de um agente que não está selecionado
- **THEN** esse agente não reage ao usuário.

#### Scenario: Vista em órbita

- **WHEN** o usuário está na vista em órbita
- **THEN** nenhum agente olha para a câmera.
