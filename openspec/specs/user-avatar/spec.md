# user-avatar Specification

## Purpose

Dar ao usuário um personagem próprio no escritório, montado por ele num painel a partir dos modelos de personagem do escritório, com suas proporções, opções, cores e acessórios, e guardado pelo serviço para ser o mesmo em qualquer aparelho.

## Requirements

### Requirement: User character

The office SHALL have one character that represents the user, distinct from the agents, built on the same body and animations as the agents and shown with the appearance the user chose.

#### Scenario: Personagem nunca montado

- **GIVEN** o usuário nunca salvou uma aparência
- **WHEN** o escritório abre
- **THEN** o personagem do usuário usa uma aparência padrão do escritório
- **AND** essa aparência é a mesma em todo aparelho até ele salvar outra.

### Requirement: Character builder panel

The office SHALL offer a character builder, opened from the scene toolbar, that shows a 3D preview of the user's character and updates it at once as the user changes the model, its proportions, its options or its colors. Each model SHALL keep its own draft while the panel is open, and "Generate variation" SHALL draw new colors and proportions for the current model.

#### Scenario: Abrir o painel

- **WHEN** o usuário aciona o botão do personagem na barra da cena
- **THEN** abre o painel com o preview e a aparência salva carregada.

#### Scenario: Trocar uma peça

- **WHEN** o usuário muda o modelo, um controle deslizante, uma opção ou uma cor
- **THEN** o preview mostra a troca em seguida, sem salvar nada ainda.

#### Scenario: Voltar a um modelo já editado

- **GIVEN** o usuário mudou cores de um modelo e passou para outro
- **WHEN** volta ao primeiro modelo sem fechar o painel
- **THEN** encontra as mudanças que tinha feito nele.

#### Scenario: Fechar sem salvar

- **GIVEN** o usuário mudou peças no painel
- **WHEN** fecha o painel sem salvar
- **THEN** o personagem continua com a última aparência salva.

### Requirement: Model catalog

The builder SHALL offer the Polyfork character models shipped with the office, grouped in the list as everyday and work, film, and history and fantasy. For the chosen model it SHALL offer that model's own proportion sliders, options (hats, held objects, armour pieces and the like, with "none" where the model allows it) and color zones, plus the office's glasses and watch, which fit every model. Models MUST load only when shown, so the office does not download every model up front.

#### Scenario: Escolher um modelo

- **WHEN** o usuário abre a lista de modelos
- **THEN** vê os modelos agrupados em "Dia a dia e trabalho", "Cinema" e "História e fantasia"
- **AND** ao escolher um, o painel passa a mostrar os controles, opções e cores daquele modelo.

#### Scenario: Óculos do escritório

- **WHEN** o usuário escolhe óculos redondos, retangulares ou escuros em qualquer modelo
- **THEN** os óculos aparecem no rosto do personagem, à frente dos olhos.

#### Scenario: Objeto na mão

- **GIVEN** o personagem do usuário segura uma espada, um arco, um cajado ou outro objeto
- **WHEN** ele se senta
- **THEN** o objeto some da mão e volta quando ele se levanta.

### Requirement: Saved on the service

Saving in the builder SHALL store the appearance on the service, behind the session, so the same character appears in every browser and device that opens the office. Other open tabs SHALL pick it up when they regain focus, without reloading.

#### Scenario: Abrir no celular

- **GIVEN** o usuário salvou uma aparência no computador
- **WHEN** abre o escritório no celular
- **THEN** o personagem aparece com a mesma aparência.

#### Scenario: Outra aba aberta

- **GIVEN** duas abas do escritório abertas
- **WHEN** o usuário salva uma aparência nova numa delas e volta para a outra
- **THEN** a outra aba passa a mostrar a aparência nova.

#### Scenario: Falha ao salvar

- **WHEN** o serviço não responde ou recusa a gravação
- **THEN** o painel continua aberto com as escolhas feitas e mostra um aviso de que não foi possível salvar.

### Requirement: Validated appearance

The service MUST accept only appearances made of a catalog model, that model's own options and values within their ranges, and well-formed colors for that model's color zones, and MUST reject anything else with the error `invalid_avatar` without changing what is stored.

#### Scenario: Peça desconhecida

- **WHEN** uma requisição tenta salvar um modelo que não está no catálogo, uma opção ou cor que o modelo não tem, ou um valor fora da faixa
- **THEN** o serviço responde `invalid_avatar` e a aparência salva continua a mesma.

#### Scenario: Cor malformada

- **WHEN** uma requisição envia uma cor que não é `#rrggbb`
- **THEN** o serviço responde `invalid_avatar`.

#### Scenario: Arquivo corrompido

- **GIVEN** a aparência gravada está ilegível ou tem opções que saíram do catálogo
- **WHEN** o serviço inicia
- **THEN** as partes inválidas voltam ao padrão e o resto da configuração do escritório (como o idioma) é mantido.

### Requirement: Builder in the office language

The builder's labels, model and group names, option names and values, color zone names and messages SHALL appear in the office's effective language.

#### Scenario: Escritório em inglês

- **GIVEN** o idioma efetivo é inglês
- **WHEN** o usuário abre o painel
- **THEN** os nomes dos modelos, das opções e das cores aparecem em inglês.
