// ENGINE check: crowd walkers and standing extras never stand or walk inside walls, buildings, counters or props.
// For every place with a `populate` element: sample each walker along its whole lane (it wraps inside the lane for the
// whole video) and each extra at its spot, against the place's solids (+ 0.3 m body radius). Prints JSON violations.
//   npx tsx --tsconfig src/videos/<id>/tsconfig.json src/engine/check/crowd.ts [place ...]
import {PLACE, populate, placeSolids} from '../kits/places/places';
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(PLACE);
const R = 0.3, bad: {place: string; who: string; x: number; z: number; solid: string}[] = [];
let checked = 0;
for (const n of names) {
  const P = PLACE[n];
  if (!P) continue;
  const solids = placeSolids([n]).filter((b) => b[3] > 0.2 && b[2] < 1.6).map((b) => [b[0] - P.p[0], b[1] - P.p[0], b[4] - P.p[2], b[5] - P.p[2], b[6]] as [number, number, number, number, string]);
  for (const e of P.els) {
    if (e.el !== 'populate') continue;
    for (const q of populate(n, e).crowd as any[]) {
      const xs = q.walk && q.lane ? Array.from({length: 41}, (_, i) => q.lane[0] + (q.lane[1] - q.lane[0]) * i / 40) : [q.x];
      for (const x of xs) {
        checked++;
        const hit = solids.find((b) => x > b[0] - R && x < b[1] + R && q.z > b[2] - R && q.z < b[3] + R);
        if (hit) { bad.push({place: n, who: q.who, x: Math.round(x * 100) / 100, z: Math.round(q.z * 100) / 100, solid: hit[4]}); break; }
      }
    }
  }
}
process.stdout.write(JSON.stringify({checked, violations: bad}));
