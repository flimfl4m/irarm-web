import type { Build } from './index';
import type { Kit } from '../kit';
import type * as THREE from 'three';

/** The Mini family's objective barrel: a notched focus ring and the lens, by lens size. */
function barrel(k: Kit, o: THREE.Group, variant: string, x: number) {
  const s = { 9: { len: 19, r: 20.5, lens: 10 }, 19: { len: 23, r: 21, lens: 14.5 }, 25: { len: 31, r: 22, lens: 17.5 } }[variant] ?? { len: 23, r: 21, lens: 14.5 };
  k.ring(o, x - 9, x, 20, 12, k.metal);
  k.ring(o, x - 9 - s.len * 0.62, x - 9, s.r, s.lens, k.rubber);
  k.blocks(o, x - 9 - s.len * 0.31, s.len * 0.5, s.r, 18, 3.6, k.rubber);
  const end = x - 9 - s.len;
  k.lathe(o, [[x - 9 - s.len * 0.6, s.r - 1], [end + 1, s.r - 0.6], [end, s.r - 1.8], [end, s.lens + 1.4], [end + 5, s.lens]], k.metal);
  k.lens(o, end + 5, s.lens);
  k.cap(o, s.r, end + 12, -s.r - 9, s.r + 26, [x - 10, -8, 18]);
  o.userData = { centre: [(end + x) / 2, 0, 0] };
}
function eye(k: Kit, e: THREE.Group, x: number, r = 18, len = 26) {
  k.ring(e, x, x + 6, r, 11, k.metal);
  k.blocks(e, x + 3, 4.4, r, 22, 2.2, k.metal);
  k.lens(e, x + 6, 12, 0, 0, 1);
  k.eyecup(e, x + 6, r, len, 3);
}

export const mini: Build = (k, variant, part) => {
  barrel(k, part('objective'), variant, -25);
  k.detector(part('detector'), -14, 30);
  k.board(part('processing'), -3, 32, 'cpu');
  k.board(part('connectivity'), 8, 32, 'radio');
  k.display(part('display'), 16, 22);
  eye(k, part('eyepiece'), 26);

  // The battery tube on top runs from the objective's front to the eyecup (A2713). Two CR123A end to end, which is also
  // the room one 18650 needs; they slide out of the front, after the fluted cap with its lug. Far enough from the axis
  // that the cap clears the 25 mm barrel.
  const [Y, Z] = [37, 4];
  k.battery(part('power'), 'CR123A', [-28.25, Y, Z], 'x', -1);
  k.battery(part('power', [-76, 0, 0]), 'CR123A', [6.25, Y, Z], 'x', -1);
  const cap = part('power', [-85.5, 0, 0]);
  k.ring(cap, -58, -46, 13.6, 0.01, k.trim, Y, Z);
  k.blocks(cap, -52, 10, 13.4, 18, 2.4, k.trim, Y, Z);
  k.cyl(cap, 3, 4, k.steel, -60, Y, Z, 'x', 14);

  const h = part('housing');
  k.box(h, 51, 45, 45, k.metal, 0, 0, 0, 8);
  k.box(h, 40, 12.5, 30, k.metal, 2, 19.25, -5, 4); // the deck under the tube, with the three buttons
  k.ring(h, -46, 24, 12.4, 8.9, k.metal, Y, Z);
  k.box(h, 46, 7, 18, k.metal, 0, 23, Z, 1.5); // the saddle that joins the tube to the body, below its bore
  k.ring(h, 24, 28, 11, 0.01, k.metal, Y, Z);
  for (let i = 0; i < 3; i++) k.cyl(h, 4.4, 4, k.rubber, -12 + i * 12.5, 26.5, -15, 'y', 20, 5);
  k.box(h, 34, 30, 3, k.metal, 2, -2, 22.6, 1.2); // the near side: a flat panel with one long groove
  k.box(h, 20, 1.6, 1.2, k.chip, 4, -9, 24.2);
  for (let i = 0; i < 3; i++) k.cyl(h, 2.6, 1.6, i === 1 ? k.chip : k.gold, -8 + i * 8, -4, -22.6, 'z', 18); // the far side: the contacts
  k.screws(h, [[-20, 14, 22], [21, 14, 22], [-20, -16, 22], [21, -16, 22]], 'z', 1.4);
  k.box(h, 26, 5, 16, k.trim, 0, -23, 0, 1.4);
};

export const pvsf: Build = (k, variant, part) => {
  barrel(k, part('objective'), variant, -38);
  const n = part('nightvision');
  k.ring(n, -52, -38, 12.5, 8, k.metal, 2, 36);
  k.ring(n, -60, -52, 14, 9, k.rubber, 2, 36);
  k.blocks(n, -56, 6, 14, 16, 2.6, k.rubber, 2, 36);
  k.lens(n, -57, 9.4, 2, 36);
  k.ring(n, -38, 4, 11, 8, k.trim, 2, 36);
  k.lens(n, 4, 8, 2, 36, 1, k.clear);
  k.detector(part('detector'), -24, 34);
  k.board(part('processing'), -6, 38, 'cpu');
  k.display(part('display'), 16, 28);
  eye(k, part('eyepiece'), 40, 20, 34);
  // A drawing choice (A2712 doesn't show the bay): a tube on the side body, over the night vision channel, closed at the
  // front by the cap; the two CR123A slide out forwards, as in the Mini.
  const [Y, Z] = [28, 37];
  k.battery(part('power'), 'CR123A', [-25.25, Y, Z], 'x', -1);
  k.battery(part('power', [-76, 0, 0]), 'CR123A', [9.25, Y, Z], 'x', -1);
  const cap = part('power', [-85.5, 0, 0]);
  k.ring(cap, -52, -43, 11.5, 0.01, k.trim, Y, Z);
  k.blocks(cap, -47.5, 7, 11.3, 16, 2.4, k.trim, Y, Z);

  const h = part('housing');
  k.box(h, 78, 48, 46, k.metal, 1, 0, 0, 5);
  k.box(h, 66, 38, 30, k.metal, -4, -2, 35, 5); // the side body, round the night vision channel, under the tube
  k.box(h, 62, 8, 45, k.metal, -2, 26, 1.5, 2.5);
  k.ring(h, -43, 27, 11, 8.9, k.metal, Y, Z);
  k.ring(h, 27, 30, 10, 0.01, k.metal, Y, Z);
  for (let i = 0; i < 3; i++) k.cyl(h, 5, 4, k.rubber, -18 + i * 15, 32, 10, 'y', 20, 5.6);
  for (let i = 0; i < 3; i++) k.cyl(h, 2, 1.4, k.chip, -37, 14, 14 + i * 5, 'x', 12);
  for (let i = 0; i < 3; i++) k.box(h, 40, 1.6, 2, k.trim, -4, 6 - i * 6, 50.2);
  k.screws(h, [[-30, 11, 50], [22, 11, 50], [-30, -14, 50], [22, -14, 50]], 'z');
  k.box(h, 40, 7, 22, k.trim, 0, -27, 2, 1.6);
};
