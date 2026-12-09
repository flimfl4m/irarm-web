import { useEffect, useRef, useState } from 'react';
import { LINES, NAV, SITE } from '../content/site';
import { useCounts } from '../lib/counts';
import { Logo } from './Logo';

export function Header({ path }: { path: string }) {
  const [panel, setPanel] = useState(false);
  const [menu, setMenu] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const counts = useCounts();
  const [was, setWas] = useState(path);
  if (was !== path) { setWas(path); setPanel(false); setMenu(false); }

  useEffect(() => {
    if (!panel && !menu) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setPanel(false);
      setMenu(false);
      (menu ? menuBtn.current : box.current?.querySelector('button'))?.focus();
    };
    const from = scrollY;
    const away = () => { if (Math.abs(scrollY - from) > 80) setPanel(false); };
    const out = (e: Event) => { if (!box.current?.contains(e.target as Node)) setPanel(false); };
    addEventListener('scroll', away, { passive: true });
    document.addEventListener('keydown', key);
    document.addEventListener('pointerdown', out);
    document.addEventListener('focusin', out);
    document.documentElement.classList.toggle('menu-open', menu);
    return () => {
      removeEventListener('scroll', away);
      document.removeEventListener('keydown', key);
      document.removeEventListener('pointerdown', out);
      document.removeEventListener('focusin', out);
      document.documentElement.classList.remove('menu-open');
    };
  }, [panel, menu]);

  const here = (href: string) => (path === href ? { 'aria-current': 'page' as const } : {});
  const lines = (
    <>
      {LINES.map((l) => (
        <li key={l.slug}><a href={`/${l.slug}/`} {...here(`/${l.slug}/`)}><b>{l.name}</b> <span>{l.short}</span> <i>{counts[l.slug]}</i></a></li>
      ))}
      <li><a href="/products/" {...here('/products/')}><b>All products</b></a></li>
      <li><a href="/thermal-scopes/" {...here('/thermal-scopes/')}><b>How to choose a thermal scope</b></a></li>
    </>
  );
  return (
    <header className={menu ? 'hdr is-menu' : 'hdr'} data-header="">
      <div className="hdr-in">
        <a className="hdr-logo" href="/" aria-label="irARM™ home"><Logo id="lg-h" /></a>
        <nav className="hdr-nav" aria-label="Main">
          <div className="hdr-prod" ref={box}>
            <button type="button" aria-expanded={panel} aria-controls="prod-panel" onClick={() => setPanel(!panel)}>Products <span aria-hidden="true" className="chev" /></button>
            <ul id="prod-panel" className="panel" hidden={!panel}>{lines}</ul>
          </div>
          {NAV.map(([t, h]) => <a key={h} href={h} {...here(h)}>{t}</a>)}
        </nav>
        <button type="button" className="hdr-search" data-open="search" aria-label="Search">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l5 5" /></svg>
        </button>
        <button type="button" className="btn btn-dot hdr-cta" data-open="pricing">Request Pricing</button>
        <button type="button" ref={menuBtn} className="hdr-menu" aria-expanded={menu} aria-controls="menu" onClick={() => setMenu(!menu)}>{menu ? 'Close' : 'Menu'}</button>
      </div>
      <nav id="menu" className="menu" aria-label="Menu" hidden={!menu}>
        <ul className="menu-lines">{lines}</ul>
        <ul className="menu-nav">{[...NAV, ['Careers', '/careers/'] as const].map(([t, h]) => <li key={h}><a href={h} {...here(h)}>{t}</a></li>)}</ul>
        <p><a href={SITE.tel}>{SITE.phone}</a><a href={`mailto:${SITE.email}`}>{SITE.email}</a></p>
      </nav>
    </header>
  );
}
