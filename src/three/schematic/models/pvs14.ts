import type { Build } from './index';

export const pvs14: Build = (k, _variant, part) => {
  k.metal.color.set('#4d3d2a'); k.metal.metalness = 0.5; k.metal.roughness = 0.44;
  k.trim.color.set('#332819'); k.trim.metalness = 0.65;
  k.rubber.color.set('#42362a');
  const o = part('objective');
  k.lathe(o, [[-24, 17], [-28, 19], [-33, 19], [-34, 21], [-50, 21], [-52, 20], [-52, 16], [-46, 15], [-26, 13]], k.metal);
  k.blocks(o, -42, 13, 20.8, 22, 3, k.metal);
  k.lens(o, -46, 15);

  // the tube bay is empty: a dashed outline where a tube would sit
  const t = part('tube');
  k.ring(t, -20, -17, 17.5, 14, k.trim);
  k.ring(t, 17, 20, 17.5, 14, k.trim);
  for (let i = 0; i < 12; i++) for (let j = 0; j < 4; j++) { const a = (i / 12) * Math.PI * 2; k.box(t, 5, 0.6, 0.6, k.ceramic, -12.5 + j * 8.4, Math.cos(a) * 16, Math.sin(a) * 16).userData.plain = true; }

  const e = part('eyepiece');
  k.lathe(e, [[24, 13], [24, 18], [26, 19.6], [36, 19.6], [37, 18], [37, 14]], k.metal);
  k.blocks(e, 31, 8, 19.4, 24, 2.4, k.metal);
  k.lens(e, 37, 14, 0, 0, 1);
  k.eyecup(e, 37, 18, 23, 2);

  // One AA in a tube along the top near corner, closed at the front by the knurled cap (A2768-A2770). Far enough out that
  // the cap clears the objective, and outside the body's chamfer, so no wall of the body crosses the bore.
  const [Y, Z] = [25, 25];
  k.battery(part('power'), 'AA', [-0.25, Y, Z], 'x', -1);
  const cap = part('power', [-70, 0, 0]);
  k.ring(cap, -34, -26, 10.6, 0.01, k.trim, Y, Z);
  k.blocks(cap, -30, 6, 10.4, 18, 1.8, k.trim, Y, Z);

  const c = part('controls');
  k.cyl(c, 8.4, 8, k.trim, 14, 2, 28, 'z', 26);
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; k.box(c, 2, 2, 7, k.trim, 14 + Math.cos(a) * 8.3, 2 + Math.sin(a) * 8.3, 28).rotation.z = a; }
  k.box(c, 12, 2, 1.6, k.ceramic, 14, 2, 32.4);
  k.cyl(c, 3.4, 5, k.chip, -6, 4, 26, 'z', 18);

  const h = part('housing');
  k.box(h, 50, 42, 44, k.metal, 0, 0, 0, 6);
  k.ring(h, -26, 26, 10, 7.65, k.metal, Y, Z);
  k.ring(h, 26, 28, 10, 0.01, k.metal, Y, Z);
  k.box(h, 44, 4, 6, k.metal, 0, 17.5, 17.5).rotation.x = Math.PI / 4; // the web between the body and the tube
  for (let i = 0; i < 5; i++) k.box(h, 46, 2.4, 3, k.trim, 0, -14 + i * 5.2, 22, 0.6);
  for (let i = 0; i < 4; i++) k.box(h, 44, 3, 2.6, k.trim, 0, 21.6, -14 + i * 5.4, 0.6);
  for (const x of [-16, 16]) { k.box(h, 10, 8, 12, k.metal, x, -23, -6, 2); k.cyl(h, 2.4, 14, k.steel, x, -24, -6, 'z', 14); }
  k.screws(h, [[-21, 10, 22], [21, -17, 22]], 'z', 1.8);
};
