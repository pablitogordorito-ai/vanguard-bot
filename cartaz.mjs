// Desenha o cartaz (arte própria) em SVG e transforma em PNG.
import { readFile } from 'node:fs/promises';
import { initWasm, Resvg } from './resvg/index.mjs';

const L = 760, A = 1080;
const PASTA_FONTES = new URL('./fontes/', import.meta.url);
let fontes, modelo, xis, asiatica;

async function preparar() {
  if (fontes) return;
  await initWasm(await readFile(new URL('./resvg/index_bg.wasm', import.meta.url)));
  const nomes = ['Merriweather-Regular.ttf', 'Roboto-Bold.ttf', 'Roboto-Italic.ttf'];
  const lidas = await Promise.all(nomes.map(n => readFile(new URL(n, PASTA_FONTES))));
  modelo = (await readFile(new URL('./modelo/listanegra.png', import.meta.url))).toString('base64');
  xis = (await readFile(new URL('./modelo/x.png', import.meta.url))).toString('base64');
  fontes = lidas.map(b => new Uint8Array(b));
}

// A fonte de japonês, chinês e coreano é pesada: só entra quando o texto precisa.
async function usarFontes(d) {
  const precisa = new RegExp(ASIATICO).test([d.nomeExibido, d.cla, d.motivo].join(''));
  if (precisa && !asiatica) asiatica = new Uint8Array(await readFile(new URL('NotoSansCJK.woff2', PASTA_FONTES)));
  emUso = precisa ? [...fontes, asiatica] : fontes;
}
let emUso;
const ASIATICO = '[\\u1100-\\u11ff\\u2e80-\\u9fff\\uac00-\\ud7af\\uf900-\\ufaff\\uff00-\\uffef]';

const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`).replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ');
const estilo = {
  georgia: 'font-family="Merriweather"',
  segoe: 'font-family="Roboto" font-weight="700"',
  italico: 'font-family="Roboto" font-style="italic"',
};

function largura(texto, fonte, tam) {
  const resto = texto.replace(new RegExp(ASIATICO, 'g'), '');          // cada letra asiática ocupa um quadrado
  if (resto !== texto) return (texto.length - resto.length) * tam + (resto.trim() ? largura(resto, fonte, tam) : 0);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="9000" height="300"><text x="10" y="150" ${estilo[fonte]} font-size="${tam}">${esc(texto)}</text></svg>`;
  const r = new Resvg(svg, { font: { fontBuffers: fontes, defaultFontFamily: 'Roboto' } });
  const c = r.getBBox(); const w = c ? c.width : 0;
  r.free(); return w;
}

function linha(texto, y, tam, max, fonte, cor, x = L / 2) {
  const w = largura(texto, fonte, tam);
  if (w > max) tam = Math.max(10, Math.floor(tam * max / w));
  const negrito = fonte === 'georgia' ? ` stroke="${cor}" stroke-width="${(tam * 0.045).toFixed(2)}" stroke-linejoin="round"` : '';
  return `<text x="${x}" y="${y}" text-anchor="middle" ${estilo[fonte]} font-size="${tam}" fill="${cor}"${negrito}>${esc(texto)}</text>`;
}

function paragrafo(texto, topo, base, max, cor, x = L / 2, grande = 30, extra = '') {
  for (let tam = grande; ; tam--) {
    const linhas = [''];
    for (let p of texto.split(/\s+/)) {
      while (largura(p, 'segoe', tam) > max) {            // palavra maior que a linha
        let n = p.length; while (n > 1 && largura(p.slice(0, n), 'segoe', tam) > max) n--;
        linhas.push(p.slice(0, n), ''); p = p.slice(n);
      }
      const junto = linhas.at(-1) ? linhas.at(-1) + ' ' + p : p;
      if (largura(junto, 'segoe', tam) <= max) linhas[linhas.length - 1] = junto; else linhas.push(p);
    }
    const certas = linhas.filter(Boolean), alt = tam * 1.3;
    if (certas.length * alt <= base - topo || tam <= 13) {
      const y0 = topo + (base - topo - certas.length * alt) / 2 + tam;
      return certas.map((t, i) => `<text x="${x}" y="${(y0 + i * alt).toFixed(1)}" text-anchor="middle" ${extra} ${estilo.segoe} font-size="${tam}" fill="${cor}">${esc(t)}</text>`).join('');
    }
  }
}

// Borda de papel rasgado, sempre igual para o mesmo jogador.
function borda(semente) {
  let s = (Number(semente) || 1) >>> 0;
  const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  const p = [], m = () => (4 + r() * 13).toFixed(1);
  for (let x = 12; x < L - 12; x += 9 + r() * 14) p.push([x.toFixed(1), m()]);
  for (let y = 12; y < A - 12; y += 9 + r() * 14) p.push([(L - m()).toFixed(1), y.toFixed(1)]);
  for (let x = L - 12; x > 12; x -= 9 + r() * 14) p.push([x.toFixed(1), (A - m()).toFixed(1)]);
  for (let y = A - 12; y > 12; y -= 9 + r() * 14) p.push([m(), y.toFixed(1)]);
  return 'M' + p.map(q => q.join(' ')).join('L') + 'Z';
}

// Cartaz de lista negra: a imagem escolhida pela guilda, preenchida com os dados do jogador.
function listaNegra(d, avatar) {
  const claro = '#f4ead9', contorno = 'stroke="#240506" stroke-width="7" stroke-linejoin="round" paint-order="stroke"';
  const campo = (texto, y, tam) => linha(texto, y, tam, 480, 'segoe', claro, 890).replace('<text ', `<text ${contorno} `);
  const foto = { x: 124, y: 404, w: 397, h: 566 };
  const quadro = avatar ? `<g clip-path="url(#q)"><rect x="${foto.x}" y="${foto.y}" width="${foto.w}" height="${foto.h}" fill="url(#ceu)"/>
<circle cx="350" cy="545" r="150" fill="url(#lua)"/>
<image x="${foto.x + foto.w / 2 - 255}" y="${foto.y + foto.h - 510}" width="510" height="510" href="data:image/png;base64,${avatar.toString('base64')}"/>
<rect x="${foto.x}" y="${foto.y}" width="${foto.w}" height="${foto.h}" fill="url(#sombra)"/></g>
<image width="1235" height="1274" href="data:image/png;base64,${xis}"/>` : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1235" height="1274"><defs>
<clipPath id="q"><path d="M128 408L250 404L390 407L518 405L521 560L518 760L520 965L400 970L260 967L126 969L124 800L127 600Z"/></clipPath>
<linearGradient id="ceu" x2="0" y2="1"><stop stop-color="#2a0a0c"/><stop offset="1" stop-color="#0c0607"/></linearGradient>
<radialGradient id="lua" cx=".42" cy=".4" r=".62"><stop stop-color="#e2322c"/><stop offset=".75" stop-color="#a81a18"/><stop offset="1" stop-color="#6d1012"/></radialGradient>
<radialGradient id="sombra" cx=".5" cy=".42" r=".75"><stop offset=".45" stop-color="#120304" stop-opacity="0"/><stop offset="1" stop-color="#120304" stop-opacity=".8"/></radialGradient></defs>
<image width="1235" height="1274" href="data:image/png;base64,${modelo}"/>${quadro}
${campo(d.nome, 700, 40)}${campo(d.id, 786, 36)}${campo(d.cla || 'Sem clã', 872, 36)}
${paragrafo(d.motivo || 'Não informado', 924, 1008, 490, claro, 890, 32, contorno)}
${linha('VALE SÓ DENTRO DO JOGO', 1168, 19, 270, 'georgia', '#3a2214', 345)}</svg>`;
  const r = new Resvg(svg, { font: { fontBuffers: emUso, defaultFontFamily: 'Roboto' } });
  const png = Buffer.from(r.render().asPng()); r.free();
  return png;
}

// d: { tipo, nome, nomeExibido, recompensa, motivo, capturado, id }   avatar: Buffer PNG ou null
export async function gerarCartaz(d, avatar) {
  await preparar(); await usarFontes(d);
  if (d.tipo === 'listanegra') return listaNegra(d, avatar);
  const negra = d.tipo === 'listanegra';
  const tinta = negra ? '#e8ded2' : '#3a2214', destaque = negra ? '#e02a2a' : '#80180f';
  const papel = negra ? ['#332a2a', '#1b1616'] : ['#ead2a0', '#cfae74'];
  const foto = { x: 120, y: 246, w: L - 240, h: 420 };
  const semente = Number(BigInt(d.id || 1) % 1000n);
  let t = '';
  t += linha(negra ? 'LISTA NEGRA' : 'PROCURADO', 170, 104, L - 150, 'georgia', negra ? destaque : tinta);
  t += linha(negra ? 'NÃO CONFIAR  •  NÃO ACEITAR' : 'INIMIGO DA GUILDA', 222, 25, L - 180, 'georgia', tinta);
  t += linha(d.nome, 742, 66, L - 160, 'georgia', tinta);
  if (d.nomeExibido && d.nomeExibido !== d.nome) t += linha(`“${d.nomeExibido}”`, 784, 25, L - 180, 'italico', tinta);
  let topo = 800;
  if (!negra) {
    const valor = d.recompensa > 0 ? `RECOMPENSA  ${Number(d.recompensa).toLocaleString('pt-BR')}` : 'SEM RECOMPENSA';
    t += linha(valor, 848, 46, L - 160, 'georgia', destaque); topo = 868;
  }
  t += paragrafo(d.motivo ? `Motivo: ${d.motivo}` : 'Motivo não informado', topo, 968, L - 180, tinta);
  t += linha('VANGUARD  •  VALE SÓ DENTRO DO JOGO', 1006, 21, L - 180, 'georgia', tinta);
  const img = avatar ? `<image x="${foto.x + (foto.w - foto.h) / 2}" y="${foto.y}" width="${foto.h}" height="${foto.h}" href="data:image/png;base64,${avatar.toString('base64')}"${d.capturado ? ' filter="url(#cinza)"' : ''}/>` : '';
  const carimbo = d.capturado ? `<g transform="translate(${L / 2} 470) rotate(-18)"><rect x="-320" y="-72" width="640" height="144" fill="#f5e6cd" fill-opacity=".72" stroke="#c81010" stroke-width="10"/>${linha('CAPTURADO', 32, 92, 590, 'georgia', '#c81010', 0)}</g>` : '';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${A}" viewBox="0 0 ${L} ${A}">
<defs>
<radialGradient id="p" cx=".5" cy=".46" r=".75"><stop offset=".35" stop-color="${papel[0]}"/><stop offset="1" stop-color="${papel[1]}"/></radialGradient>
<radialGradient id="q" cx=".5" cy=".5" r=".74"><stop offset=".72" stop-color="#1a0d05" stop-opacity="0"/><stop offset="1" stop-color="#1a0d05" stop-opacity=".62"/></radialGradient>
<linearGradient id="f" x2="0" y2="1"><stop stop-color="${negra ? '#5a1414' : '#c9a86f'}"/><stop offset="1" stop-color="${negra ? '#120c0c' : '#7a5933'}"/></linearGradient>
<filter id="m" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".012" numOctaves="4" seed="${semente}"/><feColorMatrix values="0 0 0 0 .2  0 0 0 0 .1  0 0 0 0 .04  0 0 0 2.6 -1.15"/></filter>
<filter id="g" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2" seed="${semente + 5}"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .9 -.35"/></filter>
<filter id="cinza"><feColorMatrix type="saturate" values=".15"/></filter>
<clipPath id="c"><path d="${borda(d.id)}"/></clipPath>
</defs>
<g clip-path="url(#c)">
<rect width="${L}" height="${A}" fill="url(#p)"/>
<rect width="${L}" height="${A}" filter="url(#m)" opacity=".28"/>
<rect width="${L}" height="${A}" filter="url(#g)" opacity=".22"/>
<rect width="${L}" height="${A}" fill="url(#q)"/>
</g>
<rect x="46" y="46" width="${L - 92}" height="${A - 92}" fill="none" stroke="${tinta}" stroke-width="5"/>
<rect x="56" y="56" width="${L - 112}" height="${A - 112}" fill="none" stroke="${tinta}" stroke-width="1.5"/>
<rect x="${foto.x}" y="${foto.y}" width="${foto.w}" height="${foto.h}" fill="url(#f)"/>${img}
<rect x="${foto.x}" y="${foto.y}" width="${foto.w}" height="${foto.h}" fill="none" stroke="${tinta}" stroke-width="6"/>
${t}${carimbo}</svg>`;
  const r = new Resvg(svg, { font: { fontBuffers: emUso, defaultFontFamily: 'Roboto' } });
  const png = Buffer.from(r.render().asPng()); r.free();
  return png;
}
