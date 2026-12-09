import { useEffect, useState, type ComponentType } from 'react';
import { stopGlide } from '../motion/scroll';

const load = { pricing: () => import('../components/PricingDialog'), search: () => import('../components/SearchOverlay'), lightbox: () => import('../components/Lightbox') };
type Close = (by?: 'link') => void;
type Open = { Box: ComponentType<{ onClose: Close }> };

/**
 * Dialogs, opened by attributes anywhere in the page, the published HTML included: data-open="pricing|search",
 * data-pricing="<slug>" (only when the page has no pricing form of its own) and data-lightbox. Focus returns to the opener.
 * An open dialog is a history entry: Back closes it and stays on the page. Its code is fetched when its button is aimed at.
 */
export function Overlays() {
  const [open, setOpen] = useState<Open | null>(null);
  const [wait, setWait] = useState(false);
  useEffect(() => {
    let turn = 0;
    const show = async (make: () => Promise<Open['Box']>) => {
      const mine = ++turn;
      setWait(true);
      const Box = await make().catch(() => null);
      if (mine !== turn) return;
      setWait(false);
      if (!Box) return;
      stopGlide();
      if (!history.state?.dlg) { history.replaceState({ ...history.state, y: scrollY }, ''); history.pushState({ dlg: true }, ''); }
      setOpen({ Box });
    };
    const search = (term: string) => show(async () => { const D = (await load.search()).default; return (p) => <D term={term} {...p} />; });
    const click = (e: MouseEvent) => {
      const t = (e.target as Element).closest<HTMLElement>('[data-open],[data-lightbox],[data-video]');
      if (!t) return;
      if (t.dataset.video) {
        const f = document.createElement('iframe');
        Object.assign(f, { src: t.dataset.video, title: t.dataset.title, allow: 'fullscreen; encrypted-media', allowFullscreen: true });
        t.parentElement!.replaceChildren(f);
        f.focus();
        return;
      }
      e.preventDefault();
      if (t.dataset.open === 'search') void search('');
      else if (t.dataset.open) void show(async () => { const D = (await load.pricing()).default; return (p) => <D product={t.dataset.product ?? ''} {...p} />; });
      else void show(async () => { const D = (await load.lightbox()).default; return (p) => <D from={t} {...p} />; });
    };
    const pop = () => { turn++; setWait(false); setOpen(null); };
    const ahead = (e: Event) => {
      const t = (e.target as Element).closest?.<HTMLElement>('[data-open],[data-lightbox]');
      if (t) void load[(t.dataset.open ?? 'lightbox') as keyof typeof load]?.().catch(() => undefined);
    };
    const on = ['pointerover', 'pointerdown', 'focusin'];
    document.addEventListener('click', click);
    addEventListener('popstate', pop);
    on.forEach((n) => document.addEventListener(n, ahead, { passive: true }));
    const term = new URLSearchParams(location.search).get('s'); // the old site's search address
    if (term && location.pathname === '/') void search(term);
    return () => { turn++; document.removeEventListener('click', click); removeEventListener('popstate', pop); on.forEach((n) => document.removeEventListener(n, ahead)); };
  }, []);
  const close: Close = (by) => { setOpen(null); if (by !== 'link' && history.state?.dlg) history.back(); };
  return <>{wait && <div className="dlg-wait" role="status">Loading…</div>}{open && <open.Box onClose={close} />}</>;
}
