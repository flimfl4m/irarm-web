// npm run render:schematics (by hand; the output is committed): every model and variant, assembled and exploded, rendered in
// headless Chromium with software GL -> public/assets/schematic/*.{avif,webp} and src/content/stills.json.
//   --only hawk,mini   --sheet (also qa/sheets/schematic-*.jpg on the site's background, to look at)
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createServer } from 'vite';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const ROOT = new URL('..', import.meta.url).pathname;
const OUT = `${ROOT}public/assets/schematic`;
const arg = (n) => { const i = process.argv.indexOf(n); return i < 0 ? null : process.argv[i + 1] ?? ''; };
const parts = JSON.parse(readFileSync(`${ROOT}src/content/schematics.json`, 'utf8'));
const only = arg('--only')?.split(',') ?? Object.keys(parts);
const stills = JSON.parse(readFileSync(`${ROOT}src/content/stills.json`, 'utf8'));
mkdirSync(OUT, { recursive: true });
mkdirSync(`${ROOT}qa/sheets`, { recursive: true });

const vite = await createServer({ root: ROOT, logLevel: 'error', server: { port: 4553, host: '127.0.0.1' } });
await vite.listen();
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.error(e.message));
page.on('console', (m) => m.type() === 'error' && console.error(m.text()));
await page.goto(`http://127.0.0.1:${vite.config.server.port}/still.html`);
await page.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 });
for (const model of only) {
  stills[model] = {};
  const sheet = [];
  for (const variant of parts[model].variants) {
    stills[model][variant] = {};
    for (const [pose, t] of [['assembled', 0], ['exploded', 1]]) {
      const r = await page.evaluate(([m, v, x]) => window.shoot(m, v, x), [model, variant, t]);
      if (r.triangles > 60000) throw new Error(`${model} ${variant}: ${r.triangles} triangles`);
      const png = Buffer.from(r.png.split(',')[1], 'base64');
      const name = `${model}-${variant}-${pose}`;
      const hash = createHash('sha1').update(await sharp(png).raw().toBuffer()).digest('hex').slice(0, 8);
      for (const f of readdirSync(OUT)) if (f.startsWith(`${name}.`)) rmSync(`${OUT}/${f}`);
      for (const w of [800, 1600]) {
        const img = sharp(png).resize(w);
        await img.clone().webp({ quality: 82, alphaQuality: 90 }).toFile(`${OUT}/${name}.${hash}.${w}.webp`);
        await img.clone().avif({ quality: 58 }).toFile(`${OUT}/${name}.${hash}.${w}.avif`);
      }
      stills[model][variant][pose] = { base: `/assets/schematic/${name}.${hash}`, ...(t ? { marks: r.marks } : {}) };
      if (process.argv.includes('--sheet')) sheet.push(await sharp(png).resize(900).flatten({ background: '#12171a' }).png().toBuffer());
      console.log(name, Math.round(r.triangles));
    }
  }
  if (sheet.length) await sharp({ create: { width: 1800, height: 563 * Math.ceil(sheet.length / 2), channels: 3, background: '#000' } }).composite(sheet.map((input, i) => ({ input, left: (i % 2) * 900, top: Math.floor(i / 2) * 563 }))).jpeg({ quality: 88 }).toFile(`${ROOT}qa/sheets/schematic-${model}.jpg`);
}
writeFileSync(`${ROOT}src/content/stills.json`, JSON.stringify(stills, null, 1) + '\n');
await browser.close();
await vite.close();
