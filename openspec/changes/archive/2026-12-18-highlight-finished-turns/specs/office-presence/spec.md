# Spec Delta

## MODIFIED Requirements

### Requirement: Turn notifications

The office SHALL announce each newly observed turn completion once and reserve task-completion wording for an explicitly confirmed task outcome.

#### Scenario: Resposta recebida

- **WHEN** um turno observado em execução termina
- **THEN** um balão aparece sobre o personagem com o começo da resposta disponível ou o aviso "Turno encerrado", seguido de um indicador até a consulta.

#### Scenario: Carga inicial ou repetição

- **WHEN** a primeira leitura contém turnos antigos ou chega novamente a mesma atualização
- **THEN** nenhum balão é disparado para esses turnos.

## ADDED Requirements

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

### Requirement: Unread highlight persistence

The office SHALL preserve unread turn highlights across page reloads in the same browser, dropping those whose agent left the inventory or resumed work.

#### Scenario: Recarregar a página

- **WHEN** a página é recarregada com avisos ainda não consultados
- **THEN** os mesmos agentes reaparecem destacados com o mesmo trecho da resposta.

#### Scenario: Aviso obsoleto após recarregar

- **WHEN** após recarregar, o inventário mostra que o agente destacado está trabalhando ou não existe mais
- **THEN** o aviso guardado é descartado e nenhum destaque é exibido para ele.
