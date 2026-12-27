"""Measure the actual trimmed cue. Listening, picture fit and CLAP are separate evidence.

Give judge() a path or the result of measure(). A reviewed preview is never a final
approval without a calibrated CLAP comparison. No microphone, model or network required.
"""
from __future__ import annotations

import math
import subprocess
import tempfile
from contextlib import contextmanager
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import resample_poly

from . import sz_loud


@contextmanager
def _open(path):
    """Keep native rate and channel count even for formats libsndfile cannot read."""
    path = Path(path).resolve(strict=True)
    try:
        f = sf.SoundFile(path)
    except sf.LibsndfileError:
        with tempfile.TemporaryDirectory() as folder:
            wav = Path(folder) / "decoded.wav"
            subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-xerror", "-protocol_whitelist", "file",
                            "-i", str(path), "-map", "0:a:0", "-c:a", "pcm_f32le", str(wav)],
                           check=True, capture_output=True, timeout=180)
            with sf.SoundFile(wav) as f:
                yield f
        return
    with f:
        yield f


def _db(amp):
    return 20 * math.log10(max(float(amp), 1e-9))


def _chunks(f):
    """Ten seconds at a time, with context for the peak filter and 400 ms loudness windows."""
    width, pad = f.samplerate * 10, round(.4 * f.samplerate)
    segment = f.read(width + pad, dtype="float32", always_2d=True)
    start = 0
    while start < len(segment):
        if not np.isfinite(segment).all():
            raise ValueError("Nonfinite audio samples")
        yield segment, start, min(start + width, len(segment))
        if len(segment) <= start + width:
            return
        tail = segment[start + width - pad:]
        segment = np.concatenate([tail, f.read(width, dtype="float32", always_2d=True)])
        start = pad


def _power(segment, start, stop, sr):
    # The film mixer duplicates mono, whereas library LUFS describe the source.
    x = resample_poly(segment, sz_loud.SR, sr, axis=0) if sr != sz_loud.SR else segment
    power = sz_loud.blocks(x)
    if segment.shape[1] == 1:
        power *= .5
    return power[round(start * 10 / sr):math.ceil(stop * 10 / sr)]


def _envelope(x, sr):
    """20 ms RMS blocks and a broadband-noise estimate from the geometric mean spectrum."""
    width = min(len(x), max(1, round(.02 * sr)))
    frames = x[:len(x) // width * width].reshape(-1, width, x.shape[1])
    rms = np.sqrt(np.mean(frames.astype(float) ** 2, axis=(1, 2)))
    # A held note has a high RMS floor but very little broadband noise.
    sampled = frames[::max(1, len(frames) // 50)]
    spectrum = abs(np.fft.rfft(sampled * np.hanning(width)[None, :, None], axis=1)) ** 2
    power = spectrum.mean(2) + 1e-18
    flatness = np.exp(np.log(power).mean(1)) / power.mean(1)
    return rms, flatness


def _edge(x, sr):
    """Include a sharp onset one or two samples inside a nominally zero cut."""
    boundary = float(np.max(abs(x[0])))
    if len(x) < 16:
        return boundary
    jumps = abs(np.diff(x[:max(16, sr // 50)], axis=0))
    margin = min(len(jumps) // 2, max(2, sr // 4000))
    abrupt = np.max(jumps[:margin], axis=0)
    normal = np.percentile(jumps[margin:], 99.5, axis=0)
    return max(boundary, float(np.max(np.where(abrupt > normal * 3, abrupt, 0))))


def measure(path):
    """Return JSON-safe native cue measurements. Levels are dBFS except LUFS and dBTP."""
    levels, flats, powers = [], [], []
    peak, clipped, samples = -180., 0, 0
    with _open(path) as f:
        sr, channels = f.samplerate, f.channels
        bits = {"PCM_U8": 8, "PCM_S8": 8, "PCM_16": 16, "PCM_24": 24, "PCM_32": 32}.get(f.subtype)
        positive = 1 - 2 ** (1 - bits) if bits else 1.
        for block, a, b in _chunks(f):
            x = block[a:b]
            if samples == 0:
                first = x[0].copy()
                start_edge = _edge(x, sr)
            last = x[-1].copy()
            samples += len(x)
            clipped += int(np.count_nonzero((x >= positive) | (x <= -1)))
            peak = max(peak, _db(np.max(abs(resample_poly(block, 4, 1, axis=0)[4*a:4*b]))))
            powers.extend(_power(block, a, b, sr))
            rms, flat = _envelope(x, sr)
            levels.extend(rms)
            flats.extend(flat)
    if not samples:
        raise ValueError("Empty audio")
    power = np.array(powers)
    power = power[power > 10 ** ((-70 + .691) / 10)]
    lufs = sz_loud.db(power[power > power.mean() * .1].mean()) if len(power) else -99.
    levels = np.array(levels)
    active = np.flatnonzero(levels > 10 ** (-55 / 20))
    gap = max(np.diff(active) - 1, default=0) * .02
    silent = 1 - len(active) / len(levels)
    floor = _db(np.percentile(levels, 10))
    active_db = _db(np.percentile(levels[active], 95)) if len(active) else -180.
    # Flatness distinguishes a high hiss floor from a sustained pitched sound.
    noisy = floor > -55 and active_db - floor < 10 and np.median(flats) > .25
    edge = _db(max(start_edge, _edge(block[:b][::-1], sr)))
    seam = _db(np.max(abs(last - first)))
    penalties = (.35 * bool(clipped) + .15 * (peak > -1) + .15 * (sr < 44100) +
                 .1 * (edge > -42) + .1 * (gap >= .4) + .25 * noisy + .1 * silent)
    quality = max(0., 1 - penalties) if len(active) else 0.
    return dict(duration=samples / sr, sample_rate=sr, channels=channels, lufs=lufs, peak_db=peak,
                clipped=clipped, silence_ratio=silent, internal_silence=float(gap), noise_floor=floor,
                active_db=active_db, noisy=bool(noisy), edge_db=edge, seam_db=seam, quality=float(quality))


def spectrogram(path, out):
    """Write a time/frequency panel spanning the complete cue, retaining anti-phase channels."""
    from PIL import Image, ImageDraw

    frames = []
    with _open(path) as f:
        sr, n = f.samplerate, f.frames
        if not n:
            raise ValueError("Empty audio")
        width = min(n, 1024)
        window = np.hanning(width)[:, None]
        for pos in np.linspace(0, n - width, min(960, n - width + 1), dtype=int):
            f.seek(int(pos))
            x = f.read(width, dtype="float32", always_2d=True)
            power = np.abs(np.fft.rfft(x * window, axis=0)) ** 2
            frames.append(power.mean(1))
    db = 10 * np.log10(np.asarray(frames).T[::-1] + 1e-16)
    pixels = np.clip((db - max(-80., db.max()) + 80) / 80, 0, 1)
    colors = np.array([[7, 11, 24], [31, 65, 121], [152, 56, 121], [244, 116, 65], [255, 248, 200]])
    rgb = np.stack([np.interp(pixels * 4, np.arange(5), c) for c in colors.T], axis=2)
    img = Image.new("RGB", (1000, 376), "#070b18")
    img.paste(Image.fromarray(rgb.astype(np.uint8)).resize((960, 320)), (20, 28))
    draw = ImageDraw.Draw(img)
    draw.text((20, 6), f"{sr/2000:g} kHz   |   -80 to 0 dB relative to peak", fill="white")
    draw.text((20, 354), "0 Hz   |   0 s", fill="white")
    draw.text((980, 354), f"{n/sr:.3f} s", anchor="ra", fill="white")
    out = Path(out)
    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(out, "PNG")
    return out


def _score(value):
    return isinstance(value, (int, float, np.integer, np.floating)) and not isinstance(value, bool) and -1 <= value <= 1


def calibrate(pairs):
    """Choose the strictest cosine cutoff maximizing balanced accuracy on 50+ labeled pairs."""
    pairs = list(pairs)
    if len(pairs) < 50 or any(not _score(s) or type(label) is not bool for s, label in pairs):
        raise ValueError("Need at least 50 reviewed (cosine, bool) pairs")
    scores = np.array([s for s, _ in pairs])
    labels = np.array([label for _, label in pairs])
    if labels.all() or not labels.any():
        raise ValueError("Need both matching and mismatched pairs")

    def accuracy(t):
        return ((scores[labels] >= t).mean() + (scores[~labels] < t).mean()) / 2

    cut = max(np.unique(scores), key=lambda t: (accuracy(t), t))
    if accuracy(cut) <= .5:
        raise ValueError("Calibration does not separate matches from mismatches")
    return float(cut)


def judge(path_or_metrics, *, kind="sfx", duration=None, quiet_background=False, loop=False,
          clap=None, threshold=None, vocals=None, tempo_ok=None, mood_ok=None, indian_required=False,
          indian_ok=None, review=None, attempt=1):
    """Return signal, preview and final verdicts for a prepared cue, never for an untrimmed parent.

    quiet_background=True certifies no higher-rate version exists for this quiet ambience.
    review holds the listener's explicit checks and notes. Missing evidence remains pending.
    A final pass also needs the cosine score and the cutoff returned by calibrate().
    """
    if kind not in ("sfx", "music", "ambience"):
        raise ValueError("Unknown cue kind")
    if type(attempt) is not int or not 1 <= attempt <= 5:
        raise ValueError("Only five attempts per cue")
    if duration is not None and (duration <= 0 or not math.isfinite(duration)):
        raise ValueError("Invalid duration")
    m = path_or_metrics if isinstance(path_or_metrics, dict) else measure(path_or_metrics)
    fields = ("duration", "sample_rate", "peak_db", "clipped", "edge_db", "seam_db", "internal_silence",
              "silence_ratio", "noise_floor", "lufs")
    if (any(not math.isfinite(m.get(key, math.nan)) for key in fields) or m["duration"] <= 0
            or m["sample_rate"] <= 0 or not 0 <= m["silence_ratio"] <= 1 or type(m.get("noisy")) is not bool):
        raise ValueError("Invalid or incomplete cue measurements")
    failures = []
    if m["clipped"]:
        failures.append("clipped samples")
    if m["peak_db"] > -1:
        failures.append("true peak above -1 dBTP")
    if m["sample_rate"] < 44100 and not (kind == "ambience" and quiet_background is True):
        failures.append("sample rate below 44.1 kHz")
    if m["silence_ratio"] == 1:
        failures.append("silent cue")
    if m["internal_silence"] >= .4:
        failures.append("internal silence of 400 ms or more")
    if m["edge_db"] > -42:
        failures.append("abrupt trim edge")
    if m["noisy"] and not (kind == "ambience" and quiet_background is True):
        failures.append("high broadband noise floor")
    if loop and m["seam_db"] > -45:
        failures.append("loop discontinuity")
    if duration is not None and m["duration"] + 1 / m["sample_rate"] < duration and not loop:
        failures.append("shorter than cue")
    machine_ok = not failures
    if kind == "music":
        if vocals is not False:
            failures.append("vocals present or unchecked")
        if tempo_ok is not True or mood_ok is not True:
            failures.append("tempo and mood not confirmed")
        if indian_required and indian_ok is not True:
            failures.append("Indian instrumentation not confirmed")
    review = review or {}
    checks = ["listened", "spectrogram", "fit", "clear", "repetition_ok"]
    if loop:
        checks.append("loop_ok")
    missing = [key for key in checks if review.get(key) is not True]
    notes = review.get("notes")
    if not isinstance(notes, str) or not notes.strip():
        missing.append("notes")
    if missing:
        failures.append("review missing or failed: " + ", ".join(missing))
    preview_ok = not failures
    if not _score(clap) or not _score(threshold):
        failures.append("missing valid CLAP score or calibrated threshold")
    elif clap < threshold:
        failures.append("CLAP match below threshold")
    status = "pass" if not failures else ("not saved" if attempt == 5 else "fix")
    return dict(ok=not failures, machine_ok=machine_ok, preview_ok=preview_ok, reasons=failures,
                status=status, attempt=attempt, metrics=m, review=review,
                clap=float(clap) if _score(clap) else None, threshold=float(threshold) if _score(threshold) else None)
