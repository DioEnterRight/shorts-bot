// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/golden_spike.js: the story props of the golden-spike example. The desk (table + stool) is one group that can stand anywhere turned (o.desk, o.deskYaw),
// the cable is routed to it, and hop(t, t0) makes the laurel tie, the spike and the desk hop a few mm after a hit.
//   laurel tie (polished dark red wood, silver plaque) across the track at x = 0; the GOLDEN SPIKE standing proud in it on the camera-side rail (not driven yet);
//   the SILVER HAMMER (maul: silver head 0.24 m, wooden handle 0.72 m, brass wire clip) as a separate object you place yourself;
//   the telegraph WIRE: a slack cable from the hammer clip to a ground stake by the tie (rebuilt every frame from the clip position), and a static cable
//   from the stake along the ground to the operator's camp table, up to the key, then across the ground to the ceremony pole behind the track and up to the line;
//   the camp table with a brass telegraph key on a wooden base, three glass battery jars, a coil of spare wire, and a folding stool;
//   PULSES: warm glowing dots that run from the key along the cable path to the line and away along it (one per tap); two dark bottles for the engineers.
// Units: metres; world coordinates; track along X, rails at z = ±.7525, rail head y = L.RAIL_TOP, tie tops y = .15.
// build(ctx, o) → { group, hammer, hammerHead (local point of the head centre), hammerGrip (local points), bottles: [obj, obj], spike (world Vector3 of the spike head),
//   hit (world point on the rail head where the miss lands), key (world point of the key knob), seat (world point of the stool), setWire(clipWorld), setPulses(t, taps),
//   keyPress(k) (0-1 lever down) }
// o.table = [x, z] (default [3.0, 2.45]), o.pole = [x, z] of the ceremony pole (default [5.6, -2.4]), o.lineTop = world point where the drop wire meets the line.
import * as THREE from 'three';
import * as L from '../core/layout.js';
import * as M from '../kit/mat.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const SILVER = () => M.memo('gs_silver', () => new THREE.MeshStandardMaterial({ color: new THREE.Color('#eef1f6'), metalness: 1, roughness: .2 }));
export const GOLD = () => M.memo('gs_gold', () => new THREE.MeshStandardMaterial({ color: new THREE.Color('#ffc23a'), metalness: 1, roughness: .16 }));

export function makeHammer() {   // origin = end of the handle, handle along +Y, head axis along X
  const g = new THREE.Group(); g.name = 'silverHammer';
  const ash = M.wood({ col: '#b58c5c', boards: 1, worn: .15, tile: .6 });
  g.add(M.G.mesh(M.G.lathe([[0, 0], [.021, 0], [.023, .02], [.019, .2], [.017, .5], [.019, .66], [.022, .72], [0, .72]], 16), ash));
  const head = M.G.lathe([[0, -.12], [.052, -.12], [.056, -.11], [.05, -.09], [.046, -.06], [.044, 0], [.046, .06], [.05, .09], [.056, .11], [.052, .12], [0, .12]], 28);
  head.rotateZ(Math.PI / 2); g.add(M.G.mesh(head, SILVER(), 0, .76, 0));
  g.add(M.G.mesh(new THREE.TorusGeometry(.03, .007, 6, 16), M.brass(.25), 0, .76, .05, Math.PI / 2, 0, 0));   // wire clip ring
  g.add(M.G.mesh(new THREE.CylinderGeometry(.025, .025, .04, 12), SILVER(), 0, .69, 0));               // ferrule
  g.userData = { head: V(0, .76, 0), clip: V(0, .76, .08), gripR: V(0, .1, 0), gripL: V(0, .32, 0), len: .88 };
  return g;
}
function bottle() {   // grip at the origin, body upward (+Y)
  const g = new THREE.Group(), m = M.memo('gs_bottle', () => new THREE.MeshStandardMaterial({ color: new THREE.Color('#2c3a1f'), roughness: .15, metalness: .1 }));
  g.add(M.G.mesh(M.G.lathe([[0, -.1], [.04, -.1], [.042, .08], [.02, .13], [.014, .2], [.016, .22], [0, .22]], 14), m));
  return g;
}

export async function build(ctx, o = {}) {
  const group = new THREE.Group(); group.name = 'goldenSpike';
  const [tx, tz] = o.table || [3.0, 2.45], [px, pz] = o.pole || [5.6, -2.4];
  // laurel tie and plaque
  const laurel = M.memo('gs_laurel', () => new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#6a2a17'), roughness: .32, clearcoat: .8, clearcoatRoughness: .12 }));
  const tieM = M.G.mesh(M.G.rbox(.26, .16, 2.7, .02), laurel, 0, .08, 0); group.add(tieM);
  group.add(M.G.mesh(M.G.rbox(.2, .008, .34, .003), SILVER(), 0, .164, -.25));
  // golden spike: standing proud on the outside of the camera-side rail
  const spike = new THREE.Group(); spike.position.set(0, .16, .86); group.add(spike);
  spike.add(M.G.mesh(M.G.rbox(.03, .2, .03, .005), GOLD(), 0, .1, 0));
  spike.add(M.G.mesh(M.G.lathe([[0, 0], [.05, 0], [.054, .016], [.045, .034], [0, .04]], 24), GOLD(), 0, .2, 0));
  // camp table, key, jars, coil, stool
  const desk = new THREE.Group(); desk.position.set(tx, 0, tz); desk.rotation.y = o.deskYaw || 0; group.add(desk); desk.updateMatrixWorld(true);
  const DW = (x, y, z) => { desk.updateMatrixWorld(true); return desk.localToWorld(V(x, y, z)); };
  const tab = new THREE.Group(); desk.add(tab);
  const tw = M.wood({ col: '#9a7a52', boards: 4, worn: .35 }), dark = M.wood({ col: '#5a4330', boards: 1, worn: .3 });
  tab.add(M.G.mesh(M.G.rbox(.6, .035, .9, .01), tw, 0, .74, 0));
  for (const sx of [-.26, .26]) for (const zParam of [-.4, .4]) tab.add(M.G.mesh(M.G.rbox(.035, .74, .035, .006), dark, sx, .37, zParam));
  tab.add(M.G.mesh(M.G.rbox(.12, .025, .18, .006), dark, .1, .77, -.05));                       // key base
  const lever = new THREE.Group(); lever.position.set(.1, .795, .02); tab.add(lever);             // lever pivots at its back end (+Z side), knob toward -Z... knob faces the operator (+X side)
  lever.add(M.G.mesh(M.G.rbox(.016, .012, .15, .003), M.brass(.2), 0, 0, -.06));
  lever.add(M.G.mesh(new THREE.CylinderGeometry(.018, .02, .02, 14), M.matte('#121214', .4), 0, .012, -.13));
  for (const s of [-.06, .06]) tab.add(M.G.mesh(new THREE.CylinderGeometry(.008, .008, .025, 8), M.brass(.25), .1 + s * .6, .795, .03));
  const jarM = M.memo('gs_jar', () => new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#9fc8d8'), roughness: .08, transmission: 0, transparent: false, metalness: 0, clearcoat: 1 }));
  for (let i = 0; i < 3; i++) { tab.add(M.G.mesh(new THREE.CylinderGeometry(.045, .045, .15, 16), jarM, -.14, .832, -.3 + i * .12)); tab.add(M.G.mesh(M.G.rbox(.01, .1, .04, .002), M.steel(.5), -.14, .9, -.3 + i * .12)); }
  tab.add(M.G.mesh(new THREE.TorusGeometry(.09, .012, 6, 20), M.matte('#1d1c20', .6), -.12, .77, .3, Math.PI / 2, 0, 0));
  const stool = new THREE.Group(); stool.position.set(.55, 0, 0); desk.add(stool);
  stool.add(M.G.mesh(M.G.rbox(.34, .04, .3, .01), tw, 0, .46, 0));
  for (const s of [-1, 1]) stool.add(M.G.mesh(M.G.rbox(.03, .5, .03, .005), dark, s * .12, .23, 0, 0, 0, s * .25));
  // static cable: stake by the tie → along the ground → up the table leg → key; key → down → across the ground and the track → ceremony pole → up → line
  const wireM = M.matte('#1d1c20', .55), stake = V(...(o.stake || [.55, .02, 1.45])), key = DW(.1, .8, .03);
  const g0 = DW(-.26, .02, .35), groundRun = [stake, ...(o.via || []).map(p => V(...p)), g0, DW(-.26, .5, .38), DW(-.1, .76, .2), key];
  const toPole = [key, DW(.25, .76, -.3), DW(.28, .4, -.45), DW(.5, .02, -.9), V(px - .3, .02, pz + .5), V(px - .12, .4, pz), V(px - .12, 6.4, pz)];
  const lineTop = o.lineTop || V(px, 6.65, -11 + .75);
  const span = [V(px - .12, 6.4, pz)]; for (let s = 1; s <= 8; s++) { const t = s / 8; span.push(V(px - .12 + (lineTop.x - px + .12) * t, 6.4 + (lineTop.y - 6.4) * t - .5 * 4 * t * (1 - t), pz + (lineTop.z - pz) * t)); }
  const pole = new THREE.Group(); group.add(pole);
  pole.add(M.G.mesh(new THREE.CylinderGeometry(.09, .12, 6.8, 9), M.timber('#6a553f', { worn: .5 }), px, 3.4, pz));
  pole.add(M.G.mesh(M.G.rbox(.09, .09, 1.2, .01), M.timber('#6a553f', { worn: .5 }), px, 6.45, pz));
  const tubeOf = pts => M.G.tube(pts.map(p => [p.x, p.y, p.z]), .006, Math.max(16, pts.length * 8), false, .1);
  { const m = new THREE.Mesh(M.G.merge([tubeOf(groundRun), tubeOf(toPole), tubeOf(span)]), wireM); m.castShadow = true; group.add(m); }
  // pulse path: key → pole → line, then along the line both ways (two branches)
  const path0 = [...toPole, ...span.slice(1)], lens = [0]; for (let i = 1; i < path0.length; i++) lens.push(lens[i - 1] + path0[i].distanceTo(path0[i - 1]));
  const along = d => { if (d <= 0) return path0[0].clone(); for (let i = 1; i < path0.length; i++) if (lens[i] >= d) { const u = (d - lens[i - 1]) / (lens[i] - lens[i - 1]); return path0[i - 1].clone().lerp(path0[i], u); } return null; };
  const pulseM = new THREE.MeshBasicMaterial({ color: new THREE.Color(14, 9, 3.5) });
  const pulses = []; for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(.045, 10, 8), pulseM); m.visible = false; m.castShadow = false; group.add(m); pulses.push(m); }
  const setPulses = (t, taps = []) => {
    let n = 0; for (const p of pulses) p.visible = false;
    for (const t0 of taps) { const a = t - t0; if (a < 0 || a > 3.2) continue; const d = 4.5 * a + 6 * a * a;   // accelerates away
      const P = along(d); if (P) { const m = pulses[n++]; if (m) { m.visible = true; m.position.copy(P); m.scale.setScalar(1 + .6 * Math.max(0, 1 - a * 2)); } }
      else { const extra = d - lens[lens.length - 1]; for (const sg of [-1, 1]) { const m = pulses[n++]; if (!m) break; m.visible = true; m.position.copy(lineTop).add(V(sg * extra, 0, 0)); m.position.y -= 1.1 * 4 * ((Math.abs(extra) % 30) / 30) * (1 - (Math.abs(extra) % 30) / 30); m.scale.setScalar(1.6); } } }
  };
  // dynamic slack wire from the stake to the hammer clip
  let dyn = null;
  const setWire = clip => { if (dyn) { group.remove(dyn); dyn.geometry.dispose(); }
    if (!clip) { dyn = null; return; }
    const a = stake, b = clip, mid = a.clone().lerp(b, .5); mid.y = Math.max(.03, Math.min(a.y, b.y) - .05);
    const q1 = a.clone().lerp(mid, .5); q1.y = .03; const pts = [a, q1, mid, mid.clone().lerp(b, .55).setY(Math.max(.04, b.y * .35)), b];
    dyn = new THREE.Mesh(M.G.tube(pts.map(p => [p.x, p.y, p.z]), .006, 40, false, .5), wireM); dyn.castShadow = true; group.add(dyn); };
  const keyPress = k => { lever.rotation.x = -.07 * k; };
  // glint: a four-point gold star on the spike head that flares for 0.6 s at each time in `at` (turned to the camera)
  const starTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,230,150,.6)'); gr.addColorStop(1, 'rgba(255,200,80,0)'); g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 22, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,240,190,1)'; for (const r of [0, Math.PI / 2]) { g.save(); g.translate(64, 64); g.rotate(r); g.beginPath(); g.moveTo(-62, 0); g.lineTo(0, -5); g.lineTo(62, 0); g.lineTo(0, 5); g.fill(); g.restore(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(.5, .5), new THREE.MeshBasicMaterial({ map: starTex, color: new THREE.Color(5, 4, 2.2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  gl.position.set(.02, .41, .9); gl.visible = false; group.add(gl);
  const hop = (t, t0, dk = .005) => { const a = t - t0, h = a > 1 / 30 && a < .2 ? Math.sin((a - 1 / 30) / (.2 - 1 / 30) * Math.PI) : 0; tieM.position.y = .08 + .006 * h; spike.position.y = .16 + .007 * h; desk.position.y = dk * (a > 2 / 30 && a < .22 ? Math.sin((a - 2 / 30) / (.22 - 2 / 30) * Math.PI) : 0); };
  const glint = (t, cam, at = []) => { let k = 0; for (const t0 of at) { const a = t - t0; if (a > 0 && a < .6) k = Math.max(k, Math.sin(a / .6 * Math.PI)); }
    gl.visible = k > .01; if (!gl.visible) return; gl.lookAt(cam[0], cam[1], cam[2]); gl.rotateZ(t * 1.5); gl.scale.setScalar(.3 + k); };
  const hammer = makeHammer(); group.add(hammer);
  const bottles = [bottle(), bottle()]; for (const b of bottles) group.add(b);
  ctx.scene.add(group); group.updateMatrixWorld(true);
  return { group, hammer, bottles, glint, spike: V(0, .4, .86), spikeBase: V(0, .16, .86), hit: V(-.42, L.RAIL_TOP + .05, .7525), key: key.clone(), keyKnob: DW(.1, .815, -.11), seat: DW(.55, .46, 0), deskW: DW, desk, hop, stake, setWire, setPulses, keyPress, lineTop };
}

export async function demo(ctx) {
  ctx.setState('studio'); const P = await build(ctx); P.hammer.position.set(-.6, .4, 1.4); P.hammer.rotation.z = -.4; P.setWire(P.hammer.localToWorld(P.hammer.userData.clip.clone()));
  return { dur: 3, update(t) { ctx.setCam([1.8, 1.4, 4.2], [1.2, .5, 1.2], 45); P.setPulses(t, [0, .3]); ctx.setFocus(10, { max: 0 }); } };
}
