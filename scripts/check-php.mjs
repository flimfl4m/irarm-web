// npm run check:php: php -l on every PHP file with the host's PHP and in php:8.1, then the PHP tests in the harness.
import { spawnSync } from 'node:child_process';
import { globSync } from 'node:fs';
import { HARNESS_IMAGE, ROOT, ensureHarnessImage, sh } from './lib/docker.mjs';
const files = [...globSync('public/**/*.php', { cwd: ROOT }), ...globSync('scripts/**/*.php', { cwd: ROOT }), ...globSync('tests/**/*.php', { cwd: ROOT })];
const lint = `for f in ${files.join(' ')}; do php -l "$f" >/tmp/lint.txt 2>&1 || { cat /tmp/lint.txt; exit 1; }; done; php -r 'echo "php -l clean: ${files.length} files, PHP ", PHP_VERSION, "\\n";'`;
if (spawnSync('php', ['-v'], { stdio: 'ignore' }).status === 0) sh('sh', ['-c', lint.replaceAll('/tmp/lint.txt', 'qa/lint.txt')]); else console.log('no PHP on this computer: checked in the container only');
ensureHarnessImage();
const run = (...c) => sh('docker', ['run', '--rm', '-v', `${ROOT}:/app`, '--entrypoint', c[0], HARNESS_IMAGE, ...c.slice(1)]);
run('sh', '-c', lint);
run('php', 'tests/php/run.php');
