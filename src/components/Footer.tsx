import { LINES, SITE } from '../content/site';
import { Logo } from './Logo';
import { NewsletterForm } from './NewsletterForm';

const QUICK = [['About', '/about-us/'], ['Latest News', '/latest-news/'], ['Careers', '/careers/'], ['Support', '/support/'], ['Contact', '/contact/'], ['Privacy Policy', '/privacy/']];

export function Footer() {
  return (
    <footer className="ftr">
      <div className="wrap ftr-in">
        <div className="ftr-brand">
          <Logo id="lg-f" />
          <p className="ftr-tag">See it - aim it - shoot it</p>
          <address>
            {SITE.legal}<br />{SITE.address}<br />
            {SITE.phoneLabel}: <a href={SITE.tel}>{SITE.phone}</a><br />
            <a href={`mailto:${SITE.email}`}>{SITE.email}</a>
          </address>
          <p className="ftr-hours">{SITE.hours}</p>
        </div>
        <nav aria-label="Product lines"><h2>Products</h2><ul>{LINES.map((l) => <li key={l.slug}><a href={`/${l.slug}/`}>{l.name}</a></li>)}<li><a href="/thermal-scopes/">Thermal scopes guide</a></li></ul></nav>
        <nav aria-label="Quick links"><h2>irARM</h2><ul>{QUICK.map(([t, h]) => <li key={h}><a href={h}>{t}</a></li>)}</ul></nav>
        <NewsletterForm />
      </div>
      <div className="wrap ftr-end">
        <p>© {SITE.year} {SITE.legal} · <a href={SITE.erglon}>A product brand of Erglon</a></p>
        <ul>{SITE.socials.map(([t, h]) => <li key={t}><a href={h} rel="noopener">{t}</a></li>)}</ul>
      </div>
    </footer>
  );
}
