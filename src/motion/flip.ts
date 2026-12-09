import { refresh, release } from './boot';
import { calm, placeOf, scrollToY } from './scroll';

/** Show one line's section on /products/ ('' shows all): the cards in sight go out, the page returns to the filter, the new cards come in. */
export async function filterLines(slug: string, current: () => boolean) {
  const all = [...document.querySelectorAll<HTMLElement>('[data-line-section]')];
  const cards = () => all.filter((s) => !s.hidden).flatMap((s) => [...s.querySelectorAll<HTMLElement>('.pcard')]).filter((c) => { const r = c.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; });
  if (!calm()) await Promise.all(cards().map((c) => c.animate([{ opacity: 0 }], { duration: 140, easing: 'ease-in', fill: 'forwards' }).finished.then(() => undefined, () => undefined)));
  if (!current()) return;
  const top = placeOf(document.querySelector<HTMLElement>('.cat')!), past = scrollY > top; // measured before the page changes its height
  all.forEach((s) => { s.getAnimations({ subtree: true }).forEach((a) => { if (!(a instanceof CSSTransition)) a.cancel(); }); s.hidden = slug !== '' && s.dataset.lineSection !== slug; });
  if (past) scrollToY(top);
  const now = cards();
  release([...now, ...all.filter((s) => !s.hidden).flatMap((s) => [...s.querySelectorAll<HTMLElement>('.cat-head, .pgroup-h')])]);
  if (!calm()) now.forEach((c, i) => c.animate([{ opacity: 0, transform: 'translateY(46px)' }, { opacity: 1, transform: 'none' }], { duration: 520, delay: Math.min(i, 8) * 45, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' }));
  refresh();
}
