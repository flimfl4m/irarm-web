/** The rangefinder's beam: the same drawing as Render::beamSvg, with the line's longer range. */
export function BeamDiagram() {
  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- it scrolls sideways on phones, so the keyboard must reach it
    <figure className="beam" tabIndex={0}>
      <svg viewBox="0 0 1000 270" role="img" aria-label="A 905 nm beam widening at 3 mrad, with a ruler from 5 m to 1800 m and a mark at 1000 m">
        <g className="beam-unit"><rect x="40" y="84" width="150" height="62" rx="12" /><rect x="18" y="94" width="26" height="42" rx="6" /><rect x="184" y="90" width="16" height="50" rx="4" /><path d="M62 146h106l14 20H48z" /></g>
        <path className="beam-fill" d="M200 110L950 74V156L200 120Z" /><path className="beam-line" pathLength="1" d="M200 110L950 74" /><path className="beam-line" pathLength="1" d="M200 120L950 156" />
        <circle className="dot" cx="200" cy="115" r="4" />
        <g className="beam-rule"><path d="M250 222H950" />{[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => <path key={k} d={`M${250 + k * 77.78} 222v8`} />)}<path d="M638 214v22M950 214v22M250 214v22" /></g>
        <g className="beam-text"><text x="250" y="258">5 m</text><text x="638" y="258" textAnchor="middle">1000 m · LRF 1000</text><text x="950" y="258" textAnchor="end">1800 m · LRF 1800</text><text x="40" y="64">17 mm aperture</text><text x="40" y="196">119 × 48 × 55 mm</text><text x="560" y="62" textAnchor="middle">905 nm · 3 mrad</text></g>
      </svg>
      <figcaption>Illustration, not to scale</figcaption>
    </figure>
  );
}
