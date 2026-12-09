// Phase 2 (run once): turns recovered/raw/*.html into recovered/{news,products}/*.json, lines.json, forms.json, live-meta.json
// and lists the pictures still to fetch in recovered/images.tsv.
import { load } from 'cheerio';
import fs from 'node:fs';
import path from 'node:path';
const ROOT = '/home/rebuildly/data/sites/irarm.com/recovered';
const raw = (f) => load(fs.readFileSync(`${ROOT}/raw/${f}`, 'utf8'));
const files = fs.readdirSync(`${ROOT}/raw`);
const write = (f, d) => fs.writeFileSync(`${ROOT}/${f}`, JSON.stringify(d, null, 2) + '\n');
const clean = (s) => (s ?? '').replace(/\s+/g, ' ').trim();
const img = new Map();
const want = (u, dir) => { if (!u) return null; u = u.replace(/^\/\//, 'https://'); if (!/^https:\/\/(www\.)?irarm\.com\/wp-content\//.test(u)) return null; const f = `${dir}/${path.basename(new URL(u).pathname)}`; img.set(u, f); return f; };
const meta = ($) => ({ title: $('title').first().text(), description: $('meta[name=description]').attr('content') ?? '', ogTitle: $('meta[property="og:title"]').attr('content') ?? '', ogDescription: $('meta[property="og:description"]').attr('content') ?? '', published: $('meta[property="article:published_time"]').attr('content') ?? null, modified: $('meta[property="article:modified_time"]').attr('content') ?? null });
const original = (el) => { // the largest source an <img> names
  const set = (el.attr('data-srcset') || el.attr('srcset') || '').split(',').map((s) => s.trim().split(/\s+/)).filter((x) => x[0]);
  set.sort((a, b) => parseInt(b[1] ?? '0') - parseInt(a[1] ?? '0'));
  return el.attr('data-large_image') || set[0]?.[0] || el.attr('data-src') || el.attr('data-lazy-src') || el.attr('src');
};
const live = {};
for (const f of files.filter((f) => f.startsWith('post-') && f.endsWith('.html'))) {
  const slug = f.slice(5, -5); const $ = raw(f); const m = meta($); live[`post:${slug}`] = m;
  const body = $('.elementor-widget-theme-post-content > .elementor-widget-container').first();
  body.find('#ez-toc-container, script, style, noscript, .ez-toc-section, .ez-toc-section-end').remove();
  const pics = [];
  body.find('img').each((_, e) => { const el = $(e); const u = original(el); const file = want(u, `img/news/${slug}`); pics.push({ url: u, file, alt: el.attr('alt') ?? '', width: el.attr('width'), height: el.attr('height') }); });
  const videos = body.find('iframe, video, source').map((_, e) => $(e).attr('src') || $(e).attr('data-src')).get();
  want(m && $('meta[property="og:image"]').attr('content'), `img/news/${slug}`);
  write(`news/${slug}.json`, { slug, h1: clean($('h1').first().text()), ...m, ogImage: $('meta[property="og:image"]').attr('content') ?? null, pictures: pics, videos, html: body.html()?.trim() ?? '' });
  console.log('post', slug, (body.text().length), 'chars', pics.length, 'pics', videos.length, 'videos');
}
for (const f of files.filter((f) => f.startsWith('product-') && f.endsWith('.html'))) {
  const slug = f.slice(8, -5); const $ = raw(f); live[`product:${slug}`] = meta($);
  const gallery = $('.woocommerce-product-gallery__image').map((_, e) => { const i = $(e).find('img').first(); const u = i.attr('data-large_image') || $(e).find('a').attr('href'); return { url: u, file: want(u, 'img/products'), w: i.attr('data-large_image_width'), h: i.attr('data-large_image_height'), alt: i.attr('alt') }; }).get();
  const tabs = $('.woocommerce-Tabs-panel, .shopengine-product-tabs .panel').map((_, e) => ({ id: $(e).attr('id'), title: clean($(`a[href="#${$(e).attr('id')}"]`).first().text()), text: clean($(e).text()).slice(0, 9000), html: $(e).html() })).get();
  const price = [];
  $('script[type="application/ld+json"]').each((_, e) => { for (const m of $(e).text().matchAll(/"price"\s*:\s*"?([\d.]+)"?/g)) price.push(m[1]); });
  const related = $('.related.products a.woocommerce-LoopProduct-link, .related a, .upsells a').map((_, e) => $(e).attr('href')).get().filter((h) => /\/product\//.test(h ?? '')).map((h) => h.replace(/.*\/product\//, '').replace(/\/.*/, ''));
  const summary = $('.woocommerce-product-details__short-description, .shopengine-product-excerpt').first().text();
  const reviews = $('#comments .commentlist li, .woocommerce-Reviews .commentlist li').map((_, e) => clean($(e).text())).get();
  const video = $('iframe, video source, .elementor-widget-video').map((_, e) => $(e).attr('src') || $(e).attr('data-src') || $(e).attr('data-settings')).get().filter((v) => v && !/recaptcha|googletagmanager/.test(v));
  write(`products/${slug}.json`, { slug, h1: clean($('h1').first().text()), ...live[`product:${slug}`], sku: clean($('.sku').first().text()), categories: $('.posted_in a').map((_, e) => clean($(e).text())).get(), tags: $('.tagged_as a').map((_, e) => clean($(e).text())).get(), summary: clean(summary), gallery, tabs, related: [...new Set(related)], video, hiddenOfferPriceUsd: [...new Set(price)], reviews });
  console.log('product', slug, 'gallery', gallery.length, 'tabs', tabs.map((t) => t.title || t.id).join('|'), 'price', [...new Set(price)].join('/'), 'sku', clean($('.sku').first().text()), 'rel', [...new Set(related)].length, 'vid', video.length, 'rev', reviews.length);
}
const lines = {};
for (const f of files.filter((f) => f.startsWith('line-'))) { const slug = f.slice(5, -5); const $ = raw(f); live[`line:${slug}`] = meta($); const order = []; $('a[href*="/product/"]').each((_, e) => { const s = $(e).attr('href').replace(/.*\/product\//, '').replace(/\/.*/, ''); if (s && !order.includes(s)) order.push(s); }); lines[slug] = { h1: clean($('h1').first().text()), description: clean($('.term-description, .shopengine-archive-description, .woocommerce-products-header').text()), order }; }
write('lines.json', lines); console.log(JSON.stringify(lines, null, 1));
const forms = {};
for (const f of ['page-home.html', 'page-contact.html', 'page-careers.html']) { const $ = raw(f); live[f.slice(5, -5)] = meta($); forms[f.slice(5, -5)] = $('form').map((_, e) => ({ id: $(e).attr('id') ?? $(e).attr('name') ?? null, cls: $(e).attr('class') ?? '', fields: $(e).find('input,textarea,select').map((_, i) => ({ type: $(i).attr('type') ?? i.name, name: $(i).attr('name'), placeholder: $(i).attr('placeholder'), required: $(i).attr('required') !== undefined || $(i).attr('aria-required') === 'true', accept: $(i).attr('accept'), label: clean($(`label[for="${$(i).attr('id')}"]`).text()) })).get() })).get(); }
write('forms.json', forms);
for (const f of files.filter((f) => f.startsWith('page-') && f.endsWith('.html'))) live[f.slice(5, -5)] = meta(raw(f));
write('live-meta.json', live);
for (const f of ['page-hawk-320-640-series.html', 'page-mini-320-640-series.html']) { const $ = raw(f); console.log(f, $('a, button, form').map((_, e) => clean($(e).text()).match(/manual|download|ръков/i) ? `${e.name} ${$(e).attr('href') ?? ''} ${$(e).attr('data-downloadurl') ?? ''} ${clean($(e).text()).slice(0, 80)}` : null).get()); }
fs.writeFileSync(`${ROOT}/images.tsv`, [...img].map(([u, f]) => `${u}\t${f}`).join('\n') + '\n'); console.log(img.size, 'images');
