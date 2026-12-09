// npm run lighthouse (after npm run preview): mobile and desktop, the median of three runs, into qa/lighthouse/.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium } from '@playwright/test';
import lighthouse, { desktopConfig } from 'lighthouse';
import { BASE, ROOT } from './lib/docker.mjs';
process.env.CHROME_PATH ??= chromium.executablePath();
const { launch } = await import(createRequire(createRequire(import.meta.url).resolve('lighthouse')).resolve('chrome-launcher'));
const only = process.argv.slice(2);
const PAGES = { home: '/', products: '/products/', hawk: '/hawk-thermal-scope-line/', product: '/product/hawk-640-50/', post: '/blog/irarm-hemus-2026/', contact: '/contact/' };
const CATS = ['performance', 'accessibility', 'best-practices', 'seo'];
mkdirSync(`${ROOT}/qa/lighthouse`, { recursive: true });
const out = {};
let low = 0;
for (const [name, path] of Object.entries(PAGES)) {
  if (only.length && !only.includes(name)) continue;
  for (const form of ['mobile', 'desktop']) {
    const runs = [];
    for (let i = 0; i < 3; i++) {
      const chrome = await launch({ chromeFlags: ['--headless=new', '--no-sandbox'] });
      const r = await lighthouse(BASE + path, { port: chrome.port, logLevel: 'silent', onlyCategories: CATS }, form === 'desktop' ? desktopConfig : undefined);
      chrome.kill();
      runs.push(r.lhr);
    }
    const m = runs.sort((a, b) => a.categories.performance.score - b.categories.performance.score)[1];
    const s = CATS.map((c) => Math.round(m.categories[c].score * 100));
    const a = m.audits;
    out[`${name} ${form}`] = { scores: s, fcp: a['first-contentful-paint'].displayValue, lcp: a['largest-contentful-paint'].displayValue, tbt: a['total-blocking-time'].displayValue, cls: a['cumulative-layout-shift'].displayValue, failed: Object.values(a).filter((x) => x.score !== null && x.score < 0.9 && ['accessibility', 'best-practices', 'seo'].some((c) => m.categories[c].auditRefs.some((ref) => ref.id === x.id && ref.weight))).map((x) => x.id) };
    if (s[0] < 95 || s.slice(1).some((x) => x < 100)) low++;
    console.log(`${name} ${form}`, s.join(' / '), out[`${name} ${form}`].lcp, out[`${name} ${form}`].tbt, 'cls', out[`${name} ${form}`].cls, out[`${name} ${form}`].failed.join(' '));
    writeFileSync(`${ROOT}/qa/lighthouse/${name}-${form}.json`, JSON.stringify(m));
  }
}
writeFileSync(`${ROOT}/qa/lighthouse/summary.json`, JSON.stringify(out, null, 2));
console.log(low ? `${low} below target` : 'all on target');
