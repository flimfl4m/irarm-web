// npm run og (by hand; output committed): the share cards, icons and favicon, from the logo geometry and the Hawk still.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
const ROOT = new URL('..', import.meta.url).pathname;
const P = `${ROOT}public`;
mkdirSync(`${P}/og`, { recursive: true }); mkdirSync(`${P}/icons`, { recursive: true });
const mark = '<g fill="none" stroke="#f3f5f4" stroke-linecap="round"><circle cx="270" cy="270" r="246" stroke-width="30"/><circle cx="270" cy="270" r="133" fill="#f3f5f4" stroke="none"/><path stroke-width="22" d="M270 60V130M60 270H130M410 270H480M270 410V480"/></g><circle cx="270" cy="270" r="52" fill="#ff252c"/>';
const svg = (pad, bg) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-pad} ${-pad} ${540 + pad * 2} ${540 + pad * 2}">${bg ? `<rect x="${-pad}" y="${-pad}" width="${540 + pad * 2}" height="${540 + pad * 2}" fill="#07090b"/>` : '<circle cx="270" cy="270" r="268" fill="#07090b"/>'}${mark}</svg>`;
writeFileSync(`${P}/favicon.svg`, svg(0, false));
const png = (s, size) => sharp(Buffer.from(s), { density: 300 }).resize(size, size).png().toBuffer();
for (const [f, s, pad] of [['apple-touch-icon', 180, 70], ['icon-192', 192, 70], ['icon-512', 512, 90]]) writeFileSync(`${P}/icons/${f}.png`, await png(svg(pad, true), s));
const ico = await png(svg(0, false), 32);
const head = Buffer.alloc(22); head.writeUInt16LE(1, 2); head.writeUInt16LE(1, 4); head[6] = 32; head[7] = 32; head.writeUInt16LE(1, 10); head.writeUInt16LE(32, 12); head.writeUInt32LE(ico.length, 14); head.writeUInt32LE(22, 18);
writeFileSync(`${P}/favicon.ico`, Buffer.concat([head, ico]));
const src = readFileSync(`${ROOT}src/components/Logo.tsx`, 'utf8');
const ticks = /ticks = '([^']+)'/.exec(src)[1], ir = /ir = '([^']+)'/.exec(src)[1], arm = /strokeWidth="28" d="([^"]+)"/.exec(src)[1];
const logo = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 540"><clipPath id="c"><circle cx="270" cy="270" r="133"/></clipPath><g fill="none" stroke="#f3f5f4" stroke-linecap="round" stroke-linejoin="round"><path stroke-width="20" stroke-linecap="butt" d="M530 278A260 260 0 1 0 461 446"/><path stroke-width="7" stroke-linecap="butt" d="M419 306A153 153 0 1 0 247 421"/><circle cx="270" cy="270" r="133" fill="#f3f5f4" stroke="none"/><path stroke-width="11" d="M270 54V228M54 270H228M314 270H488"/><path stroke-width="30" d="${ir}"/><g clip-path="url(#c)" stroke="#0d1114"><path stroke-width="10" d="M270 130V228M130 270H228M314 270H410${ticks}"/><path stroke-width="30" d="${ir}"/></g><path stroke-width="28" d="${arm}"/></g><circle cx="270" cy="270" r="27" fill="#ff252c"/></svg>`;
writeFileSync(`${P}/icons/logo.png`, await sharp(Buffer.from(logo), { density: 100 }).resize(1000).extend({ top: 60, bottom: 60, left: 60, right: 60, background: '#07090b' }).flatten({ background: '#07090b' }).png().toBuffer());
const still = JSON.parse(readFileSync(`${ROOT}src/content/stills.json`, 'utf8')).hawk[50].assembled.base;
const b64 = (f, t) => `data:${t};base64,${readFileSync(f).toString('base64')}`;
const font = b64(`${ROOT}node_modules/@fontsource/saira-condensed/files/saira-condensed-latin-700-normal.woff2`, 'font/woff2');
const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const [name, title] of [['home', 'See it.<br>Aim it.<br>Shoot it.'], ['default', 'Thermal<br>scopes and<br>cores']]) {
  await page.setContent(`<style>@font-face{font-family:S;src:url(${font})}body{margin:0;width:1200px;height:630px;background:radial-gradient(ellipse at 72% 55%,#232b30,#07090b 62%);position:relative;overflow:hidden}h1{position:absolute;left:70px;bottom:56px;margin:0;font:700 112px/.9 S;color:#f3f5f4;text-transform:uppercase}img{position:absolute;right:-10px;top:70px;width:800px}svg{position:absolute;left:62px;top:46px;width:230px}</style><img src="${b64(`${P}${still}.1600.webp`, 'image/webp')}">${logo}<h1>${title}</h1>`);
  await page.evaluate(() => document.fonts.ready);
  await sharp(await page.screenshot()).jpeg({ quality: 86 }).toFile(`${P}/og/${name}.jpg`);
}
await browser.close();
