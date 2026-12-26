// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/war_room.js: 1940s war room with a map table and a hand-built model of an old wooden city on it (interior, 10 x 8 x 3.3 m). Panelled walls, two windows with blinds in the -Z wall
// (backlight with sharp blind stripes), a wall map with pins, cork board, filing cabinets, coat stand, olive banner, chairs, ceiling fan, a green lamp over the table, light shafts and dust.
// Helper files: war_room_kit.js (layout, light state, geometry, materials, window mask, city-model states), war_room_shell.js (the room), war_room_table.js (table, napkin, stamp),
// war_room_city.js (the city model). Local axes: floor centre = 0, Y up, windows at -Z, the cameras stand on the +Z side.
// Light: state 'war_room' (registered by war_room_kit.js), use ctx.setState('war_room', true) (warm interior light ctx.envs.war_room_in, made here) and room.fitShadow(). No sky needed.
// build(ctx, o) -> { group, update(t), set(state), spots, cams, counts, fit, fitShadow() }. Options: o.origin = [x, y, z] (default war_room_kit ORIGIN; translation only, no rotation),
//   o.theme ('bats' = the story preset: bat napkin sketch and 'NOT A NUT' stamp; used for the before/after renders), o.sketch (napkin sketch 'plan' default | 'bats'), o.stampText ('APPROVED'), o.lamp (lamp intensity, 4.9), o.shaft (light-shaft gain, .075), o.envk (interior light factor, 1), o.cglow (red glow at the alarm clocks, 0 = off).
//   set({ night, bats, alarm, sketch, stamp, calm }): all 0-1 (missing keys keep their value); returns { stampPos: Vector3 (world), hit: 0-1 (stamp impact, 1 at stamp = .5), state }
//     night  1 = night model (blue, paper walls and lanterns glow), 0 = lamp + warm low light; in between a warm sunrise rolls over the model from the far-right corner to the near-left one
//     bats   share of occupied attics (a wave from the far-right corner, each bat pops out with an overshoot)      alarm  clocks on the roofs: 0-.16 pop up, from .25 ring and shake (phase from U.time)
//     sketch share of the napkin sketch drawn                                                                  stamp  0 the stamp lies at home, 0-.5 flies and lands, .5-1 lifts and returns; the imprint stays from .5
//     calm   neutral daylight look, bats and clocks hidden
//   spots (WORLD): visitor (mark at the near-left table corner), officers[3] (behind the table), napkin, stampHome, stampHit, lamp, model { center, w, d }.
//   cams (WORLD) { mapSE, mapTop, mapWhole, napkin, visitor, officers }: [x, y, z, tx, ty, tz, fov].
// Example: const room = await build(ctx); ctx.setState('war_room', true); room.fitShadow(); room.set({ night: 0, sketch: 1 }); const c = room.cams.mapSE; ctx.setCam(c.slice(0, 3), c.slice(3, 6), c[6]);
import * as THREE from 'three';
import * as L from '../core/layout.js';
import { clamp } from '../core/util.js';
import { makeKit, WIN, CITY, ROOM, MARKS, ORIGIN, registerWarRoomState } from './war_room_kit.js';
import { buildShell } from './war_room_shell.js';
import { buildTable } from './war_room_table.js';
import { buildCity } from './war_room_city.js';

export async function build(ctx, o = {}) {
  registerWarRoomState(L);
  const R = ROOM, org = o.origin || ORIGIN, K = makeKit(ctx, org), g = new THREE.Group(); g.name = 'warRoom'; g.position.set(org[0], org[1], org[2]); ctx.scene.add(g);
  const sh = buildShell(ctx, K, g), bats = o.theme === 'bats', tb = buildTable(ctx, K, g, o.stampText || (bats ? 'NOT A NUT' : 'APPROVED'), o.sketch || (bats ? 'bats' : 'plan')), yTop = R.table.h + .038, city = buildCity(ctx, K, g, yTop, o.cglow || 0);
  if (o.shaft !== undefined) sh.shaft.uniforms.uGain.value = +o.shaft;
  // lamp over the table = warm key light on the model (soft shadow)
  const LAMP_I = o.lamp ?? 4.9, spot = new THREE.SpotLight(new THREE.Color(1, .91, .78), LAMP_I, 9, 1.05, .6, 2); spot.position.copy(sh.lampPos); spot.target.position.set(sh.lampPos.x, 0, sh.lampPos.z);
  spot.castShadow = true; spot.shadow.mapSize.set(2048, 2048); spot.shadow.bias = -.0006; spot.shadow.normalBias = .003; spot.shadow.camera.near = .2; g.add(spot, spot.target);
  // interior light: warm walls and ceiling, bright windows in the -Z wall, the glow of the lamp
  if (!ctx.envs.war_room_in) { const es = new THREE.Scene(), bm = (r, gg, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, gg, b), side: THREE.BackSide }), k = o.envk ?? 1;
    es.add(new THREE.Mesh(new THREE.BoxGeometry(R.w, R.h, R.d), [bm(.56 * k, .47 * k, .39 * k), bm(.56 * k, .47 * k, .39 * k), bm(.88 * k, .82 * k, .72 * k), bm(.46 * k, .38 * k, .31 * k), bm(.56 * k, .47 * k, .39 * k), bm(.54 * k, .46 * k, .38 * k)]));
    for (const x of WIN.xs) { const w = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.8), new THREE.MeshBasicMaterial({ color: new THREE.Color(6.2, 5.7, 4.9) })); w.position.set(x, .17, -R.d / 2 + .02); es.add(w); }
    const lg = new THREE.Mesh(new THREE.CircleGeometry(.5, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.0, 2.6, 1.9) })); lg.rotation.x = Math.PI / 2; lg.position.set(0, .45, 0); es.add(lg);
    ctx.envs.war_room_in = ctx.pmrem.fromScene(es, 0, .1, 100).texture; }

  const st = { night: 0, bats: 0, alarm: 0, sketch: 0, stamp: 0, calm: 0 }, stampW = new THREE.Vector3(), CU = K.CU; let lampK = 1;
  function apply() { const n = st.night * (1 - st.calm), lk = lampK * (1 - .8 * n) * (1 + .15 * st.calm);
    CU.uNight.value = n; CU.uSunrise.value = (1 - st.calm) * (.4 + .6 * Math.sin(Math.PI * n)); CU.uCalm.value = st.calm; CU.uAlarm.value = st.alarm * (1 - st.calm); CU.uBats.value = st.bats * (1 - st.calm);
    spot.intensity = LAMP_I * lk; sh.lampIn.emissiveIntensity = 1.3 * lk; sh.bulb.material.color.setRGB(5 * lk + .3, 3.9 * lk + .25, 2.4 * lk + .2);
    tb.drawNapkin(st.sketch, st.stamp >= .5 ? 1 : 0); stampW.copy(tb.poseStamp(st.stamp)).add(g.position); }
  function set(o = {}) { for (const k in st) if (o[k] !== undefined && o[k] === o[k]) st[k] = clamp(+o[k]); apply();
    return { stampPos: stampW.clone(), hit: st.stamp >= .5 ? Math.max(0, 1 - (st.stamp - .5) / .08) : 0, state: { ...st } }; }
  ctx.onState.push((n, S) => { lampK = S.lamps; apply(); }); apply();

  const W3 = v => v.clone().add(g.position), C = (p, t, fov) => [p[0] + org[0], p[1] + org[1], p[2] + org[2], t[0] + org[0], t[1] + org[1], t[2] + org[2], fov];
  const cams = {
    mapSE: C([2.6, 2.5, 3.2], [-.4, .95, -.3], 44),          // overview across the table from the near-right corner, bright blinds behind
    mapTop: C([.2, 3.0, 1.9], [0, .92, -.1], 40),            // three-quarter view from above (centre of the model)
    mapWhole: C([.1, 3.15, 3.1], [.1, .95, -.22], 50),       // the whole model in a 9:16 frame from the camera side
    napkin: C([-1.22, 1.46, .93], [-1.22, .92, .785], 46),   // macro of the napkin from above (0.56 m)
    visitor: C([-.3, 1.55, 3.75], [-2.2, 1.2, 1.35], 40),    // the visitor mark at the near-left table corner
    officers: C([-2.8, 1.9, 3.3], [.6, 1.4, -1.6], 46),      // the officers behind the table, from the near-left corner
  };
  const spots = { visitor: W3(MARKS.visitor), officers: MARKS.officers.map(W3), napkin: W3(MARKS.napkin), stampHome: W3(tb.homeL), stampHit: W3(tb.hitL), lamp: W3(sh.lampPos),
    model: { center: new THREE.Vector3(org[0] + CITY.x, org[1] + yTop, org[2] + CITY.z), w: CITY.w, d: CITY.d } };
  // sun shadow map centred on the room (the window mask makes the blind stripes, the map only needs to cover the room)
  const fitShadow = () => ctx.setShadow({ cx: org[0], cz: org[2], half: 50, dist: 110, near: 10, far: 210, bias: -.00025, normalBias: .035 });
  return { group: g, spots, cams, set, counts: city.counts, fit: tb.fit, fitShadow,
    update(t) { sh.fan.rotation.y = t * 1.4; } };
}
