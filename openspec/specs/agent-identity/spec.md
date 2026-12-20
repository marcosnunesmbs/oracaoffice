# agent-identity Specification

## Purpose

Tornar cada sessão reconhecível por uma pessoa distinta e estável, com aparência, nome e retrato próprios, para que o usuário identifique o mesmo agente no cenário, no diretório e na estação.

## Scope

Incluído:
- Aparência variada e estável de cada personagem
- Nome aleatório e estável de cada agente
- Retrato (busto) do próprio personagem nas listas e na estação
- Logo do provedor (motor) do agente
- Modelo em uso e branch do workspace de cada agente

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

#### Scenario: Modelos dos agentes

- **WHEN** o escritório escolhe o modelo de um agente
- **THEN** ele vem dos modelos do escritório, do dia a dia à fantasia, combinando com o nome sorteado
- **AND** nunca é um dos modelos de tamanho infantil, que ficam só para o personagem do usuário
- **AND** o agente não leva espada, arco, varinha ou outra arma na mão.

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

### Requirement: Model and branch

The office SHALL show each agent's model and its workspace's branch: the station heading reads provider logo · model · project (branch) · state, and directory rows and the room's station list show the model and the branch. The model SHALL carry Orca's name for it (e.g. "Opus 5.5"), else its id. A model Orca didn't record, or a missing branch (detached, not a git repository), SHALL be left out, never guessed.

#### Scenario: Modelo e branch conhecidos

- **GIVEN** um agente Claude no projeto `web-app`, num worktree na branch `main`, cuja sessão usa `claude-opus-5-5`
- **WHEN** o usuário abre a estação desse agente
- **THEN** o cabeçalho mostra o logo do Claude · Opus 5.5 · web-app (main) · o estado
- **AND** a linha do diretório mostra o logo, "Opus 5.5" e "main" abaixo do título.

#### Scenario: Nome do modelo ainda desconhecido

- **GIVEN** uma sessão cujo modelo o Orca ainda não nomeou no seu catálogo
- **WHEN** ela aparece no diretório
- **THEN** o id do modelo aparece no lugar do nome
- **AND** o nome substitui o id assim que o catálogo é lido.

#### Scenario: Sem modelo ou sem branch

- **GIVEN** um agente de terminal sem modelo registrado, numa pasta que não é um repositório git
- **WHEN** ele aparece no diretório e na estação
- **THEN** nem modelo nem branch aparecem, e o restante da linha fica como antes.

### Requirement: Model data exposure

To learn a session's model the server MAY read Orca's local session records, read-only. Only the model id and Orca's display name for it SHALL reach the browser; nothing else from those records (accounts, folders, provider handles) MAY leave the server. When the records can't be read, the last known models SHALL stay.

#### Scenario: Registro com dados de conta

- **GIVEN** um registro de sessão do Orca com a pasta da conta e o modelo `claude-opus-5-5`
- **WHEN** o inventário chega ao navegador
- **THEN** a pessoa traz apenas `claude-opus-5-5` e "Opus 5.5"
- **AND** nenhum outro campo do registro aparece.

#### Scenario: Registros ocupados

- **GIVEN** modelos já conhecidos e o banco do Orca momentaneamente bloqueado
- **WHEN** chega a próxima leitura do inventário
- **THEN** os agentes continuam mostrando os modelos anteriores.
