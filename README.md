# Orca Office

Escritório 3D local para as sessões da instalação do Orca. No Windows, com Node.js 22.12+ e o Orca aberto, execute na pasta do projeto:

```powershell
npm ci
npm run dev
```

Abra http://127.0.0.1:4317 no navegador ou no navegador embutido do Orca. Para usar a versão compilada, encerre o servidor de desenvolvimento com Ctrl+C e execute:

```powershell
npm run build
npm start
```

O serviço usa o executável indicado por `ORCA_CLI_COMMAND`, a instalação padrão em LocalAppData ou a CLI no PATH. A variável `PORT` permite escolher outra porta. O serviço escuta em loopback. O último cliente desconectado suspende as consultas, preservando os processos do Orca.

Clique em uma sala no diretório ou em uma pessoa ou mesa no mapa. Arraste para orbitar e use a roda para aproximar. A estação oferece histórico, envio e, quando associado, espelho de terminal. Os modelos, a licença e os créditos estão em `assets/kit-office`.

Execute `npm test` para testar os contratos de inventário, atualização e associação e `npm run build` para verificar TypeScript e gerar o cliente. Com o servidor aberto, `node tests/browser.mjs` executa o percurso de interface com sessões de teste isoladas no Edge. Use `OFFICE_URL` para outra porta.

### Cadência observada

Com 13 salas, 13 sessões e 8 terminais no Windows, quatro consultas completas duraram entre 2,1 e 2,9 segundos. O serviço aguarda mais 2 segundos antes da próxima rodada. Dois intervalos consecutivos entre atualizações foram de 4,6 e 4,9 segundos. Uma atividade que começa e termina dentro desse intervalo pode passar entre leituras.

Em outra medição, o indicador de leitura mudou na interface entre 9 e 26 ms após a coleta. Houve também uma consulta que atingiu o limite de 25 segundos. O escritório sinalizou a interrupção e voltou a atualizar sem reinicialização. Ao fechar as abas, a revisão do inventário parou de avançar e os mesmos IDs de agentes e terminais continuaram no Orca.
