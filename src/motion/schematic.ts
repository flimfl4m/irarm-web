import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { HOLD, actRange, arrival, frameBox, mix, placeLabels, poseAt, type Box, type ModelId, type View } from '../three/schematic/pose';
import { scrollToY, sequences } from './scroll';

type Stage = import('../three/schematic/stage').Stage;
const wide = () => innerWidth >= 1024;
const still = () => !document.documentElement.classList.contains('gl');

/** three.js is fetched only after the page has loaded and the visitor has done something (build plan 7.3). */
let gesture: Promise<void> | null = null;
export function firstGesture(): Promise<void> {
  return (gesture ??= new Promise((done) => {
    const ev = ['pointerdown', 'pointermove', 'wheel', 'touchstart', 'keydown', 'scroll'];
    const on = (e: Event) => {
      if (e.type === 'pointermove' && !(e as PointerEvent).movementX && !(e as PointerEvent).movementY) return;
      if (e.type === 'scroll' && scrollY < 4) return;
      ev.forEach((n) => removeEventListener(n, on, true));
      if (document.readyState === 'complete') done(); else addEventListener('load', () => done(), { once: true });
    };
    ev.forEach((n) => addEventListener(n, on, { passive: true, capture: true }));
    if (scrollY > innerHeight * 0.6) on(new Event('resume'));
  }));
}

/** Wide screens fetch the 3D code once the page is idle, so that it is there by the first gesture. */
export function fetchEarly() {
  if (!wide() || still()) return;
  const go = () => (window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 1200)))(() => void import('../three/schematic/stage').catch(() => undefined));
  if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
}

async function makeStage(host: HTMLElement, model: ModelId, variant: string): Promise<Stage | null> {
  try {
    const probe = document.createElement('canvas').getContext('webgl2');
    if (!probe) throw new Error('no WebGL 2');
    probe.getExtension('WEBGL_lose_context')?.loseContext();
    const { Stage } = await import('../three/schematic/stage');
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    const s = new Stage(canvas, Math.min(devicePixelRatio, wide() ? 2 : 1.5));
    s.load(model, variant, wide() ? 56 : 36);
    if (s.renderer.extensions.has('KHR_parallel_shader_compile')) await s.renderer.compileAsync(s.scene, s.camera); // no stall at the first frame
    host.replaceChildren(canvas);
    return s;
  } catch (e) {
    console.info('3D view not available', e);
    return null;
  }
}

/** Leader lines from each label to its part, and the numbered marks on phones. */
class Lines {
  svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  constructor(host: Element) { this.svg.classList.add('sch-lines'); this.svg.setAttribute('aria-hidden', 'true'); host.append(this.svg); }
  set(list: { x1: number; y1: number; x2: number; y2: number; on: number }[]) {
    this.svg.innerHTML = list.filter((l) => l.on > 0.02).map((l) => `<g opacity="${l.on.toFixed(2)}"><path d="M${l.x1.toFixed(1)} ${l.y1.toFixed(1)}L${l.x2.toFixed(1)} ${l.y2.toFixed(1)}"/><circle cx="${l.x2.toFixed(1)}" cy="${l.y2.toFixed(1)}" r="3"/></g>`).join('');
  }
}

const limit = (v: number) => Math.min(1, Math.max(0, v));

/**
 * The sticky sequence of the home and line pages. Returns its clean-up.
 * The hero's still and the canvas share one place, so nothing moves when one replaces the other. Until the canvas is there the
 * device stays assembled; then it runs to where the page is. Without WebGL the two stills fade into each other (.is-flat).
 */
export function flagship(flag: HTMLElement): () => void {
  const fig = flag.querySelector<HTMLElement>('.sch')!;
  const section = flag.querySelector<HTMLElement>('.stage')!;
  const track = flag.querySelector<HTMLElement>('.track')!;
  const heroImg = flag.querySelector<HTMLElement>('.hero-img')!;
  const heroPic = heroImg.querySelector<HTMLElement>('picture')!;
  const heroText = flag.querySelector<HTMLElement>('.hero-text')!;
  const extra = [...heroImg.querySelectorAll<HTMLElement>('.tele')];
  const acts = [...flag.querySelectorAll<HTMLElement>('.act')];
  const items = [...fig.querySelectorAll<HTMLElement>('.sch-labels li')];
  const heading = flag.querySelector<HTMLElement>('.stage-h')!;
  const cap = fig.querySelector<HTMLElement>('.sch-cap')!;
  const host = fig.querySelector<HTMLElement>('.sch-gl')!;
  const flatBox = fig.querySelector<HTMLElement>('.sch-box')!;
  const dots = [...fig.querySelectorAll<HTMLElement>('.sch-mark')];
  const model = fig.dataset.model as ModelId;
  const marks: Record<string, number[]> = Object.fromEntries(dots.map((m) => [m.dataset.part!, [parseFloat(m.style.left), parseFloat(m.style.top)]]));
  let stage: Stage | null = null, flat = false, gone = false, seen = true, entering = true, dirty = true;
  let goal = 0, p = 0, w = 0, h = 0, px = 0, py = 0, tx = 0, ty = 0, raf = 0, before = 0, focus = [50, 50];
  let home: Box = { x: 0, y: 0, w: 0, h: 0 }, centre = home;
  let places: ReturnType<typeof placeLabels> = {};
  const lines = new Lines(fig.querySelector('.sch-stage')!);

  let was = wide();
  const measure = () => {
    if (was !== wide()) { // the other layout: no fades between the two, and its scroll positions at once
      was = wide();
      flag.classList.add('is-cut');
      setTimeout(() => flag.classList.remove('is-cut'), 120);
      trigger.refresh();
      return;
    }
    w = host.clientWidth; h = host.clientHeight;
    centre = frameBox(w, h, wide());
    const r = heroImg.getBoundingClientRect(), t = section.getBoundingClientRect();
    home = wide() ? { x: r.left - t.left, y: r.top - t.top, w: r.width, h: r.height } : centre;
    stage?.size(w, h);
    if (flat) Object.assign(flatBox.style, { left: `${centre.x}px`, top: `${centre.y + host.offsetTop}px`, width: `${centre.w}px` });
    if (wide()) {
      const lw = items[0].offsetWidth, gut = parseFloat(getComputedStyle(heading).left);
      places = placeLabels(marks, w, h, lw, gut, Math.max(w * 0.27, gut + 310));
      items.forEach((li) => { const a = places[li.dataset.part!]; li.style.left = `${a.x}px`; li.style.top = `${a.y}px`; });
    } else items.forEach((li) => { li.style.left = li.style.top = ''; });
    wake();
  };
  /** What follows the page itself, not the smoothed device. */
  const text = () => {
    const on = wide(), now = stage || flat ? Math.max(goal, p) : goal, fade = on ? 1 - limit(now / 0.07) : 1; // on the way up the text waits for the device
    heroText.style.opacity = on ? String(fade) : '';
    heroText.style.transform = on && fade < 1 ? `translateY(${-70 * (1 - fade)}px)` : '';
    extra.forEach((e) => { e.style.opacity = on ? String(1 - limit(now / 0.05)) : ''; });
    document.documentElement.classList.remove('deep');
    flag.classList.toggle('is-seq', on && goal > 0.05);
  };
  const tick = (now: number) => {
    raf = 0;
    if (gone) return;
    const dt = Math.min(64, before ? now - before : 16);
    const toward = (a: number, b: number, ms: number) => (Math.abs(b - a) < 0.0004 ? b : a + (b - a) * (1 - Math.exp(-dt / ms)));
    const ready = stage || flat;
    if (!seen || document.hidden) { if (ready) p = goal; before = 0; dirty = true; return; }
    before = now;
    if (ready) p = toward(p, goal, entering ? 300 : 90);
    if (ready && p === goal) entering = false;
    px = toward(px, tx, 120); py = toward(py, ty, 120);
    const on = wide(), pose = poseAt(model, p);
    if (ready) text();
    heading.style.opacity = cap.style.opacity = String(on ? limit((p - 0.07) / 0.04) * (1 - limit((p - 0.9) / 0.05)) : 1);
    acts.forEach((a, i) => { const [from, to] = actRange(model, (i + 1) as 1 | 2 | 3); a.classList.toggle('is-on', p > from && p <= to); });
    items.forEach((li) => li.classList.toggle('is-on', on ? pose.tags[li.dataset.part!] > 0.5 : pose.last === li.dataset.part));
    let box = centre, view: View | null = null;
    if (stage) {
      const t = pose.view, v = mix(stage.closed, stage.opened, t), loose = 1 - t * 0.7;
      view = { ...v, yaw: v.yaw + pose.turn + px * 9 * loose, pitch: v.pitch - py * 5 * loose };
      const go = (a: number, b: number) => a + (b - a) * pose.place;
      box = { x: go(home.x, centre.x), y: go(home.y, centre.y), w: go(home.w, centre.w), h: go(home.h, centre.h) };
      if (!on) { // phones: closer in, following the part that is opening; the whole device at the hold
        stage.open = pose.open;
        const aim = pose.last && p < HOLD - 0.02 ? stage.mark(pose.last, view) : [50, 50];
        focus = [toward(focus[0], aim[0], 160), toward(focus[1], aim[1], 160)];
        const near = t * limit((HOLD - p) / 0.06), z = 1 + 0.6 * near;
        box = { x: w / 2 - centre.w * z * (0.5 + ((focus[0] - 50) / 100) * near), y: h / 2 - centre.h * z * (0.5 + ((focus[1] - 50) / 100) * near), w: centre.w * z, h: centre.h * z };
        if (focus[0] !== aim[0] || focus[1] !== aim[1]) dirty = true;
      }
      stage.draw(view, pose.open, box, w, h, on ? '' : pose.last);
    } else if (flat) {
      const t = on ? pose.view : 1;
      heroPic.style.opacity = on ? String(1 - t) : '';
      flatBox.style.opacity = String(t);
      flatBox.style.transform = `scale(${0.9 + 0.1 * t})`;
      dots.forEach((d) => { d.classList.toggle('is-hot', !on && d.dataset.part === pose.last); });
    }
    lines.set(items.map((li) => {
      const key = li.dataset.part!, a = places[key], o = pose.tags[key];
      if (!on || !a || !ready || o <= 0.5) return { x1: 0, y1: 0, x2: 0, y2: 0, on: 0 };
      const m = stage && view ? stage.mark(key, view) : marks[key];
      return { x1: a.x + 34, y1: a.up ? a.y + li.offsetHeight + 6 : a.y - 8, x2: box.x + (m[0] / 100) * box.w, y2: box.y + (m[1] / 100) * box.h, on: (o - 0.5) * 2 };
    }));
    const more = dirty || (ready && p !== goal) || px !== tx || py !== ty;
    dirty = false;
    if (more) wake(); else before = 0;
  };
  function wake() { if (!raf && !gone) raf = requestAnimationFrame(tick); }
  const move = (e: PointerEvent) => { if (e.pointerType === 'mouse' && stage && seen) { tx = (e.clientX / innerWidth) * 2 - 1; ty = (e.clientY / innerHeight) * 2 - 1; wake(); } };

  const trigger: ScrollTrigger = ScrollTrigger.create({
    trigger: flag,
    // scroll positions, worked out at every refresh: a window can cross from the phone layout to the desktop one
    start: () => { const y = flag.getBoundingClientRect().top + scrollY; return wide() ? y : y + flag.querySelector<HTMLElement>('.hero')!.offsetHeight; },
    end: () => { const r = track.getBoundingClientRect(); return r.top + scrollY - innerHeight + (wide() ? r.height : parseFloat(getComputedStyle(track).paddingTop)); },
    invalidateOnRefresh: true,
    onUpdate: (s) => { goal = s.progress; text(); wake(); },
    onRefresh: (s) => { goal = s.progress; text(); measure(); },
  });
  goal = trigger.progress;
  const at = (n: number) => trigger.start + (trigger.end - trigger.start) * n;
  sequences.set(flag, at);
  const io = new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; if (seen) wake(); });
  io.observe(section);
  // the hero's links and the labels are pinned: the keyboard brings the page to where they can be seen
  const toHero = (e: FocusEvent) => { if (wide() && (e.target as Element).matches('a:focus-visible, button:focus-visible')) requestAnimationFrame(() => { if (scrollY > at(0) + 2) scrollToY(at(0)); }); };
  const toPart = (e: FocusEvent) => { const li = (e.target as Element).closest<HTMLElement>('li'); if (li && (e.target as Element).matches(':focus-visible')) scrollToY(at(arrival(model, li.dataset.part!)), true); };
  heroText.addEventListener('focusin', toHero);
  fig.querySelector('ol')!.addEventListener('focusin', toPart as EventListener);
  text();
  measure();
  addEventListener('resize', measure);
  addEventListener('pointermove', move, { passive: true });
  document.addEventListener('visibilitychange', wake);
  const goFlat = () => { // no WebGL after all: the same sequence with the two still pictures, on a page of the same height
    if (gone || flat) return;
    stage = null;
    flat = true;
    if (goal >= 0.95) p = goal;
    host.replaceChildren();
    flag.classList.remove('is-live');
    flag.classList.add('is-flat');
    measure();
  };
  void firstGesture().then(async () => {
    if (gone) return;
    const s = await makeStage(host, model, fig.dataset.variant!);
    if (!s) return goFlat();
    if (gone) return s.dispose();
    stage = s;
    if (goal > 0.76) p = goal >= 0.95 ? goal : 1; // from the nearer closed end
    host.firstElementChild!.addEventListener('webglcontextlost', goFlat);
    measure();
    cancelAnimationFrame(raf);
    tick(performance.now());
    flag.classList.add('is-live');
  });
  return () => {
    gone = true;
    sequences.delete(flag);
    trigger.kill();
    io.disconnect();
    cancelAnimationFrame(raf);
    removeEventListener('resize', measure);
    removeEventListener('pointermove', move);
    document.removeEventListener('visibilitychange', wake);
    heroText.removeEventListener('focusin', toHero);
    stage?.dispose();
  };
}

/**
 * A product's own schematic: opens when it comes into view, drag to turn, labels and parts light each other up.
 * Where 3D is expected (html.gl) the page shows the assembled still; the canvas starts exactly over it and opens once it is in view.
 */
export function productStage(fig: HTMLElement): () => void {
  const host = fig.querySelector<HTMLElement>('.sch-gl')!;
  const box = fig.querySelector<HTMLElement>('.sch-box')!;
  const toggle = fig.querySelector<HTMLButtonElement>('.sch-toggle');
  const marks = [...fig.querySelectorAll<HTMLElement>('.sch-mark')];
  const items = [...fig.querySelectorAll<HTMLElement>('.sch-labels li')];
  const model = fig.dataset.model as ModelId;
  let stage: Stage | null = null, gone = false, p = 0, to = 0, raf = 0, yaw = 0, pitch = 0, toYaw = 0, toPitch = 0, rest = 0, hot = '', drag: { x: number; y: number; yaw: number; pitch: number; far: boolean } | null = null, before = 0;

  const light = (key: string) => {
    hot = key;
    [...marks, ...items].forEach((e) => e.classList.toggle('is-hot', e.dataset.part === key));
    wake();
  };
  const draw = (now: number) => {
    raf = 0;
    if (!stage) return;
    const dt = before ? Math.min(50, now - before) : 16;
    before = now;
    if (p !== to) p = to > p ? Math.min(to, p + (dt / 2300) * HOLD) : Math.max(to, p - (dt / 1300) * HOLD);
    const k = 1 - Math.exp(-dt / 90);
    yaw = Math.abs(toYaw - yaw) < 0.02 ? toYaw : yaw + (toYaw - yaw) * k;
    pitch = Math.abs(toPitch - pitch) < 0.02 ? toPitch : pitch + (toPitch - pitch) * k;
    const w = host.clientWidth, h = host.clientHeight, b = box.getBoundingClientRect(), s = host.getBoundingClientRect();
    const pose = poseAt(model, p);
    const v = mix(stage.closed, stage.opened, pose.view);
    const view = { ...v, yaw: v.yaw + yaw, pitch: v.pitch + pitch, dist: v.dist * (1 + Math.abs(yaw) / 160 + Math.abs(pitch) / 150 + (to ? 0.16 : 0.1) * Math.sin(Math.PI * pose.view)) }; // further back as it turns, so nothing is cut off
    stage.draw(view, pose.open, { x: b.left - s.left, y: b.top - s.top, w: b.width, h: b.height }, w, h, hot);
    for (const m of marks) { const [x, y] = stage.mark(m.dataset.part!, view); m.style.left = `${x}%`; m.style.top = `${y}%`; m.style.opacity = String(limit(pose.tags[m.dataset.part!] * 4 - 3)); }
    if (p !== to || yaw !== toYaw || pitch !== toPitch) wake(); else before = 0;
  };
  function wake() { if (!raf && stage) raf = requestAnimationFrame(draw); }
  const size = () => { stage?.size(host.clientWidth, host.clientHeight); wake(); };
  const settle = () => { toYaw = toPitch = 0; wake(); };
  function press() {
    settle();
    to = to === 0 ? HOLD : 0;
    toggle!.textContent = to ? 'Assemble' : 'Explode';
    toggle!.setAttribute('aria-pressed', String(to !== 0));
    fig.classList.toggle('is-closed', to === 0);
    wake();
  }
  const down = (e: PointerEvent) => { clearTimeout(rest); drag = { x: e.clientX, y: e.clientY, yaw: toYaw, pitch: toPitch, far: false }; };
  const move = (e: PointerEvent) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 5) drag.far = true;
    toYaw = Math.max(-35, Math.min(35, drag.yaw + dx * 0.22));
    if (e.pointerType === 'mouse') toPitch = Math.max(-15, Math.min(15, drag.pitch + dy * 0.12));
    document.documentElement.classList.toggle('dragging', e.pointerType === 'mouse' && drag.far);
    wake();
  };
  const up = (e: PointerEvent) => {
    if (drag && !drag.far && stage && e.type === 'pointerup') { const r = host.getBoundingClientRect(); light(stage.pick(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2)); }
    if (drag) rest = window.setTimeout(settle, 2500);
    drag = null;
    document.documentElement.classList.remove('dragging');
  };
  const pick = (e: Event) => { const li = (e.target as Element).closest<HTMLElement>('li'); if (li) light(li.dataset.part!); };
  const click = (e: Event) => { pick(e); if (stage && to === 0) press(); };
  fig.querySelector('ol')!.addEventListener('click', click);
  fig.querySelector('ol')!.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') pick(e); });
  fig.querySelector('ol')!.addEventListener('focusin', pick);
  if (still()) return () => undefined;

  const inView = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { inView.disconnect(); to = HOLD; fig.classList.add('is-ready'); wake(); } }, { threshold: 0.55 });
  const io = new IntersectionObserver((es) => { // one call can bring several changes
    if (!es.some((e) => e.isIntersecting)) return;
    io.disconnect();
    void firstGesture().then(async () => {
      if (gone || still()) return;
      const s = await makeStage(host, model, fig.dataset.variant!);
      if (gone) return s?.dispose();
      if (!s) return void fig.classList.add('is-flat');
      stage = s;
      host.firstElementChild!.addEventListener('webglcontextlost', () => { stage = null; host.replaceChildren(); fig.classList.remove('is-live', 'is-closed'); fig.classList.add('is-flat'); marks.forEach((m) => { m.style.opacity = ''; }); });
      inView.observe(host);
      size();
      cancelAnimationFrame(raf);
      draw(performance.now());
      fig.classList.add('is-live');
    });
  }, { rootMargin: '80% 0px' });
  io.observe(fig);
  addEventListener('resize', size);
  addEventListener('pointermove', move, { passive: true });
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
  host.addEventListener('pointerdown', down);
  toggle?.addEventListener('click', press);
  return () => {
    gone = true;
    io.disconnect();
    inView.disconnect();
    clearTimeout(rest);
    cancelAnimationFrame(raf);
    removeEventListener('resize', size);
    removeEventListener('pointermove', move);
    removeEventListener('pointerup', up);
    removeEventListener('pointercancel', up);
    toggle?.removeEventListener('click', press);
    stage?.dispose();
  };
}
