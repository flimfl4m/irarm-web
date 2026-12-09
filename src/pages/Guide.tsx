import { LensSelector } from '../components/LensSelector';
import { LineCard } from '../components/LineCard';
import { CtaBand, PageHead } from '../components/ui';
import { GUIDE } from '../content/copy';
import { LINES } from '../content/site';

export default function Guide() {
  return (
    <>
      <PageHead title="Choosing a thermal scope for hunting" eyebrow="Thermal Scopes"><p className="lead">{GUIDE.p1}</p></PageHead>
      <section className="sec wrap" aria-labelledby="two-h" data-sweep=""><h2 id="two-h" data-split="">{GUIDE.two}</h2><LensSelector compact /></section>
      <section className="sec wrap" aria-labelledby="gl-h">
        <h2 id="gl-h" data-split="">The two lines</h2>
        <p className="big">The <a href="/hawk-thermal-scope-line/">Hawk thermal scope line</a> covers both sensors across all four lens lengths, and the <a href="/mini-thermal-scope/">Mini line</a> covers the compact end.</p>
        <ul className="lgrid lgrid-2"><LineCard line={LINES[0]} /><LineCard line={LINES[1]} /></ul>
      </section>
      <section className="sec wrap choose" aria-labelledby="deep-h" data-reveal=""><h2 id="deep-h">Go deeper</h2><p className="big">If you hunt at night over fields and feeders, the trade-offs are worked through step by step in our guide to <a href="/blog/thermal-scopes-for-hog-hunting/">choosing a thermal scope for hog hunting</a>, and the question of reach is covered in <a href="/blog/how-far-can-you-shoot-with-a-thermal-scope/">how far you can shoot with a thermal scope</a>.</p></section>
      <CtaBand />
    </>
  );
}
