import { useEffect, useState } from 'react';
import { Dialog } from './Dialog';

/** The gallery's pictures come from the published HTML: every [data-lightbox] link beside the one that was pressed. */
export default function Lightbox({ from, onClose }: { from: HTMLElement; onClose: () => void }) {
  const [items] = useState(() => [...from.closest('ul')!.querySelectorAll<HTMLAnchorElement>('[data-lightbox]')].map((a) => ({ src: a.href, alt: a.querySelector('img')?.alt ?? '', caption: a.dataset.caption ?? '', w: Number(a.dataset.w), h: Number(a.dataset.h), surface: a.dataset.surface })));
  const [at, setAt] = useState(Number(from.dataset.lightbox));
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (d) setAt((i) => (i + d + items.length) % items.length);
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [items.length]);
  useEffect(() => { for (const d of [1, -1, 2, -2]) new Image().src = items[(at + d + items.length * 2) % items.length].src; }, [at, items]); // the neighbours
  const i = items[at];
  return (
    <Dialog title="Gallery" className="dlg-box" onClose={onClose}>
      <figure className={`box plate-${i.surface}`}><img key={i.src} src={i.src} alt={i.alt} width={i.w} height={i.h} /></figure>
      <p className="box-c" role="status">{at + 1} / {items.length}{i.caption && ` · ${i.caption}`}</p>
      <div className="box-nav">
        <button type="button" className="btn btn-line" onClick={() => setAt((at - 1 + items.length) % items.length)}>Previous</button>
        <button type="button" className="btn btn-line" onClick={() => setAt((at + 1) % items.length)}>Next</button>
      </div>
    </Dialog>
  );
}
