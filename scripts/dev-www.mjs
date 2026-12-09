// The development PHP server runs a copy of public/api and public/private (.dev-www/), so runtime files never reach a build.
import { cpSync, mkdirSync, rmSync, watch, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib/docker.mjs';
const W = join(ROOT, '.dev-www');
const copy = (d) => cpSync(join(ROOT, 'public', d), join(W, d), { recursive: true, force: true });
export function syncDevWww(keep = false) {
  mkdirSync(W, { recursive: true });
  rmSync(join(W, 'api'), { recursive: true, force: true });
  ['api', 'private'].forEach(copy);
  writeFileSync(join(W, 'index.html'), '<!doctype html><title>Development API</title>');
  if (keep) for (const d of ['api', 'private']) watch(join(ROOT, 'public', d), { recursive: true }, () => { try { copy(d); } catch { /* a file mid-save: the next event copies it */ } });
}
