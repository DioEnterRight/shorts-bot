// Render composition: light rig per time of day, sun + contact shadows, set, characters (flat 2D in a lit 3D world), ink + focus +
// grade (PostFX), dissolves, the channel's 2D layer (captions / pop-ups / bubbles / end card) and the audio mix.
import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig, Audio, staticFile, delayRender, continueRender, OffthreadVideo} from 'remotion';
import '@fontsource/anton/400.css';
import '@fontsource/noto-sans-devanagari/800.css';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import {ContactShadows} from '@react-three/drei';
import * as THREE from 'three';
import {LOOK_LIGHTS, LOOK_SKY, REEL_SKY, CHAR_TINT, type Tod} from '../look/look';
import {PostFX} from '../look/inkPass';
import {PREM, patchToon} from '../look/premium';
import {TOD, DISSOLVES, CAPTIONS} from '@story/look';
import {TOTAL, warp} from '../core/clock';
import {stage, velocities} from '../core/staging';
import {camAt, applyCam, flashAt, Cam} from '../camera/camera';
import {CardCharacter, setCardTint, setBodyLight} from '../chars/card/CardChar';
import {setFaceLight} from '../chars/card/faceLight';
import {WORDS, CAPS} from '@story/timeline';
import * as STORY_SET from '@story/set';
import {AUDIO, SetBefore, SetAfter, useSetData} from '@story/set';
import {SCENE_DUMP, SceneDump} from './sceneDump';
import {skipRef} from './blenderFrame';
import {STYLE} from '../look/style';
import {ReelEnv} from '../look/reelEnv';
export {TOTAL};

const Rig: React.FC<{c: Cam; tod: Tod}> = ({c, tod}) => {   // characters live on a separate layer (NOINK)
  const {camera, scene} = useThree(); camera.layers.enableAll(); applyCam(camera as THREE.PerspectiveCamera, c);
  const L = LOOK_LIGHTS[tod] ?? LOOK_LIGHTS.day;
  // card characters (kit Full tier): body paint takes the set's light colour, faces get the kit's per-frame face light
  setCardTint(CHAR_TINT[tod] ?? '#ffffff');
  premiumWorld(scene, tod, L.sunOff);
  const nightK = ['night', 'neon_night', 'festive_night', 'storm', 'candle', 'moon_snow', 'space'].includes(tod) ? 1 : 0;
  // night body light (G11): the warm night key sits right of the subject (Lights below): which screen side is it on?
  camera.updateMatrixWorld(); const kd = new THREE.Vector3(2.2, 2.8, 1.6).transformDirection(camera.matrixWorldInverse);
  setBodyLight(0.35 * nightK, kd.x < 0 ? -1 : 1);
  setFaceLight(tod === 'golden' || tod === 'sunset' || tod === 'dusk' || tod === 'fire' ? 'golden' : tod === 'interior' || tod === 'workshop' || tod === 'candle' ? 'workshop' : tod === 'indoor' ? 'indoor' : 'day',
    nightK, new THREE.Vector3(...L.sunOff));
  return null;
};

/** the kit's premium world layer (look/premium.ts): every toon material gets painted macro unevenness, ground-contact
 *  darkening at wall bases and broken sun patches (cookie) in the sun light; values = kit LOOK_PREM (Full tier) */
const SUNNY = new Set(['day', 'golden', 'sunset', 'indoor']);
function premiumWorld(scene: THREE.Scene, tod: string, sunOff: [number, number, number]) {
  PREM.premSunDir.value.set(...sunOff).normalize();
  PREM.premCookie.value.x = SUNNY.has(tod) ? 0.3 : 0; PREM.premCookie.value.y = 34;
  PREM.premMacro.value.x = 0.1; PREM.premMacro.value.w = 1.6;
  PREM.premGround.value.x = 0.2;
  scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    for (const x of Array.isArray(m) ? m : m ? [m] : []) if ((x as THREE.MeshToonMaterial).isMeshToonMaterial) patchToon(x, (x as any).userData?.gloss ?? 0); });   // gloss: e.g. a wet street (places.tsx)
}

/** one warm key sun (casts shadows) + cool sky fill + a little ambient — see references/07_BASIC_LIGHT.md */
/** 'reel' style (look/style.ts): image-based sky light (look/reelEnv) replaces most of the flat fill */
const REEL = STYLE === 'reel';
const Lights: React.FC<{at: THREE.Vector3; tod: Tod}> = ({at, tod}) => {
  const L = LOOK_LIGHTS[tod] ?? LOOK_LIGHTS.day, target = React.useMemo(() => new THREE.Object3D(), []);
  target.position.set(at.x, 0, at.z);
  return (<>
    <primitive object={target} />
    <ambientLight intensity={L.ambI * (REEL ? 0.3 : 1)} color={L.amb} />
    <hemisphereLight args={[L.skyFill, L.groundFill, L.hemiI * (REEL ? 0.45 : 1)]} />
    <directionalLight position={[at.x + L.sunOff[0], L.sunOff[1], at.z + L.sunOff[2]]} target={target} intensity={L.sunI} color={L.sun} castShadow
      shadow-mapSize={[2048, 2048]} shadow-camera-left={-20} shadow-camera-right={20} shadow-camera-top={20} shadow-camera-bottom={-20} shadow-bias={-0.0004} shadow-radius={4} />
    {/* night / neon / candle: the references keep one warm practical glow (lamp, window, lantern) near the action */}
    {(tod === 'night' || tod === 'neon_night' || tod === 'festive_night' || tod === 'candle' || tod === 'dusk' || tod === 'moon_snow' || tod === 'fire') &&
      <pointLight position={[at.x + 2.2, 2.8, at.z + 1.6]} intensity={tod === 'candle' ? 9 : tod === 'fire' ? 14 : 7} distance={11} decay={1.6} color="#ffb366" />}
    {/* rim / back light (kit: cool in the day) + warm floor bounce toward the camera (kit day / golden rigs) */}
    <directionalLight position={[at.x - L.sunOff[0] * 0.6, 6, at.z - 9]} intensity={L.rimI ?? L.sunI * 0.55} color={L.rim ?? L.skyFill} />
    {L.bounceI ? <directionalLight position={[at.x, -2, at.z + 6]} intensity={L.bounceI} color={L.bounce} /> : null}
  </>);
};

// caption fonts ship with the code: Poppins ExtraBold (public/fonts, OFL) = the references' heavy rounded caption face;
// Noto Sans Devanagari only as a fallback (Hindi captions are Roman Hinglish)
const CAP_FONT = 'CapPoppins, "Noto Sans Devanagari", Anton, sans-serif';
const fontsReady = delayRender('caption fonts');
const capFace = new FontFace('CapPoppins', `url(${staticFile('fonts/Poppins-ExtraBold.ttf')})`, {weight: '800'});
capFace.load().then((ff) => { document.fonts.add(ff); return document.fonts.load('800 74px "Noto Sans Devanagari"', 'अ'); })
  .then(() => continueRender(fontsReady), (e) => { throw new Error(`caption font failed to load: ${e}`); });

/** captions (measured on the references): 1-2 words, sentence case with the script's punctuation, white heavy + solid
 *  black outline, centred at 70 % height, 4-frame pop-in (scale 0.80 -> 1.08 -> 1.03 -> 1.00) */
const POP = [0.8, 1.08, 1.03, 1];
const Caption: React.FC<{f: number; width: number; height: number}> = ({f, width, height}) => {
  const t = f / 30; let ci = -1;
  for (let i = 0; i < CAPS.length; i++) if (WORDS[CAPS[i][0]][1] <= t) ci = i;
  if (ci < 0) return null;
  const [a, b] = CAPS[ci], end = WORDS[b][2] + 0.6, next = CAPS[ci + 1] ? WORDS[CAPS[ci + 1][0]][1] : 1e9;
  if (t > Math.min(end, next)) return null;
  const txt = WORDS.slice(a, b + 1).map((w) => w[0]).join(' '), k = width / 1080, pop = POP[Math.min(3, Math.max(0, Math.floor(f - WORDS[a][1] * 30)))];
  return <div style={{position: 'absolute', left: 0, right: 0, top: height * 0.703, transform: `translateY(-50%) scale(${pop})`, textAlign: 'center', fontFamily: CAP_FONT, fontWeight: 800,
    fontSize: 66 * k, color: '#fff', WebkitTextStroke: `${12 * k}px #000`, paintOrder: 'stroke fill', padding: `0 ${50 * k}px`}}>{txt}</div>;
};

/** time of day at real time rt (story look.ts TOD = [[start seconds, tod], ...]) */
/** premium look (AO, depth of field on the subject, bloom, grade, vignette); env LOOK_FX=0 turns it off for fast previews */
const LOOK_FX = (typeof process !== 'undefined' && process.env?.REMOTION_LOOK_FX) !== '0';
export const todOf = (rt: number): Tod => { let t: Tod = TOD[0]?.[1] ?? 'day'; for (const [s, k] of TOD) if (rt >= s - 1e-6) t = k; return t; };
const Scene: React.FC<{rt: number; width: number; height: number}> = ({rt, width, height}) => {
  const f = warp(rt) * 30, d = useSetData(), st = stage(f), cc = camAt(rt), cam = cc.p, vel = velocities(f, st), tod = todOf(rt), L = LOOK_LIGHTS[tod] ?? LOOK_LIGHTS.day;
  return (
    <ThreeCanvas width={width} height={height} shadows camera={{fov: 38, near: 0.25, far: 450}}>
      <color attach="background" args={[LOOK_SKY[tod]?.cap ?? LOOK_SKY.day.cap]} />
      {L.fog && <fog attach="fog" args={REEL ? [REEL_SKY[tod]?.[2] ?? L.fog[0], L.fog[1] * 4, L.fog[2] * 5] : L.fog} />}   {/* reel: light distance haze, not a white-out */}
      <Rig c={cc} tod={tod} />
      <Lights at={cc.anchor} tod={tod} />
      {REEL && <React.Suspense fallback={null}><ReelEnv tod={tod} /></React.Suspense>}
      {/* soft grounding shadow under people and props at the subject (references: every foot and object sits in a soft pool) */}
      <group ref={skipRef}><ContactShadows position={[cc.anchor.x, 0.04, cc.anchor.z]} scale={22} resolution={1024} blur={2.0} far={3.2} opacity={0.8} color="#24152a" /></group>
      <SetBefore d={d} f={f} st={st} cam={cam} vel={vel} tod={tod} />
      {st.people.map((p, i) => <CardCharacter key={i} c={p as any} f={f} cam={cam} vel={vel[i]} />)}
      <SetAfter d={d} f={f} st={st} cam={cam} vel={vel} tod={tod} />
      {LOOK_FX && !SCENE_DUMP && <PostFX focus={cc.anchor} width={width} tod={tod} fid={Math.round(rt * 30)} />}
      {SCENE_DUMP && <SceneDump tod={tod} fid={Math.round(rt * 30)} />}
    </ThreeCanvas>
  );
};
export const Video: React.FC = () => {
  const fr = useCurrentFrame(), {width, height} = useVideoConfig(), rt = fr / 30, fl = flashAt(rt);
  // dissolve: [cut seconds, frames] -> the last frame of the outgoing shot fades out over the incoming one
  const dz = DISSOLVES.find(([t, n]) => fr >= Math.round(t * 30) && fr < Math.round(t * 30) + n);
  const u = dz ? (fr - Math.round(dz[0] * 30) + 1) / (dz[1] + 1) : 1;
  const thru = !!dz?.[2], zin = thru ? 1 + 0.18 * (1 - u) * (1 - u) : 1, zout = thru ? 1 + 0.9 * u * u : 1;   // pass-through (G6): push through, land
  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      {AUDIO.voice && <Audio src={staticFile(AUDIO.voice)} />}
      {AUDIO.bed && <Audio src={staticFile(AUDIO.bed)} />}
      <AbsoluteFill style={thru ? {transform: `scale(${zin})`} : undefined}><Scene rt={rt} width={width} height={height} /></AbsoluteFill>
      {dz && <AbsoluteFill style={{opacity: 1 - u, transform: thru ? `scale(${zout})` : undefined}}><Scene rt={Math.round(dz[0] * 30 - 1) / 30} width={width} height={height} /></AbsoluteFill>}
      {fl > 0 && <AbsoluteFill style={{backgroundColor: '#fff', opacity: fl}} />}
      {CAPTIONS && <Caption f={fr} width={width} height={height} />}
      {(STORY_SET as any).LAYER && <AbsoluteFill><OffthreadVideo src={staticFile((STORY_SET as any).LAYER)} transparent muted /></AbsoluteFill>}
    </AbsoluteFill>
  );
};
