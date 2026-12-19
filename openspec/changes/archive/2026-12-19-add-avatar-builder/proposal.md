# Proposal

## Why

No escritório, quem tem corpo são só os agentes. O usuário vê tudo em primeira pessoa, mas não tem um personagem seu, e a próxima mudança (`add-first-person-presence`) vai dar a ele um corpo que os agentes respeitam e que aparece na vista em órbita. Para isso, ele precisa poder montar a própria aparência. Os modelos do kit já trazem um guarda-roupa com mais de 200 peças, mas o gerador exportado usa uma roupa fixa e só deixa mudar cores e corpo.

## What Changes

- **Personagem do usuário.** O escritório passa a ter um personagem que é "você", separado dos agentes, montado sobre o mesmo esqueleto e as mesmas animações.
- **Painel de montagem.** Um botão na barra de ferramentas da cena abre o painel, com preview 3D girando. Ele permite escolher:
  - figura, idade, porte e expressão;
  - cores de pele, cabelo, camisa, casaco, calça, sapato e armação dos óculos;
  - uma peça por vaga de um **catálogo curado** de cerca de 60 peças próprias de escritório. As vagas são chapéu, cabelo, óculos, rosto, pescoço e orelhas, camisa, agasalho, parte de baixo, calçado, pulso, costas e objeto na mão; algumas aceitam "nada".
- **Guardado no servidor.** A aparência é gravada no arquivo de configurações do escritório, o mesmo que já guarda o idioma. Abrir o escritório no celular ou em outro navegador mostra o mesmo personagem, e um personagem nunca montado começa com uma aparência padrão.
- **Validação contra o catálogo.** O servidor só aceita peças, opções e cores que existam no catálogo e recusa o resto com o erro `invalid_avatar`. Nada além do catálogo chega ao gerador.
- **Guarda-roupa liberado sem editar o kit.** O gerador completo do kit, que aceita qualquer combinação de peças, passa a ser exposto ao cliente no build. Os arquivos do kit continuam intactos.
- **Textos do painel nos dois idiomas.** Rótulos de vagas, peças e opções entram nos catálogos pt-BR e en.

## Capabilities

### New Capabilities
- `user-avatar`: personagem próprio do usuário. Cobre a aparência montada a partir de um catálogo curado, o painel de montagem com preview, a gravação no servidor válida em qualquer aparelho e a validação do que é salvo.

### Modified Capabilities
<!-- Nenhuma: a aparência dos agentes (`agent-identity`) não muda, e o novo endpoint já cai na regra geral de `access-control` ("every office data endpoint… MUST require a valid session"). -->

## Impact

- **Servidor:**
  - `server/settings.ts` passa a ter o campo `avatar`, com validação;
  - `server/index.ts` ganha `GET /api/avatar` e `POST /api/avatar`, ambos atrás da sessão;
  - módulo novo `server/avatar.ts`, sem imports de Node, com o catálogo e a validação compartilhados com o cliente.
- **Cliente:**
  - `src/characters.ts` passa a montar um personagem a partir de uma aparência escolhida;
  - componente novo do painel;
  - botão em `main.tsx`;
  - estilos em `style.css`;
  - chaves novas em `src/i18n/pt-BR.ts` e `src/i18n/en.ts`.
- **Build:** um `vite.config.ts` novo, o primeiro do projeto, traz um plugin de transform que expõe `createCharacter` e `WARDROBE` de `assets/kit-office/seated-worker.mjs`. Ele vale para o `vite build` e para o servidor em modo dev, porque o `createServer` carrega o arquivo de configuração da raiz.
- **Testes:**
  - unitários da validação e do armazenamento;
  - passo novo em `tests/browser.mjs` (abrir o painel, trocar uma peça e salvar).
- **Documentação:**
  - CLAUDE.md: personagem do usuário e endpoint novo;
  - README: seção sobre o personagem.
