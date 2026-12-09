import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type P2 = [number, number];
const std = (color: string, metalness: number, roughness: number, more: object = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...more });

/** The detector's picture: a warm shape on a cool ground, along a thermal ramp. */
function heatTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 96;
  const g = c.getContext('2d')!;
  g.fillStyle = '#140c02'; g.fillRect(0, 0, 128, 96);
  for (const [x, y, r, a] of [[64, 50, 46, 0.9], [44, 60, 26, 0.6], [84, 36, 24, 0.8]]) {
    const s = g.createRadialGradient(x, y, 0, x, y, r);
    s.addColorStop(0, `rgba(246,221,160,${a})`); s.addColorStop(0.4, `rgba(245,158,11,${a * 0.7})`); s.addColorStop(1, 'rgba(138,90,20,0)');
    g.fillStyle = s; g.fillRect(0, 0, 128, 96);
  }
  g.strokeStyle = 'rgba(7,9,11,.35)';
  for (let i = 0; i <= 128; i += 8) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 96); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Cell sizes in mm: radius, and length with the + terminal (CR123A 17 × 34.5, AA 14.5 × 50.5). */
export const CELLS = { CR123A: { r: 8.5, len: 34.5 }, AA: { r: 7.25, len: 50.5 } };
export type Cell = keyof typeof CELLS;

/** Materials and shapes shared by the five models. Lathes and cylinders lie along x, the optical axis. */
export class Kit {
  metal = std('#191c1f', 0.35, 0.56);
  trim = std('#2b3034', 0.45, 0.48);
  rubber = std('#151719', 0.02, 0.78);
  screw = std('#4b5358', 0.75, 0.4);
  steel = std('#a9b2b6', 0.9, 0.3);
  gold = std('#d8a544', 0.95, 0.32);
  pcb = std('#17563a', 0.1, 0.6);
  chip = std('#16191b', 0.2, 0.5);
  cell = std('#31506b', 0.35, 0.45);
  ceramic = std('#cfd3cf', 0.05, 0.7);
  flex = std('#b9722a', 0.2, 0.5, { side: THREE.DoubleSide });
  glass: THREE.MeshPhysicalMaterial;
  clear = new THREE.MeshPhysicalMaterial({ color: '#9db8c6', metalness: 0, roughness: 0.06, transparent: true, opacity: 0.42, clearcoat: 1 });
  heat = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#fff', emissiveMap: heatTexture(), emissiveIntensity: 1.15 });
  screen = std('#0a1216', 0, 0.2, { emissive: '#7fa9b5', emissiveIntensity: 0.55 });
  constructor(public seg = 56, lens = '#2b4a63') {
    this.glass = new THREE.MeshPhysicalMaterial({ color: lens, metalness: 0.92, roughness: 0.13, clearcoat: 1, clearcoatRoughness: 0.05 });
  }

  add(g: THREE.Group, geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    g.add(m);
    return m;
  }
  lathe(g: THREE.Group, pts: P2[], mat: THREE.Material, y = 0, z = 0, seg = this.seg, raw = false) {
    // a profile drawn the other way round would turn the surface inside out
    const area = pts.reduce((a, [x, r], i) => { const [x2, r2] = pts[(i + 1) % pts.length]; return a + x * r2 - x2 * r; }, 0);
    if (!raw && area > 0) pts = [...pts].reverse();
    return this.add(g, new THREE.LatheGeometry(pts.map(([x, r]) => new THREE.Vector2(r, x)), seg).rotateZ(-Math.PI / 2), mat, 0, y, z);
  }
  /** A tube wall with lips at both ends. */
  ring(g: THREE.Group, x0: number, x1: number, r: number, inner: number, mat: THREE.Material, y = 0, z = 0) {
    const b = Math.min(1.2, (r - inner) / 2);
    return this.lathe(g, [[x0, inner], [x0, r - b], [x0 + b, r], [x1 - b, r], [x1, r - b], [x1, inner], [x0, inner]], mat, y, z);
  }
  /** A cylinder along any axis. */
  cyl(g: THREE.Group, r: number, len: number, mat: THREE.Material, x: number, y: number, z: number, axis: 'x' | 'y' | 'z' = 'x', seg = 28, r2 = r) {
    const geo = new THREE.CylinderGeometry(r, r2, len, seg);
    if (axis === 'x') geo.rotateZ(Math.PI / 2);
    if (axis === 'z') geo.rotateX(Math.PI / 2);
    return this.add(g, geo, mat, x, y, z);
  }
  /** A box with cut edges: w along x, h along y, d along z. */
  box(g: THREE.Group, w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, c = 0) {
    if (!c) return this.add(g, new THREE.BoxGeometry(w, h, d), mat, x, y, z);
    const s = new THREE.Shape(), a = d / 2 - c, b = h / 2 - c, k = c * 0.9;
    s.moveTo(-a + k, -b); s.lineTo(a - k, -b); s.lineTo(a, -b + k); s.lineTo(a, b - k); s.lineTo(a - k, b); s.lineTo(-a + k, b); s.lineTo(-a, b - k); s.lineTo(-a, -b + k); s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: w - 2 * c, bevelThickness: c, bevelSize: c, bevelSegments: 1, curveSegments: 1 });
    return this.add(g, geo.translate(0, 0, -(w - 2 * c) / 2).rotateY(Math.PI / 2), mat, x, y, z);
  }
  /** A domed lens facing the front (dir -1) or the eye (dir 1). */
  lens(g: THREE.Group, x: number, r: number, y = 0, z = 0, dir = -1, mat: THREE.Material = this.glass, bulge = 0.2) {
    const pts: P2[] = [];
    for (let i = 0; i <= 10; i++) { const k = i / 10; pts.push([x + dir * bulge * r * (1 - k * k), r * k + 0.001]); }
    const m = this.lathe(g, dir < 0 ? pts : pts.reverse(), mat, y, z, this.seg, true);
    m.userData.plain = true;
    return m;
  }
  /** Raised blocks around a ring: a knurl, flutes or grip ribs. */
  blocks(g: THREE.Group, x: number, len: number, r: number, n: number, size: number, mat: THREE.Material, y = 0, z = 0, twist = 0) {
    for (let i = 0; i < n; i++) {
      const a = ((i + twist) / n) * Math.PI * 2;
      const m = this.box(g, len, 1.8, size, mat, x, y + Math.cos(a) * r, z + Math.sin(a) * r);
      m.rotation.x = a;
      m.userData.plain = n > 24;
    }
  }
  screws(g: THREE.Group, at: [number, number, number][], axis: 'x' | 'y' | 'z', r = 2) {
    for (const [x, y, z] of at) this.cyl(g, r, 1.6, this.screw, x, y, z, axis, 12).userData.plain = true;
  }
  /** A board across the axis, with chips on its front. kind picks the layout. */
  board(g: THREE.Group, x: number, s: number, kind: 'cpu' | 'radio') {
    this.box(g, 1.8, s, s, this.pcb, x, 0, 0);
    const f = x - 1.8, u = s / 46;
    const part = (w: number, h: number, y: number, z: number, t: number, m: THREE.Material) => this.box(g, t, h * u, w * u, m, f - t / 2 + 0.9, y * u, z * u);
    if (kind === 'cpu') {
      part(20, 20, 4, -4, 2.6, this.chip); part(9, 12, 6, 14, 1.8, this.chip); part(9, 12, -10, 14, 1.8, this.chip); part(16, 6, -14, -6, 2.4, this.ceramic); part(13, 13, 4, -4, 3.2, this.trim);
    } else {
      part(20, 16, 9, -8, 3.4, this.steel); part(11, 11, 9, 13, 2, this.chip); part(12, 8, -9, 11, 2, this.chip); part(11, 5, -18, -9, 5, this.steel);
      for (let i = 0; i < 4; i++) part(14, 0.9, -5 - i * 2.2, -11, 1.2, this.gold);
    }
    for (let i = 0; i < 7; i++) part(2, 1, -20, -9 + i * 4, 1.2, this.gold);
    this.screws(g, [[f, s * 0.42, s * 0.42], [f, -s * 0.42, s * 0.42], [f, s * 0.42, -s * 0.42], [f, -s * 0.42, -s * 0.42]], 'x', 1.7 * u);
  }
  detector(g: THREE.Group, x: number, s: number) {
    const u = s / 44;
    this.box(g, 2, s, s, this.pcb, x, 0, 0);
    this.box(g, 5, 27 * u, 31 * u, this.ceramic, x - 3, 0, 0, 1);
    this.box(g, 1.4, 22 * u, 26 * u, this.gold, x - 6, 0, 0);
    const face = this.add(g, new THREE.PlaneGeometry(22 * u, 17 * u).rotateY(-Math.PI / 2), this.heat, x - 6.9, 0, 0);
    face.userData.plain = true;
    this.screws(g, [[x - 1.4, s * 0.42, s * 0.42], [x - 1.4, -s * 0.42, s * 0.42], [x - 1.4, s * 0.42, -s * 0.42], [x - 1.4, -s * 0.42, -s * 0.42]], 'x', 1.8 * u);
  }
  display(g: THREE.Group, x: number, s: number) {
    const u = s / 30;
    this.box(g, 3, 24 * u, 28 * u, this.chip, x - 9 * u, 0, 0, 0.6);
    this.box(g, 0.8, 14 * u, 19 * u, this.screen, x - 9 * u + 2, 0, 0);
    this.box(g, 15 * u, 19 * u, 21 * u, this.clear, x + 2 * u, 0, 0);
    this.box(g, 2, 27 * u, 31 * u, this.trim, x + 11 * u, 0, 0, 0.6);
    const ribbon = new THREE.PlaneGeometry(11 * u, 24 * u, 1, 8);
    const pos = ribbon.attributes.position;
    for (let i = 0; i < pos.count; i++) { const k = 0.5 - pos.getY(i) / (24 * u); pos.setXYZ(i, -Math.sin(k * 2.4) * 9 * u, -k * 20 * u, pos.getX(i)); }
    this.add(g, ribbon, this.flex, x - 10 * u, -11 * u, 0).userData.plain = true;
  }
  /** The main body. A material of its own, so that scripts/check-fit.mjs can tell the shell from the walls inside it. */
  get hull() {
    if (!this.shell) { this.shell = this.metal.clone(); this.shell.name = 'hull'; }
    return this.shell;
  }
  private shell?: THREE.MeshStandardMaterial;
  /** Draw in a group whose x axis lies along `axis`, with its origin at `at`. */
  along(g: THREE.Group, axis: 'x' | 'y' | 'z', at: [number, number, number], draw: (s: THREE.Group) => void) {
    const s = new THREE.Group();
    if (axis === 'y') s.rotation.z = Math.PI / 2;
    if (axis === 'z') s.rotation.y = -Math.PI / 2;
    s.position.set(...at);
    g.add(s);
    draw(s);
    return s;
  }
  /** A cell of a real size, centred on `at` along `axis`, its + end towards +axis (dir 1) or -axis (dir -1). */
  battery(g: THREE.Group, type: Cell, at: [number, number, number], axis: 'x' | 'y' | 'z' = 'x', dir = 1) {
    const { r, len } = CELLS[type], nub = 1.4, a = -len / 2, band = a + (len - nub) * 0.78, end = len / 2 - nub;
    const x = (v: number) => v * dir;
    const span = (u: number, v: number): [number, number] => [Math.min(x(u), x(v)), Math.max(x(u), x(v))];
    return this.along(g, axis, at, (s) => {
      this.ring(s, ...span(a, band), r, 0.01, this.cell);
      this.ring(s, ...span(band, end), r, 0.01, this.gold);
      this.cyl(s, r * 0.36, nub, this.steel, x(end + nub / 2), 0, 0, 'x', 16);
    });
  }
  /** The wall of a battery bay round a cell of this type: from x0 to x1 along `axis` (local x), closed at x1 when `floor`. */
  bay(g: THREE.Group, type: Cell, at: [number, number, number], axis: 'x' | 'y' | 'z', x0: number, x1: number, wall = 1.2, floor = true, mat: THREE.Material = this.trim) {
    const bore = CELLS[type].r + 0.4;
    return this.along(g, axis, at, (s) => {
      this.ring(s, Math.min(x0, x1), Math.max(x0, x1), bore + wall, bore, mat);
      if (floor) this.ring(s, x1 > x0 ? x1 : x1 - 1.2, x1 > x0 ? x1 + 1.2 : x1, bore + wall, 0.01, mat);
    });
  }
  /** Bellows and a slanted, flared oval cup. */
  eyecup(g: THREE.Group, x: number, r: number, len: number, ribs: number, mat: THREE.Material = this.rubber) {
    const pts: P2[] = [[x, r * 0.8]];
    const w = (len * 0.54) / ribs;
    for (let i = 0; i < ribs; i++) pts.push([x + w * (i + 0.2), r * 0.97], [x + w * (i + 0.36), r], [x + w * (i + 0.54), r * 0.97], [x + w * (i + 0.72), r * 0.8], [x + w * (i + 1), r * 0.8]);
    const b = x + len * 0.54;
    pts.push([b + len * 0.12, r * 0.98], [b + len * 0.3, r * 1.12], [x + len, r * 1.34], [x + len + 1, r * 1.28], [b + len * 0.3, r * 1.0], [b, r * 0.74]);
    const m = this.lathe(g, pts, mat);
    const pos = m.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const k = Math.max(0, (pos.getX(i) - b) / (len * 0.5));
      pos.setX(i, pos.getX(i) + (k * len * 0.26 * pos.getZ(i)) / r); // the slant towards the temple
      pos.setY(i, pos.getY(i) * (1 - 0.14 * k));
    }
    m.geometry.computeVertexNormals();
  }
  /** A lens cap lying beside the device, inside up, on its cord (as in the studio photos). */
  cap(g: THREE.Group, r: number, x: number, floor: number, z: number, from: [number, number, number]) {
    const c = new THREE.Group();
    this.lathe(c, [[0, 0.01], [0, r * 0.95], [1.2, r], [9, r], [9, r * 0.92], [2.4, r * 0.9], [2.4, 0.01]], this.rubber);
    this.blocks(c, 5, 7, r - 0.4, 26, 2.4, this.rubber);
    c.position.set(x, floor, z);
    c.rotation.z = Math.PI / 2;
    g.add(c);
    const end = new THREE.Vector3(x + r * 0.7, floor + 8, z - r * 0.7);
    const path = new THREE.CatmullRomCurve3([new THREE.Vector3(...from), new THREE.Vector3((from[0] + end.x) / 2 + 6, floor + 6, (from[2] + end.z) / 2), end]);
    this.add(g, new THREE.TubeGeometry(path, 20, 0.9, 6), this.rubber).userData.plain = true;
  }
}

/** One mesh per material and one set of thin edge lines for a whole group. */
export function bake(group: THREE.Group, line: THREE.LineBasicMaterial): THREE.Group {
  group.updateMatrixWorld(true);
  const by = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const lines: THREE.BufferGeometry[] = [];
  group.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const mat = o.material as THREE.Material;
    if (!o.userData.plain) lines.push(new THREE.EdgesGeometry(o.geometry, 30).applyMatrix4(o.matrixWorld));
    const geo = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld);
    Object.keys(geo.attributes).forEach((a) => { if (!['position', 'normal', 'uv'].includes(a)) geo.deleteAttribute(a); });
    by.set(mat, [...(by.get(mat) ?? []), geo]);
    o.geometry.dispose();
  });
  const out = new THREE.Group();
  by.forEach((list, mat) => out.add(new THREE.Mesh(mergeGeometries(list), mat)));
  if (lines.length) out.add(new THREE.LineSegments(mergeGeometries(lines), line));
  return out;
}
