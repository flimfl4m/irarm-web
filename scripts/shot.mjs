// A quick look: node scripts/shot.mjs <out> <width> <height> <path> [scroll fractions of the flag sequence|full] ... --calm
import { chromium } from '@playwright/test';
const [out, w, h, path, ...rest] = process.argv.slice(2);
const calm = rest.includes('--calm');
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: +w, height: +h }, reducedMotion: calm ? 'reduce' : 'no-preference', isMobile: +w < 700, hasTouch: +w < 700 });
const p = await ctx.newPage();
p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 300)));
p.on('pageerror', (e) => console.log('pageerror', e.message));
p.on('response', (r) => r.status() >= 400 && console.log(r.status(), r.url()));
await p.goto(`http://127.0.0.1:${process.env.PORT || 4550}${path}`);
await p.waitForSelector('html[data-app=live]');
const steps = rest.filter((x) => !x.startsWith('--'));
if (!steps.length || steps[0] === 'full') {
  for (let y = 0; y < (await p.evaluate(() => document.body.scrollHeight)); y += h * 0.7) { await p.evaluate((v) => scrollTo(0, v), y); await p.waitForTimeout(120); }
  await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(700);
  await p.screenshot({ path: `${out}.png`, fullPage: true });
} else {
  await p.mouse.move(300, 300); await p.mouse.move(340, 310); await p.mouse.wheel(0, 8);
  await p.waitForSelector('.flag.is-live', { timeout: 30000 }).catch(() => console.log('not live'));
  for (const s of steps) {
    await p.evaluate((f) => { const g = document.querySelector('.flag'), t = g.querySelector('.track'), wide = innerWidth >= 1024, top = g.getBoundingClientRect().top + scrollY, a = wide ? top : top + g.querySelector('.hero').offsetHeight, r = t.getBoundingClientRect(), e = r.top + scrollY - innerHeight + (wide ? r.height : parseFloat(getComputedStyle(t).paddingTop)); scrollTo(0, a + (e - a) * f); }, +s);
    await p.waitForTimeout(2600);
    await p.screenshot({ path: `${out}-${s}.png` });
  }
}
await b.close();
