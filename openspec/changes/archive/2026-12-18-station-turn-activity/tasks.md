# Tasks

## 1. Histórico do turno no servidor

- [x] 1.1 Criar `server/history.ts` com `historyView(read)`, que devolve `messages`, `limited`, `working` e `tool` (nome da ferramenta `running` mais recente, só com turno em andamento e nome válido). Ligar em `/api/history/:id` com `agent read --limit 100`. Verificar com testes em `tests/history.test.ts`: as mensagens de um turno longo cheio de ferramentas aparecem, `working` segue o `state` de topo, `tool` some quando o turno terminou ou o nome é inválido, e nenhum outro campo de ferramenta sai. Rodar `npm test`.

## 2. Indicador e campo travado na estação

- [x] 2.1 Na `Station` (`src/main.tsx`), mostrar no fim da conversa o indicador animado (três pontos e "Usando <ferramenta>…" quando houver) enquanto `person.state === 'working'` ou `history.working`, e reler o histórico a cada 2 s nesse caso. Adicionar a animação em `src/style.css`, com versão estática sob `prefers-reduced-motion`. Verificar com `npm run build` e visualmente com `npm run dev`.
- [x] 2.2 Desabilitar o campo e o botão Enviar quando `person.state === 'working'`, com o placeholder "Aguarde o agente terminar o turno.", preservando o rascunho e liberando ao fim do turno. Verificar no `tests/browser.mjs`: um agente `working` tem o campo desabilitado com o rascunho intacto, e um pacote com `done` libera o campo.

## 3. Aviso de "Aguardando você" e atalho para o Orca

- [x] 3.1 Adicionar `POST /api/reveal/:id` (servidor) com `agent show` e `terminal switch --terminal <tabId>`, devolvendo `{ shown }` ou `{ shown: false, where: { project, title } }`, só para ids do inventário e com a checagem de `Origin`. Verificar com teste unitário da escolha da aba a partir de `places` (`tests/history.test.ts`) e com uma requisição sem `Origin`, que deve ser recusada.
- [x] 3.2 Na `Station`, com `person.state === 'attention'`, trocar o campo pelo aviso (`role="status"`) e pelo botão "Abrir no Orca", que mostra "Aberto no Orca" ou o projeto e o título quando o Orca não confirma. Verificar no `tests/browser.mjs`, com `/api/reveal` simulado nos dois resultados, e checar que nenhuma mensagem é enviada.
- [x] 3.3 Teste manual com o usuário: clicar em "Abrir no Orca" para um chat real e registrar se o Orca mostra a sessão. Se não mostrar, ajustar a estratégia (por exemplo, `worktree activate` antes do `switch`) ou manter o retorno com projeto e título, e anotar o resultado no `design.md`.

## 4. Documentação

- [x] 4.1 Atualizar `CLAUDE.md` (endpoints e parágrafo do Client) com o `--limit 100`, os campos `working`/`tool` do histórico, o campo travado durante o turno, o aviso de atenção e `/api/reveal`. Verificar a leitura do trecho.
