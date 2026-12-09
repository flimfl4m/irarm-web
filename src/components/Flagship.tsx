import type { ReactNode } from 'react';
import { Schematic, StillPic, type ModelId } from './Schematic';

/**
 * A hero with the assembled device, then its exploded view. Without WebGL (or with reduced motion) these are two ordinary
 * sections; with html.gl the stage sticks while the track scrolls and one canvas carries the device from one to the other.
 */
export function Flagship({ model, variant, name, mode, hero, tele, children }: { model: ModelId; variant: string; name: string; mode: 'home' | 'line'; hero: ReactNode; tele?: string[]; children?: ReactNode }) {
  return (
    <div className={`flag flag-${mode}`} data-flag="">
      <section className="hero" id="top">
        <div className="wrap hero-in">
          <div className="hero-text">{hero}</div>
          <div className="hero-img" data-cursor="">
            <StillPic model={model} variant={variant} pose="assembled" sizes="(min-width: 1024px) 56vw, 100vw" alt={`Illustration of the ${name}`} eager />
            {tele && <ul className="tele">{tele.map((t) => <li key={t} data-scramble="">{t}</li>)}</ul>}
          </div>
        </div>
      </section>
      <section className="stage" id="inside" aria-labelledby="inside-h" data-cursor="">
        <h2 id="inside-h" className="stage-h">Inside the {name}</h2>
        <Schematic model={model} variant={variant} mode={mode} name={name} />
      </section>
      <div className="track">{children}</div>
    </div>
  );
}
