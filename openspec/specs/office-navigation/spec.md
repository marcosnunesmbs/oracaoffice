# office-navigation Specification

## Purpose

Permitir que o usuário percorra o escritório e chegue rapidamente a qualquer sala, agente ou terminal — pela câmera, pelo teclado, pelos contadores do topo ou pelo diretório lateral — com a maior área possível dedicada ao cenário.

## Scope

Incluído:
- Enquadramento automático, persistência e acompanhamento de agentes pela câmera
- Controle manual da câmera (mouse, botões na tela e teclado)
- Tela cheia do cenário
- Contadores do topo com listas de seleção
- Diretório lateral expansível e busca

Fora do escopo:
- Conteúdo do painel da estação — ver `workstation-access`
- Nomes e retratos — ver `agent-identity`

## Requirements

### Requirement: Automatic framing

The office SHALL frame the whole floor in the overview and SHALL move the camera to the selected room, leisure island or agent, restoring the last free camera position on reload when nothing is selected.

#### Scenario: Selecionar uma sala

- **WHEN** o usuário seleciona um projeto
- **THEN** a câmera se desloca suavemente até a sala desse projeto.

#### Scenario: Recarregar sem seleção

- **GIVEN** o usuário posicionou a câmera manualmente
- **WHEN** recarrega a página sem nada selecionado
- **THEN** o escritório reabre com a mesma posição de câmera.

### Requirement: Follow the selected agent

The camera SHALL keep the selected agent in view while it walks, until the user moves the camera sideways or forward; turning and zooming MUST NOT stop the follow.

#### Scenario: Agente caminhando

- **GIVEN** um agente disponível foi selecionado
- **WHEN** ele caminha do café até outra ilha
- **THEN** a câmera o acompanha e ele permanece enquadrado.

#### Scenario: Usuário desloca a câmera

- **WHEN** o usuário move a câmera pelas setas ou pelos botões de deslocamento
- **THEN** o acompanhamento é interrompido
- **AND** o botão de centralizar ou a tecla Home voltam a enquadrar e acompanhar o agente.

### Requirement: Manual camera control

The office SHALL let the user orbit and zoom with the mouse, and SHALL provide on-screen buttons and keyboard shortcuts to move, turn, zoom and re-center the camera, keeping it within the office bounds.

#### Scenario: Botões na tela

- **WHEN** o usuário clica em um botão de aproximar, afastar, girar ou mover
- **THEN** a câmera dá um passo visível naquela direção
- **AND** mantendo o botão pressionado, o movimento continua até soltá-lo.

#### Scenario: Teclado

- **WHEN** o usuário pressiona as setas ou W/A/S/D, Shift+setas ou Q/E, +/−, PageUp/PageDown ou Home
- **THEN** a câmera se move, gira, aproxima ou afasta, ou volta a enquadrar a seleção, respectivamente.

#### Scenario: Digitando uma mensagem

- **WHEN** o foco está em um campo de texto, na estação, no diretório ou em uma lista aberta
- **THEN** as teclas não movem a câmera.

#### Scenario: Limite do escritório

- **WHEN** o usuário continua movendo a câmera em direção à borda
- **THEN** o ponto de foco para pouco além das paredes externas.

### Requirement: Fullscreen office

The office SHALL offer a fullscreen mode that shows only the 3D office while keeping the counters, station panel, alerts and camera controls visible inside it.

#### Scenario: Entrar e sair

- **WHEN** o usuário aciona a tela cheia e depois pressiona Esc ou o botão de sair
- **THEN** o cenário ocupa a tela inteira com os painéis sobrepostos e, ao sair, volta ao layout normal.

#### Scenario: Navegador sem API de tela cheia

- **WHEN** o navegador recusa a tela cheia
- **THEN** o cenário ocupa toda a janela como sobreposição, com o mesmo comportamento de saída.

### Requirement: Counter menus

Each counter in the top bar (salas, agentes, trabalhando, terminais, aguardando) SHALL open a list of the items it counts, scoped to the selected room when there is one, and picking an item SHALL select it and move the camera there.

#### Scenario: Da sala ao agente

- **GIVEN** a vista geral está aberta
- **WHEN** o usuário abre "salas" e escolhe um projeto
- **THEN** o escritório foca nessa sala e o contador "agentes" passa a contar só os agentes dela
- **AND** ao abrir "agentes" e escolher um, a estação desse agente abre e a câmera vai até ele.

#### Scenario: Lista vazia

- **WHEN** o usuário abre "trabalhando" e ninguém está trabalhando
- **THEN** a lista informa que não há ninguém nessa condição.

#### Scenario: Fechar a lista

- **WHEN** a lista está aberta e o usuário clica fora dela ou pressiona Esc
- **THEN** a lista fecha sem alterar a seleção
- **AND** com a lista aberta, ↑ e ↓ percorrem os itens.

### Requirement: Project directory

The sidebar SHALL list every project with its agent count and activity indicator, SHALL let each project with agents expand to list them with portrait, name, session title, provider and time since the last update, and SHALL search by project name, agent name, session title or provider.

#### Scenario: Expandir projeto

- **WHEN** o usuário expande um projeto
- **THEN** os agentes dele aparecem abaixo, e o estado expandido é mantido ao recarregar.

#### Scenario: Projeto sem agentes

- **WHEN** o projeto não tem sessões
- **THEN** ele não pode ser expandido, mas continua selecionável.

#### Scenario: Seleção pelo cenário

- **WHEN** o usuário seleciona um agente clicando nele no cenário
- **THEN** o projeto desse agente se expande no diretório e o agente aparece destacado.

#### Scenario: Busca por agente

- **WHEN** a busca corresponde apenas a agentes de um projeto
- **THEN** o projeto aparece expandido mostrando só os agentes encontrados.
