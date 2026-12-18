# workstation-access Specification

## Purpose

Dar acesso à conversa ou ao terminal apropriado a partir de qualquer personagem e de sua estação de trabalho no escritório.

## Requirements

### Requirement: Select a station

The office SHALL open the same station from its desk or avatar anywhere in the office, preserving session identity during movement.

#### Scenario: Clique no café

- **WHEN** o usuário clica em um personagem que está caminhando fora da sala
- **THEN** abre imediatamente o painel da estação com projeto, provedor e estado, e a câmera enquadra a mesa.

#### Scenario: Volta ao escritório

- **WHEN** o usuário fecha a estação ampliada
- **THEN** ele volta à vista geral e consegue selecionar outra pessoa.

### Requirement: Continue the conversation

The station SHALL display the selected session’s available history and route each submitted message to that same session using its supported delivery channel.

#### Scenario: Chat disponível

- **WHEN** o usuário responde enquanto o personagem está longe da mesa
- **THEN** o envio ocorre imediatamente para o ID do chat e o painel acompanha a resposta.

#### Scenario: Chat ocupado

- **WHEN** o runtime aceita a mensagem na fila
- **THEN** o painel indica que ela aguarda processamento.

#### Scenario: Agente de terminal disponível

- **WHEN** o usuário escolhe enviar uma mensagem ao agente com caixa de mensagens acessível
- **THEN** a estação identifica a entrega como mensagem ao agente e exibe o recibo.

#### Scenario: Repouso ou entrega incerta

- **WHEN** o destino está indisponível ou o envio perde a confirmação
- **THEN** o painel preserva o texto e indica a situação, sem reenvio automático ou abertura de outra sessão.

### Requirement: Terminal screens

The station SHALL offer a readable, updating view of the selected Orca terminal and distinguish a project terminal from a confirmed agent terminal.

#### Scenario: Terminal compartilhado

- **WHEN** o usuário abre na bancada lateral um terminal sem vínculo confirmado com um agente
- **THEN** o monitor ampliado exibe o quadro atual daquele terminal e acompanha as mudanças enquanto estiver aberto.

#### Scenario: Terminal vinculado

- **WHEN** o usuário seleciona um agente associado a um painel de terminal
- **THEN** a mesa oferece a tela desse painel e identifica separadamente a transcrição disponível.

#### Scenario: Troca de monitor

- **WHEN** o usuário troca de estação enquanto a leitura anterior está pendente
- **THEN** a nova estação exibe somente dados do destino selecionado e informa se a tela está indisponível.
