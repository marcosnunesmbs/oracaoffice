# Proposal

## Why

Toda a interface do Orca Office está escrita em português, com os textos espalhados pelo código do cliente e do servidor. O projeto vai ser aberto como open source, e o próprio Orca já tem seletor de idioma (`uiLanguage`). O escritório deve falar o mesmo idioma do Orca da máquina e deixar o usuário trocar quando quiser, começando por português e inglês.

## What Changes

- **Catálogos de idioma próprios do projeto.** Todo texto fixo da interface sai do código e vai para catálogos de pt-BR e en com as mesmas chaves: rótulos, botões, avisos, descrições acessíveis, placas do cenário, tela de senha, aviso offline e nome/descrição do app. Exemplos: "Projetos", "Terminei aqui", "Aguardando você".
- **Idioma padrão vindo do Orca.** O servidor lê `uiLanguage` nas configurações do Orca, só leitura e no mesmo lugar de onde já lê o tema.
  - `pt…` vira pt-BR e `en…` vira en.
  - `system` usa o idioma do sistema da máquina que roda o serviço.
  - Qualquer idioma sem suporte cai em inglês.
- **Troca manual no escritório.** Um seletor no topo oferece "Automático (segue o Orca)", "Português (Brasil)" e "English".
  - A escolha é gravada pelo servidor num arquivo de configuração próprio do escritório, fora dos arquivos do Orca.
  - Ela vale para todos que abrem o escritório, com o mesmo idioma no PC, no celular e na rede.
  - Todas as abas abertas mudam de idioma em poucos segundos, sem recarregar.
- **Tela de senha no idioma certo.** Antes de entrar, a tela de senha já aparece no idioma efetivo, informado pelo status de autenticação, que é público. Ela não tem seletor, porque gravar exige sessão.
- **Mensagens do servidor como códigos.** Erros e avisos conhecidos passam a ser enviados como códigos, e o cliente traduz. Alguns exemplos:
  - senha inválida, muitas tentativas e sessão necessária;
  - inventário desatualizado e "atualizando inventário";
  - CLI do Orca ausente ou sem resposta;
  - sessão, terminal ou tela indisponível.

  Mensagens desconhecidas que vêm do Orca continuam aparecendo como chegaram.
- **Datas e números no idioma ativo.** Horários, dias da semana e porcentagens seguem o idioma ativo, por exemplo "ter. 0:00" e "Tue 0:00", ou "4,9%" e "4.9%".
- **Fora do escopo:**
  - conteúdo das conversas dos agentes;
  - textos que o Orca já entrega prontos, como a descrição do reset dos limites de uso;
  - nomes dos agentes, que continuam os mesmos em qualquer idioma;
  - outros idiomas além de pt-BR e en;
  - preferência de idioma por navegador ou por usuário.
- **Documentação de contribuição.** A regra "a UI é em pt-BR" vira "todo texto da UI vem dos catálogos, sempre nos dois idiomas".

## Capabilities

### New Capabilities

- `localization`: idioma efetivo do escritório (escolha salva, depois Orca, depois sistema, depois inglês), seletor de idioma, gravação da escolha no serviço, propagação para todos os clientes, catálogos completos em pt-BR e en, e formatação de datas e números no idioma ativo.

### Modified Capabilities

- `access-control`: o status público de autenticação passa a informar o idioma efetivo, para que a tela de senha apareça nesse idioma, e as respostas de erro do login passam a ser códigos traduzidos pelo cliente.
- `local-service`: o serviço passa a gravar uma configuração própria (o idioma escolhido), com proteção de sessão e de origem, sem nunca escrever nos arquivos do Orca. O aviso offline do app instalado segue o idioma efetivo.
- `orca-theme`: a leitura das configurações do Orca, que hoje traz só o tema, passa a trazer também o idioma da interface, com o mesmo acesso só leitura e a mesma reserva quando o campo falta.

## Impact

- **Cliente:**
  - `src/main.tsx` concentra a maior parte dos textos;
  - `src/data.ts`, com os rótulos de estado;
  - `src/usage.ts`, com as janelas de uso e os formatos `pt-BR` fixos;
  - `src/scene.tsx`, com placas, etiquetas e nomes acessíveis;
  - `src/theme.ts`, que passa a receber também o idioma;
  - módulo novo de catálogos (`src/i18n/` ou similar) e um contexto de idioma.
- **Servidor:**
  - `server/theme.ts` lê `uiLanguage`;
  - novo módulo de configuração do escritório, com leitura e gravação de `settings.json` na pasta de dados do usuário, ao lado da pasta do Orca mas separada dela;
  - `server/index.ts` ganha `POST /api/settings`, o idioma em `/api/theme` e em `/api/auth/status`, e códigos de erro;
  - `server/orca.ts`, `server/feed.ts`, `server/usage.ts` e `server/skills.ts` passam a usar códigos de erro.
- **Arquivos estáticos:**
  - `public/sw.js` passa a ter o aviso offline nos dois idiomas;
  - `manifest.webmanifest` e `index.html` têm o nome e a descrição do app;
  - o manifesto é estático, então fica um idioma só; o design decide como.
- **Testes:**
  - `tests/browser.mjs` fixa o idioma das asserções atuais e ganha uma passagem em inglês;
  - um teste unitário garante que os catálogos têm as mesmas chaves;
  - testes do mapeamento de idioma e da gravação da configuração.
- **Documentação:** `CLAUDE.md` (regra de idioma da UI), `README.md` (configuração de idioma) e as specs existentes. Os textos citados nos cenários atuais continuam valendo como os textos em pt-BR.
- **Sem dependências novas.**
