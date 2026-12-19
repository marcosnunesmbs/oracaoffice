# city-surroundings Specification

## Purpose

Colocar o escritório dentro de um bairro, opcionalmente, com céu que acompanha a hora do dia, iluminação noturna e tráfego, visto de dentro pelas janelas e pela porta.

## Scope

Incluído:
- Ligar e desligar o cenário externo
- Hora da cidade (relógio local, noite fixa, dia fixo), céu, sol, lua e iluminação pública
- Prédio do escritório com porta e janelas para a rua
- Porta e janelas como cenário (a terceira pessoa não sai do escritório)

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

### Requirement: Office door is scenery

With the city shown, the office door and windows SHALL remain part of the street-facing wall, but walking in third person SHALL stay inside the office: the door SHALL stop the user's character like any other wall.

#### Scenario: Andar até a porta

- **GIVEN** terceira pessoa com a cidade ligada
- **WHEN** o usuário anda com o personagem até a porta e continua
- **THEN** o personagem para na porta, como em qualquer parede externa, e pode olhar a rua pelas janelas.

#### Scenario: Posição salva na calçada

- **GIVEN** uma posição salva na calçada por uma versão anterior
- **WHEN** o escritório abre em terceira pessoa
- **THEN** o personagem do usuário aparece dentro do escritório, junto à porta.
