import { useEffect, useRef, useState } from 'react';
import { CtaBand, PageHead, Slot, Unavailable } from '../components/ui';
import seed from '../content/seed.json';
import { useAfter } from '../lib/after';
import type { PageProps } from '../routes';

export default function Products({ data }: PageProps) {
  const lines = useAfter<typeof seed.lines>(seed.lines, data.json?.lines);
  const [on, setOn] = useState('');
  useEffect(() => {
    const read = () => setOn(lines.find((l) => `#${l.slug}` === location.hash)?.slug ?? '');
    read();
    addEventListener('hashchange', read);
    return () => removeEventListener('hashchange', read);
  }, [lines]);
  const last = useRef(0);
  useEffect(() => { void import('../motion/flip').catch(() => undefined); }, []);
  const pick = async (slug: string) => {
    const turn = ++last.current, current = () => turn === last.current;
    const { filterLines } = await import('../motion/flip');
    if (current()) await filterLines(slug, current);
    if (!current()) return;
    setOn(slug);
    history.replaceState(history.state, '', slug ? `#${slug}` : location.pathname);
  };
  useEffect(() => { document.querySelectorAll<HTMLElement>('[data-line-section]').forEach((s) => { s.hidden = on !== '' && s.dataset.lineSection !== on; }); }, [on]);
  return (
    <>
      <PageHead title="Our products"><p className="lead">Thermal rifle scopes, compact monoculars and clip-ons, night vision and components.</p></PageHead>
      <div className="wrap cat">
        <div className="cat-chips" role="group" aria-label="Filter by line">
          <button type="button" aria-pressed={on === ''} onClick={() => void pick('')}>All</button>
          {lines.map((l) => <button type="button" key={l.slug} aria-pressed={on === l.slug} onClick={() => void pick(l.slug)}>{l.name}</button>)}
        </div>
        {data.failed ? <Unavailable what="The catalogue" /> : <Slot name="lineup" html={data.slots.lineup} />}
      </div>
      <CtaBand />
    </>
  );
}
