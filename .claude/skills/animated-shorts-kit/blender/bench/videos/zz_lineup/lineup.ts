// zz_lineup (QA bench, scratch): REMOTION_LINEUP="id1,id2,..." (blend ids without 'blend/'), REMOTION_LINEUP_PLACE (default
// reel_airfield), REMOTION_ZZ_TOD (default day). Models stand in a grid on the place's open foreground; one id = hero close-up.
import ASSETS from '../../../../library/assets/ASSETS.json';
import PLACES from '../../../../library/environments/places.json';
export const PLACE_NAME = process.env.REMOTION_LINEUP_PLACE || 'reel_airfield';
const P0 = (PLACES as any)[PLACE_NAME].p as number[];
const SIZE: Record<string, number[]> = Object.fromEntries((ASSETS as any).assets.map((a: any) => [a.name ?? 'blend/' + a.id, a.size]));
// REMOTION_LINEUP_SPEC = a made-model spec JSON (plan.py made_spec output, with 'size'): shows that model instead
const SPEC = process.env.REMOTION_LINEUP_SPEC ? JSON.parse(process.env.REMOTION_LINEUP_SPEC) : null;   // the JSON text itself
if (SPEC) SIZE['made/' + SPEC.id] = SPEC.size;
export const IDS = SPEC ? ['made/' + SPEC.id] : (process.env.REMOTION_LINEUP || 'loco_440_teal').split(',').map((s) => s.trim()).filter(Boolean).map((s) => s.startsWith('blend/') ? s : 'blend/' + s);
const cols = Math.min(3, IDS.length), rows = Math.ceil(IDS.length / cols);
const cell = Math.max(2, ...IDS.map((n) => Math.max((SIZE[n] ?? [2, 2, 2])[0], (SIZE[n] ?? [2, 2, 2])[2]))) * 1.25;
const POSE = process.env.REMOTION_LINEUP_POSE ? JSON.parse(process.env.REMOTION_LINEUP_POSE) : undefined;   // parts pose (Model.tsx Pose), keyframes in frames
export const ITEMS = IDS.map((name, i) => ({name, pose: POSE, spec: SPEC ?? undefined, p: [P0[0] + ((i % cols) - (cols - 1) / 2) * cell, 0, P0[2] + 4 - Math.floor(i / cols) * cell] as [number, number, number], ry: Number(process.env.REMOTION_LINEUP_RY ?? -0.5)}));
// REMOTION_LINEUP_PERSON = a cast id (e.g. 'youngman'): that character stands beside the first model (mini scene: real
// size next to a person on the ground); REMOTION_LINEUP_PERSON_AT = "dx,dz" metres from the model's centre (default "-1,1.6")
const PAT = (process.env.REMOTION_LINEUP_PERSON_AT || '-1,1.6').split(',').map(Number);
export const PERSON = process.env.REMOTION_LINEUP_PERSON ? {who: process.env.REMOTION_LINEUP_PERSON, p: [ITEMS[0].p[0] + PAT[0], 0, ITEMS[0].p[2] + PAT[1]] as [number, number, number]} : null;
const H = Math.max(1, ...IDS.map((n) => (SIZE[n] ?? [2, 2, 2])[1]));
const W = Math.max(1, ...IDS.map((n) => (SIZE[n] ?? [2, 2, 2])[0]));
export const FRAME: [[number, number, number], [number, number, number]] = [[P0[0], H / 2, P0[2] + 4 - (rows - 1) * cell / 2], [((cols - 1) * cell + W) / 2, H / 2, ((rows - 1) * cell + W) / 2]];
