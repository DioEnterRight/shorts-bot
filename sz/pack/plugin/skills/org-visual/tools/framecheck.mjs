#!/usr/bin/env node
// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// tools/framecheck.mjs (1.2): framing check without a render, run from the workspace root:
//   node tools/framecheck.mjs episodes/<slug>/index.html [--q "s=.5"]
// For every word of the timeline (mid-word; every 0.25 s without one) it projects each KEY subject of the film (whoever plays the verb) through camAt(t) and checks
// (references/camera.md §6): inside 10–90 % of the width, head not cut, head at most ~18 % of the frame height (after the first second), face out of the caption band
// (62–76 %), not seen from behind (needs face). At 60 fps it measures the film's contacts (hand ↔ handle ≤ 1 cm, tool head ↔ contact ≤ 5 mm on impact frames) and the slide
// of supporting feet (≤ 2 mm per 1/60 s). Exit 1 on any FAIL. Nothing is rendered: it takes seconds.
// The film's api (the object film.js build returns) needs subjects(t) and, for tools, contacts(t):
//   subjects(t) { this.update(t, t); return [{ name: 'boss', head: boss.J.Hc, feet: bossPos, key: t > T(12) && t < T(20), face: boss.J.F, plant: { L: footL or null, R: footR or null } }]; }
//   contacts(t) { this.update(t, t); return [{ name: 'hand R ↔ handle', a: boss.J.paR, b: r.grips[1], max: .01 }, …impact ? { name: 'head ↔ spike', a: r.face, b: spikeTop, max: .005 } : []]; }
//   (update(t) first, so the rig joints J are those of time t; J.Hc = head centre, J.F = body forward, J.paL / J.paR = palm centres. plant = the S.feet points with no lift.)
//   Worked example: engine/examples/golden-spike/film.js.
// Same check: node tools/render.mjs <page> --q "s=.5" --framecheck. The camera check (--camcheck) is separate and still needed.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const a = process.argv.slice(2);
if (!a[0] || a[0].startsWith('--')) { console.error('usage: node tools/framecheck.mjs episodes/<slug>/index.html [--q "s=.5"]'); process.exit(2); }
const q = a.includes('--q') ? a[a.indexOf('--q') + 1] : 's=.5';
const r = spawnSync('node', [path.join(path.dirname(fileURLToPath(import.meta.url)), 'render.mjs'), a[0], '--q', q, '--framecheck'], { stdio: 'inherit' });
process.exit(r.status ?? 1);
