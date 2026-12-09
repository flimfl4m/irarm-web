import { useState } from 'react';
import { hawkForest } from '../assets/img';
import EnquiryForm from '../components/EnquiryForm';
import { Frame, PageHead, Pic } from '../components/ui';
import { CAREERS } from '../content/copy';
import jobs from '../content/jobs.json';

export default function Careers() {
  const [position, setPosition] = useState('');
  return (
    <>
      <PageHead title="Join Our Team" eyebrow="Careers"><p className="lead">{CAREERS.p[0]}</p></PageHead>
      <section className="wrap split careers-top" aria-label="Working at irARM"><div><p>{CAREERS.p[1]}</p><p>{CAREERS.p[2]}</p></div><Frame><Pic img={hawkForest} alt="Hawk 320-50 thermal scope in the forest" sizes="(min-width: 900px) 520px, 92vw" eager /></Frame></section>
      <section className="sec wrap split" aria-labelledby="grow-h"><h2 id="grow-h">{CAREERS.h2}</h2><div>{CAREERS.grow.map((t) => <p key={t}>{t}</p>)}</div></section>
      <section className="sec sec-bunker" id="openings" aria-labelledby="jobs-h"><div className="wrap jobs">
        <h2 id="jobs-h">Current Job Openings</h2>
        {jobs.map((j) => (
          <details key={j.key}><summary>{j.title}</summary><div className="job">
            {j.sections.map((s) => <div key={s.title}><h3>{s.title}</h3><ul>{s.items.map((i) => <li key={i}>{i}</li>)}</ul></div>)}
            {j.notes.map((n) => <p key={n}>{n}</p>)}
            <a className="btn btn-dot" href="#apply" onClick={() => setPosition(j.key)} aria-label={`Apply: ${j.title}`}>Apply</a>
          </div></details>
        ))}
      </div></section>
      <section className="sec wrap ask" id="apply" tabIndex={-1} aria-labelledby="apply-h"><h2 id="apply-h">Apply</h2><EnquiryForm form="careers" preset={{ position }} /></section>
    </>
  );
}
