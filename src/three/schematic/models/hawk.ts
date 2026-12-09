import * as THREE from 'three';
import type { Kit } from '../kit';
import type { Build } from './index';

/** Front end by lens: the barrel's profile, the lens and the hood, from the four studio photos. */
const FRONT: Record<string, { end: number; r: number; lens: number; pts: [number, number][] }> = {
  25: { end: -78, r: 25, lens: 19, pts: [[-58, 24], [-60, 25.5], [-63, 25.5], [-64, 23.5], [-67, 23.5], [-68, 25.5], [-71, 25.5], [-72, 24], [-76, 25], [-78, 24.4], [-78, 20.5], [-70, 19.5], [-60, 19]] },
  35: { end: -97, r: 28, lens: 23, pts: [[-58, 25], [-62, 27], [-68, 27], [-69, 25], [-73, 25], [-74, 27], [-80, 27], [-81, 25.5], [-85, 26], [-92, 28.4], [-97, 28], [-97, 24.6], [-86, 23.4], [-60, 22]] },
  50: { end: -98, r: 36, lens: 30.5, pts: [[-60, 29], [-63, 30], [-67, 33], [-72, 35.4], [-78, 36], [-95, 36], [-98, 34.8], [-98, 32.4], [-90, 31], [-80, 30], [-60, 25]] },
  75: { end: -126, r: 44.5, lens: 37, pts: [[-58, 28], [-66, 29], [-76, 34], [-88, 39], [-98, 41], [-100, 43], [-108, 43], [-110, 42], [-122, 44.6], [-126, 44], [-126, 41.2], [-112, 39], [-100, 37.6], [-60, 26]] },
};

export const hawk: Build = (k: Kit, variant, part) => {
  const f = FRONT[variant] ?? FRONT[50];
  const o = part('objective');
  k.lathe(o, f.pts, k.metal);
  k.lens(o, f.end + 9, f.lens);
  k.ring(o, f.end + 6, f.end + 9, f.lens + 1.6, f.lens - 0.6, k.trim);
  k.ring(o, -61, -42, 29.6, 22, k.rubber);
  for (const [x, t] of [[-57.4, 0], [-51.6, 0], [-45.8, 0]]) k.blocks(o, x, 4.2, 29.8, 34, 3.6, k.rubber, 0, 0, t);
  if (variant !== '50') k.cap(o, f.r + 1.5, f.end + 16, -47, f.r + 46, [f.end + 16, -8, f.r - 5]);
  o.userData = { centre: [(f.end - 42) / 2, 0, 0] };
  const inner = part('objective', [-58, 0, 0]);
  k.ring(inner, -48, -40, 21, 17, k.trim);
  k.lens(inner, -44, 17, 0, 0, -1, k.clear, 0.3);

  k.detector(part('detector'), -28, 42);
  k.board(part('processing'), -17.1, 46, 'cpu');
  k.board(part('connectivity'), -8.8, 46, 'radio');
  k.display(part('display'), 26, 34);

  const e = part('eyepiece');
  k.ring(e, 42, 47, 25, 14, k.metal);
  k.ring(e, 47, 57, 22.5, 14, k.metal);
  k.blocks(e, 52, 7, 22.4, 24, 2.6, k.metal);
  k.lens(e, 56, 15, 0, 0, 1);
  k.eyecup(e, 57, 24, 44, 4);

  // Two CR123A cells across the body, one above the other, behind the round cap on the near side (A2716, A2725).
  // They lie between the boards and the display, above the display's ribbon, and leave towards the viewer.
  const BAY = { x: 3, y: [16, -3], inner: -5.5, mouth: 29.5 };
  const b = part('power');
  BAY.y.forEach((y, i) => k.battery(b, 'CR123A', [BAY.x, y, (BAY.inner + BAY.mouth) / 2 - 0.25], 'z', i ? -1 : 1));
  b.userData = { centre: [BAY.x, BAY.y[0], 4] }; // the label's dot on the upper cell, clear of the cap in front of it
  const cap = part('power', [0, 0, 58]); // the cap with its lever, a little further out than the cells
  k.cyl(cap, 21, 5, k.trim, BAY.x, 6.5, 32, 'z', 44);
  k.cyl(cap, 18.6, 4, k.metal, BAY.x, 6.5, 35.6, 'z', 44);
  k.cyl(cap, 5, 4, k.screw, BAY.x, 6.5, 39, 'z', 24);
  const lever = k.add(cap, new THREE.TorusGeometry(14.6, 2.4, 6, 22, Math.PI * 0.95), k.trim, BAY.x, 6.5, 38.4);
  lever.rotation.z = -0.9;
  lever.userData.plain = true;

  const h = part('housing');
  k.box(h, 82, 62, 60, k.hull, 1, 0, 0, 6);
  for (const y of BAY.y) k.bay(h, 'CR123A', [BAY.x, y, 0], 'z', BAY.mouth, BAY.inner - 0.5, 1);
  k.ring(h, -42, -38, 27, 18, k.trim);
  k.box(h, 42, 4, 42, k.rubber, 18, 32, 0, 1.2);
  for (const [x, z] of [[18, 0], [7, 0], [29, 0], [18, 13], [18, -13]]) k.cyl(h, 4.4, 4, k.trim, x, 35, z, 'y', 22, 4.8);
  k.box(h, 24, 11, 34, k.metal, -21, 35, 0, 2);
  k.screws(h, [[-29, 41, 12], [-29, 41, -12], [-13, 41, 12], [-13, 41, -12]], 'y');
  // the far side: an accessory rail and a knob
  k.box(h, 46, 14, 4, k.metal, -8, 2, -31, 1);
  for (let i = 0; i < 6; i++) k.box(h, 4.6, 15, 5, k.trim, -27 + i * 8, 2, -34, 0.8);
  k.cyl(h, 9, 10, k.trim, 28, 4, -35, 'z', 28);
  k.screws(h, [[-33, 21, 30], [36, 21, 30], [-33, -21, 30], [36, -21, 30]], 'z', 2.2);

  const m = part('housing', [-34, -16, 0]);
  k.box(m, 122, 9, 30, k.metal, -18, -36, 0, 2.4);
  for (let i = 0; i < 8; i++) k.box(m, 6.5, 5, 22, k.trim, -68 + i * 14, -42, 0, 0.8);
  k.box(m, 34, 9, 8, k.metal, -2, -43, 14, 1.6);
  k.box(m, 34, 9, 8, k.metal, -2, -43, -14, 1.6);
  for (const x of [-12, 8]) { k.cyl(m, 4.8, 5, k.screw, x, -43, 20, 'z', 6); k.cyl(m, 2, 34, k.screw, x, -43, 2, 'z', 10); }
};
