# Design

## Context

Veja `proposal.md` para a motivação. O estado atual que molda a solução:

- **Textos.** Há cerca de 150 a 250 textos fixos em pt-BR.
  - A maior parte está em `src/main.tsx`. O resto se divide entre `src/data.ts` (rótulos de estado), `src/usage.ts` (janelas e formatos), `src/scene.tsx` (placas, etiquetas, nomes acessíveis) e `public/sw.js` (aviso offline).
  - Há quatro chamadas com `'pt-BR'` fixo em `toLocale*`.
- **Servidor.**
  - Gera cerca de 12 mensagens em pt-BR, que chegam à tela de três formas: `error` de respostas JSON, `throw Error(...)` capturado pelo middleware de erro (`{ error: e.message }` com 502) e `Packet.error` do feed.
  - `server/orca.ts` exporta um `label` de estados em pt-BR que ninguém usa.
- **Leitura do Orca.**
  - `server/theme.ts` já lê, só leitura, o documento `settings` do `profile-state.db` do Orca, onde está `uiLanguage` (hoje `"system"` nesta máquina).
  - `src/theme.ts` (`useOrcaTheme`) consulta `/api/theme` a cada 5 s e ao focar a janela.
- **Sessão.** `AuthGate` mostra `LoginScreen` antes de existir sessão. Só `/api/auth/status|login|logout` são públicos.
- **Estado no servidor.** O servidor não grava nada hoje. Todas as preferências ficam no `localStorage`.

## Goals / Non-Goals

**Goals:**
- Uma única forma de obter textos no cliente, tipada, que torne impossível compilar com uma chave faltando num dos idiomas.
- Resolver o idioma efetivo num só lugar (o servidor), para todos os clientes verem o mesmo.
- Nenhuma dependência nova e nenhuma requisição periódica nova.

**Non-Goals:**
- Tradução no servidor por `Accept-Language`. O idioma é global, e o servidor só envia códigos.
- Carregar catálogos sob demanda. Dois catálogos pequenos vão no bundle.
- Pluralização genérica (ICU). Bastam variantes `_one`/`_other` onde houver contagem.

## Decisions

### 1. Catálogos como módulos TypeScript, com o pt-BR como fonte das chaves

`src/i18n/pt-BR.ts` exporta um objeto plano `as const`, com chaves por área: `directory.projects`, `hud.ready`, `station.send`, `state.working`, `error.stale_inventory`… `src/i18n/en.ts` é tipado como `Record<keyof typeof ptBR, string>`, então uma chave faltando ou sobrando quebra o `tsc`. Um teste unitário confere o mesmo nas duas direções, além de checar que os marcadores `{n}`/`{name}` coincidem.

- **Interpolação:** `t('hud.ready', { n })` troca `{n}`.
- **Plural:** a chave base mais `_one`/`_other`, escolhida com `Intl.PluralRules(locale)`.
- **Alternativas:** `i18next`/`react-intl` são uma dependência e um runtime maiores para ~200 strings sem ICU. JSON perde a checagem de chaves pelo `tsc`.

### 2. Idioma no cliente por contexto React, e funções puras recebem `lang`

`src/i18n/index.ts` expõe:
- `type Lang = 'pt-BR' | 'en'`;
- `translate(lang, key, vars)`, pura;
- `locale(lang)`, que dá `'pt-BR'` ou `'en-US'` para os `Intl`/`toLocale*`;
- `LangProvider`/`useT()`, que devolvem `t` e `lang`.

Componentes usam `useT()`. Módulos puros, como os formatos de `src/usage.ts`, recebem `lang` como parâmetro em vez de ler o contexto, para continuarem testáveis em Node. `labels` de `src/data.ts` vira `stateLabel(lang, state)`.

A cena 3D usa o mesmo contexto: os `Tag` e as placas são `Html` do drei dentro da árvore React, e o provider envolve o `<Canvas>`. O `Html` não propaga contexto de fora do Canvas, então o `LangProvider` é reaplicado dentro do Canvas, como já acontece com o `InPerson`.

### 3. Resolução do idioma no servidor, numa função pura

Em `server/language.ts`, `resolveLanguage(choice, orcaUiLanguage, machineLocale)` devolve:
- `choice` quando é `'pt-BR'` ou `'en'`;
- senão, o resultado de `match(orcaUiLanguage)`, quando há um;
- senão, `match(machineLocale)` quando `orcaUiLanguage` é `'system'` ou ausente;
- senão, `'en'`.

`match` olha o prefixo: `pt*` dá `pt-BR`, `en*` dá `en`, e qualquer outro valor dá `null`, caindo na reserva `'en'`. `machineLocale` vem de `Intl.DateTimeFormat().resolvedOptions().locale`. Testes unitários cobrem a tabela.

- **Alternativa:** resolver `system` no cliente com `navigator.language`. Foi descartada na exploração, porque o usuário quer o mesmo idioma em todos os dispositivos.

### 4. Configuração própria em `<dados do usuário>/orca-office/settings.json`

`server/settings.ts` lê e grava `{ "language": "auto" | "pt-BR" | "en" }`.

- **Pasta:** `%APPDATA%\orca-office` no Windows, `~/Library/Application Support/orca-office` no macOS e `$XDG_CONFIG_HOME/orca-office` nos outros, espelhando o `userData()` de `server/theme.ts`, mas numa pasta irmã, nunca dentro de `orca/`. `ORCA_OFFICE_DATA` permite trocar a pasta, o que os testes usam.
- **Leitura:** uma vez na inicialização, com o valor mantido em memória. Arquivo ausente, ilegível ou com JSON inválido vale como padrão.
- **Gravação:** escreve num arquivo temporário e faz rename, criando a pasta se preciso. O arquivo só é criado na primeira gravação.
- **Validação:** só aceita os três valores. Qualquer outro recebe 400 e nada muda.
- **Alternativas:** um `data/` dentro do projeto se perderia num clone novo e arriscaria ir para o git. Gravar nas configurações do Orca violaria `orca-theme` ("somente leitura").

### 5. Transporte: `/api/theme` leva o idioma, `POST /api/settings` grava, e `/api/auth/status` informa

- **`GET /api/theme`** passa a responder `{ ...theme, language: { effective, choice, orca } }`.
  - `orca` é o idioma que o automático daria, para o seletor mostrar "Automático (Português)".
  - O poll de 5 s que já existe propaga a troca para todas as abas, e o `focus` acelera.
  - `useOrcaTheme` passa a devolver também o idioma; o nome do hook pode virar `useOrcaLook`.
- **`POST /api/settings`** recebe `{ language }` e devolve o mesmo objeto `language`.
  - Fica depois do middleware de sessão e herda a verificação de Origin dos POSTs.
  - O cliente aplica a resposta na hora, sem esperar o próximo poll.
- **`GET /api/auth/status`** passa a responder `{ authenticated, language: effective }`. O idioma efetivo não é dado sensível e permite que a `LoginScreen` saia no idioma certo.
- **Alternativa:** mandar o idioma no SSE. Foi descartada porque mistura configuração com inventário, e o SSE só existe com o escritório aberto (não na tela de senha).

### 6. Erros do servidor como códigos, e o cliente traduz se conhecer

A regra no cliente é: se a string recebida é um código conhecido (existe `error.<code>` no catálogo), mostra a tradução; senão, mostra a string como veio. Assim, mensagens cruas do Orca (`envelope.error.message`) continuam passando intactas.

- O servidor troca as mensagens pt-BR por códigos, por exemplo `invalid_password`, `rate_limited` (o `Retry-After` vira `{s}` no texto), `auth_required`, `stale_inventory`, `inventory_refreshing`, `orca_cli_missing`, `orca_unavailable`, `session_unavailable`, `terminal_unavailable`, `screen_unavailable`, `no_worktree`, `usage_unavailable` e `skills_unavailable`.
- O formato de resposta não muda (`{ error: string }`, `Packet.error: string`), então o protocolo continua compatível.
- `label` de `server/orca.ts`, que não é usado, é removido.
- Os rótulos de janela de uso que vêm do servidor (`'5 horas'`, `'Semana'`, `'Mês'`) passam a ser traduzidos pelo `id` da janela (`5h`, `week`, `month`). Nomes de bucket que vêm do próprio Orca continuam crus.
- **Alternativa:** o servidor traduzir pelo idioma efetivo. Funcionaria, já que o idioma é global, mas duplicaria catálogos no servidor e misturaria responsabilidades.

### 7. Aviso offline do service worker no último idioma conhecido

O cliente envia `{ type: 'language', lang }` ao `navigator.serviceWorker.controller` sempre que o idioma efetivo muda. O SW guarda esse valor num item da Cache Storage (`orca-office-meta`), que é só um valor e não dado do escritório, porque a memória do SW não sobrevive.

O `sw.js` tem o aviso nos dois idiomas. Sem valor guardado, usa `navigator.language` (`pt*` dá pt-BR, senão en). O manifesto é estático: o nome é "Orca Office" nos dois idiomas, e a descrição fica em inglês. `document.documentElement.lang` acompanha o idioma efetivo.

### 8. Seletor no topo

O seletor é um botão de ícone (globo) ao lado de "Sair" que abre um menu com as três opções, no mesmo estilo dos menus dos contadores (`role="menu"`, Esc fecha).

- Os rótulos são fixos e não traduzidos: "Português (Brasil)" e "English".
- A opção automática é traduzida e mostra o idioma do Orca entre parênteses.
- Enquanto o POST está pendente, o menu fica desabilitado.
- Se o POST falhar, o idioma não muda e aparece um aviso curto.

### 9. Testes

- **Unitários:** catálogos com as mesmas chaves e marcadores; `resolveLanguage`; `settings` (padrão, arquivo inválido, gravação e leitura de volta, valor inválido recusado) numa pasta temporária via `ORCA_OFFICE_DATA`; formatos de `usage.ts` nos dois idiomas; tradução de códigos conhecidos e repasse dos desconhecidos.
- **Navegador (`tests/browser.mjs`):**
  - mockar `/api/theme` e `/api/auth/status` com idioma pt-BR, para as asserções atuais não dependerem do idioma real da máquina nem da escolha salva;
  - adicionar uma passagem que troca para `en` pelo seletor, com `POST /api/settings` mockado, e confere textos como "Projects" e o botão "Terminei aqui" em inglês.

## Risks / Trade-offs

- [Um texto escapa do catálogo e fica em português no modo inglês.] Os textos de `main.tsx` são extraídos por área, e a passagem em inglês do teste de navegador percorre as telas principais. Depois da migração, uma busca por acentos e palavras pt comuns em `src/` e `server/` deve encontrar só os catálogos, comentários e nomes próprios.
- [O `Html` do drei não herda o contexto de fora do Canvas.] O provider é reaplicado dentro do Canvas (decisão 2), e um texto da cena entra na passagem em inglês do teste.
- [O valor de `uiLanguage` muda de formato numa versão futura do Orca.] O mapeamento por prefixo e a reserva em inglês evitam quebrar; o pior caso é aparecer inglês.
- [Gravação concorrente de duas abas.] As gravações são raras, e a última vence; o rename atômico evita arquivo corrompido.
- [Asserções de specs e testes citam textos em pt-BR.] Elas continuam valendo como os textos pt-BR do catálogo. As specs ficam como estão, e a nova `localization` define a regra.
- [Mais 5 s de atraso para propagar a troca a outras abas.] Foi aceito na exploração ("em poucos segundos"). A aba que trocou aplica na hora.

## Migration Plan

- Sem migração de dados. Sem `settings.json`, vale o automático, que nesta máquina resolve para pt-BR (Orca em `system` e máquina em pt-BR). Para quem usa hoje, nada muda visualmente.
- `CLAUDE.md` troca a regra "UI text in pt-BR" por "todo texto da UI vem de `src/i18n/`, nos dois idiomas". O `README.md` documenta o idioma e `ORCA_OFFICE_DATA`.
- Rollback: reverter o código. O `settings.json` que sobrar é ignorado pela versão anterior.

## Open Questions

- Quais valores exatos o `uiLanguage` do Orca aceita além de `system`. Não muda o plano, porque o mapeamento por prefixo cobre os casos.
- A tradução inglesa de "Terminei aqui" ("Done here", "I'm done", "Finished") pode ser decidida na revisão do catálogo.
