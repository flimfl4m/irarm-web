import { renderToString } from 'react-dom/server';
import { App } from './app/App';
import { headFor } from './lib/head';
import { matchRoute, ROUTES, type Json } from './routes';

export { SEO } from './content/seo';
export { ORGANIZATION, LINES } from './content/site';
export { ROUTES };
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** A page as HTML. `slots` are the markers the publisher fills; without them published pages render empty slots. */
export async function render(path: string, slots: string[] = [], json: Json = null) {
  const match = matchRoute(path);
  if (!match) throw new Error(`no route for ${path}`);
  const data = { slots: Object.fromEntries(slots.map((s) => [s, `<!--slot:${s}-->`])), json };
  const Page = (await match.route.load()).default;
  const html = renderToString(<App initial={{ match, Page, data }} />);
  const { title, tags } = headFor(match, data);
  const head = `<title>${esc(title)}</title>` + tags.map((t) => `<${t.tag} data-head${Object.entries(t.attrs).map(([k, v]) => ` ${k}="${esc(v)}"`).join('')}>${t.tag === 'script' ? `${t.text}</script>` : ''}`).join('');
  return { html, head };
}
