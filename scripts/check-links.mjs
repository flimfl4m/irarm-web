// npm run check:links (after npm run preview): every internal link, hash target, picture and asset of every page resolves.
import { existsSync, globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as cheerio from 'cheerio';
import { ROOT } from './lib/docker.mjs';
const D = join(ROOT, 'dist');
const skip = /^(admin|uploads|private|api)\//;
const pages = globSync('**/index.html', { cwd: D }).filter((f) => !skip.test(f));
const docs = new Map(pages.map((f) => [`/${f.slice(0, -10)}`, cheerio.load(readFileSync(join(D, f), 'utf8'))]));
const bad = new Set();
let n = 0;
const file = (p) => existsSync(join(D, decodeURIComponent(p))) && !p.endsWith('/');
for (const [path, $] of docs) {
  const check = (raw, what) => {
    if (!raw || /^(https?:|mailto:|tel:|data:|blob:)/.test(raw)) { if (/^https?:\/\/(www\.)?irarm\.com/.test(raw ?? '') && what === 'link') bad.add(`${path}: absolute link ${raw}`); return; }
    n++;
    const u = new URL(raw, `http://x${path}`);
    const doc = docs.get(u.pathname);
    if (!doc && !file(u.pathname) && u.pathname !== '/admin/') return bad.add(`${path}: ${what} ${raw}`);
    if (u.hash && u.hash !== '#' && doc && !doc(`[id="${u.hash.slice(1)}"]`).length) bad.add(`${path}: no target for ${raw}`);
  };
  $('a[href]').each((_, e) => { if ($(e).attr('href') !== '#main') check($(e).attr('href'), 'link'); else if (!$('#main').length) bad.add(`${path}: no #main`); });
  $('link[href]').each((_, e) => { if (!['canonical'].includes($(e).attr('rel'))) check($(e).attr('href'), 'asset'); });
  $('img[src],script[src],source[src]').each((_, e) => check($(e).attr('src'), 'asset'));
  $('[srcset],[imagesrcset]').each((_, e) => ($(e).attr('srcset') ?? $(e).attr('imagesrcset')).split(',').forEach((s) => check(s.trim().split(/\s+/)[0], 'picture')));
  const og = $('meta[property="og:image"]').attr('content');
  if (og && !file(og.replace('https://irarm.com', ''))) bad.add(`${path}: og:image ${og}`);
}
for (const p of JSON.parse(readFileSync(join(D, 'search-index.json'), 'utf8'))) if (!docs.has(p.u.replace(/#.*/, ''))) bad.add(`search index: ${p.u}`);
for (const f of globSync('sitemap-*.xml', { cwd: D })) for (const m of readFileSync(join(D, f), 'utf8').matchAll(/<loc>https:\/\/irarm\.com([^<]+)/g)) if (!docs.has(m[1])) bad.add(`${f}: ${m[1]}`);
for (const b of bad) console.error('FAIL', b);
console.log(`links: ${docs.size} pages, ${n} links and assets, ${bad.size} broken`);
process.exit(bad.size ? 1 : 0);
