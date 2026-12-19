# Design

## Context

Os chips de uso são montados em `src/main.tsx` (`UsageChip`) a partir de `ProviderUsage` e `UsageWindow` (`src/usage.ts`, tipos vindos de `server/usage.ts`). Cada janela já traz `kind` (`5h`, `week`, `month`), `used` (0–100) e `resetsAt` (epoch ms). A duração das janelas de 5 horas e semanal é fixa (5 h e 7 dias), então o ritmo ideal pode ser calculado só no cliente, sem mudar o servidor. A cor hoje sai de `severity(p)` (pior janela, com limiares 70/90) e, dentro do painel, de uma comparação inline com `w.used`. Ver proposal.md (Why) e specs/usage-limits/spec.md (requisitos).

## Goals / Non-Goals

**Goals**
- Marcador de ritmo em cada barra de 5 horas e semanal, atualizado com o tempo.
- Uma única função decide a cor de cada janela, usada tanto pelo chip quanto pelas barras.

**Non-Goals**
- Marcador para a janela mensal (sem duração conhecida no serviço).
- Mudar o intervalo de leitura da Orca (continua ~60 s).
- Previsão de esgotamento ("no ritmo atual acaba em X"). Fica para depois.

## Decisions

**1. Cálculo puro em `src/usage.ts`.** Uma função `pace(w, now)` retorna `{ mark: number | null, state: 'ok' | 'ahead' | 'exhausted' }`, onde `mark` é a fração decorrida (0–100) da janela. Duração: `5h` = 5 h, `week` = 7 d, `month` = `null` (sem marcador). Sem `resetsAt`, ou com reset já passado, `mark` é `null`. Alternativa: calcular no servidor e mandar `mark` no JSON. Descartada: exigiria mudar `normalizeUsage` e o contrato, e o cliente já tem tudo que precisa. Trade-off: depende do relógio do navegador; para um marcador de precisão de minutos isso é suficiente.

**2. Cor por janela: `windowSeverity(w, now)`.** Ordem de precedência:
- `used >= 100` → `crit`;
- `used > mark` → `warn` (acima do ritmo, mesmo abaixo de 70%);
- caso contrário, limiares atuais (`>= 90` → `crit`, `>= 70` → `warn`, senão `ok`).

A regra de ritmo só pode subir a cor: 90% continua crítico mesmo acima do ritmo, como exige a spec. `severity(p, now)` vira o pior entre as janelas. Assim o botão do chip e as barras do painel usam a mesma regra e não divergem. Alternativa: manter o `severity` antigo e aplicar o ritmo só nas barras. Descartada: o usuário pediu que o chip também fique laranja.

**3. Atualização do marcador.** `UsageChip` ganha um relógio de estado (`useNow(30_000)`) que re-renderiza a cada 30 s. Não é preciso consultar a API de novo: a leitura de uso continua a cada 60 s e o relógio só reposiciona o marcador e recalcula a cor. Alternativa: atualizar a cada segundo. Descartada: custo de render sem ganho visível para uma janela de horas.

**4. Estilo.** `.usage-panel .bar i.ahead` usa `var(--ask)` (laranja), `.crit` continua `var(--crit)`. O marcador é um traço vertical absoluto sobre a barra (`.bar .pace`), na cor de texto de baixa ênfase (`--muted-foreground`), sem depender de cor de status.

**5. Acessibilidade.** O `role="meter"` ganha `aria-valuetext` com "uso X%, ritmo ideal Y%" quando houver marcador, para leitores de tela.

## Risks / Trade-offs

- **Relógio do navegador diferente do da Orca** → o marcador pode ficar alguns minutos deslocado. Mitigação: a diferença é pequena frente a janelas de 5 h e 7 dias; aceitável.
- **Orca muda a duração de uma janela** → o marcador fica errado sem aviso. Mitigação: se a Orca passar a informar `windowMinutes` para essas janelas, usar esse valor; por ora, duração fixa documentada no código.
- **Mais chips em laranja** (qualquer janela acima do ritmo, mesmo com pouco consumo) → mais alertas. Mitigação: é o comportamento pedido; o limiar de 70% continua para os casos sem ritmo.

## Migration Plan

Não há migração de dados nem mudança de API. Deploy é o build normal (`npm run build`). Rollback: reverter o commit; nada persiste.

## Open Questions

Nenhuma.
