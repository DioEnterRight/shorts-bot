#!/usr/bin/env node
// tests/bat_fixture/ball.mjs (Cons & Coins): the ball is never inside or behind the bat. No browser. From the workspace root (sz/ws), on an episode that has the module:
//   node ../ours/tests/bat_fixture/ball.mjs episodes/<slug> [--plant]     --plant sends the ball away too slowly, so that the blade runs through it: that must fail
// Every quarter frame round the hit: where the ball is beside the blade, its middle must be at least its radius in front of the face. The swing may not jump either: the blade turns at most 1.5 times as far in the frame after the hit as in the one before.
import path from 'node:path'; import { pathToFileURL } from 'node:url';
const EP = path.resolve(process.argv[2]), im = f => import(pathToFileURL(path.join(EP, f)).href), PL = await im('props/cricket_bat_play.js'), { DIM } = await im('props/cricket_bat.js'), R6 = await im('cast/figure.js'), { CRICKET_KID } = await im('cast/in_cricket.js');
const G = { ...R6.G0, ...CRICKET_KID.G }, F = 1 / 30, K = { tap: [90 * F, 104 * F], lift: 112 * F, top: 127 * F, act: 136 * F, hit: 142 * F, thru: 151 * F }, bat = t => PL.batting(G, t, K, {}), hit = bat(0).hit, plant = process.argv.includes('--plant');
const ball = PL.flight(K.hit, hit, plant ? [7.5, 1.9, .4] : PL.AWAY), bad = []; let near = 0, least = 9;
for (let i = -24; i <= 36; i++) { const t = K.hit + i * F / 4, b = bat(t).bat, d = ball(t).clone().sub(b.end), along = d.dot(b.dir), front = d.dot(b.face) - DIM.front, side = Math.sqrt(Math.max(0, d.lengthSq() - along ** 2 - d.dot(b.face) ** 2));
  if (along < DIM.handle || along > DIM.len + DIM.ball || side > DIM.w / 2 + DIM.ball) continue; near++; least = Math.min(least, front); if (front < DIM.ball - .004) bad.push(`frame ${(142 + i / 4).toFixed(2)}: the ball's middle is ${(front * 1000).toFixed(0)} mm in front of the face, its radius is ${DIM.ball * 1000}`); }
const turn = (a, b) => bat(a).bat.dir.angleTo(bat(b).bat.dir) * 180 / Math.PI, before = turn(K.hit - F, K.hit), after = turn(K.hit, K.hit + F); if (after > 1.5 * before) bad.push(`the swing jumps at the hit: ${before.toFixed(0)} degrees in the frame before, ${after.toFixed(0)} in the one after`);
if (!near) bad.push('the ball never comes near the bat');
console.log(JSON.stringify({ ok: !bad.length, near, least_mm: +(least * 1000).toFixed(1), turn_before: +before.toFixed(1), turn_after: +after.toFixed(1), lines: bad.slice(0, 6) })); process.exit(bad.length ? 1 : 0);
