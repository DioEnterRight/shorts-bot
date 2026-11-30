// ENGINE: per-frame screen boxes of every story character's head (normalised 0..1, y down) -> stdout JSON.
// Skills read it so pop-up cards / bubbles / labels never sit on a face (the reference never covers faces).
//   npx tsx --tsconfig src/videos/<id>/tsconfig.json src/engine/check/faces.ts > faces.json
import * as THREE from 'three';
import {TOTAL} from '../core/clock';
import {stage, velocities} from '../core/staging';
import {camAt, applyCam, oldF, charPts, ASPECT} from '../camera/camera';
const cam = new THREE.PerspectiveCamera(40, ASPECT, 0.05, 200);
const out: (number | string)[][][] = [];   // per frame: [x0, y0, x1, y1, who] head boxes
for (let fr = 0; fr < TOTAL; fr++) {
  const rt = fr / 30, f = oldF(rt), st = stage(f), vel = velocities(f, st), c = camAt(rt); applyCam(cam, c); cam.updateMatrixWorld();
  const boxes: (number | string)[][] = [];
  st.people.forEach((p, i) => {
    if (p.bg) return;
    const q = charPts(p, f, c.p, vel[i]);
    const pts = [q.top, q.chin, q.cheekL, q.cheekR].map((v) => v.clone().project(cam));
    if (pts.some((v) => v.z > 1)) return;
    const xs = pts.map((v) => (v.x + 1) / 2), ys = pts.map((v) => (1 - v.y) / 2);
    const b = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    if (b[2] < 0 || b[0] > 1 || b[3] < 0 || b[1] > 1) return;
    boxes.push([...b.map((x) => Math.round(x * 1000) / 1000), String((p as any).who)]);
  });
  out.push(boxes);
}
process.stdout.write(JSON.stringify({fps: 30, frames: out}));
