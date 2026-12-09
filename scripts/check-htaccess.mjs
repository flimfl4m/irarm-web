// npm run check:htaccess: the real .htaccess files under Apache, on a throwaway copy of dist/.
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { NETWORK, ROOT, dbPort, ensureDb, sh, stopContainer, waitFor } from './lib/docker.mjs';
const port = process.env.APACHE_PORT || 4554, B = `http://127.0.0.1:${port}`, W = join(ROOT, 'qa/htaccess');
const clean = () => { stopContainer('irarm-apache'); sh('docker', ['run', '--rm', '-v', `${ROOT}/qa:/qa`, 'php:8.1-apache', 'rm', '-rf', '/qa/htaccess'], { quiet: true }); };
ensureDb(); clean();
mkdirSync(W, { recursive: true });
cpSync(join(ROOT, 'dist'), join(W, 'www'), { recursive: true, filter: (s) => !/dist\/(uploads|private\/state)(\/|$)/.test(s) });
rmSync(join(W, 'www/private/logs/php-error.log'), { force: true });
sh('chmod', ['-R', 'a+rwX', W]);
// the harness has no Apache: this image gets only what .htaccess needs; pdo_mysql isn't in it, so the CV folder is made by hand below
sh('docker', ['run', '-d', '--name', 'irarm-apache', '--network', NETWORK, '-e', `DB_PORT=${dbPort()}`, '-p', `127.0.0.1:${port}:80`, '-v', `${W}/www:/var/www/html`, 'php:8.1-apache', 'sh', '-c',
  "a2enmod rewrite headers expires >/dev/null; printf '<Directory /var/www/html>\\nAllowOverride All\\nRequire all granted\\n</Directory>\\nServerName localhost\\n' > /etc/apache2/conf-enabled/irarm.conf; mkdir -p uploads/cv; cp private/.htaccess uploads/cv/.htaccess; echo x > uploads/cv/.canary; echo cv > uploads/cv/0123456789abcdef0123456789abcdef.pdf; echo pic > uploads/ok.txt; exec apache2-foreground"], { quiet: true });
await waitFor(`${B}/robots.txt`);
let bad = 0;
const t = async (path, want, more = () => true) => { const r = await fetch(B + path, { redirect: 'manual' }); const body = await r.text(); if (r.status !== want || !more(r, body)) { bad++; console.error(`FAIL ${path}: ${r.status}, ${r.headers.get('cache-control')}, ${body.slice(0, 60)}`); } };
const asset = /\/assets\/[^"]+\.js/.exec(await (await fetch(`${B}/`)).text())[0];
const home = (_, b) => b.includes('data-path="/"');
try {
  await t('/', 200, home);
  await t(asset, 200, (r) => /max-age=31536000|immutable/.test(r.headers.get('cache-control') ?? ''));
  await t('/products/', 200, (r, b) => b.includes('<title>') && !home(r, b));
  await t('/product/hawk-640-50/', 200);
  await t('/no-such-page/', 200, home);
  for (const p of ['/private/config.php', '/private/lib/core.php', '/private/state/', '/private/build.json', '/uploads/cv/.canary', '/uploads/cv/0123456789abcdef0123456789abcdef.pdf', '/uploads/cv/']) await t(p, 403);
  await t('/api/nope.php', 404);
  await t('/uploads/ok.txt', 200);
  await t('/api/health.php', 500, (_, b) => b.includes('"db":false')); // this image has no MySQL driver: the endpoint runs and says so
} finally { clean(); }
console.log(`htaccess: ${bad ? `${bad} failures` : 'ok under Apache'}`);
process.exit(bad ? 1 : 0);
