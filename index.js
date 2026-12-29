// Início do bot na hospedagem. A chave vem da variável DISCORD_TOKEN ou do arquivo chave.txt.
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
if (typeof WebSocket === 'undefined') { console.log('Este bot precisa do Node.js 22 ou mais novo. Versão atual: ' + process.version); process.exit(1); }
let chave = (process.env.DISCORD_TOKEN || '').trim();
if (!chave) { try { chave = (readFileSync(new URL('./.env', import.meta.url), 'utf8').match(/^\s*DISCORD_TOKEN\s*=\s*["']?([^"'\s]+)/m) || [])[1] || ''; } catch {} }
if (!chave) { try { chave = readFileSync(new URL('./chave.txt', import.meta.url), 'utf8').replace(/^\uFEFF/, '').trim(); } catch {} }
if (!chave) { console.log('Falta a chave do bot: preencha DISCORD_TOKEN ou crie o arquivo chave.txt.'); process.exit(1); }
// A fonte asiática é enviada em duas partes; aqui ela é montada uma única vez.
const fonte = n => new URL('./fontes/NotoSansCJK.woff2' + n, import.meta.url);
if (!existsSync(fonte('')) && existsSync(fonte('.p1')) && existsSync(fonte('.p2'))) {
  writeFileSync(fonte('.tmp'), Buffer.concat([readFileSync(fonte('.p1')), readFileSync(fonte('.p2'))]));
  renameSync(fonte('.tmp'), fonte(''));
  rmSync(fonte('.p1')); rmSync(fonte('.p2'));
}
const { ligar } = await import('./bot.mjs');
await ligar(chave);
console.log('O Discord recusou a chave. Confira e ligue o bot de novo.');
process.exit(1);
