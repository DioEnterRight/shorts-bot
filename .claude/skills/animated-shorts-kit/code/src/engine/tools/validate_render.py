#!/usr/bin/env python3
"""ENGINE tool: the post-render gate (spec phase 10). Inspects the RENDERED output, not the plan's intentions.

  python3 validate_render.py <out dir> --skill <skill dir> --script script.json [--id cc_en_en1] [--every 3]

<out dir> holds what skill_render.py + the skill wrote: video.mp4 (final), timeline.json, layer.mov (the 2D layer with
alpha), kit/faces.json, kit/plan.json, mix.wav (+ mix.wav.voice.wav). Checks:
  safe_zone   every visible layer pixel (captions, pop-ups, bubbles, handle) inside x [0.10, 0.90] W, y [0.15, 0.85] H
  faces       no pop-up covers a face: covered share of each head's face area (layer alpha) <= 10 % (tolerance)
  bubbles     each bubble sits next to its speaker's head on every sampled frame (above it or beside it) and follows it
  crowd       walkers / extras never inside walls, buildings or props (engine/check/crowd.ts, whole lanes)
  story       each beat's place, people count (groups) and named objects are on screen (plan vs script)
  style       final frames vs style_spec.json (saturation, value, contrast, ink) - warnings
  cuts        no blank / black frames around transitions; a contact sheet cuts.png of -2/0/+2 frames for a human look
  audio       music + sfx 20-25 dB under the dialogue in the exported mix, no clipping (the skill's validate_audio.py)
Writes <out dir>/validation.json and prints a summary; exit 1 when any check fails."""

import json
import pathlib
import subprocess
import sys

import numpy as np
from PIL import Image

HERE = pathlib.Path(__file__).resolve().parent
CODE = HERE.parents[2]
SAFE = (0.10, 0.15, 0.90, 0.85)
SPEC = json.loads((HERE.parents[3] / 'library' / 'style_spec.json').read_text()) if (HERE.parents[3] / 'library' / 'style_spec.json').exists() else None


def frames_rgba(path, w, every, n_total):
    """decode a video (with alpha if it has one) at width w, every `every` frames -> {frame: HxWx4 uint8}"""
    h = int(round(w * 16 / 9 / 2)) * 2
    cmd = [
        'ffmpeg',
        '-v',
        'error',
        '-i',
        str(path),
        '-vf',
        f"select='not(mod(n\\,{every}))',scale={w}:{h}",
        '-vsync',
        '0',
        '-f',
        'rawvideo',
        '-pix_fmt',
        'rgba',
        '-',
    ]
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    k = w * h * 4
    out = {}
    for j in range(len(raw) // k):
        out[j * every] = np.frombuffer(raw[j * k : (j + 1) * k], np.uint8).reshape(h, w, 4)
    return out


def face_area(b):
    """the face proper inside a head box (no hat, no hair edge): the middle 70 % width, 20-95 % height"""
    w, h = b[2] - b[0], b[3] - b[1]
    return [b[0] + 0.15 * w, b[1] + 0.2 * h, b[2] - 0.15 * w, b[3] - 0.05 * h]


def check_layer(lay, faces, tl, script_roles):
    res = {'safe_zone': [], 'faces': [], 'bubbles': []}
    outro0 = tl['outro']['start_f']
    bubbles = [o for o in tl['overlays'] if o['kind'] == 'bubble']
    prev_c = {}
    for f, im in sorted(lay.items()):
        if f >= outro0:
            continue
        H, W = im.shape[:2]
        a = im[..., 3] > 40
        ys, xs = np.nonzero(a)
        if len(xs):
            out = (xs < SAFE[0] * W - 1) | (xs > SAFE[2] * W + 1) | (ys < SAFE[1] * H - 1) | (ys > SAFE[3] * H + 1)
            if out.sum() > 30:
                res['safe_zone'].append(
                    {
                        'f': f,
                        'pixels_outside': int(out.sum()),
                        'box': [round(xs.min() / W, 3), round(ys.min() / H, 3), round(xs.max() / W, 3), round(ys.max() / H, 3)],
                    }
                )
        fr = faces[min(f, len(faces) - 1)]
        opaque = im[..., 3] > 128
        for b in fr:
            fa = face_area(b)
            x0, y0, x1, y1 = [int(round(v)) for v in (max(0, fa[0]) * W, max(0, fa[1]) * H, min(1, fa[2]) * W, min(1, fa[3]) * H)]
            if x1 - x0 < 4 or y1 - y0 < 4:
                continue
            cov = float(opaque[y0:y1, x0:x1].mean())
            if cov > 0.10:
                res['faces'].append({'f': f, 'who': b[4] if len(b) > 4 else '?', 'covered': round(cov, 3)})
        for o in bubbles:
            if not (o['enter_f'] + o.get('enter_frames', 4) <= f < o['exit_f']):
                continue
            head = next((b for b in fr if len(b) > 4 and b[4] == o.get('speaker')), None)
            if head is None:
                continue
            # the bubble = white opaque pixels above the caption band
            white = opaque & (im[..., 0] > 235) & (im[..., 1] > 235) & (im[..., 2] > 235)
            white[int(0.67 * H) :] = False
            ys, xs = np.nonzero(white)
            if len(xs) < 200:
                res['bubbles'].append({'f': f, 'id': o['id'], 'problem': 'bubble not drawn'})
                continue
            bx0, by0, bx1, by1 = xs.min() / W, ys.min() / H, xs.max() / W, ys.max() / H
            hx = (head[0] + head[2]) / 2
            above = by1 <= head[1] + 0.06 and bx0 - 0.08 <= hx <= bx1 + 0.08
            beside = (bx1 <= head[0] + 0.03 or bx0 >= head[2] - 0.03) and by0 <= head[3] and by1 >= head[1] - 0.12
            if not (above or beside):
                res['bubbles'].append(
                    {'f': f, 'id': o['id'], 'problem': 'not next to the speaker', 'bubble': [round(v, 3) for v in (bx0, by0, bx1, by1)], 'head': head[:4]}
                )
            c = ((bx0 + bx1) / 2, (by0 + by1) / 2)
            p = prev_c.get(o['id'])
            if p and p[0] == f - 3 and abs(c[0] - p[1][0]) > 0.12 and abs(hx - p[2]) < 0.05:
                res['bubbles'].append({'f': f, 'id': o['id'], 'problem': 'jumped while the speaker stayed'})
            prev_c[o['id']] = (f, c, hx)
    return res


def check_style(video):
    sys.path.insert(0, str(HERE))
    import measure

    st = measure.stats(measure.frames(str(video), n=24, w=540))
    warn = []
    if SPEC:
        for k, rng in SPEC.get('frame_stats_ranges', {}).items():
            v = st.get(k)
            if isinstance(v, (int, float)) and isinstance(rng, list) and len(rng) == 2:
                lo, hi = rng
                pad = SPEC.get('tolerance', {}).get(k, 0)
                if v < lo - pad or v > hi + pad:
                    warn.append(f'{k} {v:.3f} outside the references {lo}-{hi} (+-{pad})')
    return {k: (round(v, 3) if isinstance(v, float) else v) for k, v in st.items() if not isinstance(v, (list, dict))}, warn


def check_cuts(video, tl, out_png):
    cuts = [s['start_f'] for s in tl['shots'][1:]] + [tl['outro']['start_f']]
    tiles, bad = [], []
    for c in cuts:
        row = []
        for f in (c - 2, c, c + 2):
            raw = subprocess.run(
                [
                    'ffmpeg',
                    '-v',
                    'error',
                    '-i',
                    str(video),
                    '-vf',
                    f"select='eq(n\\,{max(0, f)})',scale=180:320",
                    '-vsync',
                    '0',
                    '-frames:v',
                    '1',
                    '-f',
                    'rawvideo',
                    '-pix_fmt',
                    'rgb24',
                    '-',
                ],
                capture_output=True,
                check=False,
            ).stdout
            if len(raw) < 180 * 320 * 3:
                continue
            a = np.frombuffer(raw[: 180 * 320 * 3], np.uint8).reshape(320, 180, 3)
            if a.std() < 6:
                bad.append({'f': f, 'problem': 'blank frame at a cut'})
            row.append(Image.fromarray(a))
        tiles.append(row)
    if tiles:
        sheet = Image.new('RGB', (180 * 3, 320 * len(tiles)), 'white')
        for i, row in enumerate(tiles):
            for j, t in enumerate(row):
                sheet.paste(t, (j * 180, i * 320))
        sheet.save(out_png)
    return bad


def check_story(plan, script, tl):
    sys.path.insert(0, str(HERE))
    import skill_render as SR

    scenes = script.get('scenes') or script.get('beats')
    lang = script.get('lang') or ('hi' if str(tl.get('reference', '')).startswith('R') else 'en')
    probs = []
    for i, s in enumerate(tl['shots']):
        if i >= len(plan['beats']):
            break
        sc, pb = scenes[s['beat']], plan['beats'][i]
        want = SR.place_of(s.get('set'), sc.get('visual', ''), lang)
        if pb['spot'] != want:
            probs.append(f"shot {i + 1}: staged at {pb['spot']} but the script's visual says {want}")
        on = {p['role'] for p in pb.get('people', [])}
        for r in sc.get('people') or []:
            n = SR.group_size(r, sc.get('visual', ''))
            have = sum(1 for x in on if x == r or x.startswith(r + '_'))
            if have and have < min(n, 4 - (len(on) - have)):
                probs.append(f"shot {i + 1}: '{r}' is a group of {n} in the script, {have} on screen")
        have_things = {p.get('model', '').replace('thing/', '') for p in pb.get('props', [])} | SR.place_kinds(pb['spot'])
        for t in SR.things_from(sc, lang):
            if t['thing'] not in have_things and not (t['thing'] == 'safe' and 'vault_door' in have_things):
                same_scene = any(
                    t['thing'] in {p.get('model', '').replace('thing/', '') for p in b.get('props', [])} for b in plan['beats'][max(0, i - 3) : i + 1]
                )
                if not same_scene:
                    probs.append(f"shot {i + 1}: the visual names a {t['thing']} - not in the shot")
    return probs


def main(a):
    out = pathlib.Path(a[0])
    opt = {a[i]: a[i + 1] for i in range(1, len(a) - 1, 2)}
    every = int(opt.get('--every', 3))
    tl = json.loads((out / 'timeline.json').read_text(encoding='utf-8'))
    script = json.loads(pathlib.Path(opt['--script']).read_text(encoding='utf-8'))
    plan = json.loads((out / 'kit' / 'plan.json').read_text(encoding='utf-8'))
    faces = json.loads((out / 'kit' / 'faces.json').read_text())['frames']
    video = out / opt.get('--video', 'video.mp4')
    rep = {'video': str(video), 'fails': {}, 'warnings': {}}
    lay = frames_rgba(out / opt.get('--layer', 'layer.mov'), 360, every, tl['duration_f'])
    L = check_layer(lay, faces, tl, None)
    for k, v in L.items():
        if v:
            rep['fails'][k] = v[:25] + ([f'... {len(v) - 25} more'] if len(v) > 25 else [])
    vid = opt.get('--id')
    if vid:
        spots = sorted({b['spot'] for b in plan['beats']})
        r = subprocess.run(
            ['npx', 'tsx', '--tsconfig', f'src/videos/{vid}/tsconfig.json', 'src/engine/check/crowd.ts', *spots],
            cwd=CODE,
            capture_output=True,
            text=True,
            check=False,
        )
        cr = json.loads(r.stdout) if r.stdout.strip().startswith('{') else {'violations': [{'error': r.stderr[-300:]}]}
        rep['crowd_checked'] = cr.get('checked')
        if cr['violations']:
            rep['fails']['crowd'] = cr['violations'][:20]
    st = check_story(plan, script, tl)
    if st:
        rep['warnings']['story'] = st
    if video.exists():
        rep['style'], w = check_style(video)
        if w:
            rep['warnings']['style'] = w
        bad = check_cuts(video, tl, out / 'cuts.png')
        if bad:
            rep['fails']['cuts'] = bad
    else:
        rep['fails']['video'] = f'{video} missing'
    if (out / 'mix.wav').exists() and opt.get('--skill'):
        sys.path.insert(0, str(pathlib.Path(opt['--skill']) / 'tools'))
        import validate_audio

        au = validate_audio.check(str(out / 'mix.wav'))
        rep['audio'] = {k: v for k, v in au.items() if k != 'errors'}
        if au['errors']:
            rep['fails']['audio'] = au['errors']
    rep['ok'] = not rep['fails']
    (out / 'validation.json').write_text(json.dumps(rep, indent=1, ensure_ascii=False), encoding='utf-8')
    print(('PASS' if rep['ok'] else 'FAIL') + f"  {video.name}: " + ', '.join(f"{k} x{len(v) if isinstance(v, list) else 1}" for k, v in rep['fails'].items()))
    for k, v in rep['warnings'].items():
        print(f'  warning {k}: {len(v)}  e.g. {v[0]}')
    if 'style' in rep:
        print('  style', rep['style'])
    if 'audio' in rep:
        print('  audio', rep['audio'])
    sys.exit(0 if rep['ok'] else 1)


if __name__ == '__main__':
    main(sys.argv[1:])
