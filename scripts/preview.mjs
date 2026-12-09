// npm run preview: build, then serve dist/ through PHP 8.1 (the harness container irarm-php) with the database, on
// http://127.0.0.1:${PORT:-4550}. This is the real local site and what every test uses.
//   --no-build   serve the current dist/        --stop   stop the container and exit
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, NETWORK, HARNESS_IMAGE, PORT, BASE, dbPort, sh, stopContainer, ensureDb, ensureHarnessImage, waitFor, hasDist } from './lib/docker.mjs';

const args = process.argv.slice(2);
stopContainer('irarm-php'); // also before a build: dist/ is replaced and the uploads mount lives inside it
if (args.includes('--stop')) process.exit(0);
ensureDb();
ensureHarnessImage();
if (!args.includes('--no-build') || !hasDist()) sh('npm', ['run', 'build']);
for (const d of ['.preview-uploads', 'qa/mail']) mkdirSync(join(ROOT, d), { recursive: true });
sh('docker', ['run', '-d', '--name', 'irarm-php', '--network', NETWORK, '-p', `127.0.0.1:${PORT}:8080`, '-e', 'DB_HOST=irarm-db', '-e', `DB_PORT=${dbPort()}`, '-e', 'PHP_CLI_SERVER_WORKERS=6',
  '-v', `${ROOT}:/app`, '-v', `${ROOT}/.preview-uploads:/app/dist/uploads`, HARNESS_IMAGE], { quiet: true });
const r = await waitFor(`${BASE}/api/health.php`, { ok: (x) => x.status === 200 || x.status === 500 });
console.log(`health: ${r.status} ${await r.text()}`);
console.log('publisher:', await (await fetch(`${BASE}/api/sync.php`)).text());
console.log(`preview: ${BASE}/  (stop: npm run preview -- --stop)`);
