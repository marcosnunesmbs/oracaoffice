# office-presence Specification

## Purpose

Permitir que uma pessoa localize os projetos do Orca e acompanhe o trabalho das sessões pelo espaço e pelos gestos do escritório.

## Requirements

### Requirement: Project rooms

The office SHALL display a room for every registered local project and identify its agents by session, provider and workspace.

#### Scenario: Projeto vazio

- **WHEN** o inventário inclui um projeto sem sessões
- **THEN** a vista geral e o diretório mostram a sala identificada com zero agentes.

#### Scenario: Dois agentes do mesmo provedor

- **WHEN** duas sessões Codex têm o mesmo título em worktrees distintos
- **THEN** cada uma ocupa sua estação e informa projeto, worktree e provedor ao ser selecionada.

### Requirement: Stable seating

The office SHALL expand seating within a project room while retaining existing station assignments.

#### Scenario: Ilha cheia

- **WHEN** entra uma sessão e todos os lugares estão ocupados
- **THEN** a sala recebe outro módulo ou ilha e as sessões anteriores mantêm seus lugares, inclusive ao recarregar no mesmo navegador.

### Requirement: Visible activity

The office SHALL reflect the latest reported session state in the avatar and station, with room-level working and attention counts.

#### Scenario: Turno em andamento

- **WHEN** o Orca informa atividade
- **THEN** o personagem trabalha à mesa ou retorna a ela e a placa contabiliza a sessão imediatamente.

#### Scenario: Sessão disponível ou adormecida

- **WHEN** o agente termina seu turno ou o Orca confirma repouso
- **THEN** ele pode circular até o café ou o sofá, mantendo seu crachá, a mesa e o estado específico visíveis.

#### Scenario: Pedido de intervenção

- **WHEN** o Orca sinaliza que a sessão aguarda o usuário
- **THEN** a estação e a porta exibem o pedido de atenção.

### Requirement: Turn notifications

The office SHALL announce each newly observed turn completion once and reserve task-completion wording for an explicitly confirmed task outcome.

#### Scenario: Resposta recebida

- **WHEN** um turno observado em execução termina
- **THEN** um balão aparece na mesa com um trecho da resposta disponível ou um aviso de fim de turno, seguido de um indicador até a consulta.

#### Scenario: Carga inicial ou repetição

- **WHEN** a primeira leitura contém turnos antigos ou chega novamente a mesma atualização
- **THEN** nenhum balão é disparado para esses turnos.

### Requirement: Interrupted inventory

The office SHALL identify stale or incomplete observations and restore live state automatically when the local runtime becomes available.

#### Scenario: Falha ou lista parcial

- **WHEN** a consulta falha ou uma sessão deixa de aparecer sem confirmação de encerramento
- **THEN** o escritório preserva a última posição e sinaliza incerteza com o horário da leitura válida.

#### Scenario: Reconexão

- **WHEN** o Orca volta a responder após uma lacuna
- **THEN** o escritório reconcilia as estações e retoma as atualizações sem anunciar conclusões inferidas durante a lacuna.
