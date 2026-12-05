#!/usr/bin/env python3
"""Music bed composer: a new, original, licence-free track per video, rendered with real instrument samples
(GeneralUser GS General-MIDI soundfont via TinySoundFont). Replaces the old synthesized placeholder bed.

  python3 tools/compose_bed.py <timeline.json> <out.wav> --sf2 GeneralUser-GS.sf2 [--mood upbeat] [--lang hi|en] [--seed N]

Style (from the reference reels): a light storytelling bed under the voice. English (Ricks-Clips family): pizzicato
strings + bassoon/upright-bass walking line + clarinet/glockenspiel motif + soft brushes. Hindi (talesnevertaught):
low warm bed - plucked strings + bansuri/sitar colour + soft tabla-like percussion, never competing with the voice.
Structure follows the timeline: intro hit at 0, steady groove, a drop to sparse texture at the reveal/twist cue,
build back for the payoff, ring-out under the outro. mix.py ducks it under the voice to the reference level."""

import json
import random
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
import tinysoundfont as tsf

SR = 44100
MOODS = {  # tempo, scale, progression (scale degrees), feel
    'upbeat': (112, [0, 2, 4, 5, 7, 9, 11], [0, 5, 3, 4], 'bouncy'),
    'calm': (88, [0, 2, 4, 5, 7, 9, 11], [0, 3, 5, 4], 'soft'),
    'mystery': (96, [0, 2, 3, 5, 7, 8, 10], [0, 5, 3, 6], 'sneaky'),
    'tense': (104, [0, 1, 3, 5, 7, 8, 10], [0, 1, 0, 6], 'sneaky'),
    'dramatic': (100, [0, 2, 3, 5, 7, 8, 11], [0, 5, 6, 4], 'big'),
}
# GM programs (0-based)
EN = {'bass': 70, 'pluck': 45, 'lead': 71, 'bell': 9, 'pad': 48}  # bassoon, pizzicato, clarinet, glockenspiel, strings
HI = {'bass': 32, 'pluck': 104, 'lead': 73, 'bell': 13, 'pad': 89}  # acoustic bass, sitar, flute (bansuri), xylophone, warm pad


def chord(scale, root_deg, key):
    return [key + scale[(root_deg + k) % 7] + 12 * ((root_deg + k) // 7) for k in (0, 2, 4)]


def compose(dur, mood, lang, seed, cues):
    tempo, scale, prog, feel = MOODS.get(mood, MOODS['upbeat'])
    rnd = random.Random(seed)
    key = 50 + rnd.choice([0, 2, 3, 5, 7]) - (12 if lang == 'hi' else 0) + 12
    beat = 60.0 / tempo
    ins = HI if lang == 'hi' else EN
    events = []  # (time, chan, note, vel, dur)
    drop = sorted(c / 30.0 for c in cues.get('drop', []))
    lift = sorted(c / 30.0 for c in cues.get('lift', []))

    def sparse(t):  # after a reveal/twist cue the band thins out for ~4 s
        return any(0 <= t - d < 4.0 for d in drop)

    motif = [rnd.choice([0, 2, 4, 1, 3]) for _ in range(6)]
    rhythm = rnd.choice([[0, 0.5, 1, 1.5, 2.5, 3], [0, 0.75, 1.5, 2, 3, 3.5], [0, 1, 1.5, 2, 2.5, 3.5]])
    bars = int(dur / (4 * beat)) + 2
    for b in range(bars):
        t0 = b * 4 * beat
        deg = prog[b % len(prog)]
        ch = chord(scale, deg, key)
        sp = sparse(t0)
        # bass: walking / root-fifth
        for k in range(4):
            if sp and k % 2:
                continue
            n = ch[0] - 24 + (7 if k == 2 else 0) + (scale[1] if feel == 'sneaky' and k == 3 else 0)
            events.append((t0 + k * beat, 0, n, 70 if k == 0 else 55, beat * 0.8))
        # plucked chord stabs (off-beats for bouncy, on beats for soft)
        if not sp:
            for k in [0.5, 1.5, 2.5, 3.5] if feel in ('bouncy', 'sneaky') else [0, 2]:
                for n in ch:
                    events.append((t0 + k * beat, 1, n, 52 if feel != 'soft' else 40, beat * 0.4))
        # motif every 2nd bar (call), answer variant on the 4th
        if b % 2 == 1 and not sp:
            var = 2 if b % 4 == 3 else 0
            for i, r in enumerate(rhythm):
                deg2 = deg + motif[i] + (var if i >= 4 else 0)
                n = key + 12 + scale[deg2 % 7] + 12 * (deg2 // 7)
                events.append((t0 + r * beat, 2, n, 64, beat * 0.45))
        # bell sparkle on payoff lifts
        if any(0 <= t0 - l < 4 * beat for l in lift):
            for i in range(4):
                events.append((t0 + i * beat * 0.5, 3, ch[i % 3] + 24, 58, beat))
        # soft pad bed
        for n in ch:
            events.append((t0, 4, n - 12, 26 if not sp else 34, 4 * beat))
        # light percussion: brush/shaker (en) or tabla-like hand drum (hi) on the drum channel
        if not sp:
            for k in range(8):
                if lang == 'hi':
                    nn, v = (60, 60) if k in (0, 3, 6) else (62, 38)  # hi/lo bongo as a tabla stand-in
                else:
                    nn, v = (42, 34) if k % 2 else ((36, 50) if k in (0, 4) else (38, 36))
                events.append((t0 + k * beat / 2, 9, nn, v, 0.1))
    return events, ins


def render(events, ins, dur, sf2):
    s = tsf.Synth(samplerate=SR)
    sid = s.sfload(sf2)
    for ch, key in enumerate(['bass', 'pluck', 'lead', 'bell', 'pad']):
        s.program_select(ch, sid, 0, ins[key])
    s.program_select(9, sid, 128, 0, True)
    offs = sorted([(t + d, 'off', c, n, 0) for t, c, n, v, d in events] + [(t, 'on', c, n, v) for t, c, n, v, d in events], key=lambda x: (x[0], x[1] == 'on'))
    total = int((dur + 2.0) * SR)
    out, pos = np.zeros((total, 2), np.float32), 0
    for t, kind, c, n, v in offs:
        at = min(total, int(t * SR))
        if at > pos:
            buf = np.frombuffer(s.generate(at - pos), dtype=np.float32).reshape(-1, 2)
            out[pos : pos + len(buf)] = buf
            pos = at
        if pos >= total:
            break
        if kind == 'on':
            s.noteon(c, int(n), int(v))
        else:
            s.noteoff(c, int(n))
    if pos < total:
        buf = np.frombuffer(s.generate(total - pos), dtype=np.float32).reshape(-1, 2)
        out[pos : pos + len(buf)] = buf
    fade = int(1.5 * SR)
    out[-fade:] *= np.linspace(1, 0, fade)[:, None]
    peak = float(np.abs(out).max()) or 1.0
    return out / peak * 0.8


def main(a):
    tl = json.loads(Path(a[1]).read_text(encoding='utf-8'))
    opt = dict(zip(a[3::2], a[4::2]))
    dur = tl['duration_f'] / tl.get('fps', 30)
    lang = opt.get('--lang') or ('hi' if str(tl.get('reference', '')).startswith('R') else 'en')
    mood = opt.get('--mood') or tl.get('mood') or 'upbeat'
    seed = int(opt.get('--seed', abs(hash(a[1])) % 10000))
    cues = {'drop': [], 'lift': []}
    for b in tl.get('beats', []):
        if b.get('slot') in ('reveal', 'twist', 'silence', 'cliff', 'crisis', 'mistake'):
            cues['drop'].append(b['start_f'])
        if b.get('slot') in ('net', 'revenue', 'karma', 'callback', 'moral', 'payoff'):
            cues['lift'].append(b['start_f'])
    ev, ins = compose(dur, mood, lang, seed, cues)
    y = render(ev, ins, dur, opt['--sf2'])
    sf.write(a[2], y, SR)
    print(f'bed {dur:.1f} s, mood {mood}, {lang}, seed {seed}, {len(ev)} notes -> {a[2]}')


if __name__ == '__main__':
    main(sys.argv)
