# Design

## Context

- O `orca skills installed --json` (com `--environment local`) devolve `{ skills: [{ id, name, description, providers, sourceKind, sourceLabel }] }`. Nesta máquina há cerca de 160 entradas. Os provedores observados são `claude`, `codex` e `agent-skills`, e um mesmo nome pode aparecer mais de uma vez (por exemplo `skill-creator` vindo de duas origens Claude).
- Os provedores das sessões no inventário são `claude`, `codex` e `antigravity`, e o tipo é `chat` ou `terminal` (`Person.provider` / `Person.kind`).
- Verificação manual com uma sessão de chat Claude via `agent send`:
  - `/openspec-explore …` fez a skill ser carregada. O agente citou o título real da primeira seção.
  - `/skill-que-nao-existe-xyz …` respondeu "SEM SKILL".
  - O usuário informou o mesmo resultado para o Antigravity.
  - O Codex não pôde ser testado porque o limite de uso estava esgotado. O usuário considerou o mecanismo validado e pediu cobertura para todos os provedores.
- `server/usage.ts` (`UsageReader`) já define o padrão para leituras do Orca sob demanda: uma leitura por vez (`inflight`), cache curto e normalização por lista de campos permitidos.

## Goals / Non-Goals

**Goals:**
- Sugerir skills no `textarea#message` da `Station` sem alterar o fluxo de envio, os rascunhos nem a idempotência.
- Uma leitura do Orca compartilhada por todos os painéis, feita só quando alguém pede.

**Non-Goals:**
- Executar skills sem passar pelo envio normal, ou a partir do avatar.
- Comandos embutidos dos agentes e skills que ficam dentro do projeto.
- Agentes de terminal: o canal de orquestração embrulha o texto, então não há como invocar a skill por ele.

## Decisions

1. **`server/skills.ts` com `SkillReader`.** Segue o mesmo padrão do `UsageReader`: `read()` reaproveita uma leitura em andamento, guarda o cache por cerca de 60 s e, em caso de falha, devolve a última lista boa (ou lista vazia) com `error`. `normalizeSkills()` pega só `name` (string que não pode ser vazia e precisa ser um nome válido de comando: letras, dígitos, `-`, `_`, `.`, `:`), `description` (cortada em cerca de 200 caracteres) e `providers` (strings), e remove repetições pela combinação nome + provedor. Assim `id`, `sourceKind`, `sourceLabel` e caminhos nunca saem do servidor. *Alternativa:* ler as pastas de skills direto do disco. Foi descartada porque duplicaria a descoberta que o Orca já faz e exporia caminhos.
2. **Rota `GET /api/skills`** em `server/index.ts`. Ela devolve `{ skills: [{ name, description, providers }], error }` e passa pela mesma checagem de Host e Origin das outras rotas. O filtro por provedor fica no cliente, porque a lista é pequena e assim o cache é um só.
3. **Mapeamento de provedor e forma de invocação no cliente.** Uma função `skillsFor(provider)` filtra as skills cujo `providers` inclui o provedor do agente, com o alias `antigravity → agent-skills` e também aceitando o próprio id. Qualquer outro provedor (Codex, Copilot, novos) usa o próprio id. Sugestões aparecem para todo `person.kind === 'chat'`. Um provedor sem skills mostra a lista vazia. A forma de invocação vem de `INVOKE = { codex: '$' }`, e o padrão é `/`. O mapeamento do Antigravity vem do rótulo de origem ("Antigravity plugin …") e foi confirmado pelo usuário. *Alternativa:* mostrar todas as skills para todo agente. Foi descartada porque sugeriria skills que aquele agente não tem.
4. **Interação no `textarea`.**
   - A lista abre quando o rascunho casa com `^/([^\s]*)$`, ou seja, "/" no início e ainda sem espaço. Em sessões Codex, `$` no início também abre a lista. O filtro é por "contém", sem diferenciar maiúsculas, com quem começa pelo texto vindo primeiro, e mostra no máximo cerca de 8 itens com rolagem.
   - No teclado, ↑ e ↓ movem a seleção, Enter e Tab escolhem e Esc fecha. Esses atalhos só são capturados com a lista aberta. Com a lista fechada, Enter segue o comportamento atual do formulário.
   - Escolher um item troca o rascunho por `<prefixo><nome> ` e atualiza `drafts`. O prefixo é `$` no Codex e `/` nos demais.
   - A lista é buscada uma vez por abertura de painel, quando o usuário digita "/" pela primeira vez, e fica em memória no módulo para os outros painéis.
   - Usar `role="listbox"`/`option` e `aria-activedescendant` no `textarea`, para acessibilidade.
5. **Estilo** em `src/style.css` só com as variáveis do tema (`--popover`, `--border`, `--accent`, `--muted-foreground`). A lista fica ancorada acima do campo, dentro da `Station`, para não sair do palco em tela cheia.

## Risks / Trade-offs

- [O Antigravity muda a forma como identifica os provedores] → O mapeamento é isolado, e um teste unitário fixa o filtro.
- [A invocação `$nome` no Codex não foi testada neste ambiente] → Ela segue a sintaxe documentada de skills do Codex. A forma fica em `INVOKE`, então trocar para `/` é uma linha. A tarefa de verificação inclui um teste real quando houver limite de uso.
- [Uma skill listada não está disponível para aquele agente] (por exemplo, instalada só para outro projeto ou desabilitada) → O agente responde como mensagem comum, como no teste de controle. Nada quebra e nada é executado sem o envio do usuário.
- [A lista do Orca é lenta ou falha] → Cache, leitura sob demanda e lista vazia como alternativa. O envio de mensagens não depende dela.
- [Os atalhos de teclado conflitam com o envio por Enter] → Os atalhos são capturados apenas com a lista aberta.

## Migration Plan

Nenhuma. A rota e a interface são novas. Para reverter, basta remover a rota e a lista.

