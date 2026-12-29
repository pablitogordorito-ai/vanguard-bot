// Bot de cartazes do VANGUARD. Só usa recursos do próprio Node.js.
import { readFile, writeFile, rename } from 'node:fs/promises';
import { gerarCartaz } from './cartaz.mjs';
import { buscarPerfil, buscarAvatar, ErroUsuario } from './roblox.mjs';
import { vigiar } from './atualizacoes.mjs';

const config = JSON.parse(await readFile(new URL('./config.json', import.meta.url), 'utf8'));
const TESTE = process.env.VGD_API;                       // só para o Discord de mentira
if (TESTE && !TESTE.startsWith('http://127.0.0.1:')) throw new Error('VGD_API só pode ser local.');
const API = TESTE || 'https://discord.com/api/v10';
const ARQUIVO = process.env.VGD_DADOS || new URL('./cartazes.json', import.meta.url);
const espera = ms => new Promise(r => setTimeout(r, ms));
const hora = () => new Date().toLocaleTimeString('pt-BR');
const log = (...a) => console.log(`[${hora()}]`, ...a);

let token, appId;
class ErroDiscord extends Error { constructor(status, corpo) { super(`Discord ${status}: ${corpo?.message || ''}`); this.status = status; this.codigo = corpo?.code; } }

async function discord(metodo, rota, corpo, imagem, semToken) {
  for (let i = 0; ; i++) {
    const headers = { 'User-Agent': 'DiscordBot (https://discord.com, 1.0)' };
    if (!semToken) headers.Authorization = 'Bot ' + token;
    let body;
    if (imagem) {
      body = new FormData();
      body.append('payload_json', JSON.stringify(corpo));
      body.append('files[0]', new Blob([imagem], { type: 'image/png' }), 'cartaz.png');
    } else if (corpo !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(corpo); }
    const r = await fetch(API + rota, { method: metodo, headers, body, signal: AbortSignal.timeout(30000) });
    const texto = await r.text(); let dados; try { dados = texto ? JSON.parse(texto) : null; } catch { dados = null; }
    if (r.ok) return dados;
    if (r.status === 429 && i < 5) { await espera((dados?.retry_after || 1) * 1000 + 200); continue; }
    throw new ErroDiscord(r.status, dados);
  }
}

// "🎯・𝐀𝐋𝐕𝐎" vira "ALVO": assim a letra decorada não atrapalha.
const simples = s => String(s || '').normalize('NFKC').normalize('NFD').replace(/[^A-Za-z]/g, '').toUpperCase();

let cartazes = {};
try { cartazes = JSON.parse(await readFile(ARQUIVO, 'utf8')); }
catch (e) { if (e.code !== 'ENOENT') throw new Error('O arquivo cartazes.json está com problema: ' + e.message); }
async function salvar() {
  const tmp = (ARQUIVO instanceof URL ? ARQUIVO.href : ARQUIVO) + '.tmp';
  const destino = ARQUIVO instanceof URL ? new URL(tmp) : tmp;
  await writeFile(destino, JSON.stringify(cartazes, null, 1)); await rename(destino, ARQUIVO);
}

const usuario = { type: 3, name: 'usuario', description: 'Nome de usuário ou ID do Roblox', required: true, min_length: 1, max_length: 21 };
const motivo = { type: 3, name: 'motivo', description: 'O que essa pessoa fez no jogo', max_length: 120 };
const cla = { type: 3, name: 'cla', description: 'Clã do jogador (se não tiver, escreva: sem clã)', required: true, max_length: 30 };
const COMANDOS = [
  { name: 'procurado', description: 'Publica um cartaz de PROCURADO no canal ALVO', options: [usuario,
    { type: 4, name: 'recompensa', description: 'Valor da recompensa', min_value: 0, max_value: 999999999999 }, motivo] },
  { name: 'listanegra', description: 'Publica um cartaz de LISTA NEGRA no canal ALVO', options: [usuario, cla, { ...motivo, required: true }] },
  { name: 'capturado', description: 'Coloca o carimbo CAPTURADO no cartaz de procurado', options: [usuario] },
  { name: 'retirar', description: 'Apaga o cartaz de um jogador', options: [usuario] },
].map(c => ({ ...c, type: 1, contexts: [0] }));

async function podeUsar(i) {
  const g = await discord('GET', `/guilds/${i.guild_id}`);
  if (g.owner_id === i.member.user.id) return true;
  const certos = g.roles.filter(r => config.cargos.includes(simples(r.name))).map(r => r.id);
  return i.member.roles.some(r => certos.includes(r));
}

async function canalAlvo(guild) {
  const c = (await discord('GET', `/guilds/${guild}/channels`)).find(c => c.type === 0 && simples(c.name) === config.canal);
  if (!c) throw new ErroUsuario(`Não achei o canal ${config.canal} neste servidor.`);
  return c.id;
}

async function publicar(guild, c) {
  const png = await gerarCartaz(c, await buscarAvatar(c.id));
  const titulo = c.tipo === 'listanegra' ? 'Lista negra' : c.capturado ? 'Capturado' : 'Procurado';
  const corpo = {
    allowed_mentions: { parse: [] },
    attachments: [{ id: 0, filename: 'cartaz.png', description: `${titulo}: ${c.nome}` }],
    components: [{ type: 1, components: [{ type: 2, style: 5, label: 'Ver perfil no Roblox', url: c.link }] }],
  };
  if (c.mensagem) {
    try { await discord('PATCH', `/channels/${c.canal}/messages/${c.mensagem}`, corpo, png); return 'atualizado'; }
    catch (e) { if (![10008, 10003].includes(e.codigo)) throw e; }     // apagaram a mensagem ou o canal
  }
  c.canal = await canalAlvo(guild);
  c.mensagem = (await discord('POST', `/channels/${c.canal}/messages`, corpo, png)).id;
  return 'publicado';
}

async function executar(i) {
  if (!await podeUsar(i)) throw new ErroUsuario('Só **Director**, **Co-Dono** e **Administrador** podem usar este bot.');
  const op = Object.fromEntries((i.data.options || []).map(o => [o.name, o.value]));
  const perfil = await buscarPerfil(op.usuario);
  const lista = cartazes[i.guild_id] ||= {};
  const antes = lista[perfil.id];
  const nome = perfil.nome.replace(/_/g, '\\_');
  const cmd = i.data.name;

  if (cmd === 'retirar') {
    if (!antes) throw new ErroUsuario(`**${nome}** não tem cartaz.`);
    try { await discord('DELETE', `/channels/${antes.canal}/messages/${antes.mensagem}`); }
    catch (e) { if (![10008, 10003].includes(e.codigo)) throw e; }
    delete lista[perfil.id]; await salvar();
    return `Cartaz de **${nome}** retirado.`;
  }
  let novo;
  if (cmd === 'capturado') {
    if (antes?.tipo !== 'procurado') throw new ErroUsuario(`**${nome}** não tem cartaz de procurado.`);
    if (antes.capturado) throw new ErroUsuario(`**${nome}** já está marcado como capturado.`);
    novo = { ...antes, ...perfil, capturado: true };
  } else {
    novo = { ...perfil, tipo: cmd, motivo: (op.motivo || '').trim(), cla: (op.cla || '').trim(), recompensa: op.recompensa || 0, capturado: false, canal: antes?.canal, mensagem: antes?.mensagem };
  }
  const feito = await publicar(i.guild_id, novo);
  lista[perfil.id] = novo; await salvar();
  return `Cartaz de **${nome}** ${feito} em <#${novo.canal}>.`;
}

let fila = Promise.resolve();                              // um comando por vez: nunca sai cartaz repetido
async function aoComando(i) {
  if (i.type !== 2 || !i.guild_id || !config.servidores.includes(i.guild_id) || !COMANDOS.some(c => c.name === i.data.name)) return;
  try { await discord('POST', `/interactions/${i.id}/${i.token}/callback`, { type: 5, data: { flags: 64 } }, null, true); }
  catch (e) { return log('Não consegui responder ao comando:', e.message); }
  fila = fila.then(async () => {
    let texto;
    try { texto = '✅ ' + await executar(i); }
    catch (e) {
      if (e instanceof ErroUsuario) texto = '⚠️ ' + e.message;
      else if (e.codigo === 50013 || e.codigo === 50001) texto = '⚠️ O bot não tem permissão para ver, escrever ou mandar arquivos no canal ALVO.';
      else { texto = '⚠️ Deu um erro aqui. Tente de novo daqui a pouco.'; }
      log('Aviso em /' + i.data.name + ':', e.message);
    }
    if (texto.startsWith('✅')) log(`/${i.data.name}:`, texto.slice(2).replace(/[*\\]/g, ''));
    await discord('PATCH', `/webhooks/${appId}/${i.token}/messages/@original`, { content: texto, allowed_mentions: { parse: [] } }, null, true);
  }).catch(e => log('Erro:', e.message));
}

let vigiando = false;                                      // começa uma vez só, mesmo reconectando
function vigiarJogo() {
  if (vigiando || !config.jogo) return; vigiando = true;
  vigiar({ discord, simples, log, jogo: config.jogo, servidor: config.jogo.servidor,
    arquivo: TESTE ? process.env.VGD_DADOS + '.jogo' : new URL('./atualizacoes.json', import.meta.url),
    ...(TESTE && { api: TESTE + '/roblox', cada: 300 }) });
}

// Uma conexão com o Discord. Devolve o código de fechamento.
function conectar(url) {
  return new Promise(resolve => {
    const ws = new WebSocket(url + '/?v=10&encoding=json');
    let seq = null, batida, vivo = true, acabou = false;
    const fim = c => { if (acabou) return; acabou = true; clearInterval(batida); clearTimeout(limite); try { ws.close(); } catch {} resolve(c); };
    const limite = setTimeout(() => fim(0), 30000);
    const manda = (op, d) => ws.readyState === 1 && ws.send(JSON.stringify({ op, d }));
    ws.onclose = e => fim(e.code); ws.onerror = () => fim(0);
    ws.onmessage = async ev => {
      const m = JSON.parse(ev.data); if (m.s) seq = m.s;
      if (m.op === 10) {
        batida = setInterval(() => { if (!vivo) return fim(0); vivo = false; manda(1, seq); }, m.d.heartbeat_interval);
        manda(2, { token, intents: 1, properties: { os: 'windows', browser: 'vanguard', device: 'vanguard' } });
      } else if (m.op === 11) vivo = true;
      else if (m.op === 1) manda(1, seq);
      else if (m.op === 7 || m.op === 9) fim(0);
      else if (m.op === 0 && m.t === 'READY') { clearTimeout(limite); appId = m.d.application.id; log(`LIGADO como ${m.d.user.username}. Deixe esta janela aberta.`); vigiarJogo(); }
      else if (m.op === 0 && m.t === 'GUILD_CREATE' && config.servidores.includes(m.d.id)) {
        try { await discord('PUT', `/applications/${appId}/guilds/${m.d.id}/commands`, COMANDOS); log(`Comandos prontos em ${m.d.name}.`); }
        catch (e) { log(`Não consegui criar os comandos em ${m.d.name}:`, e.message); }
      } else if (m.op === 0 && m.t === 'INTERACTION_CREATE') aoComando(m.d);
    };
  });
}

// Volta "chave" se a chave do bot for recusada; de resto, reconecta para sempre.
export async function ligar(chave) {
  token = chave;
  for (let falhas = 0; ;) {
    const inicio = Date.now();
    try {
      const { url } = await discord('GET', '/gateway/bot');
      const c = await conectar(url);
      if (c === 4004) return 'chave';
    } catch (e) { if (e.status === 401) return 'chave'; log('Sem conexão:', e.message); }
    falhas = Date.now() - inicio > 60000 ? 0 : falhas + 1;
    const s = TESTE ? 0.3 : Math.min(60, 3 * 2 ** Math.min(falhas, 5));
    log(`Reconectando em ${s} s...`); await espera(s * 1000);
  }
}
