// Prerender (build plan 11.3): every static page as HTML, the publisher's templates, the default copies of the pages PHP
// publishes (data-render="fetch": the app loads them from the API until the first publish), the redirect stubs and sitemap-pages.xml.
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = join(import.meta.dirname, '..');
const DIST = join(ROOT, 'dist');
const SITE = 'https://irarm.com';
const { render, ROUTES, SEO, ORGANIZATION, LINES } = await import(pathToFileURL(join(ROOT, '.ssr/entry-server.js')).href);
const { stubs } = JSON.parse(readFileSync(join(ROOT, 'src/content/redirects.json'), 'utf8'));
const TEMPLATE = readFileSync(join(DIST, 'index.html'), 'utf8');
const fixed = ROUTES.filter((r) => r.path);
const pages = fixed.map((r) => r.path);

// The guard (5.3): the first script in <head>. It also decides, before anything paints, whether this visit gets the sticky
// WebGL stages (html.gl), so that their space is there from the start and nothing moves later.
const guard = `(function(){var d=document.documentElement,l=location,q=function(m){return matchMedia(m).matches},c=navigator.connection;d.classList.add('js');` +
  `if(window.WebGL2RenderingContext&&!q('(prefers-reduced-motion: reduce)')&&!(c&&c.saveData)&&innerHeight>=(innerWidth>=1024?640:480))d.classList.add('gl');` +
  // a reload part-way down: the pinned hero stays out of sight until the sequence knows where it is
  `if(history.state&&history.state.y>150){d.classList.add('deep');setTimeout(function(){d.classList.remove('deep')},4000)}` +
  `addEventListener('error',function(e){var t=e.target;if(!t||t===window||!/^(SCRIPT|LINK)$/.test(t.tagName)||!/\\/assets\\//.test(t.src||t.href||''))return;` +
  `try{if(sessionStorage.getItem('irarm.heal'))return;sessionStorage.setItem('irarm.heal','1')}catch(x){return}fetch('/api/sync.php',{cache:'no-store'}).then(function(){l.reload()},function(){})},true);` +
  `var raw=l.pathname,p=raw.replace(/\\/{2,}/g,'/').replace(/\\/index\\.html?$/i,'/'),own=d.getAttribute('data-path'),to=function(u){l.replace(u+l.search+l.hash)};` +
  `if(p.slice(-1)!=='/')p+='/';if(p===own){if(raw!==p)to(p);return}` +
  `var S=${JSON.stringify([...pages, ...Object.keys(stubs)])},low=p.toLowerCase();` +
  `if(/^\\/my-account\\//.test(low))return l.replace('/contact/');if(/^\\/author\\//.test(low))return l.replace('/latest-news/');` +
  `if((p!==low||p!==raw)&&S.indexOf(low)>=0)return to(low);` +
  `if(/^\\/(product\\/[a-z0-9][a-z0-9_-]{0,80}|(blog|latest-news)\\/[a-z0-9][a-z0-9-]{0,119})\\/$/.test(p)){if(raw!==p)return to(p);d.classList.add('is-fallback');d.setAttribute('data-render','fallback');return}` +
  `l.replace('/404/')})();`;
for (const bad of ['%%', '<!--', '</']) if (guard.includes(bad)) throw new Error(`the guard holds "${bad}"`);
const csp = ["default-src 'self'", `script-src 'self' 'sha256-${createHash('sha256').update(guard).digest('base64')}'`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self'", "connect-src 'self'",
  'frame-src https://www.youtube-nocookie.com https://player.vimeo.com', "media-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'"].join('; ');

const assets = readdirSync(join(DIST, 'assets'));
const font = (start) => { const f = assets.find((n) => n.startsWith(start) && n.endsWith('.woff2')); if (!f) throw new Error(`no font ${start}`); return `<link rel="preload" href="/assets/${f}" as="font" type="font/woff2" crossorigin>`; };
const fonts = font('saira-condensed-latin-700') + font('roboto-latin-wght');

/** The page's main picture (fetchpriority="high" inside a <picture>), asked for ahead of fonts and scripts. */
function pictureOf(html) {
  const m = /<picture><source type="image\/avif" srcSet="([^"]+)" sizes="([^"]+)"\/><img[^>]*fetchPriority="high"/.exec(html);
  return m ? `<link rel="preload" as="image" type="image/avif" imagesrcset="${m[1]}" imagesizes="${m[2]}" fetchpriority="high">` : '';
}
// React 19 prints its own preload links for eager pictures at the top of the markup; the head has ours, so drop them.
const clean = (html) => html.replace(/^(?:<link rel="preload"[^>]*>)+/, '');
function fill({ path, mode, head, html, data = '', preload = true }) {
  const body = clean(html);
  const map = { '%%PATH%%': path, '%%RENDER%%': mode, '<!--app-csp-->': `<meta http-equiv="Content-Security-Policy" content="${csp}">`, '<!--app-guard-->': `<script>${guard}</script>`, '<!--app-head-->': (preload ? pictureOf(body) : '') + head, '<!--app-preload-->': fonts, '<!--app-html-->': body, '<!--app-data-->': data };
  let out = TEMPLATE;
  for (const [k, v] of Object.entries(map)) { if (!out.includes(k)) throw new Error(`dist/index.html lost ${k}`); out = out.replace(k, () => v); }
  return out;
}
function write(rel, text) { const f = join(DIST, rel); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, text); }

const SLOTS = { products: ['lineup'], line: ['lineup'], news: ['list'], product: ['hero', 'details'], post: ['body'] };
const seo = {};
const statics = [];
for (const r of fixed) {
  const published = r.kind !== 'static';
  const page = await render(r.path);
  write(`${r.path.slice(1)}index.html`, fill({ path: r.path, mode: published ? 'fetch' : 'hydrate', ...page }));
  const s = SEO[r.path];
  if (published) seo[r.path] = { title: s.title, description: s.description, preload: pictureOf(clean(page.html)) };
  if (!s.noindex && r.path !== '/') statics.push({ t: s.crumb, u: r.path, k: 'page', x: s.description });
}
const templates = [['product.html', '/product/x-template/', 'product'], ['post.html', '/blog/x-template/', 'post'], ...fixed.filter((r) => r.kind !== 'static').map((r) => [{ products: 'products.html', news: 'news.html' }[r.kind] ?? `line.${r.path.replaceAll('/', '')}.html`, r.path, r.kind])];
for (const [name, path, kind] of templates) {
  const { html } = await render(path, SLOTS[kind]);
  const page = fill({ path: '%%PATH%%', mode: 'hydrate', head: '<!--slot:head-->', html, data: '<!--slot:data-->', preload: false });
  for (const s of ['head', 'data', ...SLOTS[kind]]) if (page.split(`<!--slot:${s}-->`).length !== 2) throw new Error(`${name}: <!--slot:${s}--> must stand once`);
  if (page.includes('x-template')) throw new Error(`${name} holds x-template`);
  write(`private/templates/${name}`, page);
}

for (const [from, to] of Object.entries(stubs)) {
  if (pages.includes(from)) throw new Error(`stub ${from} is a page`);
  write(`${from.slice(1)}index.html`, `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0; url=${to}"><link rel="canonical" href="${SITE}${to.replace(/#.*/, '')}"><title>Moved | irARM</title><style>body{background:#07090b;color:#c9d0d4;font:1.1rem/1.6 Arial,sans-serif;padding:10vh 8vw}a{color:#f59e0b}</style></head><body><p>This page has moved to <a href="${to}">${SITE}${to}</a>.</p></body></html>\n`);
}

const day = new Date().toISOString().slice(0, 10);
const map = (urls) => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${SITE}${u}</loc><lastmod>${day}</lastmod></url>\n`).join('')}</urlset>\n`;
write('sitemap-pages.xml', map(pages.filter((p) => !SEO[p].noindex)));
write('sitemap-products.xml', map(['/products/']));
write('sitemap-news.xml', map(['/latest-news/']));
write('search-index.json', JSON.stringify(statics));
write('private/build.json', JSON.stringify({ organization: ORGANIZATION, seo, statics, linePages: LINES.map((l) => l.slug), reserved: [] }));
rmSync(join(ROOT, '.ssr'), { recursive: true, force: true });
console.log(`prerender: ${fixed.length} pages, ${templates.length} templates, ${Object.keys(stubs).length} stubs`);
