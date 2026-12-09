import { createRoot, hydrateRoot } from 'react-dom/client';
import './styles/index.css';
import { App } from './app/App';
import { EMPTY, fetchPage, readPublished } from './lib/api';
import { applyHead } from './lib/head';
import { matchRoute } from './routes';

// How this document is to be taken over (build plan 5.3, 9.5): 'hydrate' (a finished page), 'fetch' (the build's empty copy
// of a published page), 'fallback' (the home page's HTML at a product or post address) or 'render' (development).
async function start() {
  const html = document.documentElement;
  const root = document.getElementById('root')!;
  const mode = html.dataset.render;
  const match = matchRoute(mode === 'hydrate' || mode === 'fetch' ? html.dataset.path! : location.pathname) ?? matchRoute('/404/')!;
  const hydrate = mode === 'hydrate';
  const [mod, data] = await Promise.all([match.route.load(), hydrate ? (match.route.kind === 'static' ? EMPTY : readPublished()) : fetchPage(match)]);
  if (typeof data === 'string') {
    location.replace(data + location.hash);
    return;
  }
  const app = <App initial={{ match, Page: mod.default, data }} />;
  if (hydrate) {
    hydrateRoot(root, app, { onRecoverableError: (e) => console.error('Hydration problem', e) });
  } else {
    applyHead(match, data);
    html.classList.remove('is-fallback');
    createRoot(root).render(app);
  }
}
void start();
