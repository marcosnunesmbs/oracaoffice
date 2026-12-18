# Design

## Context

- A Orca já publica os limites por provedor em `orca account list --json`, no campo `result.rateLimits`. Cada provedor traz:
  - janelas `session` (300 min = 5 horas), `weekly` (10080 min) e, em alguns, `monthly`;
  - `buckets` por modelo ou serviço (Antigravity, Copilot);
  - em cada janela: `usedPercent`, `resetsAt` e `resetDescription` (já em pt-BR, às vezes nulo);
  - por provedor: `status` (`ok` ou `unavailable`), `planType`, `updatedAt` e `error`.
- A Orca atualiza esses números sozinha; a leitura medida tinha cerca de 1 minuto e a consulta leva ~1,7 s.
- O mesmo `rateLimits` mistura entradas que não são provedores (flags `*Configured`, `*Target`, `inactive*Accounts`). A resposta completa também traz e-mails, ids de conta e `usageMetadata` com origem de credenciais.
- `server/orca.ts:call()` sempre acrescenta `--environment local --json`. `account list` recusa `--environment` com `invalid_argument` ("does not retarget"); sem o flag, ele lê o próprio host.
- O inventário usa SSE com pacotes de diff e revisão (`server/feed.ts`). O tema usa um endpoint simples consultado pelo cliente a cada 5 s e ao focar a janela (`/api/theme` + `src/theme.ts`).
- O HUD já tem chips com lista suspensa (`StatChip` em `src/main.tsx`), com estado único `menu`, fechamento por clique fora (`.chip`) e Esc, e exclusão das teclas da câmera em `[role="menu"]`.

## Goals / Non-Goals

**Goals:**
- Ler os limites sem tocar em credenciais e sem estimar valores.
- Reaproveitar o padrão visual e de interação dos contadores do HUD.
- Manter o protocolo SSE do inventário intocado.

**Non-Goals:**
- Histórico ou gráfico de consumo ao longo do tempo.
- Alterar a conta ativa, comprar créditos ou acionar ações da Orca a partir do escritório.
- Exibir os `buckets` por modelo do Antigravity; o chip usa as janelas 5 h/semana de nível superior.

## Decisions

### 1. Endpoint próprio `GET /api/usage`, sem mexer no SSE

O cliente consulta `/api/usage` a cada 60 s e ao focar a janela, no mesmo modelo de `/api/theme`. O servidor guarda a última leitura. Se a leitura tem mais de ~55 s, ele dispara uma nova, com uma só em andamento por vez (single-flight). Requisições simultâneas aguardam a mesma promessa.

- Isso atende "só enquanto alguém olha" sem depender do contador de ouvintes do `Feed`: sem aba aberta, ninguém chama o endpoint e nada é lido.
- Alternativa considerada: anexar os limites aos pacotes do SSE. Foi descartada porque exigiria diff, revisão e base para um dado que muda uma vez por minuto, e acoplaria a cadência de 2 s do inventário a uma consulta de 1,7 s.
- A rota fica sob `/api`, então herda a verificação de Host/Origin existente.

### 2. Chamada à CLI sem `--environment`

`call()` ganha um parâmetro opcional para omitir `--environment local`, mantendo `--json`, o timeout de 25 s e o mapeamento de erros em pt-BR. Alternativa: um segundo `execFile` duplicado, descartado para não divergir no tratamento de erros nem na localização do executável.

### 3. Normalização com lista branca, em `server/usage.ts`

Uma função pura transforma `result.rateLimits` em:

```
Usage = { at, providers: ProviderUsage[] }
ProviderUsage = { provider, plan, windows: UsageWindow[], updatedAt, stale }
UsageWindow = { kind: '5h' | 'week' | 'month', label, used, resetsAt, reset }
```

- Entra como provedor apenas o objeto que tem `provider` string e pelo menos uma janela utilizável. As flags e entradas `*Target`/`inactive*` ficam de fora por não terem esse formato.
- Para cada provedor:
  - `session` → `5h`, `weekly` → `week`, `monthly` → `month`;
  - se não há nenhuma dessas, mas há `buckets` com `windowMinutes` ≥ 40000 (≈ mensal), cada bucket vira uma janela `month` rotulada pelo nome. É o caso do Copilot.
- `status !== 'ok'` sem janelas significa provedor oculto.
- O objeto de saída é **construído** campo a campo (lista branca), nunca copiado com spread. Assim e-mails, ids e `usageMetadata` não têm como vazar, mesmo que a Orca acrescente campos.
- Os tipos são exportados para o cliente com `import type`, como já se faz com `Packet`.

### 4. Último valor bom por provedor e estado desatualizado

O módulo guarda o último `ProviderUsage` válido de cada provedor.

- Quando um provedor que já tinha dados volta com `error` ou sem janelas, ou quando a consulta inteira falha, a saída repete os últimos valores com `stale: true` e o `updatedAt` original.
- Um provedor que nunca teve dados continua ausente.
- O mesmo princípio do inventário interrompido vale aqui: nada é estimado.

### 5. Chips de uso no HUD

Um `UsageChip` reaproveita as classes `.chip`/`.chip-btn`/`.chip-menu` e o mesmo estado `menu` do HUD, com id `usage:<provedor>`. Assim só uma lista fica aberta por vez, e o clique fora e o Esc já funcionam.

Rótulo do chip:
- `claude 20% · 51%` (5 h · semana);
- para provedores só mensais: `copilot mês 5%`, com o maior percentual entre as parcelas;
- quando alguma janela está em 100%: `codex esgotado · volta 16:47`.

Severidade pelo maior percentual: classes `ok` (< 70), `warn` (70–89) e `crit` (≥ 90). Elas usam `--ok`, `--ask` e uma cor crítica fixa nova, `--crit`, porque o tema do Orca não define cor de erro de forma garantida.

Lista suspensa:
- plano;
- uma barra por janela com percentual e reset, usando o `resetDescription` ou, se faltar, data/hora formatada em pt-BR a partir de `resetsAt` (só hora se for hoje; dia da semana e hora caso contrário);
- "atualizado há N min", calculado de `updatedAt`.

Chips `stale` ficam esmaecidos, e a lista mostra "desatualizado desde HH:MM". Os chips de uso ficam depois dos contadores e do "aguardando", e a quebra de linha do HUD já acomoda telas estreitas.

## Risks / Trade-offs

- [A Orca muda o formato de `rateLimits`] → A lista branca e as checagens de tipo fazem o provedor desaparecer em vez de mostrar lixo. Um teste unitário fixa o formato atual com um exemplo anonimizado.
- [A consulta de 1,7 s atrasa a primeira exibição] → Os chips simplesmente surgem quando a primeira leitura termina; o resto da interface não espera por ela.
- [`account list` sem runtime da Orca ativo] → A falha vira estado desatualizado, ou ausência de chips se nunca houve dado, sem afetar o inventário.
- [Percentual da Orca defasado em relação ao provedor] → "atualizado há N min" deixa a idade explícita; o escritório não tenta corrigir.
- [Muitos provedores configurados ocupando o HUD] → Hoje são quatro chips. Se crescer, a quebra de linha do HUD absorve; agrupar fica como evolução futura.
- [Conflito de edição com a change `highlight-finished-turns` em `src/main.tsx`] → As áreas são distintas (HUD x lista lateral/busto). Na implementação, convém aplicar uma change de cada vez.

## Migration Plan

Nada a migrar. Para reverter, basta retirar a rota e os chips; nenhum dado é persistido.
