import { useEffect, useRef } from 'react';
import * as img from '../assets/img';
import { Flagship } from '../components/Flagship';
import { LineCard } from '../components/LineCard';
import { ScopeViewer } from '../components/ScopeViewer';
import { Chips, CtaBand, Frame, Pic } from '../components/ui';
import { ABOUT, GUIDE, HOME } from '../content/copy';
import { LINES, SITE } from '../content/site';
import seed from '../content/seed.json';
import { useFresh } from '../lib/counts';
import type { Json } from '../routes';

const LADDER = [['top', 'Start'], ['inside', 'Inside the Hawk'], ['through', 'Through the scope'], ['lines', 'The lines'], ['oem', 'Cores for OEM'], ['choose', 'Choosing a scope'], ['news', 'Latest articles']];
type Post = (typeof seed.posts)[number];
const newest = (b: Json): Post[] => b.posts;

function Latest() {
  const posts = useFresh<Post[]>(seed.posts, newest);
  return (
    <ul className="ngrid">
      {posts.map((p) => {
        const href = `/${p.section}/${p.slug}/`;
        return (
          <li className="ncard" key={href} data-reveal=""><article>
            <a className="frame" href={href} tabIndex={-1} aria-hidden="true">{p.cover && <img src={`${p.cover.path_base}.${Math.max(...p.cover.widths)}.${p.cover.ext}`} srcSet={p.cover.widths.map((w) => `${p.cover.path_base}.${w}.${p.cover.ext} ${w}w`).join(', ')} sizes="(min-width: 1100px) 400px, 92vw" width={p.cover.width} height={p.cover.height} alt="" loading="lazy" decoding="async" />}</a>
            <p className="ncard-d">{p.date}</p>
            <h3><a href={href}>{p.title}</a></h3>
            <p>{p.excerpt}</p>
            <a className="more" href={href} aria-label={`Read More: ${p.title}`}>Read More »</a>
          </article></li>
        );
      })}
    </ul>
  );
}

function Strip() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.querySelectorAll('ul + ul').forEach((u) => u.setAttribute('inert', '')); }, []);
  return <div className="strip" ref={ref} data-strip=""><div className="strip-in"><Chips items={HOME.strip} className="strip-ul" />{[1, 2, 3, 4, 5].map((n) => <ul key={n} className="strip-ul strip-2" aria-hidden="true">{HOME.strip.map((s) => <li key={s}>{s}</li>)}</ul>)}</div></div>;
}

export default function Home() {
  return (
    <>
      <nav className="ladder" aria-label="Page sections">{LADDER.map(([id, t], i) => <a key={id} href={`#${id}`}><i>{String(i + 1).padStart(2, '0')}</i> <span>{t}</span></a>)}</nav>
      <Flagship
        model="hawk" variant="50" name="Hawk" mode="home" tele={['640 × 480 · 12 µm', '50 mm · F/1.00']}
        hero={<>
          <p className="eyebrow">irARM™</p>
          <h1 tabIndex={-1}><span>See it.</span> <span>Aim it.</span> <span>Shoot it.</span></h1>
          <p className="hero-sub">ThruVision Core &amp; Thermal Scope Line</p>
          <p className="lead">{HOME.lead}</p>
          <div className="actions"><button type="button" className="btn btn-dot" data-open="pricing" data-magnet="">Request Pricing</button><a className="btn btn-line" href="/hawk-thermal-scope-line/">Explore the Hawk line <span aria-hidden="true">→</span></a></div>
        </>}
      >
        <ol className="acts">{HOME.acts.map((a) => <li className="act" key={a.n}><p className="act-n">{a.n}</p><h3>{a.title}</h3><p>{a.text}</p></li>)}</ol>
      </Flagship>
      <Strip />
      <section className="sec wrap through" id="through" aria-labelledby="through-h">
        <div className="through-t" data-reveal=""><h2 id="through-h" data-split="">Through the scope</h2><p>Four thermal palettes, as they look on the scope’s own screen.</p></div>
        <ScopeViewer />
      </section>
      <section className="sec wrap" id="lines" aria-labelledby="lines-h">
        <div className="lines-top">
          <h2 id="lines-h" data-split="">The lines</h2>
          <Frame className="feed-a"><Pic img={img.hawkAiming} alt="A shooter aiming a rifle fitted with an irARM Hawk thermal scope" sizes="(min-width: 900px) 420px, 92vw" /></Frame>
          <Frame className="feed-b"><Pic img={img.hawkForest} alt="Hawk 320-50 thermal scope in the forest" sizes="(min-width: 900px) 340px, 92vw" /></Frame>
        </div>
        <ul className="lgrid">{LINES.map((l) => <LineCard key={l.slug} line={l} text={l.model === 'hawk' ? [HOME.hawk640, HOME.hawk320] : undefined} />)}</ul>
      </section>
      <section className="sec sec-bunker" id="oem" aria-labelledby="oem-h">
        <div className="wrap split">
          <div data-reveal="">
            <p className="eyebrow">ThruVision 1280</p>
            <h2 id="oem-h" data-split="">Cores for OEM</h2>
            <p>{HOME.thruvision}</p>
            <Chips items={HOME.thruFacts} />
            <p>{ABOUT.p[0]}</p>
            <a className="link" href={SITE.erglon}>Discover Erglon <span aria-hidden="true">→</span></a>
          </div>
          <div className="pair"><Frame><Pic img={img.coreCube} alt="An irARM thermal core" sizes="(min-width: 900px) 300px, 60vw" /></Frame><Frame><Pic img={img.coreForest} alt="A thermal core on a wood background" sizes="(min-width: 900px) 360px, 80vw" /></Frame></div>
        </div>
      </section>
      <section className="sec wrap choose" id="choose" aria-labelledby="choose-h" data-reveal="">
        <h2 id="choose-h">Choosing a scope</h2>
        <p className="big">{GUIDE.two} The sensor, 320 or 640, sets how many pixels land on the animal; the lens, from 25 to 75 mm, trades field of view against reach.</p>
        <a className="link" href="/thermal-scopes/">Read the guide <span aria-hidden="true">→</span></a>
      </section>
      <section className="sec wrap" id="news" aria-labelledby="news-h">
        <h2 id="news-h" data-split="">Latest articles</h2>
        <Latest />
        <p className="after"><a className="btn btn-line" href="/latest-news/">More Articles</a></p>
      </section>
      <CtaBand />
    </>
  );
}
