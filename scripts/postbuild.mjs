// Fails the build if dist/ isn't the complete deployable site (build plan 11.3), then finishes private/build.json.
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const DIST = join(ROOT, 'dist');
const bad = [];
const sha = (b) => createHash('sha1').update(b).digest('hex');
const files = readdirSync(DIST, { recursive: true }).map((f) => f.replaceAll('\\', '/')).filter((f) => statSync(join(DIST, f)).isFile()).sort();
const has = (f) => existsSync(join(DIST, f));
const read = (f) => readFileSync(join(DIST, f), 'utf8');
const { stubs } = JSON.parse(readFileSync(join(ROOT, 'src/content/redirects.json'), 'utf8'));
const build = JSON.parse(read('private/build.json'));

const pages = ['', 'products/', ...build.linePages.map((l) => `${l}/`), 'thermal-scopes/', 'latest-news/', 'about-us/', 'contact/', 'careers/', 'support/', 'privacy/', '404/', 'admin/', ...Object.keys(stubs).map((s) => s.slice(1))];
for (const p of pages) if (!has(`${p}index.html`)) bad.push(`missing ${p}index.html`);
for (const [f, fixture] of [['.htaccess', 'public.htaccess'], ['private/.htaccess', 'private.htaccess'], ['private/config.example.php', 'config.example.php']])
  if (!has(f) || !readFileSync(join(DIST, f)).equals(readFileSync(join(ROOT, 'scripts/fixtures', fixture)))) bad.push(`${f} differs from pack section 6`);
for (const f of ['api/bootstrap.php', 'api/health.php', 'api/enquiry.php', 'robots.txt', 'sitemap.xml', 'favicon.ico', 'favicon.svg', 'og/home.jpg', 'og/default.jpg', 'icons/logo.png']) if (!has(f)) bad.push(`missing ${f}`);
if (!has('private/config.php')) bad.push('missing private/config.php (create public/private/config.php: see README.md)');
else if (/DATABASE-NAME|website@DOMAIN|https:\/\/DOMAIN|changeme|'your_/i.test(read('private/config.php'))) bad.push('private/config.php holds a placeholder');
for (const f of files) {
  if (/^(uploads|private\/state)\//.test(f) || (f.startsWith('private/logs/') && f !== 'private/logs/.gitkeep') || f.endsWith('.log')) bad.push(`runtime file ${f}`);
  if (/^(product|blog|latest-news)\/[^/]+\/index\.html$/.test(f)) bad.push(`published page ${f}`);
  if (/\.(br|gz|map)$/.test(f)) bad.push(`forbidden file ${f}`);
  if (/[^\x20-\x7e]/.test(f)) bad.push(`non-ASCII name ${f}`);
}
const noindex = (f) => /<meta[^>]+name="robots" content="noindex"/.test(read(f));
if (!noindex('404/index.html') || !noindex('admin/index.html')) bad.push('/404/ and /admin/ need noindex');
if (noindex('index.html')) bad.push('/ must not carry noindex');
if (bad.length) { console.error(`postbuild: ${bad.length} problem(s)\n  - ${bad.join('\n  - ')}`); process.exit(1); }

const parts = JSON.parse(readFileSync(join(ROOT, 'src/content/schematics.json'), 'utf8'));
const stills = JSON.parse(readFileSync(join(ROOT, 'src/content/stills.json'), 'utf8'));
for (const [m, v] of Object.entries(stills)) for (const s of Object.values(v)) for (const pose of Object.values(s)) if (!has(`${pose.base.slice(1)}.1600.webp`)) throw new Error(`no still ${pose.base} (${m})`);
const out = {
  id: sha(files.filter((f) => !['private/config.php', 'private/build.json'].includes(f)).map((f) => f + sha(readFileSync(join(DIST, f)))).join('\n')).slice(0, 16),
  built: new Date().toISOString(),
  templates: Object.fromEntries(files.filter((f) => f.startsWith('private/templates/')).map((f) => [f.slice(18), sha(readFileSync(join(DIST, f)))])),
  ...build,
  schematics: Object.fromEntries(Object.entries(parts).map(([k, m]) => [k, { label: m.label, variants: m.variants, parts: m.parts, stills: stills[k] ?? {} }])),
};
writeFileSync(join(DIST, 'private/build.json'), JSON.stringify(out));
console.log(`postbuild: ok, ${files.length} files, build ${out.id}`);
