// Avisa no canal quando o jogo é atualizado no Roblox.
import { readFile, writeFile, rename } from 'node:fs/promises';

const JUNTAR = 3 * 60 * 60 * 1000;        // correções nas 3 horas seguintes editam o mesmo aviso
const limpo = s => String(s || '').replace(/[\\*_~`|<>#@]/g, '').replace(/\s+/g, ' ').trim().slice(0, 100);

export function vigiar({ discord, simples, log, jogo, servidor, arquivo, api = 'https://games.roblox.com', cada = 5 * 60 * 1000 }) {
  const tmp = arquivo instanceof URL ? new URL(arquivo.href + '.tmp') : arquivo + '.tmp';
  const salvar = async e => { await writeFile(tmp, JSON.stringify(e)); await rename(tmp, arquivo); };
  let estado;

  async function conferir() {
    if (estado === undefined) { try { estado = JSON.parse(await readFile(arquivo, 'utf8')); } catch { estado = null; } }
    const r = await fetch(`${api}/v1/games?universeIds=${jogo.id}`, { signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error('Roblox respondeu ' + r.status);
    const g = (await r.json()).data?.[0], quando = Date.parse(g?.updated);
    if (!quando) throw new Error('o Roblox não informou a data da atualização');
    if (!estado?.visto) {                  // primeira vez: só anota, não avisa coisa velha
      const novo = { visto: quando }; await salvar(novo); estado = novo;
      return log('Vigiando as atualizações do jogo.');
    }
    if (quando <= estado.visto) return;    // o Roblox às vezes devolve uma data antiga

    const s = Math.floor(quando / 1000);
    const junta = estado.mensagem && Date.now() - estado.avisado < JUNTAR;
    const inicio = junta ? estado.inicio : s;
    const corpo = {
      content: `🔔 **O ${jogo.nome} foi atualizado!**\n🎮 ${limpo(g.name)}\n🕒 <t:${inicio}:f> (<t:${inicio}:R>)`
        + (junta ? `\n🔧 Última correção: <t:${s}:t>` : '')
        + '\n\nSe você já estava jogando, saia e entre de novo para pegar a versão nova.',
      allowed_mentions: { parse: [] },
      components: [{ type: 1, components: [{ type: 2, style: 5, label: 'Jogar', url: jogo.link }] }],
    };
    let novo;
    if (junta) {
      try {
        await discord('PATCH', `/channels/${estado.canal}/messages/${estado.mensagem}`, corpo);
        novo = { ...estado, visto: quando };
      } catch (e) {
        if (![10008, 10003].includes(e.codigo)) throw e;
        novo = { visto: quando };          // apagaram o aviso: não insiste nesta correção
      }
    } else {
      const c = (await discord('GET', `/guilds/${servidor}/channels`)).find(c => [0, 5].includes(c.type) && simples(c.name) === jogo.canal);
      if (!c) throw new Error(`não achei o canal ${jogo.canal}`);
      const m = await discord('POST', `/channels/${c.id}/messages`, corpo);
      novo = { visto: quando, canal: c.id, mensagem: m.id, avisado: Date.now(), inicio: s };
    }
    estado = novo; await salvar(novo);
    log(junta ? 'Aviso de atualização do jogo corrigido.' : 'Aviso de atualização do jogo publicado.');
  }

  const rodar = async () => {
    try { await conferir(); } catch (e) { log('Atualizações do jogo:', e.message); }
    setTimeout(rodar, cada);
  };
  rodar();
}
