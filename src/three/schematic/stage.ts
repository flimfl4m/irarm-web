import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { applyPose, buildModel, offset, type Model } from './models';
import { ASPECT, FOV, POSES, cameraAt, project, type Box, type ModelId, type Vec, type View } from './pose';

/** Move the camera until the model, seated (t 0) or open (t 1), fills the given share of the 16:10 frame and sits in its middle. */
function fit(m: Model, start: View, t: number, wide: number, high: number): View {
  const pts: Vec[] = [];
  const all = Object.fromEntries(m.pieces.map((p) => [p.key, t]));
  for (const p of m.pieces) {
    const d = offset(p, all);
    p.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const a = o.geometry.attributes.position;
      for (let i = 0; i < a.count; i += 11) pts.push([a.getX(i) + d[0], a.getY(i) + d[1], a.getZ(i) + d[2]]);
    });
  }
  const v = { ...start, at: [...start.at] as Vec };
  for (let n = 0; n < 8; n++) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const p of pts) { const [x, y] = project(p, v); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const tall = 2 * v.dist * Math.tan((FOV * Math.PI) / 360), yaw = (v.yaw * Math.PI) / 180;
    const dx = (((x0 + x1) / 2 - 50) / 100) * tall * ASPECT;
    v.at = [v.at[0] + dx * Math.cos(yaw), v.at[1] - (((y0 + y1) / 2 - 50) / 100) * tall, v.at[2] + dx * Math.sin(yaw)];
    v.dist *= Math.max((x1 - x0) / wide, (y1 - y0) / high);
  }
  return v;
}

/** One renderer, one scene, drawn on demand. `frame` is where the 16:10 picture lies inside the canvas, so a still and the live view match. */
export class Stage {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(FOV, ASPECT, 20, 2000);
  model!: Model;
  id!: ModelId;
  closed!: View;
  opened!: View;
  open: Record<string, number> = {};
  private env: THREE.Texture;

  constructor(canvas: HTMLCanvasElement, ratio: number, preserve = false) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: preserve, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(ratio);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.5;
    const gen = new THREE.PMREMGenerator(this.renderer);
    this.env = gen.fromScene(new RoomEnvironment(), 0.04).texture;
    gen.dispose();
    this.scene.environment = this.env;
    this.scene.environmentIntensity = 0.5;
    const light = (color: string, power: number, x: number, y: number, z: number) => { const l = new THREE.DirectionalLight(color, power); l.position.set(x, y, z); this.scene.add(l); };
    light('#fff4e2', 2.3, -300, 190, 330); // key
    light('#9fc4dd', 3.2, 300, 40, -320); // cool rim
    light('#f5b25a', 0.35, -300, -160, 80); // a little heat from below
  }
  load(id: ModelId, variant: string, seg = 56) {
    if (this.model) { this.scene.remove(this.model.root); this.model.dispose(); }
    this.id = id;
    this.model = buildModel(id, variant, seg);
    this.scene.add(this.model.root);
    this.closed = fit(this.model, POSES[id].closed, 0, 88, 84);
    this.opened = fit(this.model, POSES[id].open, 1, 95, 92);
  }
  size(w: number, h: number) { this.renderer.setSize(w, h, false); }
  draw(view: View, open: Record<string, number>, frame: Box, w: number, h: number, hot = '') {
    this.open = open;
    applyPose(this.model, open, hot);
    this.camera.position.set(...cameraAt(view));
    this.camera.lookAt(...view.at);
    this.camera.setViewOffset(frame.w, frame.h, -frame.x, -frame.y, w, h);
    this.renderer.render(this.scene, this.camera);
  }
  /** Where a part's middle is now, in percent of the frame. */
  mark(key: string, view: View): [number, number] {
    const p = this.model.pieces.find((x) => x.key === key)!;
    const d = offset(p, this.open);
    return project(p.centre.map((c, i) => c + d[i]) as Vec, view);
  }
  /** The part under a point of the canvas (-1..1). */
  pick(x: number, y: number): string {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(x, y), this.camera);
    const hit = ray.intersectObject(this.model.root, true).find((h) => h.object instanceof THREE.Mesh);
    return this.model.pieces.find((p) => { let o: THREE.Object3D | null = hit?.object ?? null; while (o && o !== p.group) o = o.parent; return !!o; })?.key ?? '';
  }
  dispose() {
    this.model?.dispose();
    this.env.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
export { POSES };
