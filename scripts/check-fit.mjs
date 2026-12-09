// node scripts/check-fit.mjs: do the batteries fit? For every model and variant, at 51 points of the sequence (opening and
// closing), it measures how much of the power part (the cells and their cap) lies inside another part, and whether all of
// it stays in the 16:10 frame, and whether the label's dot for Power lies on a cell.
//   --only hawk,mini   --sheet (also qa/sheets/fit-<model>.jpg: ten frames of the sequence, to look at)
// The main body (material `hull`, kit.ts) is drawn solid, so a cell in a bay inside it counts as inside it: that line is
// shown in brackets and not judged. Every other wall of the housing is: no wall may cross a cell.
import { mkdirSync, readFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const ROOT = new URL('..', import.meta.url).pathname;
const arg = (n) => { const i = process.argv.indexOf(n); return i < 0 ? null : process.argv[i + 1] ?? ''; };
const parts = JSON.parse(readFileSync(`${ROOT}src/content/schematics.json`, 'utf8'));
const only = arg('--only')?.split(',') ?? Object.keys(parts);
const FRAMES = [0.14, 0.2, 0.24, 0.28, 0.34, 0.42, 0.55, 0.72, 0.84, 0.9];

const vite = await createServer({ root: ROOT, logLevel: 'error', server: { port: 4553, host: '127.0.0.1' } });
await vite.listen();
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.error(e.message));
await page.goto(`http://127.0.0.1:${vite.httpServer.address().port}/still.html`);
await page.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 });

let bad = 0;
for (const id of only) {
  for (const variant of parts[id].variants) {
    const result = await page.evaluate(async ([id, variant]) => {
      const src = await (await fetch('/src/three/schematic/models/index.ts')).text();
      const THREE = await import(/from\s+"([^"]*three[^"]*)"/.exec(src)[1]); // the copy of three.js the models use
      const { buildModel, applyPose } = await import('/src/three/schematic/models/index.ts');
      const { poseAt } = await import('/src/three/schematic/pose.ts');

      // Inside a solid: a ray from the point leaves through more faces than it enters, in two opposite directions.
      // Counting with signs keeps this right where two solids of one material overlap, and an open surface never counts.
      const ray = new THREE.Raycaster();
      const dirs = [new THREE.Vector3(0.3713, 0.8291, 0.4179).normalize(), new THREE.Vector3(-0.3713, -0.8291, -0.4179).normalize()];
      const inside = (pt, mesh) => dirs.every((d) => {
        ray.set(pt, d);
        let n = 0, last = -1, sign = 0;
        for (const h of ray.intersectObject(mesh, false)) {
          const s = Math.sign(h.face.normal.dot(d));
          if (Math.abs(h.distance - last) < 1e-4 && s === sign) continue; // an edge shared by two triangles
          n += s; last = h.distance; sign = s;
        }
        return n > 0;
      });
      const meshes = (piece) => { const list = []; piece.group.traverse((o) => { if (o.isMesh && o.geometry.attributes.position.count > 12) list.push(o); }); return list; };
      const name = (piece, mesh) => (mesh.material.name === 'hull' ? 'hull' : piece.key);

      const model = buildModel(id, variant, 36);
      model.root.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.side = THREE.DoubleSide; } });
      applyPose(model, {});
      model.root.updateMatrixWorld(true);
      const power = model.pieces.filter((x) => x.key === 'power'), others = model.pieces.filter((x) => x.key !== 'power');
      const points = []; // a grid of points inside the power part, taken while it is seated
      for (const piece of power) {
        const box = new THREE.Box3().setFromObject(piece.group), own = meshes(piece);
        for (let x = box.min.x + 0.45; x < box.max.x; x += 0.9) for (let y = box.min.y + 1.1; y < box.max.y; y += 2.2) for (let z = box.min.z + 1.1; z < box.max.z; z += 2.2) {
          const v = new THREE.Vector3(x, y, z);
          if (own.some((m) => inside(v, m))) points.push({ v, piece });
        }
      }
      // The label's dot is the first power piece's centre (stage.ts, mark): it must lie on a cell. Cells are drawn round
      // their axis with a hair-thin hole down it, so test a point just off the centre.
      const CELL = ['31506b', 'd8a544']; // kit.ts: cell and gold, the cell's body and its band
      const dot = new THREE.Vector3(...power[0].centre).add(new THREE.Vector3(0.41, 0.53, 0.37));
      const onCell = power.some((piece) => meshes(piece).some((m) => CELL.includes(m.material.color.getHexString()) && inside(dot, m)));
      const out = [];
      for (let i = 0; i <= 50; i++) {
        const p = i / 50;
        applyPose(model, poseAt(id, p).open);
        model.root.updateMatrixWorld(true);
        const now = points.map((q) => q.v.clone().add(q.piece.group.position)); // wherever applyPose has put the part
        const hit = {};
        for (const piece of others) for (const mesh of meshes(piece)) {
          const box = new THREE.Box3().setFromObject(mesh);
          const n = now.filter((w) => box.containsPoint(w) && inside(w, mesh)).length;
          if (n) hit[name(piece, mesh)] = (hit[name(piece, mesh)] ?? 0) + (100 * n) / points.length;
        }
        out.push({ p, hit });
      }
      model.dispose();

      // In the frame: the corners of every power piece, projected through the stage's own camera (with its turn)
      const { Stage } = await import('/src/three/schematic/stage.ts');
      const { mix, project } = await import('/src/three/schematic/pose.ts');
      const { offset } = await import('/src/three/schematic/models/index.ts');
      window.fitStage ??= new Stage(document.createElement('canvas'), 1, false);
      const stage = window.fitStage;
      stage.load(id, variant, 24);
      const corners = stage.model.pieces.filter((x) => x.key === 'power').map((piece) => {
        const b = new THREE.Box3().setFromObject(piece.group);
        return { piece, pts: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z]) };
      });
      let worst = { d: 100, p: 0 };
      for (let i = 0; i <= 50; i++) {
        const pose = poseAt(id, i / 50), v = mix(stage.closed, stage.opened, pose.view), view = { ...v, yaw: v.yaw + pose.turn };
        for (const { piece, pts } of corners) {
          const d = offset(piece, pose.open);
          for (const c of pts) for (const n of project(c.map((x, j) => x + d[j]), view)) if (Math.min(n, 100 - n) < worst.d) worst = { d: Math.min(n, 100 - n), p: i / 50 };
        }
      }
      return { rows: out, edge: worst, points: points.length, onCell };
    }, [id, variant]);

    const { rows, edge, points, onCell } = result;
    const lines = [];
    if (points < 200) lines.push(`   only ${points} sample points inside the cells: the check can't see them`);
    if (!onCell) lines.push('   the label\'s dot for Power is not on a cell (userData.centre of the first power group)');
    if (edge.d < 1) lines.push(`   out of frame  ${edge.d.toFixed(1)}% from the edge at ${edge.p.toFixed(2)}`);
    for (const key of [...new Set(rows.flatMap((r) => Object.keys(r.hit)))]) {
      const hot = rows.filter((r) => r.hit[key] > 0.4);
      if (!hot.length) continue;
      const worst = hot.reduce((a, r) => (r.hit[key] > a.hit[key] ? r : a));
      const text = `${key.padEnd(13)} seated ${(rows[0].hit[key] ?? 0).toFixed(1).padStart(5)}%   worst ${worst.hit[key].toFixed(1).padStart(5)}% at ${worst.p.toFixed(2)}   in ${String(hot.length).padStart(2)} of 51 samples`;
      lines.push(key === 'hull' ? `  (${text})` : `   ${text}`);
    }
    const fails = lines.filter((l) => !l.startsWith('  (')).length;
    bad += fails;
    console.log(`${fails ? 'FAIL' : 'ok  '} ${id}-${variant}   (${points} points; power ${edge.d.toFixed(1)}% or more inside the frame)`);
    lines.forEach((l) => console.log(l));
  }

  if (process.argv.includes('--sheet')) {
    const variant = parts[id].variants.includes('50') ? '50' : parts[id].variants.at(-1);
    const shots = await page.evaluate(async ([id, variant, FRAMES]) => {
      const { Stage } = await import('/src/three/schematic/stage.ts');
      const { poseAt, mix } = await import('/src/three/schematic/pose.ts');
      const canvas = document.createElement('canvas'), stage = new Stage(canvas, 1, true);
      stage.size(960, 600);
      stage.load(id, variant);
      const out = FRAMES.map((p) => { const pose = poseAt(id, p); stage.draw(mix(stage.closed, stage.opened, pose.view), pose.open, { x: 0, y: 0, w: 960, h: 600 }, 960, 600); return canvas.toDataURL('image/png'); });
      stage.dispose();
      return out;
    }, [id, variant, FRAMES]);
    const tiles = await Promise.all(shots.map(async (d, i) => ({ input: await sharp(Buffer.from(d.split(',')[1], 'base64')).resize(640).flatten({ background: '#07090b' }).toBuffer(), left: (i % 5) * 644, top: Math.floor(i / 5) * 404 })));
    mkdirSync(`${ROOT}qa/sheets`, { recursive: true });
    await sharp({ create: { width: 3216, height: 804, channels: 3, background: '#444' } }).composite(tiles).jpeg({ quality: 86 }).toFile(`${ROOT}qa/sheets/fit-${id}.jpg`);
    console.log(`     qa/sheets/fit-${id}.jpg: ${variant}, at ${FRAMES.join(', ')}`);
  }
}
await browser.close();
await vite.close();
console.log(`fit: ${bad} problems`);
process.exit(bad ? 1 : 0);
