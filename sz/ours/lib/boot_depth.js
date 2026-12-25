// boot_depth.js (Cons & Coins): the real depth of a drawn boot. The pack's cast/figure.js gives the whole boot the depth of the ankle, so a floor seen from above hid the toe's
// colour (it lies in front of the ankle) and left an empty ink outline. This paints the depth of the shaft, the foot and the sole facet by facet, far to near. It touches the depth
// canvas only: shape, colours and ink of the character stay as the pack draws them. tools/add-ours.mjs calls it at the end of drawBoot in an episode's copy (sz/pack is never edited).
const NEAR = .012, SEAM = .004;   // metres: a hair towards the camera (the sole lies on the floor; one depth step is 9 mm), and the overlap that closes the seams
export function bootDepth(D, shaft, foot, sole) {
  const { cz, zc } = D, faces = [];
  const rings = (P, n, count, tip) => {
    for (let r = 0; r < count - 1; r++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; faces.push([P[r * n + i], P[r * n + j], P[(r + 1) * n + j], P[(r + 1) * n + i]]); }
    faces.push(P.slice(0, n)); if (tip) for (let i = 0; i < n; i++) faces.push([P[(count - 1) * n + i], P[(count - 1) * n + (i + 1) % n], tip]); else faces.push(P.slice((count - 1) * n, count * n)); };
  // the sole's points come as (y0 z-, y0 z+, y1 z-, y1 z+) for every section: walk them round
  const box = P => { const Q = []; for (let i = 0; i < P.length; i += 4) Q.push(P[i], P[i + 1], P[i + 3], P[i + 2]); rings(Q, 4, Q.length / 4); };
  rings(shaft, 14, 3); rings(foot, 14, 5, foot[70]); box(sole.slice(0, 28)); box(sole.slice(28));
  const list = faces.map(f => ({ f, z: f.reduce((s, p) => s + p.z, 0) / f.length })).sort((a, b) => b.z - a.z);
  cz.save(); cz.lineJoin = 'round';
  for (const { f, z } of list) { cz.beginPath(); f.forEach((p, i) => i ? cz.lineTo(p.x, p.y) : cz.moveTo(p.x, p.y)); cz.closePath(); cz.fillStyle = cz.strokeStyle = zc(z - NEAR); cz.lineWidth = SEAM * f[0].s; cz.fill(); cz.stroke(); }
  cz.restore();
}
