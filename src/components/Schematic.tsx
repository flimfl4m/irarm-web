import parts from '../content/schematics.json';
import stills from '../content/stills.json';
import { units } from '../lib/units';

export type ModelId = keyof typeof parts;
interface Still { base: string; marks?: Record<string, number[]> }
const STILLS = stills as unknown as Record<string, Record<string, { assembled: Still; exploded: Still }>>;

const srcset = (s: Still, ext: string) => [800, 1600].map((w) => `${s.base}.${w}.${ext} ${w}w`).join(', ');

export function StillPic({ model, variant, pose, sizes, alt, eager, className }: { model: ModelId; variant: string; pose: 'assembled' | 'exploded'; sizes: string; alt: string; eager?: boolean; className?: string }) {
  const s = STILLS[model]?.[variant]?.[pose];
  if (!s) return null;
  return (
    <picture>
      <source type="image/avif" srcSet={srcset(s, 'avif')} sizes={sizes} />
      <img className={className} src={`${s.base}.800.webp`} srcSet={srcset(s, 'webp')} sizes={sizes} width={1600} height={1000} alt={alt} {...(eager ? { fetchPriority: 'high' as const } : { loading: 'lazy' as const })} decoding="async" />
    </picture>
  );
}

/** The still tier of a schematic: the same markup as Render::schematic, with the line's default label texts. */
export function Schematic({ model, variant, mode, name }: { model: ModelId; variant: string; mode: 'home' | 'line' | 'product'; name: string }) {
  const marks = STILLS[model]?.[variant]?.exploded.marks ?? {};
  const list = parts[model].parts;
  return (
    <figure className="sch" data-schematic={mode} data-model={model} data-variant={variant}>
      <div className="sch-stage">
        <div className="sch-gl" />
        <div className="sch-box">
          <StillPic model={model} variant={variant} pose="exploded" sizes="(min-width: 1024px) 900px, 100vw" alt={`Illustrative exploded view of the ${name}`} className="sch-still" />
          {mode === 'product' && <StillPic model={model} variant={variant} pose="assembled" sizes="(min-width: 1024px) 900px, 100vw" alt="" className="sch-shut" />}
          {list.map((p, i) => (
            <span key={p.key} className="sch-mark" data-part={p.key} style={{ left: `${marks[p.key]?.[0] ?? 50}%`, top: `${marks[p.key]?.[1] ?? 50}%` }}>{i + 1}</span>
          ))}
        </div>
        {mode === 'product' && <button type="button" className="btn btn-line sch-toggle" aria-pressed="true">Assemble</button>}
      </div>
      <ol className="sch-labels">
        {list.map((p, i) => (
          <li key={p.key} data-part={p.key}>
            <button type="button" className="sch-label"><span className="sch-n">{i + 1}</span> <span className="sch-t">{p.title}</span> <span className="sch-d">{units(p.text)}</span></button>
          </li>
        ))}
      </ol>
      <figcaption className="sch-cap"><span>Illustrative exploded view</span></figcaption>
    </figure>
  );
}
