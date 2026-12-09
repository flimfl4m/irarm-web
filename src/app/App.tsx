import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentType } from 'react';
import { flushSync } from 'react-dom';
import { Header } from '../components/Header';
import { Footer } from '../components/Footer';
import { ActionBar } from '../components/ActionBar';
import { fetchPage } from '../lib/api';
import { applyHead } from '../lib/head';
import { placeOf, scrollToY } from '../motion/scroll';
import { matchRoute, type Match, type PageData, type PageProps } from '../routes';
import { Overlays } from './Overlays';

interface View { match: Match; Page: ComponentType<PageProps>; data: PageData }
type Motion = typeof import('../motion/boot');
let motion: Motion | null = null;

/** Go to the page's hash target, or to the top. */
function land(hash: string, smooth = false) {
  const el = hash.length > 1 ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
  if (!el) return scrollToY(0, smooth);
  scrollToY(placeOf(el), smooth);
  if (!el.matches('a,button,input,[tabindex]')) el.tabIndex = -1;
  el.focus({ preventScroll: true });
}
/** A dialog has a history entry of its own (Overlays); whatever is opened from it takes that entry's place. */
const enter = (href: string) => {
  if (history.state?.dlg) return history.replaceState({}, '', href);
  history.replaceState({ ...history.state, y: scrollY }, '');
  history.pushState({}, '', href);
};

export function App({ initial }: { initial: View }) {
  const [view, setView] = useState(initial);
  const [said, setSaid] = useState('');
  const busy = useRef(0);
  const shown = useRef(initial.match.path);
  const moving = useRef(false);

  const go = useCallback(async (url: URL, how: 'push' | 'pop') => {
    const match = matchRoute(url.pathname);
    if (!match) return location.assign(url.href);
    const turn = ++busy.current;
    moving.current = true;
    const leave = motion?.pageOut(how === 'pop');
    try {
      const [mod, data] = await Promise.all([match.route.load(), fetchPage(match), leave]);
      if (turn !== busy.current) return;
      if (typeof data === 'string') return location.assign(data);
      if (how === 'push') {
        enter(url.href);
      }
      motion?.leavePage();
      flushSync(() => setView({ match, Page: mod.default, data }));
      shown.current = match.path;
      applyHead(match, data);
      const y: number | undefined = how === 'pop' ? history.state?.y ?? (url.hash ? undefined : 0) : undefined;
      const place = () => { if (y === undefined) land(url.hash); else scrollToY(y); };
      place();
      if (!url.hash) document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true });
      setSaid(document.title);
      motion?.enterPage();
      if (y !== undefined || url.hash) place(); // the sequences have their positions now
    } catch {
      location.assign(url.href); // a chunk of an older build is gone: load the page itself
    } finally {
      if (turn === busy.current) { moving.current = false; void motion?.pageIn(); }
    }
  }, []);

  useEffect(() => {
    if (history.state?.dlg) history.replaceState({ y: scrollY }, '');
    const click = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.('a');
      if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target || a.hasAttribute('download') || a.hasAttribute('data-lightbox')) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || !matchRoute(url.pathname)) return;
      if (url.pathname === location.pathname && url.search === location.search) {
        if (url.hash && document.getElementById(url.hash.slice(1))) {
          e.preventDefault();
          if (url.hash !== location.hash) enter(url.href);
          land(url.hash, true);
        } else if (!url.hash) { // the page you are on: back to its top
          e.preventDefault();
          if (location.hash) enter(url.href);
          else if (history.state?.dlg) history.replaceState({ y: 0 }, '');
          scrollToY(0, true);
        }
        return;
      }
      e.preventDefault();
      void go(url, 'push');
    };
    const pop = () => {
      if (history.state?.dlg) return history.replaceState({ y: scrollY }, ''); // Forward to a dialog that is closed: an ordinary entry again
      if (location.pathname !== shown.current) void go(new URL(location.href), 'pop');
      else if (busy.current && moving.current) { busy.current++; moving.current = false; void motion?.pageIn(); } // Back before the next page was there
      else if (history.state?.y !== undefined) scrollToY(history.state.y);
      else land(location.hash);
    };
    // each history entry remembers where it was left, however it is left
    let timer = 0, wrote = 0;
    const write = () => {
      wrote = performance.now();
      if (!moving.current && !history.state?.dlg && location.pathname === shown.current) try { history.replaceState({ ...history.state, y: scrollY }, ''); } catch { /* Safari allows 100 in 30 seconds */ }
    };
    const save = () => { clearTimeout(timer); if (performance.now() - wrote > 450) write(); timer = window.setTimeout(write, 160); };
    const ahead = (e: Event) => { // a page's code is on its way as soon as a link is aimed at
      const a = (e.target as Element).closest?.<HTMLAnchorElement>('a[href^="/"]');
      if (a) void matchRoute(new URL(a.href).pathname)?.route.load().catch(() => undefined);
    };
    const bye = () => { history.scrollRestoration = 'auto'; }; // a reload keeps its place
    const hi = () => { history.scrollRestoration = 'manual'; };
    addEventListener('scroll', save, { passive: true });
    addEventListener('pagehide', bye);
    addEventListener('pageshow', hi);
    document.addEventListener('pointerover', ahead, { passive: true });
    document.addEventListener('focusin', ahead);
    document.addEventListener('click', click);
    addEventListener('popstate', pop);
    void import('../motion/boot').then((m) => {
      motion = m;
      m.enterPage();
      m.keepPlace();
      if (location.hash && history.state?.y === undefined) m.hold(() => land(location.hash));
      document.documentElement.dataset.app = 'live';
    });
    return () => {
      document.removeEventListener('click', click);
      removeEventListener('popstate', pop);
      removeEventListener('scroll', save);
      removeEventListener('pagehide', bye);
      removeEventListener('pageshow', hi);
      document.removeEventListener('pointerover', ahead);
      document.removeEventListener('focusin', ahead);
    };
  }, [go]);

  useLayoutEffect(() => {
    document.documentElement.classList.toggle('on-paper', view.match.path === '/privacy/');
  }, [view]);

  const { Page, match, data } = view;
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <Header path={match.path} />
      <main id="main" tabIndex={-1} key={match.path}>
        <Page path={match.path} slug={match.slug} data={data} />
      </main>
      <Footer />
      <ActionBar />
      <Overlays />
      <div className="sr-only" role="status" aria-live="polite">{said}</div>
      <div className="sheet-out" aria-hidden="true"><i /><i /></div>
    </>
  );
}
