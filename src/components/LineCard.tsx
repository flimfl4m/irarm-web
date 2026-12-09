import { lrf } from '../assets/img';
import { LINES } from '../content/site';
import { useCounts } from '../lib/counts';
import { StillPic } from './Schematic';
import { Pic } from './ui';

export function LineCard({ line, text }: { line: (typeof LINES)[number]; text?: string[] }) {
  const n = useCounts()[line.slug] ?? 0;
  const sizes = '(min-width: 1000px) 560px, 92vw';
  return (
    <li className="lcard" data-reveal="">
      <a href={`/${line.slug}/`}>
        <span className="lcard-img">
          {line.model ? <><StillPic model={line.model} variant={line.variant} pose="assembled" sizes={sizes} alt="" /><StillPic model={line.model} variant={line.variant} pose="exploded" sizes={sizes} alt="" className="lcard-x" /></> : <Pic img={lrf} alt="" sizes={sizes} className="lcard-lrf" />}
        </span>
        <span className="lcard-n">{n} {n === 1 ? 'Product' : 'Products'}</span>
        <h3>{line.name}</h3>
      </a>
      {text?.map((t) => <p key={t}>{t}</p>)}
    </li>
  );
}
