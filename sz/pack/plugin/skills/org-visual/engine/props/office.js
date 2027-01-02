// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/office.js: the CEO office of the headquarters, furnished: executive desk with everything on it (office_desk.js, laptop with a live mail client office_laptop.js),
// cognac leather chair with an optional biker jacket over the backrest (office_chair.js), credenza, plants, curtains, rugs, sofa corner, bookshelf, print, glass board
// and an org-chart wall screen (office_room.js). Stylised game-asset look: physical light, matte surfaces, every part modelled with a small bevel. Helpers: office_kit.js.
// It fills the office shell of sets/hq.js (4th floor, x 8..18, z 5..12, floor TOP = 12.5 in headquarters local coordinates, sets/hq_kit.js); build both at the same origin
// (sets/hq.js does it with { office: true }). The desk stands by the south window, the sitter faces north into the room, the city is behind him.
// build(ctx, o) -> { group, desk, chair, jacket, laptop: { group, lid, screen, sendW, keysW }, lampLight, orgChart, plaque, credenza, photo, spots: { ceo }, cams, set(s), update(t) }
//   o.origin / o.rot: as sets/hq.js (default HQ_ORIGIN); o.text = mail texts (office_laptop.js MAIL); o.accent = sticker colour; o.since = plaque year (default '2004');
//   o.sendAt = time (s) of the SEND click (null = a finished draft), o.photoFallAt = time the photo frame falls (null = stands), o.orgRedAt = time the org-chart line turns red
//   (null = o.orgRed 0-1), o.jacket = true shows the jacket. set({ sendAt, photoFallAt, orgRedAt, orgRed, jacket, text }) changes them later.
//   laptop.sendW / keysW = world points of the SEND button and the keyboard (for a hand or a pointer). spots.ceo = seated mark at the desk (yaw = facing direction).
//   cams (world): room (whole office), hook (three-quarter view over the desk to the chair), laptop (screen insert), cred (reverse: credenza, plaque, window), plus wide,
//   chair, side, desk, sofa, back, top.
// Light: hq_eve (evening, lamps on) / hq_cold (cold morning) / hq_day (morning) with ctx.setState(name, true); lamps follow the state (U.lamps).
// Example: const off = await (await import('./office.js')).build(ctx, { sendAt: 2.4, text: { subject: 'Offsite plan' } }); ... off.update(t);
import * as THREE from 'three';
import { mat, rbox, cyl } from './office_kit.js';
import { drawMail, mailState, SW, SH, SCR_W, SCR_H } from './office_laptop.js';
import { buildDesk, FOOT } from './office_desk.js';
import { buildChair } from './office_chair.js';
import { buildRoom, drawOrg } from './office_room.js';
import { clamp } from '../core/util.js';
import { P, TOP, HQ_ORIGIN, root, placeRoot, camsW, spotsW, capFont } from '../sets/hq_kit.js';
export { mat, rbox, cyl, mailState };

export async function build(ctx, o = {}) {
  await capFont();
  const G = root(ctx, 'office-props');
  const desk = buildDesk(ctx, G, { accent: o.accent, text: o.text }), chair = buildChair(ctx, G), room = buildRoom(ctx, G, { since: o.since }), lap = desk.lap;
  // footprint check of the objects on the desk (the pad carries the laptop, the notebook and the cable; nothing else may overlap)
  { const ks = Object.keys(FOOT).filter(k => k !== 'pad'); for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) { const a = FOOT[ks[i]], b = FOOT[ks[j]];
      if (Math.abs(a[0] - b[0]) < a[2] + b[2] && Math.abs(a[1] - b[1]) < a[3] + b[3]) console.warn('office: overlap on the desk ' + ks[i] + ' x ' + ks[j]); } }
  placeRoot(G, o, HQ_ORIGIN);
  let sendAt = o.sendAt ?? null, text = o.text || null, orgRedAt = o.orgRedAt ?? null, orgRed = o.orgRed ?? 0;
  desk.photo.fallAt = o.photoFallAt ?? null; chair.jacket.visible = !!o.jacket;
  let lastE = '', lastO = -1; const st = lap.tex, sendW = new THREE.Vector3(), keysW = new THREE.Vector3(), glow = desk.lamp.getObjectByName('lampGlow');
  const cams = camsW(G, {
    room: { p: [8.7, TOP + 2.7, 5.4], l: [14.2, TOP + .7, 10.2], fov: 62 },
    hook: { p: [11.6, TOP + 2.25, 6.7], l: [13.25, TOP + 1.12, 10.4], fov: 52 },
    laptop: { p: [13.47, TOP + 1.12, 9.98], l: [13.05, TOP + .88, 9.31], fov: 32 },
    cred: { p: [13.4, TOP + 1.5, 9.4], l: [13.8, TOP + .65, 11.4], fov: 46 },
    wide: { p: [12.1, TOP + 1.95, 7.15], l: [13.25, TOP + 1.0, 10.3], fov: 50 },
    chair: { p: [12.6, TOP + 1.65, 8.57], l: [13.215, TOP + 1.11, 10.36], fov: 39 },
    side: { p: [14.75, TOP + 1.25, 9.25], l: [13.2, TOP + .78, 10.4], fov: 42 },
    desk: { p: [13.3, TOP + 2.05, 8.25], l: [13.2, TOP + .75, 9.45], fov: 46 },
    sofa: { p: [13.4, TOP + 1.7, 8.9], l: [16.6, TOP + .55, 6.4], fov: 55 },
    back: { p: [13.75, TOP + 1.45, 11.0], l: [13.05, TOP + .8, 9.35], fov: 48 },
    top: { p: [13.2, TOP + 3.2, 9.6], l: [13.2, TOP + .7, 9.61], fov: 60 },
  });
  const api = { group: G, object: G, photo: desk.photo, desk: desk.D, chair: chair.C, jacket: chair.jacket, lampLight: desk.lampLight, lampGroup: desk.lamp, orgChart: room.orgChart, plaque: room.plaque, credenza: room.credenza,
    laptop: { group: lap.group, lid: lap.lid, screen: lap.screen, sendW, keysW },
    spots: spotsW(G, { ceo: { pos: P.ceo.clone(), yaw: Math.PI, seated: true } }, o), cams,
    set(s = {}) { if ('sendAt' in s) sendAt = s.sendAt; if ('text' in s) text = s.text; if ('photoFallAt' in s) desk.photo.fallAt = s.photoFallAt; if ('orgRedAt' in s) orgRedAt = s.orgRedAt;
      if ('orgRed' in s) orgRed = s.orgRed; if ('jacket' in s) chair.jacket.visible = !!s.jacket; lastE = ''; lastO = -1; },
    update(t) { desk.photo.update(t);
      // screen: redrawn only when something changes (word, pointer, click, toast, the clock of the state)
      const e = mailState(t, sendAt), ts = sendAt == null ? 9 : t - (sendAt + .5), s = (ctx.state() || 'hq_eve').replace('_in', '');
      const k = [e.mode, Math.round(e.typed * 120), Math.round(e.cursor * 60), Math.round((e.press || 0) * 20), Math.round((e.prog || 0) * 30), e.mode === 'compose' ? Math.floor(t * 2.2) % 2 : 0, e.mode === 'sent' ? Math.round(clamp(ts, -1, 3.5) * 30) : 0, s].join('|');
      if (k !== lastE) { lastE = k; drawMail(st.image.getContext('2d'), SW, SH, e, t, s, ts, text); st.needsUpdate = true; }
      const red = orgRedAt != null ? clamp((t - orgRedAt) / .25) : orgRed; if (Math.abs(red - lastO) > .01) { lastO = red; drawOrg(room.orgTex.image.getContext('2d'), 2048, 1280, red); room.orgTex.needsUpdate = true; }
      // lamps follow U.lamps (1 = fully on, .5 = a quarter, .25 = almost off: an empty office in the morning)
      const lamps = ctx.U.lamps.value, on = lamps * lamps;
      desk.lampLight.intensity = on * 5.5; desk.shadeM.emissiveIntensity = on * .9; if (glow) glow.material.emissiveIntensity = on * 2.4;
      if (room.credLampM) room.credLampM.emissiveIntensity = on * 1.1; if (room.floorLampM) room.floorLampM.emissiveIntensity = lamps * 1.8;
      lap.screen.localToWorld(sendW.set(-SCR_W / 2 + 638 / SW * SCR_W, SCR_H / 2 - 1186 / SH * SCR_H, .002)); lap.group.localToWorld(keysW.set(0, .03, .02));
    } };
  api.update(0);
  return api;
}
