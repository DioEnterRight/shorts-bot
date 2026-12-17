// Run after "bash sz/ours/tests/door_test.sh". Pure joint math, no browser or renderer.
// Use the episode's stoker and solver. Class 40 dimensions are in metres, relative
// to the rail head on the flat crest. The ballast at the starting point is 19 cm below it.
import assert from 'node:assert/strict';
import { boarding } from '../../ws/episodes/door-test/lib/boarding.js';
import { CAST } from '../../ws/episodes/door-test/cast/costumes.js';
import { G0, solve, footAnkle } from '../../ws/episodes/door-test/cast/figure.js';
import { Vector3 } from '../../ws/node_modules/three/build/three.module.js';

const G = { ...G0, ...CAST.stoker.G }, V = (...v) => new Vector3(...v);
const cab = {
  floorY: 1.24, sill: { R: V(6.6, 1.24, 1.32) }, steps: [.18, .53, .88], stepZ: 1.345,
  rail: { x: [6.14, 7.06], z: 1.444, y0: .99, y1: 2.72 },
};
const ground = -.19, surfaces = [ground, ...cab.steps, cab.floorY];
const climb = boarding(G, cab, {
  toW: p => p, ground, t0: .25,
  pullAt: k => V(.625, 1.62, .074).applyAxisAngle(V(0, 1, 0), k * 88 * Math.PI / 180).add(V(6.22, 0, 1.286)),
});

let previous, ankle = 0, grip = 0, turn = 0, head = 0, clearance = Infinity, unsupported = 0;
const angle = (a, b) => a.angleTo(b) * 180 / Math.PI;
for (let frame = 0; frame <= Math.round(climb.end.t * 100); frame++) {
  const t = frame / 100, S = climb.S(t), J = solve(G, S);
  if (previous) head = Math.max(head, angle(previous.Fh, J.Fh));
  if (![S.feet.L, S.feet.R].some(f => Math.abs(f.pitch) < 1e-6 && surfaces.some(y => Math.abs(y - f.p.y) < 1e-6))) unsupported++;
  for (const k of ['L', 'R']) {
    const f = S.feet[k], palm = J['pa' + k], wrist = J['ha' + k];
    const target = footAnkle(G, f.p, J['fd' + k], f.pitch);
    ankle = Math.max(ankle, J['an' + k].distanceTo(target));
    if (previous) turn = Math.max(turn, angle(previous['hn' + k], J['hn' + k]));
    const bar = J['hb' + k];
    if (climb.holds.some(h => h.hand === k && t >= h.t0 && t <= h.t1)) {
      assert.ok(bar, 'missing grip during a declared hold');
      const onBar = bar.a.clone().setY(Math.max(bar.a.y, Math.min(bar.b.y, palm.y)));
      grip = Math.max(grip, onBar.distanceTo(palm));
    }
    if (t < 4) continue;
    // Test the hand and the whole forearm against the two solid sides of the 72 cm opening.
    for (const end of [palm, J['el' + k]]) for (let i = 0; i <= 50; i++) {
      const p = wrist.clone().lerp(end, i / 50);
      const d = Math.hypot(Math.max(.36 - Math.abs(p.x - 6.6), 0), Math.max(p.z - 1.37, 1.31 - p.z, 0));
      clearance = Math.min(clearance, d);
    }
  }
  previous = J;
}
console.log({ ankle, grip, clearance, unsupported, maxPalmDegreesPer10ms: turn, maxHeadDegreesPer10ms: head });
assert.ok(ankle < 1e-5, 'IK pulled a boot away from its target');
assert.equal(unsupported, 0, 'both feet left the steps');
assert.ok(grip < .005, 'a hand slipped off its grip');
assert.ok(clearance > G.wLimb, 'a forearm or hand went through the jamb');
assert.ok(turn < 90, 'a palm flipped');
assert.ok(head < 6, 'the head snapped to a new target');
const release = solve(G, climb.S(4.5));
for (const k of ['L', 'R']) {
  assert.ok(release['pa' + k].y < release.P.y - .08, 'hand remained above the hip');
  assert.ok(release['hn' + k].dot(release.Lc) * (k === 'L' ? -1 : 1) > .9, 'palm faced out');
}
