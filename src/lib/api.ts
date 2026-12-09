import type { Json, Match, PageData } from '../routes';

export const EMPTY: PageData = { slots: {}, json: null };

export async function getJson(url: string): Promise<{ status: number; body: Json }> {
  const r = await fetch(url, { headers: { Accept: 'application/json' } });
  return { status: r.status, body: await r.json().catch(() => null) };
}

/** The page's content as the publisher printed it: its slots' HTML and the page-data JSON. */
export function readPublished(): PageData {
  const slots: Record<string, string> = {};
  document.querySelectorAll<HTMLElement>('#root [data-slot]').forEach((el) => { slots[el.dataset.slot!] = el.innerHTML; });
  const raw = document.getElementById('page-data')?.textContent;
  return { slots, json: raw ? JSON.parse(raw) : null };
}

/** A published page's content from the API. A string answer is an address to go to instead. */
export async function fetchPage(m: Match): Promise<PageData | string> {
  const { kind } = m.route;
  if (kind === 'static') return EMPTY;
  const url = { products: '/api/catalog.php?page=1', line: `/api/catalog.php?line=${m.slug}`, product: `/api/product.php?slug=${m.slug}`, news: '/api/news.php', post: `/api/post.php?section=${m.section}&slug=${m.slug}` }[kind];
  try {
    const { status, body } = await getJson(url);
    if (status === 404 && kind === 'product') return '/404/';
    if (status === 404 && kind === 'post') return '/latest-news/';
    if (status !== 200 || !body?.ok) throw new Error(`answer ${status}`);
    if (body.redirect) return kind === 'product' ? `/product/${body.redirect}/` : body.redirect;
    switch (kind) {
      case 'products': return { slots: { lineup: body.html }, json: { lines: body.lines.filter((l: Json) => l.count > 0) } };
      case 'line': return { slots: { lineup: body.line.lineupHtml }, json: body.line };
      case 'product': return { slots: { hero: body.heroHtml, details: body.detailsHtml }, json: body.product };
      case 'news': return { slots: { list: body.listHtml }, json: { count: body.posts.length } };
      case 'post': return { slots: { body: body.bodyHtml }, json: body.post };
    }
  } catch (e) {
    console.info('Content unavailable', e);
    return { ...EMPTY, failed: true };
  }
}
