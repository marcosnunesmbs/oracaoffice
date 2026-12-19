# local-service Specification

## Purpose

Garantir que o Orca Office funcione como um serviço da própria máquina, acessível também pela rede local ou por um endereço público configurado, protegido contra páginas de outras origens, consultando o Orca apenas quando alguém está olhando e instalável como aplicativo.

## Scope

Incluído:
- Endereços em que o serviço escuta e verificação de Host e Origin
- Consulta ao Orca sob demanda, com recuo em falhas
- Localização do executável do Orca
- Instalação como aplicativo (PWA)

Fora do escopo:
- Senha, sessões e saída — ver `access-control`
- Regras de envio de mensagens às sessões — ver `workstation-access`
- Tratamento de inventário parcial ou desatualizado na interface — ver `office-presence`

## Requirements

### Requirement: Network exposure with host and origin checks

The service SHALL listen on the configured address and port (by default every interface, port 4317). It MUST accept a request only when its Host is one of the machine's own names or current addresses on that port, or a configured allowed origin. It MUST reject a request whose Origin does not match the accepted origin for that Host, and any state-changing request without a matching Origin.

#### Scenario: Acesso pela rede local

- **GIVEN** o serviço escuta em todas as interfaces
- **WHEN** outro computador da rede abre `http://<ip-da-máquina>:4317`
- **THEN** o escritório responde normalmente (e exige a senha — ver `access-control`).

#### Scenario: Endereço restrito

- **GIVEN** o serviço foi configurado para escutar num endereço específico
- **WHEN** chega uma requisição com Host de outro endereço da máquina
- **THEN** o serviço responde 403.

#### Scenario: Endereço de rede que mudou

- **GIVEN** a máquina ganhou um novo endereço depois que o serviço iniciou (VPN, troca de rede)
- **WHEN** chega uma requisição para esse novo endereço na porta do escritório
- **THEN** o serviço reconhece o endereço e responde normalmente.

#### Scenario: Origem pública configurada

- **GIVEN** uma origem HTTPS foi configurada como permitida (por exemplo, um domínio atrás de um túnel)
- **WHEN** o navegador acessa o escritório por esse domínio
- **THEN** o serviço aceita as requisições cujo Origin é essa origem configurada
- **AND** recusa na inicialização qualquer origem configurada que não seja HTTP ou HTTPS.

#### Scenario: Página de outra origem

- **GIVEN** uma página aberta em outro site no mesmo navegador
- **WHEN** ela faz uma requisição ao escritório identificada com a origem desse outro site
- **THEN** o serviço responde 403 e não executa a ação.

#### Scenario: Envio sem origem

- **WHEN** chega um envio de mensagem (ou qualquer POST) sem cabeçalho Origin correspondente
- **THEN** o serviço responde 403 e nada é entregue ao Orca.

#### Scenario: Nome de host desconhecido

- **WHEN** a requisição chega com um Host que não é da máquina nem está configurado
- **THEN** o serviço responde 403, protegendo contra DNS rebinding.

#### Scenario: Endereços na inicialização

- **WHEN** o serviço inicia
- **THEN** ele lista no console os endereços pelos quais o escritório pode ser aberto (loopback, endereços IPv4 da rede e origens configuradas).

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

### Requirement: Installable app

The office SHALL be installable as a standalone app (Progressive Web App) with its own name, an English description and the header logo as icon in the sizes platforms ask for (favicon, desktop, Android maskable and iOS home screen). Installing MUST NOT cache office data, conversations or app code: everything keeps coming from the local service, and only a page load that fails because the service is off SHALL show an offline notice with a retry button.

#### Scenario: Instalar pelo navegador

- **GIVEN** o escritório aberto em `127.0.0.1`, `localhost` ou por HTTPS
- **WHEN** o usuário escolhe "Instalar app" no Edge ou Chrome
- **THEN** o Orca Office abre em janela própria, com o ícone do logo no menu Iniciar e na barra de tarefas.

#### Scenario: Endereço sem conexão segura

- **WHEN** o escritório é aberto por um endereço de rede em HTTP simples
- **THEN** o navegador não oferece a instalação, e o escritório funciona normalmente na aba.

#### Scenario: Serviço desligado

- **GIVEN** o app instalado
- **WHEN** o usuário o abre com o serviço local desligado
- **THEN** aparece "Orca Office está offline" com instrução para iniciar o serviço e o botão "Tentar de novo".

#### Scenario: Dados sempre atuais

- **WHEN** o app instalado é aberto com o serviço ligado
- **THEN** inventário, histórico, telas e a versão do aplicativo vêm do serviço, nunca de uma cópia guardada.

### Requirement: Shared office preferences

The service SHALL store project visibility and expansion, the desktop sidebar, station width, view mode, camera framing, character position, city visibility and time mode in the office data folder. Only authenticated browsers SHALL read or update these preferences.

#### Scenario: Primeiro acesso após a atualização

- **GIVEN** um navegador com preferências locais de uma versão anterior
- **WHEN** o usuário abre o escritório autenticado
- **THEN** o serviço importa somente as preferências que ainda não foram salvas no servidor.

#### Scenario: Abrir o escritório em outro navegador

- **GIVEN** projetos ocultos e a cidade no modo de noite fixa
- **WHEN** o usuário entra em outro navegador, inclusive após reiniciar o serviço
- **THEN** a cena abre com os mesmos projetos ocultos, modo de visão e noite fixa.

#### Scenario: Alterações em projetos diferentes

- **WHEN** dois navegadores alteram a visibilidade de projetos diferentes
- **THEN** o serviço preserva ambas as alterações e atualiza as abas conectadas.

### Requirement: Offline notice language

The offline notice SHALL use the last effective language that browser received from the office, or the browser's own language (falling back to English) when none is known.

#### Scenario: Escritório estava em inglês

- **GIVEN** o escritório estava em inglês da última vez que foi aberto naquele navegador
- **WHEN** o app é aberto com o serviço desligado
- **THEN** o aviso offline e o botão aparecem em inglês.

#### Scenario: Nenhum idioma conhecido

- **GIVEN** o navegador nunca recebeu o idioma do escritório
- **WHEN** o app é aberto com o serviço desligado
- **THEN** o aviso usa o idioma do navegador se for português ou inglês, e inglês caso contrário.

### Requirement: Office settings storage

The service SHALL keep its own settings (currently the chosen language) in a file in the user's data folder, separate from Orca's files, and SHALL treat a missing or unreadable file as default settings. It MUST NOT write anywhere inside Orca's data.

#### Scenario: Primeira execução

- **WHEN** o serviço inicia sem arquivo de configuração
- **THEN** ele usa as configurações padrão (idioma automático) e só cria o arquivo quando alguém muda uma configuração.

#### Scenario: Arquivo corrompido

- **WHEN** o arquivo de configuração não pode ser lido ou tem conteúdo inválido
- **THEN** o serviço usa as configurações padrão e continua funcionando.

#### Scenario: Arquivos do Orca intactos

- **WHEN** o usuário troca o idioma do escritório
- **THEN** só o arquivo de configuração do escritório muda, e as configurações do Orca permanecem inalteradas.
