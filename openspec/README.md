# OpenSpec — Orca Office

Especificações comportamentais do Orca Office, organizadas por domínio.

## Estrutura

### specs/
Fonte da verdade: como o sistema se comporta hoje.

| Domínio | Descrição |
|---------|-----------|
| [office-presence](specs/office-presence/spec.md) | Salas por projeto, assentos estáveis, estado das sessões, balões de turno e inventário interrompido |
| [workstation-access](specs/workstation-access/spec.md) | Abrir a estação de um agente, respostas formatadas, continuar a conversa com envio seguro, skills e espelhar terminais |
| [office-life](specs/office-life/spec.md) | Planta aberta com ilhas de lazer e rotina dos agentes ociosos (lazer, conversas, repouso, deslocamento) |
| [agent-identity](specs/agent-identity/spec.md) | Aparência variada e estável, nome aleatório, retrato e logo do provedor de cada agente |
| [office-navigation](specs/office-navigation/spec.md) | Câmera, terceira pessoa (andar, mira, sentar), controles de navegação, tela cheia, contadores com listas, diretório lateral, ocultar projetos e paredes e móveis translúcidos |
| [usage-limits](specs/usage-limits/spec.md) | Chips com os limites de uso por provedor (5 h, semanal, mensal), gravidade, detalhes e privacidade dos dados da conta |
| [orca-theme](specs/orca-theme/spec.md) | Cores do tema ativo do Orca, somente leitura, com paletas de reserva |
| [local-service](specs/local-service/spec.md) | Acesso local, pela rede ou por origem configurada com verificação de Host/Origin, consulta ao Orca sob demanda, localização da CLI e instalação como app (PWA) |
| [access-control](specs/access-control/spec.md) | Senha de administrador, sessão de 7 dias, limite de tentativas, recursos protegidos e saída |
| [city-surroundings](specs/city-surroundings/spec.md) | Cidade opcional em volta do escritório, hora do dia com sol/lua e iluminação, porta e janelas como cenário |

### changes/
Modificações propostas. Cada change vive em sua própria pasta até ser arquivada; as concluídas ficam em `changes/archive/`.

## Convenções

- Requisitos usam keywords RFC 2119 (SHALL, MUST, SHOULD, MAY)
- Cenários seguem o formato Given/When/Then, escritos em português
- Specs descrevem **comportamento**, não implementação
