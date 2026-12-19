# Tasks

## 1. Guarda-roupa liberado

- [x] 1.1 Criar `vite.config.ts` com um plugin `transform` que acrescenta `export { createCharacter, WARDROBE }` a `assets/kit-office/seated-worker.mjs`. O plugin deve falhar com mensagem clara se não achar os dois nomes. Verificar que `npm run build` passa e que, no `npm run dev`, um import dinâmico do módulo expõe `createCharacter` e `WARDROBE`.
- [x] 1.2 Spike do catálogo: numa página dev em `tests/`, ao lado de `pose.html`, montar cada peça candidata do rascunho (design, decisão 3) nas duas figuras e nas três idades. Anotar a vaga real de cada peça, as dependências (como `coat` sobre `top`) e as que renderizam mal. Verificar que a lista final está registrada no design.md, na decisão 3.
- [x] 1.3 Atualizar CLAUDE.md, na parte de `src/characters.ts`, explicando o `vite.config.ts` e por que ele existe. Verificar que a seção diz que não se edita o kit.

## 2. Catálogo e validação compartilhados

- [x] 2.1 Criar `server/avatar.ts`, sem imports de Node, com `Avatar`, `CATALOG` (vagas, peças e vagas opcionais), `DEFAULT_AVATAR` e `normalizeAvatar(raw, { lenient })`. Verificar com `tests/avatar.test.ts`:
  - padrão válido;
  - peça desconhecida e peça na vaga errada são recusadas;
  - cor malformada é recusada;
  - vaga obrigatória vazia é recusada;
  - o modo leniente troca só os campos inválidos.
- [x] 2.2 No mesmo teste, carregar o `WARDROBE` exposto (via `vite-node`/`tsx` com o transform, ou lendo os nomes do texto do módulo) e verificar que todo nome do `CATALOG` existe nele.

## 3. Gravação no servidor

- [x] 3.1 Estender `SettingsStore` com `avatar`: leitura leniente no `load()`, `setAvatar()` com escrita atômica, e `language` preservado. Verificar com testes em `tests/settings.test.ts`: arquivo sem `avatar` dá o padrão, gravar avatar mantém o idioma, avatar inválido não muda o arquivo.
- [x] 3.2 Adicionar `GET /api/avatar` e `POST /api/avatar` em `server/index.ts`, atrás da sessão, com `400 { error: 'invalid_avatar' }`. Verificar que sem sessão dá 401, que o POST válido devolve o avatar normalizado e que o inválido devolve 400 (teste da rota ou script de verificação).
- [x] 3.3 Documentar os endpoints e o campo `avatar` do `settings.json` no CLAUDE.md (seções de wire protocol e Language/settings) e na tabela de configuração do README. Verificar que a lista de códigos de erro inclui `invalid_avatar`.

## 4. Personagem no cliente

- [x] 4.1 Em `src/characters.ts`, criar `loadSelf()` e `buildSelf(avatar)`. O `buildSelf` monta o `cfg` com a paleta derivada por `shade()` e o `wear` traduzido das vagas do painel para as do gerador. Verificar no `tests/pose.html` (ou na página do spike) que o padrão e duas combinações diferentes aparecem corretas.
- [x] 4.2 Criar o hook `useAvatar()`: carrega no início e ao voltar o foco, e expõe `save()` com estado de erro. Verificar em `tests/browser.mjs` (com o `/api/avatar` mockado) que voltar o foco busca de novo.

## 5. Painel de montagem

- [x] 5.1 Criar `src/avatar-builder.tsx`:
  - preview girando num `<Canvas>` próprio, montado só com o painel aberto;
  - vagas com opções (inclusive "nada" nas opcionais);
  - cores, figura, idade, porte e expressão;
  - Salvar e Cancelar;
  - Esc cancela;
  - aviso de falha ao salvar.
  
  Usar só variáveis do tema no `style.css`. Verificar que trocar uma peça atualiza o preview sem gravar.
- [x] 5.2 Adicionar o botão do personagem na `.tools` de `main.tsx`, com edição pontual e asserida (há outra sessão mexendo nesse arquivo), e bloquear as teclas de câmera enquanto o painel tem foco. Verificar que as setas dentro do painel não movem a câmera.
- [x] 5.3 Incluir todas as chaves `avatar.*` (vagas, peças, opções, botões, erro) e `error.invalid_avatar` em `src/i18n/pt-BR.ts` e `src/i18n/en.ts`. Verificar que `npm test` passa, incluindo o `tests/i18n.test.ts`.
- [x] 5.4 Acrescentar a `tests/browser.mjs` (com `/api/avatar` mockado e os POSTs registrados) um roteiro: abrir o painel, trocar o cabelo, salvar; o POST leva o cabelo novo e o painel fecha. Repetir com o mock respondendo 400 e verificar que o aviso aparece e o painel continua aberto. Rodar `node tests/browser.mjs` contra o servidor dev e confirmar que passa.
- [x] 5.5 Atualizar o README com uma seção curta sobre o personagem e o painel, e a spec `user-avatar` se o spike mudou o nome de alguma vaga. Verificar que `openspec validate add-avatar-builder --strict` passa.

## 6. Integração

- [x] 6.1 Rodar `npx tsc --noEmit`, `npm test`, `npm run build` e `openspec validate --specs --strict` e confirmar que todos passam. No navegador real, salvar uma aparência numa aba e confirmar que outra aba (ou o celular) mostra a mesma ao voltar o foco.

## Workflow follow-up

- Implementar `add-first-person-presence`, que coloca este personagem na cena.
- Arquivar a change depois da revisão.
