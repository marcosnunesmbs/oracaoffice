# Spec Delta

## MODIFIED Requirements

### Requirement: Continue the conversation

The station SHALL display the selected session’s available history and route each submitted message to that same session using its supported delivery channel.

#### Scenario: Chat disponível

- **WHEN** o usuário responde enquanto o personagem está longe da mesa
- **THEN** o envio ocorre imediatamente para o ID do chat e o painel acompanha a resposta.

#### Scenario: Chat ocupado

- **WHEN** o runtime aceita a mensagem na fila porque o agente começou um turno entre a última leitura e o envio
- **THEN** o painel indica que ela aguarda processamento.

#### Scenario: Agente trabalhando

- **WHEN** a estação mostra um agente com turno em andamento
- **THEN** o campo de mensagem e o botão Enviar ficam desabilitados com o aviso "Aguarde o agente terminar o turno."
- **AND** o rascunho é preservado e o campo volta a ficar disponível quando o turno termina.

#### Scenario: Agente de terminal disponível

- **WHEN** o usuário escolhe enviar uma mensagem ao agente com caixa de mensagens acessível
- **THEN** a estação identifica a entrega como mensagem ao agente e exibe o recibo.

#### Scenario: Repouso ou entrega incerta

- **WHEN** o destino está indisponível ou o envio perde a confirmação
- **THEN** o painel preserva o texto e indica a situação, sem reenvio automático ou abertura de outra sessão.

## ADDED Requirements

### Requirement: Turn activity in the conversation

The station SHALL show the messages of a running turn and an animated activity indicator at the end of the conversation while the agent works, naming the running tool when Orca reports it.

#### Scenario: Turno longo

- **WHEN** o agente já trocou várias mensagens e chamadas de ferramenta no turno atual
- **THEN** a conversa mostra as mensagens desse turno, até o limite de registros que o Orca fornece, e não apenas a última.

#### Scenario: Indicador de execução

- **WHEN** o turno está em andamento
- **THEN** o fim da conversa mostra três pontos animados
- **AND** quando o Orca informa uma ferramenta em execução, o indicador mostra "Usando <ferramenta>…".

#### Scenario: Fim do turno

- **WHEN** o turno termina
- **THEN** o indicador some e a resposta final aparece no fim da conversa.

### Requirement: Waiting-for-user notice

The station SHALL replace the message field with a notice when the agent waits for the user, explaining that confirmations, permissions and choices are answered in Orca, and offer a shortcut that asks Orca to show that session.

#### Scenario: Agente aguardando você

- **WHEN** a estação mostra um agente em "Aguardando você"
- **THEN** no lugar do campo de mensagem aparece o aviso de que o pedido deve ser respondido no Orca, com o botão "Abrir no Orca"
- **AND** nenhuma mensagem é enviada a partir do escritório enquanto o pedido estiver aberto.

#### Scenario: Abrir no Orca

- **WHEN** o usuário clica em "Abrir no Orca" e o Orca confirma que mostrou a sessão
- **THEN** a estação indica que a sessão foi aberta no Orca.

#### Scenario: Chat aberto pelo projeto

- **WHEN** o usuário clica em "Abrir no Orca" para um chat, que o Orca não consegue mostrar diretamente, e o Orca abre o projeto da sessão
- **THEN** a estação informa que o projeto foi aberto no Orca e o título da aba a procurar.

#### Scenario: Orca não confirma

- **WHEN** o Orca não consegue mostrar a sessão ou não confirma
- **THEN** a estação informa o projeto e o título da sessão para o usuário abri-la no Orca, sem tentar outra ação.

#### Scenario: Pedido resolvido

- **WHEN** o agente deixa o estado "Aguardando você"
- **THEN** o aviso some e o campo volta ao comportamento correspondente ao novo estado.
