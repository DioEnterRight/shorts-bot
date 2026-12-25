// tools/hand_rules.mjs (Cons & Coins): is this hand holding the thing the way a person does? The verdict from numbers alone: no browser, so the tests run offline.
// tools/hand_measure.mjs reads the numbers out of a film; this file holds the limits and says what is wrong in plain words.
//   node sz/ours/tools/hand_rules.mjs measured.json [...]      prints one line per grip, exit 1 when any grip fails
// One measured grip: { t, who, hand, part, kind, hold, gap_mm, body_mm, thick_mm, wrap_deg, axis_deg, wrist_deg, along, poke, sides, spacing_mm? }
//   gap_mm     palm centre to the nearest point of the handle (the drawn fist is about 5 cm thick, so the handle lies inside it up to 2.6 cm)
//   body_mm    palm centre to the nearest point of the rest of the prop (its body), negative inside it
//   thick_mm   how thick the handle is where the hand closes · wrap_deg  how far round it the rig's fingers and thumb reach
//   axis_deg   angle between the handle and the tunnel of the fist (0 = the handle runs through the fist, 90 = it lies along the fingers)
//   wrist_deg  bend between forearm and hand
//   along      where on the handle: a bail 0 = its middle at the top, 1 = its foot; a shaft 0 = the free end, 1 = where the body starts
//   poke       share of the handle inside the fist's outline that is drawn in front of the fist (the wire showing through the hand)
//   sides      on how many sides of the fist the handle comes out in the picture (0-2)
//   spacing_mm between the two palms of a two-hand hold
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const LIMITS = { gap_mm: 26, body_mm: 16, thick_mm: 70, wrap_deg: 200, axis_deg: 40, wrist_deg: 62, along: { bail: .45, strap: .45, shaft: 1 }, poke: .08, spacing_mm: [55, 150] };
const CLOSED = new Set(['fist', 'grip']);

export function judgeGrip(g, L = LIMITS) {
  const bad = [], say = (rule, what) => bad.push({ rule, what });
  if (!CLOSED.has(g.kind)) say('open', `the hand is ${g.kind}, not closed round the ${g.part}`);
  if (g.gap_mm > L.gap_mm) say('gap', `${Math.round(g.gap_mm)} mm between the palm and the ${g.part} (${L.gap_mm} at most)`);
  if (g.body_mm != null && g.body_mm < L.body_mm) say('sink', `the fist is in the body of the prop: ${Math.round(g.body_mm)} mm from its surface (${L.body_mm} at least)`);
  if (g.thick_mm > L.thick_mm || g.wrap_deg < L.wrap_deg) say('wrap', `the fingers reach ${Math.round(g.wrap_deg)} deg round a ${Math.round(g.thick_mm)} mm handle (${L.wrap_deg} at least, ${L.thick_mm} mm at most)`);
  if (g.axis_deg > L.axis_deg) say('axis', `the ${g.part} runs ${Math.round(g.axis_deg)} deg across the fist (${L.axis_deg} at most)`);
  if (g.wrist_deg > L.wrist_deg) say('wrist', `the wrist is bent ${Math.round(g.wrist_deg)} deg (${L.wrist_deg} at most)`);
  const far = L.along[g.hold] ?? L.along.bail; if (g.along > far || g.along < 0) say('place', `held at ${g.along.toFixed(2)} of the ${g.hold || 'bail'} (0-${far}): not where a person takes it`);
  if (g.poke > L.poke) say('poke', `${Math.round(g.poke * 100)} % of the ${g.part} inside the fist is drawn in front of it`);
  if (g.sides === 0) say('hidden', `the ${g.part} does not come out of the fist on any side: the prop looks unheld`);
  if (g.spacing_mm != null && (g.spacing_mm < L.spacing_mm[0] || g.spacing_mm > L.spacing_mm[1])) say('spacing', `the two hands are ${Math.round(g.spacing_mm)} mm apart (${L.spacing_mm.join('-')})`);
  return { ok: !bad.length, bad };
}
export function judge(file) {
  const rows = file.grips.map(g => ({ ...g, ...judgeGrip(g) })), missing = (file.missing || []).map(m => ({ ...m, ok: false, bad: [{ rule: 'no-hand', what: `no hand within reach of the ${m.part}` }] }));
  const all = [...rows, ...missing].sort((a, b) => a.t - b.t); return { ok: all.length > 0 && all.every(r => r.ok), rows: all };
}
export const line = r => `${r.ok ? 'ok  ' : 'FAIL'} ${r.t.toFixed(2)} s ${r.who || ''} ${r.hand || '-'} on ${r.part}: ` + (r.ok ? `gap ${Math.round(r.gap_mm)} mm, wrap ${Math.round(r.wrap_deg)} deg, wrist ${Math.round(r.wrist_deg)} deg, at ${r.along.toFixed(2)}` : r.bad.map(b => `${b.rule}: ${b.what}`).join(' | '));

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const files = process.argv.slice(2); if (!files.length) { console.error('usage: hand_rules.mjs measured.json [...]'); process.exit(2); }
  let bad = 0; for (const f of files) { const v = judge(JSON.parse(readFileSync(f, 'utf8'))); v.rows.forEach(r => console.log(line(r))); console.log(`HAND MEASURE: ${v.ok ? 'pass' : 'FAIL'} ${f}`); bad |= !v.ok; }
  process.exit(bad ? 1 : 0);
}
