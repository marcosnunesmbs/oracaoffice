# agent-identity Specification

## Purpose

Tornar cada sessão reconhecível por uma pessoa distinta e estável, com aparência, nome e retrato próprios, para que o usuário identifique o mesmo agente no cenário, no diretório e na estação.

## Scope

Incluído:
- Aparência variada e estável de cada personagem
- Nome aleatório e estável de cada agente
- Retrato (busto) do próprio personagem nas listas e na estação
- Logo do provedor (motor) do agente

Fora do escopo:
- Identificação da sessão no Orca (ID, provedor, worktree) — ver `office-presence`
- Comportamento e deslocamento dos personagens — ver `office-life`

## Requirements

### Requirement: Diverse, stable appearance

The office SHALL give each session a character whose model, figure, age, build, facial expression, skin, hair and clothing colors are derived from the session identity, so that sessions look different from each other and each session looks the same on every load.

#### Scenario: Recarregar a página

- **GIVEN** uma sessão foi exibida com certa aparência
- **WHEN** o usuário recarrega o escritório ou abre em outro navegador
- **THEN** o personagem dessa sessão tem exatamente a mesma aparência.

#### Scenario: Várias sessões

- **WHEN** o escritório exibe várias sessões
- **THEN** os personagens variam entre si em modelo, cores e proporções, em vez de repetir um único boneco.

### Requirement: Agent names

The office SHALL assign each session a random first name and surname, chosen deterministically from the session identity and consistent with the character's figure, and SHALL show it wherever the agent is listed or selected.

#### Scenario: Nome em todos os lugares

- **WHEN** um agente aparece no diretório, nas listas dos contadores, na lista de estações da sala ou na estação aberta
- **THEN** ele é identificado pelo nome completo
- **AND** a etiqueta sobre o personagem no cenário mostra o primeiro nome e o provedor.

#### Scenario: Nome estável

- **WHEN** a página é recarregada
- **THEN** cada agente mantém o mesmo nome.

#### Scenario: Primeiro nome repetido

- **WHEN** dois agentes recebem o mesmo primeiro nome
- **THEN** o sobrenome os distingue na maior parte dos casos
- **AND** a coincidência total de nomes é possível e não impede a seleção correta, que continua baseada na sessão.

### Requirement: Agent portrait

The office SHALL show a head-and-shoulders portrait rendered from the agent's own character next to its name in lists and in the station header, with a state indication.

#### Scenario: Retrato com estado

- **WHEN** um agente é listado
- **THEN** o retrato mostra o mesmo rosto, cabelo e roupa do personagem no cenário
- **AND** recebe um anel verde quando trabalhando, laranja quando aguarda o usuário, e aparência esmaecida quando em repouso ou com estado desconhecido.

#### Scenario: Retrato ainda não disponível

- **WHEN** o retrato ainda está sendo gerado
- **THEN** as iniciais do nome aparecem no lugar até a imagem ficar pronta.

### Requirement: Provider logo

The office SHALL show the logo of the agent's provider (Claude, Codex, Antigravity, Copilot, Gemini, including their known aliases) next to the agent's name in the tag above the character, in the directory row and in the station heading, and next to the usage chips. When the provider is not recognized, its name SHALL appear as text instead.

#### Scenario: Provedor conhecido

- **GIVEN** um agente Claude
- **WHEN** ele aparece no cenário e no diretório
- **THEN** a etiqueta sobre o personagem mostra o logo do Claude ao lado do primeiro nome
- **AND** a linha do diretório mostra o mesmo logo.

#### Scenario: Provedor desconhecido

- **GIVEN** um agente de um provedor que o escritório não conhece
- **WHEN** ele aparece no cenário e no diretório
- **THEN** o nome do provedor aparece em texto no lugar do logo.
