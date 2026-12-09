import { useEffect, useState } from 'react';
import * as img from '../assets/img';
import { BeamDiagram } from '../components/BeamDiagram';
import { Flagship } from '../components/Flagship';
import { LensSelector } from '../components/LensSelector';
import { Schematic, StillPic } from '../components/Schematic';
import { Chips, CtaBand, Frame, PageHead, Pic, Slot, Unavailable } from '../components/ui';
import { ABOUT, HOME, TCLIP_USE } from '../content/copy';
import { LINES, SITE } from '../content/site';
import type { PageProps } from '../routes';

const ask = <button type="button" className="btn btn-dot" data-open="pricing" data-magnet="">Request Pricing</button>;
const MODELS = [
  { model: 'mini', variant: '19', tab: 'Mini', name: 'Mini' },
  { model: 'tclip', variant: '35', tab: 'T-Clip', name: 'T-Clip' },
  { model: 'pvsf', variant: '19', tab: 'PVSF', name: 'PVSF' },
] as const;

function MiniHero({ name }: { name: string }) {
  const [at, setAt] = useState(0);
  const m = MODELS[at];
  const [near, setNear] = useState(false);
  useEffect(() => { const t = setTimeout(() => setNear(true), 2500); return () => clearTimeout(t); }, []);
  return (
    <>
      <PageHead title={name} eyebrow="Compact thermal optics">
        <p className="lead">The compact end of the range: thermal monoculars, clip-ons and fusion scopes, from 235 grams.</p>
        <div className="actions">{ask}<a className="btn btn-line" href="#products">See the products</a></div>
      </PageHead>
      <section className="sec wrap mini-stage" id="inside" aria-labelledby="inside-h" data-cursor="">
        <div className="mini-top">
          <h2 id="inside-h">Inside the {m.name}</h2>
          <fieldset className="seg"><legend className="sr-only">Model</legend><div>{MODELS.map((x, i) => <label key={x.model}><input type="radio" name="model" checked={i === at} onChange={() => setAt(i)} /><span>{x.tab}</span></label>)}</div></fieldset>
        </div>
        <Schematic key={m.model} model={m.model} variant={m.variant} mode="product" name={m.name} />
        {near && <div hidden>{MODELS.filter((x) => x !== m).map((x) => <StillPic key={x.model} model={x.model} variant={x.variant} pose="assembled" sizes="(min-width: 1024px) 900px, 100vw" alt="" eager />)}</div>}
      </section>
      <section className="sec wrap split" aria-labelledby="use-h">
        <div data-reveal=""><h2 id="use-h">Handheld, <span className="nb">clip-on</span> or on a helmet</h2><p className="big">{TCLIP_USE}</p></div>
        <div className="quad">
          <Frame><Pic img={img.helmetLeft} alt="The Mini on a helmet mount, seen from the side" sizes="(min-width: 900px) 260px, 45vw" /></Frame>
          <Frame><Pic img={img.helmetFront} alt="The Mini on a helmet mount, seen from the front" sizes="(min-width: 900px) 260px, 45vw" /></Frame>
          <Frame><Pic img={img.helmetStump} alt="A helmet with the Mini mounted, resting on a tree stump" sizes="(min-width: 900px) 260px, 45vw" /></Frame>
          <Frame><Pic img={img.helmetWorn} alt="The Mini worn on a helmet" sizes="(min-width: 900px) 260px, 45vw" /></Frame>
        </div>
      </section>
    </>
  );
}

export default function Line({ slug, data }: PageProps) {
  const line = LINES.find((l) => l.slug === slug)!;
  return (
    <>
      {slug === 'hawk-thermal-scope-line' && (
        <>
          <Flagship model="hawk" variant="50" name="Hawk" mode="line" hero={<><p className="eyebrow">Thermal rifle scopes</p><h1 tabIndex={-1}>{line.name}</h1><p className="lead">{HOME.hawk640}</p><div className="actions">{ask}<a className="btn btn-line" href="#select">Find your lens</a></div></>} />
          <section className="sec wrap" id="select" aria-labelledby="select-h"><h2 id="select-h" data-split="">Sensor and lens</h2><LensSelector matrix={data.json?.matrix} /></section>
          <section className="sec wrap split" aria-labelledby="h320-h"><div data-reveal=""><h2 id="h320-h">Hawk 320</h2><p className="big">{HOME.hawk320}</p></div><Frame><Pic img={img.bandHawk} alt="An irARM Hawk thermal scope" sizes="(min-width: 900px) 560px, 92vw" /></Frame></section>
        </>
      )}
      {slug === 'mini-thermal-scope' && <MiniHero name={line.name} />}
      {slug === 'night-vision-scope' && (
        <Flagship model="pvs14" variant="19" name="PVS-14" mode="line" hero={<><p className="eyebrow">PVS-14</p><h1 tabIndex={-1}>{line.name}</h1><p className="lead">The PVS-14 night vision monocular. Detector Type: GEN 2/3 (no tube).</p><Chips items={['40° × 40°', '335 g', 'One AA battery']} /><div className="actions">{ask}<a className="btn btn-line" href="/product/irarm-pvs-14/">View the PVS-14</a></div></>} />
      )}
      {slug === 'components-oem' && (
        <>
          <PageHead title={line.name} eyebrow="For integration"><p className="lead">{ABOUT.p[0]}</p><p>{ABOUT.p[1]}</p><div className="actions">{ask}<a className="btn btn-line" href={SITE.erglon}>Discover Erglon <span aria-hidden="true">→</span></a></div></PageHead>
          <section className="sec sec-bunker" aria-labelledby="thru-h"><div className="wrap split"><div data-reveal=""><h2 id="thru-h" data-split="">ThruVision 1280</h2><p>{HOME.thruvision}</p><Chips items={HOME.thruFacts} /></div><div className="pair"><Frame><Pic img={img.coreCube} alt="An irARM thermal core" sizes="(min-width: 900px) 300px, 60vw" /></Frame><Frame><Pic img={img.coreForest} alt="A thermal core on a wood background" sizes="(min-width: 900px) 360px, 80vw" /></Frame></div></div></section>
          <section className="sec wrap" aria-labelledby="beam-h"><h2 id="beam-h" data-split="">The rangefinder beam</h2><BeamDiagram /></section>
        </>
      )}
      <section className="sec wrap" id="products" aria-labelledby="products-h">
        <h2 id="products-h" data-split="">Products</h2>
        {data.failed ? <Unavailable what="The products" /> : <Slot name="lineup" html={data.slots.lineup} />}
      </section>
      <CtaBand />
    </>
  );
}
