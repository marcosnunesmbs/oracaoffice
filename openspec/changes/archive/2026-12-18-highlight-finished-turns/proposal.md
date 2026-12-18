# Proposal

## Why

Quando um agente encerra um turno, o escritório mostra um balão com um trecho da resposta, mas ele some em cerca de 12 s, e o único indicador que fica é um "●" discreto ao lado do nome. Com vários agentes trabalhando, é fácil perder quem já respondeu e está esperando ser lido. Além disso, os avisos vivem só na memória da página e desaparecem ao recarregar.

## What Changes

- O balão de fim de turno passa a ficar visível sobre o avatar até ser consultado, mostrando o começo da resposta (ou "Turno encerrado" quando não há texto), e pulsa em brilho verde para chamar atenção.
- Na lista lateral, o busto do agente com resposta não lida pisca em verde, num padrão distinto do anel fixo de "Trabalhando".
- O destaque (balão, brilho e busto piscando) termina quando o usuário seleciona o agente por qualquer caminho: avatar, etiqueta, mesa, linha da lista lateral, busto ou roster.
- O destaque também termina se o agente voltar a trabalhar antes de ser selecionado, pois a resposta exibida deixa de ser a atual.
- Os avisos não lidos são guardados no navegador e reaparecem após recarregar a página, enquanto o agente continuar no inventário e não tiver voltado a trabalhar.
- De longe, o balão se reduz a um marcador compacto para que vários avisos simultâneos não cubram a vista; de perto, mostra o trecho da resposta.
- A redação continua tratando o evento como fim de turno, sem afirmar que uma tarefa foi concluída.

## Capabilities

### New Capabilities

_Nenhuma._

### Modified Capabilities

- `office-presence`: o requisito "Turn notifications" passa a exigir um destaque persistente (balão brilhante e busto piscando) até a consulta, limpo pela seleção do agente ou pela retomada de trabalho, e preservado ao recarregar a página.

## Impact

- `src/data.ts` (`useOffice`): estado de avisos persistido em `localStorage` (`orca-office:notices`), limpeza ao detectar `working` e ao selecionar.
- `src/scene.tsx` (`Avatar`, `Tag`): balão persistente com animação de brilho e modo compacto à distância.
- `src/main.tsx` (`AgentLink`, `Bust`, roster): busto piscando para avisos não lidos.
- `src/style.css`: animações de brilho e piscar usando `--ok`.
- Sem mudanças no servidor nem no protocolo: `server/feed.ts` continua emitindo `notes` apenas em transições `working → done` observadas.
