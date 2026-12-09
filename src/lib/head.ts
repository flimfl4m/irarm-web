import { ORGANIZATION, SITE } from '../content/site';
import { SEO } from '../content/seo';
import { FAQ } from '../content/copy';
import type { Match, PageData } from '../routes';

export interface Tag { tag: 'meta' | 'link' | 'script'; attrs: Record<string, string>; text?: string }

/** Title and head tags of a page. The publisher writes the same set for its own pages (Publisher::head). */
export function headFor(m: Match, data: PageData): { title: string; tags: Tag[] } {
  const s = SEO[m.path] ?? { title: data.json?.title ?? 'irARM', description: data.json?.description ?? '' };
  const url = SITE.url + m.path;
  const meta = (attrs: Record<string, string>): Tag => ({ tag: 'meta', attrs });
  const tags: Tag[] = [meta({ name: 'description', content: s.description })];
  if (s.noindex) tags.push(meta({ name: 'robots', content: 'noindex' }));
  else tags.push({ tag: 'link', attrs: { rel: 'canonical', href: url } });
  const og: [string, string][] = [['type', 'website'], ['site_name', 'irARM'], ['locale', 'en_US'], ['title', s.title], ['description', s.description], ['url', url], ['image', `${SITE.url}/og/${m.path === '/' ? 'home' : 'default'}.jpg`], ['image:width', '1200'], ['image:height', '630']];
  og.forEach(([k, v]) => tags.push(meta({ property: `og:${k}`, content: v })));
  tags.push(meta({ name: 'twitter:card', content: 'summary_large_image' }));
  const ld: object[] = [ORGANIZATION];
  if (m.path === '/') ld.push({ '@context': 'https://schema.org', '@type': 'WebSite', name: 'irARM', url: `${SITE.url}/` });
  if (s.crumb) ld.push({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: s.crumb, item: url }] });
  if (m.path === '/contact/') ld.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) });
  ld.forEach((o) => tags.push({ tag: 'script', attrs: { type: 'application/ld+json' }, text: JSON.stringify(o).replace(/</g, '\\u003c') }));
  return { title: s.title, tags };
}

export function applyHead(m: Match, data: PageData) {
  const { title, tags } = headFor(m, data);
  document.title = title;
  document.head.querySelectorAll('[data-head]').forEach((e) => e.remove());
  for (const t of tags) {
    const el = document.createElement(t.tag);
    el.setAttribute('data-head', '');
    Object.entries(t.attrs).forEach(([k, v]) => el.setAttribute(k, v));
    if (t.text) el.textContent = t.text;
    document.head.append(el);
  }
}
