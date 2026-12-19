# workstation-access Specification

## Purpose

Dar acesso à conversa ou ao terminal apropriado a partir de qualquer personagem e de sua estação de trabalho no escritório.

## Requirements

### Requirement: Select a station

The office SHALL open the same station from its desk or avatar anywhere in the office, preserving session identity during movement.

#### Scenario: Clique no café

- **WHEN** o usuário clica em um personagem que está caminhando fora da sala
- **THEN** abre imediatamente o painel da estação com projeto, provedor e estado, e a câmera vai até o personagem e o acompanha enquanto ele caminha (conforme `office-navigation`).

#### Scenario: Volta ao escritório

- **WHEN** o usuário fecha a estação ampliada
- **THEN** ele volta à vista geral e consegue selecionar outra pessoa.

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

### Requirement: Safe message delivery

The office MUST deliver each submitted message at most once, MUST refuse new deliveries while the inventory is stale, and SHALL keep a separate draft and at most one pending send per session.

#### Scenario: Repetição do mesmo envio

- **GIVEN** um envio foi aceito com um identificador de ação
- **WHEN** a mesma ação chega novamente com o mesmo destino e texto em até 1 hora
- **THEN** o serviço devolve o recibo original sem entregar a mensagem outra vez.

#### Scenario: Identificador reaproveitado

- **WHEN** um identificador de ação já usado chega com outro destino ou outro texto
- **THEN** o envio é recusado como conflito.

#### Scenario: Inventário desatualizado

- **WHEN** a última leitura válida do Orca tem mais de 60 segundos ou terminou em erro
- **THEN** o novo envio é recusado com o aviso "Inventário desatualizado. Aguarde a reconexão." e o texto permanece no painel.

#### Scenario: Mensagem inválida

- **WHEN** o texto está vazio, passa de 16.000 caracteres ou falta o identificador da ação
- **THEN** o envio é recusado e nada é entregue ao Orca.

#### Scenario: Rascunhos e envio pendente

- **GIVEN** o usuário começou a escrever para um agente e trocou de estação
- **WHEN** volta à estação desse agente na mesma página
- **THEN** o rascunho continua lá
- **AND** enquanto um envio para essa sessão está pendente, um segundo envio para ela não é iniciado.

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

### Requirement: Formatted agent replies

The station history SHALL render the agent's messages as formatted text (headings, emphasis, code, quotes, lists, separators and links) and SHALL show the user's own messages exactly as typed. Only web and e-mail links SHALL be followable, in a new tab. Raw HTML in a message MUST be shown as text, never interpreted.

#### Scenario: Resposta com código e lista

- **WHEN** o agente responde com uma lista e um bloco de código
- **THEN** a estação mostra a lista com marcadores e o código em bloco monoespaçado, preservando os espaços.

#### Scenario: Link da web

- **WHEN** a resposta contém um link https
- **THEN** ele abre numa nova aba, sem dar à página aberta acesso ao escritório.

#### Scenario: Link para arquivo local

- **WHEN** a resposta contém um link `file://`
- **THEN** aparece só o texto do link, com o caminho ao passar o mouse, sem navegação.

#### Scenario: Mensagem do usuário

- **WHEN** o usuário envia texto com asteriscos ou crases
- **THEN** a mensagem dele aparece no histórico exatamente como foi digitada.

#### Scenario: HTML na resposta

- **WHEN** a resposta contém marcação HTML
- **THEN** a marcação aparece como texto, sem executar nada.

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
