# Design

## Context

O repositório contém OpenSpec, a composição de referência em `assets/scene.glb` e o Kit Office modular. A inspeção do Orca local encontrou chats de Claude, Codex e Antigravity e terminais independentes. Essas quantidades variam durante o uso. A API do kit oferece seleção de peças, posições, colisão e animação. A composição de referência e a cópia no kit são idênticas.

## Goals / Non-Goals

O processo local atende a aplicação compilada e acompanha o runtime já aberto. Fechar o escritório interrompe apenas as consultas. A primeira versão cobre o host local, mensagens e visualização de terminal. Hospedagem remota, inicialização de agentes e emulação interativa de PTY ficam fora do escopo.

## Decisions

1. **Ponte local.** Usar Node.js e TypeScript com `execFile`, o executável da sessão Orca e argumentos separados. Expor operações específicas por HTTP na mesma origem do cliente React/Vite. O processo escuta em loopback, valida Host e origem dos envios e aceita apenas destinos conhecidos. Um backend em nuvem exigiria acesso ao runtime privado. Redirecionar a API pelo proxy do Vite em desenvolvimento.
2. **Inventário único.** Compartilhar entre abas um ciclo de leitura de `repo list`, `agent list`, worktrees e terminais em JSON. Tratar paginação e truncamento por comando. Associar sala por ID do projeto e mesa por ID da sessão no host. Associar terminal por workspace e chave do painel verificada com tabId/leafId, mantendo o handle do terminal para leitura. Campo ausente preserva estado desconhecido. A localização do personagem é apenas visual.
3. **Atualização.** Começar a próxima rodada após a anterior, limitar duração e aplicar espera progressiva nas falhas. Medir latência antes de ajustar a frequência. Distribuir um inventário inicial e mudanças com revisão crescente por SSE. Ao reconectar ou detectar lacuna, obter nova base. Registrar a última conclusão observada por sessão e turno (ou marca de atualização estável junto à transição observada). Suprimir reprodução de avisos da base. WebSocket adicionaria complexidade a um fluxo em que as ações do usuário já usam HTTP.
4. **Cena modular.** React Three Fiber conecta seleção e estado a objetos Three.js. Usar a composição pronta como referência visual e montar salas a partir de bancadas, cadeiras, divisórias, trabalhador e peças de café. Agrupar geometria estática e manter personagens, mesas selecionáveis e telas endereçáveis. Reservar lugares por índices persistidos no navegador com a câmera. Preencher vagas, estender a bancada e abrir outra ilha limitando seu comprimento para manter corredores livres. Usar pontos navegáveis entre sala, porta, café e sofá. Verificar o rig sentado com os clipes de caminhada e, se incompatível, usar poses/modelos compatíveis com a mesma identidade.
5. **Estação focada.** Renderizar o monitor ampliado como painel React para legibilidade e entrada de texto. Para chat nativo, usar `agent read` e `agent send` pelo ID. Mostrar confirmação, fila e resposta conforme evidência do runtime. Para terminal de agente, oferecer histórico com `agent read` quando disponível e mensagem via `orchestration send` ao handle confirmado. Apresentar repouso e orientação para reabrir o workspace quando necessário. Preservar rascunho em memória por sessão. Limitar uma submissão pendente por ação e usar recibos para reconciliar resultado incerto.
6. **Espelho de terminal.** Consultar `terminal read --screen` pelo handle apenas enquanto houver monitor focado. Manter quebras e espaçamento do quadro. Cancelar a leitura ou descartar a resposta tardia na troca de estação. Avaliar xterm.js futuramente caso exista transporte interativo adequado. A saída acumulada da CLI perde sequências de controle e seria inadequada para reconstruir interfaces que redesenham a tela.

## Risks / Trade-offs

- Consultas de vários segundos → exibir horário da última atualização e medir duração do ciclo e defasagem observada na instalação real.
- Turnos inteiros entre duas consultas → só anunciar conclusão identificável. O inventário garante o último estado observado.
- Uma lista parcial pode omitir agentes adormecidos → manter a última identidade conhecida e indicar informação incompleta. Remover vínculos apenas com evidência suficiente.
- Muitos modelos e rótulos por sala → compartilhar malhas e materiais e detalhar avatares e rótulos conforme a distância. Conservar os créditos aplicáveis às peças distribuídas.

## Migration Plan

A aplicação é nova. Disponibilizar um comando local de inicialização com instruções para selecionar o Orca instalado e abrir a URL no navegador ou no Orca. Para reverter, encerrar o serviço e, se desejado, limpar as preferências locais de câmera e assentos. O runtime mantém as conversas e os terminais.
