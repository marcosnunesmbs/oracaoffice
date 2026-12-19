# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
