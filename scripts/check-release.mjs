// The last step of npm run check:release: fails while the owner still has questions to answer (src/content/owner-confirm.ts).
import { readFileSync } from 'node:fs';
const t = readFileSync(new URL('../src/content/owner-confirm.ts', import.meta.url), 'utf8');
const open = [...t.matchAll(/id: '(OC-\d+)', open: true/g)].map((m) => m[1]);
console.log(open.length ? `Not ready for release. Open owner items: ${open.join(', ')} (see src/content/owner-confirm.ts)` : 'No open owner items.');
process.exit(open.length ? 1 : 0);
