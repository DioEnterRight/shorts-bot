// film.js: STAGING FIXTURE (Cons & Coins tests, not a Short). 6 s in the pack's kitchen: A takes a parcel off a crate, hands it to B, B puts it down on a second crate and
// sits down on a stool. Done with sz/ours/lib/staging.js, it passes tools/stagecheck.mjs. ?bad=<mode> plants exactly one staging mistake, which the check must find:
//   pop (a cup appears in view) · cutpop (a cup appears across a same-place cut) · reveal (C stands out of frame, first seen after a cut) · sit (B sits on nothing)
//   float (A rises off the floor) · selfmove (the parcel slides on its own) · floating (the parcel is put down 0.4 m above the crate) · through (B walks through the window wall)
//   teleport (A jumps 1 m between two frames) · lean (B stands bent back like a falling board; leanwall: the same with the wall behind, leanbow: a deep bow, both right) · cardup (A's drawn card is lifted after the draw)
// Run: sz/ours/tests/stage_fixture.sh (copies this film into episodes/stage-fixture and runs every mode).
import * as THREE from 'three';
import * as L from './core/layout.js';
import { place, seg, ss } from './core/cam.js';
import * as R6 from './cast/figure.js';
import * as A from './cast/acting.js';
import { CAST } from './cast/costumes.js';
import { stool } from './props/guard_post.js';
import * as ST from './lib/staging.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
// a tin bucket built for one hand: its origin at the top of the handle (the grip), the handle a part named 'handle'
const bucket = () => { const g = new THREE.Group(); g.name = 'bucket'; const tin = new THREE.MeshStandardMaterial({ color: '#8f9aa3', metalness: .6, roughness: .45, side: THREE.DoubleSide });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(.13, .105, .26, 20, 1, true), tin); body.position.y = -.255; body.castShadow = true;
  const base = new THREE.Mesh(new THREE.CircleGeometry(.105, 20).rotateX(-Math.PI / 2), tin); base.position.y = -.385;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(.125, .007, 6, 18, Math.PI), new THREE.MeshStandardMaterial({ color: '#3a3a3a', roughness: .6 })); handle.name = 'handle'; handle.position.y = -.125;
  g.add(body, base, handle); return g; };
const box = (w, h, d, col, name) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), new THREE.MeshStandardMaterial({ color: col, roughness: .8 })); m.name = name; m.castShadow = m.receiveShadow = true; return m; };

// ?scene=van: a mail sack is thrown out of the mail van's doorway onto the ground (declared free). With the door open it passes the doorway;
// with ?bad=closed the door stays shut and the sack goes through it: the check must fail 'through' (the owner's "there was no open door").
// Hand modes (kitchen; the parcel in ONE hand, grip 'handle', instead of both hands on its sides):
//   ?bad=farhand: on the palm of the hand away from the camera (drawn behind the body): it must fail 'hidden-hand'.
//   ?bad=covered: the palm inside the parcel (its origin at its centre: the old lib/staging.js grip): it must fail 'hand-in-prop'.
//   ?bad=midface: the palm pressed on the middle of a face, the owner's green_put.jpg (4.6 s): it must fail 'grip-place'.
//   ?bad=gap: the parcel hangs 9 cm under the hand that carries it: it must fail 'hand-gap'.
//   ?bad=bucket: not a mistake: a bucket carried by its handle (grip 'handle', a part named handle, origin at its top): it must PASS.
// Round props (a mail sack, the train-robbery's prop; a round shape hides gaps in its box): both hands, the parcel replaced by a sack.
//   ?bad=sack: not a mistake: the sack held at its widest (grip 'round'): it must PASS.
//   ?bad=sackgap: the sack held with the box grip (grip 'sides', at the bottom edge): the fists hang beside the round sack: it must fail 'hand-gap'.
//   ?bad=sackin: the sack in one hand with the palm at its middle (its origin at its centre): it must fail 'hand-in-prop'.
//   ?bad=jump: the parcel's two fists swap faces for 0.4 s mid-carry (the grip switching faces): it must fail 'hand-jump'.
// The hands themselves (1f3, the live judge's findings on the green film that the box rules missed):
//   ?bad=surface: A reaches for the parcel from under the crate top (approach [0, -.25]): it must fail 'hand-in-surface'.
//   ?bad=takejump: A's two hands swap faces for 0.15 s while the parcel still rests on the crate (the take): it must fail 'take-jump'.
//   ?bad=snap: B's sit pose takes its lap hands in one frame (the old lib/staging.js sitDown): it must fail 'hand-snap'.
//   ?bad=brush: B's hand flicks onto the set-down parcel's top for one frame step: it must fail 'hand-absent' (a touch nobody sees).
//   ?bad=nearmiss: B's hand hovers 4 cm over the set-down parcel for 0.4 s and never lands (the green film's 'touch' at 6.6 s): 'hand-absent'.
// Library models (sz/ours/models, built by MODELS.md): ?bad=mailbag the GPO mail bag (props/gpo_mailbag.js), one hand round its neck and one on its belly (grip 'neck'): it must PASS;
//   ?bad=mailbagleft | mailbagright the same film from about 30 degrees to either side: they must PASS;
//   ?bad=mailbagin the bag in one hand with the palm at its middle: 'hand-in-prop'; ?bad=lamp the BR hand lamp (props/br_handlamp.js) in one hand by its
//   handle: it must PASS; ?bad=lampgap the lamp hung 8 cm under the hand: 'hand-gap'.
// The ticket clerk's held things, one hand by the part named handle, arriving closed like the lamp: ?bad=stamp (props/hand_stamp.js) and ?bad=ticket (props/card_ticket.js) must PASS;
// ?bad=stampgap | ticketgap hang it 16 cm (the stamp's knob stands 7 cm over its grip) | 8 cm under the hand: 'hand-gap'.
// ?bad=nofree: the door is open but nobody throws the sack and nothing declares it free: it must fail 'self-moving' (the owner's "sacks from the air").
async function vanScene(ctx, bad) {
  const MV = await import('./props/mail_van.js'), TR = await import('./props/train.js');
  const van = await MV.build(ctx, { parent: ctx.scene, sacks: 12 }); van.group.position.set(0, L.RAIL_TOP, 0); TR.track(ctx, { x0: -14, x1: 14, ballast: true });
  const ground = new THREE.Mesh(new THREE.BoxGeometry(60, .2, 60).translate(0, -.1, 0), new THREE.MeshStandardMaterial({ color: '#6f8a4a', roughness: .95 })); ground.name = 'ground'; ground.receiveShadow = true; ctx.scene.add(ground);
  ctx.setState && ctx.setState('summer', false, true);
  van.group.updateMatrixWorld(true);
  const sack = van.sacks[8], W = v => van.group.localToWorld(v.clone());
  const start = sack.getWorldPosition(new THREE.Vector3()), door = W(van.anchors.doorSill).add(new THREE.Vector3(0, .55, .05)), land = W(van.anchors.doorSill).add(new THREE.Vector3(.3, 0, 1.6)).setY(0);
  const camAt = t => [ ...W(new THREE.Vector3(1.2 - t * .15, 1.6, 7.5)).toArray(), ...W(new THREE.Vector3(1.2, 1.4, 1)).toArray(), 46 ];
  return { dur: L.DUR, camAt, cuts: [], noDof: [], staging: { establish: 1.5, free: bad === 'nofree' ? [] : [{ match: 'mail sack 9', t0: 2.0, t1: 3.4, why: 'fixture: thrown out of the doorway' }] },
    update(ts, tc) { const t = tc; place(ctx, camAt(ts)); van.set({ door: bad === 'closed' ? 0 : ss(seg(t, .4, 1.4)) });
      const up = start.clone().add(new THREE.Vector3(0, .75, 0)), u = seg(t, 2.0, 3.2);   // lifted clear of the other sacks, then out through the doorway
      const p = u < .25 ? start.clone().lerp(up, ss(u / .25)) : u < .5 ? up.clone().lerp(door, ss((u - .25) / .25)) : door.clone().lerp(land, (u - .5) * 2).add(new THREE.Vector3(0, .6 * Math.sin(Math.PI * (u - .5) * 2), 0));
      ST.setWorld(sack, u <= 0 ? start : u >= 1 ? land : p); } };
}

export async function build(ctx) {
  const raw = ctx.Q.get('bad') || '', angle = { mailbagleft: .42, mailbagright: -.52 }[raw], bad = angle ? 'mailbag' : raw;
  if (ctx.Q.get('scene') === 'van') return vanScene(ctx, bad);
  ctx.setRange(.1, 400);
  const K = await import('./sets/kitchen.js'), kit = await K.build(ctx); kit.state();
  const at = (x, y, z) => kit.at(x, y, z), yawTo = (p, q) => Math.atan2(q.z - p.z, q.x - p.x);
  const turn = (y0, y1, u) => y0 + ((((y1 - y0 + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) - Math.PI) * u;   // the short way round
  // set pieces: two crates, a stool, the parcel, a cup (only for pop / cutpop)
  // the bag mode plays in profile: the crate stands between A and B, A lifts the bag off it and holds it out, B takes it and sets it down again
  const CH = bad === 'mailbag' ? .42 : .62;   // the tall bag stands on lower crates: its neck at chest height
  // held from the first frame, passed from A to B and kept (nothing is set down): HK the model, HL how it lies in the fist: where its own x and y axes point (F = to the lens)
  const HK = { hat: 'top_hat', hatgap: 'top_hat', paintbrush: 'paint_pot', paintbrushgap: 'paint_pot', stub: 'ticket_stubs', stubgap: 'ticket_stubs' }[bad], HELDM = HK ? await import(`./props/${HK}.js`) : null, BRDM = bad === 'board' ? await import('./props/sign_board.js') : null;
  const crate1 = box(.5, CH, .5, '#8a5a32', 'crate 1'), crate2 = box(.5, CH, .5, '#7b4f2b', 'crate 2');
  if (BRDM) crate1.visible = false;   // the board is carried all through, both its side edges and both fists in view: no crate in front of it
  crate1.position.copy(bad === 'mailbag' ? at(1.2, 0, -.05) : at(.6, 0, -.55)); crate2.position.copy(bad === 'mailbag' ? at(2.1, 0, -1.5) : at(['mailbagin', 'lamp', 'lampgap'].includes(bad) || ['stamp', 'stampgap', 'ticket', 'ticketgap'].includes(bad) ? .8 : .86, 0, ['lamp', 'lampgap', 'stamp', 'stampgap', 'ticket', 'ticketgap'].includes(bad) ? .3 : .45)); if (!HELDM) ctx.scene.add(crate1, crate2); if (bad === 'mailbag') { const mat = box(2.2, .012, 2.6, '#8c5a4a', 'floor mat'); mat.position.copy(at(1.2, 0, 0)); ctx.scene.add(mat); }
  const st = stool(ctx); ST.named(st.group, 'stool'); st.group.position.copy(at(1.55, 0, .45)); if (bad !== 'sit') ctx.scene.add(st.group);
  const one = !!HELDM || ['stamp', 'stampgap', 'ticket', 'ticketgap', 'farhand', 'covered', 'midface', 'gap', 'bucket', 'sackin', 'mailbagin', 'lamp', 'lampgap'].includes(bad), round = ['sack', 'sackgap', 'sackin'].includes(bad);   // the planted hand mistakes (and the bucket, the lamp) are carried in one hand
  const pg = { covered: [0, 0, 0], midface: [0, 0, .13], gap: [0, -.2, 0] }[bad] || [0, .11, 0];   // where the parcel sits from its origin (the hand, for 'handle')
  const sackGeo = () => new THREE.SphereGeometry(.5, 24, 16).scale(.38, .3, .32).translate(0, bad === 'sackin' ? 0 : .15, 0);   // a full mail sack, .38 × .30 × .32 m
  // library models (sz/ours/models): the GPO mail bag by its neck and belly (grip 'neck'),
  // the BR hand lamp in one hand by its handle (grip 'handle'). (Carried by the neck, the bag's 0.78 m body sits in the path of the rig's reach: hand-in-prop.)
  let bagGrip;
  const BAGM = ['mailbag', 'mailbagin'].includes(bad) ? await import('./props/gpo_mailbag.js') : null, LAMPM = ['lamp', 'lampgap'].includes(bad) ? await import('./props/br_handlamp.js') : null;
  const STM = ['stamp', 'stampgap'].includes(bad) ? await import('./props/hand_stamp.js') : null, TKM = ['ticket', 'ticketgap'].includes(bad) ? await import('./props/card_ticket.js') : null, DESKM = STM || TKM, TOPG = !!(LAMPM || DESKM);   // TOPG: taken from above by a closed fist
  const libProp = () => { const inner = BAGM ? BAGM.build(ctx) : (LAMPM || DESKM).build(ctx), g = new THREE.Group();
    if (BAGM) bagGrip = { neck: inner.dims.neck, belly: inner.dims.belly };
    inner.group.position.y = bad === 'mailbagin' ? -inner.dims.H / 2 : bad === 'stampgap' ? -.16 : ['lampgap', 'ticketgap'].includes(bad) ? -.08 : 0;   // planted: the palm at the bag's middle (inside it) / the lamp 8 cm under the hand
    g.add(inner.group); g.name = BAGM ? 'mail bag' : STM ? 'stamp' : TKM ? 'rail ticket' : 'hand lamp'; return g; };
  const heldProp = () => { const g = new THREE.Group(), m = BRDM ? BRDM.board(ctx) : HK === 'top_hat' ? HELDM.hat(ctx) : HK === 'paint_pot' ? HELDM.brush(ctx) : HELDM.stub(ctx); g.add(m); g.name = BRDM ? 'sign board' : { top_hat: 'top hat', paint_pot: 'paint brush', ticket_stubs: 'ticket stub' }[HK]; return g; };
  const parcel = HELDM || BRDM ? heldProp() : BAGM || LAMPM || DESKM ? libProp() : bad === 'bucket' ? bucket() : round ? new THREE.Mesh(sackGeo(), new THREE.MeshStandardMaterial({ color: '#b9a57e', roughness: .95 })) : new THREE.Mesh(new THREE.BoxGeometry(.34, .22, .26).translate(...pg), new THREE.MeshStandardMaterial({ color: '#c9a46a', roughness: .8 }));
  if (bad !== 'bucket' && !BAGM && !LAMPM && !DESKM && !HELDM && !BRDM) parcel.name = round ? 'sack' : 'parcel'; parcel.castShadow = true; ctx.scene.add(parcel);
  const cup = box(.12, .14, .12, '#2a6fb0', 'cup'); ctx.scene.add(cup); cup.visible = false;
  const a = R6.make(ctx, CAST.hero), b = R6.make(ctx, CAST.fireman), c = bad === 'reveal' ? R6.make(ctx, CAST.stoker) : null;
  const pA = at(bad === 'mailbagin' ? 1.3 : 1.2, 0, bad === 'mailbag' ? -.62 : -.55),
    pB = at(1.2, 0, bad === 'mailbag' ? .62 : BRDM ? 1.05 : .45), pC = at(-2.0, 0, -1.4);   // side by side across the frame: the handoff is in profile, not along the lens
  const mid = pA.clone().lerp(pB, .5).add(V(0, 1.0, 0));
  // the parcel's life: on crate 1 → A (1.1 s) → B (3.0 s) → on crate 2 (4.5 s), in both hands on its sides (grip 'sides': the parcel drives the hands).
  // The one-hand modes use the camera-side hand (ST.camSide); farhand the other one
  const lib = !!(BAGM || LAMPM || DESKM || HELDM || BRDM), camP0 = BRDM ? at(-1.7, 1.2, -.75) : DESKM || HELDM ? at(-1.8, 1.9, .05) : LAMPM ? at(-2.2, 2.3, .1) : BAGM ? at(-2.3, 1.6, -.15) : at(-2.6, 1.25, .1), sA0 = ST.camSide(pA, yawTo(pA, pB), camP0), sA = bad === 'farhand' ? (sA0 === 'L' ? 'R' : 'L') : sA0, sB = ST.camSide(pB, yawTo(pB, pA), camP0);
  const along = at(0, 0, 1).sub(at(0, 0, 0)).normalize();   // across the frame, from A to B
  // a card 1 mm thick lies on a board over each crate: tools/stagecheck.mjs looks for a prop's support from 1 cm under its top, which on a bare crate is inside the crate (it then reports 'floating')
  const RY = TKM ? .635 : .62; if (TKM) for (const [i, p] of [[.76, .62, -.50], [.85, .62, .31]].entries()) { const bd = box(.16, .015, .18, '#6b4a2c', 'desk board ' + (i + 1)); bd.position.copy(at(...p)); ctx.scene.add(bd); }
  const ly = TKM ? { yaw: Math.atan2(-along.z, along.x) } : LAMPM || STM ? { yaw: 0 } : {};   // the card runs from its held end toward B   // the lamp: its bail in the plane facing the lens (seen edge-on, the near leg of the bail ran up over the front of the fist), along the line between A and B
  const lx = LAMPM ? .66 : DESKM ? .76 : .8;   // the lamp stands on the crate's far half: a hand at rest beside the holder clears it; B sets it down on crate 2 (moved .15 m toward A for the lamp) in front of B, within reach while B faces A, and clear of B's hands at rest
  const SOLO = HK === 'ticket_stubs';   // a stub as small as a thumb: one person holds it and turns it to the lens (in a pass the two fists cover it)
  const keys = SOLO ? [{ t: 0, hand: [a, sA] }] : HELDM ? [{ t: 0, hand: [a, sA] }, { t: 3.0, hand: [b, sB] }] : BRDM ? [{ t: -2, hidden: true, why: 'before the film: he comes with the board in his hands' }, { t: -1, by: a }] : one ? [{ t: 0, rest: at(lx, RY, -.55), ...ly }, { t: 1.1, hand: [a, sA] }, { t: 3.0, hand: [b, sB] }, { t: 4.5, rest: TOPG ? at(.85, RY, .26) : at(lx, .62, .45), ...ly }]
    : [{ t: 0, rest: BAGM ? at(1.2, CH, -.12) : at(.6, CH, -.55), ...(BAGM ? { yaw: -yawTo(pA, pB) } : {}) }, { t: 1.1, by: a, across: 'short', near: sA0 }, { t: 3.0, by: b, across: 'short', near: sB }, { t: 4.5, rest: BAGM ? at(1.2, CH, .04) : at(.94, .62, .5), ...(BAGM ? { yaw: -yawTo(pA, pB) } : {}) }];
  const trk = ST.track(ctx, parcel, keys, { skip: m => /^figure/.test(m.name), grip: one ? 'handle' : bad === 'mailbag' ? 'neck' : ['sack'].includes(bad) ? 'round' : 'sides', reach: bad === 'mailbag' ? 1.05 : .8, pass: bad === 'mailbag' ? 1.3 : .9, release: bad === 'mailbag' ? 1.1 : .9, leave: [.3, .5], ...(bad === 'surface' ? { approach: [0, -.25] } : {}), ...(bad === 'mailbag' ? bagGrip : {}) });
  const camMain = [...camP0.toArray(), ...(BRDM ? at(1.2, .92, -.55) : lib ? at(1.15, .75, BAGM ? -.02 : .05) : at(1.2, .7, .05)).toArray(), 52];   // a library model's grip is on its top: the camera is raised (1f camera otherwise)
  const camRev = [...at(2.9, 1.6, .3).toArray(), ...at(-1.4, .8, -.7).toArray(), 56];
  const cutT = 3.5, useCut = bad === 'reveal' || bad === 'cutpop';
  const camAt = t => { const c0 = useCut && t >= cutT ? camRev : camMain, k = useCut && t >= cutT ? (t - cutT) * .02 : t * .015;   // slow drift
    const side = angle; if (side) { const o = at(1.0, 0, -.05), near = side > 0 ? .72 : .95, dx = (c0[0] - o.x) * near, dz = (c0[2] - o.z) * near; return [o.x + dx * Math.cos(side) - dz * Math.sin(side), c0[1], o.z + dx * Math.sin(side) + dz * Math.cos(side), ...c0.slice(3, 6), side > 0 ? 68 : 56]; }   // the same film from 35° to either side (grip crops from three angles)
    return [c0[0] - k, c0[1], c0[2], c0[3], c0[4], c0[5], c0[6]]; };
  const sitAt = bad === 'sit' ? null : st.group;
  // hung | hungoff: a sheet with a page that turns up, on a board: its back on it (pass) or 30 cm in front of it (it must fail 'floating')
  const HUNG = ['hung', 'hungoff'].includes(bad), poster = new THREE.Group(), page = new THREE.Group();
  if (HUNG) { const board = box(1.4, 2.2, .1, '#d8cfbd', 'board'); board.position.copy(at(3, 0, .2)); board.rotation.y = -Math.PI / 2; ctx.scene.add(board);
    poster.name = 'poster'; const sheet = box(.42, .54, .012, '#efe6d0', 'poster sheet'); poster.add(sheet); page.name = 'poster page'; page.position.set(0, .5, .008);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(.36, .4, .002).translate(0, -.2, 0), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .9 })); leaf.name = 'poster leaf'; page.add(leaf); poster.add(page);
    poster.rotation.y = -Math.PI / 2; poster.position.copy(board.position).add(V(0, 1.2, bad === 'hung' ? .0565 : .3565).applyAxisAngle(V(0, 1, 0), -Math.PI / 2)); ctx.scene.add(poster); }
  return {
    dur: L.DUR, camAt, cuts: useCut ? [{ t: cutT, why: 'fixture: reverse angle in the same room (no time jump)' }] : [], noDof: [],
    staging: { establish: 1.5 },
    update(ts, tc) { const t = tc; place(ctx, camAt(ts)); ctx.setFocus && ctx.setFocus(4, { max: 0 }); if (HUNG) page.rotation.x = -2.6 * ss(seg(t, 1.5, 2.2));
      // A: picks the parcel up off crate 1 (reaches from 0.5 s, lifts at 1.1 s), carries it, turns to B and holds it out (2.1–3.0 s), lets go once B holds it
      let pa = pA.clone(); if (bad === 'teleport' && t >= 2.0) pa.add(V(0, 0, 1.0));
      if (bad === 'sunk') pa.y -= .5;
      if (bad === 'float') pa.add(V(0, .5 * ss(seg(t, 1.6, 2.1)) * (1 - ss(seg(t, 2.9, 3.3))), 0));
      const yA = BRDM ? turn(yawTo(pA, camP0), yawTo(pA, pB), .3 * (1 - ss(seg(t, .8, 1.8)))) : SOLO ? turn(yawTo(pA, pB), yawTo(pA, camP0), .4 * ss(seg(t, .8, 1.8))) : TOPG || HELDM || bad === 'mailbag' ? yawTo(pA, pB) : turn(yawTo(pA, crate1.position), BAGM ? yawTo(pA, pB) : turn(yawTo(pA, pB), yawTo(pA, camP0), .5), ss(seg(t, 1.6, 2.4)));   // turns from the crate to B (the 1f modes: at 3/4 to the camera; the bag: to B, a 3/4 holder turned the round bag in the pass and B's fist slid on it)
      let SA = R6.stand(a.G, pa.toArray(), yA, t, { seed: 1 });
      // B: takes it from A (3.0 s), turns to crate 2 and sets it down (3.8–4.5 s), lets go, sits on the stool (5.0–5.6 s)
      let pb = pB.clone(); if (bad === 'through') pb = pB.clone().lerp(at(4.4, 0, .2), ss(seg(t, .4, 2.2)));
      const yC = yawTo(pB, at(-2.6, 0, .1)), yH = yawTo(pB, pA), yP = yawTo(pB, crate2.position);   // B faces the camera, turns to A for the handoff, to crate 2, back
      const yB = BRDM ? yawTo(pB, camP0) : bad === 'mailbag' ? yH : t < 2.6 ? turn(yC, yH, ss(seg(t, 2.0, 2.6))) : TOPG || HELDM || bad === 'mailbag' ? yH : t < 3.8 ? turn(yH, yP, ss(seg(t, 3.3, 3.8))) : turn(yP, yC, ss(seg(t, 5.2, 5.8)));
      let SB = R6.stand(b.G, pb.toArray(), yB, t, { seed: 2 });
      if (one) {   // one hand at the parcel's origin (the planted hand mistakes)
        const LH = LAMPM ? { at: [.4, .14, -.27] } : {};   // the lamp is carried further out from the chest (at .27 m its bail's far leg went into the holder's body)
        if (TOPG && t < 1.75) {   // the lamp, the stamp, the card: the hand closes as it comes onto the handle (A.take arrives open and closes at its pass: an open mitten on the bail)
          const to = trk.reach(Math.min(t, 1.05)), fist = { grip: to, kind: 'fist', palmB: [0, -1, 0], dirB: [1, 0, .1], poleB: [-.3, .8, -.7] }, carry = A.hold({ side: sA, ...LH }).hands[sA].mix[1];
          const above = { ...fist, grip: to.clone().add(V(0, .15, 0)) }, up = { ...fist, grip: to.clone().add(V(.3, .1, 0)) };   // up at the holder's side, over, then down onto the handle (a straight reach from the hip passed through and behind the drum)
          SA = A.over(SA, { hands: { [sA]: t < .8 ? { mix: [A.REST, up, ss(seg(t, .6, .8))] } : t < .95 ? { mix: [up, above, ss(seg(t, .8, .95))] } : t < 1.1 ? { mix: [above, fist, ss(seg(t, .95, 1.1))] } : t < 1.25 ? fist : { mix: [fist, carry, ss(seg(t, 1.25, 1.75))] } }, holds: t >= 1.1, hand: sA, vessel: 0, ...(t < 1.3 ? { lookAt: to } : {}) }); }
        else if (t < 1.5 && !HELDM) SA = A.over(SA, A.take(seg(t, .7, 1.5), { to: trk.reach(Math.min(t, 1.05)), side: sA, ...LH }));
        else if (t < 2.6 || SOLO) SA = A.over(SA, A.hold({ side: sA, ...LH }));
        else if (HK === 'top_hat' && t >= 3.0) { const on = { grip: mid, kind: 'open', palmB: [0, -1, 0], dirB: [1, 0, .1], poleB: [-.3, .8, -.7] }, off = { ...on, grip: mid.clone().lerp(pA.clone().setY(mid.y), .72).add(V(0, .26, 0)) };   // the hat: the giver's hand opens and lifts off the brim's edge towards himself and stays up, well clear (sinking, it went through the crown; nearer, it brushed the brim again at 3.3 s)
          SA = A.over(SA, { hands: { [sA]: { mix: [on, off, ss(seg(t, 2.96, 3.2))] } }, holds: false, hand: sA, vessel: 0 }); }
        else SA = A.over(SA, A.give(Math.max(.04, seg(t, 2.6, 3.4)), { to: mid, side: sA, ...LH }));
        if (SOLO) { /* nobody takes it */ }
        else if (t >= 2.6 && t < 3.4) SB = A.over(SB, A.take(seg(t, 2.6, 3.4), { to: LAMPM ? mid.clone().add(V(0, -.04, .065)) : TKM ? mid.clone().add(V(0, .1, 0)) : STM ? mid.clone().add(V(0, -.045, .03)) : mid, side: sB, ...LH }));   // the lamp: B's fist on the bail's shoulder beside A's (at the apex they overlapped), not round A's mitten
        else if (t >= 3.4 && (t < 4.1 || HELDM)) SB = A.over(SB, A.hold({ side: sB, ...LH }));
        else if (TOPG && t >= 4.1) {   // the lamp: the fist stays closed on the handle until the lamp stands, then opens and withdraws toward B, in view, and stays by the chest (a hand dropped to rest beside the lamp read as touching it)
          const to = trk.reach(Math.min(t, 4.45)).add(V(0, -.02, 0)), fist = { grip: to, kind: 'fist', palmB: [0, -1, 0], dirB: [1, 0, .1], poleB: [-.3, .8, -.7] }, carry = A.hold({ side: sB, ...LH }).hands[sB].mix[1];
          const open = { ...fist, kind: 'open', palmB: [0, -1, .3], grip: to.clone().add(V(0, .03, 0)) }, clear = { ...open, grip: to.clone().add(V(0, .1, 0)) }, off = { ...open, grip: to.clone().add(V(.12, .16, .12)) };
          if (DESKM) { open.grip = to.clone().add(V(.08, 0, .05)); clear.grip = to.clone().add(V(.13, .07, .1)); }   // the stamp's knob and the standing card are above the fingers: the open hand goes out sideways, not up through them   // opens as it rises off the bail, then up and back toward B, clear of the lamp
          SB = A.over(SB, { hands: { [sB]: t < 4.45 ? { mix: [carry, fist, ss(seg(t, 4.1, 4.45))] } : t < 4.55 ? fist : t < 4.65 ? { mix: [fist, open, ss(seg(t, 4.55, 4.65))] } : t < 4.75 ? { mix: [open, clear, ss(seg(t, 4.65, 4.75))] } : t < 5.0 ? { mix: [clear, off, ss(seg(t, 4.75, 5.0))] } : off }, holds: t < 4.5, hand: sB, vessel: 0 }); }
        else if (t >= 4.1 && t < 4.9) SB = A.over(SB, A.give(Math.max(.04, seg(t, 4.1, 4.9)), { to: trk.reach(Math.min(t, 4.45)), side: sB, ...LH }));
      }
      if (t >= (bad === 'sit' ? 5.0 : 5.3) && !lib) SB = bad === 'sit' ? R6.mixS(SB, R6.sit(b.G, pB.toArray(), yB, .46), ss(seg(t, 5.0, 5.6))) : ST.sitDown(b.G, SB, sitAt, yB, seg(t, 5.3, 5.95), { groundY: pB.y });
      if (bad === 'snap' && t >= 5.5) SB = { ...SB, hands: { L: { a: [.5, .06, -.5] }, R: { a: [.5, .06, -.5] } } };   // the lap hands at once, no blend
      if (!one) { const H = trk.pose(t, [[a, SA], [b, SB]]); SA = H.apply(a, SA); SB = H.apply(b, SB); }
      if (/^lean/.test(bad) && t >= 5) { const P = bad === 'leanwall' ? pB.clone().add(V(0, 0, .27)) : pB.clone(), S = R6.stand(b.G, P.toArray(), yawTo(pB, pA), t, { seed: 2 }); SB = bad === 'leanbow' ? { ...S, lean: .9 } : { ...S, hipOff: [-.42, 0], hipY: Math.sqrt(R6.standY(b.G) ** 2 - .42 ** 2) * .985, lean: -.5 }; }
      if (bad === 'takejump' && t >= .95 && t < 1.1 && SA.hands) SA = { ...SA, hands: { ...SA.hands, L: SA.hands.R, R: SA.hands.L } };   // the hands swap faces at the take
      if (bad === 'nearmiss' && t >= 5.4 && t < 6.0) SB = { ...SB, hands: { ...(SB.hands || {}), [sB]: { mix: [(SB.hands && SB.hands[sB]) || A.REST, { grip: at(.94, .9, .5) }, Math.sin(Math.PI * seg(t, 5.4, 6.0))] } } };   // hovers over it
      if (bad === 'brush' && t >= 5.5 && t < 5.6) SB = { ...SB, hands: { ...(SB.hands || {}), [sB]: { grip: at(.94, .87, .5) } } };   // a flick onto the parcel's top
      if (bad === 'jump' && t >= 1.9 && t < 2.3 && SA.hands) SA = { ...SA, hands: { ...SA.hands, L: SA.hands.R, R: SA.hands.L } };   // the fists swap faces   // the parcel moves, both hands of its holder grip its sides
      a.draw(SA, { t }); b.draw(SB, { t }); if (bad === 'cardup') a.mesh.position.y += .5;
      if (c) c.draw(R6.stand(c.G, pC.toArray(), yawTo(pC, pB), t, { seed: 3 }), { t });
      trk.update(t);
      if (TKM) { const card = parcel.children[0], k = ss(seg(t, 1.0, 1.1)) * (1 - ss(seg(t, 4.6, 4.9))), up = V(0, 1, 0), face = ctx.camera.position.clone().sub(parcel.position).setY(0).normalize();   // a ticket in the fingers stands on its held end, its face to the lens (flat, it drew as a line across the fist and hid behind B's)
        parcel.updateWorldMatrix(true, false); const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(up, face, up.clone().cross(face))).premultiply(parcel.getWorldQuaternion(new THREE.Quaternion()).invert()); card.quaternion.identity().slerp(q, k); }
      if (HELDM) { const m = parcel.children[0], up = V(0, 1, 0), F = ctx.camera.position.clone().sub(parcel.position).setY(0).normalize(), [x, y] = { top_hat: [V(0, -1, 0), F], paint_pot: [up.clone().cross(F), up], ticket_stubs: [up, F] }[HK];   // the hat hangs by its brim with its crown to the lens, the brush points down and leans sideways in the plane of the fist (leaning to the lens it came out through the fist's face), the stub stands on its held end
        parcel.updateWorldMatrix(true, false); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y))).premultiply(parcel.getWorldQuaternion(new THREE.Quaternion()).invert());
        if (/gap$/.test(bad) || SOLO) m.position.copy(V(0, /gap$/.test(bad) ? -.16 : .034, 0).applyQuaternion(parcel.getWorldQuaternion(new THREE.Quaternion()).invert())); }   // planted: 16 cm under the hand; the stub is pinched at its lower end by the top of the fist (at the palm's middle the mitten swallows it)
      if (bad === 'selfmove' && t > 1.9 && t < 3.2) parcel.position.copy(at(.8, .62, -.55).lerp(at(.8, .62, .45), ss(seg(t, 2.0, 3.0))).setY(at(0, .62, 0).y));
      if (bad === 'floating' && t >= 4.5) parcel.position.y += .4;
      cup.position.copy(at(.3, 0, -.25)); cup.visible = (bad === 'pop' && t >= 2.0) || (bad === 'cutpop' && t >= cutT);
    },
  };
}
