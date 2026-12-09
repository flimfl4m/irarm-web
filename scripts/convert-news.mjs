// Phase 3: recovered/news/*.json -> content/news/<slug>.json (fields) and <slug>.md (body, news Markdown profile).
// Each body is rendered back with private/lib/Markdown.php and must give the same text and the same links as the
// recovered HTML. Run by hand after `npm run assets -- --news` has written the pictures; the output is committed.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { load } from 'cheerio';
const SRC = '/home/rebuildly/data/sites/irarm.com/recovered/news/';
const ROOT = new URL('..', import.meta.url).pathname;
const OUT = `${ROOT}content/news/`;
const PICS = JSON.parse(fs.readFileSync(`${ROOT}content/news/pictures.json`));
const plan = fs.readFileSync(`${ROOT}docs/build_plan.md`, 'utf8');
const posts = [...plan.slice(plan.indexOf('## Appendix D')).matchAll(/^\| (blog|latest-news) \| `([a-z0-9-]+)` \| (.+?) \| (\w+ \d+, \d{4}) \| (A\d+) \|/gm)].map((m) => ({ section: m[1], slug: m[2], title: m[3], date: m[4], cover: m[5] }));
const pack = fs.readFileSync('/home/rebuildly/data/sites/irarm.com/content_information.md', 'utf8');

const OEM = ['thruvision-640-9-kit', 'irarm-truvision-640', 'irarm-thruvision-1280', 'irarm-thruvision-1280-pro-max', 'irarm-swir-640-pro', 'lwir-640-pro', 'cmos-1280', 'dual-fusion-camera', 'analog-vtx'];
const PRODUCTS = new Set(fs.readdirSync(`${ROOT}content/catalog/products`).map((f) => f.slice(0, -5)));
/** Links to dead or old addresses go where Appendix C sends them; everything else stays. */
function href(h) {
  h = (h ?? '').trim().replace(/^https?:\/\/(www\.)?irarm\.com/, '') || '/';
  if (!h.startsWith('/')) return h.replace(/^http:/, 'https:');
  const [, path, rest] = h.match(/^([^?#]*)(.*)$/); const p = path.endsWith('/') ? path : `${path}/`; const s = p.slice(1, -1);
  if (PRODUCTS.has(s)) return `/product/${s}/`;
  if (OEM.includes(s)) return '/components-oem/';
  if (s === 'shop') return '/products/';
  return p + rest;
}
const esc = (t) => t.replace(/([\\*[\]|])/g, '\\$1');
const ws = (t) => t.replace(/[\s\u00a0]+/g, ' ');
const notes = [];
function inline($, nodes, where, st = {}) {
  let s = '';
  for (const n of nodes) {
    if (n.type === 'text') { s += esc(st.keepBreaks ? n.data.replace(/\u00a0/g, ' ') : ws(n.data)); continue; }
    if (n.type !== 'tag') continue;
    if (n.name === 'br') { s += '\n'; continue; }
    const inner = inline($, n.children, where, st);
    if (!inner.trim()) { s += inner; continue; }
    const wrap = (m) => inner.split('\n').map((l) => l.replace(/^(\s*)(.*?)(\s*)$/s, (_, a, b, c) => (b ? `${a}${m}${b}${m}${c}` : a + c))).join('\n');
    if (n.name === 'a') { const h = $(n).attr('href'); s += h && !h.startsWith('#') ? inner.replace(/^(\s*)(.*?)(\s*)$/s, (_, a, b, c) => `${a}[${b.replace(/\\([[\]])/g, '$1')}](${href(h)})${c}`) : inner; }
    else if (/^(strong|b)$/.test(n.name)) s += st.bold ? inner : wrap('**').replace(/\*\*\*\*/g, '');
    else if (/^(em|i)$/.test(n.name)) s += wrap('*');
    else if (n.name === 'sup' && /^(nd|st|rd|th)$/.test(inner.trim())) s += inner;
    else s += inner;
  }
  return s;
}
const tidy = (s) => s.split('\n').map((l) => l.replace(/[ \t]+/g, ' ').trim()).filter(Boolean).join('\n').replace(/\*\*( ?)\*\*/g, '$1').replace(/(?<!\*)\*( ?)\*(?!\*)/g, '$1');
const BLOCK = /^(p|div|section|h[1-6]|ul|ol|dl|table|figure|blockquote|img|iframe|hr|article|aside)$/;
function blocks($, root, post, out, pics) {
  let run = [];
  const flush = () => { const t = tidy(inline($, run, post.slug, { keepBreaks: true })); run = []; for (const l of t.split('\n')) if (l) out.push(/^\*\*[^*]+\*\*$/.test(l) ? `## ${l.slice(2, -2)}` : l); };
  const picture = (el) => { const p = pics.shift(); if (!p?.out) { notes.push(`${post.slug}: picture not recovered (${p?.url ?? 'no address'})`); return; } const alt = ($(el).attr('alt') ?? '').replace(/[[\]\n]/g, ' ').trim(); out.push(`![${alt}](${p.out.path}){${p.out.width}×${p.out.height}}`); };
  for (const n of $(root).contents().toArray()) {
    if (n.type === 'text') { run.push(n); continue; }
    if (n.type !== 'tag') continue;
    const hasBlock = $(n).find('p,div,img,figure,iframe,ul,ol,h2,h3').length > 0;
    if (!BLOCK.test(n.name) && !hasBlock) { run.push(n); continue; }
    flush();
    const txt = (st) => tidy(inline($, n.children, post.slug, st));
    if (/^h[1-6]$/.test(n.name)) { const t = txt({ bold: true }).replace(/\n/g, ' '); if (t) out.push(`${n.name <= 'h2' ? '##' : '###'} ${t}`); $(n).find('img').each((_, e) => picture(e)); }
    else if (n.name === 'img') picture(n);
    else if (n.name === 'hr') out.push('---');
    else if (n.name === 'iframe') { const id = ($(n).attr('src') || $(n).attr('data-src') || '').match(/embed\/([\w-]+)/)?.[1] ?? post.video; if (id) { out.push(`[Watch the video on YouTube](https://www.youtube.com/watch?v=${id})`); notes.push(`${post.slug}: the embedded YouTube video is a link (the site loads nothing from third parties)`); } }
    else if (n.name === 'ul' || n.name === 'ol') out.push($(n).children('li').toArray().map((li, i) => `${n.name === 'ul' ? '-' : `${i + 1}.`} ${tidy(inline($, li.children, post.slug)).replace(/\n/g, ' ')}`).join('\n'));
    else if (n.name === 'dl') { const rows = []; $(n).children('dt').each((_, dt) => rows.push(`- **${tidy(inline($, dt.children, post.slug))}** ${tidy(inline($, $(dt).next('dd').contents().toArray(), post.slug))}`)); out.push(rows.join('\n')); }
    else if (n.name === 'table') { const rows = $(n).find('tr').toArray().map((tr) => $(tr).children('td,th').toArray().map((c) => tidy(inline($, c.children, post.slug, { bold: c.name === 'th' })).replace(/\n/g, ' '))); out.push([rows[0], rows[0].map(() => '---'), ...rows.slice(1)].map((r) => `| ${r.join(' | ')} |`).join('\n')); }
    else if (n.name === 'blockquote') out.push(txt().split('\n').map((l) => `> ${l}`).join('\n'));
    else if (n.name === 'p' && !hasBlock) { const t = txt(); if (t) out.push(/^\*\*[^*\n]+\*\*$/.test(t) && t.length < 90 ? `## ${t.slice(2, -2)}` : t); }
    else if (n.name === 'figure') { $(n).children('table').each((_, t) => blocks($, $('<div>').append($(t).clone()), post, out, pics)); $(n).find('img').each((_, e) => picture(e)); $(n).find('iframe').each((_, e) => blocks($, $(e).parent(), post, out, pics)); const cap = $(n).find('figcaption'); if (cap.text().trim()) out.push(`*${tidy(inline($, cap.contents().toArray(), post.slug)).replace(/\n/g, ' ').replace(/\*/g, '')}*`); }
    else if ($(n).children('span').length > 1 && $(n).children().length === $(n).children('span').length) out.push($(n).children('span').toArray().map((e) => `- ${tidy(inline($, e.children, post.slug))}`).join('\n'));
    else blocks($, n, post, out, pics);
  }
  flush();
}
const norm = (t) => t.replace(/[\s\u00a0]+/g, '').replace(/WatchthevideoonYouTube/g, '');
for (const post of posts) {
  const r = JSON.parse(fs.readFileSync(`${SRC}${post.slug}.json`)); const $ = load(r.html, null, false);
  post.video = r.videos[0]?.match(/embed\/([\w-]+)/)?.[1];
  const pics = r.pictures.map((p) => ({ ...p, out: PICS[post.slug]?.[p.url] ?? null }));
  const out = []; blocks($, $.root(), post, out, pics);
  if (/^## /.test(out[0]) && norm(out[0].slice(3)) === norm(post.title)) out.shift();
  // Steps typed as separate "1.", "2." paragraphs are one list.
  for (let i = out.length - 1; i > 0; i--) if (/^\d+\. [^\n]*$/.test(out[i]) && /^\d+\. [^\n]*$/.test(out[i - 1]) && Number(out[i].split('.')[0]) === Number(out[i - 1].split('.')[0]) + 1) out.splice(i - 1, 2, `${out[i - 1]}\n${out[i]}`);
    else if (/^\d+\. /.test(out[i]) && /^\d+\. [^\n]*$/.test(out[i - 1]) && Number(out[i].split('.')[0]) === Number(out[i - 1].split('.')[0]) + 1) out.splice(i - 1, 2, `${out[i - 1]}\n${out[i]}`);
  const body = out.join('\n\n') + '\n';
  const related = [...new Set([...body.matchAll(/\(\/product\/([a-z0-9_-]+)\//g)].map((m) => m[1]))].filter((s) => PRODUCTS.has(s)).slice(0, 3);
  const html = execFileSync('php', ['-r', 'require $argv[1]; echo Markdown::news(stream_get_contents(STDIN));', `${ROOT}public/private/lib/Markdown.php`], { input: body, encoding: 'utf8' });
  const back = load(html, null, false); const a = norm($.root().text()), b = norm(back.root().text());
  if (a !== b && !a.endsWith(b)) { let i = 0; while (a[i] === b[i]) i++; notes.push(`${post.slug}: text differs near "${a.slice(Math.max(0, i - 20), i + 40)}" / "${b.slice(Math.max(0, i - 20), i + 40)}"`); }
  const la = $('a[href]').toArray().map((e) => $(e).attr('href')).filter((h) => !h.startsWith('#')).map(href).sort().join(' '); const lb = back('a').toArray().map((e) => back(e).attr('href')).filter((h) => !/youtube\.com\/watch/.test(h)).sort().join(' ');
  if (la !== lb) notes.push(`${post.slug}: links differ\n    live: ${la}\n    here: ${lb}`);
  const ex = pack.match(new RegExp(`\\(/${post.section}/${post.slug}/\\)\\s+\\w+ \\d+, \\d{4}\\s+(.+)`))?.[1]?.trim() ?? r.description;
  const excerpt = ex.length > 280 ? ex.slice(0, 280).replace(/\s\S*$/, '…') : /[.!?…]$/.test(ex) ? ex : ex.replace(/[,\s]+$/, '') + '…';
  const d = new Date(`${post.date} 09:00 UTC`); const when = r.published?.slice(0, 10) === d.toISOString().slice(0, 10) ? r.published.slice(0, 19).replace('T', ' ') : d.toISOString().slice(0, 19).replace('T', ' ');
  fs.writeFileSync(`${OUT}${post.slug}.json`, JSON.stringify({ section: post.section, slug: post.slug, title: post.title, published_at: when, excerpt, meta_description: (r.description || '').replace(/\[year\]'s /g, '').replace(/ ?-? ?\[year\]/g, '') || null, cover: post.cover, cover_alt: PICS[post.slug]?.cover_alt ?? '', related }, null, 2) + '\n');
  fs.writeFileSync(`${OUT}${post.slug}.md`, body);
  console.log(post.slug, body.length, 'bytes', (body.match(/^!\[/gm) ?? []).length, 'pictures of', r.pictures.length);
}
fs.writeFileSync(`${ROOT}content/IMPORT-NOTES.md`, `# News import notes\n\nWritten by \`scripts/convert-news.mjs\`. Links to dead addresses were pointed at their new home (old product addresses to \`/product/…/\`, old core pages to \`/components-oem/\`, \`/shop/\` to \`/products/\`). A paragraph that was only bold text became a heading. Everything else is the recovered text.\n\n${notes.map((n) => `- ${n}`).join('\n') || 'Nothing else to note.'}\n`);
console.log(notes.join('\n'));
