import type Lenis from 'lenis';

// Small enough for the main bundle: the app scrolls through here whether or not the motion code has loaded.
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let lenis: Lenis | null = null;
export const setLenis = (l: Lenis) => { lenis = l; };

/** The sticky sequences on the page: the scroll position of a progress between 0 and 1. */
export const sequences = new Map<HTMLElement, (p: number) => number>();
export const inSequence = (y: number) => innerWidth >= 1024 && [...sequences.values()].some((at) => y > at(0.05) && y < at(0.97));

export function scrollToY(y: number, smooth = false) {
  const top = Math.max(0, Math.round(y)), far = Math.abs(top - scrollY);
  if (!smooth || calm()) {
    stopGlide();
    if (lenis) lenis.scrollTo(top, { immediate: true, force: true });
    window.scrollTo({ top, behavior: 'instant' });
  } else if (lenis) lenis.scrollTo(top, { duration: Math.min(1.3, 0.5 + far / 4000), force: true });
  else window.scrollTo({ top, behavior: 'smooth' });
}
/** Let go of a glide that is still running, so that a key or the browser can scroll. */
export function stopGlide() { lenis?.stop(); lenis?.start(); }

/** Where the page has to be for an element to stand under the header. Stuck elements say nothing about their own place. */
export function placeOf(el: HTMLElement): number {
  const flag = el.closest<HTMLElement>('.flag'), at = flag && sequences.get(flag);
  if (flag && el.matches('.hero')) return flag.getBoundingClientRect().top + scrollY;
  if (at && el.matches('.stage')) return at(0.14);
  const moved = new DOMMatrix(getComputedStyle(el).transform).f; // it may be waiting to rise
  return el.getBoundingClientRect().top - moved + scrollY - (parseFloat(getComputedStyle(el).scrollMarginTop) || 0) - (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0);
}
