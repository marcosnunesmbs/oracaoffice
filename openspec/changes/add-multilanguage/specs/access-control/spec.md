# Spec Delta

## MODIFIED Requirements

### Requirement: Sign in

The office SHALL show a sign-in screen with the logo and a password field until the browser has a valid session, and SHALL open the office as soon as the correct password is entered. A successful sign-in SHALL create a browser session that lasts 7 days, kept in a cookie that page scripts cannot read, not sent by cross-site requests, and marked secure when the office is reached over HTTPS. The sign-in screen SHALL appear in the office's effective language, which the public session status reports.

#### Scenario: Senha correta

- **GIVEN** a tela "Acesso protegido"
- **WHEN** o usuário digita a senha correta
- **THEN** o escritório abre
- **AND** recarregar a página nos próximos 7 dias não pede a senha de novo.

#### Scenario: Senha errada

- **WHEN** o usuário digita uma senha errada
- **THEN** a tela mostra "Senha inválida." e continua bloqueada.

#### Scenario: Acesso por HTTPS

- **WHEN** a entrada acontece por uma origem HTTPS (inclusive atrás de um túnel que informa o protocolo original)
- **THEN** o cookie da sessão só é enviado em conexões seguras.

#### Scenario: Tela de senha no idioma do escritório

- **GIVEN** o idioma efetivo do escritório é inglês
- **WHEN** alguém sem sessão abre o escritório
- **THEN** a tela de senha, seus avisos ("Senha inválida.", "Muitas tentativas…") e o botão de entrar aparecem em inglês
- **AND** a tela não oferece troca de idioma, que exige sessão.
