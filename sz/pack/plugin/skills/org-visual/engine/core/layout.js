// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// core/layout.js: world contract, light states and time.
// Exports: world constants (GAUGE, TRACK_Z, RAIL_TOP, ZONES, CAM0), post-look presets (POST_*), STATES (light states, format below), SUN_DIR, the timeline helpers
// (WORDS, VO_DUR, NLINES, T, T1, LINE, TL_, TLE, FPS, DUR) and the palette PAL. Importing it fetches timeline.json (word timing of the voice-over) with a top-level await.
// World: track axis = X (the locomotive faces +X), Y up, Z across. Hero track z = 0, second track z = -4.5. Unit = meter.
// Look: clean 3D with real proportions, PBR materials, hard sun, large saturated color areas.
import * as THREE from 'three';
const D = (x, y, z) => new THREE.Vector3(x, y, z).normalize();

export const GAUGE = 1.435, TRACK_Z = [0, -4.5];   // gauge, track center lines (z)
export const RAIL_TOP = .30;   // rail head above the terrain plane (ballast .12 + sleeper .16 + rail; wheels stand on RAIL_TOP)
export const ZONES = { yard: [0, 0], studio: [0, 0] };
export const CAM0 = { pos: [12.9, 4.42, 5.6], look: [2.63, 3.36, 1.77], fov: 64 };   // main camera of shot 0: locomotive from the front left three-quarter view, horizon at 43 % of the frame height

// ── light states ──────────────────────────────────────────────────────────────────────────────────────────────────────
// STATES[name] = { sun: unit vector TO the sun, col: sun color (linear rgb), I: sun intensity, env: sky-light strength, fog: [color (sRGB hex), density per m, optional sun-side color],
//   night / lamps: 0-1 lit windows / lamps, sky: [zenith, horizon, ground] colors, clouds: 0-1 cover, post: look overrides (core/post.js parameters; arrays = colors),
//   shadow: shadow-map framing { half, cx, cz, dist?, near, far, bias, normalBias }, puppet: { key, amb } colors for puppet cards, tint?: color multiplier for puppet cards, label: description }.
export const POST_YARD = { aoRad: .9, aoStr: .95, bloom: .42, rays: 0, fogH: .012, fogY: 0, fogMax: .34, sat: 1.44, contrast: .80, sharp: .5, expo: 1.0, split: .85, vig: .2, cs: 0,
  fogInt: 0, uwDen: 0, caust: 0,   // 1.1.1: reset the sea-only post fields (library sea states set them), so a pack state after a sea state is clean
  shTint: [.84, .92, 1.16], hiTint: [1.09, 1.0, .88] };   // shadows toward blue-violet, highlights toward gold (morning backlight)
export const SH_YARD = { half: 34, cx: -4, cz: 0, near: 10, far: 210, bias: -.00025, normalBias: .03 };
export const STATES = {
  studio: { sun: D(-0.55, 0.72, 0.42), col: [1.0, 0.95, 0.86], I: 3.1, env: 0.95, fog: ['#d8d2c8', 0.0], night: 0, lamps: 0, sky: ['#f4f1ec', '#d9d3c8', '#cfc8bc'], clouds: 0, label: 'studio: neutral light for asset sheets' },
  yard: { sun: D(-0.405, 0.30, 0.914), col: [1.0, 0.82, 0.58], I: 8.2, env: 0.50, fog: ['#e6e2ea', 0.0013], night: 0, lamps: 0, sky: ['#6f8fd6', '#ffd9a8', '#3a3340'], clouds: 0.15, post: POST_YARD, shadow: SH_YARD,
    puppet: { key: [1.0, .94, .86], amb: [.74, .78, .98] }, label: 'depot morning: low warm sun from the left outside the frame, long shadows' },
};
// ── track over three hills (world origin of the track at z = 3000): the camera stands on the +Z side and looks toward -Z and +X ──
export const POST_SUMMER = { ...POST_YARD, fogH: .006, fogMax: .36, sat: 1.42, contrast: .80, cs: .3, shTint: [.90, .96, 1.12], hiTint: [1.05, 1.0, .93] };
export const POST_GREY = { ...POST_YARD, bloom: .34, fogH: .006, fogMax: .72, sat: 1.36, contrast: .68, expo: 1.1, vig: .24, shTint: [.94, .97, 1.06], hiTint: [1.0, 1.0, 1.0] };
export const POST_DRIZZLE = { ...POST_YARD, bloom: .5, fogH: .008, fogMax: .80, sat: 1.34, contrast: .70, expo: 1.08, vig: .3, shTint: [.90, .96, 1.10], hiTint: [.98, 1.0, 1.03] };
export const SH_LINE = { half: 60, cx: 450, cz: 3000, near: 10, far: 210, bias: -.00025, normalBias: .03 };
Object.assign(STATES, {
  summer: { sun: D(-0.30, 1.0, -0.55), col: [1.0, 0.95, 0.86], I: 6.8, env: 0.72, fog: ['#cfe2f5', 0.0013], night: 0, lamps: 0, sky: ['#2f6fd0', '#bfe0ff', '#3a4a40'], clouds: 0.4, post: POST_SUMMER, shadow: SH_LINE,
    puppet: { key: [1.0, .96, .90], amb: [.80, .86, 1.0] }, label: 'line in summer: clear day, high sun from front-left, shadows toward the camera, blue sky' },
  grey: { sun: D(0.92, 0.36, 0.12), col: [1.0, 0.96, 0.90], I: 2.0, env: 1.75, fog: ['#c3cad3', 0.0018], night: 0, lamps: 0, sky: ['#aab2bc', '#d9dde2', '#4a4c50'], clouds: 0.9, post: POST_GREY, shadow: SH_LINE,
    puppet: { key: [.94, .95, .97], amb: [.84, .87, .92] }, label: 'line, grey autumn morning: overcast, soft low-contrast light, cool haze' },
  drizzle: { sun: D(0.40, 0.85, 0.25), col: [0.86, 0.90, 1.0], I: 1.3, env: 1.55, fog: ['#a6b1be', 0.0035], night: 0, lamps: 1, sky: ['#5a6676', '#b9c2cc', '#3a3e44'], clouds: 1, post: POST_DRIZZLE, shadow: SH_LINE,
    puppet: { key: [.82, .86, .92], amb: [.72, .76, .84] }, label: 'line in drizzle: darker, wet, denser haze, light from above' },
});
// ── kitchen (world origin of the kitchen at z = -3000; the room runs along +X, the window is in the +X wall). The kitchen set switches its shadow and floor reflection on ──
export const POST_KITCHEN = { ...POST_YARD, aoRad: .7, aoStr: 1.0, bloom: .42, fogH: 0, fogMax: 0, sat: 1.2, contrast: .5, expo: 1.0, vig: .16, cs: 0, shTint: [.97, .99, 1.04], hiTint: [1.02, 1.0, .97] };
export const SH_KITCHEN = { half: 5, cx: -1.25, cz: -3000, near: 103, far: 117, bias: -.0004, normalBias: .008 };
Object.assign(STATES, {
  kitchen: { sun: D(0.892, 0.423, 0.16), col: [1.0, 0.92, 0.78], I: 16, env: 1.15, fog: ['#fff3dc', 0.0], night: 0, lamps: 0, sky: ['#bcd8ff', '#fff3dc', '#e8dcc0'], clouds: 0, post: POST_KITCHEN, shadow: SH_KITCHEN,
    puppet: { key: [1.0, .96, .88], amb: [.86, .86, .90] }, label: 'kitchen interior: sun through a window toward the camera, a slanted sun band on a glossy floor' },
});
// ── hill track: the camera looks along the track toward +X. Low sun (about 30° above the horizon) from the left and slightly behind the camera: the front of the approaching locomotive and the hero's face are lit, shadows fall right and back ──
export const POST_HILL = { ...POST_SUMMER, sat: 1.24, contrast: .95, bloom: .26, expo: .9,   /* exposure below 1: a curve above 1 pushed bright areas to white ("blown out"); the scene fine-tunes exposure per shot (expoAt) */ fogH: .004, fogMax: .2, vig: .3, cs: .5, farL: 3800, farP: 1.6, farH: .0022, farA: 5200 };   // world v3: weak near haze, the distance is handled by the far haze farL / farP / farH / farA (core/post.js)
Object.assign(STATES, { hill: { ...STATES.summer, sun: D(-0.70, 0.48, 0.52), col: [1.0, 0.92, 0.78], I: 8.4, env: 0.58,   /* lower warm sun (about 30°) with a strong key and weaker ambient light = long shadows and depth */ post: POST_HILL, fog: ['#cfe2f5', 0.0005],
  label: 'hill line, sunny morning: sun from the left, slightly behind the camera' } });
// golden hour: low orange sun from the front right (the camera looks along the track toward +X or from the +Z side), long shadows, warm haze
export const POST_GOLD = { ...POST_HILL, sat: 1.3, contrast: .95, bloom: .34, expo: .9, shTint: [.86, .9, 1.14], hiTint: [1.1, .98, .84], cs: .3 };
// Light per section of the film: the key is always from the side, so things get a lit and a shadow side and long shadows run across the image.
//   hill      intro to sentence 4: the camera looks toward +X and toward -Z; the sun from the left behind the camera works for both directions
//   hillrace  sentences 5-6 (morning of the race): cooler, sun from the front right
//   hillaft   sentence 7 (afternoon): warmer, from the left
//   hillgold  sentence 8+ (golden hour): low orange sun from the camera side, the tender is not in the shadow of the cabin
Object.assign(STATES, { hillrace: { ...STATES.hill, sun: D(0.62, 0.46, 0.60), col: [1.0, 0.95, 0.86], I: 8.4, env: 0.6, label: 'race morning' }, hillaft: { ...STATES.hill, sun: D(-0.85, 0.45, 0.28), col: [1.0, 0.88, 0.68], I: 8.6, env: 0.58, label: 'race afternoon' },
  hillgold: { ...STATES.hill, sun: D(0.16, 0.40, 0.90), col: [1.0, 0.70, 0.40], I: 7.2, env: 0.8, post: POST_GOLD, fog: ['#f0c59a', 0.0002], label: 'hill line, golden hour' } });
// 'moon': moonlit night. The "sun" is a cool moonlight from the front left (31° above the horizon, 48° off the axis of cameras looking toward -Z), so it grazes the layers of the wall
//   and leaves a sharp shadow under each layer. The moon disc is drawn by the sky (direction moon.dir) behind the crown of the needles; from there only a weak shadowless backlight shines.
//   Lamps and windows glow, the distance has a blue haze. The night stays bright: median luminance of the frame >= 0.22 (a good target is about 0.27).
//   The key is silver, not blue; sky light is weaker, with more contrast and saturation; highlights slightly warm, shadows blue-violet.
//   This keeps the palette: blue-grey limestone with ochre veins, white snow, dark green spruces, golden lamps, saturated blue sky.
export const POST_MOON = { ...POST_YARD, aoRad: .8, aoStr: .82, bloom: .5, fogH: .004, fogY: 0, fogMax: .5, sat: 1.32, contrast: .95, sharp: .5, expo: 1.06, split: .6, vig: .12, cs: 0,
  shTint: [.86, .93, 1.16], hiTint: [1.06, 1.0, .93], farL: 2600, farP: 1.5, farH: .0016, farA: 1700, farCol: [.12, .19, .42], farGlow: [.04, .05, .10] };
export const SH_MOON = { half: 95, cx: 6, cz: -32, dist: 320, near: 80, far: 560, bias: -.0004, normalBias: .06 };
Object.assign(STATES, { moon: { sun: D(-0.74, 0.52, 0.42), col: [0.88, 0.92, 1.0], I: 4.6, env: 0.7, fog: ['#3a5590', 0.0014, '#7d98d0'], night: 1, lamps: 1,
  sky: ['#13286a', '#3a5ca8', '#0e1a33'], clouds: .4, post: POST_MOON, shadow: SH_MOON, puppet: { key: [.96, .97, 1.0], amb: [.74, .80, .98] },
  label: 'moonlit night: cool moonlight from front-left, moon behind the peaks, warm lamps, blue haze' } });
// 'dawn' and 'day'. The values are for u = 0.5; a light helper can move the sun along the arc of the state (u = 0 earlier, 1 later) and switch the sky dome
//   and the environment light (ctx.envs.dawn / ctx.envs.day).
//   dawn: low golden sun from the east (7° above the horizon, seen from the right when looking at the wall), pink-golden sky, blue shadows, lamps still lit.
//         Dawn stays bright: strong ambient light and a warm haze in the distance.
//   day:  bright winter morning, sun 25° high from the south-east (from the front right when looking north), cobalt sky, blue shadows on snow.
export const POST_DAWN74 = { ...POST_MOON, bloom: .5, fogMax: .42, sat: 1.3, contrast: .92, expo: 1.0, split: .7, vig: .12, shTint: [.80, .90, 1.24], hiTint: [1.14, .99, .84],
  farL: 2400, farA: 1500, farCol: [.50, .44, .66], farGlow: [.80, .40, .17] };
export const POST_DAY74 = { ...POST_MOON, bloom: .3, fogMax: .3, sat: 1.24, contrast: .9, expo: .9, split: .55, vig: .1, shTint: [.86, .93, 1.14], hiTint: [1.05, 1.0, .94],
  farL: 2600, farA: 1900, farCol: [.52, .68, 1.0], farGlow: [.24, .2, .13] };
Object.assign(STATES, {
  dawn: { sun: D(0.92, 0.12, 0.37), col: [1.0, 0.68, 0.42], I: 7.2, env: 0.85, fog: ['#b9a8c8', 0.0011, '#ffc89a'], night: .3, lamps: .65, sky: ['#2b3f9e', '#ffb27a', '#3a3a50'], clouds: .34,
    post: POST_DAWN74, shadow: SH_MOON, puppet: { key: [1.0, .9, .8], amb: [.76, .80, 1.0] }, label: 'dawn: low golden sun, pink-gold sky, blue shadows' },
  day: { sun: D(0.78, 0.42, 0.46), col: [1.0, 0.95, 0.88], I: 7.4, env: 0.85, fog: ['#c7daf2', 0.0005, '#fff2dc'], night: 0, lamps: 0, sky: ['#1f5fd0', '#bcdcff', '#3a4a50'], clouds: .4,
    post: POST_DAY74, shadow: SH_MOON, puppet: { key: [1.0, .97, .93], amb: [.80, .86, 1.0] }, label: 'winter day: clear morning, low sun, cobalt sky' },
});
export const SUN_DIR = STATES.studio.sun;

// ── time from timeline.json (word timing of the voice-over). Times in the film always come through T(i), never as a number of seconds.
//   WORDS = [{ t0, t1, line: 'l<n>' }, ...] (start / end of every word in s), VO_DUR = length of the voice-over (s), NLINES = number of lines.
//   T(i) / T1(i) = start / end time of word i (the index is clamped); LINE(n) = index of the first word of line n; TL_(n) / TLE(n) = start / end time of line n.
//   FPS = 30; DUR = film length in s (rounded to whole frames, 0.2 s after the last word, or "film_dur" when the timeline has it).
const _tl = await (await fetch('timeline.json')).json();
export const WORDS = _tl.words, VO_DUR = _tl.dur, NLINES = _tl.lines.length;
const _w = i => WORDS[Math.max(0, Math.min(WORDS.length - 1, i))];
export const T = i => _w(i).t0, T1 = i => _w(i).t1;
export const LINE = n => WORDS.findIndex(w => w.line === 'l' + n);
export const TL_ = n => T(LINE(n)), TLE = n => T1(n < NLINES ? LINE(n + 1) - 1 : WORDS.length - 1);
export const FPS = 30, DUR = Math.round((_tl.film_dur > 0 ? _tl.film_dur : T1(WORDS.length - 1) + .2) * FPS) / FPS;
//   1.2: an optional "film_dur" in timeline.json (s) sets the film length when the film keeps going after the last word (a tail after the punchline, a held end frame).
//   Without it DUR is 0.2 s after the last word, as before. "dur" is the voice-over length (VO_DUR) and never changes DUR. A film can also return { dur } from its api.

// ── palette (sRGB hex): binding colors ──
export const PAL = {
  heroBlue: '#0e5c76', heroBlueD: '#0c4a66', sand: '#dcc08a', sandD: '#b9995e', copper: '#c06a3c', brass: '#d8a544', redPilot: '#b8242a',
  rivalRed: '#a3122c', ironBlack: '#16171b', steel: '#b9bdc6', coal: '#17171a',
  barnRed: '#9c3a2c', barnTrim: '#e9e2d2', plankGrey: '#8f8272', plankWarm: '#a98a63', tie: '#3a2c22', ballast: ['#7a6e63', '#8c7e70', '#665d56', '#9a8875', '#584e48', '#86725f', '#70625a'],
  cinder: '#2f2a2c', burlap: '#b99d6c', forest: '#3d6a34', forestD: '#27492a', forestL: '#7fa24a',
};
