## ADDED Requirements

### Requirement: Pace marker

The office SHALL show, on the bar of each five-hour and weekly window, a marker at the ideal pace: the share of the window already elapsed, computed from the window length and the time left until it resets. The marker SHALL move as time passes, without waiting for a new reading from Orca. Monthly windows SHALL NOT show a marker. A window without a reset time, or whose reset time has already passed, SHALL NOT show a marker.

#### Scenario: Janela de 5 horas com 4 horas restantes

- **GIVEN** a janela de 5 horas do Claude reinicia em 4 horas
- **WHEN** o escritório é exibido
- **THEN** o marcador de ritmo da barra de 5 horas fica em 20%.

#### Scenario: Marcador acompanha o tempo

- **GIVEN** o marcador da janela semanal está em 29%
- **WHEN** passa o tempo sem uma nova leitura da Orca
- **THEN** o marcador avança de acordo com o tempo decorrido na janela.

#### Scenario: Janela mensal

- **WHEN** um provedor reporta apenas a janela mensal
- **THEN** a barra mensal não mostra marcador de ritmo.

## MODIFIED Requirements

### Requirement: Usage severity

The chip color SHALL follow the most consumed of its windows: normal below 70%, warning from 70% to 89%, critical from 90%; at 100% the chip SHALL read as exhausted and show when that window resets. A window whose used percentage is above its pace marker SHALL be shown as a warning even below 70%, and a window at 100% SHALL be shown as critical regardless of pace. The chip button SHALL take the most severe color of its windows.

#### Scenario: Faixa de alerta

- **WHEN** a janela mais consumida de um provedor está em 75%
- **THEN** o chip aparece na cor de alerta.

#### Scenario: Limite esgotado

- **GIVEN** a janela de 5 horas do Codex está em 100% e volta às 16:47
- **WHEN** o escritório é exibido
- **THEN** o chip do Codex aparece na cor crítica indicando "esgotado · volta 16:47".

#### Scenario: Acima do ritmo abaixo de 70%

- **GIVEN** a janela de 5 horas do Claude está em 35% com o marcador de ritmo em 20%
- **WHEN** o escritório é exibido
- **THEN** a barra dessa janela e o chip do Claude aparecem na cor de alerta
- **AND** o chip não indica esgotamento.

#### Scenario: No ritmo ou abaixo

- **GIVEN** a janela semanal do Claude está em 15% com o marcador de ritmo em 20%
- **WHEN** o escritório é exibido
- **THEN** a barra dessa janela aparece na cor normal.
