# Proposal

## Why

Quem acompanha vários projetos no Orca precisa percorrer abas para descobrir quem está trabalhando e onde responder. Um escritório 3D local pode reunir essa atividade e abrir a sessão certa a partir do personagem.

## What Changes

- Mostrar cada projeto em uma sala com ilhas de mesas expansíveis, inclusive quando estiver vazio.
- Representar cada sessão por um personagem identificável, com circulação pela área comum e avisos de fim de turno.
- Abrir a estação pelo personagem ou pela mesa para continuar uma conversa ou acompanhar a tela de um terminal.

## Capabilities

### New Capabilities

- `office-presence` organiza os projetos, sessões e mudanças de estado no espaço 3D.
- `workstation-access` permite selecionar uma estação, ler e responder à sessão e acompanhar terminais vinculados ou compartilhados.

### Modified Capabilities

## Impact

Aplicação local nova em Node.js e TypeScript com React, Vite, Three.js e React Three Fiber. Consome a CLI do Orca, distribui atualizações por SSE e reutiliza os modelos de `assets/kit-office`. O Orca continua responsável pelos processos e históricos.
