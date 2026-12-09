/** The irARM lockup, rebuilt as geometry from the 300 px raster (OC-18: the owner's vector original should replace it). */
const ticks = 'M250 155H292M250 179H292M250 202H292M155 250V290M179 250V290M202 250V290M339 250V290M362 250V290M386 250V290';
const ir = 'M271 333V477M330 447V334H420Q452 334 452 366';
export function Logo({ id, mark = false }: { id: string; mark?: boolean }) {
  return (
    <svg className={mark ? 'logo logo-mark' : 'logo'} viewBox={mark ? '0 0 540 540' : '0 0 1200 540'} role="img" aria-label="irARM™">
      <clipPath id={id}><circle cx="270" cy="270" r="133" /></clipPath>
      <g fill="none" stroke="#f3f5f4" strokeLinecap="round" strokeLinejoin="round">
        <path strokeWidth="20" strokeLinecap="butt" d={mark ? 'M10 270A260 260 0 1 0 530 270A260 260 0 1 0 10 270' : 'M530 278A260 260 0 1 0 461 446'} />
        <path strokeWidth="7" strokeLinecap="butt" d={mark ? 'M117 270A153 153 0 1 0 423 270A153 153 0 1 0 117 270' : 'M419 306A153 153 0 1 0 247 421'} />
        <circle cx="270" cy="270" r="133" fill="#f3f5f4" stroke="none" />
        <path strokeWidth="11" d="M270 54V228M54 270H228M314 270H488" />
        {!mark && <path strokeWidth="30" d={ir} />}
        <g clipPath={`url(#${id})`} stroke="#0d1114">
          <path strokeWidth="10" d={`M270 130V228M130 270H228M314 270H410${ticks}`} />
          {!mark && <path strokeWidth="30" d={ir} />}
        </g>
        {!mark && <path strokeWidth="28" d="M475 427L549 287H572L646 427M503 395H618M685 427V287H842Q869 287 869 314V345Q869 372 842 372H685M822 376L869 427M929 427V287L1028 392L1128 287V427" />}
        {!mark && <path strokeWidth="5" d="M1153 252H1171M1162 252V273M1177 273V252L1187 265L1197 252V273" />}
      </g>
      <circle cx="270" cy="270" r="27" fill="#ff252c" />
    </svg>
  );
}
