# Tasks

## 1. Serviço local e inventário

- [x] 1.1 Configurar Node.js/TypeScript, React/Vite e Three.js/React Three Fiber. Documentar e executar os comandos de desenvolvimento e de inicialização da versão compilada no Windows.
- [x] 1.2 Implementar adaptador Orca com execFile, argumentos estruturados e tempo limite. Verificar leitura JSON de projetos, workspaces, agentes e terminais no host local e diagnóstico quando a CLI estiver indisponível.
- [x] 1.3 Normalizar identidades e associações. Testar projeto vazio, títulos repetidos, dois worktrees, campos ausentes, páginas parciais e terminal comum sem agente.
- [x] 1.4 Servir a API e o cliente em loopback, verificar Host e origem e validar os destinos das operações. Testar requisição local válida, origem externa e ID desconhecido.

## 2. Atualizações ao vivo

- [x] 2.1 Implementar ciclo compartilhado com revisão, leitura inicial e deltas SSE. Abrir duas abas e verificar que consultas lentas não se sobrepõem nem se multiplicam por aba.
- [x] 2.2 Implementar reconciliação após falha ou lacuna e distinção entre atividade, turno encerrado, atenção, repouso e estado desconhecido. Testar queda, retorno e ausência parcial sem falsa conclusão.
- [x] 2.3 Deduplicar fins de turno e alimentar avisos com a resposta disponível. Verificar carga inicial silenciosa, apenas um aviso por transição e texto correto quando o agente termina com uma pergunta.

## 3. Salas e personagens

- [x] 3.1 Montar vista geral, diretório, corredor, salas identificadas e área comum com o Kit Office e preservar os créditos. Comparar a composição com a referência e localizar um projeto vazio pelo diretório.
- [x] 3.2 Alocar estações por sessão e guardar câmera e assentos no navegador. Preencher uma bancada, adicionar outra ilha e recarregar para verificar a estabilidade das mesas e o acesso pelos corredores.
- [x] 3.3 Integrar poses de trabalho, caminhada e repouso. Validar o rig do kit na passagem cadeira–café–cadeira e verificar que a seleção acompanha a identidade do personagem em movimento.
- [x] 3.4 Exibir crachá, placa com contagens e balão com indicador de novidade. Simular atividade e pedido de atenção em salas diferentes e conferir leitura de perto e na visão geral.

## 4. Estações e conversas

- [x] 4.1 Abrir o painel e enquadrar a mesa pelo clique no personagem ou no mobiliário. Testar o clique durante a caminhada, retorno à visão geral e troca rápida entre duas sessões do mesmo provedor.
- [x] 4.2 Integrar histórico e envio ao chat pelo ID, com rascunho e confirmação. Testar destinos distintos, fila, falha ambígua e duplo clique com adaptador controlado, conferindo que cada ação gera no máximo um envio.
- [x] 4.3 Implementar leitura da transcrição e mensagem ao terminal de agente elegível pelo handle confirmado. Verificar entrega, agente adormecido e handle expirado, preservando o rascunho quando indisponível.
- [x] 4.4 Espelhar o quadro do terminal focado, seja na mesa ou na bancada lateral. Comparar uma interface que redesenha a tela com o painel do Orca e testar descarte de uma leitura atrasada após trocar de estação.

## 5. Validação integrada

- [x] 5.1 Executar com uma sessão de teste o percurso completo de observar o fim de turno, clicar no personagem em circulação e responder. Confirmar no Orca que a resposta entrou na conversa original.
- [x] 5.2 Medir duração das consultas e tempo até a mudança aparecer com várias salas visíveis. Registrar cadência escolhida e comportamento ao fechar o escritório, verificando que o Orca preserva as sessões e terminais.
