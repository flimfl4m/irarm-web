import type { Build } from './index';

export const tclip: Build = (k, _variant, part) => {
  k.metal.color.set('#131a17');
  k.trim.color.set('#222b27');
  const o = part('objective');
  k.lathe(o, [[-30, 19], [-31, 21.4], [-40, 21.4], [-41, 20], [-44, 20], [-45, 23], [-49, 25.4], [-60, 25.4], [-62, 24.4], [-62, 22.4], [-54, 21.4], [-32, 17]], k.metal);
  k.blocks(o, -35.6, 7, 21.2, 28, 2.2, k.trim);
  k.lens(o, -54, 21.2);
  // the cell stands under the turret (x 3.4), so the boards close up in front of it and the display starts behind it
  const T = 3.4;
  k.detector(part('detector'), -22, 29);
  k.board(part('processing'), -15.4, 31, 'cpu');
  k.board(part('storage'), -7.5, 31, 'radio');
  k.display(part('display'), 20.8, 20);
  const e = part('eyepiece');
  k.lathe(e, [[28, 14], [28, 20], [30, 21], [38, 21], [39, 20.4], [42, 20.4], [43, 22.6], [54, 22.6], [56, 21.4], [56, 17], [50, 16]], k.metal);
  k.blocks(e, 48.5, 8, 22.4, 26, 2.3, k.trim);
  k.lens(e, 51, 16, 0, 0, 1);

  // One CR123A, upright under the knurled turret knob, which is the battery cap (A2715): they come out upwards together.
  const b = part('power');
  k.battery(b, 'CR123A', [T, 23.75, 0], 'y', 1);
  const knob = k.cyl(b, 10.4, 11, k.trim, T, 36.5, 0, 'y', 30);
  knob.userData.plain = false;
  for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; k.box(b, 2, 9, 1.8, k.trim, T + Math.cos(a) * 10.4, 36.5, Math.sin(a) * 10.4).rotation.y = -a; }

  const h = part('housing');
  // an eight-sided centre section between two collars
  k.lathe(h, [[-30, 18], [-30, 22.4], [-27, 25.4], [24, 25.4], [27, 22.4], [27, 18]], k.hull, 0, 0, 8).rotation.x = Math.PI / 8;
  k.ring(h, -32, -28, 22.6, 17, k.trim);
  k.ring(h, 25, 29, 22, 17, k.trim);
  k.along(h, 'y', [T, 0, 0], (s) => k.ring(s, 22, 31, 12.5, 8.9, k.metal)); // the turret's collar, and below it the bay
  k.bay(h, 'CR123A', [T, 0, 0], 'y', 31, 6, 0.6);
  for (let i = 0; i < 3; i++) k.cyl(h, 3.2, 3, k.rubber, -18 + i * 8, 16.4, 17.4, 'z', 18);
  k.box(h, 24, 1.1, 0.6, k.ceramic, 0, 3, 23.7); // where the white lettering sits
  k.box(h, 15, 0.8, 0.6, k.ceramic, -6, -1, 23.7);
  k.screws(h, [[-24, 0, 23.4], [22, 0, 23.4]], 'z', 1.8);

  const m = part('mount');
  k.box(m, 44, 8, 26, k.metal, 0, -27, 0, 2);
  for (let i = 0; i < 4; i++) k.box(m, 5, 5, 20, k.trim, -16 + i * 10.6, -36, 0, 0.8);
  k.box(m, 40, 8, 5, k.metal, 0, -37, 13, 1.2);
  k.box(m, 40, 8, 5, k.metal, 0, -37, -13, 1.2);
  k.cyl(m, 4.6, 6, k.screw, 8, -36, 18, 'z', 18);
  k.box(m, 25, 5, 3.4, k.trim, -2, -36, 21, 1);
};
