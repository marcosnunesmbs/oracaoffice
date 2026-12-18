# Proposal

## Why

Os agentes do escritório param quando o provedor atinge o limite de uso — hoje o Codex está em 100% da janela de 5 horas — e nada no Orca Office explica isso: o usuário só descobre ao ler a resposta de erro de cada sessão. A Orca já mede o uso de cada provedor (janela de 5 horas e semanal, e mensal no Copilot), então dá para mostrar esses limites no topo do escritório sem estimar nada.

## What Changes

- Um chip por provedor com dados de uso no HUD do cenário (visível também em tela cheia), ao lado dos contadores, no formato "claude 20% · 51%" (5 horas · semana); o Copilot mostra a janela mensal.
- A cor do chip segue a janela mais consumida: verde abaixo de 70%, âmbar de 70% a 89%, vermelho a partir de 90%; em 100% o chip indica "esgotado" com o horário de retorno.
- Clicar no chip abre uma lista suspensa com o plano, uma barra por janela com o percentual e o horário de reset, e a idade da leitura.
- Provedores que a Orca reporta como indisponíveis ou não configurados ficam ocultos; um provedor que já tinha dados e passa a falhar mantém os últimos valores, esmaecidos e marcados como desatualizados.
- O servidor lê os limites da Orca a cada cerca de 60 segundos, apenas enquanto houver alguém com o escritório aberto, e repassa ao navegador somente provedor, plano, percentuais, janelas e resets — nunca e-mails, identificadores de conta ou metadados de autenticação.
- Fora do escopo: consumo por agente (a Orca não expõe tokens por sessão) e sinalização de limite esgotado sobre os personagens no cenário.

## Capabilities

### New Capabilities

- `usage-limits`: exibição dos limites de uso de cada provedor de agentes (janelas de 5 horas, semanal e mensal) no topo do escritório, com estados de alerta, esgotamento, leitura desatualizada e restrição dos dados repassados ao navegador.

### Modified Capabilities

_Nenhuma._ Os contadores existentes (`office-navigation`) e a consulta sob demanda (`local-service`) não mudam de comportamento; a nova leitura segue as mesmas regras dentro da própria capability.

## Impact

- `server/orca.ts`: nova leitura de `orca account list --json`, que recusa o flag `--environment` aplicado por `call()`; normalização que extrai só `rateLimits`.
- `server/feed.ts` ou novo módulo de servidor: ciclo de leitura a cada ~60 s condicionado a ouvintes conectados, preservando o último valor bom por provedor.
- `server/index.ts`: entrega dos limites ao cliente (pacote do SSE ou endpoint `/api/usage`), mantendo a verificação de Host/Origin.
- `src/main.tsx` e `src/style.css`: chips de uso no HUD com lista suspensa, reaproveitando o padrão dos contadores.
- `tests/`: testes unitários da normalização e da filtragem de dados sensíveis; `tests/browser.mjs` com resposta simulada.
- Convive com a change `highlight-finished-turns`, que também altera `src/main.tsx` (busto e lista lateral), sem sobreposição de comportamento.
