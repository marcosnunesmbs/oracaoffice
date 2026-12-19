# Design

## Context

- **Como os personagens são feitos hoje.** Os agentes vêm dos makers dos kits (`src/characters.ts`): `createAsset(opts)` de cada `.mjs`. Esse `createAsset` monta o personagem com uma roupa fixa (`CFG.wear`) e só repassa figura, idade, porte, expressão e cores da paleta.
- **O gerador completo existe, mas não é exportado.** O `createCharacter(cfg)` interno aceita `wear: { <vaga>: '<peça>' | { name, ...ajustes } }` e o mesmo módulo traz um `WARDROBE` com cerca de 260 peças. Nenhum dos dois é exportado.
- **Vagas reconhecidas pelo gerador:** `hat`, `hair`, `eyes`, `face`, `neck`, `top`, `coat`, `bottom`, `feet`, `back`, `belt`, `hands`, `righthand` e `lefthand`.
- **Licença.** Os módulos `.mjs` estão sob a licença Polyfork, que permite modificar livremente e proíbe redistribuir ou revender. Os arquivos já estão no repositório; expor duas funções não muda isso.
- **Onde gravar.** O servidor já tem um `SettingsStore` (`<ORCA_OFFICE_DATA>/settings.json`, escrita atômica) que hoje guarda só `language`.

## Goals / Non-Goals

**Goals:**
- Aparência do usuário montada por vagas, sobre o mesmo esqueleto dos agentes, guardada no servidor e validada lá.
- Expor o guarda-roupa do kit sem alterar os arquivos do kit.
- Catálogo pequeno e testado, compartilhado entre cliente e servidor.

**Non-Goals:**
- Colocar o personagem na cena: isso fica para `add-first-person-presence`. Esta change entrega o personagem montável, o painel e a gravação.
- Ajustes finos por peça (comprimento de manga, volume do cabelo…). Cada vaga recebe só o nome da peça e usa os ajustes padrão dela.
- Mais de um usuário ou personagem: o escritório tem uma senha só, e "você" é um só.
- Mudar a aparência dos agentes.

## Decisions

### 1. Expor o gerador com um transform do Vite, sem editar o kit
- **Como:** um `vite.config.ts` na raiz registra um plugin `transform` que, só para `assets/kit-office/seated-worker.mjs`, acrescenta ao fim do código `export { createCharacter, WARDROBE }`.
- **Por que funciona nos dois modos:** o `createServer` do modo dev carrega a configuração da raiz automaticamente, e o `vite build` também.
- **Por que o `seated-worker`:** é o maker com o maior `WARDROBE` (261 peças).
- **Alternativas descartadas:**
  - Editar o `.mjs` à mão: seria perdido ao atualizar o kit.
  - Copiar o módulo para `src/`: 1,4 MB duplicado.
  - Montar o personagem por fora: impossível, porque o encaixe das roupas depende do solver interno.
- **Proteção:** o plugin falha o build com mensagem clara se não encontrar `function createCharacter` ou `const WARDROBE` no arquivo. Assim, uma atualização do kit que renomeie algo é percebida na hora.

### 2. Catálogo compartilhado em `server/avatar.ts`, sem imports de Node
- **O que o módulo contém:**
  - o tipo `Avatar`;
  - o `CATALOG` (vaga → lista de nomes de peças, e quais vagas aceitam "nada");
  - as listas de expressões, idades e paletas de cor sugeridas;
  - `DEFAULT_AVATAR`;
  - `normalizeAvatar(raw)`.
- **Mesmo padrão de `server/language.ts` e `server/palette.ts`:** o cliente importa o módulo para montar o painel, e o servidor o usa para validar.
- **`normalizeAvatar`:** devolve `{ ok: true, avatar }` ou `{ ok: false }` na gravação. Na leitura do arquivo, troca cada campo inválido pelo padrão, sem descartar o resto.
- **Forma salva:**
  ```ts
  type Avatar = {
    figure: 'feminine' | 'masculine'
    age: 'teen' | 'adult' | 'old'
    build: number            // 0.86–1.16, como os agentes
    expression: string       // de EXPRESSIONS
    colors: Record<'skin'|'hair'|'shirt'|'coat'|'denim'|'boot'|'frame', `#${string}`>
    wear: Partial<Record<Slot, string>>   // ausente = "nada"
  }
  ```
- **Validação das cores:** `/^#[0-9a-f]{6}$/i`, aceitando qualquer cor (o painel oferece seletor livre e amostras).
- **Cores derivadas:** `crease`, `brow`, `cuff`, `waistband`, `sole` e afins são calculadas no cliente com o mesmo `shade()` usado nos agentes. Por isso não são salvas.

### 3. Vagas do painel e vagas do gerador (resultado do spike)
- **Galeria:** `tests/wardrobe.html` (dev) veste cada peça do catálogo sobre a roupa base, nas figuras feminina e masculina, com `?age=teen|old` e `?slot=<vaga>`. Todas as peças abaixo renderizaram sem erro nas três idades. Nenhuma exige outra peça: um casaco sobre a camiseta e um chapéu sobre o cabelo se ajustam sozinhos (`overHair`, camadas).
- **O que o spike corrigiu no rascunho:**
  - `hoop-earrings` e `ear-piece` ocupam a vaga `neck` do gerador, então "orelhas" e "pescoço" viraram **uma vaga só**;
  - `hoodie` e `jumper` ocupam a vaga `coat`; o painel os oferece em "agasalho", sobre a camisa;
  - `long-skirt` também ocupa a vaga `coat` e **saiu do catálogo**, para não disputar com o casaco;
  - barbas (`stubble`, `moustache`, `goatee`, `full-beard`) são `masculineOnly` e `adultOnly`. Na figura feminina e em adolescentes, o gerador simplesmente não as desenha. O painel as esconde nesses casos, e a normalização as remove.
- **Vagas do painel e vaga do gerador** (onde estão marcadas como opcionais, aceitam "nada"):

  | Vaga do painel | Gerador | Opcional | Peças |
  |---|---|---|---|
  | chapéu | `hat` | sim | cap, flat-cap, beanie, headset, brim-hat, felt-hat |
  | cabelo | `hair` | sim (careca) | cropped-hair, side-part, buzz, bob, bun, ponytail, long-hair, afro |
  | óculos | `eyes` | sim | glasses, wayfarers, cateyes, aviators |
  | rosto | `face` | sim | stubble, moustache, goatee, full-beard, freckles, blush |
  | pescoço e orelhas | `neck` | sim | scarf, lanyard, pearls, hoop-earrings, ear-piece |
  | camisa | `top` | não | shirt, t-shirt, workshirt |
  | agasalho | `coat` | sim | hoodie, jumper, coat, waistcoat, lab-coat, shell-jacket, long-coat |
  | parte de baixo | `bottom` | não | pants, shorts, pleated-skirt, dungarees |
  | calçado | `feet` | não | sneakers, low-shoes, chelsea-boots, ankle-boots, slides |
  | pulso | `hands` | sim | wristwatch, bangles |
  | costas | `back` | sim | backpack, shoulder-bag, tote-bag |
  | na mão | `lefthand` / `righthand` | sim | paper-cup, tablet, notebook, book (esquerda); marker-pen (direita) |

- **Cores escolhidas e zonas do gerador que elas pintam:**
  - `skin` pinta `skin`, e `crease` sai de `shade(skin, 0.86)`;
  - `hair` pinta `hair`, `beard`, `stache` e `stubble`, e `brow` sai de `shade(hair, 0.9)`;
  - `shirt` pinta `shirt`, e `cuff` sai de `shade(shirt, 0.9)`;
  - `coat` pinta `coat` (agasalhos), e `coatTrim` sai de `shade(coat, 0.8)`;
  - `denim` pinta `denim` e `skirt`, e `waistband`, `skirtFold` e `skirtBand` saem de `shade(denim, 0.85)`;
  - `boot` pinta `boot` (calçados);
  - `frame` pinta `frame` (óculos e pérolas).
  
  Chapéus, bolsas e objetos usam as cores próprias do kit.

### 4. API
- **`GET /api/avatar`:** devolve `{ avatar }`.
- **`POST /api/avatar`:** recebe `{ avatar }`, grava e responde `{ avatar }` já normalizado, ou `400 { error: 'invalid_avatar' }`.
- **Proteção:** ambos passam pela sessão e pela checagem de `Origin` que todo POST já tem.
- **Por que um endpoint próprio e não `/api/settings`:** `settings` hoje é o idioma do escritório inteiro e é lido a cada 5 s pelo poll do tema. A aparência é maior, muda raramente e só interessa ao cliente quando ele abre ou volta o foco.
- **`SettingsStore`:** ganha `setAvatar()` e passa a ler `avatar` no `load()`. A escrita atômica atual é reaproveitada, e `language` continua intocado.

### 5. Cliente
- **`src/characters.ts`:** ganha `loadSelf()`, com o import dinâmico do `seated-worker` transformado, e `buildSelf(avatar)`. Ele monta o `cfg` (figura, idade, porte, expressão, paleta derivada, `wear`) e chama `createCharacter`, aplicando o mesmo `traverse` (sombras, sem frustum culling) que `build()` aplica aos agentes.
- **Hook `useAvatar()`:**
  - busca `/api/avatar` ao abrir e a cada `focus`/`visibilitychange`;
  - guarda o último valor em memória;
  - expõe `save(next)`.
- **Painel `AvatarBuilder` (`src/avatar-builder.tsx`):**
  - **abertura:** abre pelo botão novo na `.tools`, ao lado de primeira pessoa;
  - **preview:** um `<Canvas>` pequeno e próprio, montado só enquanto o painel está aberto. Ele soma um contexto WebGL temporário ao da cena (hoje: cena + retratos), dentro do limite dos navegadores; o `usePortrait` não serve porque gera uma imagem estática;
  - **troca de peça:** remonta o personagem com `useMemo` sobre a aparência em edição. Cada montagem leva dezenas de ms, aceitável a cada clique;
  - **controles:** lista de vagas com setas ou grade de opções, amostras de cor com `<input type="color">`, e os botões Salvar e Cancelar;
  - **Esc:** fecha o painel sem salvar;
  - **teclado:** as teclas de direção não movem a câmera enquanto o painel tem foco (mesma regra da `Station`).
- **i18n:** chaves `avatar.*`, com uma por vaga e uma por peça (`avatar.item.<nome>`), mais o erro `error.invalid_avatar`. O `tests/i18n.test.ts` já garante as duas línguas.

## Risks / Trade-offs

- [Uma atualização do kit muda o código interno] → o plugin falha o build com mensagem explícita, e o teste do catálogo verifica que todo nome do catálogo existe no `WARDROBE` exposto.
- [Combinações que quebram visualmente (casaco longo com saia longa, chapéu com cabelo volumoso)] → o spike testa as combinações das vagas que se sobrepõem; o que não fica bom sai do catálogo. Dá para refinar depois sem mudar a spec.
- [Peso do preview: um segundo contexto WebGL] → ele só existe com o painel aberto e é destruído ao fechar.
- [Duas abas salvando ao mesmo tempo] → a última gravação vence. Não há edição concorrente real, porque o usuário é um só.

## Migration Plan

- **Arquivos antigos:** um `settings.json` sem `avatar` continua válido e usa `DEFAULT_AVATAR`. Nada precisa ser migrado.
- **Rollback:** remover o campo, o endpoint e o `vite.config.ts`. O `settings.json` com `avatar` continua sendo lido pelo código antigo, que ignora campos desconhecidos.

## Open Questions

- Qual é o padrão inicial do personagem: uma combinação neutra fixa, ou sorteada uma vez e gravada? A proposta é fixa (camisa, calça, tênis, cabelo curto); pode mudar sem afetar a spec.
