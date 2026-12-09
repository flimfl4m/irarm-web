import * as THREE from 'three';
import { Kit, bake } from '../kit';
import { POSES, type ModelId, type Vec } from '../pose';
import { hawk } from './hawk';
import { mini, pvsf } from './mini';
import { tclip } from './tclip';
import { pvs14 } from './pvs14';

/** part(key, vec?) opens a group that belongs to a labelled part; vec replaces that part's own explode vector. */
export type Build = (k: Kit, variant: string, part: (key: string, vec?: Vec) => THREE.Group) => void;
const BUILD: Record<ModelId, Build> = { hawk, mini, tclip, pvsf, pvs14 };
const LENS: Record<ModelId, string> = { hawk: '#2d4d68', mini: '#34506b', tclip: '#b98a35', pvsf: '#34506b', pvs14: '#4a4a96' };

const GLOW = new THREE.Color('#4a2600');
/** `ride`: the part this one rides on, and that part's vector (pose.ts, `with`). */
export interface Piece { key: string; vec: Vec; ride?: { key: string; vec: Vec }; group: THREE.Group; centre: Vec; mats: THREE.Material[]; line: THREE.LineBasicMaterial }
export interface Model { root: THREE.Group; pieces: Piece[]; triangles: number; dispose: () => void }

export function buildModel(id: ModelId, variant: string, seg = 56): Model {
  const kit = new Kit(seg, LENS[id]);
  const raw: { key: string; vec: Vec; ride?: Piece['ride']; group: THREE.Group }[] = [];
  BUILD[id](kit, variant, (key, vec) => {
    const p = POSES[id].parts.find((x) => x.key === key);
    if (!p) throw new Error(`${id}: no part ${key}`);
    const group = new THREE.Group();
    const carrier = p.with ? POSES[id].parts.find((x) => x.key === p.with) : undefined;
    raw.push({ key, vec: vec ?? p.vec, ride: carrier && { key: carrier.key, vec: carrier.vec }, group });
    return group;
  });
  const root = new THREE.Group();
  let triangles = 0;
  const pieces = raw.map(({ key, vec, ride, group }) => {
    const line = new THREE.LineBasicMaterial({ color: '#dfe6e8', transparent: true, opacity: 0.2 });
    const g = bake(group, line);
    const mats: THREE.Material[] = [];
    g.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.material = (o.material as THREE.Material).clone(); // each part lights up, and the housing fades, alone
      if (key === 'housing') (o.material as THREE.Material).transparent = true; // from the first draw: the shader is made for it
      mats.push(o.material as THREE.Material);
      triangles += o.geometry.attributes.position.count / 3;
    });
    const box = new THREE.Box3().setFromObject(g);
    const c = group.userData.centre ? new THREE.Vector3(...(group.userData.centre as Vec)) : box.getCenter(new THREE.Vector3());
    root.add(g);
    return { key, vec, ride, group: g, centre: [c.x, c.y, c.z] as Vec, mats, line };
  });
  const dispose = () => root.traverse((o) => {
    if (!(o instanceof THREE.Mesh || o instanceof THREE.LineSegments)) return;
    o.geometry.dispose();
    const m = o.material as THREE.MeshStandardMaterial;
    m.emissiveMap?.dispose();
    m.dispose();
  });
  return { root, pieces, triangles, dispose };
}

/** How far a piece is from its seat: its own way out, plus the way of the part it rides on. */
export function offset(p: Piece, open: Record<string, number>): Vec {
  const t = open[p.key] ?? 0, c = p.ride ? open[p.ride.key] ?? 0 : 0;
  return p.vec.map((v, i) => v * t + (p.ride ? p.ride.vec[i] * c : 0)) as Vec;
}

/** Put every piece where its part is (0 seated, 1 out); an open housing fades so that the inside reads. */
export function applyPose(m: Model, open: Record<string, number>, hot = '') {
  for (const p of m.pieces) {
    const t = open[p.key] ?? 0;
    p.group.position.set(...offset(p, open));
    const lit = hot === p.key;
    for (const x of p.mats as THREE.MeshStandardMaterial[]) {
      if (!x.emissive || x.emissiveMap) continue;
      x.userData.own ??= { c: x.emissive.clone(), i: x.emissiveIntensity };
      x.emissive.copy(lit ? GLOW : x.userData.own.c);
      x.emissiveIntensity = lit ? 0.35 : x.userData.own.i;
    }
    p.line.color.set(lit ? '#f59e0b' : '#dfe6e8');
    p.line.opacity = lit ? 1 : 0.2 + t * (p.key === 'housing' ? 0.5 : 0.2);
    if (p.key === 'housing') for (const x of p.mats) { x.opacity = 1 - 0.62 * t; x.depthWrite = t < 0.5; }
  }
}
