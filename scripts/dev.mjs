// npm run dev: Vite on 4552, with /api and /uploads from a second harness container (irarm-dev-php, 4551).
import { spawn } from 'node:child_process';
import { NETWORK, HARNESS_IMAGE, ROOT, dbPort, ensureDb, ensureHarnessImage, sh, stopContainer, waitFor } from './lib/docker.mjs';
import { syncDevWww } from './dev-www.mjs';
const port = process.env.DEV_PHP_PORT || 4551;
ensureDb(); ensureHarnessImage(); syncDevWww(true);
stopContainer('irarm-dev-php');
sh('docker', ['run', '-d', '--name', 'irarm-dev-php', '--network', NETWORK, '-p', `127.0.0.1:${port}:8080`, '-e', 'DB_HOST=irarm-db', '-e', `DB_PORT=${dbPort()}`, '-e', 'PHP_CLI_SERVER_WORKERS=4', '-v', `${ROOT}:/app`, HARNESS_IMAGE, 'php', '-S', '0.0.0.0:8080', '-t', '/app/.dev-www', '/app/scripts/dev-router.php'], { quiet: true });
await waitFor(`http://127.0.0.1:${port}/api/health.php`);
const vite = spawn('npx', ['vite'], { cwd: ROOT, stdio: 'inherit' });
const stop = () => { vite.kill(); stopContainer('irarm-dev-php'); process.exit(0); };
process.on('SIGINT', stop); process.on('SIGTERM', stop); vite.on('exit', stop);
