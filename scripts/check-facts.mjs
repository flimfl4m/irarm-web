// npm run check:facts (after npm run preview): the facts of build plan section 1, and what must never appear.
import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BASE, ROOT } from './lib/docker.mjs';
const bad = [];
const site = readFileSync(join(ROOT, 'src/content/site.ts'), 'utf8');
const value = (k) => new RegExp(`${k}: '([^']+)'`).exec(site)[1];
const FACTS = ['602-284-8038', 'sales@irarm.com', '7g Rozova Dolina Blvd, Kazanlak 6100, Bulgaria'];
for (const [k, v] of [['phone', FACTS[0]], ['email', FACTS[1]], ['address', FACTS[2]]]) if (value(k) !== v) bad.push(`site.ts ${k} is ${value(k)}`);
for (const p of ['/contact/', '/']) { const h = await (await fetch(BASE + p)).text(); for (const f of FACTS) if (!h.includes(f)) bad.push(`${p} lacks ${f}`); }
const NEVER = ['advancedemc', 'Lorem', 'Feautures', 'Eyepiecet', '16850', 'Hawk 650', 'spectral scope', 'Michel Smith', 'from London, GB', 'Add to cart'];
const isPost = (f) => /^dist\/(blog|latest-news)\/[^/]+\/index\.html$/.test(f);
const files = globSync('dist/**/*.{html,js,json,php}', { cwd: ROOT }).filter((f) => !isPost(f) && !f.startsWith('dist/uploads') && !f.startsWith('dist/private/state'));
for (const f of files) { const t = readFileSync(join(ROOT, f), 'utf8'); for (const n of NEVER) if (t.includes(n)) bad.push(`${f}: ${n}`); }
for (const l of readFileSync(join(ROOT, 'database/seed.sql'), 'utf8').split('\n')) if (!l.startsWith('INSERT INTO posts') && !l.startsWith('INSERT INTO `posts`')) for (const n of NEVER) if (l.includes(n)) bad.push(`seed: ${n} in ${l.slice(0, 80)}`);
const pages = globSync('dist/{product/*/index.html,*/index.html,index.html}', { cwd: ROOT });
for (const f of pages) {
  const t = readFileSync(join(ROOT, f), 'utf8');
  for (const m of t.matchAll(/<script[^>]*ld\+json[^>]*>(.*?)<\/script>/gs)) if (/"(offers|price|aggregateRating|review)"/i.test(m[1])) bad.push(`${f}: a price, offer or rating in JSON-LD`);
  if (f.startsWith('dist/product/')) { const text = t.replace(/<script.*?<\/script>/gs, ' ').replace(/<[^>]+>/g, ' '); const m = /[$€]\s?\d|\d\s?(€|USD|EUR)\b|\bprice\W{0,3}\d/i.exec(text); if (m) bad.push(`${f}: ${m[0]}`); }
}
bad.forEach((b) => console.error('FAIL', b));
console.log(`facts: ${files.length} files, ${pages.length} pages, ${bad.length} problems`);
process.exit(bad.length ? 1 : 0);
