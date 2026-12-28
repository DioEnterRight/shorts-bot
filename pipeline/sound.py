"""Sound for the kit's videos (02_STORY_FORMULA 'Sound'): one narrator, a music bed that never stops, SFX tucked under
the voice, master at -14 LUFS. Synths come from the 2D engine (toon2d/engine/audio.py).
Music ducking (spec 8.2, 11_MISTAKES M33): while anyone speaks the music sits DUCK_DB under the voice's own local level,
in pauses > 0.35 s it recovers to GAP_DB under; 60 ms attack / 450 ms release, so it never jumps."""

import sys

import numpy as np
import soundfile as sf

from .common import ROOT, log, run

sys.path.insert(0, str(ROOT / "toon2d"))
from engine import audio as A

MOODS = ("mystery", "upbeat", "dramatic", "calm", "tense")
DUCK_DB, GAP_DB = 22.0, 12.0


def voice_activity(v, sr, win=0.05, hold=0.35):
    """bool per sample: speech (50 ms RMS within 30 dB of the loud speech), short pauses bridged so music never pumps"""
    h = int(win * sr)
    e = np.sqrt(np.convolve(v**2, np.ones(h) / h, "same") + 1e-12)
    ref = np.percentile(e[e > 1e-4], 90) if np.any(e > 1e-4) else 1.0
    on = e > ref * 10 ** (-30 / 20)
    idx = np.flatnonzero(on)
    if len(idx):
        for g0 in np.flatnonzero(np.diff(idx) > 1):
            a, b = idx[g0], idx[g0 + 1]
            if b - a < int(hold * sr):
                on[a:b] = True
    return on


def duck_gain_db(v, sr):
    """music gain (dB, relative to the voice's gated RMS) per sample: -DUCK_DB under speech, -GAP_DB in pauses, smoothed"""
    on = voice_activity(v, sr)
    h = int(0.4 * sr)
    env = 10 * np.log10(np.convolve(v**2, np.ones(h) / h, "same") + 1e-12)
    vr = 10 * np.log10(np.mean(v[on] ** 2) + 1e-12) if on.any() else -20.0
    want = np.where(on, np.clip(env, vr - 8, vr + 4) - vr - DUCK_DB - 1.0, -GAP_DB)
    out, g, step = np.empty_like(want), want[0], 64
    a_dn, a_up = np.exp(-step / (0.06 * sr)), np.exp(-step / (0.45 * sr))
    for i in range(0, len(want), step):
        t = want[i]
        g = t + (g - t) * (a_dn if t < g else a_up)
        out[i : i + step] = g
    return out


def mix(voice_wav, sfx_events, mood, sfx_db=-10.0):
    """-> stereo float mix. Levels are locked to the voice; the music is ducked under it; the voice itself is untouched."""
    v, sr = sf.read(str(voice_wav), dtype="float64", always_2d=True)
    if sr != A.SR:
        raise RuntimeError(f"voice must be {A.SR} Hz, got {sr}")
    voice = np.repeat(v[:, :1], 2, 1)
    n, length = len(voice), len(voice) / A.SR
    music = A.music_bed(length, mood if mood in MOODS else "mystery", [])[:n]
    music = np.pad(music, ((0, n - len(music)), (0, 0)))
    sfx = np.zeros((n, 2))
    for t, name in sfx_events:
        if isinstance(name, dict) and "library_id" in name:
            from .sound_library import reviewed_audio
            clip = reviewed_audio(name, sr)
        else:
            clip = A.SFX[name]()
        A.place(sfx, clip, float(t), 0.8)
    env = A.lp(np.abs(voice).mean(1), 6, 1)
    gate = env > np.percentile(env[env > 0], 40) * 0.5
    vref = np.sqrt(np.mean(voice[gate] ** 2))
    rms = lambda x: np.sqrt(np.mean(x[np.abs(x).mean(1) > 1e-5] ** 2)) + 1e-9
    music *= vref / rms(music)  # music at the voice level, then ducked under it
    music *= (10 ** (duck_gain_db(voice[:, 0], A.SR) / 20))[:, None]
    tt = np.arange(n) / A.SR
    music *= (np.minimum(1, tt / 0.3) * np.clip((length - tt) / 0.6, 0, 1))[:, None]  # soft in and out
    if np.abs(sfx).max() > 0:
        sfx *= vref * 10 ** (sfx_db / 20) / rms(sfx)
        vpk, spk = np.abs(voice).max(), np.abs(sfx).max()
        if spk > 0.7 * vpk:
            sfx *= 0.7 * vpk / spk
    on = voice_activity(voice[:, 0], A.SR)
    under = 10 * np.log10(np.mean(voice[on, 0] ** 2) / (np.mean(music[on, 0] ** 2) + 1e-18)) if on.any() else 99.0
    log(f"sound: music {under:.1f} dB under the voice while it speaks, {len(sfx_events)} sfx, mood {mood}")
    if not 19.0 <= under <= 26.5:  # spec 8.2 / 11_MISTAKES M33: fail fast, never ship a mix that buries the voice
        raise RuntimeError(f"music sits {under:.1f} dB under the voice (want 20-25)")
    return voice + music + sfx


def master(x):
    """The finished mix at -14 LUFS with its true peak under -1.5 dBTP, both measured on the result: a mix outside -14 +-1 LUFS or over -1 dBTP stops here."""
    from .sz_loud import limit, lufs, true_peak

    for _ in range(4):      # the limiter takes a little loudness away: level again
        x = limit(x * 10 ** ((-14.0 - lufs(x)) / 20), -1.5)
    got, peak = lufs(x), true_peak(x)
    log(f"sound: master {got:.1f} LUFS, true peak {peak:.1f} dBTP")
    if not (-15.0 <= got <= -13.0 and peak <= -1.0):
        raise RuntimeError(f"master at {got:.1f} LUFS, true peak {peak:.1f} dBTP (want -14 +-1 and at most -1)")
    return x


def finish(picture, voice_wav, sfx_events, mood, cfg, out):
    """silent picture + voice -> final mp4 with the mix at -14 LUFS"""
    st = cfg["studio"]
    work = out.parent
    x = mix(voice_wav, sfx_events, mood, float(st.get("sfx_db", -10)))
    sf.write(work / "mix.wav", master(x), A.SR, subtype="PCM_16")
    run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-y",
            "-i",
            str(picture),
            "-i",
            str(work / "mix.wav"),
            "-map",
            "0:v",
            "-map",
            "1:a",
            "-c:v",
            "copy",
            "-c:a",
            "aac",
            "-b:a",
            "256k",
            "-shortest",
            "-movflags",
            "+faststart",
            str(out),
        ]
    )
    return out
