import { useState } from 'react';
import EnquiryForm from '../components/EnquiryForm';
import { PageHead } from '../components/ui';
import { FAQ } from '../content/copy';

// The manuals' files were not on the public site, so each button opens the request form with "User manual" chosen.
const MANUALS = ['HAWK Thermal Scopes User Manual', 'Mini 320/640 Series User Manual'];

export default function Support() {
  const [topic, setTopic] = useState('manual');
  return (
    <>
      <PageHead title="Support"><p className="lead">User manuals, firmware, warranty and returns.</p></PageHead>
      <section className="wrap" id="manuals" tabIndex={-1} aria-labelledby="man-h">
        <h2 id="man-h">User manuals</h2>
        <ul className="manuals">{MANUALS.map((m) => <li key={m}><h3>{m}</h3><a className="btn btn-line" href="#request" onClick={() => setTopic('manual')} aria-label={`Download Your User Manual: ${m}`}>Download Your User Manual</a><p lang="bg">Изтегляне на Потребителското Ръководство</p></li>)}</ul>
      </section>
      <section className="sec sec-bunker" id="request" tabIndex={-1} aria-labelledby="req-h"><div className="wrap ask"><div><h2 id="req-h">Manual or firmware request</h2><p>Send us your serial number and we’ll send the right user manual or firmware for your product.</p></div><EnquiryForm form="support" preset={{ topic }} /></div></section>
      <section className="sec wrap faq" aria-labelledby="war-h"><div><h2 id="war-h">Warranty and returns</h2><p>Each product’s own warranty is in its specifications. <a href="/products/">See the products</a>.</p></div><div>{FAQ.slice(2).map((f) => <details key={f.q} open><summary>{f.q}</summary><p>{f.a}</p></details>)}</div></section>
    </>
  );
}
