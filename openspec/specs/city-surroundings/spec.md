# city-surroundings Specification

## Purpose

Colocar o escritório dentro de um bairro, opcionalmente, com céu que acompanha a hora do dia, iluminação noturna e tráfego, e deixar o usuário sair pela porta em primeira pessoa.

## Scope

Incluído:
- Ligar e desligar o cenário externo
- Hora da cidade (relógio local, noite fixa, dia fixo), céu, sol, lua e iluminação pública
- Prédio do escritório com porta e janelas para a rua
- Caminhar até a calçada em primeira pessoa

Fora do escopo:
- Câmera e controles em geral — ver `office-navigation`
- Rotina dos agentes, que não saem do escritório — ver `office-life`

## Requirements

### Requirement: Optional city around the office

The toolbar SHALL offer "Cenário externo", off by default and remembered across reloads. With it off, the office SHALL sit on the plain background of the Orca theme with a floor grid. With it on, the office SHALL be surrounded by a neighbourhood of streets, blocks of buildings in mixed styles, parks, amusement rides, street lamps, moving cars and a tram, and its street-facing wall SHALL have windows and a door.

#### Scenario: Ligar a cidade

- **WHEN** o usuário ativa "Cenário externo"
- **THEN** o escritório aparece cercado por ruas e prédios, com céu no lugar do fundo liso
- **AND** a parede voltada para a rua ganha janelas e uma porta.

#### Scenario: Recarregar

- **GIVEN** a cidade ligada
- **WHEN** a página é recarregada
- **THEN** a cidade continua ligada.

#### Scenario: Visão geral com a cidade

- **GIVEN** a cidade ligada e nada selecionado, na vista aérea
- **WHEN** o escritório enquadra a vista inicial
- **THEN** a câmera se afasta o bastante para mostrar o prédio e a rua à frente.

#### Scenario: Movimento reduzido

- **GIVEN** o sistema pede movimento reduzido
- **WHEN** a cidade está ligada
- **THEN** carros e bonde ficam parados nas suas posições.

### Requirement: City time of day

While the city is shown, the toolbar SHALL offer a time button that cycles "Horário local" → "Noite fixa" → "Dia fixo", remembered across reloads. In "Horário local" the sun and the moon SHALL follow the computer's clock and the moon SHALL show its real phase; "Noite fixa" SHALL show midnight and "Dia fixo" noon. Street lamps and car headlights SHALL turn on gradually at dusk and off after dawn, and stars SHALL appear only at night.

#### Scenario: Horário local à tarde

- **GIVEN** o modo "Horário local" às 17h
- **WHEN** o usuário olha o céu
- **THEN** o sol está baixo, a oeste.

#### Scenario: Anoitecer

- **WHEN** o sol se põe no modo "Horário local"
- **THEN** postes e faróis acendem aos poucos
- **AND** as estrelas aparecem quando o céu escurece.

#### Scenario: Trocar o modo

- **WHEN** o usuário clica no botão de hora
- **THEN** o modo avança para o próximo e o título do botão diz o modo atual e o próximo.

#### Scenario: Cidade desligada

- **WHEN** a cidade está desligada
- **THEN** o botão de hora não aparece.

### Requirement: Leaving through the door

In first person with the city shown, the user SHALL be able to walk out through the office door down to the sidewalk in front of the building, with the ground sloping to street level, and SHALL be stopped by the walls everywhere else. With the city hidden, walking SHALL stay inside the office.

#### Scenario: Sair pela porta

- **GIVEN** primeira pessoa com a cidade ligada
- **WHEN** o usuário anda até a porta e continua
- **THEN** ele desce até a calçada e pode olhar a rua
- **AND** não atravessa as paredes fora da porta.

#### Scenario: Limite da calçada

- **WHEN** o usuário continua andando para a rua
- **THEN** ele para pouco depois da calçada, sem atravessar a rua.

#### Scenario: Cidade desligada

- **GIVEN** primeira pessoa com a cidade desligada
- **WHEN** o usuário anda contra a parede da porta
- **THEN** ele para na parede, como em qualquer outra parede externa.
