#!/usr/bin/env python3
"""Sound for the timeline: voice + music bed + sfx + outro line, mixed at the reference levels and mastered to
-14 LUFS / -1 dBTP (measured, then ONE static gain + a true-peak limiter, so the voice/music balance survives). Free.

  python3 tools/mix.py timeline.json voice.wav out.wav [--bed bed.wav] [--outro outro.wav]
The bed: give a licensed/library track with --bed (looped, trimmed). Without one, a simple synthesized placeholder
groove (soft low hit + tick + held drone, ~108 BPM) is used and the run says so — it is a
level/timing stand-in, not reference-quality music. SFX are synthesized (pop, whoosh, ding, tick, scribble, boom,
sting, cash, crowd_laugh, thud) unless a folder of real ones is given with --sfx DIR (name.wav).
Bed level (spec 8.2): sidechain ducking from the voice envelope - while anyone speaks the music sits DUCK_DB (22 dB) under
the voice; in gaps longer than ~0.35 s it recovers to GAP_DB (12 dB) under; 60 ms attack / 450 ms release, so it never
jumps. Story cues (drop / lift / resolve) shift it a little on top. validate_audio.py checks the exported file.
"""

import subprocess
import sys

import numpy as np
import soundfile as sf
from common import load

SR = 48000
DUCK_DB, GAP_DB = 22.0, 12.0  # music under the dialogue while speaking / in pauses (relative, dB)


def voice_activity(v, sr=SR, win=0.05, hold=0.35):
    """bool per sample: speech present (50 ms RMS above -40 dBFS-ish relative gate, gaps < hold bridged)"""
    h = int(win * sr)
    e = np.sqrt(np.convolve(v**2, np.ones(h) / h, "same") + 1e-12)
    ref = np.percentile(e[e > 1e-4], 90) if np.any(e > 1e-4) else 1.0
    on = e > ref * 10 ** (-30 / 20)
    k = int(hold * sr)  # bridge short pauses (breaths, between words): the music must not pump
    idx = np.flatnonzero(on)
    if len(idx):
        gaps = np.flatnonzero(np.diff(idx) > 1)
        for g0 in gaps:
            a, b = idx[g0], idx[g0 + 1]
            if b - a < k:
                on[a:b] = True
    return on


def smooth_gain(target_db, sr=SR, attack=0.06, release=0.45):
    """one-pole smoothing in dB: fast down (attack), slow up (release)"""
    out = np.empty_like(target_db)
    a_dn, a_up = np.exp(-1 / (attack * sr)), np.exp(-1 / (release * sr))
    g = target_db[0]
    step = 64  # control rate
    for i in range(0, len(target_db), step):
        t = target_db[i]
        c = a_dn**step if t < g else a_up**step
        g = t + (g - t) * c
        out[i : i + step] = g
    return out


def rms_db(x):
    return 20 * np.log10(np.sqrt(np.mean(x**2)) + 1e-9)


def synth(name, sr=SR):
    t = np.linspace(0, 1, sr, endpoint=False)
    rnd = np.random.default_rng(abs(hash(name)) % 2**32)
    if name == "pop":
        n = int(0.09 * sr)
        return np.sin(2 * np.pi * (600 + 900 * np.exp(-t[:n] * 60)) * t[:n]) * np.exp(-t[:n] * 45)
    if name == "whoosh":
        n = int(0.45 * sr)
        x = rnd.normal(0, 1, n)
        env = np.sin(np.linspace(0, np.pi, n)) ** 2
        k = np.ones(40) / 40
        return np.convolve(x, k, "same") * env * 2
    if name in ("ding", "cash"):
        n = int(0.9 * sr)
        y = sum(np.sin(2 * np.pi * f * t[:n]) / (j + 1) for j, f in enumerate([1320, 2640, 3960])) * np.exp(-t[:n] * 5)
        if name == "cash":
            y = y + np.roll(y, int(0.12 * sr)) * 0.8
        return y
    if name == "tick":
        n = int(0.04 * sr)
        return rnd.normal(0, 1, n) * np.exp(-t[:n] * 200)
    if name in ("scribble", "paper"):
        n = int(0.35 * sr)
        return rnd.normal(0, 0.5, n) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 14 * t[:n])))
    if name in ("boom", "thud", "clang", "clack", "snap", "bell"):
        n = int(0.8 * sr)
        return np.sin(2 * np.pi * (70 if name == "boom" else 110) * t[:n]) * np.exp(-t[:n] * (4 if name == "boom" else 12))
    if name == "sting":
        n = int(1.2 * sr)
        return sum(np.sin(2 * np.pi * f * t[:n]) for f in (523, 659, 784, 1046)) * np.exp(-t[:n] * 2.5) / 3
    if name in ("crowd_laugh", "step", "shutter", "crowd", "rain", "wind", "creak", "splash"):
        n = int(0.8 * sr)
        return rnd.normal(0, 0.3, n) * (0.5 + 0.5 * np.sin(2 * np.pi * 7 * t[:n])) * np.exp(-t[:n] * 2)
    raise SystemExit(f"no synth for sfx '{name}'")


def placeholder_bed(seconds, bpm=108):
    n = int(seconds * SR)
    out = np.zeros(n)
    beat = 60 / bpm
    hit = synth("boom")[: int(0.5 * SR)] * 0.6
    tap = synth("tick") * 0.5
    k = 0
    while k * beat / 2 < seconds:
        i = int(k * beat / 2 * SR)
        src = hit if k % 4 in (0, 3) else tap
        out[i : i + len(src)] += src[: max(0, n - i)]
        k += 1
    t = np.arange(n) / SR
    out += 0.08 * (np.sin(2 * np.pi * 146.8 * t) + 0.6 * np.sin(2 * np.pi * 220 * t)) * (0.7 + 0.3 * np.sin(2 * np.pi * t / 8))
    return out


def load_mono(path):
    x, sr = sf.read(path, always_2d=True)
    x = x.mean(axis=1)
    if sr != SR:
        x = np.interp(np.arange(int(len(x) * SR / sr)) / SR, np.arange(len(x)) / sr, x)
    return x


def main(a):
    tl = load(a[1])
    voice = load_mono(a[2])
    opt = dict(zip(a[4::2], a[5::2]))
    fps = tl["fps"]
    n = int(tl["duration_f"] / fps * SR)
    mixv = np.zeros(n)
    mixv[: min(n, len(voice))] = voice[:n]
    if "--outro" in opt:
        o = load_mono(opt["--outro"])
        i = int(tl["outro"]["start_f"] / fps * SR) + int(0.15 * SR)
        mixv[i : i + len(o)] += o[: max(0, n - i)]
    vr = rms_db(voice[np.abs(voice) > 0.01]) if np.any(np.abs(voice) > 0.01) else -20
    if "--bed" in opt:
        b = load_mono(opt["--bed"])
        bed = np.tile(b, n // len(b) + 1)[:n]
        print("bed: library track", opt["--bed"])
    else:
        bed = placeholder_bed(n / SR)
        print("bed: SYNTHESIZED PLACEHOLDER (give --bed for real music)")
    g = np.zeros(n)
    cues = sorted(tl["music"], key=lambda m: m["f"])
    base = cues[0]["gain_db"]
    for c, nxt in zip(cues, cues[1:] + [None]):
        i0, i1 = int(c["f"] / fps * SR), int(nxt["f"] / fps * SR) if nxt else n
        g[i0:i1] = c["gain_db"] - base
    # sidechain ducking from the whole voice track (story + outro line)
    on = voice_activity(mixv)
    bl = rms_db(bed) if np.any(bed) else -60
    h = int(0.4 * SR)  # the voice's own local level (400 ms), so quiet lines duck the music as much as loud ones
    env = 10 * np.log10(np.convolve(mixv**2, np.ones(h) / h, "same") + 1e-12)
    local = np.where(on, np.clip(env, vr - 8, vr + 4), vr)
    want = np.where(on, local - DUCK_DB - 1.0, vr - GAP_DB) + np.clip(g, -6, 0)  # cues may only sink it further while speaking
    bed = bed * 10 ** ((smooth_gain(want) - bl) / 20)
    fx = np.zeros(n)
    for s in tl["sfx"]:
        y = synth(s["name"])
        y = y / (np.max(np.abs(y)) + 1e-9) * 10 ** ((vr + 3 + s["gain_db"]) / 20) * 1.4
        i = int(s["f"] / fps * SR)
        fx[i : i + len(y)] += y[: max(0, n - i)]
    mix = mixv + bed + fx
    tmp = a[3] + ".pre.wav"
    sf.write(tmp, np.stack([mix, mix], 1).astype(np.float32), SR)
    # master: measure integrated loudness, ONE static gain to -14 LUFS, then a true-peak limiter (no dynamic loudnorm)
    import json as _json

    r = subprocess.run(
        ["ffmpeg", "-hide_banner", "-i", tmp, "-af", "loudnorm=I=-14:TP=-1:LRA=11:print_format=json", "-f", "null", "-"],
        capture_output=True,
        text=True,
        check=False,
    )
    meas = _json.loads(r.stderr[r.stderr.rindex("{") : r.stderr.rindex("}") + 1])
    gain = -14.0 - float(meas["input_i"])
    subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-y",
            "-i",
            tmp,
            "-af",
            f"volume={gain:.2f}dB,alimiter=limit=0.89:attack=5:release=50:level=false:latency=1",
            "-ar",
            str(SR),
            a[3],
        ],
        check=True,
    )
    sf.write(a[3] + ".voice.wav", mixv.astype(np.float32), SR)  # voice stem (pre-master) for validate_audio.py
    print(f"mix -> {a[3]} (voice RMS {vr:.1f} dB, music {DUCK_DB:.0f} dB under speech / {GAP_DB:.0f} dB in gaps, master gain {gain:+.1f} dB)")


if __name__ == "__main__":
    main(sys.argv)
