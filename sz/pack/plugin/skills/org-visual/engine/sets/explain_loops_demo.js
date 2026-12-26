// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/explain_loops_demo.js: viewer for sets/explain_loops.js (?m=sets/explain_loops_demo, t = view number; the fraction of t = progress inside the view, × 3 s for the wheel).
// Builds the pack portal, the natural massif (sets/alpine_massif.js), the valley (sets/alpine_valley.js) and the far peaks (sets/alpine_peaks.js), then the explainer, in the valley's winter day (V.setLight('day', 0):
// pack state day + world/skies.js snow_day). Views (view i for t in [i, i + 1)):
//   0 wide side drone on both lines · 1 board "2.2 %" (rises over 1.4 s) · 2 wheel on the steep grade (spins, sparks, slides back) · 3 x-ray of the corkscrew loop close
//   · 4 the same wide view while the lines draw (k = .55) · 5 board "4.5 %" · 6 wheel on the gentle grade (grips, rolls uphill) · 7 drone from the south-west
// Options: ?peaks=0 without the distant peaks (sets/alpine_peaks.js) · ?view=<name> pins one view (then the fraction of t is the progress) · ?st=night uses the valley's moonlit night instead of the day.

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export async function demo(ctx) {
  const Q = ctx.Q, E = await (await import('./explain_loops.js')).build(ctx), V = E.V, A = E.anchors, C = E.cams, SH = E.shadows;
  // distant terraced peaks on the south and east horizons (they replace the far ring of the portal there); ?peaks=0 = without them (like the original demo)
  if (Q.get('peaks') !== '0') { const PK = await ctx.optional('sets/alpine_peaks'); if (PK && E.W) await PK.build(ctx, { W: E.W }); }
  const night = Q.get('st') === 'night';
  if (V) V.setLight(night ? 'moon' : 'day', 0);
  window.EXPLAIN = E;
  if (Q.get('log') === '1') console.log('cams ' + JSON.stringify(Object.fromEntries(Object.entries(C).map(([k, c]) => [k, c.map(x => +x.toFixed(2))]))));
  const LW = { k: 1, minAng: .0026 }, LN = { k: 1, minAng: .0017 }, L0 = { k: 0 }, rise = f => clamp(f * 3 / 1.4);
  const VIEWS = [
    { name: 'wide', c: C.wide, lines: LW, signs: 1, sh: SH.wide },
    { name: 'newSign', c: C.newSign, lines: LN, signs: rise, sh: SH.near(A.newSign) },
    { name: 'wheelSlip', c: C.wheelSlip, lines: L0, signs: 0, wheel: { slope: E.grade.old }, sh: SH.near(A.wheel) },
    { name: 'loop', c: C.loop, lines: LN, signs: 1, sh: SH.loop },
    { name: 'drawing', c: C.wide, lines: { ...LW, k: .55 }, signs: 1, sh: SH.wide },
    { name: 'oldSign', c: C.oldSign, lines: LN, signs: rise, sh: SH.near(A.oldSign) },
    { name: 'wheel', c: C.wheel, lines: L0, signs: 0, wheel: { slope: E.grade.neu }, sh: SH.near(A.wheel) },
    { name: 'drone', c: C.drone, lines: LW, signs: 1, sh: SH.wide },
  ];
  const pin = VIEWS.findIndex(v => v.name === Q.get('view'));
  let cur = -1;
  return { dur: VIEWS.length, E, update(t) {
      const i = pin >= 0 ? pin : Math.max(0, Math.min(VIEWS.length - 1, Math.floor(t + 1e-6))), v = VIEWS[i], f = clamp(t - Math.floor(t + 1e-6));
      if (i !== cur) { cur = i; ctx.setShadow(v.sh); }
      ctx.setCam(v.c.slice(0, 3), v.c.slice(3, 6), v.c[6]); ctx.setFocus(30, { max: 0 });
      E.set({ lines: v.lines, signs: typeof v.signs === 'function' ? v.signs(f) : v.signs, wheel: v.wheel ? { ...v.wheel, prog: f } : { k: 0 } }); } };
}
