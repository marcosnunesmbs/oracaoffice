# Spec Delta

## MODIFIED Requirements

### Requirement: Read-only access to Orca settings

The office MUST only read Orca's settings and plugin files and MUST NOT modify them. Besides the theme, it SHALL read Orca's interface language from the same settings, with the same read-only access.

#### Scenario: Leitura do tema

- **WHEN** o escritório consulta o tema
- **THEN** as configurações e os plugins do Orca permanecem inalterados.

#### Scenario: Leitura do idioma

- **WHEN** o escritório consulta o idioma da interface do Orca
- **THEN** ele obtém o idioma das mesmas configurações, sem alterá-las
- **AND** se o campo não existe ou as configurações não podem ser lidas, o idioma do Orca é tratado como ausente (ver `localization`).
