// Pure maths: no three.js here. The page, the still renderer and the unit tests all use it.
// Millimetres; the optical axis is x, the front (the objective) at -x, y up, z towards the viewer.
export type ModelId = 'hawk' | 'mini' | 'tclip' | 'pvsf' | 'pvs14';
export type Vec = [number, number, number];
export interface View { yaw: number; pitch: number; dist: number; at: Vec }
/** `with`: this part rides on another one: it goes where that part goes, and its own `vec` is added on top (the batteries leave with the housing, then slide out of their bay). */
interface Part { key: string; vec: Vec; act: 1 | 2 | 3; with?: string }
export interface ModelPose { parts: Part[]; closed: View; open: View }

/** In the order they open. `vec` is where a part goes when the device is open. */
export const POSES: Record<ModelId, ModelPose> = {
  hawk: {
    parts: [
      { key: 'objective', vec: [-84, 0, 0], act: 1 }, { key: 'detector', vec: [-46, 0, 0], act: 1 },
      { key: 'housing', vec: [0, 68, -8], act: 2 }, { key: 'processing', vec: [-21.9, 0, 0], act: 2 }, { key: 'display', vec: [18, 0, 0], act: 2 }, { key: 'eyepiece', vec: [46, 0, 0], act: 2 },
      { key: 'power', vec: [0, 0, 46], act: 3, with: 'housing' }, { key: 'connectivity', vec: [9.8, 0, 0], act: 3 },
    ],
    closed: { yaw: 44, pitch: 13, dist: 455, at: [-2, 2, 0] }, open: { yaw: 31, pitch: 14, dist: 650, at: [-22, 12, 0] },
  },
  mini: {
    parts: [
      { key: 'objective', vec: [-62, 0, 0], act: 1 }, { key: 'detector', vec: [-44, 0, 0], act: 1 }, { key: 'housing', vec: [2, 47, -6], act: 2 }, { key: 'processing', vec: [-20, 0, 0], act: 2 },
      { key: 'display', vec: [22, 0, 0], act: 2 }, { key: 'eyepiece', vec: [44, 0, 0], act: 2 }, { key: 'power', vec: [-81, 0, 0], act: 3, with: 'housing' }, { key: 'connectivity', vec: [1, 0, 0], act: 3 },
    ],
    closed: { yaw: 46, pitch: 15, dist: 290, at: [-2, 8, 0] }, open: { yaw: 31, pitch: 14, dist: 420, at: [-10, 12, 0] },
  },
  tclip: {
    parts: [
      { key: 'objective', vec: [-70, 0, 0], act: 1 }, { key: 'detector', vec: [-48, 0, 0], act: 1 }, { key: 'housing', vec: [0, 48, -6], act: 2 }, { key: 'processing', vec: [-18.6, 0, 0], act: 2 }, { key: 'storage', vec: [9.5, 0, 0], act: 2 },
      { key: 'display', vec: [17.6, 0, 0], act: 2 }, { key: 'eyepiece', vec: [50, 0, 0], act: 2 }, { key: 'power', vec: [0, 32, 0], act: 3, with: 'housing' }, { key: 'mount', vec: [-12, -10, 0], act: 3 },
    ],
    closed: { yaw: 44, pitch: 14, dist: 300, at: [0, 0, 0] }, open: { yaw: 31, pitch: 14, dist: 440, at: [-8, 10, 0] },
  },
  pvsf: {
    parts: [
      { key: 'objective', vec: [-76, 0, 0], act: 1 }, { key: 'nightvision', vec: [-18, -46, 24], act: 1 }, { key: 'detector', vec: [-52, 0, 0], act: 1 }, { key: 'housing', vec: [2, 58, -8], act: 2 },
      { key: 'processing', vec: [-24, 0, 0], act: 2 }, { key: 'display', vec: [18, 0, 0], act: 2 }, { key: 'eyepiece', vec: [52, 0, 0], act: 2 }, { key: 'power', vec: [-81, 0, 0], act: 3, with: 'housing' },
    ],
    closed: { yaw: 46, pitch: 16, dist: 390, at: [-2, 4, 4] }, open: { yaw: 33, pitch: 15, dist: 560, at: [-14, 12, 0] },
  },
  pvs14: {
    parts: [
      { key: 'objective', vec: [-64, 0, 0], act: 1 }, { key: 'housing', vec: [0, 48, -8], act: 2 }, { key: 'tube', vec: [-4, 0, 0], act: 2 }, { key: 'eyepiece', vec: [56, 0, 0], act: 2 },
      { key: 'power', vec: [-60, 0, 0], act: 3, with: 'housing' }, { key: 'controls', vec: [40, -34, 16], act: 3 },
    ],
    closed: { yaw: 46, pitch: 15, dist: 285, at: [0, 3, 0] }, open: { yaw: 31, pitch: 14, dist: 400, at: [-4, 6, 0] },
  },
};

/** Everything is open from here until CLOSE. */
export const HOLD = 0.68;
const OPEN = 0.08, CLOSE = 0.76, SEATED = 0.95;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => { const c = clamp(v); return c * c * (3 - 2 * c); };
/** Part i of n: when it starts and how long it takes. The next one starts before it has arrived, so something always moves. */
const slot = (i: number, n: number, from: number, to: number, lap: number) => { const d = (to - from) / (n - 1 + lap); return { from: from + i * d, len: d * lap }; };

/** 0: assembled. The parts open one after another, stay open from HOLD to CLOSE, and go back in the opposite order. */
export function poseAt(model: ModelId, p: number): { open: Record<string, number>; tags: Record<string, number>; view: number; place: number; turn: number; last: string } {
  const { parts } = POSES[model], n = parts.length;
  const tags: Record<string, number> = {};
  let last = '';
  parts.forEach((x, i) => {
    const out = slot(i, n, OPEN, HOLD, 1.6), back = slot(n - 1 - i, n, CLOSE, SEATED, 2.6);
    tags[x.key] = smooth((p - out.from) / out.len) * (1 - smooth((p - back.from) / back.len));
    if (p > out.from + out.len * 0.4) last = x.key;
  });
  const open = { ...tags };
  const place = smooth((p - 0.02) / 0.28), view = place * (1 - smooth((p - 0.87) / 0.11)); // the camera waits for the objective, the last part home
  return { open, tags, view, place, turn: view * (8 - 14 * clamp((p - 0.15) / 0.6)), last: p > CLOSE + 0.02 ? '' : last };
}
/** The progress at which a part has arrived. */
export function arrival(model: ModelId, key: string) { const { parts } = POSES[model]; const s = slot(parts.findIndex((x) => x.key === key), parts.length, OPEN, HOLD, 1.6); return s.from + s.len; }
/** From the first part of an act to the first part of the next one. */
export function actRange(model: ModelId, act: 1 | 2 | 3): [number, number] {
  const { parts } = POSES[model];
  const start = (a: number) => { const i = parts.findIndex((x) => x.act === a); return i < 0 ? CLOSE + 0.04 : slot(i, parts.length, OPEN, HOLD, 1.6).from; };
  return [start(act), start(act + 1)];
}

export const FOV = 24;
export const ASPECT = 1.6;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const mix = (a: View, b: View, t: number): View => ({ yaw: lerp(a.yaw, b.yaw, t), pitch: lerp(a.pitch, b.pitch, t), dist: lerp(a.dist, b.dist, t), at: a.at.map((v, i) => lerp(v, b.at[i], t)) as Vec });

export function cameraAt(v: View): Vec {
  const y = (v.yaw * Math.PI) / 180, p = (v.pitch * Math.PI) / 180;
  return [v.at[0] - v.dist * Math.sin(y) * Math.cos(p), v.at[1] + v.dist * Math.sin(p), v.at[2] + v.dist * Math.cos(y) * Math.cos(p)];
}

/** Where a point lands in the 16:10 frame, in percent from its top left. */
export function project(pt: Vec, v: View): [number, number] {
  const c = cameraAt(v);
  const f = v.at.map((a, i) => (a - c[i]) / v.dist) as Vec;
  const rl = Math.hypot(f[2], f[0]);
  const r: Vec = [-f[2] / rl, 0, f[0] / rl];
  const u: Vec = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const d = pt.map((x, i) => x - c[i]) as Vec;
  const dot = (a: Vec) => a[0] * d[0] + a[1] * d[1] + a[2] * d[2];
  const k = 1 / (dot(f) * Math.tan((FOV * Math.PI) / 360));
  return [50 + (dot(r) * k * 50) / ASPECT, 50 - dot(u) * k * 50];
}

export interface Box { x: number; y: number; w: number; h: number }
/** Room kept for the row of labels above and the row below on a wide stage: narrow labels are taller. */
export const rows = (w: number) => (w < 1280 ? { top: 168, bottom: 142 } : { top: 150, bottom: 104 });
/** The 16:10 frame of the open device inside a stage: between the label rows on a wide one. */
export function frameBox(w: number, h: number, wide: boolean): Box {
  const ROWS = rows(w);
  const bw = wide ? Math.min(w * 0.94, ((h - ROWS.top - ROWS.bottom) / 0.92) * ASPECT) : w * 0.95;
  const bh = bw / ASPECT;
  return { x: (w - bw) / 2, y: wide ? ROWS.top + (h - ROWS.top - ROWS.bottom - bh) / 2 : (h - bh) / 2, w: bw, h: bh };
}

/**
 * Label places on a wide stage: two rows, each in the order of its marks from left to right. The parts furthest left go
 * below, because the stage's heading and captions stand at the top left; the top row starts after them, at `left`.
 */
export function placeLabels(marks: Record<string, number[]>, w: number, h: number, labelW: number, gut: number, left: number): Record<string, { x: number; y: number; up: boolean }> {
  const keys = Object.keys(marks).sort((a, b) => marks[a][0] - marks[b][0]);
  const high = keys.filter((k) => marks[k][1] < 34);
  const low = keys.filter((k) => marks[k][1] > 66);
  for (const k of keys) if (!high.includes(k) && !low.includes(k)) (low.length < Math.ceil(keys.length / 2) ? low : high).push(k);
  const out: Record<string, { x: number; y: number; up: boolean }> = {};
  [high, low].forEach((row, i) => {
    row.sort((a, b) => marks[a][0] - marks[b][0]);
    const from = i ? gut : left, room = w - gut - from - labelW;
    row.forEach((k, n) => { out[k] = { x: from + (row.length > 1 ? (room * n) / (row.length - 1) : room / 2), y: i ? h - rows(w).bottom + 8 : 28, up: i === 0 }; });
  });
  return out;
}
