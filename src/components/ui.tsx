import type { ReactNode } from 'react';
import type { Img } from '../assets/img';
import { SITE } from '../content/site';

export function Pic({ img, alt, sizes, eager, className }: { img: Img; alt: string; sizes: string; eager?: boolean; className?: string }) {
  return (
    <picture>
      <source type="image/avif" srcSet={img.avif} sizes={sizes} />
      <img className={className} src={img.src} srcSet={img.webp} sizes={sizes} width={img.w} height={img.h} alt={alt} {...(eager ? { fetchPriority: 'high' as const } : { loading: 'lazy' as const })} decoding="async" />
    </picture>
  );
}

/** HTML from PHP's renderer, put in place as it is (build plan 3.2). React never rewrites it while the string stays the same. */
export function Slot({ name, html, className }: { name: string; html?: string; className?: string }) {
  return <div data-slot={name} className={className} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: html ?? '' }} />;
}

export function Frame({ children, caption, className = '' }: { children: ReactNode; caption?: string; className?: string }) {
  return (
    <figure className={`feed ${className}`} data-reveal="">
      <div className="frame">{children}</div>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

/** The site's signature: a ring and four ticks that close on something, and the red dot that lands last. */
export function Reticle() {
  return (
    <svg className="ret" viewBox="0 0 200 200" aria-hidden="true">
      <circle className="ret-ring" cx="100" cy="100" r="62" />
      <path className="ret-t ret-n" d="M100 8V48" /><path className="ret-t ret-e" d="M192 100H152" /><path className="ret-t ret-s" d="M100 192V152" /><path className="ret-t ret-w" d="M8 100H48" />
      <circle className="dot" cx="100" cy="100" r="5" />
    </svg>
  );
}

export const Chips = ({ items, className = 'chips' }: { items: readonly string[]; className?: string }) => <ul className={className}>{items.map((c) => <li key={c}>{c}</li>)}</ul>;

export function PageHead({ title, eyebrow, children }: { title: string; eyebrow?: string; children?: ReactNode }) {
  return (
    <header className="page-head wrap">
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h1 tabIndex={-1}>{title}</h1>
      {children}
    </header>
  );
}

export function CtaBand() {
  return (
    <section className="cta" aria-labelledby="cta-h">
      <div className="wrap cta-in" data-reveal="">
        <h2 id="cta-h">Request Pricing</h2>
        <p>Tell us which scope you are looking at, or ask us which one fits.</p>
        <div className="actions">
          <button type="button" className="btn btn-dot" data-open="pricing">Request Pricing</button>
          <a className="btn btn-line" href={SITE.tel}>Call {SITE.phone}</a>
          <a className="btn btn-line" href={`mailto:${SITE.email}`}>{SITE.email}</a>
        </div>
      </div>
    </section>
  );
}

/** What a database page shows when the API can't be reached. */
export function Unavailable({ what }: { what: string }) {
  return (
    <div className="unavail" role="status">
      <h2>{what} can’t be loaded right now</h2>
      <p>Please try again in a moment, call <a href={SITE.tel}>{SITE.phone}</a> or email <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.</p>
    </div>
  );
}
