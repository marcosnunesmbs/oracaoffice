# Tasks

## 1. Idioma no servidor

- [x] 1.1 Criar `server/language.ts` com `type Lang = 'pt-BR' | 'en'` e a função pura `resolveLanguage(choice, orcaUiLanguage, machineLocale)`:
  - a escolha fixa vence;
  - depois vale o prefixo `pt*`/`en*` do `uiLanguage` do Orca;
  - com `system` ou campo ausente, vale o locale da máquina;
  - fora isso, a reserva é `en`.

  Verificar com testes em `tests/language.test.ts` cobrindo `pt-BR`, `pt`, `en-US`, `system` com máquina em pt e em `fr`, `es` (cai em `en`), ausente e escolha fixa sobrepondo o Orca.
- [x] 1.2 Expor `uiLanguage` em `server/theme.ts`, a partir da mesma leitura só leitura do `settings`, sem abrir o banco uma segunda vez. Verificar com teste que `undefined` é tratado como ausente.
- [x] 1.3 Criar `server/settings.ts`, que lê e grava `{ language: 'auto' | 'pt-BR' | 'en' }`:
  - local: `<dados do usuário>/orca-office/settings.json`, ou `ORCA_OFFICE_DATA`;
  - leitura na inicialização; arquivo ausente ou inválido vale como padrão;
  - gravação com arquivo temporário e rename;
  - qualquer valor fora dos três é recusado.

  Verificar com testes numa pasta temporária: padrão sem arquivo, JSON inválido, gravar e ler de volta, valor inválido recusado sem alterar o arquivo, e nada criado antes da primeira gravação.
- [x] 1.4 Em `server/index.ts`:
  - `/api/theme` passa a responder `language: { effective, choice, orca }`;
  - criar `POST /api/settings`, depois do middleware de sessão, que valida o valor, grava e devolve o novo `language`, com 400 para valor inválido;
  - `/api/auth/status` passa a incluir `language`.

  Verificar com um script de teste contra o servidor que o POST sem sessão dá 401, sem Origin dá 403, com valor inválido dá 400, e que o valor gravado aparece em `/api/theme` e `/api/auth/status`.

## 2. Mensagens do servidor como códigos

- [x] 2.1 Trocar as mensagens pt-BR do servidor por códigos:
  - `server/index.ts`: `invalid_password`, `rate_limited` (com os segundos), `auth_required`, `stale_inventory`, `no_worktree` e `screen_unavailable`;
  - `server/orca.ts`: `orca_cli_missing`, `orca_unavailable`, `session_unavailable` e `terminal_unavailable`;
  - `server/feed.ts`: `inventory_refreshing`;
  - `server/usage.ts` e `server/skills.ts`: `usage_unavailable` e `skills_unavailable`.

  As mensagens do próprio Orca continuam cruas. Remover o `label` de estados não usado em `server/orca.ts`. Verificar que `npm test` passa, ajustando as asserções de texto nos testes existentes para os códigos.
- [x] 2.2 Fazer as janelas de uso chegarem com `id` (`5h`/`week`/`month`) e sem depender do rótulo pt-BR do servidor para essas três. Nomes de bucket vindos do Orca continuam como vêm. Verificar em `tests/usage.test.ts`.

## 3. Catálogos e infraestrutura no cliente

- [x] 3.1 Criar os catálogos:
  - `src/i18n/pt-BR.ts`, objeto plano `as const`;
  - `src/i18n/en.ts`, tipado com as mesmas chaves;
  - `src/i18n/index.ts` com `translate(lang, key, vars)` (interpolação `{x}`, variantes `_one`/`_other` via `Intl.PluralRules`), `locale(lang)`, `describeError(lang, raw)` (traduz `error.<code>` conhecido, senão devolve `raw`), `LangProvider` e `useT()`.

  Verificar com `tests/i18n.test.ts`: mesmas chaves nos dois catálogos, mesmos marcadores por chave, plural, interpolação e código desconhecido repassado.
- [x] 3.2 Fazer `useOrcaTheme` em `src/theme.ts` devolver também o `language` de `/api/theme`, com uma função para aplicar a resposta do POST na hora. Colocar o `LangProvider` no `Office` e dentro do `<Canvas>`, e atualizar `document.documentElement.lang`. Fazer a `LoginScreen` usar o `language` de `/api/auth/status`. Verificar com `npx tsc --noEmit`.

## 4. Extrair os textos

- [x] 4.1 `src/data.ts` e `src/usage.ts`:
  - `labels` vira `stateLabel(lang, state)`;
  - os formatos de uso (porcentagem, "volta 16:47", dia da semana, "mês", janelas) passam a receber `lang` e usar `locale(lang)`;
  - os `toLocale*('pt-BR')` fixos são substituídos.

  Verificar com `tests/usage.test.ts` nos dois idiomas, por exemplo "4,9%" e "4.9%", "ter." e "Tue".
- [x] 4.2 `src/main.tsx`, por área:
  - HUD e contadores, inclusive "aguardando" e "Terminei aqui";
  - diretório, busca e ocultar projeto;
  - barra superior e ferramentas, inclusive primeira pessoa, cidade, hora e tela cheia;
  - NavPad e ajuda do mapa;
  - estação (histórico, atividade do turno, aviso "Aguardando você", "Abrir no Orca", formulário, skills, envio, terminal);
  - chips e painel de uso;
  - roster;
  - avisos de conexão;
  - `LoginScreen`.

  Incluir `aria-label`, `title` e `placeholder`. Mostrar erros recebidos via `describeError`. Verificar que `npx tsc --noEmit` passa e que uma busca por palavras pt comuns e acentos em `src/main.tsx` só encontra comentários.
- [x] 4.3 `src/scene.tsx`: placas de sala ("em atividade", "aguardando", "concluído(s)"), etiquetas de estado nas mesas, nomes acessíveis de agentes, ilhas e balões. Verificar com `npx tsc --noEmit` e a mesma busca em `src/scene.tsx`.

## 5. Seletor de idioma

- [x] 5.1 Adicionar ao topo, ao lado de "Sair", o botão de idioma com o menu "Automático (segue o Orca) (<idioma do Orca>)", "Português (Brasil)" e "English", no padrão dos menus dos contadores (Esc fecha, setas navegam).
  - A escolha faz `POST /api/settings`, aplica a resposta na hora e desabilita o menu enquanto o POST está pendente.
  - Uma falha mantém o idioma e mostra um aviso.

  Verificar manualmente com `npm run dev` que a troca vale na hora numa aba e em até ~5 s noutra.

## 6. App instalável

- [x] 6.1 `public/sw.js`:
  - o aviso offline existe nos dois idiomas;
  - ele usa o último idioma recebido por `postMessage` e guardado em `caches` (`orca-office-meta`), ou `navigator.language` com reserva em inglês.

  No cliente, enviar o idioma efetivo ao `serviceWorker.controller` quando ele muda. `manifest.webmanifest` passa a ter a descrição em inglês. Verificar com o servidor desligado num navegador que estava em inglês.

## 7. Testes de navegador e documentação

- [x] 7.1 `tests/browser.mjs`:
  - mockar `/api/theme` e `/api/auth/status` com idioma pt-BR, para as asserções atuais não dependerem da máquina;
  - adicionar uma passagem que escolhe "English" no seletor (com `POST /api/settings` mockado) e confere textos traduzidos no diretório ("Projects"), no HUD (botão verde em inglês), na estação e numa placa da cena;
  - voltar ao automático.

  Verificar que `node tests/browser.mjs` passa.
- [x] 7.2 Fazer uma varredura final por textos em pt-BR fora dos catálogos em `src/`, `server/` e `public/`, aceitando comentários, nomes de agentes e dados de teste, e trazer o que faltar para o catálogo. Verificar que `npm test`, `npm run build` e `openspec validate --specs --strict` passam.
- [x] 7.3 Atualizar a documentação:
  - `CLAUDE.md`: a regra "UI text in pt-BR" vira "todo texto da UI vem de `src/i18n/`, nos dois idiomas", e são documentados a resolução do idioma, `settings.json`/`ORCA_OFFICE_DATA` e os códigos de erro;
  - `README.md`: idioma (automático, seletor) e `ORCA_OFFICE_DATA`.
