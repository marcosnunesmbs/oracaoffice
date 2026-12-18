# Proposal

## Why

Enquanto um agente trabalha, a conversa na estação costuma mostrar só a última mensagem e o campo de texto continua livre. Isso faz parecer que nada está acontecendo e convida a mandar mensagens que só entram na fila. A causa é que o servidor pede os 20 registros mais novos do histórico do Orca e descarta as chamadas de ferramenta. Num turno longo, quase todos esses registros são ferramentas.

Quando o agente pede uma confirmação, permissão ou escolha ("Aguardando você"), o Orca não oferece aos chats comuns um meio de ler ou responder esse pedido. Só os workers de orquestração têm aprovar e negar. Uma mensagem digitada no escritório não responde ao pedido, apenas fica na fila atrás dele.

## What Changes

- **Histórico completo durante o turno:** a estação lê o máximo de registros que o Orca permite, para que as mensagens intermediárias de um turno longo apareçam.
- **Indicador de atividade:** com o turno em andamento, o fim da conversa mostra três pontos animados e, quando o Orca informa, a ferramenta em uso ("Usando Bash…").
- **Campo travado enquanto o agente trabalha:** o campo de mensagem e o botão Enviar ficam desabilitados, com um aviso, até o turno terminar. O rascunho é preservado.
- **Aviso de "Aguardando você":** com o agente aguardando o usuário, o campo dá lugar a um aviso explicando que a confirmação deve ser respondida no Orca. Há também um botão "Abrir no Orca" que pede ao Orca para mostrar a sessão. Quando o Orca não confirma, a estação diz onde encontrá-la.
- Fora de escopo: responder perguntas, permissões ou seleções pelo escritório (o Orca não expõe isso para chats) e "orientar agora" durante o turno.

## Capabilities

### New Capabilities

_Nenhuma._

### Modified Capabilities

- `workstation-access`: o requisito "Continue the conversation" passa a travar o campo durante o turno. Entram requisitos para o indicador de atividade e para o aviso de "Aguardando você" com o atalho para o Orca.

## Impact

- `server/index.ts`, em `/api/history/:id`: passa a chamar `agent read --limit 100` e devolve também `working` (estado do turno) e `tool` (ferramenta em execução), sem expor outros campos das ferramentas.
- `server/index.ts` e `server/orca.ts`: nova rota `POST /api/reveal/:id`, que usa `agent show` para achar a aba e pede ao Orca para mostrá-la. Mantém a checagem de origem e a exigência de `Origin` em POST.
- `src/main.tsx` (`Station`): indicador no fim da conversa, campo travado e aviso de atenção com botão.
- `src/style.css`: animação dos pontos e estilo do aviso.
- Testes: unitário do resumo do histórico e passos no `tests/browser.mjs` com histórico e rotas simulados.
