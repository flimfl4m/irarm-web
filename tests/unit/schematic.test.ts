import { describe, expect, it } from 'vitest';
import parts from '../../src/content/schematics.json';
import stills from '../../src/content/stills.json';
import { ASPECT, HOLD, POSES, frameBox, placeLabels, poseAt, project, type ModelId } from '../../src/three/schematic/pose';

const ids = Object.keys(POSES) as ModelId[];
describe.each(ids)('%s', (id) => {
  it('starts and ends assembled, and is fully open at the hold', () => {
    for (const p of [0, 1]) expect(Object.values(poseAt(id, p).open).every((v) => Math.abs(v) < 1e-9)).toBe(true);
    expect(Object.values(poseAt(id, HOLD).open).every((v) => v > 0.999)).toBe(true);
  });
  it('opens steadily: no part moves back before the hold', () => {
    let last = poseAt(id, 0).open;
    for (let p = 0.01; p <= HOLD; p += 0.01) { const now = poseAt(id, p).open; for (const k in now) expect(now[k]).toBeGreaterThanOrEqual(last[k] - 1e-9); last = now; }
  });
  it('has a label for every moving part and the other way round', () => {
    expect(POSES[id].parts.map((x) => x.key).sort()).toEqual(parts[id].parts.map((x) => x.key).sort());
    expect(parts[id].parts.map((x) => x.key)).toEqual(POSES[id].parts.map((x) => x.key)); // numbered in the order they open
  });
  it('keeps the order of the parts along the axis: none passes through another’s place', () => {
    // parts on the axis move only along it, so the one that goes furthest forward must lead all the way (a part that rides
    // on another, the batteries on the housing, is off the axis by then)
    const axis = POSES[id].parts.filter((x) => !x.with && !x.vec[1] && !x.vec[2]).sort((a, b) => a.vec[0] - b.vec[0]);
    for (let i = 1; i < axis.length; i++) expect(axis[i].vec[0] - axis[i - 1].vec[0]).toBeGreaterThan(0);
  });
  it('moves a riding part only while the part it rides on is all the way out', () => {
    for (const part of POSES[id].parts.filter((x) => x.with)) {
      let moved = false;
      for (let p = 0; p <= 1.0001; p += 0.002) {
        const { open } = poseAt(id, p);
        if (open[part.key] > 1e-6) { moved = true; expect(open[part.with!]).toBeGreaterThan(0.999); }
      }
      expect(moved).toBe(true);
    }
  });
  it('has stills for every variant, with every mark inside the frame and no two on top of each other', () => {
    const all = (stills as unknown as Record<string, Record<string, { exploded: { marks: Record<string, number[]> } }>>)[id];
    expect(Object.keys(all).sort()).toEqual([...parts[id].variants].sort());
    for (const v of Object.values(all)) {
      const m = Object.values(v.exploded.marks);
      m.forEach(([x, y]) => { expect(x).toBeGreaterThan(2); expect(x).toBeLessThan(98); expect(y).toBeGreaterThan(2); expect(y).toBeLessThan(98); });
      m.forEach((a, i) => m.slice(i + 1).forEach((b) => expect(Math.hypot((a[0] - b[0]) * ASPECT, a[1] - b[1])).toBeGreaterThan(5)));
    }
  });
});

it('projects the point the camera looks at to the middle of the frame', () => {
  for (const id of ids) for (const v of [POSES[id].open, POSES[id].closed]) project(v.at, v).forEach((n) => expect(n).toBeCloseTo(50, 6));
});
it('frames a 16:10 box between the label rows', () => {
  for (const [w, h] of [[1024, 700], [1440, 900], [1920, 1080], [1366, 640]]) { const b = frameBox(w, h, true); expect(b.w / b.h).toBeCloseTo(ASPECT); expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.w).toBeLessThanOrEqual(w); }
});
it('places labels in two rows without overlaps, inside the stage', () => {
  for (const id of ids) for (const v of Object.values((stills as unknown as Record<string, Record<string, { exploded: { marks: Record<string, number[]> } }>>)[id])) for (const w of [1024, 1280, 1440, 1920]) {
    const lw = Math.min(260, Math.max(140, w * 0.15)), gut = Math.min(56, w * 0.04);
    const l = Object.values(placeLabels(v.exploded.marks, w, 800, lw, gut, Math.max(w * 0.27, gut + 310)));
    for (const row of [true, false]) { const r = l.filter((x) => x.up === row).sort((a, b) => a.x - b.x); r.forEach((x, i) => { expect(x.x + lw).toBeLessThanOrEqual(w); if (i) expect(x.x - r[i - 1].x).toBeGreaterThan(lw * 0.98); }); }
  }
});
