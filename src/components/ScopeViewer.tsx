import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import * as img from '../assets/img';
import { calm } from '../motion/scroll';
import { Pic } from './ui';

const SETS = [
  { key: 'white', name: 'WHITE HOT', shots: [img.cap2786, img.cap2741, img.cap2723] },
  { key: 'black', name: 'BLACK HOT', shots: [img.cap2788, img.cap2798, img.cap2719] },
  { key: 'rainbow', name: 'RAINBOW', shots: [img.cap2789, img.cap2734, img.cap2720] },
  { key: 'sepia', name: 'SEPIA', shots: [img.cap2794, img.cap2739, img.cap2803] },
];

interface Layer { id: number; set: number; shot: number }

function Capture({ layer, alt, onDone }: { layer: Layer; alt: string; onDone: (id: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; });
  useLayoutEffect(() => {
    if (!layer.id) return;
    const el = ref.current!;
    let off = false;
    el.style.visibility = 'hidden';
    void el.querySelector('img')!.decode().catch(() => undefined).then(async () => {
      if (off) return;
      el.style.visibility = '';
      if (!calm()) await el.animate([{ clipPath: 'circle(0% at 50% 50%)' }, { clipPath: 'circle(75% at 50% 50%)' }], { duration: 650, easing: 'cubic-bezier(.3,.7,.2,1)' }).finished.catch(() => undefined);
      if (!off) done.current(layer.id);
    });
    return () => { off = true; };
  }, [layer.id]);
  return <div className="view-cap" ref={ref}><Pic img={SETS[layer.set].shots[layer.shot]} alt={alt} sizes="(min-width: 720px) 640px, 92vw" eager={layer.id > 0} /></div>;
}

/** Real captures from the scope, by the palette names its own screen prints (content/CAPTURES.md). */
export function ScopeViewer() {
  const [layers, setLayers] = useState<Layer[]>([{ id: 0, set: 0, shot: 0 }]);
  const { id, set, shot } = layers[layers.length - 1];
  const now = SETS[set];
  const show = (s: number, n: number) => { if (s !== set || n !== shot) setLayers([...layers, { id: id + 1, set: s, shot: n }]); };
  const done = (top: number) => setLayers((l) => l.filter((x) => x.id >= top));
  return (
    <div className={`view view-${now.key}`} data-cursor="">
      <fieldset className="seg view-seg"><legend className="sr-only">Thermal palette</legend><div>
        {SETS.map((s, i) => <label key={s.key}><input type="radio" name="palette" checked={i === set} onChange={() => show(i, shot)} /><span>{s.name}</span></label>)}
      </div></fieldset>
      <figure>
        <div className="view-ramp"><div className="view-scr">
          {layers.map((l) => <Capture key={l.id} layer={l} onDone={done} alt={l.id === id ? `${now.name.toLowerCase().replace(/^./, (c) => c.toUpperCase())} capture from the scope’s screen, scene ${shot + 1} of 3` : ''} />)}
        </div></div>
        <figcaption>Captured through an irARM Hawk.</figcaption>
      </figure>
      <div className="view-shots">
        {now.shots.map((s, i) => <button type="button" key={i} aria-pressed={i === shot} onClick={() => show(set, i)}><Pic img={s} alt={`Scene ${i + 1}`} sizes="120px" /></button>)}
      </div>
    </div>
  );
}
