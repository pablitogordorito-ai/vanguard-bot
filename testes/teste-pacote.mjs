// Discord de mentira: confere cada comando do bot de ponta a ponta (o Roblox é o de verdade).
import http from 'node:http';
import { createHash } from 'node:crypto';
import { rmSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const DADOS = fileURLToPath(new URL('./dados-teste-pacote.json', import.meta.url)); rmSync(DADOS, { force: true }); rmSync(DADOS + '.jogo', { force: true });
let dataJogo = '2026-12-25T23:19:24.995Z', avisos = [];
const G = '1552795882682847312', espera = ms => new Promise(r => setTimeout(r, ms));
const roles = [['1', '⚈ 𝐃𝐈𝐑𝐄𝐂𝐓𝐎𝐑 ⚈'], ['2', '⚜️ 𝐂𝐎-𝐃𝐎𝐍𝐎'], ['3', '🛡️ 𝐀𝐃𝐌𝐈𝐍𝐈𝐒𝐓𝐑𝐀𝐃𝐎𝐑'], ['4', '🔨 𝐌𝐎𝐃𝐄𝐑𝐀𝐃𝐎𝐑'], ['5', '⚔️ 𝐌𝐄𝐌𝐁𝐑𝐎 𝐃𝐎 𝐂𝐋𝐀']].map(([id, name]) => ({ id, name }));
let ped = [], msgs = {}, prox = 100, respostas = {}, sock, identificou = 0, limite = 0, comandos, semPermissao = false;
const srv = http.createServer(async (q, r) => {
  const partes = []; for await (const b of q) partes.push(b); const corpo = Buffer.concat(partes);
  const sai = (s, o) => { r.writeHead(s, { 'Content-Type': 'application/json' }); r.end(o === undefined ? '' : JSON.stringify(o)); };
  const u = q.url, m = q.method; ped.push(m + ' ' + u); let x;
  if (u.startsWith('/roblox/')) return sai(200, { data: [{ name: 'Jogo', updated: dataJogo }] });
  if (!/^\/(interactions|webhooks)\//.test(u) && q.headers.authorization !== 'Bot chave-falsa') return sai(401, { message: '401' });
  if (u === '/gateway/bot') return sai(200, { url: `ws://127.0.0.1:${srv.address().port}` });
  if (/\/commands$/.test(u)) { comandos = JSON.parse(corpo); return sai(200, []); }
  if (u === `/guilds/${G}`) return sai(200, { owner_id: 'dono', roles });
  if (u === `/guilds/${G}/channels`) return sai(200, [{ id: '9', type: 0, name: '💬・𝐂𝐇𝐀𝐓-𝐆𝐄𝐑𝐀𝐋' }, { id: '10', type: 0, name: '🎯・𝐀𝐋𝐕𝐎' }, { id: '11', type: 0, name: '🔔・𝐀𝐓𝐔𝐀𝐋𝐈𝐙𝐀𝐂𝐎𝐄𝐒-𝐋𝐁𝐆' }]);
  if (/callback$/.test(u)) { const c = JSON.parse(corpo); if (c.type !== 5 || c.data.flags !== 64) console.log('FALHOU callback'); return sai(204); }
  if (x = u.match(/^\/webhooks\/app1\/([^/]+)\//)) { respostas[x[1]] = JSON.parse(corpo).content; return sai(200, {}); }
  if (u.startsWith('/channels/11/messages')) { avisos.push(m + ' ' + JSON.parse(corpo).content); return sai(200, { id: 'a1' }); }
  if (u.startsWith('/channels/10/messages')) {
    if (limite-- > 0) return sai(429, { retry_after: 0.2 });
    if (semPermissao) return sai(403, { code: 50013, message: 'Missing Permissions' });
    const id = u.split('/')[4];
    if (id && !msgs[id]) return sai(404, { code: 10008, message: 'Unknown Message' });
    if (m === 'DELETE') { delete msgs[id]; return sai(204); }
    const f = await new Response(corpo, { headers: { 'Content-Type': q.headers['content-type'] } }).formData();
    const novo = id || String(prox++); msgs[novo] = { ...JSON.parse(f.get('payload_json')), img: Buffer.from(await f.get('files[0]').arrayBuffer()) };
    return sai(200, { id: novo });
  }
  sai(404, { message: 'rota desconhecida ' + u });
});
const envia = o => { const b = Buffer.from(JSON.stringify(o)); sock.write(Buffer.concat([b.length < 126 ? Buffer.from([0x81, b.length]) : Buffer.from([0x81, 126, b.length >> 8, b.length & 255]), b])); };
srv.on('upgrade', (q, s) => {
  sock = s; s.on('error', () => {});
  s.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + createHash('sha1').update(q.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n');
  let buf = Buffer.alloc(0);
  s.on('data', d => { buf = Buffer.concat([buf, d]);
    for (;;) { if (buf.length < 6) return; let n = buf[1] & 127, o = 2; if (n === 126) { n = buf.readUInt16BE(2); o = 4; } if (buf.length < o + 4 + n) return;
      const k = buf.subarray(o, o + 4), p = Buffer.from(buf.subarray(o + 4, o + 4 + n)).map((b, i) => b ^ k[i % 4]); const tipo = buf[0] & 15; buf = buf.subarray(o + 4 + n);
      if (tipo !== 1) continue; const j = JSON.parse(p);
      if (j.op === 1) envia({ op: 11 });
      if (j.op === 2) { identificou++; envia({ op: 0, s: 1, t: 'READY', d: { application: { id: 'app1' }, user: { username: 'TESTE' } } }); envia({ op: 0, s: 2, t: 'GUILD_CREATE', d: { id: G, name: 'VANGUARD' } }); } } });
  envia({ op: 10, d: { heartbeat_interval: 400 } });
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
process.env.VGD_API = `http://127.0.0.1:${srv.address().port}`; process.env.VGD_DADOS = DADOS;
let n = 0; const lanca = (name, op, { roles = ['1'], user = 'u', guild = G } = {}) => { const t = 't' + ++n; envia({ op: 0, s: 5, t: 'INTERACTION_CREATE', d: { id: 'i' + n, token: t, type: 2, guild_id: guild, member: { user: { id: user }, roles }, data: { name, options: Object.entries(op).map(([name, value]) => ({ name, value })) } } }); return t; };
const fim = async t => { for (let i = 0; i < 300 && !respostas[t]; i++) await espera(100); return respostas[t] || '(sem resposta)'; };
let erros = 0; const ok = (nome, c, extra = '') => { if (!c) erros++; console.log(c ? 'PASSOU ' : 'FALHOU ', nome, c ? '' : extra); };
const conta = m => ped.filter(p => p.startsWith(m + ' /channels')).length;
const { ligar } = await import('../bot.mjs'); console.log = (o => (...a) => String(a[0]).startsWith('[') ? 0 : o(...a))(console.log);

ok('chave errada é recusada', await ligar('errada') === 'chave');
ligar('chave-falsa'); for (let i = 0; i < 50 && !comandos; i++) await espera(100);
ok('cria os 4 comandos', comandos?.map(c => c.name).join() === 'procurado,listanegra,capturado,retirar');
let r = await fim(lanca('procurado', { usuario: 'Roblox', recompensa: 5000 }, { roles: ['5'] })); ok('membro comum não usa', /Só \*\*Director/.test(r) && !conta('POST'), r);
r = await fim(lanca('procurado', { usuario: 'Roblox' }, { roles: ['4'] })); ok('moderador não usa', /Só \*\*Director/.test(r), r);
r = await fim(lanca('procurado', { usuario: '@roblox', recompensa: 5000, motivo: 'teste' })); ok('director publica no ALVO', /publicado em <#10>/.test(r) && conta('POST') === 1, r);
ok('lista negra pede nome, clã e motivo', comandos[1].options.map(o => o.name + o.required).join() === 'usuariotrue,clatrue,motivotrue');
ok('imagem PNG e botão do perfil', msgs[100]?.img.subarray(1, 4).toString() === 'PNG' && /users\/1\/profile/.test(msgs[100].components[0].components[0].url));
r = await fim(lanca('procurado', { usuario: 'Roblox', recompensa: 9000 }, { roles: ['2'] })); ok('mesmo jogador: atualiza, não repete', /atualizado/.test(r) && conta('POST') === 1, r);
const [a, b] = [lanca('procurado', { usuario: 'builderman' }, { roles: ['3'] }), lanca('procurado', { usuario: 'Builderman' }, { roles: ['3'] })]; await fim(a); r = await fim(b);
ok('dois pedidos ao mesmo tempo: um cartaz só', conta('POST') === 2 && /atualizado/.test(r), r);
r = await fim(lanca('capturado', { usuario: 'Roblox' })); ok('capturado', /atualizado/.test(r), r);
r = await fim(lanca('capturado', { usuario: 'Roblox' })); ok('capturado duas vezes avisa', /já está/.test(r), r);
delete msgs[100]; r = await fim(lanca('listanegra', { usuario: '1', cla: 'Clã X', motivo: 'x' }, { user: 'dono', roles: [] })); ok('cartaz apagado à mão: publica de novo (dono usa)', /publicado/.test(r), r);
r = await fim(lanca('capturado', { usuario: 'Roblox' })); ok('capturado não vale para lista negra', /não tem cartaz de procurado/.test(r), r);
r = await fim(lanca('procurado', { usuario: 'zz_nao_existe_9q8w7' })); ok('usuário inexistente', /Não achei nenhum/.test(r), r);
r = await fim(lanca('procurado', { usuario: 'joão silva' })); ok('nome inválido', /nome de usuário/.test(r), r);
limite = 1; r = await fim(lanca('procurado', { usuario: 'builderman' })); ok('espera quando o Discord pede calma', /atualizado/.test(r), r);
semPermissao = true; r = await fim(lanca('procurado', { usuario: 'builderman' })); ok('avisa falta de permissão', /não tem permissão/.test(r), r); semPermissao = false;
r = lanca('procurado', { usuario: 'Roblox' }, { guild: '123' }); await espera(1500); ok('ignora outros servidores', !respostas[r]);
sock.destroy(); await espera(2500); ok('reconecta sozinho', identificou === 2);
r = await fim(lanca('retirar', { usuario: 'Roblox' })); ok('retirar apaga o cartaz', /retirado/.test(r) && conta('DELETE') === 1, r);
r = await fim(lanca('retirar', { usuario: 'Roblox' })); ok('retirar sem cartaz avisa', /não tem cartaz/.test(r), r);
ok('guarda no arquivo', Object.keys(JSON.parse(readFileSync(DADOS))[G]).length === 1);
await espera(1500); ok('conexão continua viva', identificou === 2);
ok('ligar não gera aviso velho', avisos.length === 0); dataJogo = '2026-12-26T20:00:00Z'; await espera(1200);
ok('bot avisa a atualização uma vez, mesmo após reconectar', avisos.length === 1 && avisos[0].startsWith('POST') && /foi atualizado/.test(avisos[0]), avisos.join());
rmSync(DADOS + '.jogo', { force: true }); rmSync(DADOS, { force: true }); console.log(erros ? erros + ' FALHAS' : 'TUDO CERTO'); process.exit(erros ? 1 : 0);
