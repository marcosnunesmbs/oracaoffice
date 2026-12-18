# Spec Delta

## ADDED Requirements

### Requirement: Skill suggestions in the message field

The station SHALL suggest the skills installed for the selected agent's provider when the message starts with "/", for chat sessions of any provider, and insert the chosen skill in that provider's invocation form ("$<nome> " for Codex, "/<nome> " otherwise) without sending it.

#### Scenario: Abrir sugestões

- **WHEN** o usuário digita "/" no início do campo de mensagem de uma sessão de chat de qualquer provedor
- **THEN** aparece uma lista com nome e descrição das skills instaladas para esse provedor.

#### Scenario: Filtrar e escolher

- **WHEN** o usuário continua digitando após "/" e escolhe uma skill com o teclado (setas e Enter ou Tab) ou com o mouse
- **THEN** a lista mostra só as skills cujo nome contém o texto digitado
- **AND** o início do campo passa a ser "/<nome> " (ou "$<nome> " numa sessão Codex), o foco continua no campo e nada é enviado até o usuário confirmar o envio.

#### Scenario: Fechar sem escolher

- **WHEN** o usuário pressiona Esc, apaga a "/" ou o texto deixa de começar com "/"
- **THEN** a lista fecha e o rascunho permanece como está.

#### Scenario: Skill do Codex

- **WHEN** o usuário escolhe uma skill numa sessão de chat Codex
- **THEN** o campo recebe "$<nome> ", a forma de invocação de skills do Codex.

#### Scenario: Agente de terminal

- **WHEN** a estação é de um agente de terminal
- **THEN** digitar "/" não abre sugestões e a mensagem segue sendo enviada como texto normal.

#### Scenario: Lista indisponível

- **WHEN** o Orca não consegue listar as skills ou não há nenhuma para o provedor
- **THEN** a lista não aparece, ou indica que não há skills, e o envio de mensagens continua funcionando.

### Requirement: Installed skills exposure

The local service SHALL expose the installed skills with only name, description and providers, reading the Orca runtime at most about once a minute and only when a station requests the list.

#### Scenario: Somente metadados

- **WHEN** a estação pede a lista de skills
- **THEN** a resposta traz só nome, descrição e provedores de cada skill, sem caminhos de arquivo, conteúdo das skills ou identificadores internos.

#### Scenario: Leituras repetidas

- **WHEN** várias estações pedem a lista dentro de um minuto
- **THEN** o serviço responde a partir da última leitura, sem consultar o Orca novamente.
