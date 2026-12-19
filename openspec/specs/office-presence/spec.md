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
- **THEN** a sala recebe outro módulo ou ilha e as sessões anteriores mantêm seus lugares, inclusive ao abrir o escritório em outro navegador.

### Requirement: Visible activity

The office SHALL reflect the latest reported session state in the avatar and station, with room-level working and attention counts.

#### Scenario: Turno em andamento

- **WHEN** o Orca informa atividade
- **THEN** o personagem trabalha à mesa ou retorna a ela e a placa contabiliza a sessão imediatamente.

#### Scenario: Sessão disponível ou adormecida

- **WHEN** o agente termina seu turno ou o Orca confirma repouso
- **THEN** ele pode deixar a mesa para as ilhas de lazer ou para um sofá (conforme `office-life`), mantendo sua etiqueta, a mesa reservada e o estado específico visíveis.

#### Scenario: Pedido de intervenção

- **WHEN** o Orca sinaliza que a sessão aguarda o usuário
- **THEN** o personagem fica à mesa com a mão erguida, o piso da estação acende em laranja pulsante e a etiqueta "Aguardando você" aparece sobre a mesa
- **AND** a placa da sala, o diretório e o contador "aguardando" do topo exibem o pedido.

### Requirement: Turn notifications

The office SHALL announce each newly observed turn completion once and reserve task-completion wording for an explicitly confirmed task outcome.

#### Scenario: Resposta recebida

- **WHEN** um turno observado em execução termina
- **THEN** um balão aparece sobre o personagem com o começo da resposta disponível ou o aviso "Turno encerrado", seguido de um indicador até a consulta.

#### Scenario: Carga inicial ou repetição

- **WHEN** a primeira leitura contém turnos antigos ou chega novamente a mesma atualização
- **THEN** nenhum balão é disparado para esses turnos.

### Requirement: Unread turn highlight

The office SHALL keep each announced turn completion highlighted until the user consults that agent or the agent resumes work, using a green glow distinct from the attention color.

#### Scenario: Destaque persistente

- **WHEN** um fim de turno é anunciado e o usuário ainda não selecionou o agente
- **THEN** o balão permanece sobre o personagem e pulsa em brilho verde
- **AND** o busto do agente na lista lateral pisca em verde, de forma distinta do anel fixo de "Trabalhando" e do laranja de "Aguardando você".

#### Scenario: Permanece à mesa até a consulta

- **WHEN** o agente está destacado com resposta não lida
- **THEN** ele permanece sentado à sua mesa, sem ir às ilhas de lazer nem conversar com outros agentes
- **AND** depois de selecionado ele continua à mesa por alguns segundos antes de voltar à rotina de pausas.

#### Scenario: Consulta pelo usuário

- **WHEN** o usuário seleciona o agente pelo avatar, pela etiqueta, pela mesa, pela linha ou busto da lista lateral ou pelo roster de estações
- **THEN** o balão, o brilho e o busto piscando desaparecem e não voltam para aquele turno.

#### Scenario: Agente volta a trabalhar

- **WHEN** o agente destacado volta ao estado "Trabalhando" antes de ser selecionado
- **THEN** o destaque é removido sem esperar a consulta.

#### Scenario: Vários avisos à distância

- **WHEN** a câmera está afastada e há vários agentes destacados
- **THEN** cada balão se reduz a um marcador compacto brilhante, e o trecho da resposta volta a aparecer quando a câmera se aproxima.

#### Scenario: Mesmo destaque de "Aguardando você", em verde

- **GIVEN** um agente com fim de turno ainda não consultado
- **WHEN** o usuário olha o escritório
- **THEN** o chão da mesa dele pulsa em verde e a etiqueta de estado da mesa fica verde
- **AND** a barra do topo mostra, ao lado de "aguardando", o botão verde "Terminei aqui N", cuja lista mostra os agentes que terminaram o turno e leva a cada um deles, a placa da sala soma "N concluído(s)", e a lâmpada do agente no diretório e o botão dele na lista de estações ficam verdes
- **AND** quando o mesmo agente ou a mesma sala também tem alguém em "Aguardando você", o laranja prevalece
- **AND** tudo volta ao normal assim que o agente é consultado ou volta a trabalhar.

### Requirement: Unread highlight persistence

The office SHALL preserve unread turn highlights across reloads and signed-in browsers, dropping those whose agent left the inventory or resumed work.

#### Scenario: Recarregar a página

- **WHEN** a página é recarregada com avisos ainda não consultados
- **THEN** os mesmos agentes reaparecem destacados com o mesmo trecho da resposta.

#### Scenario: Leitura compartilhada

- **WHEN** o usuário abre um agente com um aviso em um navegador
- **THEN** o aviso desaparece nos outros navegadores conectados
- **AND** a confirmação de um turno anterior preserva o destaque de um turno mais recente.

#### Scenario: Aviso obsoleto após recarregar

- **WHEN** após recarregar, o inventário mostra que o agente destacado está trabalhando ou não existe mais
- **THEN** o aviso guardado é descartado e nenhum destaque é exibido para ele.

### Requirement: Interrupted inventory

The office SHALL identify stale or incomplete observations and restore live state automatically when the local runtime becomes available.

#### Scenario: Falha ou lista parcial

- **WHEN** a consulta falha ou uma sessão deixa de aparecer sem confirmação de encerramento
- **THEN** o escritório preserva a última posição e sinaliza incerteza com o horário da leitura válida.

#### Scenario: Sessão encerrada

- **WHEN** uma sessão fica fora de todas as leituras completas do inventário por 1 minuto (chat) ou 5 minutos (agente de terminal), contados da primeira leitura completa em que faltou
- **THEN** o agente sai do escritório e seu aviso de turno pendente é descartado; leituras parciais ou com falha não contam como ausência, e se a sessão voltar antes do prazo ela reaparece com o estado lido e o prazo recomeça do zero.

#### Scenario: Reconexão

- **WHEN** o Orca volta a responder após uma lacuna
- **THEN** o escritório reconcilia as estações e retoma as atualizações sem anunciar conclusões inferidas durante a lacuna.
