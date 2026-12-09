// Small helpers for this project's own containers (always named irarm-...; never touch anything else).
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const ROOT = join(import.meta.dirname, '..', '..');
export const NETWORK = 'irarm_default';
export const HARNESS_IMAGE = 'irarm-php-harness';
export const PORT = Number(process.env.PORT || 4550);
export const BASE = `http://127.0.0.1:${PORT}`;
/** The database port of the local config.php: the harness forwards it to the database container. */
export const dbPort = () => /'port'\s*=>\s*(\d+)/.exec(readFileSync(join(ROOT, 'public/private/config.php'), 'utf8'))?.[1] ?? '3307';

export function sh(cmd, args, opts = {}) {
  return execFileSync(cmd, args, { cwd: ROOT, stdio: opts.quiet ? 'pipe' : 'inherit', encoding: 'utf8', ...opts });
}
export function stopContainer(name) {
  if (!/^irarm-[a-z0-9-]+$/.test(name)) throw new Error('refusing to stop ' + name);
  spawnSync('docker', ['rm', '-f', name], { stdio: 'ignore' });
}
export function ensureDb() {
  sh('docker', ['compose', 'up', '-d', '--wait'], { quiet: true });
}
export function ensureHarnessImage() {
  if (spawnSync('docker', ['image', 'inspect', HARNESS_IMAGE], { stdio: 'ignore' }).status !== 0)
    sh('docker', ['build', '--network', 'host', '-t', HARNESS_IMAGE, join(ROOT, 'scripts/harness')]); // no DNS on the default bridge here
}
/** SQL in the local database; returns tab-separated rows. */
export function sql(q) {
  return sh('docker', ['exec', '-i', 'irarm-db', 'mariadb', '-uirarm', '-pirarm_local_pw', '-N', '-B', 'irarm_local'], { input: q, stdio: ['pipe', 'pipe', 'inherit'] }).trim();
}
export async function waitFor(url, { tries = 80, ok = (r) => r.ok } = {}) {
  for (let i = 0; i < tries; i++) {
    try { const r = await fetch(url); if (ok(r)) return r; await r.arrayBuffer(); } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error('timed out waiting for ' + url);
}
export const hasDist = () => existsSync(join(ROOT, 'dist/index.html'));
