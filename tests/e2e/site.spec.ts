import AxeBuilder from '@axe-core/playwright';
import { STATIC, expect, live, open, redirects, sql, test, touch } from './base';

const FORM_PAGES = ['/product/hawk-640-50/', '/blog/irarm-hemus-2026/', '/latest-news/how-thermal-scopes-work/'];
test.describe('pages', () => {
  for (const path of [...STATIC, ...FORM_PAGES]) test(`${path} loads and is accessible`, async ({ page }) => {
    await open(page, path);
    await expect(page.locator('h1')).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.dataset.render)).not.toBe('fallback');
    for (let y = 0; y < (await page.evaluate(() => document.body.scrollHeight)); y += 600) { await page.evaluate((v) => scrollTo(0, v), y); await page.waitForTimeout(40); }
    await page.waitForTimeout(1100);
    await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('main *')].filter((e) => { const r = e.getBoundingClientRect(), o = (e as HTMLElement).style?.opacity; return o && Number(o) > 0 && Number(o) < 1 && r.bottom > 0 && r.top < innerHeight; }).length), { timeout: 8000 }).toBe(0); // no fade is half way
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 4).join(' | ')}`)).toEqual([]);
  });
});

test('@smoke the main pages load', async ({ page }) => {
  for (const p of ['/', '/products/', '/hawk-thermal-scope-line/', '/product/hawk-640-50/', '/contact/']) { await open(page, p); await expect(page.locator('h1')).toBeVisible(); }
});
test('every product and post page hydrates cleanly', async ({ page }) => {
  test.slow();
  const urls = sql("SELECT CONCAT('/product/', slug, '/') FROM products WHERE status='published' AND deleted_at IS NULL UNION SELECT CONCAT('/', section, '/', slug, '/') FROM posts WHERE status='published' AND deleted_at IS NULL").split('\n');
  expect(urls.length).toBe(41);
  for (const u of urls) { await open(page, u); expect(new URL(page.url()).pathname).toBe(u); await expect(page.locator('h1')).toBeVisible(); }
});
test.describe('old addresses', () => {
test.use({ allow: [/404.*(product|post)\.php|404 \(Not Found\)/] }); // two of them ask the API for something that isn't there
test('old addresses reach their new home', async ({ page }) => {
  test.slow();
  const more = { '/Products/': '/products/', '/contact': '/contact/', '/my-account/orders/': '/contact/', '/no-such-page/': '/404/', '/blog/no-such-post/': '/latest-news/', '/product/no-such-product/': '/404/' };
  for (const [from, to] of Object.entries({ ...redirects, ...more })) {
    await page.goto(from).catch(() => undefined); // a redirect can interrupt the first load
    await page.waitForURL((u) => u.pathname + (to.includes('#') ? u.hash : '') === to, { timeout: 8000 }).catch(() => { throw new Error(`${from} went to ${page.url()}, not ${to}`); });
    await live(page);
  }
});
});
test.describe('a page without a file', () => {
  test.use({ allow: [/404.*(product|post)\.php|404 \(Not Found\)/] });
  test('renders from the API, and forwards an old slug', async ({ page }) => {
    sql("INSERT IGNORE INTO slug_redirects VALUES ('product', 'old-hawk', (SELECT id FROM products WHERE slug='hawk-640-50'))");
    await page.goto('/product/old-hawk/');
    await page.waitForURL('**/product/hawk-640-50/');
    await live(page);
    await expect(page.locator('h1')).toHaveText('Hawk 640-50');
    sql("DELETE FROM slug_redirects WHERE old_slug='old-hawk'");
    sql("UPDATE posts SET slug='e2e-no-file' WHERE slug='irarm-hemus-2026'"); // behind the publisher's back
    await page.goto('/blog/e2e-no-file/');
    await live(page);
    await expect(page.locator('h1')).toContainText('HEMUS 2026');
    sql("UPDATE posts SET slug='irarm-hemus-2026' WHERE slug='e2e-no-file'");
  });
});

test('moving between pages: focus, title, back, and no reload', async ({ page, isMobile }) => {
  await open(page, '/');
  await page.evaluate(() => { (window as unknown as { kept: boolean }).kept = true; });
  await page.locator('.ftr a[href="/about-us/"]').click();
  await page.waitForURL('**/about-us/');
  await expect(page.locator('main h1')).toBeFocused();
  await expect(page).toHaveTitle(/About/);
  await page.goBack();
  await expect(page.locator('h1')).toContainText('Aim it.');
  expect(await page.evaluate(() => (window as unknown as { kept?: boolean }).kept)).toBe(true);
  if (!isMobile) return;
  await page.waitForTimeout(800);
  await page.evaluate(() => scrollBy(0, -200)); // Back returns to the footer, where the header is tucked away until you scroll up
  await page.locator('.hdr-menu').click();
  await page.locator('.menu a[href="/support/"]').first().click();
  await page.waitForURL('**/support/');
  await expect(page.locator('.menu')).not.toBeVisible();
});

test('the home sequence opens the Hawk and closes it again', async ({ page, isMobile }) => {
  test.slow();
  await open(page, '/');
  await touch(page, !!isMobile);
  const at = (f: number) => page.evaluate((s) => { const g = document.querySelector<HTMLElement>('.flag')!, t = g.querySelector('.track')!, wide = innerWidth >= 1024, top = g.getBoundingClientRect().top + scrollY, a = wide ? top : top + g.querySelector<HTMLElement>('.hero')!.offsetHeight, r = t.getBoundingClientRect(), e = r.top + scrollY - innerHeight + (wide ? r.height : parseFloat(getComputedStyle(t).paddingTop)); scrollTo(0, a + (e - a) * s); }, f);
  await at(0.02);
  await page.waitForSelector('.flag.is-live', { timeout: 30_000 });
  const on = page.locator('.flag .sch-labels li.is-on');
  for (const [f, wide, phone] of [[0.02, 0, 0], [0.24, 2, 1], [0.46, 5, 1], [0.72, 8, 1], [1, 0, 0]]) { await at(f); await expect(on).toHaveCount(isMobile ? phone : wide, { timeout: 12_000 }); }
  await expect(page.locator('.flag canvas')).toHaveCount(1);
});
test('a product’s schematic: assemble, explode, labels', async ({ page, isMobile }) => {
  await open(page, '/product/hawk-640-50/');
  await touch(page, !!isMobile);
  const fig = page.locator('.sch');
  await fig.locator('.sch-stage').evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await expect(fig).toHaveClass(/is-live/, { timeout: 30_000 });
  const b = fig.locator('.sch-toggle');
  await b.click();
  await expect(b).toHaveText('Explode');
  await expect(fig).toHaveClass(/is-closed/);
  await b.click();
  await expect(b).toHaveText('Assemble');
  await fig.locator('.sch-label').nth(1).click();
  await expect(fig.locator('.sch-mark.is-hot')).toHaveText('2');
});
test('the Mini page switches its model', async ({ page }) => {
  await open(page, '/mini-thermal-scope/');
  await page.getByRole('radio', { name: 'T-Clip' }).check();
  await expect(page.locator('.mini-stage .sch')).toHaveAttribute('data-model', 'tclip');
});
test('the selector shows the right figures for all eight Hawks', async ({ page }) => {
  await open(page, '/hawk-thermal-scope-line/');
  const box = page.locator('#select');
  for (const s of ['320', '640']) for (const l of ['25', '35', '50', '75']) {
    await box.getByRole('radio', { name: s, exact: true }).check();
    await box.getByRole('radio', { name: `${l} mm` }).check();
    const [fov, mag, weight] = sql(`SELECT CONCAT(TRIM(TRAILING '.' FROM TRIM(TRAILING '0' FROM fov_h)), '° × ', TRIM(TRAILING '.' FROM TRIM(TRAILING '0' FROM fov_v)), '°'), optical_mag, weight_g FROM products WHERE slug='hawk-${s}-${l}'`).split('\t');
    await expect(box).toContainText(`Hawk ${s}-${l}`);
    await expect(box).toContainText(fov);
    await expect(box).toContainText(`${mag}x`);
    await expect(box).toContainText(`${weight} g`);
  }
});
test('the scope viewer changes palette', async ({ page }) => {
  await open(page, '/');
  const v = page.locator('#through');
  const src = () => v.locator('img').first().evaluate((i: HTMLImageElement) => i.currentSrc || i.src);
  await v.scrollIntoViewIfNeeded();
  const before = await src();
  await v.getByRole('radio', { name: /black hot/i }).check();
  await expect.poll(src).not.toBe(before);
});
test('search finds a product, and the old search address opens it', async ({ page }) => {
  await open(page, '/?s=lrf');
  const d = page.getByRole('dialog');
  await expect(d.getByRole('link', { name: /LRF 1800/ })).toBeVisible();
  await d.getByRole('searchbox').or(d.locator('input')).first().fill('hawk 640-75');
  await d.getByRole('link', { name: /Hawk 640-75/ }).first().click();
  await page.waitForURL('**/product/hawk-640-75/');
});
test('reduced motion: stills, no canvas, no sticky stage', async ({ browser, baseURL }) => {
  const c = await browser.newContext({ reducedMotion: 'reduce', baseURL });
  const p = await c.newPage();
  await open(p, '/');
  expect(await p.evaluate(() => document.documentElement.classList.contains('gl'))).toBe(false);
  await p.mouse.wheel(0, 900);
  await p.waitForTimeout(800);
  await expect(p.locator('canvas')).toHaveCount(0);
  await expect(p.locator('.flag .sch-still')).toBeVisible();
  await c.close();
});
test('without JavaScript the pages read in full and give the phone and email', async ({ browser, baseURL }) => {
  const c = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const p = await c.newPage();
  for (const u of ['/', '/product/hawk-640-50/', '/blog/irarm-hemus-2026/', '/contact/']) { await p.goto(u); await expect(p.locator('h1')).toBeVisible(); await expect(p.getByText('602-284-8038').filter({ visible: true }).first()).toBeVisible(); }
  await p.goto('/product/hawk-640-50/');
  await expect(p.locator('.sch-still')).toBeVisible();
  await expect(p.locator('main form')).not.toBeVisible();
  await c.close();
});
test('keyboard: skip link, header, a product and its form', async ({ page, isMobile }) => {
  test.skip(!!isMobile);
  await open(page, '/product/hawk-640-50/');
  await page.keyboard.press('Tab');
  await expect(page.locator(':focus')).toHaveAttribute('href', '#main');
  const seen: string[] = [];
  for (let i = 0; i < 90 && !seen.includes('INPUT:name'); i++) {
    await page.keyboard.press('Tab');
    const f = await page.evaluate(() => { const e = document.activeElement as HTMLInputElement, r = e.getBoundingClientRect(); const h = document.querySelector('[data-header]')!.getBoundingClientRect(); return { k: `${e.tagName}:${e.name ?? ''}`, ok: r.width > 0 && (e.closest('[data-header]') !== null || r.bottom > h.bottom || r.bottom <= 0), style: getComputedStyle(e).outlineStyle }; });
    expect(f.ok, `${f.k} is hidden`).toBe(true);
    seen.push(f.k);
  }
  expect(seen).toContain('INPUT:name');
});

test('the hero keeps its scope once the 3D view is live', async ({ page, isMobile }) => {
  test.slow();
  await open(page, '/');
  await touch(page, !!isMobile);
  await page.evaluate(() => scrollTo(0, 40));
  await page.waitForSelector('.flag.is-live', { timeout: 30_000 });
  await page.evaluate(() => scrollTo(0, 0));
  if (isMobile) await expect(page.locator('.hero-img img')).toBeVisible();
  else expect(await page.evaluate(() => { const c = document.querySelector('.flag canvas')!.getBoundingClientRect(); return c.top === 0 && c.height === innerHeight; })).toBe(true);
  await expect(page.locator('.hero-text')).toHaveCSS('opacity', '1');
});
test('without WebGL the sequence plays with stills and the page keeps its height', async ({ page, isMobile }) => {
  await page.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, t: string, ...a: unknown[]) { return /webgl/.test(t) ? null : get.call(this, t as '2d', ...(a as [])); } as typeof get; });
  await open(page, '/');
  const tall = () => page.evaluate(() => document.body.scrollHeight);
  const before = await tall();
  await touch(page, !!isMobile);
  await page.evaluate(() => scrollTo(0, 40));
  await page.waitForSelector('.flag.is-flat');
  expect(Math.abs((await tall()) - before)).toBeLessThan(4);
});
test('a product stage without 3D shows one still, with every mark on it', async ({ browser, baseURL }) => {
  const check = async (p: import('@playwright/test').Page, gesture: boolean) => {
    await open(p, '/product/hawk-640-50/');
    const fig = p.locator('.sch').first();
    await fig.scrollIntoViewIfNeeded();
    if (gesture) { await p.mouse.move(400, 300); await p.mouse.move(430, 320); await expect(fig).toHaveClass(/is-flat/, { timeout: 30_000 }); }
    await p.waitForTimeout(600);
    await expect(fig.locator('.sch-box img').filter({ visible: true })).toHaveCount(1);
    await expect(fig.locator('.sch-still')).toBeVisible();
    const out = await fig.evaluate((f) => {
      const box = f.querySelector('.sch-box')!.getBoundingClientRect();
      const off = [...f.querySelectorAll('.sch-mark')].filter((m) => { const r = m.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; return x < box.left || x > box.right || y < box.top || y > box.bottom; });
      return { ratio: box.width / box.height, off: off.length };
    });
    expect(out.ratio).toBeCloseTo(1.6, 1);
    expect(out.off).toBe(0);
  };
  const reduced = await browser.newContext({ reducedMotion: 'reduce', baseURL });
  await check(await reduced.newPage(), false);
  await reduced.close();
  const flat = await browser.newContext({ baseURL });
  const p = await flat.newPage();
  await p.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, t: string, ...a: unknown[]) { return /webgl/.test(t) ? null : get.call(this, t as '2d', ...(a as [])); } as typeof get; });
  await check(p, true);
  await flat.close();
});
test('a product filter used far down the page leaves nothing hidden', async ({ page, isMobile }) => {
  await open(page, '/products/');
  await touch(page, !!isMobile);
  if (isMobile) await page.evaluate(() => scrollTo(0, 3600)); else for (let i = 0; i < 11; i++) { await page.mouse.wheel(0, 300); await page.waitForTimeout(40); }
  await page.waitForTimeout(900);
  await page.locator('.cat-chips button', { hasText: 'Night' }).click();
  await expect(page.locator('[data-line-section="hawk-thermal-scope-line"]')).toBeHidden();
  await expect(page.locator('[data-line-section="night-vision-scope"] .pcard').first()).toBeInViewport();
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); // past it, then back up to it
  await page.locator('.cta-in').scrollIntoViewIfNeeded();
  await expect(page.locator('.cta-in')).toHaveCSS('opacity', '1');
});
test('Back closes a dialog and stays; Forward returns to the place it was left', async ({ page, isMobile }) => {
  await open(page, '/about-us/');
  await page.locator(isMobile ? '.bar [data-open="pricing"]' : '.hdr [data-open="pricing"]').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(new URL(page.url()).pathname).toBe('/about-us/');
  await page.locator('.ftr a[href="/support/"]').click();
  await page.waitForURL('**/support/');
  await page.waitForTimeout(700);
  await page.evaluate(() => scrollTo(0, 500));
  await page.waitForTimeout(400);
  await page.goBack();
  await expect(page).toHaveTitle(/About/);
  await page.waitForTimeout(700);
  await page.goForward();
  await expect(page).toHaveTitle(/Support/);
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(500);
});
test.describe('the reticle', () => {
  test.use({ allow: [/404 \(Not Found\)/] });
  test('is gone from the heroes and stays on the contact and missing pages', async ({ page }) => {
    for (const path of ['/', '/hawk-thermal-scope-line/', '/night-vision-scope/']) {
      await open(page, path);
      await expect(page.locator('.flag .hero-img')).toHaveCount(1);
      await expect(page.locator('.flag .ret')).toHaveCount(0);
    }
    await open(page, '/contact/');
    await expect(page.locator('main .ret')).toHaveCount(1);
    await page.goto('/no-such-page/');
    await page.waitForURL('**/404/');
    await expect(page.locator('main .nf .ret')).toHaveCount(1);
  });
});

test('search opens ready to type', async ({ page }) => {
  await open(page, '/');
  await page.locator('.hdr-search').click();
  await expect(page.getByRole('dialog').locator('input')).toBeFocused();
});
test('the pinned hero shows its buttons on laptop-height windows', async ({ page, isMobile }) => {
  test.skip(!!isMobile);
  for (const path of ['/', '/hawk-thermal-scope-line/', '/night-vision-scope/']) for (const [width, height] of [[1024, 640], [1280, 660], [1366, 657], [1440, 660], [1536, 730], [1920, 800], [2560, 900]]) {
    await page.setViewportSize({ width, height });
    await open(page, path);
    const b = await page.locator('.hero .actions').evaluate((e) => { const r = e.getBoundingClientRect(), t = document.querySelector('.hero-text')!.getBoundingClientRect(); return { top: t.top, bottom: r.bottom }; });
    expect(b.bottom, `${path} ${width}x${height}`).toBeLessThanOrEqual(height);
    expect(b.top, `${path} ${width}x${height}`).toBeGreaterThan(56);
  }
});
test('Back undoes an in-page link, and a filtered list keeps its place', async ({ page }) => {
  await open(page, '/support/');
  await page.locator('main a[href="#request"]').first().click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(200);
  await page.waitForTimeout(1400);
  await page.goBack();
  await expect.poll(() => page.evaluate(() => scrollY)).toBeLessThan(5);
  await open(page, '/products/#mini-thermal-scope');
  await page.waitForTimeout(700);
  await page.evaluate(() => scrollTo(0, 1500));
  await page.waitForTimeout(400);
  await page.locator('.ftr a[href="/support/"]').evaluate((a: HTMLElement) => a.click());
  await page.waitForURL('**/support/');
  await page.waitForTimeout(700);
  await page.goBack();
  await expect(page.locator('.cat')).toBeVisible();
  await page.waitForTimeout(700);
  expect(await page.evaluate(() => scrollY)).toBe(1500);
});
