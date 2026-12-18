# Tasks

## 1. Estado dos avisos (persistência e limpeza)

- [x] 1.1 Extrair em `src/data.ts` uma função pura `pruneNotices(notices, packet, snapshot)`. Ela aplica os `notes` do pacote (substituindo avisos anteriores do mesmo agente), remove avisos de agentes `working` e, em pacote `base` não parcial, remove avisos de agentes ausentes. Verificar com testes em `tests/office.test.ts` cobrindo: novo aviso, substituição, limpeza por `working`, manutenção de `unknown`, poda por ausência só em base não parcial. Rodar `npm test`.
- [x] 1.2 Em `useOffice`, inicializar `notices` com `saved('notices', {})`, usar `pruneNotices` a cada pacote recebido (nunca sobre o snapshot inicial) e gravar com `save('notices', …)` a cada mudança, inclusive em `read(id)`. Verificar no navegador que um aviso sobrevive ao recarregar e some ao selecionar o agente. `npm run build` deve passar.

## 2. Balão persistente e brilhante na cena

- [x] 2.1 Em `Avatar` (`src/scene.tsx`), remover o limite de 12 s e mostrar o balão enquanto houver aviso. O texto fica cortado em cerca de 90 caracteres com reticências, o texto completo vai no `title`, e o balão vira um botão que abre o agente. Verificar com `npm run dev` e um aviso simulado: o balão permanece, acompanha o avatar e, ao ser clicado, abre o agente e desaparece.
- [x] 2.2 Adicionar o tom `done` ao `Tag` e a animação `.map-tag.done` em `src/style.css`, com brilho pulsante em `--ok` e versão estática sob `prefers-reduced-motion`. Verificar visualmente que o brilho é verde e diferente do laranja de "Aguardando você".
- [x] 2.3 Implementar o modo compacto por distância: estado `far` com histerese, calculado no `useFrame` do `Avatar` com limiares em constantes. Com `far`, o balão mostra só o marcador verde brilhante. Verificar afastando e aproximando a câmera com vários agentes destacados.

## 3. Busto piscando na lista lateral

- [x] 3.1 Passar `notice` ao `Bust` (em `AgentLink` e no roster de estações) e adicionar a classe `.bust.notice` com animação de piscar em `--ok`, distinta do anel fixo `.working` e com fallback estático para `prefers-reduced-motion`. Verificar que o busto pisca até a seleção pela lista, pelo busto, pelo roster ou pelo avatar, e que para ao voltar a `working`.

## 4. Agente à mesa enquanto não lido

- [x] 4.1 Adicionar o modo `wait` em `src/life.ts` (agente sentado à mesa, pose relaxada, fora das conversas), com permanência de 8–20 s após voltar a `free`. Mapear `done`/`idle` com aviso não lido para `wait` em `src/scene.tsx`. Verificar com teste em `tests/life.test.ts`: em `wait` o objetivo é sempre a mesa por 5 min, e após a leitura o agente sai entre 8 e 21 s depois. Rodar `npm test`.

## 5. Verificação integrada e documentação

- [x] 5.1 Estender `tests/browser.mjs` (pacotes mockados via `officeEmit`): emitir um `note` de `working → done` e checar que o balão `.map-tag.done` e o `.bust.notice` aparecem e persistem após 13 s. Selecionar pela lista e checar que ambos somem. Emitir outro `note` seguido de pacote com `working` e checar que some sem seleção. Rodar `node tests/browser.mjs` com o servidor em execução.
- [x] 5.2 Atualizar `CLAUDE.md` (seção Client) mencionando o destaque persistente e a chave `orca-office:notices`. Verificar a leitura do trecho.
