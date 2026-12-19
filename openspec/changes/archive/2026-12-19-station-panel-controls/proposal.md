# Proposal

## Why

O painel de conversa da estação (`Station`) tem largura fixa de 400 px, oferece apenas o fechamento total pelo botão voltar (`←`) e posiciona o botão de envio em uma linha abaixo do campo de texto. Isso limita a leitura de respostas longas no desktop, rouba espaço vertical do histórico e obriga o usuário a fechar a conversa toda vez que deseja liberar a visão do escritório 3D.

## What Changes

- Adicionar um botão de **minimizar** no cabeçalho da estação (mantendo o botão voltar `←` ao lado do avatar para fechar), recolhendo o painel para uma barra compacta no canto inferior direito com avatar, identificação, estado atual e ações para restaurar ou fechar, sem encerrar a conversa nem interromper o acompanhamento de turno.
- Adicionar um botão de **largura do chat** visível apenas no modo desktop (`> 650px`), exibindo um símbolo de largura seguido da letra `S`, `M` ou `L` e alternando ciclicamente entre pequeno (`S` = 400 px, tamanho atual), médio (`M` = 560 px) e largo (`L` = 740 px), persistindo a preferência localmente e deslocando o `NavPad` conforme a largura ativa.
- Posicionar o botão de envio ao lado direito do `<textarea>` no compositor em formato compacto só com ícone (`aria-label="Enviar"`), mantendo a lista de sugestões de skills `/` ancorada acima do compositor.

## Capabilities

### New Capabilities

_(Nenhuma)_

### Modified Capabilities

- `workstation-access`: acrescenta minimização do painel de estação para barra compacta, alternância de largura no desktop (`S`/`M`/`L`) e botão de envio em ícone ao lado do campo de mensagem.

## Impact

- UI e estado do painel da estação em `src/main.tsx` (cabeçalho, barra minimizada, persistência de largura em `localStorage`, compositor lado a lado).
- Layout responsivo, largura dinâmica via `--station-w` e posicionamento do `NavPad` em `src/style.css`.
- Testes de navegador (`tests/browser.mjs`) e testes unitários de apoio para o ciclo/validação de largura.
