# user-avatar Specification

## Purpose

Dar ao usuário um personagem próprio no escritório, montado por ele num painel a partir de um catálogo curado de roupas, cores e acessórios, e guardado pelo serviço para ser o mesmo em qualquer aparelho.

## Requirements

### Requirement: User character

The office SHALL have one character that represents the user, distinct from the agents, built on the same body and animations as the agents and shown with the appearance the user chose.

#### Scenario: Personagem nunca montado

- **GIVEN** o usuário nunca salvou uma aparência
- **WHEN** o escritório abre
- **THEN** o personagem do usuário usa uma aparência padrão do escritório
- **AND** essa aparência é a mesma em todo aparelho até ele salvar outra.

### Requirement: Character builder panel

The office SHALL offer a character builder, opened from the scene toolbar, that shows a rotating 3D preview of the user's character and updates it at once as the user changes figure, age, build, expression, colors or garments.

#### Scenario: Abrir o painel

- **WHEN** o usuário aciona o botão do personagem na barra da cena
- **THEN** abre o painel com o preview girando e a aparência salva carregada.

#### Scenario: Trocar uma peça

- **WHEN** o usuário escolhe outro cabelo, outros óculos ou outra camisa
- **THEN** o preview mostra a troca em seguida, sem salvar nada ainda.

#### Scenario: Fechar sem salvar

- **GIVEN** o usuário mudou peças no painel
- **WHEN** fecha o painel sem salvar
- **THEN** o personagem continua com a última aparência salva.

### Requirement: Curated catalog

The builder SHALL offer one choice per slot (hat, hair, glasses, face, neck and ears, shirt, over-shirt layer, bottom, footwear, wrist, back and hand-held object) from a curated catalog of office-appropriate garments, SHALL allow "none" in the optional slots, and SHALL offer color pickers for skin, hair, shirt, coat, trousers, shoes and glasses frame. Beards SHALL only be offered on an adult or older masculine figure.

#### Scenario: Vagas opcionais

- **WHEN** o usuário escolhe "nada" em chapéu, cabelo, óculos, agasalho, costas ou objeto na mão
- **THEN** o personagem fica sem essa peça.

#### Scenario: Vagas obrigatórias

- **WHEN** o usuário abre as opções de camisa, parte de baixo ou calçado
- **THEN** não existe a opção "nada" para elas.

#### Scenario: Barba e figura

- **GIVEN** o personagem está com barba
- **WHEN** o usuário troca a figura para feminina ou a idade para adolescente
- **THEN** a barba sai do personagem e deixa de ser oferecida até a figura voltar a ser masculina adulta.

#### Scenario: Peças fora do catálogo

- **WHEN** o usuário percorre o painel
- **THEN** só aparecem peças do catálogo curado, nunca o guarda-roupa inteiro do kit (armaduras, capacetes de mergulho, cabeças de mascote…).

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

The service MUST accept only appearances made of catalog garments, catalog options and well-formed colors, and MUST reject anything else with the error `invalid_avatar` without changing what is stored.

#### Scenario: Peça desconhecida

- **WHEN** uma requisição tenta salvar uma peça que não está no catálogo, ou uma peça numa vaga que não é a dela
- **THEN** o serviço responde `invalid_avatar` e a aparência salva continua a mesma.

#### Scenario: Cor malformada

- **WHEN** uma requisição envia uma cor que não é `#rrggbb`
- **THEN** o serviço responde `invalid_avatar`.

#### Scenario: Arquivo corrompido

- **GIVEN** a aparência gravada está ilegível ou tem peças que saíram do catálogo
- **WHEN** o serviço inicia
- **THEN** as partes inválidas voltam ao padrão e o resto da configuração do escritório (como o idioma) é mantido.

### Requirement: Builder in the office language

The builder's labels, slot names, garment names and messages SHALL appear in the office's effective language.

#### Scenario: Escritório em inglês

- **GIVEN** o idioma efetivo é inglês
- **WHEN** o usuário abre o painel
- **THEN** os nomes das vagas e das peças aparecem em inglês.
