// Busca o perfil público e o avatar pelo nome de usuário do Roblox.
const espera = ms => new Promise(r => setTimeout(r, ms));
export class ErroUsuario extends Error {}

async function pedir(url, opcoes = {}) {
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(url, { ...opcoes, signal: AbortSignal.timeout(10000) });
      if (r.ok) return r;
      if (r.status < 500 && r.status !== 429) throw Object.assign(new Error('Roblox respondeu ' + r.status), { fim: true });
    } catch (e) { if (e.fim) throw e; }
    await espera(700 * (i + 1));
  }
  throw new ErroUsuario('O Roblox não respondeu agora. Tente de novo daqui a pouco.');
}

export async function buscarPerfil(texto) {
  const nome = String(texto || '').trim().replace(/^@/, '');
  if (/^\d{1,15}$/.test(nome)) {                            // só números: tenta como ID primeiro
    const r = await fetch('https://users.roblox.com/v1/users/' + nome, { signal: AbortSignal.timeout(10000) }).catch(() => null);
    if (r?.ok) { const u = await r.json(); return montar(u); }
    if (!r || r.status >= 500 || r.status === 429) throw new ErroUsuario('O Roblox não respondeu agora. Tente de novo daqui a pouco.');
  }
  if (!/^[A-Za-z0-9_]{3,20}$/.test(nome))
    throw new ErroUsuario('Escreva o **nome de usuário** do Roblox (o que tem @) ou o **ID**, sem espaços nem acentos.');
  const r = await pedir('https://users.roblox.com/v1/usernames/users', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ usernames: [nome], excludeBannedUsers: false }),
  });
  const u = (await r.json()).data?.[0];
  if (!u) throw new ErroUsuario(`Não achei nenhum jogador do Roblox com o usuário **${nome.replace(/_/g, '\\_')}**. Confira se está certinho.`);
  return montar(u);
}
const montar = u => ({ id: String(u.id), nome: u.name, nomeExibido: u.displayName, link: `https://www.roblox.com/users/${u.id}/profile` });

export async function buscarAvatar(id) {
  try {
    for (let i = 0; i < 6; i++) {
      const r = await pedir(`https://thumbnails.roblox.com/v1/users/avatar-bust?userIds=${id}&size=420x420&format=Png`);
      const t = (await r.json()).data?.[0];
      if (t?.state === 'Completed' && t.imageUrl) return Buffer.from(await (await pedir(t.imageUrl)).arrayBuffer());
      if (t?.state !== 'Pending') return null;
      await espera(1500);
    }
  } catch (e) { console.log('Sem foto do avatar:', e.message); }
  return null;   // o cartaz sai sem a foto
}
