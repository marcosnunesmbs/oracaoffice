# local-service Specification

## Purpose

Garantir que o Orca Office funcione como um serviço estritamente local e econômico: acessível só pela própria máquina, protegido contra páginas de outras origens e consultando o Orca apenas quando alguém está olhando.

## Scope

Incluído:
- Exposição apenas em loopback e verificação de origem
- Consulta ao Orca sob demanda, com recuo em falhas
- Localização do executável do Orca

Fora do escopo:
- Regras de envio de mensagens às sessões — ver `workstation-access`
- Tratamento de inventário parcial ou desatualizado na interface — ver `office-presence`

## Requirements

### Requirement: Loopback only

The service MUST listen only on the local loopback interface and MUST reject any request whose Host or Origin is not the office's own local address, as well as any state-changing request without a matching Origin.

#### Scenario: Outra máquina da rede

- **WHEN** outro computador tenta acessar a porta do escritório
- **THEN** a conexão não é aceita, pois o serviço escuta apenas em 127.0.0.1.

#### Scenario: Página de outra origem

- **GIVEN** uma página aberta em outro site no mesmo navegador
- **WHEN** ela faz uma requisição ao escritório identificada com a origem desse outro site
- **THEN** o serviço responde 403 e não executa a ação.

#### Scenario: Envio sem origem

- **WHEN** chega um envio de mensagem sem cabeçalho Origin correspondente
- **THEN** o serviço responde 403 e nada é entregue ao Orca.

#### Scenario: Nome de host alterado

- **WHEN** a requisição chega com um Host diferente de 127.0.0.1 ou localhost na porta do escritório
- **THEN** o serviço responde 403, protegendo contra DNS rebinding.

### Requirement: On-demand polling

The service SHALL query Orca only while at least one viewer is connected, SHALL start each round only after the previous one finishes, and SHALL back off exponentially after failures up to 30 seconds between attempts.

#### Scenario: Nenhuma aba aberta

- **WHEN** não há nenhum escritório aberto no navegador
- **THEN** o serviço não executa consultas ao Orca.

#### Scenario: Orca indisponível

- **WHEN** consultas seguidas ao Orca falham
- **THEN** o intervalo entre tentativas cresce até 30 segundos
- **AND** volta ao ritmo normal assim que uma consulta tem sucesso.

### Requirement: Orca CLI discovery

The service SHALL locate the Orca command-line tool from an explicit configuration, then from the default local installation, then from the system path, and SHALL report a clear Portuguese error when it cannot be found or does not answer in time.

#### Scenario: Caminho configurado

- **WHEN** o caminho do Orca é informado por variável de ambiente
- **THEN** esse executável é usado em todas as consultas.

#### Scenario: Orca não encontrado

- **WHEN** nenhum executável do Orca é encontrado
- **THEN** o escritório exibe que a CLI do Orca está indisponível e indica a variável de configuração, sem travar a interface.

#### Scenario: Orca sem resposta

- **WHEN** uma consulta ao Orca não termina em 25 segundos
- **THEN** ela é abandonada e o escritório informa que o Orca está indisponível ou excedeu o tempo.
