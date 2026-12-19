# orca-theme Specification

## Purpose

Fazer o Orca Office parecer parte do Orca, aplicando as cores do tema que está ativo no Orca da máquina, inclusive temas escuros e temas instalados por plugin.

## Scope

Incluído:
- Leitura do tema ativo do Orca (claro, escuro, sistema e temas de plugin)
- Aplicação das cores à interface e ao cenário 3D
- Atualização quando o tema muda e paletas de reserva

Fora do escopo:
- Alterar qualquer configuração do Orca
- Cores fixas de estado (trabalhando em verde, aguardando em laranja), que não dependem do tema

## Requirements

### Requirement: Follow the active Orca theme

The office SHALL use the colors of the theme currently active in Orca for its interface and 3D scene, resolving the "system" mode with the operating system's color preference.

#### Scenario: Tema escuro de plugin

- **GIVEN** o Orca usa um tema escuro instalado por plugin
- **WHEN** o escritório é aberto
- **THEN** fundos, painéis, bordas, textos e destaques usam as cores desse tema
- **AND** o fundo e a iluminação do cenário acompanham o modo escuro.

#### Scenario: Modo sistema

- **GIVEN** o Orca está em modo "sistema" com temas distintos para claro e escuro
- **WHEN** o sistema operacional alterna entre claro e escuro
- **THEN** o escritório passa a usar o tema correspondente.

#### Scenario: Troca de tema no Orca

- **WHEN** o usuário troca o tema no Orca
- **THEN** o escritório adota o novo tema em poucos segundos ou ao voltar o foco para a janela, sem recarregar.

### Requirement: Read-only access to Orca settings

The office MUST only read Orca's settings and plugin files and MUST NOT modify them. Besides the theme, it SHALL read Orca's interface language from the same settings, with the same read-only access.

#### Scenario: Leitura do tema

- **WHEN** o escritório consulta o tema
- **THEN** as configurações e os plugins do Orca permanecem inalterados.

#### Scenario: Leitura do idioma

- **WHEN** o escritório consulta o idioma da interface do Orca
- **THEN** ele obtém o idioma das mesmas configurações, sem alterá-las
- **AND** se o campo não existe ou as configurações não podem ser lidas, o idioma do Orca é tratado como ausente (ver `localization`).

### Requirement: Theme fallback

The office SHALL fall back to a built-in palette of the same mode when Orca's settings, the referenced plugin or its theme file are missing or invalid, and MUST ignore theme references that point outside the plugin's own folder.

#### Scenario: Configuração ausente

- **WHEN** o arquivo de configurações do Orca não existe ou não pode ser lido
- **THEN** o escritório usa a paleta de reserva e continua funcionando.

#### Scenario: Referência fora do plugin

- **WHEN** a declaração de um tema de plugin aponta para um arquivo fora da pasta do plugin
- **THEN** esse tema é ignorado e a paleta de reserva do modo é usada.
