# Design

## Context

- O servidor já emite `notes` (`{ id, text }`) só em transições `working → done` observadas com polling contínuo (`server/feed.ts:reconcile`). O `text` é `lastAssistantMessage` cortado em 180 caracteres, ou "Turno encerrado".
- O cliente guarda os avisos em `useOffice` (`src/data.ts`) num estado em memória `notices: Record<id, { text, time }>`. `read(id)` remove um aviso, e `choose()` em `src/main.tsx` chama `read` para toda seleção de agente. Avatar, etiqueta, mesa, lista lateral e roster passam todos por esse ponto.
- `Avatar` (`src/scene.tsx`) mostra o balão só enquanto `Date.now() - note.time < 12000`, checado no render. A lista lateral (`AgentLink`), o roster e a placa da mesa mostram "●".
- `--ok` (verde) já é a cor de "Trabalhando": anel fixo no `.bust.working` e lâmpada pulsante. O laranja `ATTENTION` é usado para "Aguardando você".

## Goals / Non-Goals

**Goals:**
- O destaque é um estado único no cliente, persistido no navegador, que alimenta balão, brilho e busto.
- Limpar o destaque por seleção ou por retomada de trabalho, sem depender de re-render periódico.

**Non-Goals:**
- Não muda servidor, protocolo SSE nem a regra de quando um `note` é emitido.
- Não sincroniza leitura entre abas ou navegadores. Cada aba lê o armazenamento ao abrir.
- Não detecta turnos que terminaram enquanto nenhuma página estava conectada, porque o feed só faz polling com ouvintes.

## Decisions

1. **Estado e persistência em `useOffice`.** `notices` começa de `saved('notices', {})`, e cada mudança grava com `save('notices', …)` (chave `orca-office:notices`, mesmo padrão de `seats`, `camera2` e `expanded`). *Alternativa:* guardar no servidor. Foi descartada porque o "lido" é do usuário naquele navegador e adicionaria estado e rotas ao servidor.
2. **Limpeza por retomada no recebimento de pacotes.** Depois de `applyPacket`, todo aviso cujo agente está `working` no snapshot resultante é removido. Num pacote `base` não parcial, também são removidos avisos de agentes que não aparecem mais. Pessoas `unknown` continuam no snapshot e mantêm o aviso. A poda roda só sobre pacotes recebidos, nunca sobre o snapshot inicial vazio, para não apagar tudo ao recarregar. Um `note` novo para o mesmo agente substitui o anterior.
3. **Balão sem prazo.** O balão é exibido enquanto existir `notices[id]`. O teste de 12 s é removido. O texto é cortado no cliente em cerca de 90 caracteres com reticências, e o texto completo de 180 fica no `title`. O balão vira botão e abre o agente, o que conta como seleção.
4. **Brilho via CSS.** O `Tag` ganha o tom `done`, com a classe `.map-tag.done` e uma animação `@keyframes` de `box-shadow` e borda em `--ok`. O busto ganha a classe `.bust.notice`, com uma animação de piscar em `--ok` (anel que acende e apaga), visualmente distinta do anel fixo de `.working`. Ela vale em `AgentLink`, no roster e no cabeçalho, se aplicável. Com `prefers-reduced-motion`, o brilho vira anel estático. *Alternativa:* animar materiais 3D. Foi descartada porque o balão já é HTML (drei `Html`) e o CSS mantém o tema.
5. **Modo compacto por distância.** No `useFrame` do `Avatar`, a distância da câmera ao avatar define `far`, com histerese (entra acima de cerca de 15 m e sai abaixo de cerca de 13 m). Só a mudança de estado faz `setState`, ou seja, poucos re-renders. Com `far`, o balão mostra apenas um marcador verde brilhante (por exemplo "●"). Sem `far`, mostra o trecho. Os limiares ficam em constantes para ajuste visual.

6. **Agente preso à mesa enquanto não lido.** `Life` ganha o modo `wait`: o agente fica sentado à mesa em pose relaxada (sem o fluxo de código de `type`) e não entra no grupo de agentes livres para conversas. A cena mapeia `done`/`idle` com aviso não lido para `wait`. Ao ser lido o modo volta a `free`, e quem vinha de `wait` permanece sentado por 8–20 s (em vez de 1–9 s) antes de sair, para não sair andando logo que o usuário abre a estação.

## Risks / Trade-offs

- [Aviso guardado de um agente que foi atendido em outra aba ou no próprio Orca] → Ele é podado assim que o pacote mostrar `working` ou a ausência do agente. Se o agente ficar `done` sem nova atividade, o aviso persiste até a seleção, que é o comportamento desejado.
- [Muitos balões fixos poluem a vista] → O modo compacto à distância e o corte do texto em cerca de 90 caracteres.
- [O piscar pode incomodar ou competir com "Aguardando você"] → Usar verde em vez de laranja, um ritmo mais lento que o pulso de atenção, e respeitar `prefers-reduced-motion`.
- [`localStorage` indisponível ou corrompido] → `saved` e `save` já tratam a falha. O destaque continua funcionando em memória.

## Migration Plan

Nenhuma migração. A chave `orca-office:notices` é nova e começa vazia. Para reverter, basta voltar o código. A chave fica órfã e é inofensiva.
