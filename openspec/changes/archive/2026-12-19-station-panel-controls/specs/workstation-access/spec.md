# Spec Delta

## ADDED Requirements

### Requirement: Minimize conversation panel
The station SHALL provide a minimize action alongside the close action, collapsing the conversation panel into a compact bar at the bottom-right corner without ending the session or losing the draft.

#### Scenario: Minimizar conversa
- **WHEN** o usuário clica no botão de minimizar no cabeçalho da estação
- **THEN** o painel recolhe para uma barra compacta no canto inferior direito exibindo avatar, identificação, estado atual e ações de restaurar e fechar
- **AND** o cenário 3D fica desobstruído e o rascunho em edição é preservado.

#### Scenario: Restaurar conversa minimizada
- **GIVEN** a estação está minimizada
- **WHEN** o usuário clica na barra compacta ou no botão de restaurar
- **THEN** o painel volta ao estado expandido exibindo o histórico atualizado e o rascunho preservado.

#### Scenario: Selecionar outra sessão enquanto minimizado
- **GIVEN** a estação está minimizada
- **WHEN** o usuário seleciona outro agente ou terminal
- **THEN** o painel abre expandido diretamente na nova sessão selecionada.

#### Scenario: Fechar conversa minimizada
- **GIVEN** a estação está minimizada
- **WHEN** o usuário clica no botão de fechar da barra compacta
- **THEN** a estação é fechada e a barra compacta desaparece.

### Requirement: Desktop conversation width presets
On desktop viewports wider than 650 px, the station SHALL provide a width toggle displaying a width symbol followed by the current preset letter (`S`, `M`, or `L`) that cycles the panel width across small (400 px), medium (560 px), and large (740 px), persisting the selection locally and keeping the navigation pad clear of the panel.

#### Scenario: Alternar largura no desktop
- **GIVEN** a janela está em modo desktop (largura maior que 650 px) e a estação está aberta no padrão `S` (400 px)
- **WHEN** o usuário clica no botão de largura
- **THEN** o botão passa a exibir `M` e o painel amplia para 560 px
- **AND** o clique seguinte alterna para `L` (740 px) e o próximo retorna para `S` (400 px).

#### Scenario: Persistir largura escolhida
- **GIVEN** o usuário selecionou a largura `L` no desktop
- **WHEN** a página é recarregada e uma estação é aberta
- **THEN** a estação abre diretamente na largura `L`.

#### Scenario: Oculto no modo mobile
- **GIVEN** a janela tem largura menor ou igual a 650 px
- **WHEN** a estação é aberta
- **THEN** o botão de alternar largura não é exibido e o painel utiliza a largura responsiva padrão da tela.

#### Scenario: Controles de navegação acompanham a largura
- **GIVEN** a estação está aberta no desktop com o direcional visível
- **WHEN** o usuário alterna entre `S`, `M` e `L` ou minimiza o painel
- **THEN** o direcional se reposiciona para permanecer visível sem ser coberto pelo painel.

### Requirement: Inline icon send button
The message composer SHALL place an icon-only send button next to the text area with an accessible "Enviar" label, while keeping slash skill suggestions anchored above the composer.

#### Scenario: Enviar ao lado do campo de texto
- **WHEN** a estação exibe o formulário de mensagem
- **THEN** o botão de envio aparece ao lado direito do campo de texto exibindo apenas o ícone de envio com rótulo acessível "Enviar".

#### Scenario: Sugestões de skills preservadas
- **WHEN** o usuário digita "/" no início do campo de mensagem em uma sessão de chat
- **THEN** a lista de sugestões de skills abre alinhada acima do compositor sem ser sobreposta ou cortada pelo botão lateral.
