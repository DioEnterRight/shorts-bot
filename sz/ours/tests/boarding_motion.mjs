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
// The hips keep up with the feet: stagecheck reads low hips behind the feet for three samples (0.1 s apart) as sitting on air. This flat
// fixture counts one sample more than the film on its slope (4 against 3 on the climb that failed), so four is the limit here.
let squat = 0, longestSquat = 0;
for (let i = 5; i <= Math.floor(climb.end.t * 10); i++) {
  const J = solve(G, climb.S(i / 10)), leg = G.th + G.sh + .06, up = J.P.y - Math.min(J.anL.y, J.anR.y) + .06;
  const behind = Math.hypot((J.anL.x + J.anR.x) / 2 - J.P.x, (J.anL.z + J.anR.z) / 2 - J.P.z);
  squat = up < .75 * leg || (behind > .22 && up < .8 * leg) ? squat + 1 : 0;
  longestSquat = Math.max(longestSquat, squat);
}
// No boot passes through the door sill: every corner of the sole stays above the cab floor inside the sill's edge; more than 30 cm down it is a toe on a step under the sill (the sole's outline as cast/figure.js drawBoot has it).
let sill = 0, sillAt = 0;
for (let i = 25; i <= Math.floor(climb.end.t * 100); i++) {
  const J = solve(G, climb.S(i / 100)), K = G.bootK || 1, up0 = V(0, 1, 0);
  for (const k of ['L', 'R']) { const p = J['fp' + k], fd = J['fd' + k].clone().multiplyScalar(Math.cos(p)).addScaledVector(up0, -Math.sin(p)), fu = J['fd' + k].clone().multiplyScalar(Math.sin(p)).addScaledVector(up0, Math.cos(p)), lat = V().crossVectors(up0, J['fd' + k]).normalize();
    for (const [x, z] of [[-.052, .032], [.02, .038], [.06, .045], [.1, .041], [.149, .012]]) for (const sg of [-1, 1]) {
      const q = J['an' + k].clone().addScaledVector(fd, x * K).addScaledVector(fu, -G.ankle).addScaledVector(lat, sg * z * K);
      if (q.z < cab.sill.R.z && cab.floorY - q.y < .3 && cab.floorY - q.y > sill) { sill = cab.floorY - q.y; sillAt = i / 100; } } }
}
console.log({ ankle, grip, clearance, unsupported, maxPalmDegreesPer10ms: turn, maxHeadDegreesPer10ms: head, longestSquat, sill, sillAt });
assert.ok(ankle < 1e-5, 'IK pulled a boot away from its target');
assert.equal(unsupported, 0, 'both feet left the steps');
assert.ok(grip < .005, 'a hand slipped off its grip');
assert.ok(clearance > G.wLimb, 'a forearm or hand went through the jamb');
assert.ok(turn < 90, 'a palm flipped');
assert.ok(sill < .012, 'a boot passes through the door sill');
assert.ok(longestSquat < 4, 'the hips lag behind the feet as if he sat on air');
assert.ok(head < 6, 'the head snapped to a new target');
const release = solve(G, climb.S(4.5));
for (const k of ['L', 'R']) {
  assert.ok(release['pa' + k].y < release.P.y - .08, 'hand remained above the hip');
  assert.ok(release['hn' + k].dot(release.Lc) * (k === 'L' ? -1 : 1) > .9, 'palm faced out');
}
