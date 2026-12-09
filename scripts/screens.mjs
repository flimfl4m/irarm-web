// npm run screens (after npm run preview): every template at seven widths into qa/screens/, with contact sheets. Fails on anything that
// sticks out of the screen and on text cut off by its box. Then open the sheets and look.
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { BASE, ROOT } from './lib/docker.mjs';
const PAGES = { home: '/', products: '/products/', hawk: '/hawk-thermal-scope-line/', mini: '/mini-thermal-scope/', night: '/night-vision-scope/', oem: '/components-oem/', guide: '/thermal-scopes/', product: '/product/hawk-640-50/', lrf: '/product/lrf-1800/', news: '/latest-news/', post: '/blog/irarm-hemus-2026/', about: '/about-us/', contact: '/contact/', careers: '/careers/', support: '/support/', privacy: '/privacy/', missing: '/404/' };
const WIDTHS = [320, 360, 412, 768, 1024, 1366, 1920];
const only = process.argv.slice(2);
const dir = `${ROOT}/qa/screens/pages`;
mkdirSync(dir, { recursive: true });
const b = await chromium.launch();
let bad = 0;
for (const w of WIDTHS) {
  const ctx = await b.newContext({ viewport: { width: w, height: w < 700 ? 780 : 900 }, isMobile: w < 800, hasTouch: w < 800, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  for (const [name, path] of Object.entries(PAGES)) {
    if (only.length && !only.includes(name)) continue;
    await p.goto(BASE + path);
    await p.waitForSelector('html[data-app="live"]');
    await p.evaluate(async () => { document.querySelectorAll('img').forEach((i) => { i.loading = 'eager'; }); await Promise.all([...document.images].map((i) => i.decode().catch(() => 0))); });
    const out = await p.evaluate(() => {
      const r = [], W = document.documentElement.clientWidth;
      if (document.documentElement.scrollWidth > W) r.push(`page is ${document.documentElement.scrollWidth} wide`);
      for (const e of document.querySelectorAll('body *')) {
        const s = getComputedStyle(e), q = e.getBoundingClientRect();
        if (!q.width || !q.height || s.visibility === 'hidden' || e.closest('.strip,.cat-chips,.sr-only,.pub-table,.sheet-out,dialog,svg,[aria-hidden="true"],.skip,.hp,.menu') || s.position === 'fixed') continue;
        if (q.right > W + 1 || q.left < -1) if (!e.closest('.hero-img') && e.textContent.trim()) r.push(`${e.tagName}.${e.className} sticks out: ${Math.round(q.left)}–${Math.round(q.right)}`);
        if (e.children.length === 0 && e.textContent.trim() && !['INPUT', 'TEXTAREA', 'SELECT', 'OPTION'].includes(e.tagName) && (e.scrollWidth > e.clientWidth + 2) && s.overflow !== 'visible') r.push(`${e.tagName}.${e.className} cuts off “${e.textContent.trim().slice(0, 40)}”`);
      }
      return r.slice(0, 6);
    });
    out.forEach((o) => { bad++; console.error(`FAIL ${name} ${w}: ${o}`); });
    await p.screenshot({ path: `${dir}/${name}-${w}.png`, fullPage: true });
  }
  await ctx.close();
}
await b.close();
for (const name of Object.keys(PAGES)) {
  if (only.length && !only.includes(name)) continue;
  const im = await Promise.all(WIDTHS.map(async (w) => sharp(await sharp(`${dir}/${name}-${w}.png`).resize({ width: 230 }).toBuffer()).extract({ left: 0, top: 0, width: 230, height: Math.min(2400, (await sharp(await sharp(`${dir}/${name}-${w}.png`).resize({ width: 230 }).toBuffer()).metadata()).height) }).toBuffer({ resolveWithObject: true })));
  await sharp({ create: { width: 240 * im.length, height: Math.max(...im.map((i) => i.info.height)), channels: 3, background: '#555' } }).composite(im.map((i, k) => ({ input: i.data, left: k * 240, top: 0 }))).jpeg({ quality: 82 }).toFile(`${ROOT}/qa/screens/sheet-${name}.jpg`);
}
console.log(`screens: ${bad} problems`);
process.exit(bad ? 1 : 0);
