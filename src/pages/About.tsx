import * as img from '../assets/img';
import { LineCard } from '../components/LineCard';
import { Chips, CtaBand, Frame, PageHead, Pic } from '../components/ui';
import { ABOUT } from '../content/copy';
import { LINES, SITE } from '../content/site';

export default function About() {
  return (
    <>
      <PageHead title="About Us"><Chips items={['Since 2009']} /></PageHead>
      <div className="wrap"><div className="frame about-banner" data-heat=""><Pic img={img.aboutBanner} alt="irARM thermal imaging products" sizes="(min-width: 1300px) 1240px, 94vw" eager /><span className="heat" aria-hidden="true" /></div></div>
      <section className="sec wrap split" aria-labelledby="ab-h">
        <h2 id="ab-h" data-split="">{ABOUT.h2}</h2>
        <div data-reveal=""><p className="big">{ABOUT.p[0]}</p><p>{ABOUT.p[1]}</p><p>{ABOUT.p[2]}</p><p>Learn more about Erglon and its technology development.</p><a className="link" href={SITE.erglon}>Discover Erglon <span aria-hidden="true">→</span></a></div>
      </section>
      <section className="sec sec-bunker" aria-labelledby="fair-h"><div className="wrap">
        <h2 id="fair-h" data-split="">At the trade fairs</h2>
        <div className="fairs">
          <a href="/blog/irarm-hemus-2026/"><Frame caption="HEMUS 2026, Plovdiv"><Pic img={img.standHemus} alt="The irARM stand at HEMUS 2026 in Plovdiv" sizes="(min-width: 900px) 600px, 92vw" /></Frame></a>
          <a href="/latest-news/nuremberg-annual-iwa-outdoor/"><Frame caption="IWA OutdoorClassic, Nuremberg"><Pic img={img.standIwa} alt="The irARM stand at IWA OutdoorClassic in Nuremberg" sizes="(min-width: 900px) 600px, 92vw" /></Frame></a>
        </div>
      </div></section>
      <section className="sec wrap" aria-labelledby="al-h"><h2 id="al-h" data-split="">The lines</h2><ul className="lgrid">{LINES.map((l) => <LineCard key={l.slug} line={l} />)}</ul></section>
      <CtaBand />
    </>
  );
}
