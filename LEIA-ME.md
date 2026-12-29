# Vanguard Bot

Bot do Discord que publica cartazes no canal ALVO e avisa quando o Legends Battlegrounds é atualizado.
Não precisa instalar nenhum pacote: só o **Node.js 22 ou mais novo**.

## Comandos

| Comando | O que faz |
|---|---|
| `/procurado` | Publica um cartaz de PROCURADO |
| `/listanegra` | Publica um cartaz de LISTA NEGRA |
| `/capturado` | Carimba CAPTURADO num cartaz de procurado |
| `/retirar` | Apaga o cartaz de um jogador |

## Onde mexer

| Arquivo | Para que serve |
|---|---|
| `config.json` | Servidores, canal, cargos que podem usar e jogo vigiado |
| `bot.mjs` | Comandos e conexão com o Discord |
| `cartaz.mjs` | Desenho dos cartazes |
| `roblox.mjs` | Busca o perfil e o avatar no Roblox |
| `atualizacoes.mjs` | Aviso de atualização do jogo |
| `index.js` | Início do bot |

Em `config.json`, escreva canais e cargos só com letras maiúsculas, sem acento, espaço, traço ou emoji.
Exemplo: `⚜️ CO-DONO` vira `CODONO`.

## Testar no seu computador

Use um bot de teste seu, não a chave do bot oficial. Com a mesma chave ligada em dois lugares, os dois respondem ao mesmo comando.

1. Crie um aplicativo em https://discord.com/developers/applications e copie a chave (token) na página Bot.
2. Convide o bot para um servidor de teste, com os escopos `bot` e `applications.commands` e as permissões Ver canais, Enviar mensagens e Anexar arquivos.
3. Em `config.json`, deixe em `servidores` só o ID do seu servidor de teste e troque também `jogo.servidor`.
4. No servidor, crie um canal chamado `alvo` e outro chamado `atualizacoes-lbg`.
5. Copie `.env.exemplo` para `.env` e coloque a chave depois de `DISCORD_TOKEN=`.
6. Rode `npm start`.

Antes de entregar a mudança, volte `config.json` para os IDs originais.

## Testes automáticos

Usam um Discord de mentira e não precisam de chave. O primeiro precisa de internet, porque consulta o Roblox de verdade.
Rode com o `config.json` original:

    node testes/teste-pacote.mjs
    node testes/teste-atualizacoes.mjs

## Atualizar o bot oficial

Envie para a hospedagem só os arquivos alterados e reinicie o bot.
**Não apague `cartazes.json` nem `atualizacoes.json` de lá**: eles guardam os cartazes já publicados e o último aviso. Por isso não vêm neste pacote.

Nunca mande a chave do bot por mensagem nem a coloque no GitHub.
