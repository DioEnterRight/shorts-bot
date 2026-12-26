#!/usr/bin/env node
// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// Gate: the look targets come first. Run before the cast step and before any animatic:
//   node tools/gate.mjs <slug>
// Passes only when episodes/<slug>/STATUS.md has a line "Style anchor: <path> (approved …)"
// and that file exists, refs/REVIEW.md lists the targets and says "Character check: pass". Exit 1 with what is missing.
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const slug = process.argv[2];
if (!slug) { console.error('usage: node tools/gate.mjs <slug>'); process.exit(2); }
const ep = path.join('episodes', slug);
const missing = [];
let status = '';
try { status = readFileSync(path.join(ep, 'STATUS.md'), 'utf8'); } catch { missing.push(`${ep}/STATUS.md does not exist`); }
const m = /^[-*\s]*Style anchor:\s*(\S+)[^\n]*approved/im.exec(status);
if (!m) missing.push('no "Style anchor: <path> (approved <date>)" line in STATUS.md: run Step 1 (look targets) and let the user approve one anchor');
else if (!existsSync(m[1]) && !existsSync(path.join(ep, m[1]))) missing.push(`the style anchor file ${m[1]} does not exist`);
const review = path.join(ep, 'refs', 'REVIEW.md');
if (!existsSync(review)) missing.push(`${review} is missing (every target listed with what to take from it)`);
if (existsSync(review)) {
  const rv = readFileSync(review, 'utf8');
  if (!/^[-*\s]*Character check:\s*pass/im.test(rv)) missing.push('no "Character check: pass" line in refs/REVIEW.md: every character in the anchor and the cast sheets must read like look_pack/char_01_hero.jpg (flat 2D puppet, ink outline, round white head, thin black limbs; no 3D clay or egg bodies). Regenerate the failing images first');
}
const route = /^[-*\s]*Look targets route:\s*(.+)$/im.exec(status);
if (!route) missing.push('no "Look targets route: A manual | B API | C other | none (pack only, paint-overs skipped)" line in STATUS.md');
if (missing.length) { console.log('GATE: closed. Step 1 (look targets) is not done:\n- ' + missing.join('\n- ')); process.exit(1); }
console.log(`GATE: open. Style anchor ${m[1]}; route: ${route[1].trim()}`);
if (/none/i.test(route[1])) console.log('Reminder: no image tool was used. Tell the user that paint-overs are skipped and the build will be less faithful to the look.');
