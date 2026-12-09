import { useEffect, useState } from 'react';
import EnquiryForm from '../components/EnquiryForm';
import { PageHead, Reticle } from '../components/ui';
import { CONTACT, FAQ } from '../content/copy';
import { SITE } from '../content/site';

export default function Contact() {
  const [q, setQ] = useState({ subject: '', gone: false });
  useEffect(() => {
    const p = new URLSearchParams(location.search);
     
    setQ({ subject: (p.get('subject') ?? '').slice(0, 150), gone: p.get('unsubscribed') === '1' });
  }, []);
  return (
    <>
      {q.gone && <p className="notice" role="status">You are unsubscribed. We won’t send you any more news.</p>}
      <PageHead title="Contact us"><p className="lead">{CONTACT.p1}</p><p>{CONTACT.p2}</p></PageHead>
      <div className="wrap contact">
        <section aria-labelledby="where-h" className="where">
          <h2 id="where-h" className="as-is">{SITE.legal}</h2>
          <address>{SITE.address}</address>
          <p>{SITE.hours}</p>
          <p><a className="big-link" href={`mailto:${SITE.email}`}>{SITE.email}</a></p>
          <p>{SITE.phoneLabel}: <a className="big-link" href={SITE.tel}>{SITE.phone}</a></p>
          <a className="loc" href={SITE.maps} rel="noopener"><Reticle /><span><b>Kazanlak</b> Open in Google Maps</span></a>
          <ul className="soc">{SITE.socials.map(([t, h]) => <li key={t}><a href={h} rel="noopener">{t}</a></li>)}</ul>
        </section>
        <section aria-labelledby="send-h" id="message" className="contact-form"><h2 id="send-h">Send us an Email</h2><p>Please read our <a href="#faq">FAQ</a> before sending us a message.</p><EnquiryForm form="contact" preset={{ subject: q.subject }} /></section>
      </div>
      <section className="sec sec-bunker" id="faq" aria-labelledby="faq-h"><div className="wrap faq">
        <div><h2 id="faq-h">Frequently Asked Questions</h2><p>{CONTACT.faqIntro}</p></div>
        <div>{FAQ.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}</div>
      </div></section>
    </>
  );
}
