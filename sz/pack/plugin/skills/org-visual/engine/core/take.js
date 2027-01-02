// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// core/take.js: helpers shared by all shots ("takes") of a film: one sky, one set of zones, one light rig and one cast of puppets, plus voice-over timing lookups.
//   shared(ctx) → { sky, zones, setLight, hemi, cast, DUO }: created once per film; later calls return the same object.
//   Tw(word | [words], line) → start time (s) of the word within a voice-over line; TL(line) → start of the line; TLE(line) → end of the line.
//   takeDemo(ctx, build) → standalone player for one take (see the contract below).
// TAKE CONTRACT (a take is a module that exports build and, optionally, demo):
//   export async function build(ctx, S) → { t0, t1, camAt(t) → [x, y, z, tx, ty, tz, fov] in WORLD space, update(ts, tc) }
//     t0, t1   film times (derived from word times) between which the take plays; the film calls update and camAt only for t0 ≤ t < t1
//     update   ts = sub-frame time (for motion), tc = time of the frame centre (for puppet states). The take calls S.zones.show(...), S.setLight(...),
//              S.sky.set / blend, ctx.setCam, ctx.setFocus and S.cast.update(tc) itself
//     everything is a pure function of time (no state kept between calls, no Math.random, no Date)
//   export async function demo(ctx) → { dur, update(t) }: standalone playback of one take, t = 0 is the take's t0 (open it with the ?m=<module> query parameter)
import * as THREE from 'three';
import * as L from './layout.js';
import { makeZones, makeLight } from './world.js';

const nrm = x => x.toLowerCase().replace(/[^a-z0-9']/g, '');
const Wi = (txt, line) => { for (let i = L.LINE(line); i < L.WORDS.length && L.WORDS[i].line === 'l' + line; i++) if (nrm(L.WORDS[i].w) === nrm(txt)) return i; return -1; };
export const Tw = (txt, line = 1) => { for (const x of [].concat(txt)) { const i = Wi(x, line); if (i >= 0) return L.T(i); } return L.TL_(line); };
export const TL = n => L.TL_(n), TLE = n => L.TLE(n);
export const STATES_ALL = ['spring', 'dawn', 'night', 'summer', 'autumn', 'snight', 'frost'];

export async function shared(ctx) {
  if (ctx._S) return ctx._S;
  const sky = await (await import('../world/sky_simple.js')).build(ctx, { state: 'spring' });
  for (const s of STATES_ALL) { ctx.setState(s, false, true); sky.set(s); sky.bake(s); }                    // bake each state's environment light (ctx.envs[state])
  ctx.setState('spring', false, true); sky.set('spring');
  const hemi = new THREE.HemisphereLight(0xf0e9df, 0xb39a80, .68); ctx.scene.add(hemi);                      // warm fill light for the shadows
  const zones = makeZones(ctx, { sky }), setLight = makeLight(ctx, { sky });
  const DUOM = (ctx.Q.get('ph') || '').split(',').includes('duo') ? null : await ctx.optional('cast/' + (ctx.Q.get('cast') || 'duo')), cast = DUOM ? await DUOM.build(ctx) : null;   // ?ph=duo disables the cast; ?cast=<name> loads cast/<name> instead of the default 'duo' (e.g. a frozen copy while the puppets are being edited)
  return ctx._S = { sky, zones, setLight, hemi, cast, DUO: DUOM ? DUOM.DUO : null };
}

// standalone demo of a take: plays take.build(ctx, S) starting at its t0
export async function takeDemo(ctx, build) { const S = await shared(ctx), tk = await build(ctx, S);
  return { dur: tk.t1 - tk.t0, camAt: t => tk.camAt(t + tk.t0), update(ts, tc = ts) { tk.update(ts + tk.t0, tc + tk.t0); } }; }
