# OpenSpec — Orca Office

Especificações comportamentais do Orca Office, organizadas por domínio.

## Estrutura

### specs/
Fonte da verdade: como o sistema se comporta hoje.

| Domínio | Descrição |
|---------|-----------|
| [office-presence](specs/office-presence/spec.md) | Salas por projeto, assentos estáveis, estado das sessões, balões de turno e inventário interrompido |
| [workstation-access](specs/workstation-access/spec.md) | Abrir a estação de um agente, continuar a conversa com envio seguro e espelhar terminais |
| [office-life](specs/office-life/spec.md) | Planta aberta com ilhas de lazer e rotina dos agentes ociosos (lazer, conversas, repouso, deslocamento) |
| [agent-identity](specs/agent-identity/spec.md) | Aparência variada e estável, nome aleatório e retrato de cada agente |
| [office-navigation](specs/office-navigation/spec.md) | Câmera, controles de navegação, tela cheia, contadores com listas e diretório lateral |
| [orca-theme](specs/orca-theme/spec.md) | Cores do tema ativo do Orca, somente leitura, com paletas de reserva |
| [local-service](specs/local-service/spec.md) | Serviço só em loopback, verificação de origem, consulta ao Orca sob demanda e localização da CLI |

### changes/
Modificações propostas. Cada change vive em sua própria pasta até ser arquivada; as concluídas ficam em `changes/archive/`.

## Convenções

- Requisitos usam keywords RFC 2119 (SHALL, MUST, SHOULD, MAY)
- Cenários seguem o formato Given/When/Then, escritos em português
- Specs descrevem **comportamento**, não implementação
