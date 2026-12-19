# usage-limits Specification

## Purpose

Mostrar no topo do escritório quanto de cada limite de uso dos provedores de agentes já foi consumido, para que o usuário saiba quando e até quando um provedor vai parar de responder.

## Requirements

### Requirement: Provider usage chips

The office SHALL show, in the scene's top bar next to the counters and also in fullscreen, one chip per provider for which Orca reports usage data, displaying the used percentage of the five-hour window and of the weekly window.

#### Scenario: Provedores com dados

- **GIVEN** a Orca reporta Claude com 20% da janela de 5 horas e 51% da semanal, e Codex com 100% e 16%
- **WHEN** o escritório é exibido
- **THEN** o topo mostra um chip "claude 20% · 51%" e outro "codex 100% · 16%"
- **AND** os chips continuam visíveis em tela cheia.

#### Scenario: Provedor não configurado

- **WHEN** a Orca reporta um provedor como indisponível ou sem credenciais, sem nenhuma janela de uso
- **THEN** nenhum chip é exibido para esse provedor.

#### Scenario: Nenhum provedor com dados

- **WHEN** nenhum provedor tem dados de uso
- **THEN** nenhum chip de uso aparece e os contadores do topo continuam como antes.

### Requirement: Monthly-only providers

The office SHALL show the monthly window for providers that report only monthly usage, such as Copilot, labelled as monthly.

#### Scenario: Copilot

- **GIVEN** a Orca reporta para o Copilot apenas uso mensal, com 4,9% em Completions e 0% em Chat
- **WHEN** o escritório é exibido
- **THEN** o chip do Copilot indica a janela mensal com o maior percentual entre elas
- **AND** a lista do chip mostra cada parcela mensal separadamente.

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

### Requirement: Usage details

Selecting a usage chip SHALL open a list with the provider's plan, one bar per window showing its used percentage and reset time, and how long ago the reading was taken.

#### Scenario: Abrir detalhes

- **WHEN** o usuário clica no chip do Claude
- **THEN** abre uma lista com o plano "pro", a barra de 5 horas em 20% com o horário de reset, a barra semanal em 51% com o dia e horário de reset, e a idade da leitura
- **AND** a lista fecha ao clicar fora ou pressionar Esc, como as listas dos contadores.

#### Scenario: Reset sem descrição

- **WHEN** a Orca informa o instante de reset de uma janela sem texto descritivo
- **THEN** a lista mostra o horário de reset formatado em português a partir desse instante.

### Requirement: Periodic reading

The office SHALL refresh usage data from Orca about once a minute, only while at least one viewer has the office open, and SHALL show new values without reloading the page.

#### Scenario: Escritório aberto

- **WHEN** o escritório permanece aberto
- **THEN** os percentuais dos chips são atualizados a cada cerca de um minuto.

#### Scenario: Ninguém olhando

- **WHEN** não há nenhum escritório aberto no navegador
- **THEN** o serviço não consulta os limites de uso na Orca.

### Requirement: Stale usage

When a reading fails for a provider that already had data, the office SHALL keep that provider's last known values, dimmed and marked as outdated with the time of the last valid reading, instead of hiding or estimating them.

#### Scenario: Falha após leitura válida

- **GIVEN** o chip do Claude mostrava dados válidos
- **WHEN** a próxima leitura falha ou a Orca reporta erro para o Claude
- **THEN** o chip mantém os últimos percentuais, esmaecido, e a lista indica "desatualizado" com o horário da última leitura válida.

#### Scenario: Recuperação

- **WHEN** uma leitura seguinte volta a ter sucesso
- **THEN** o chip deixa de aparecer como desatualizado e exibe os novos valores.

### Requirement: Usage data privacy

The service MUST send to the browser only each provider's name, plan, window percentages, window lengths and reset times, and MUST NOT expose e-mail addresses, account identifiers or authentication metadata that Orca returns alongside the limits.

#### Scenario: Resposta ao navegador

- **WHEN** o navegador recebe os limites de uso
- **THEN** a resposta não contém endereços de e-mail, identificadores de conta, origem de credenciais nem dados de autenticação.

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
