// npm run assets (by hand; the output is committed). Originals come from SOURCE_DIR; nothing is ever upscaled.
//   product images -> public/assets/catalog/<slug>/<name>.<hash>.<width>.webp + .og.jpg, listed in content/catalog/images.json
//   post pictures  -> public/assets/news/<slug>/…, listed in content/news/pictures.json
//   page pictures  -> src/assets/img/<name>-<width>.{avif,webp}, imported through the generated src/assets/img/index.ts
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
const SRC = process.env.IRARM_SOURCE || '/home/rebuildly/data/sites/irarm.com';
const ROOT = new URL('..', import.meta.url).pathname;
const MAP = JSON.parse(fs.readFileSync(`${ROOT}scripts/asset-map.json`));
const orig = (id) => `${SRC}/${MAP[id].file}`;
const hash = (b) => createHash('sha1').update(b).digest('hex').slice(0, 8);
const only = process.argv.slice(2);
const run = (k) => only.length === 0 || only.includes(`--${k}`);
const put = (f, b) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, b); };
const fresh = (dir) => { fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true }); };

const ALT = {
  A2716: 'Hawk with the 50 mm lens, lens cap beside it', A2727: 'Hawk with the 75 mm lens and its wide hood, cap hanging open', A2729: 'Hawk with the 35 mm lens', A2732: 'Hawk with the 25 mm lens, cap on its cord',
  A2724: 'Hawk with the 50 mm lens on a mossy stump, front view', A2725: 'Hawk with the 50 mm lens on a mossy stump, seen from the side', A2726: 'Hawk mounted on a rifle in a forest, eyecup towards the camera',
  A2774: 'Hawk with the 75 mm lens on a stump, seen from above', A2775: 'Hawk with the 75 mm lens on a stump, the forest reflected in the lens', A2776: 'Hawk with the 75 mm lens on a stump, side view', A2777: 'Hawk with the 75 mm lens on a mossy stump, front view',
  A2717: 'Hawk with the 50 mm lens, top view', A2718: 'Hawk with the 50 mm lens, from the eyecup side', A2728: 'Hawk with the 35 mm lens, top view', A2730: 'Hawk with the 35 mm lens, from the eyecup side', A2731: 'Hawk with the 50 mm lens, top view', A2733: 'Hawk with the 50 mm lens, from the eyecup side',
  A2784: 'Hawk with the 35 mm lens, top view', A2785: 'Hawk with the 35 mm lens, from the eyecup side', A2796: 'Hawk with the 75 mm lens, top view', A2797: 'Hawk with the 75 mm lens, from the eyecup side', A2813: 'Hawk with the 25 mm lens, from the eyecup side', A2814: 'Hawk with the 25 mm lens, top view',
  A2771: 'Hawk with the 25 mm lens, from the eyecup side', A2772: 'Hawk with the 25 mm lens, top view', A2773: 'Hawk with the 75 mm lens, top view',
  A2713: '640 Mini monocular, front view', A2744: '640 Mini monocular, back view with its gold contacts', A2749: '640 Mini monocular from above, buttons on the left', A2750: '640 Mini monocular from above', A2746: '640 Mini on its mount, left side', A2747: '640 Mini on its mount, right side', A2748: '640 Mini on its mount, from the front left',
  A2751: '640 Mini on its mount, top view towards the eyecup', A2752: '640 Mini on its mount, top view', A2753: '640 Mini on a helmet mount, right side', A2754: '640 Mini on a helmet mount, left side', A2755: '640 Mini on a helmet mount, three-quarter view', A2756: '640 Mini on a helmet mount, front view', A2757: '640 Mini on a helmet mount, worn over one eye',
  A2758: '640 Mini on a helmet, resting on a stump in a forest', A2759: 'A woman in a forest looking through a helmet-mounted Mini', A2760: 'A woman in a forest adjusting a helmet-mounted Mini',
  A2742: '320 Mini monocular with its cap open, front view', A2761: '320 Mini monocular tilted, cap open', A2762: '320 Mini monocular, back view with its gold contacts', A2763: '320 Mini monocular, top view', A2764: '320 Mini monocular, seen from the front and above', A2765: '320 Mini monocular, side view', A2766: 'A Mini on a fallen tree in a forest, eyepiece towards the camera', A2767: 'A Mini on a fallen tree in a forest, seen from above',
  A2714: 'Mini clip-on, side view on its mount', A2805: 'Mini clip-on, front view', A2806: 'Mini clip-on, top view towards the eyepiece', A2807: 'Mini clip-on with its rubber eyepiece tube', A2808: 'Mini clip-on, front view from above', A2809: 'Mini clip-on in front of a day scope, close view', A2810: 'Mini clip-on in front of a day scope, front view', A2811: 'Mini clip-on in front of a day scope, side view', A2812: 'Mini clip-on in front of a day scope, full view',
  A2715: 'T-Clip 640-35 above, T-Clip 320-35 below', A2712: 'PVSF fusion scope with two front lenses, cap open', A2743: 'LRF laser rangefinder on its quick-detach mount', A2745: 'iGhost Protocol box with USB and network ports', A2768: 'PVS-14 night vision monocular, front view', A2769: 'PVS-14 night vision monocular, battery cap and gain knob', A2770: 'PVS-14 night vision monocular, top view',
};
const PALETTE = {};
for (const line of fs.readFileSync(`${ROOT}content/CAPTURES.md`, 'utf8').split('## ')[0].split('\n').filter((l) => /^\| (A|T)\w* /.test(l))) {
  const cells = line.split('|').map((s) => s.trim()).slice(2, 7);
  cells.forEach((cell, i) => { for (const id of cell.match(/A\d{4}/g) ?? []) PALETTE[id] = ['white hot', 'black hot', 'rainbow', 'sepia', 'target'][i]; });
}
const PAPER = new Set(['A2716', 'A2717', 'A2718', 'A2727', 'A2728', 'A2729', 'A2730', 'A2731', 'A2732', 'A2733', 'A2768', 'A2769', 'A2770', 'A2771', 'A2772', 'A2773', 'A2784', 'A2785', 'A2796', 'A2797', 'A2813', 'A2814']);
const PHOTO = new Set(['A2724', 'A2725', 'A2726', 'A2758', 'A2759', 'A2760', 'A2766', 'A2767', 'A2774', 'A2775', 'A2776', 'A2777']);

async function ogCard(file, id, out) {
  const W = 1200, H = 630;
  let img;
  if (PHOTO.has(id) || PALETTE[id]) img = sharp(file).resize(W, H, { fit: 'cover' });
  else {
    const paper = PAPER.has(id);
    const fg = await sharp(file).resize(1060, 560, { fit: 'inside', withoutEnlargement: true }).png().toBuffer();
    const bg = paper ? Buffer.from(`<svg width="${W}" height="${H}"><rect width="100%" height="100%" fill="#ECEFEE"/></svg>`) : Buffer.from(`<svg width="${W}" height="${H}"><defs><radialGradient id="g" cx="50%" cy="46%" r="62%"><stop offset="0" stop-color="#566069"/><stop offset=".55" stop-color="#222a30"/><stop offset="1" stop-color="#0D1114"/></radialGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`);
    img = sharp(await sharp(bg).composite([{ input: fg, gravity: 'centre', blend: paper ? 'multiply' : 'over' }]).png().toBuffer());
  }
  put(out, await img.flatten({ background: '#0D1114' }).jpeg({ quality: 80, mozjpeg: true }).toBuffer());
}

if (run('catalog')) {
  const dir = `${ROOT}public/assets/catalog`; fresh(dir);
  const done = {};
  for (const f of fs.readdirSync(`${ROOT}content/catalog/products`).sort((a, b) => JSON.parse(fs.readFileSync(`${ROOT}content/catalog/products/${a}`)).sort_order - JSON.parse(fs.readFileSync(`${ROOT}content/catalog/products/${b}`)).sort_order)) {
    const p = JSON.parse(fs.readFileSync(`${ROOT}content/catalog/products/${f}`));
    const folder = p.slug.replace(/_/g, '-');
    for (const [i, id] of p.images.entries()) {
      if (done[id]) continue; // a picture several products share is stored once, with the first of them
      let buf = fs.readFileSync(orig(id));
      const cutout = !PHOTO.has(id) && !PALETTE[id];
      // Trim empty margins of studio shots and cut-outs so the device fills its plate, then put back a 4% margin.
      if (cutout) {
        const t = await sharp(buf).trim({ threshold: 12 }).png().toBuffer({ resolveWithObject: true });
        const m = Math.round(Math.max(t.info.width, t.info.height) * 0.04);
        const bg = PAPER.has(id) && !(await sharp(buf).stats()).channels[3]?.min === 0 ? '#ffffff' : (await sharp(buf).metadata()).hasAlpha ? { r: 0, g: 0, b: 0, alpha: 0 } : '#ffffff';
        buf = await sharp(t.data).extend({ top: m, bottom: m, left: m, right: m, background: bg }).png().toBuffer();
      }
      const meta = await sharp(buf).metadata();
      const name = PALETTE[id] ? `capture-${PALETTE[id].replace(' ', '-')}-${id.slice(1)}` : `${folder}-${i + 1}`;
      const widths = [...new Set([PALETTE[id] ? 320 : 480, 960, 1600].filter((w) => w < meta.width * 0.9).concat(Math.min(meta.width, 1600)))];
      const h = hash(buf); const base = `/assets/catalog/${folder}/${name}.${h}`;
      for (const w of widths) put(`${ROOT}public${base}.${w}.webp`, await sharp(buf).resize(w, null, { withoutEnlargement: true }).webp({ quality: PALETTE[id] ? 78 : 82, alphaQuality: 90 }).toBuffer());
      await ogCard(buf, id, `${ROOT}public${base}.og.jpg`);
      done[id] = { path_base: base, ext: 'webp', widths, width: meta.width, height: meta.height, alt: PALETTE[id] ? `Screen capture in the ${PALETTE[id]} palette` : ALT[id], caption: PALETTE[id] ? 'Captured through the scope' : '', surface: PAPER.has(id) ? 'paper' : 'dark' };
      if (!done[id].alt) throw new Error(`no alt for ${id}`);
    }
  }
  fs.writeFileSync(`${ROOT}content/catalog/images.json`, JSON.stringify(done, null, 1) + '\n');
  put(`${ROOT}public/files/irarm-t-clip-320-640-35-flyer.pdf`, fs.readFileSync(orig('A2820')));
  console.log('catalog', Object.keys(done).length, 'pictures');
}

const COVER_ALT = {
  A2831: 'The irARM stand at HEMUS 2026 in Plovdiv', A2832: 'A compact thermal core projecting an outlined human figure', A2833: 'A thermal view of the road from the driver’s seat', A2834: 'A wild boar in thermal imaging beside soldiers in green night vision', A2835: 'A wild boar looking out of the bushes', A2836: 'The same hog in four thermal palettes', A2837: 'Thermal image of a deer', A2838: 'A rifle with a scope in an open field', A2839: 'A Hawk thermal scope resting on a tree stump after use', A2840: 'A drone with a thermal camera flying over a field', A2841: 'A wolf seen through a thermal camera', A2842: 'A stag in night vision beside a herd in thermal imaging', A2845: 'A hunter looking through a thermal scope', A2815: 'A stag in thermal colors inside a reticle', A2828: 'A person walking, seen in a grey thermal view', A2829: 'A building in a rainbow thermal palette', A2843: 'The irARM stand at IWA OutdoorClassics in Nuremberg', A2844: 'A ThruVision thermal core',
};
if (run('news')) {
  const dir = `${ROOT}public/assets/news`; fresh(dir);
  // Posts share pictures: images.tsv says which saved file each address became.
  const BYURL = Object.fromEntries(fs.readFileSync(`${SRC}/recovered/images.tsv`, 'utf8').split('\n').filter(Boolean).map((l) => l.split('\t')));
  const plan = fs.readFileSync(`${ROOT}docs/build_plan.md`, 'utf8'); const out = {};
  const covers = Object.fromEntries([...plan.slice(plan.indexOf('## Appendix D')).matchAll(/^\| (?:blog|latest-news) \| `([a-z0-9-]+)` .* \| (A\d+) \|/gm)].map((m) => [m[1], m[2]]));
  for (const [slug, id] of Object.entries(covers)) {
    const r = JSON.parse(fs.readFileSync(`${SRC}/recovered/news/${slug}.json`)); out[slug] = {};
    const buf = fs.readFileSync(orig(id)); const meta = await sharp(buf).metadata(); const base = `/assets/news/${slug}/cover.${hash(buf)}`;
    const widths = [480, 800, 1200].filter((w) => w < meta.width * 0.95).concat(Math.min(1200, meta.width)); const W = [...new Set(widths)];
    for (const w of W) put(`${ROOT}public${base}.${w}.webp`, await sharp(buf).resize(w).webp({ quality: 78 }).toBuffer());
    put(`${ROOT}public${base}.og.jpg`, await sharp(buf).resize(1200, 630, { fit: 'cover', withoutEnlargement: false }).flatten({ background: '#07090B' }).jpeg({ quality: 80, mozjpeg: true }).toBuffer());
    out[slug].cover = { path_base: base, ext: 'webp', widths: W, width: meta.width, height: meta.height }; out[slug].cover_alt = COVER_ALT[id];
    for (const [i, p] of r.pictures.entries()) {
      const f = BYURL[p.url] && `${SRC}/recovered/${BYURL[p.url]}`; if (!f || !fs.existsSync(f)) { console.log('missing', slug, p.url); continue; }
      const b = fs.readFileSync(f); const m = await sharp(b).metadata(); const w = Math.min(960, m.width); const res = await sharp(b).resize(w).webp({ quality: 76 }).toBuffer({ resolveWithObject: true });
      const pth = `/assets/news/${slug}/picture-${i + 1}.${hash(b)}.webp`; put(`${ROOT}public${pth}`, res.data); out[slug][p.url] = { path: pth, width: res.info.width, height: res.info.height };
    }
  }
  fs.writeFileSync(`${ROOT}content/news/pictures.json`, JSON.stringify(out, null, 1) + '\n'); console.log('news', Object.keys(out).length, 'posts');
}

if (run('pages')) {
  const dir = `${ROOT}src/assets/img`; fresh(dir);
  const list = { aboutBanner: ['A2846', [640, 1080, 1671]], hawkForest: ['A2826', [360, 600]], hawkAiming: ['A2825', [420, 768]], coreCube: ['A2844', [320, 512]], coreForest: ['A2827', [400, 800]], standIwa: ['A2843', [480, 960]], standHemus: ['A2831', [480, 1000]], bandHawk: ['A2819', [800, 1920]], bandNight: ['A2818', [800, 1920]], helmetLeft: ['A2754', [360, 720]], helmetFront: ['A2755', [360, 720]], helmetStump: ['A2758', [400, 800]], helmetWorn: ['A2759', [400, 800]], lrf: ['A2743', [400, 800]], tclipPair: ['A2715', [400, 800]], pvs14: ['A2768', [400, 800]], miniCutout: ['A2713', [400, 800]], clipOn: ['A2714', [400, 800]] };
  for (const id of ['A2786', 'A2741', 'A2723', 'A2788', 'A2798', 'A2719', 'A2789', 'A2734', 'A2720', 'A2794', 'A2739', 'A2803']) list[`cap${id.slice(1)}`] = [id, [320, 640]];
  let ts = '// Generated by scripts/assets.mjs. Do not edit.\nexport interface Img { avif: string; webp: string; src: string; w: number; h: number }\n', body = '';
  for (const [name, [id, widths]] of Object.entries(list)) {
    let buf = fs.readFileSync(orig(id)); if (['A2754', 'A2755', 'A2743', 'A2713', 'A2714'].includes(id)) buf = await sharp(buf).trim({ threshold: 12 }).png().toBuffer();
    const meta = await sharp(buf).metadata(); const ws = [...new Set(widths.map((w) => Math.min(w, meta.width)))]; const set = { avif: [], webp: [] };
    for (const w of ws) for (const fmt of ['avif', 'webp']) {
      const f = `${name}-${w}.${fmt}`; const im = sharp(buf).resize(w); put(`${dir}/${f}`, await (fmt === 'avif' ? im.avif({ quality: 52 }) : im.webp({ quality: 78 })).toBuffer());
      const v = `${name}_${w}_${fmt}`; ts += `import ${v} from './${f}';\n`; set[fmt].push('${' + v + `} ${w}w`);
    }
    const big = ws.at(-1); body += `export const ${name}: Img = { avif: \`${set.avif.join(', ')}\`, webp: \`${set.webp.join(', ')}\`, src: ${name}_${big}_webp, w: ${big}, h: ${Math.round((big * meta.height) / meta.width)} };\n`;
  }
  fs.writeFileSync(`${dir}/index.ts`, ts + body); console.log('pages', Object.keys(list).length);
}
