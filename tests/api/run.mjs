// npm run check:api (after npm run preview): build plan section 14, against the harness and its database. It empties the test tables
// first and puts the database back at the end. Mail is read from qa/mail/capture.eml; nothing is ever sent.
import { spawnSync } from 'node:child_process';
import { existsSync, globSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { BASE, ROOT, sh, sql, waitFor } from '../../scripts/lib/docker.mjs';

let n = 0, bad = 0;
const ok = (what, pass, got = '') => { n++; if (!pass) { bad++; console.error(`FAIL ${what}`, typeof got === 'string' ? got : JSON.stringify(got).slice(0, 400)); } };
const D = join(ROOT, 'dist'), MAIL = join(ROOT, 'qa/mail/capture.eml'), CV = join(ROOT, '.preview-uploads/cv');
const page = (p) => (existsSync(join(D, p)) ? readFileSync(join(D, p), 'utf8') : null);
const req = async (path, init = {}) => { const r = await fetch(BASE + path, { redirect: 'manual', ...init }); const text = await r.text(); let j = null; try { j = JSON.parse(text); } catch { /* not JSON */ } return { s: r.status, j, text, h: r.headers }; };
const json = (path, data, headers = {}) => req(path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(data) });
const form = (o) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) if (v?.blob) f.set(k, new Blob([v.blob], { type: v.type ?? 'application/octet-stream' }), v.name); else f.set(k, v); return f; };
const count = (t, w = '1') => Number(sql(`SELECT COUNT(*) FROM ${t} WHERE ${w}`));
const free = () => sql('DELETE FROM rate_limits');
const cvs = () => (existsSync(CV) ? readdirSync(CV).filter((f) => /^[a-f0-9]{32}\./.test(f)) : []);
const mails = () => (existsSync(MAIL) ? readFileSync(MAIL, 'utf8').split('----- irarm-captured-message -----\n').slice(1) : []);
const decode = (m) => m.replace(/=\r?\n/g, '').replace(/(=[0-9A-F]{2})+/g, (x) => Buffer.from(x.replaceAll('=', ''), 'hex').toString('utf8'));
const E = '/api/enquiry.php';
const base = { name: 'Test Person', email: 'visitor@example.com', _elapsed: 9000, page: '/contact/' };
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n');

sql('DELETE FROM enquiries; DELETE FROM newsletter_subscribers; DELETE FROM admin_sessions; DELETE FROM admin_users; DELETE FROM audit_log; DELETE FROM rate_limits;');
rmSync(MAIL, { force: true });

// ---------- 1. health ----------
let r = await req('/api/health.php');
ok('health', r.s === 200 && JSON.stringify(Object.keys(r.j)) === '["ok","php","db"]' && r.j.ok === true && r.j.db === true, r);
sh('docker', ['stop', '-t', '5', 'irarm-db'], { quiet: true });
r = await req('/api/health.php');
ok('health without a database', r.s === 500 && r.j?.ok === false && r.j?.db === false, r);
r = await req('/api/catalog.php');
ok('an endpoint without a database says server_error only', r.s === 500 && r.text === '{"ok":false,"error":"server_error"}', r.text);
sh('docker', ['start', 'irarm-db'], { quiet: true });
await waitFor(`${BASE}/api/health.php`);

// ---------- 2. forms ----------
r = await req(E); ok('GET enquiry', r.s === 405 && r.h.get('allow') === 'POST', r);
const FORMS = {
  pricing: [{ product: 'hawk-640-50', phone: '+1 602 000 0000', message: 'How much?' }, [], '[irARM] Pricing request: Hawk 640-50 — Test Person'],
  contact: [{ subject: 'A question', message: 'Hello there, a longer message: × µ Роза' }, ['subject', 'message'], '[irARM] Contact message: A question — Test Person'],
  support: [{ topic: 'manual', serial: 'AB-123', product: 'hawk-640-50' }, ['topic'], null],
};
for (const [f, [extra, required, subject]] of Object.entries(FORMS)) {
  for (const kind of ['json', 'urlencoded', 'multipart']) {
    free();
    const before = count('enquiries'), had = mails().length, data = { form: f, ...base, ...extra };
    r = kind === 'json' ? await json(E, data) : await req(E, { method: 'POST', body: kind === 'multipart' ? form(data) : new URLSearchParams(data) });
    ok(`${f} ${kind}`, r.s === 200 && r.j.ok === true && count('enquiries') === before + 1 && count('enquiries', `form='${f}' AND mail_sent=1`) > 0, r);
    const m = mails();
    ok(`${f} ${kind} mail`, m.length === had + 1);
    if (kind === 'json') {
      const t = m.at(-1), head = t.split(/\r?\n\r?\n/)[0];
      const raw = /^Subject: ([\s\S]*?)\r?\n(?![ \t])/m.exec(head)[1].replace(/\r?\n[ \t]+/g, ' ').replace(/\?= =\?/g, '?==?');
      const subj = raw.replace(/=\?UTF-8\?([BQ])\?([^?]*)\?=/gi, (_, e, x) => (e.toUpperCase() === 'B' ? Buffer.from(x, 'base64').toString('utf8') : decode(x.replaceAll('_', ' '))));
      ok(`${f} headers`, /^To: test@example\.com/m.test(head) && /^From: "?irARM"? <website@irarm\.com>/m.test(head) && /^Reply-To: .*visitor@example\.com/m.test(head) && /X-Sendmail-Args: .*-fwebsite@irarm\.com/.test(head), head);
      if (subject) ok(`${f} subject`, subj === subject, subj);
      ok(`${f} body`, decode(t).includes('visitor@example.com') && (!extra.message || decode(t).includes(extra.message)), decode(t));
    }
  }
  for (const k of ['name', 'email', ...required]) { const d = { form: f, ...base, ...extra }; delete d[k]; r = await json(E, d); ok(`${f} without ${k}`, r.s === 422 && r.j.errors[k] === 'required', r); }
}
free();
const c = { form: 'contact', ...base, ...FORMS.contact[0] };
let rows = count('enquiries'), sent = mails().length;
r = await json(E, { ...c, website: 'http://spam.example' }); ok('honeypot', r.s === 200 && count('enquiries') === rows && mails().length === sent, r);
r = await json(E, { ...c, _elapsed: 500 }); ok('too fast', r.s === 422 && r.j.errors._form === 'too_fast', r);
for (const [k, v] of [['name', 'A\r\nBcc: x@example.com'], ['subject', 'A\nBcc: x'], ['email', 'a@b.co\nBcc: x@example.com'], ['email', 'nope']]) { r = await json(E, { ...c, [k]: v }); ok(`bad ${k}`, r.s === 422 && !!r.j.errors[k], r); }
r = await json(E, c, { Origin: 'https://evil.example' }); ok('foreign origin', r.s === 403, r);
r = await json(E, c, { Origin: BASE }); ok('own origin', r.s === 200, r);
r = await json(E, { ...c, message: 'x'.repeat(70000) }); ok('large body', r.s === 413, r);
r = await json(E, { ...c, form: 'nope' }); ok('unknown form', r.s === 422, r);
{ const { form: _f, ...d } = c; r = await json(E, d); ok('no form means contact', r.s === 200, r); }
free();
for (let i = 1; i <= 9; i++) { r = await json(E, c); if (i === 8) ok('8th post', r.s === 200, r); }
ok('9th post in 15 minutes', r.s === 429, r);
free();

// ---------- 3. careers ----------
const job = { form: 'careers', ...base, _elapsed: '9000', phone: '0888 123 456', position: 'cpp', message: 'I would like to work with you.' };
const apply = (cv, extra = {}) => req(E, { method: 'POST', body: form({ ...job, ...extra, ...(cv ? { cv } : {}) }) });
let files = cvs().length;
r = await apply({ blob: PDF, name: '../../My CV <x>.pdf', type: 'application/pdf' });
ok('application with a PDF', r.s === 200 && cvs().length === files + 1 && count('enquiry_files') === 1, r);
ok('the mail attaches nothing', /CV attached to this application in the website admin/.test(decode(mails().at(-1))) && !/multipart|base64/i.test(mails().at(-1).split(/\r?\n\r?\n/)[0].replace(/^Subject.*$/m, '')));
const cvName = sql('SELECT stored_name FROM enquiry_files LIMIT 1'), cvId = sql('SELECT id FROM enquiry_files LIMIT 1');
files = cvs().length; rows = count('enquiries');
for (const [what, cv] of [['no CV', null], ['PHP as PDF', { blob: '<?php echo 1;', name: 'a.pdf', type: 'application/pdf' }], ['an .exe', { blob: Buffer.concat([Buffer.from('MZ'), Buffer.alloc(400)]), name: 'a.exe' }], ['11 MB', { blob: Buffer.concat([PDF, Buffer.alloc(11 * 1048576)]), name: 'a.pdf', type: 'application/pdf' }]]) { r = await apply(cv); ok(`careers: ${what}`, [413, 422].includes(r.s), r); }
ok('nothing stored for refused files', cvs().length === files && count('enquiries') === rows);
r = await json(E, { ...job }); ok('careers needs multipart', r.s === 422 || r.s === 415, r);
free();

// ---------- 4. Deploy's dry run ----------
const deploy = JSON.parse(readFileSync(join(ROOT, '.rebuildly.json'), 'utf8')).forms[0];
rows = count('enquiries'); sent = mails().length;
r = await json(`${deploy.path}?dry_run=1`, { ...deploy.fields, dry_run: true }, { 'X-Rebuildly-Dry-Run': '1' });
ok('dry run', r.s === 200 && r.j.ok === true && r.j.dry_run === true && count('enquiries') === rows && mails().length === sent && count('rate_limits') === 0, r);
r = await json(`${deploy.path}?dry_run=1`, { ...deploy.fields, dry_run: true }); ok('the query alone is a normal request', r.s === 422 && r.j.errors?._form === 'too_fast', r);

// newsletter
free();
const N = '/api/newsletter.php', sub = { email: 'reader@example.com', consent: true, _elapsed: 9000 };
r = await json(N, { ...sub, consent: false }); ok('newsletter needs consent', r.s === 422 && !!r.j.errors.consent, r);
r = await json(N, sub); ok('subscribe', r.s === 200 && count('newsletter_subscribers') === 1, r);
sent = mails().length; const first = r.text;
r = await json(N, sub); ok('subscribing twice answers the same and mails nothing', r.s === 200 && r.text === first && mails().length === sent, r);
const token = /newsletter\.php\?u=([a-f0-9]+)/.exec(decode(mails().at(-1)))?.[1];
r = await req(`${N}?u=${token}`); ok('unsubscribe', r.s === 303 && r.h.get('location')?.endsWith('/contact/?unsubscribed=1') && count('newsletter_subscribers', "status='unsubscribed'") === 1, r);

// ---------- 5. reading ----------
r = await req('/api/catalog.php'); ok('catalog', r.s === 200 && r.j.lines.length === 4 && r.j.lines.reduce((a, l) => a + l.count, 0) === 23, r.text.slice(0, 200));
let tag = r.h.get('etag'); r = await req('/api/catalog.php', { headers: { 'If-None-Match': tag } }); ok('catalog 304', r.s === 304, r);
r = await req('/api/catalog.php?line=hawk-thermal-scope-line'); ok('one line', r.s === 200 && r.text.includes('hawk-320-75') && !r.text.includes('lrf-1800'));
r = await req('/api/product.php?slug=hawk-640-50'); ok('product', r.s === 200 && r.j.product.name === 'Hawk 640-50' && r.j.detailsHtml.includes('Specifications'), r);
for (const [p, s] of [['product.php?slug=nope', 404], ['product.php?slug=../x', 400], ['product.php', 400], ['post.php?section=blog&slug=nope', 404], ['post.php?section=zzz&slug=a', 400], ['post.php?slug=A%20B', 400], ['nope.php', 404]]) { r = await req(`/api/${p}`); ok(p, r.s === s, r); }
r = await req('/api/news.php?limit=3'); ok('news', r.s === 200 && r.j.posts.length === 3, r.text.slice(0, 200));
tag = r.h.get('etag'); r = await req('/api/news.php?limit=3', { headers: { 'If-None-Match': tag } }); ok('news 304', r.s === 304);
r = await req('/api/post.php?section=blog&slug=irarm-hemus-2026'); ok('post', r.s === 200 && r.j.bodyHtml.includes('Plovdiv'));

// ---------- 6. admin: setup, sign-in, rights ----------
class Admin {
  constructor() { this.cookie = ''; this.csrf = ''; }
  async go(path, init = {}) { const x = await req(`/api/admin/${path}`, { ...init, headers: { ...(this.cookie ? { Cookie: this.cookie } : {}), ...(init.headers ?? {}) } }); const set = x.h.get('set-cookie'); if (set) { this.raw = set; this.cookie = set.split(';')[0]; } return x; }
  get(p) { return this.go(p); }
  async post(p, d, h = {}) { const f = d instanceof FormData; const x = await this.go(p, { method: 'POST', headers: { Origin: BASE, 'X-CSRF-Token': this.csrf, ...(f ? {} : { 'Content-Type': 'application/json' }), ...h }, body: f ? d : JSON.stringify(d) }); if (x.j?.csrf) this.csrf = x.j.csrf; return x; }
  login(email, password) { return this.post('session.php', { action: 'login', email, password }); }
}
const A = new Admin(), PW = 'correct horse battery';
r = await A.get('session.php'); ok('setup is needed', r.j.setupRequired === true && r.j.user === null, r);
const tokenFile = join(D, 'private/state/setup-token.txt');
r = await A.post('setup.php', { token: 'f'.repeat(64), name: 'Owner', email: 'owner@example.com', password: PW }); ok('setup with a wrong code', r.s === 422 && r.j.errors.token === 'invalid_token', r);
r = await A.post('setup.php', { token: readFileSync(tokenFile, 'utf8').trim(), name: 'Owner', email: 'owner@example.com', password: 'short' }); ok('setup with a short password', r.s === 422 && !!r.j.errors.password, r);
r = await A.post('setup.php', { token: readFileSync(tokenFile, 'utf8').trim(), name: 'Owner', email: 'owner@example.com', password: PW }); ok('setup', r.s === 200 && r.j.user.role === 'owner' && !existsSync(tokenFile), r);
ok('the cookie', /^irarm_admin=/.test(A.raw) && /HttpOnly/i.test(A.raw) && /SameSite=Strict/i.test(A.raw) && /path=\/api\/admin\//i.test(A.raw), A.raw);
r = await new Admin().post('setup.php', { token: 'x', name: 'Two', email: 'two@example.com', password: PW }); ok('setup never works again', r.s === 409, r);
for (const p of ['products.php', 'posts.php', 'categories.php', 'enquiries.php', 'dashboard.php', 'users.php', 'settings.php', 'subscribers.php', 'audit.php', `enquiry-file.php?id=${cvId}`]) { r = await new Admin().get(p); ok(`${p} without a cookie`, r.s === 401, r); }
r = await A.post('publish.php', {}, { 'X-CSRF-Token': 'wrong' }); ok('wrong CSRF token', r.s === 403 && r.j.error === 'csrf', r);
r = await A.post('publish.php', {}, { Origin: 'https://evil.example' }); ok('foreign origin in the admin', r.s === 403, r);
r = await A.go('publish.php', { method: 'POST', headers: { 'X-CSRF-Token': A.csrf } }); ok('no origin in the admin', r.s === 403, r);
r = await A.post('users.php', { action: 'create', name: 'Editor', email: 'editor@example.com', role: 'editor', password: PW }); ok('add an editor', r.s === 200, r);
const ed = new Admin();
r = await ed.login('editor@example.com', PW); ok('editor signs in', r.s === 200 && r.j.user.must_change_password === true, r);
r = await ed.get('products.php'); ok('a temporary password must be changed first', r.s === 403 && r.j.error === 'must_change_password', r);
r = await ed.post('password.php', { action: 'change', current: PW, password: `${PW} two` }); ok('change password', r.s === 200, r);
for (const p of ['users.php', 'settings.php', 'subscribers.php']) { r = await ed.get(p); ok(`editor: ${p}`, r.s === 403, r); }
r = await A.post('users.php', { action: 'role', id: Number(sql("SELECT id FROM admin_users WHERE role='owner'")), role: 'editor' }); ok('the last owner stays', r.s === 409 && r.j.error === 'last_owner', r);
free();
for (let i = 1; i <= 6; i++) r = await new Admin().login('editor@example.com', 'wrong password!!');
ok('wrong password', r.s === 401 && r.j.error === 'login_failed', r);
r = await new Admin().login('editor@example.com', `${PW} two`); ok('locked after too many tries', r.s === 401, r);
free();
sent = mails().length;
r = await new Admin().post('password.php', { action: 'forgot', email: 'nobody@example.com' }); const same = r.text; ok('forgot, unknown address', r.s === 200 && mails().length === sent, r);
r = await new Admin().post('password.php', { action: 'forgot', email: 'editor@example.com' }); ok('forgot', r.text === same && mails().length === sent + 1, r);
const reset = /#\/reset\/([a-f0-9]{64})/.exec(decode(mails().at(-1)))?.[1];
r = await new Admin().post('password.php', { action: 'reset', token: reset, password: `${PW} three` }); ok('reset', r.s === 200, r);
r = await ed.get('products.php'); ok('a reset ends the sessions', r.s === 401, r);
r = await new Admin().post('password.php', { action: 'reset', token: reset, password: `${PW} four` }); ok('a reset link works once', r.s === 422, r);
await ed.login('editor@example.com', `${PW} three`);
sql("UPDATE admin_sessions SET last_seen_at = NOW() - INTERVAL 31 MINUTE WHERE user_id = (SELECT id FROM admin_users WHERE email='editor@example.com')");
r = await ed.get('products.php'); ok('30 idle minutes end a session', r.s === 401, r);
r = await ed.login('editor@example.com', `${PW} three`); ok('signs in again', r.s === 200, r);

// the CV
r = await A.get(`enquiry-file.php?id=${cvId}`); ok('an admin downloads the CV', r.s === 200 && r.text.startsWith('%PDF-') && /^attachment/.test(r.h.get('content-disposition')) && r.h.get('x-content-type-options') === 'nosniff', r);
r = await A.get(`enquiries.php?form=careers`); ok('the application is in the inbox', r.j.items.length === 1 && r.j.items[0].about === 'Software Engineer/Architect C++', r);
const eid = r.j.items[0].id;
r = await A.post('enquiries.php', { action: 'handled', id: eid }); ok('mark handled', r.s === 200 && r.j.enquiry.status === 'handled' && r.j.enquiry.handled_by === 'Owner', r);
sql(`INSERT INTO enquiries (form, name, email, message, created_at) VALUES ('contact', '=HYPERLINK(1)', 'f@example.com', '@x', NOW())`);
r = await A.get('enquiries.php?export=csv&status=all'); ok('CSV export defuses formulas', r.s === 200 && r.text.includes("'=HYPERLINK(1)") && r.text.includes("'@x") && /text\/csv/.test(r.h.get('content-type')), r.text.slice(0, 300));
sql(`UPDATE enquiries SET created_at = NOW() - INTERVAL 13 MONTH WHERE id = ${eid}; UPDATE settings SET value = '' WHERE name = 'enquiry_purged_on'`);
await A.get('enquiries.php'); ok('old applications are purged with their CV', count('enquiries', `id=${eid}`) === 0 && !existsSync(join(CV, cvName)));
r = await A.post('settings.php', { action: 'save', enquiry_retention_months: 0, careers_retention_months: 12 }); ok('retention must be a sensible number', r.s === 422, r);
r = await A.get('dashboard.php'); ok('dashboard', r.j.products.published === 23 && r.j.posts.published === 18 && r.j.publisher.writable && r.j.server.gd, r);

// ---------- 7 and 8. life cycles, with a hostile name ----------
const EVIL = `<img src=x onerror=alert(1)>"'</script>`;
const jpg = await sharp({ create: { width: 2000, height: 1200, channels: 3, background: '#456' } }).jpeg().toBuffer();
const lists = () => ['products/index.html', 'components-oem/index.html', 'sitemap-products.xml', 'search-index.json'].map(page);
r = await ed.post('products.php', { action: 'create', name: 'Api Test One', category_id: Number(sql("SELECT id FROM categories WHERE slug='components-oem'")) }); ok('create a product', r.s === 200, r);
const pid = r.j.id;
let p = (await ed.get(`products.php?id=${pid}`)).j.product;
ok('a draft is not public', p.status === 'draft' && page('product/api-test-one/index.html') === null && (await req('/api/product.php?slug=api-test-one')).s === 404);
r = await ed.post('products.php', { action: 'publish', id: pid }); ok('publishing needs a summary', r.s === 422 && r.j.errors.summary === 'required', r);
r = await ed.post('products.php', { action: 'save', ...p, name: EVIL, summary: `Summary ${EVIL}`, description_md: EVIL, schematic_model: 'hawk', schematic_variant: '50', schematic_labels: { objective: EVIL }, specs: [{ title: EVIL, rows: [[EVIL, EVIL]] }, { title: 'L', list: [EVIL] }], tables: [{ title: EVIL, columns: ['A', EVIL], rows: [['1', EVIL]] }], size_text: '1 × 2 mm', weight_g: '99' });
ok('save', r.s === 200 && r.j.product.slug === 'api-test-one' && r.j.product.revision === p.revision + 1, r);
r = await ed.post('products.php', { action: 'save', ...p, summary: 'stale' }); ok('a stale save is refused', r.s === 409 && r.j.error === 'conflict', r);
r = await ed.post('products.php', { action: 'publish', id: pid }); ok('publish', r.s === 200 && r.j.publish.ok, r);
p = r.j.product;
let html = page('product/api-test-one/index.html') ?? '';
ok('its page', html.includes('<title>irARM &lt;img') && html.includes('"@type":"Product"') && html.includes('id="page-data"') && !html.includes('<img src=x') && !/<\/script><\/|'<\/script>"/.test(html), html.slice(0, 600));
ok('it is in every list', lists().every((t) => t.includes('api-test-one')) && !lists().some((t, i) => i < 3 && t.includes('<img src=x')));
ok('every JSON block of the page parses', [...html.matchAll(/<script[^>]*json"[^>]*>(.*?)<\/script>/gs)].every((m) => { try { JSON.parse(m[1]); return true; } catch { return false; } }));
r = await ed.post('products.php', { action: 'save', ...p, slug: 'api-test-two', name: 'Api Test Two' }); ok('rename', r.s === 200 && page('product/api-test-one/index.html') === null && !existsSync(join(D, 'product/api-test-one')) && (page('product/api-test-two/index.html') ?? '').includes('Api Test Two'), r);
p = r.j.product;
r = await req('/api/product.php?slug=api-test-one'); ok('the old address points to the new one', r.j.redirect === 'api-test-two', r);
for (const [slug, code] of [['x-template', 'slug_reserved'], ['hawk-640-50', 'slug_taken'], ['Bad Slug', 'invalid_slug'], ['../x', 'invalid_slug']]) { r = await ed.post('products.php', { action: 'save', ...p, slug }); ok(`slug ${slug}`, r.s === 422 && r.j.errors.slug === code, r); }

// 9. uploads
const img = (blob, name, type, rev = p.revision) => ed.post('product-images.php', form({ action: 'upload', id: String(pid), revision: String(rev), alt: 'A picture', image: { blob, name, type } }));
r = await img(jpg, 'a.jpg', 'image/jpeg'); ok('a JPEG becomes three WebP sizes and a preview', r.s === 200 && JSON.stringify(r.j.images[0].widths) === '[480,960,1600]' && globSync(`${ROOT}/.preview-uploads/products/${pid}/*`).filter((f) => /\.(480|960|1600)\.webp$|\.og\.jpg$/.test(f)).length === 4, r);
p.revision = r.j.revision;
ok('the picture is on the page', (page('product/api-test-two/index.html') ?? '').includes(r.j.images[0].path_base));
const had = globSync(`${ROOT}/.preview-uploads/**/*`).length;
for (const [w, b, name, type] of [['PHP as .jpg', '<?php phpinfo();', 'a.jpg', 'image/jpeg'], ['SVG', '<svg xmlns="http://www.w3.org/2000/svg"/>', 'a.svg', 'image/svg+xml'], ['9 MB', Buffer.concat([jpg, Buffer.alloc(9 * 1048576)]), 'a.jpg', 'image/jpeg']]) { r = await img(b, name, type); ok(`image: ${w}`, r.s === 422 || r.s === 413, r); }
const doc = (blob) => ed.post('product-documents.php', form({ action: 'upload', id: String(pid), revision: String(p.revision), title: 'Data sheet', kind: 'specification', document: { blob, name: 'a.pdf', type: 'application/pdf' } }));
r = await doc('not a pdf'); ok('a non-PDF named .pdf', r.s === 422 && r.j.errors.document === 'invalid_pdf', r);
ok('refused files leave nothing behind', globSync(`${ROOT}/.preview-uploads/**/*`).length === had);
r = await doc(PDF); ok('a PDF', r.s === 200 && /^\/uploads\/docs\/[a-f0-9]{16}-data-sheet\.pdf$/.test(r.j.documents[0].file_path), r);
r = await ed.post('products.php', { action: 'duplicate', id: pid }); ok('duplicate', r.s === 200, r);
const copy = r.j.id;
r = await ed.get(`products.php?id=${copy}`); ok('the copy is a draft with its own files', r.j.product.status === 'draft' && r.j.product.images[0].path_base.startsWith(`/uploads/products/${copy}/`) && r.j.product.documents.length === 1, r);
r = await ed.post('products.php', { action: 'trash', id: pid }); ok('trash', r.s === 200 && !existsSync(join(D, 'product/api-test-two')) && !lists().some((t) => t.includes('api-test-two')) && (await req('/api/product.php?slug=api-test-two')).s === 404, r);
r = await ed.post('products.php', { action: 'delete', id: pid }); ok('an editor can’t delete permanently', r.s === 403, r);
r = await ed.post('products.php', { action: 'restore', id: pid }); ok('restore', r.s === 200 && page('product/api-test-two/index.html') !== null, r);
for (const id of [pid, copy]) { await A.post('products.php', { action: 'trash', id }); r = await A.post('products.php', { action: 'delete', id }); ok('delete permanently, with the files', r.s === 200 && !existsSync(`${ROOT}/.preview-uploads/products/${id}`), r); }

r = await ed.post('posts.php', { action: 'create', title: 'Api Post One' }); const post = r.j.id;
let q = (await ed.get(`posts.php?id=${post}`)).j.post;
ok('a new post is a blog draft', q.section === 'blog' && q.status === 'draft' && page('blog/api-post-one/index.html') === null, q);
r = await ed.post('post-images.php', form({ action: 'body', id: String(post), alt: 'In [text]', image: { blob: jpg, name: 'b.jpg', type: 'image/jpeg' } })); const md = r.j?.markdown; ok('a picture for the text', r.s === 200 && /^!\[In \(text\)\]\(\/uploads\/news\/\d+\/[a-f0-9]{16}\.960\.webp\)\{960×576\}$/.test(md), r);
r = await ed.post('post-images.php', form({ action: 'cover', id: String(post), revision: String(q.revision), image: { blob: jpg, name: 'c.jpg', type: 'image/jpeg' } })); ok('a cover', r.s === 200 && r.j.cover.width === 1600, r);
q.revision = r.j.revision;
r = await ed.post('posts.php', { action: 'save', ...q, date: '2999-01-01' }); ok('no future dates', r.s === 422 && r.j.errors.date === 'future_date', r);
r = await ed.post('posts.php', { action: 'save', ...q, title: EVIL, excerpt: EVIL, body_md: `## ${EVIL}\n\n${md}`, cover_alt: EVIL }); ok('save the post', r.s === 200, r);
r = await ed.post('posts.php', { action: 'publish', id: post }); q = r.j.post; html = page('blog/api-post-one/index.html') ?? '';
ok('publish the post', r.s === 200 && html.includes('"@type":"Article"') && html.includes('960.webp" alt="In (text)" width="960"') && !html.includes('<img src=x'), html.slice(0, 300));
ok('the post is in every list', ['latest-news/index.html', 'sitemap-news.xml', 'search-index.json'].every((f) => page(f).includes('api-post-one')));
r = await ed.post('posts.php', { action: 'save', ...q, slug: 'api-post-two', title: 'Api Post Two' }); ok('move the post', page('blog/api-post-one/index.html') === null && page('blog/api-post-two/index.html') !== null, r);
r = await req('/api/post.php?section=blog&slug=api-post-one'); ok('its old address points to the new one', r.j.redirect === '/blog/api-post-two/', r);
await ed.post('posts.php', { action: 'trash', id: post }); ok('trash the post', !existsSync(join(D, 'blog/api-post-two')) && (await req('/api/post.php?section=blog&slug=api-post-two')).s === 404);
await ed.post('posts.php', { action: 'restore', id: post }); ok('restore the post', page('blog/api-post-two/index.html') !== null);
await A.post('posts.php', { action: 'trash', id: post }); r = await A.post('posts.php', { action: 'delete', id: post }); ok('delete the post with its pictures', r.s === 200 && !existsSync(`${ROOT}/.preview-uploads/news/${post}`), r);
r = await ed.post('categories.php', { action: 'create', name: 'Api Line' }); ok('add a line', r.s === 200, r); r = await ed.post('categories.php', { action: 'delete', id: r.j.id }); ok('delete an empty line', r.s === 200, r);
r = await ed.post('categories.php', { action: 'delete', id: 1 }); ok('a line with products stays', r.s === 409, r);
r = await ed.post('preview.php', { profile: 'news', markdown: `*a* ${EVIL}` }); ok('preview', r.j.html.startsWith('<p><em>a</em> &lt;img'), r);

// ---------- 10. publisher ----------
const bj = join(D, 'private/build.json'), keep = readFileSync(bj, 'utf8'), mark = () => readFileSync(join(D, 'private/state/published-build.txt'), 'utf8').trim();
writeFileSync(bj, keep.replace(/"id":\s*"[^"]+"/, '"id":"0000000000000000"')); await req('/api/news.php'); ok('a new build republishes', mark() === '0000000000000000', mark());
const half = JSON.parse(keep); half.id = '1111111111111111'; half.templates[Object.keys(half.templates)[0]] = 'x'; writeFileSync(bj, JSON.stringify(half)); await req('/api/news.php'); ok('a half-uploaded build does not', mark() === '0000000000000000', mark());
writeFileSync(bj, keep); await req('/api/news.php'); ok('back to the real build', mark() === JSON.parse(keep).id);
rmSync(join(D, 'product/lrf-1800/index.html')); r = await req('/api/health.php?deploy-check'); ok('the deploy check restores a missing page', r.j.ok && page('product/lrf-1800/index.html') !== null, r);
const ro = (m) => spawnSync('docker', ['exec', 'irarm-php', 'sh', '-c', m]);
ro('mv /app/dist/private/state /app/dist/private/state-x && touch /app/dist/private/state'); // root ignores file modes, so "not writable" is a file where the folder should be
r = await req('/api/catalog.php'); ok('without a writable folder the API still works', r.s === 200, r);
r = await A.post('publish.php', {}); ok('and the admin is told', r.s === 503 && r.j.ok === false, r);
ro('rm /app/dist/private/state && mv /app/dist/private/state-x /app/dist/private/state');
r = await A.post('publish.php', {}); ok('republish', r.s === 200, r);

// ---------- 11. closed doors ----------
for (const x of ['/private/config.php', '/private/lib/core.php', '/private/state/', '/private/state/published.json']) { r = await req(x); ok(x, r.s === 403, r); }
r = await A.post('session.php', { action: 'logout' }); ok('sign out', r.s === 200 && (await A.get('products.php')).s === 401, r);
const log = join(D, 'private/logs/php-error.log');
const odd = existsSync(log) ? readFileSync(log, 'utf8').split('\n').filter((l) => l && !/HY000|SQLSTATE|\[publish\]|\[honeypot\]|\[sync\]|\[health\]/.test(l)) : [];
ok('no surprises in the PHP log', odd.length === 0, odd.slice(0, 5));

sh('node', ['scripts/db-reset.mjs'], { quiet: true });
await req('/api/health.php?deploy-check');
console.log(`api: ${n} checks, ${bad} failures`);
process.exit(bad ? 1 : 0);
