// film_props.js: the two hand-held models of the DOOR-OPEN TEST film (film.js ?part=lamp | bag), in the pack's kitchen. Each plays its model's own full-model walk
// (api.walk, lib/walk.js): one slow camera move on which every part that works opens, turns or is lifted.
//   lamp: on the table, from its lens round to its back door; the door opens, the burner is lit, the wick is wound up, the filler cap swings open, knob and shade turn from red to green.
//   bag:  on the floor mat; the brass label is lifted, the tie loosens and the mouth opens, the camera rises over it and looks down on the packets.
// ?bad=shut: nothing opens: tools/stagecheck.mjs does not see that, tools/walkcheck.mjs and pipeline/director.py door do.
import * as THREE from 'three';
import { place, seg, ss } from './core/cam.js';
import { walker } from './lib/walk.js';

export async function build(ctx, part, bad) {
  ctx.setRange(.03, 60);
  const kit = await (await import('./sets/kitchen.js')).build(ctx); kit.state();
  const at = (x, y, z) => kit.at(x, y, z), V = (x, y, z) => new THREE.Vector3(x, y, z); let model;
  if (part === 'lamp') {   // on the near corner of the table, the lens to the room, the back door to the open side of the kitchen
    model = (await import('./props/br_handlamp.js')).build(ctx, {}); model.group.position.copy(at(2.5, .74 + model.dims.H, 1.0)); model.group.rotation.y = .95;
  } else { model = (await import('./props/gpo_mailbag.js')).build(ctx); model.group.position.copy(at(1.25, 0, .1)); model.group.rotation.y = -Math.PI / 2 - .25; }   // the stencil to the open side, on the sun patch
  ctx.scene.add(model.group); model.group.updateMatrixWorld(true);
  const K = walker(THREE, model), W = p => model.group.localToWorld(p), camAt = t => { const c = K.cam(t); return [...W(V(c[0], c[1], c[2])).toArray(), ...W(V(c[3], c[4], c[5])).toArray(), c[6]]; };
  return { dur: K.dur, camAt, cuts: [], noDof: [], model, staging: { establish: 1 }, subjects: () => [],
    update(ts, tc) { const c = camAt(ts); place(ctx, c); if (bad !== 'shut') { K.apply(tc); if (part === 'lamp') model.set({ lit: ss(seg(tc, 3.6, 4.4)) * (1 + .04 * Math.sin(tc * 9) + .03 * Math.sin(tc * 23.1)) }); }
      ctx.setFocus(Math.max(.2, V(c[0], c[1], c[2]).distanceTo(V(c[3], c[4], c[5]))), { max: 1.4 }); } };
}
