import { test as base, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { sql } from '../../scripts/lib/docker.mjs';
export { expect, sql };
export const STATIC = ['/', '/products/', '/hawk-thermal-scope-line/', '/mini-thermal-scope/', '/night-vision-scope/', '/components-oem/', '/thermal-scopes/', '/latest-news/', '/about-us/', '/contact/', '/careers/', '/support/', '/privacy/', '/404/'];
export const redirects = (JSON.parse(readFileSync(new URL('../../src/content/redirects.json', import.meta.url), 'utf8')) as { stubs: Record<string, string> }).stubs;
/** Every test fails on a console error or warning, a script error, a failed request or a CSP violation, unless it says which to expect. */
export const test = base.extend<{ allow: RegExp[]; page: Page }>({
  allow: [[], { option: true }],
  page: async ({ page, allow }, use) => {
    const bad: string[] = [];
    const add = (s: string) => { if (!allow.some((r) => r.test(s))) bad.push(s); };
    // the browser's own notes about software WebGL, and a preload the browser didn't use in time, say nothing about the site; nor does Firefox's note on an unused glyph in Roboto Mono
    page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GL Driver Message|WebGL.*(software|deprecated)|GPU stall|was preloaded using link preload|downloadable font: glyf/i.test(m.text())) add(`console: ${m.text()}`); });
    page.on('pageerror', (e) => add(`script: ${e.message}`));
    page.on('response', (r) => { if (r.status() >= 400) add(`${r.status()} ${r.url()}`); });
    page.on('dialog', (d) => { if (d.type() === 'alert') add(`alert: ${d.message()}`); void d.accept().catch(() => undefined); });
    await use(page);
    expect(bad).toEqual([]);
  },
});
export const live = (page: Page) => page.waitForSelector('html[data-app="live"]');
export const open = async (page: Page, path: string) => { await page.goto(path); await live(page); };
/** A first real gesture: three.js and smooth scrolling wait for one. */
export const touch = async (page: Page, phone: boolean) => { if (phone) await page.touchscreen.tap(200, 300); else { await page.mouse.move(400, 300); await page.mouse.move(430, 320); } };
