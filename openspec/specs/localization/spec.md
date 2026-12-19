# localization Specification

## Purpose

Mostrar a interface do Orca Office no idioma do Orca da máquina, começando por português (Brasil) e inglês, e deixar o usuário escolher outro idioma para todos que abrem o escritório.

## Requirements

### Requirement: Supported languages

The office SHALL offer its whole interface in Brazilian Portuguese (pt-BR) and English (en). Every fixed interface text SHALL come from the project's own language catalogs, and both catalogs MUST define the same texts.

#### Scenario: Interface em inglês

- **GIVEN** o idioma efetivo é inglês
- **WHEN** o usuário abre o escritório
- **THEN** diretório, contadores, estação, placas do cenário, botões, avisos e descrições acessíveis aparecem em inglês
- **AND** por exemplo, "Projetos" vira "Projects", e "Terminei aqui" vira o texto equivalente em inglês.

#### Scenario: Catálogos completos

- **WHEN** um texto da interface existe num idioma
- **THEN** ele existe também no outro, e nenhum texto aparece como chave crua ou em idioma misturado.

#### Scenario: Conteúdo que não é da interface

- **WHEN** o idioma efetivo muda
- **THEN** as mensagens das conversas, os títulos das sessões, os nomes dos projetos e os nomes dos agentes continuam como estão
- **AND** textos que o Orca entrega prontos, como a descrição do reset dos limites de uso, também aparecem como chegaram.

### Requirement: Language follows Orca by default

While the office language is set to automatic, the effective language SHALL be the interface language configured in Orca. When Orca follows the system, it SHALL be the language of the machine running the office service. Any language other than Portuguese or English, or a missing setting, SHALL fall back to English.

#### Scenario: Orca em português

- **GIVEN** o idioma do escritório está em automático e o Orca está em português
- **WHEN** o escritório é aberto
- **THEN** a interface aparece em português (Brasil).

#### Scenario: Orca segue o sistema

- **GIVEN** o idioma do escritório está em automático, o Orca segue o sistema e a máquina está em português
- **WHEN** alguém abre o escritório de um celular configurado em inglês
- **THEN** a interface aparece em português, igual à da máquina.

#### Scenario: Idioma sem suporte

- **GIVEN** o idioma do escritório está em automático e o Orca está num idioma que o escritório não tem
- **WHEN** o escritório é aberto
- **THEN** a interface aparece em inglês.

#### Scenario: Troca de idioma no Orca

- **GIVEN** o idioma do escritório está em automático
- **WHEN** o usuário troca o idioma no Orca
- **THEN** o escritório adota o novo idioma em poucos segundos, sem recarregar.

### Requirement: Language selector

The top bar SHALL offer a language selector with "automatic (follows Orca)", "Português (Brasil)" and "English", each option written in its own language except the automatic one, which SHALL show the language Orca currently gives. Choosing an option SHALL apply it immediately.

#### Scenario: Escolher inglês

- **GIVEN** o escritório em português, seguindo o Orca
- **WHEN** o usuário escolhe "English" no seletor
- **THEN** a interface passa para inglês na hora.

#### Scenario: Voltar ao automático

- **GIVEN** o usuário escolheu um idioma fixo
- **WHEN** ele escolhe a opção automática
- **THEN** o escritório volta a seguir o idioma do Orca.

#### Scenario: Opção automática informa o idioma do Orca

- **WHEN** o usuário abre o seletor
- **THEN** a opção automática mostra entre parênteses o idioma que o Orca está dando no momento.

### Requirement: Shared language choice

The chosen language SHALL be saved by the office service and SHALL apply to everyone who opens the office, on every device, surviving page reloads and service restarts. Open tabs SHALL switch to a new choice within a few seconds without reloading. Saving MUST require a signed-in session and a matching origin.

#### Scenario: Celular acompanha o PC

- **GIVEN** o escritório aberto no PC e no celular
- **WHEN** o usuário escolhe "English" no PC
- **THEN** o celular também passa para inglês em poucos segundos, sem recarregar.

#### Scenario: Reinício do serviço

- **GIVEN** o idioma fixado em inglês
- **WHEN** o serviço é reiniciado
- **THEN** o escritório continua em inglês.

#### Scenario: Gravação sem sessão

- **WHEN** chega um pedido de troca de idioma sem sessão válida ou de outra origem
- **THEN** o serviço recusa e o idioma salvo não muda.

#### Scenario: Valor inválido

- **WHEN** chega um pedido de troca para um idioma que o escritório não oferece
- **THEN** o serviço recusa o pedido e o idioma salvo não muda.

### Requirement: Localized formats

Times, weekdays, dates and numbers shown by the office SHALL be formatted for the effective language.

#### Scenario: Horário de reset

- **GIVEN** um limite de uso que reinicia na terça à meia-noite, sem descrição do Orca
- **WHEN** o idioma efetivo é português
- **THEN** aparece "ter. 00:00"
- **AND** em inglês aparece o equivalente em inglês, como "Tue 00:00".

#### Scenario: Porcentagem

- **WHEN** um uso de 4,9% é exibido
- **THEN** aparece "4,9%" em português e "4.9%" em inglês.

### Requirement: Localized service messages

Errors and notices from the office service that the user can see SHALL be shown in the effective language. Messages that come from Orca and that the office does not recognize SHALL be shown as received.

#### Scenario: Inventário desatualizado em inglês

- **GIVEN** o idioma efetivo é inglês
- **WHEN** um envio é recusado porque o inventário está desatualizado
- **THEN** a estação mostra o aviso em inglês.

#### Scenario: Erro desconhecido do Orca

- **WHEN** o Orca devolve uma mensagem de erro que o escritório não conhece
- **THEN** ela aparece exatamente como o Orca a enviou.
