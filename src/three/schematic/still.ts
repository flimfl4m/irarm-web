// Development only: scripts/render-schematics.mjs opens /still.html and asks for pictures.
import { POSES, type ModelId } from './pose';
import { Stage } from './stage';

const canvas = document.querySelector('canvas')!;
const stage = new Stage(canvas, 1, true);
stage.size(2400, 1500);
Object.assign(window, {
  shoot(model: ModelId, variant: string, t: number) {
    stage.load(model, variant);
    const pose = POSES[model];
    const view = t >= 1 ? stage.opened : stage.closed;
    stage.draw(view, Object.fromEntries(pose.parts.map((p) => [p.key, t])), { x: 0, y: 0, w: 2400, h: 1500 }, 2400, 1500);
    return { png: canvas.toDataURL('image/png'), triangles: stage.model.triangles, marks: Object.fromEntries(pose.parts.map((p) => [p.key, stage.mark(p.key, view).map((v) => Math.round(v * 10) / 10)])) };
  },
});
document.title = 'ready';
