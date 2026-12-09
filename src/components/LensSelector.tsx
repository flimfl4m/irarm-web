import { useEffect, useRef, useState } from 'react';
import seed from '../content/seed.json';
import { GUIDE } from '../content/copy';
import { getJson } from '../lib/api';
import { useAfter } from '../lib/after';
import { calm } from '../motion/scroll';
import { StillPic } from './Schematic';

export type Scope = (typeof seed.hawk)[number];
const LENSES = [25, 35, 50, 75];
const deg = (n: number) => `${n}°`;

/** Follows a number over half a second. */
function useSweep(to: number) {
  const [v, set] = useState(to);
  const at = useRef(to);
  useEffect(() => {
    const from = at.current, start = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const t = calm() ? 1 : Math.min(1, Math.max(0, now - start) / 550);
      at.current = from + (to - from) * (1 - (1 - t) ** 3);
      set(at.current);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    if (from !== to) raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return v;
}

/** A cone with the true angle, its point at the scope. */
export function Cone({ angle: to }: { angle: number }) {
  const angle = useSweep(to);
  const h = (angle / 2) * (Math.PI / 180);
  const x = 20 + 460 * Math.cos(h), d = 460 * Math.sin(h);
  return (
    <svg className="cone" viewBox="0 0 500 170" aria-hidden="true">
      <path className="fov-fill" d={`M20 85L${x} ${85 - d}A460 460 0 0 1 ${x} ${85 + d}Z`} />
      <path className="fov-line" d={`M${x} ${85 - d}L20 85L${x} ${85 + d}`} />
      <path className="fov-axis" d="M20 85H490" />
      <circle className="dot" cx="20" cy="85" r="4" />
    </svg>
  );
}

const Stag = () => (
  <g className="stag">
    <path d="M62 92C76 84 104 88 122 84C132 81 137 70 141 56C143 49 149 45 157 46L172 54C175 57 173 61 168 61L157 62C153 76 151 92 144 104C140 112 137 116 136 124L139 158L143 190H135L128 158L124 128C108 132 92 130 80 126C78 138 72 146 72 156L76 190H68L62 158C60 146 64 136 62 124L56 140L52 162L54 190H46L43 160C44 142 50 128 50 112C49 102 53 96 62 92Z" />
    <path className="antler" d="M152 46C146 34 148 20 158 8M149 34C142 30 138 24 137 15M151 24C157 24 162 20 165 14M157 46C164 36 172 30 182 26M166 36C164 30 165 24 168 19M173 31C179 33 184 33 189 31" />
  </g>
);

/** Sensor and lens choose one of the eight Hawks; every figure is that product's own (build plan 6.3). */
export function LensSelector({ matrix, compact }: { matrix?: Scope[]; compact?: boolean }) {
  const [own, setOwn] = useState<Scope[]>();
  const list = useAfter(seed.hawk, matrix ?? own);
  const [sensor, setSensor] = useState('640');
  const [lens, setLens] = useState(50);
  const root = useRef<HTMLDivElement>(null);
  const p = list.find((x) => x.sensor === sensor && x.lens === lens);

  useEffect(() => { // the guide has no product data of its own
    if (compact) void getJson('/api/catalog.php?line=hawk-thermal-scope-line').then((r) => r.body?.ok && setOwn(r.body.line.matrix), () => undefined);
  }, [compact]);

  const radios = (name: string, legend: string, values: (string | number)[], now: string | number, set: (v: never) => void, unit: string) => (
    <fieldset className="seg"><legend>{legend}</legend><div>
      {values.map((v) => <label key={v}><input type="radio" name={name} checked={v === now} onChange={() => set(v as never)} /><span>{v}{unit}</span></label>)}
    </div></fieldset>
  );
  return (
    <div className={compact ? 'lens lens-compact' : 'lens'} ref={root} data-lens="">
      <div className="lens-ctl">
        {radios('sensor', 'Sensor', ['320', '640'], sensor, setSensor, '')}
        <p>{GUIDE.sensor}</p>
        {radios('lens', 'Lens', LENSES, lens, setLens, ' mm')}
        <p>{GUIDE.lens}</p>
      </div>
      {p ? (
        <div className="lens-out" data-slug={p.slug}>
          <div className="lens-see">
            <svg viewBox="0 0 400 300" aria-hidden="true">
              <path className="lens-ticks" d="M200 8V30M200 292V270M8 150H30M392 150H370" />
              <g style={{ transform: `translate(200px, 160px) scale(${((0.12 * 13.2) / (p.fovV ?? 13.2)) * 1.5})`, transition: 'transform .6s var(--ease)' }}><g transform="translate(-115 -100)"><Stag /></g></g>
            </svg>
            <span>Illustration</span>
          </div>
          <Cone angle={p.fovH ?? 0} />
          <div className="lens-dev"><div>{LENSES.map((l) => <StillPic key={l} model="hawk" variant={String(l)} pose="assembled" sizes="(min-width: 960px) 320px, 46vw" alt="" className={l === lens ? 'is-on' : ''} />)}</div><span>Illustration</span></div>
          <div className="lens-txt" aria-live="polite">
            <h3>{p.name}</h3>
            <dl className="lens-dl">
              <div><dt>Field of view</dt><dd>{deg(p.fovH!)} × {deg(p.fovV!)}</dd></div>
              <div><dt>Optical magnification</dt><dd>{p.mag?.toFixed(1)}x</dd></div>
              <div><dt>Size</dt><dd>{p.size}</dd></div>
              <div><dt>Weight</dt><dd>{p.weight} g</dd></div>
            </dl>
          </div>
          <a className="btn btn-line" href={`/product/${p.slug}/`}>View the {p.name}</a>
        </div>
      ) : <p className="lens-out">This combination isn’t in the line at the moment.</p>}
    </div>
  );
}
