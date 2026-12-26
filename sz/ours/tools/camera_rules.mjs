// camera_rules.mjs: does the camera go with the action? Read from the rows of stagecheck.mjs (one per sampled frame), nothing is drawn. Owner, 26 Dec 2026, on the carrom reel: "the camera is not
// moving too much … everyone is together in one frame only, so no camera is needed". Measured there: the camera travelled 26 m, as fast as the reference reels, but always looked the same way (37 degrees
// from its leftmost to its rightmost view), and the struck pieces flew through a waiting picture. So speed is not asked here; three things are:
//   turned   degrees between the views of one place (the smallest arc that holds 95 % of them): under SIDES the film is watched from one theatre seat
//   all_in   share of the time in which everybody who is there stands in the picture (places with three people or more): over ALL_IN nobody needs a camera
//   follow   for every line whose row in camera.json names what the camera follows: is it in the picture the whole way, and does the picture go along with it (it would have crossed
//            the frame, had the camera stayed where it was)
//   turning  degrees a second: over JERK the picture tears (a big move needs time; camera_ride.js gives it)
//   flights  small things that fly (faster than FLY m/s, in nobody's hand) and were not followed
// HINTS, never a gate (owner, the same day: "no compulsory everything like camera and all there should be creativity"): a quiet view with a reason is as good as a flight. The director's eye judges the film.
export const SIDES = 60, ALL_IN = .5, SEEN = .8, GOES = .6, CROSS = .35, FLY = 1.5, JERK = 180;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); }, r2 = v => Math.round(v * 100) / 100;
// where a point stands in the picture of a camera row [x, y, z, look x, y, z, fov]: -1 … 1 across and up, null behind it
export function onScreen(cam, p, aspect = 9 / 16) { const f = unit(cam.slice(3, 6)), r = unit(cross(f, [0, 1, 0])), u = cross(r, f), d = sub(p, cam), z = dot(d, f); if (z < .02) return null;
  const k = Math.tan(cam[6] * Math.PI / 360); return [dot(d, r) / (z * k * aspect), dot(d, u) / (z * k)]; }
export function arc(deg) { const a = deg.map(v => ((v % 360) + 360) % 360).sort((x, y) => x - y), n = a.length, m = Math.max(1, Math.ceil(n * .95)); if (n < 2) return 0; let best = 360;
  for (let i = 0; i < n; i++) best = Math.min(best, (a[(i + m - 1) % n] - a[i] + 360) % 360); return best; }
// one thing over a run of frames: seen = share of them in the picture, still = how far it would have gone over a picture that stays, moved = how far it went over the film's picture
export function followed(cams, pts) { const go = P => { const o = P.find(Boolean); return o ? Math.max(...P.map(q => q ? Math.min(2, Math.hypot((q[0] - o[0]) / 2, (q[1] - o[1]) / 2)) : 2)) : 2; };
  const own = pts.map((p, i) => onScreen(cams[i], p)), still = go(pts.map(p => onScreen(cams[0], p))), moved = go(own), seen = own.filter(q => q && Math.abs(q[0]) <= .98 && Math.abs(q[1]) <= .98).length / pts.length;
  return { seen: r2(seen), still: r2(still), moved: r2(moved), ok: seen >= SEEN && still >= CROSS && moved <= GOES * still }; }
// d: { rows, figs, items, place, words: [[t0, t1, line id]], plan, dt }
export function cameraReport(d) {
  const { rows, figs, items, plan } = d, place = d.place || rows.map(() => 0), warn = [], places = [], lines = [], flights = [], names = [...figs, ...items];
  const posOf = (r, i) => i < figs.length ? (r.F[i]?.ex ? r.F[i].pel : null) : (r.I[i - figs.length]?.v ? r.I[i - figs.length].c : null);
  for (const p of [...new Set(place)]) { const R = rows.filter((_, k) => place[k] === p), t = r2(R[0].t), crowd = R.filter(r => r.F.filter(f => f.ex).length >= 3);
    const o = { from: t, secs: r2(R.length * d.dt), turned: Math.round(arc(R.map(r => Math.atan2(r.cam[3], r.cam[5]) * 180 / Math.PI))), all_in: crowd.length ? r2(crowd.filter(r => r.F.every(f => !f.ex || (f.inF && !f.occ))).length / R.length) : null };
    places.push(o); if (o.secs < 6) continue;
    if (o.turned < SIDES) warn.push({ rule: 'camera-one-side', t, who: 'camera', msg: `every view of this place lies within ${o.turned} degrees (under ${SIDES}): the film is watched from one seat; give the beats places of their own round the action (lib/camera_ride.js, side)` });
    if (o.all_in > ALL_IN) warn.push({ rule: 'camera-all-in-one', t, who: 'camera', msg: `everybody is in the picture for ${Math.round(o.all_in * 100)} % of this place (over ${ALL_IN * 100} %): place the people round the room where they would really be, and go to the one who acts` }); }
  const look = r => unit(r.cam.slice(3, 6)); let fast = null;
  for (let k = 1; k < rows.length; k++) { const c = dot(look(rows[k]), look(rows[k - 1])), w = Math.acos(Math.max(-1, Math.min(1, c))) * 180 / Math.PI / d.dt; if (place[k] === place[k - 1] && !d.cutAt?.[k] && w > JERK && w > (fast?.w ?? 0)) fast = { w, t: r2(rows[k].t) }; }
  if (fast) warn.push({ rule: 'camera-jerk', t: fast.t, who: 'camera', msg: `the camera turns ${Math.round(fast.w)} degrees a second (over ${JERK} the picture tears): begin the turn earlier or give it more time` });
  const planned = [];
  for (const L of plan?.lines || []) { if (!L.follow) continue; const w = (d.words || []).filter(x => x[2] === L.line); if (!w.length) continue;
    const nm = String(L.follow).toLowerCase(), i = names.findIndex(n => n.toLowerCase().includes(nm)), K = rows.map((r, k) => k).filter(k => rows[k].t >= w[0][0] - 1e-6 && rows[k].t <= w[w.length - 1][1] + .6), there = K.filter(k => i >= 0 && posOf(rows[k], i));
    // only while it is on its way: what the camera does before it leaves and after it has come to rest is free
    const goes = there.filter((k, j) => j && Math.hypot(...sub(posOf(rows[k], i), posOf(rows[there[j - 1]], i))) / (rows[k].t - rows[there[j - 1]].t) > .15), on = goes.length > 1 ? there.filter(k => k >= goes[0] - 1 && k <= goes[goes.length - 1]) : there;
    if (i < 0 || on.length < 3) { warn.push({ rule: 'camera-not-followed', t: r2(w[0][0]), who: L.line, msg: `camera.json follows "${L.follow}" on ${L.line}: nothing of that name is there on these words` }); continue; }
    const f = followed(on.map(k => rows[k].cam), on.map(k => posOf(rows[k], i))); lines.push({ line: L.line, follow: names[i], ...f }); planned.push([names[i], rows[on[0]].t, rows[on[on.length - 1]].t]);
    if (!f.ok) warn.push({ rule: 'camera-not-followed', t: r2(w[0][0]), who: L.line, msg: f.still < CROSS ? `"${names[i]}" hardly moves on ${L.line} (${Math.round(f.still * 100)} % of the frame): there is nothing to follow; let the camera go to what really travels`
      : `the camera does not go with "${names[i]}" on ${L.line}: in the picture ${Math.round(f.seen * 100)} % of the way, and it crosses ${Math.round(f.moved * 100)} % of the frame instead of being kept in it (lib/camera_ride.js, on)` }); }
  items.forEach((nm, i) => { let a = -1; const end = k => { if (a >= 0 && (k - a) * d.dt >= .15) { const K = Array.from({ length: k - a + 1 }, (_, j) => a - 1 + j).filter(j => j >= 0 && rows[j]?.I[i].c), f = followed(K.map(j => rows[j].cam), K.map(j => rows[j].I[i].c));
      if (f.still >= CROSS) { flights.push({ what: nm, t0: r2(rows[K[0]].t), t1: r2(rows[K[K.length - 1]].t), ...f }); if (!f.ok && !planned.some(([n, x, y]) => n === nm && rows[a].t >= x - .1 && rows[a].t <= y + .1))
        warn.push({ rule: 'camera-not-followed', t: r2(rows[a].t), who: nm, msg: `"${nm}" flies (${r2(rows[K[0]].t)}-${r2(rows[K[K.length - 1]].t)} s) and the camera does not go with it: show where it goes, all the way to where it lands` }); } } a = -1; };
    rows.forEach((r, k) => { const I = r.I[i], P = k && rows[k - 1].I[i], held = I.hd != null && I.hd <= .15, v = P && I.v && P.v && I.c && P.c && place[k] === place[k - 1] ? Math.hypot(...sub(I.c, P.c)) / d.dt : 0;
      if (v > FLY && !held && I.d < 1.2) { if (a < 0) a = k; } else end(k - 1); }); end(rows.length - 1); });
  return { places, lines, flights, warn };
}
