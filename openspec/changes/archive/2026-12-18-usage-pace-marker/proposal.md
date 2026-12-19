# Proposal

## Why

As barras de uso mostram só quanto de cada limite já foi consumido, sem indicar se esse consumo está adiantado ou atrasado em relação ao tempo que ainda falta para a janela reiniciar. Com 4 h de uma janela de 5 h ainda por vir, já ter gasto 35% significa estar acima do ritmo, mas hoje a barra não diz isso. Um marcador de ritmo ideal deixa essa leitura imediata.

## What Changes

- Cada barra de janela de 5 horas e semanal ganha um marcador com o **ritmo ideal**: a fração da janela já decorrida (duração da janela menos o tempo até o reset, dividido pela duração). Exemplo: janela de 5 h com 4 h restantes → marcador em 20%.
- O marcador é recalculado periodicamente, sem depender da leitura de uso da Orca, para acompanhar o tempo que passa.
- Cor de alerta por ritmo, com prioridade sobre a regra de 70%/90%:
  - uso igual ou acima de 100% (esgotado): vermelho;
  - uso acima do marcador de ritmo: laranja, mesmo abaixo de 70%;
  - caso contrário, segue a regra atual (laranja de 70% a 89%, vermelho a partir de 90%).
- O botão do chip do provedor também fica laranja quando alguma janela estiver acima do ritmo, usando a mesma prioridade de cor.
- A janela mensal não recebe marcador (sua duração não é conhecida pelo serviço atual).
- **BREAKING**: a cor do chip deixa de depender só do consumo; passa a depender também do ritmo da janela.

## Capabilities

### New Capabilities

Nenhuma.

### Modified Capabilities

- `usage-limits`: o requisito "Usage severity" passa a considerar o ritmo ideal da janela para escolher a cor, e os requisitos de detalhes de uso passam a mostrar o marcador de ritmo em cada barra de 5 horas e semanal.

## Impact

- `src/usage.ts`: helper puro que calcula a posição do marcador e o estado de ritmo (no ritmo, acima do ritmo, esgotado) a partir de `kind`, `resetsAt` e do instante atual.
- `src/main.tsx` (`UsageChip`): marcador sobre cada barra de janela e atualização periódica do relógio; cor do chip e das barras pela nova prioridade.
- `src/style.css`: estilo do marcador de ritmo e da cor "acima do ritmo" (laranja, `--ask`).
- `server/usage.ts`: sem mudança prevista; o cálculo usa a duração fixa das janelas de 5 h e semanal.
- `tests/usage.test.ts`: testes do cálculo do marcador e da prioridade de cor.
- `openspec/specs/usage-limits/spec.md`: atualizado pelo delta desta change.
