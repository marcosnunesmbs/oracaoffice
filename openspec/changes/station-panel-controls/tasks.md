# Tasks

## 1. Presets de largura e persistência

- [x] 1.1 Adicionar em `src/data.ts` o tipo `StationWidth` (`'S' | 'M' | 'L'`), o mapa `STATION_WIDTHS` (`S: 400`, `M: 560`, `L: 740`) e os helpers puros `parseStationWidth` e `nextStationWidth`, com testes unitários em `tests/office.test.ts` validando ciclo `S -> M -> L -> S` e fallback para `'S'`; verificar com `npm test`.

## 2. Controles de cabeçalho e minimização da estação

- [x] 2.1 Adicionar em `src/main.tsx` os ícones `minimize` e `width` no componente `Icon`, o estado `stationWidth` (persistido em `localStorage` via `saved('station-width', 'S')`) e `stationMinimized` (resetado para `false` em `choose`), aplicando `--station-w` em `<section className="stage">`; verificar via `tsc --noEmit`.
- [x] 2.2 Atualizar `Station` em `src/main.tsx` para incluir no cabeçalho o botão de largura (ícone `width` + letra `S`/`M`/`L`, somente desktop) e o botão de minimizar mantendo o botão voltar (`←`), e renderizar o modo recolhido `.station.minimized` no canto inferior direito com avatar, nome/título, estado atual, restauração ao clicar e botão fechar (`×`) sem desmontar a estação; verificar compilação com `npm run build`.

## 3. Compositor com botão enviar lateral e estilos responsivos

- [x] 3.1 Atualizar o formulário de mensagem em `Station` (`src/main.tsx`) e os estilos em `src/style.css` para posicionar o botão de envio compacto só com ícone (`aria-label="Enviar"`) ao lado direito do `<textarea>` dentro de `.composer`, mantendo `.skill-list` ancorada acima do compositor; verificar compilação com `npm run build`.
- [x] 3.2 Atualizar `src/style.css` com estilos de `.station`, `.station.minimized`, `.station-actions`, `.station-width-btn` e `.navpad.beside` usando `--station-w`, ocultando `.station-width-btn` e fixando a largura responsiva em `@media (max-width: 650px)`; verificar com `git diff --check`.

## 4. Verificação integrada

- [x] 4.1 Validar todos os cenários no navegador (desktop `> 650px` e mobile `<= 650px`): minimizar/restaurar preservando rascunho, trocar sessão estando minimizado, alternar `S`/`M`/`L` com persistência após reload, ocultação do botão de largura no mobile, reposicionamento do `NavPad`, botão enviar lateral só com ícone e menu de sugestões `/`, além de rodar `npm test` e `npm run build` sem erros.
