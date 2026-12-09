import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { fetchEarly, firstGesture, flagship, productStage } from './schematic';
import { calm, inSequence, placeOf, scrollToY, stopGlide, setLenis } from './scroll';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });
const fine = () => matchMedia('(hover: hover) and (pointer: fine)').matches;
const root = document.documentElement;
let undo: (() => void)[] = [];
let started = false;

let timer = 0;
/** Every refresh goes through here: one at a time, never during a scroll. */
export function refresh() {
  clearTimeout(timer);
  timer = window.setTimeout(() => (ScrollTrigger.isScrolling() ? refresh() : ScrollTrigger.refresh()), 180);
}

let letGo = () => {};
/** After each refresh of the first three seconds, until the visitor does anything or leaves the page: lands a hash address again. */
export function hold(land: () => void) {
  const by = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
  const off = () => { ScrollTrigger.removeEventListener('refresh', land); by.forEach((e) => removeEventListener(e, off)); };
  ScrollTrigger.addEventListener('refresh', land);
  by.forEach((e) => addEventListener(e, off, { passive: true }));
  setTimeout(off, 3000);
  letGo = off;
}

/** The app restores scroll positions itself; ScrollTrigger would hand that back to the browser at every refresh. */
export const keepPlace = () => ScrollTrigger.clearScrollMemory('manual');

function once() {
  started = true;
  void document.fonts.ready.then(refresh);
  // the header: solid once scrolled, away on the way down, back on the way up
  let last = scrollY;
  const header = (force?: unknown) => {
    const h = document.querySelector('[data-header]')!;
    const y = scrollY;
    h.classList.toggle('is-solid', y > 24);
    if (force === true || Math.abs(y - last) > 6) { h.classList.toggle('is-away', inSequence(y) || (y > 240 && (force === true ? h.classList.contains('is-away') : y > last))); last = y; }
  };
  addEventListener('scroll', header, { passive: true });
  header();
  ScrollTrigger.addEventListener('refresh', () => header(true));
  addEventListener('keydown', (e) => { if (['Home', 'End', 'PageUp', 'PageDown', ' ', 'ArrowUp', 'ArrowDown'].includes(e.key)) stopGlide(); });
  const TYPED = 'input:not([type=radio],[type=checkbox],[type=file]),textarea';
  // a focused element is never left under the header, and typing on a phone hides the action bar
  document.addEventListener('focusin', (e) => {
    const t = e.target as HTMLElement;
    if (t.matches(TYPED)) root.classList.add('kbd');
    if (!t.matches(':focus-visible') || t.closest('[data-header],dialog,.stage,.ladder')) return;
    const r = t.getBoundingClientRect(), pic = t.closest('.sch-labels')?.parentElement?.querySelector('.sch-stage'); // on phones the labels run under their picture
    const top = pic && getComputedStyle(pic).position === 'sticky' ? pic.getBoundingClientRect().height + 66 : 84;
    if (r.top < top && r.bottom > 0 && t.tabIndex >= 0) scrollToY(scrollY + r.top - top - 16);
  });
  // later, not at once: the bar must not come back under the finger that is tapping Send
  document.addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement?.matches(TYPED)) root.classList.remove('kbd'); }, 350));
  // Escape hands focus back to a header button; the first scroll by hand lets go of it, or the header would stay
  for (const n of ['wheel', 'touchmove']) addEventListener(n, () => { const a = document.activeElement as HTMLElement | null; if (a?.closest('[data-header]') && !document.querySelector('[data-header] [aria-expanded="true"], dialog[open]')) a.blur(); }, { passive: true });
  if (!calm() && fine()) void firstGesture().then(async () => {
    const { default: L } = await import('lenis');
    const lenis = new L({ lerp: 0.12, prevent: (n) => !!n.closest('dialog,.menu') });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    setLenis(lenis);
    cursor();
  });
}

/** A small reticle instead of the arrow, over the stages and the viewer only. */
function cursor() {
  const c = document.createElement('div');
  c.className = 'cur';
  c.setAttribute('aria-hidden', 'true');
  document.body.append(c);
  let on = false;
  const x = gsap.quickTo(c, 'x', { duration: 0.12 }), y = gsap.quickTo(c, 'y', { duration: 0.12 });
  const show = (to: boolean) => { on = to; c.classList.toggle('on', to); root.classList.toggle('cur-on', to); };
  addEventListener('pointermove', (e) => {
    const t = e.target as Element;
    const over = e.pointerType === 'mouse' && !!t.closest?.('[data-cursor]') && !t.closest('a,button,label,input');
    if (over && !on) { x(e.clientX, e.clientX); y(e.clientY, e.clientY); } else if (over) { x(e.clientX); y(e.clientY); }
    if (over !== on) show(over);
  }, { passive: true });
  addEventListener('scroll', () => { if (on) show(false); }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => show(false));
}

async function scramble(els: HTMLElement[]) {
  const { ScrambleTextPlugin } = await import('gsap/ScrambleTextPlugin');
  gsap.registerPlugin(ScrambleTextPlugin);
  els.forEach((el, i) => {
    const text = el.textContent!;
    const s = document.createElement('span'), r = document.createElement('span');
    r.className = 'sr-only'; r.textContent = text; s.setAttribute('aria-hidden', 'true'); s.textContent = text;
    el.replaceChildren(r, s);
    gsap.to(s, { duration: 0.9, delay: 0.15 * i, scrambleText: { text, chars: '0123456789×·', speed: 0.5 } });
  });
}

/** Takes elements out of the rise: something else is about to move them. */
export let release: (els: HTMLElement[]) => void = () => undefined;

/** Effects of the page now in <main>. */
export function enterPage() {
  if (!started) { once(); fetchEarly(); }
  const main = document.getElementById('main')!;
  const all = (q: string) => [...main.querySelectorAll<HTMLElement>(q)];
  const gl = root.classList.contains('gl') && !calm();
  all('[data-flag]').forEach((f) => { if (gl) undo.push(flagship(f)); });
  const figs = new Map<HTMLElement, () => void>();
  const scan = () => {
    figs.forEach((off, f) => { if (!f.isConnected) { off(); figs.delete(f); } });
    all('.sch[data-schematic="product"]').forEach((f) => { if (!figs.has(f)) figs.set(f, productStage(f)); });
  };
  scan();
  const watch = new MutationObserver(scan); // the Mini page swaps its model
  all('.mini-stage').forEach((m) => watch.observe(m, { childList: true }));
  undo.push(() => { watch.disconnect(); figs.forEach((off) => off()); });

  const links = all('.ladder a') as HTMLAnchorElement[];
  if (links.length) {
    const targets = links.map((a) => document.getElementById(a.hash.slice(1))!);
    const mark = () => {
      const now = targets.reduce((n, t, i) => (placeOf(t) <= scrollY + innerHeight * 0.3 ? i : n), 0);
      links.forEach((a, i) => { if (i === now) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    };
    const st = ScrollTrigger.create({ start: 0, end: 'max', onUpdate: mark, onRefresh: mark });
    mark();
    undo.push(() => st.kill());
  }
  if (calm()) return;

  const below = (e: Element) => e.getBoundingClientRect().top >= innerHeight;
  // Headings and cards that PHP prints are picked by selector. An observer keeps no positions, so a page that changes its height strands nothing.
  const rise = all('[data-reveal], .pcard, .ncard, .cat-head, .pgroup-h, .gal li, .fov, .prod .sec > h2, .post-body > :is(h2, figure, blockquote, .pub-table), .manuals li, .where > *, .faq details, .jobs > details').filter((e) => below(e) && !e.parentElement!.closest('[data-reveal]'));
  if (rise.length) {
    gsap.set(rise, { y: 46, opacity: 0 });
    const io = new IntersectionObserver((es) => {
      const now = es.filter((e) => e.isIntersecting);
      now.forEach((e) => io.unobserve(e.target));
      const past = now.filter((e) => e.boundingClientRect.bottom < 0).map((e) => e.target), here = now.filter((e) => e.boundingClientRect.bottom >= 0).map((e) => e.target);
      if (past.length) gsap.set(past, { clearProps: 'transform,opacity' });
      if (here.length) gsap.to(here, { y: 0, opacity: 1, duration: 0.9, ease: 'power3.out', stagger: { amount: Math.min(0.4, here.length * 0.08) }, clearProps: 'transform,opacity' });
    }, { rootMargin: '100000px 0px -8%' }); // what was jumped over counts as seen
    rise.forEach((e) => io.observe(e));
    release = (els) => { const mine = els.filter((e) => rise.includes(e)); mine.forEach((e) => io.unobserve(e)); if (mine.length) { gsap.killTweensOf(mine); gsap.set(mine, { clearProps: 'transform,opacity' }); } };
    undo.push(() => { release = () => undefined; io.disconnect(); gsap.killTweensOf(rise); gsap.set(rise, { clearProps: 'transform,opacity' }); });
  }
  const ctx = gsap.context(() => {
    all('.specs .spec:not(.spec-wide)').filter((s) => below(s) && s.querySelector('tr, li')).forEach((s) => gsap.from(s.querySelectorAll(':scope > table tr, .spec-list li'), { opacity: 0, duration: 0.35, stagger: 0.025, scrollTrigger: { trigger: s, start: 'top 85%', once: true } }));
    all('.fov-line, .beam-line').filter((l) => l.hasAttribute('pathLength') && below(l)).forEach((l) => gsap.fromTo(l, { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.2, ease: 'power2.out', clearProps: 'strokeDasharray,strokeDashoffset', scrollTrigger: { trigger: l.closest('figure'), start: 'top 80%', once: true } }));
    all('.heat').filter(below).forEach((h) => gsap.fromTo(h, { opacity: 0.9 }, { opacity: 0, duration: 1.4, ease: 'power2.out', scrollTrigger: { trigger: h, start: 'top 85%', once: true } }));
    const strip = all('.strip-in')[0];
    if (strip) { // one speed, eased towards what the page and the pointer ask for
      const run = gsap.to(strip, { xPercent: -50, duration: 60, ease: 'none', repeat: -1, paused: true });
      let over = false, speed = 1;
      const st = ScrollTrigger.create({ trigger: strip, start: 'top bottom', end: 'bottom top', onToggle: (s) => { run.paused(!s.isActive); } });
      const pace = () => { if (!st.isActive) return; speed += ((over ? 0 : 1 + Math.min(5, Math.abs(st.getVelocity()) / 400)) - speed) * 0.07; run.timeScale(Math.max(0.001, speed)); };
      gsap.ticker.add(pace);
      undo.push(() => gsap.ticker.remove(pace));
      strip.addEventListener('pointerenter', () => { over = true; });
      strip.addEventListener('pointerleave', () => { over = false; });
    }
    const sweep = all('[data-sweep] .cone')[0];
    if (sweep) gsap.fromTo(sweep, { scaleY: 1.9, transformOrigin: '4% 50%' }, { scaleY: 1, ease: 'none', scrollTrigger: { trigger: sweep, start: 'top bottom', end: 'center 55%', scrub: 0.6 } });
    if (!fine()) all('.lcard').forEach((c) => ScrollTrigger.create({ trigger: c, start: 'top 45%', end: 'bottom 35%', toggleClass: 'is-open' }));
  }, main);
  undo.push(() => ctx.revert());

  all('.loc').forEach((l) => { const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { l.classList.add('is-in'); io.disconnect(); } }, { threshold: 0.6 }); io.observe(l); undo.push(() => io.disconnect()); });
  const labels = all('[data-scramble]');
  if (labels.length) void scramble(labels);
  // split and tucked away while still well below the screen, so a heading is never seen before it rises
  const heads = all('[data-split]').filter((h) => h.getBoundingClientRect().top > innerHeight && !h.closest('[data-reveal]'));
  if (heads.length) {
    let off = false;
    const splits: { revert: () => void }[] = [];
    void Promise.all([import('gsap/SplitText'), document.fonts.ready]).then(([{ SplitText }]) => {
      if (off) return;
      gsap.registerPlugin(SplitText);
      const ready = new Map<Element, { lines: Element[]; revert: () => void }>();
      const play = new IntersectionObserver((es) => es.forEach((e) => {
        const s = ready.get(e.target);
        if (!s || (!e.isIntersecting && e.boundingClientRect.top > 0)) return;
        play.unobserve(e.target);
        gsap.to(s.lines, { yPercent: 0, duration: 0.9, ease: 'expo.out', stagger: 0.08, onComplete: () => { s.revert(); e.target.classList.remove('is-split'); } });
      }), { rootMargin: '0px 0px -10%' });
      const prep = new IntersectionObserver((es) => es.forEach((e) => {
        if (!e.isIntersecting) return;
        prep.unobserve(e.target);
        if (e.boundingClientRect.top < innerHeight) return; // already in sight: leave it
        e.target.classList.add('is-split');
        const s = SplitText.create(e.target, { type: 'lines', mask: 'lines', linesClass: 'ln' });
        gsap.set(s.lines, { yPercent: 125 });
        splits.push(s);
        ready.set(e.target, s);
        play.observe(e.target);
      }), { rootMargin: '0px 0px 60%' });
      heads.forEach((h) => prep.observe(h));
      undo.push(() => { play.disconnect(); prep.disconnect(); });
    }, () => undefined);
    undo.push(() => { off = true; splits.forEach((s) => s.revert()); });
  }
  if (fine()) all('[data-magnet]').forEach((b) => {
    const x = gsap.quickTo(b, 'x', { duration: 0.4, ease: 'power3' }), y = gsap.quickTo(b, 'y', { duration: 0.4, ease: 'power3' });
    const move = (e: PointerEvent) => { const r = b.getBoundingClientRect(); x(((e.clientX - r.left) / r.width - 0.5) * 14); y(((e.clientY - r.top) / r.height - 0.5) * 10); };
    const out = () => { x(0); y(0); };
    b.addEventListener('pointermove', move);
    b.addEventListener('pointerleave', out);
  });
  refresh();
}

export function leavePage() {
  letGo();
  undo.forEach((f) => f());
  undo = [];
  stopGlide();
}

// The page-change sheet runs on the compositor (Web Animations), so it keeps moving while the next page loads.
// One sheet, one state: a second click while it is closing joins it, and only the latest change may take it away.
let cover: Promise<void> | null = null, quick = false, run: Animation | null = null;
const slide = async (frames: Keyframe[], ms: number, easing: string) => {
  const s = document.querySelector<HTMLElement>('.sheet-out')!, old = run;
  s.style.visibility = 'visible';
  const a = (run = s.animate(frames, { duration: ms, easing, fill: 'both' }));
  old?.cancel();
  await a.finished.catch(() => undefined);
  return a === run;
};
export function pageOut(isBack: boolean): Promise<void> {
  if (cover) return cover;
  quick = isBack || calm();
  const from = run ? getComputedStyle(document.querySelector('.sheet-out')!).transform : 'translateX(102%)'; // one that is still leaving turns round
  return (cover = slide(quick ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: from }, { transform: 'none' }], quick ? 90 : 280, 'cubic-bezier(.3,.6,.2,1)').then(() => undefined));
}
export async function pageIn() {
  cover = null;
  if (!(await slide(quick ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: 'none' }, { transform: 'translateX(-102%)' }], quick ? 90 : 420, 'cubic-bezier(.5,0,.2,1)'))) return;
  document.querySelector<HTMLElement>('.sheet-out')!.style.visibility = 'hidden';
  run?.cancel();
  run = null;
}
