# access-control Specification

## Purpose

Proteger o escritório com uma senha de administrador, já que ele pode ser aberto pela rede ou por um domínio público, sem impedir que a tela de entrada e o aplicativo instalável carreguem.

## Scope

Incluído:
- Senha obrigatória para iniciar o serviço
- Entrada, sessão do navegador e saída
- Limite de tentativas erradas
- Quais recursos exigem sessão

Fora do escopo:
- Verificação de Host e Origin — ver `local-service`
- Contas por usuário ou permissões diferentes: existe uma única senha de administrador

## Requirements

### Requirement: Admin password required

The service MUST refuse to start when no admin password is configured, with a Portuguese message telling which setting to fill in.

#### Scenario: Senha não configurada

- **WHEN** o serviço é iniciado sem senha de administrador
- **THEN** ele não sobe e informa que é preciso definir a senha no arquivo de configuração.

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

### Requirement: Sign-in rate limit

The service MUST block sign-in for a client after 5 wrong passwords within one minute, answering with the seconds left to wait, and SHALL clear the count after a successful sign-in. A client is identified by its network address, or by the visitor address reported by a tunnel only when the request comes from the machine itself.

#### Scenario: Muitas tentativas

- **GIVEN** 5 senhas erradas do mesmo endereço no último minuto
- **WHEN** chega uma nova tentativa, mesmo com a senha certa
- **THEN** ela é recusada com "Muitas tentativas. Aguarde N s."
- **AND** depois do minuto o usuário pode tentar de novo.

#### Scenario: Visitantes atrás de um túnel

- **GIVEN** o escritório é publicado por um túnel que roda na própria máquina
- **WHEN** dois visitantes diferentes erram a senha
- **THEN** cada um tem a sua contagem, pelo endereço que o túnel informa.

### Requirement: Protected resources

Every office data endpoint, the 3D models and every action MUST require a valid session and answer 401 otherwise. The page itself, the sign-in, session status and sign-out endpoints, and the app manifest, icons and service worker SHALL stay reachable without a session.

#### Scenario: Sem sessão

- **WHEN** uma requisição sem sessão pede inventário, histórico, tela, uso, skills, modelos 3D ou envia uma mensagem
- **THEN** o serviço responde 401 e nada é lido do Orca nem entregue a ele.

#### Scenario: Sessão expira com o escritório aberto

- **GIVEN** o escritório aberto
- **WHEN** uma requisição recebe 401 (sessão expirada ou revogada)
- **THEN** o escritório volta para a tela de senha.

### Requirement: Sign out

The top bar SHALL offer "Sair", which ends the session on the server and in the browser and shows the sign-in screen again.

#### Scenario: Sair

- **WHEN** o usuário clica em "Sair"
- **THEN** a sessão é revogada no serviço, o cookie é apagado e aparece a tela de senha
- **AND** o mesmo cookie, se reaproveitado, não abre mais o escritório.

#### Scenario: Reinício do serviço

- **GIVEN** nenhum segredo de sessão foi configurado
- **WHEN** o serviço reinicia
- **THEN** todas as sessões anteriores deixam de valer e é preciso entrar de novo.
