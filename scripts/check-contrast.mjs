// npm run check:contrast: the colour pairs the site uses, against WCAG AA.
import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');
const c = Object.fromEntries([...css.matchAll(/--color-([a-z-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));
const lum = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const pairs = [...['white', 'mist', 'fog', 'amber', 'alert'].flatMap((f) => ['night', 'bunker', 'plate'].map((b) => [f, b, 4.5])), ['white', 'rail', 4.5], ['mist', 'rail', 4.5], ['white', 'dot-deep', 4.5], ['ink', 'paper', 4.5], ['dot-deep', 'paper', 4.5], ['dot', 'night', 3], ['ok', 'plate', 4.5]];
let bad = 0;
for (const [f, b, min] of pairs) { const r = ratio(c[f], c[b]); if (!(r >= min)) { bad++; console.error(`FAIL ${f} on ${b}: ${r.toFixed(2)} (needs ${min})`); } }
console.log(`contrast: ${pairs.length} pairs, ${bad} failures`);
process.exit(bad ? 1 : 0);
