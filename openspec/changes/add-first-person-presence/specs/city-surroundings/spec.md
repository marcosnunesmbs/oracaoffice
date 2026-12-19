# Spec Delta

## REMOVED Requirements

### Requirement: Leaving through the door
**Reason**: A primeira pessoa passa a ter corpo, mira e assentos, e por enquanto fica restrita ao escritório. A descida até a calçada exigiria corpo, colisão e desvio também na rua.
**Migration**: A porta e as janelas continuam como cenário com a cidade ligada (ver "Office door is scenery"). Quem estava salvo na calçada volta para dentro, junto à porta.

## ADDED Requirements

### Requirement: Office door is scenery

With the city shown, the office door and windows SHALL remain part of the street-facing wall, but walking in first person SHALL stay inside the office: the door SHALL stop the user like any other wall.

#### Scenario: Andar até a porta

- **GIVEN** primeira pessoa com a cidade ligada
- **WHEN** o usuário anda até a porta e continua
- **THEN** ele para na porta, como em qualquer parede externa, e pode olhar a rua pelas janelas.

#### Scenario: Posição salva na calçada

- **GIVEN** uma posição de primeira pessoa salva na calçada, de antes desta mudança
- **WHEN** o escritório abre em primeira pessoa
- **THEN** o usuário aparece dentro do escritório, junto à porta.
