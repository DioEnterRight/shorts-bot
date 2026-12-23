"""Local, deterministic Foley auditions. No generation service or account required.

python tools/sounds/synthesize.py "relay click" --out D:/auditions
"""
import argparse
import hashlib
import json
from pathlib import Path
import sys
import tempfile

import numpy as np
import soundfile as sf
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from pipeline.sound_judge import judge

SR = 48000
DURATIONS = {"relay click": .21, "bag thud": .57, "wooden tap": .32}
ALIASES = {"relay closes": "relay click", "sack lands": "bag thud", "wood tap": "wooden tap",
           "piece on board": "wooden tap"}


def effect(query):
    name = " ".join(query.casefold().split())
    name = ALIASES.get(name, name)
    if name not in DURATIONS:
        raise ValueError("No procedural match. Supported effects include " + ", ".join(DURATIONS))
    return name


def synthesize(query, seed):
    """Generate one 48 kHz mono take with an isolated random stream."""
    kind = effect(query)
    rng = np.random.default_rng(seed)
    x = np.zeros(round(SR * DURATIONS[kind]))
    scale = rng.uniform(.91, 1.10)
    decay = rng.uniform(.84, 1.16)

    def strike(at, strength, modes, band, rustle, duration):
        # A contact transient excites several independently damped material resonances.
        out = x[round(at * SR):]
        t = np.arange(len(out)) / SR
        hit = np.zeros_like(out)
        for freq, amp, tau in modes:
            hz = freq * scale * rng.uniform(.975, 1.025)
            hit += amp * np.sin(2 * np.pi * hz * t) * np.exp(-t / (tau * decay))
        filt = butter(2, band, btype="bandpass", fs=SR, output="sos")
        noise = sosfilt(filt, rng.standard_normal(len(t)))
        hit += rustle * noise * np.exp(-t / (duration * decay))
        out += strength * hit * (-np.expm1(-t / .00024))

    if kind == "relay click":
        # Armature travel, switch closure and a much softer contact bounce.
        modes = [(710, .48, .009), (1680, .4, .005), (3730, .22, .004)]
        strike(.004, .53, modes, (600, 6500), .53, .003)
        close = rng.uniform(.017, .026)
        strike(close, 1, modes, (900, 9400), .92, .004)
        strike(close + rng.uniform(.004, .008), .21, modes, (1300, 6800), .63, .002)
    elif kind == "bag thud":
        # A heavy soft contact followed by a settling rustle and small internal shifts.
        strike(.006, .65, [], (550, 4500), .30, .037)
        strike(.025, 1, [(78, .83, .064), (137, .42, .047), (268, .18, .021)],
               (90, 1300), 1.25, .037)
        for at in (.060, .092, .146, .195):
            strike(at + rng.uniform(-.008, .008), .42 * np.exp(-at * 7),
                   [(112, .55, .031)], (310, 4200), .9, .036)
    else:
        modes = [(325, .42, .030), (755, .62, .023), (1284, .35, .014), (2513, .14, .007)]
        strike(.004, 1, modes, (400, 6700), .96, .006)
        strike(rng.uniform(.024, .043), .12, modes, (940, 5300), .57, .004)

    ramp = np.sin(np.linspace(0, np.pi/2, round(.009 * SR))) ** 2
    x[-len(ramp):] *= ramp[::-1]
    # Leave 6 dB of true-peak headroom, including intersample peaks.
    return (x * (.5 / np.max(np.abs(resample_poly(x, 4, 1))))).astype(np.float32)


def audition(query, out, seed=0):
    kind = effect(query)
    if type(seed) is not int or seed < 0:
        raise ValueError("Seed must be a non-negative integer")
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    folder = Path(tempfile.mkdtemp(prefix=kind.replace(" ", "-") + "-", dir=out))
    rows = []
    for i in range(seed, seed + 4):
        wav = folder / f"take-{i}.wav"
        x = synthesize(kind, i)
        sf.write(wav, x, SR, subtype="PCM_24")
        result = judge(wav)
        rows.append(dict(seed=i, file=wav.name, sha256=hashlib.sha256(wav.read_bytes()).hexdigest(),
                         peak_sample=int(np.argmax(np.abs(x))), verdict=result))
    manifest = folder / "audition.json"
    manifest.write_text(json.dumps(dict(query=query, kind=kind, sample_rate=SR, takes=rows),
                                   allow_nan=False, indent=2), encoding="utf8")
    return manifest


# ---- Physics foley: a sound built from what the 3D scene knows (material, size in metres, strike speed in m/s, distance in metres).
# Modal synthesis: the object and the surface it hits ring at the frequencies that beam, plate and shell theory give for their
# size, and one Hertz contact pulse drives both, so a harder or faster blow is brighter and a bigger thing is lower.
# Every function is a pure function of its inputs and the seed.
#             Young's modulus Pa, density, Poisson, internal loss, restitution
MATERIALS = {"wood": (11e9, 620, .35, .018, .45), "metal": (200e9, 7800, .29, .0004, .60), "glass": (68e9, 2500, .22, .0010, .55),
             "brass": (100e9, 8500, .34, .0002, .55), "clay": (16e9, 1900, .20, .0065, .30), "stone": (45e9, 2600, .25, .012, .30),
             "cloth": (4e5, 220, .30, .60, .02), "earth": (3e7, 1600, .35, .45, .05)}
#             size m, thickness m of the surface that is hit
SURFACES = {"wood": (.7, .022), "metal": (.8, .004), "stone": (.9, .06), "clay": (.4, .02), "earth": (1.2, .2), "glass": (.6, .008),
            "brass": (.4, .004), "cloth": (.8, .05)}
SHAPES = {"bar": .12, "plate": .035, "vessel": .035, "block": .45, "coin": .075}  # thickness as a share of the size
AIR = 343.


def _modes(material, size, thick, shape, rng):
    """(frequency, amplitude, decay time) of every resonance below 17 kHz, from thin beam, free plate or ring theory."""
    E, rho, nu, loss, _ = MATERIALS[material]
    if shape in ("bar", "block"):
        b = np.r_[4.730, 7.853, 10.996, 14.137, (np.arange(5, 25) + .5) * np.pi]
        # A stubby block is far softer than a thin beam in its high modes (shear), so the series closes up.
        f = b ** 2 / (2 * np.pi * size ** 2) * np.sqrt(E * thick ** 2 / (12 * rho)) / np.sqrt(1 + (b * thick / size) ** 2 / 3)
        shape_at = np.abs(np.cos(b * rng.uniform(.05, .45)))
    elif shape == "vessel":
        n = np.arange(2, 26)
        f = thick / (np.sqrt(12) * (size / 2) ** 2) * np.sqrt(E / (rho * (1 - nu ** 2))) * n * (n ** 2 - 1) / np.sqrt(n ** 2 + 1) / (2 * np.pi)
        # No cup or bell is perfectly round: each mode is a pair a hair apart, which is what makes a bell beat.
        split = 1 + rng.uniform(.0008, .0045, len(n))
        share = rng.uniform(.25, .75, len(n))
        f, shape_at = np.r_[f, f * split], np.r_[share, 1 - share]
    else:
        lam = np.r_[13.47, 19.60, 24.27, 34.80, 34.80, 61.09, 61.09, 63.69, 69.27, 77.17, 77.17, 105.5, 105.5, 117.1, 122.4, 130.,
                    np.linspace(145, 900, 44)]
        f = lam / (2 * np.pi * size ** 2) * np.sqrt(E * thick ** 2 / (12 * rho * (1 - nu ** 2)))
        shape_at = rng.uniform(.15, 1, len(f))
    f = f * rng.uniform(.985, 1.015, len(f))
    keep = (f > 35) & (f < 17000)
    f, shape_at = f[keep], shape_at[keep]
    ka = 2 * np.pi * f / AIR * size / 2
    radiate = ka ** 2 / (1 + ka ** 2)  # a thing much smaller than the wavelength hardly moves the air
    tau = 1 / (np.pi * f * loss + .25 + 60 * loss + 1.2 * radiate)
    return f, shape_at * radiate / np.sqrt(1 + f / 2500), tau


def _contact(material, on, size, thick, speed):
    """Hertz contact time in seconds and the mass in kg: soft, heavy or slow means long and dull."""
    E1, rho, n1, _, _ = MATERIALS[material]
    E2, _, n2, _, _ = MATERIALS[on]
    mass = rho * size ** 2 * thick * .6
    E = 1 / ((1 - n1 ** 2) / E1 + (1 - n2 ** 2) / E2)
    radius = max(thick / 2, .002)
    return float(np.clip(2.87 * (mass ** 2 / (radius * E ** 2 * max(speed, .05))) ** .2, 3e-5, .045)), mass


def _ring(modes, pulse, n):
    f, a, tau = modes
    t = np.arange(n) / SR
    out = np.zeros(n)
    for hz, amp, decay in zip(f, a, tau):
        m = min(n, int(decay * 9 * SR) + 1)
        out[:m] += amp * np.sin(2 * np.pi * hz * t[:m]) * np.exp(-t[:m] / decay)
    return fftconvolve(out, pulse)[:n]


def _strike(material, size, speed, on, shape, seconds, rng, held=0.):
    """One blow at t=0: object, surface and the click of the object stopping, all from the same contact pulse."""
    n = round(seconds * SR)
    thick = size * SHAPES[shape]
    tau, mass = _contact(material, on, size, thick, speed)
    w = max(3, round(tau * SR))
    pulse = np.sin(np.linspace(0, np.pi, w)) ** 1.5
    pulse *= speed ** 1.2 / pulse.sum()
    soft = MATERIALS[material][3] > .3
    out = np.zeros(n)
    if not soft:
        f, a, d = _modes(material, size, thick, shape, rng)
        out += _ring((f, a, 1 / (1 / d + held)), pulse, n)
    s_size, s_thick = SURFACES[on]
    f, a, d = _modes(on, s_size, s_thick, "plate", rng)
    give = min(1., mass / (mass + MATERIALS[on][1] * s_size ** 2 * s_thick * .05))
    out += 1.6 * give * _ring((f, a, 1 / (1 / d + 45)), pulse, n)  # a floor or table is held along its edges
    # The sudden stop pushes air directly; for small hard things this click is most of the sound.
    click = np.gradient(np.r_[0, pulse, 0]) * w * .25
    out[:min(n, len(click))] += click[:n]
    t = np.arange(n) / SR
    rough = sosfilt(butter(2, (180, min(9000, 1.2 / tau + 900)), btype="bandpass", fs=SR, output="sos"), rng.standard_normal(n))
    out += speed ** 1.2 * (.5 if soft else .05) * rough * np.exp(-t / (tau * (2.2 if soft else 1.2) + .002))
    if soft:  # a full sack or a coat: one heavy push of air, then the cloth settles
        out += speed ** 1.2 * 1.1 * np.sin(2 * np.pi * np.clip(.45 / tau, 45, 190) * t) * np.exp(-t / (tau * 2.5))
        for at in rng.uniform(.04, .28, 5):
            k = round(at * SR)
            if k < n:
                out[k:] += speed * .10 * rough[:n - k] * np.exp(-t[:n - k] / .03)
    return out


def _space(x, distance, room, rng):
    """Air, the bounce off the ground and the room, all from the distance in metres."""
    n = len(x)
    f = np.fft.rfftfreq(2 * n, 1 / SR)
    air = 10 ** (-(.0011 * (f / 1000) ** 1.8) * distance / 2)
    late = np.sqrt(distance ** 2 + 2.6 ** 2) - distance
    y = np.fft.irfft(np.fft.rfft(x, 2 * n) * air * (1 + .35 * np.exp(-2j * np.pi * f * late / AIR)), 2 * n)[:n]
    if room > 0:
        t = np.arange(round(min(room * 1.2, n / SR) * SR)) / SR
        tail = sosfilt(butter(1, (250, 5200), btype="bandpass", fs=SR, output="sos"), rng.standard_normal(len(t))) * np.exp(-6.9 * t / room)
        tail[:round(.006 * SR)] = 0
        wet = fftconvolve(y, tail / np.sqrt((tail ** 2).sum()))[:n]
        y = y + wet * min(.5, .06 * np.sqrt(distance))
    return y / max(distance, .3)


def impact(material="wood", size=.1, speed=1.5, distance=1.5, on="wood", shape="block", seconds=None, bounces=None, held=0., room=.35,
           repeat=1, gap=.5, seed=0):
    """Something of this material and size (its longest side) hits a surface at this speed, and bounces as its material does.
    repeat and gap make knocks or steps; held is extra damping per second, for a thing in a hand."""
    rng = np.random.default_rng(seed)
    e = np.sqrt(MATERIALS[material][4] * MATERIALS[on][4]) * rng.uniform(.9, 1.1)
    count = bounces if bounces is not None else int(rng.integers(1, 4)) if e > .3 else 0
    total = seconds or gap * (repeat - 1) + (1.6 if MATERIALS[material][3] < .002 else .8 if MATERIALS[material][3] < .1 else .6)
    out = np.zeros(round(total * SR))
    for blow in range(repeat):
        at = .004 + gap * blow * rng.uniform(.95, 1.05)
        v = speed * (rng.uniform(.8, 1.1) if blow else 1)
        for k in range(count + 1):
            i = round(at * SR)
            if i >= len(out) - 64 or v < .04:
                break
            out[i:] += _strike(material, size, v, on, shape, (len(out) - i) / SR, rng, held)
            v *= e
            at += 2 * v / 9.81 * rng.uniform(.92, 1.08)
    return _space(out, distance, room, rng)


def shatter(material="glass", size=.12, speed=4., distance=1.5, on="stone", seconds=1.6, room=.35, seed=0):
    """A brittle thing breaks: the crack, then every shard lands as its own small plate, small ones later and higher."""
    if material not in ("glass", "clay"):
        raise ValueError("Only glass and clay shatter")
    rng = np.random.default_rng(seed)
    n = round(seconds * SR)
    out = np.zeros(n)
    i = round(.004 * SR)
    out[i:] += _strike(material, size, speed, on, "vessel", (n - i) / SR, rng, 60.)
    count = int(np.clip(26 * speed * (1.4 if material == "glass" else .55), 12, 150))
    pieces = np.clip(size * .55 * rng.random(count) ** 1.5, .008, size * .5)
    for piece in pieces:
        v = speed * rng.uniform(.12, .5)
        at = rng.exponential(.13 if material == "glass" else .09) + .004
        for _ in range(3):
            k = round(at * SR)
            if k >= n - 200 or v < .15:
                break
            m = min(n - k, round(.35 * SR))
            out[k:k + m] += .55 * _strike(material, piece, v, on, "plate", m / SR, rng, 14.)
            v *= .45
            at += 2 * v / 9.81 + rng.uniform(.004, .03)
    crack = sosfilt(butter(2, (900, 15000), btype="bandpass", fs=SR, output="sos"), rng.standard_normal(n)) * np.exp(-np.arange(n) / SR / .014)
    out[i:] += .5 * speed ** 1.2 * crack[:n - i]
    return _space(out, distance, room, rng)


def pour(height=.09, radius=.033, seconds=2.5, distance=.6, room=.25, seed=0):
    """Liquid into a glass: Minnaert bubbles and a stream, heard through the air left in the glass. That column gets shorter, so the pitch climbs."""
    rng = np.random.default_rng(seed)
    n = round(seconds * SR)
    t = np.arange(n) / SR
    x = .16 * sosfilt(butter(1, (500, 9000), btype="bandpass", fs=SR, output="sos"), rng.standard_normal(n))
    for at in np.sort(rng.uniform(0, seconds, int(420 * seconds))):
        r = np.clip(rng.lognormal(np.log(1.5), .5), .35, 6)  # bubble radius in mm
        f = 3260 / r
        i = round(at * SR)
        m = min(n - i, round(.045 * SR))
        s = t[:m]
        x[i:i + m] += .12 * r ** .8 * np.sin(2 * np.pi * f * s * (1 + 1.3 * s)) * np.exp(-s * (.13 * f + .0072 * f ** 1.5 / 10))
    size, hop = 2048, 512
    window = np.sin(np.pi * (np.arange(size) + .5) / size)
    padded, y = np.pad(x, size), np.zeros(n + 3 * size)
    f = np.fft.rfftfreq(size, 1 / SR)
    for i in range(0, n + size, hop):
        level = np.clip((i - size) / n, 0, 1) * .85  # how full
        column = height * (1 - level) + .61 * radius
        gain = np.full(len(f), .22)
        for k in (1, 3, 5):
            ring = k * AIR / (4 * column)
            gain += 2.4 / k / (1 + ((f - ring) / (.035 * ring + 40)) ** 2)
        y[i:i + size] += np.fft.irfft(np.fft.rfft(padded[i:i + size] * window) * gain) * window
    y = y[size:size + n] * np.minimum(1, t / .05) * np.minimum(1, (seconds - t) / .12)
    return _space(y, distance, room, rng)


def whistle(seconds=2.2, pitch=2900., distance=2., room=.45, seed=0):
    """A pressure cooker lets go: a steam jet past the weight. Pressure sets both the hiss and the pitch, and the weight rattles."""
    rng = np.random.default_rng(seed)
    n = round(seconds * SR)
    t = np.arange(n) / SR
    rise, fall = .22 * rng.uniform(.8, 1.2), .30
    p = np.clip(t / rise, 0, 1) ** .7 * np.clip((seconds - .05 - t) / fall, 0, 1) ** .8
    flutter = np.interp(t, np.linspace(0, seconds, int(seconds * 28) + 2), rng.standard_normal(int(seconds * 28) + 2))
    f = pitch * rng.uniform(.93, 1.07) * (.72 + .28 * np.sqrt(p)) * (1 + .006 * flutter)
    phase = 2 * np.pi * np.cumsum(f) / SR
    tone = np.sin(phase) + .35 * np.sin(2 * phase) + .12 * np.sin(3 * phase)
    hiss = sosfilt(butter(2, (1800, 15000), btype="bandpass", fs=SR, output="sos"), rng.standard_normal(n))
    rattle = 1 + .25 * np.sin(2 * np.pi * np.cumsum(23 + 3 * flutter) / SR)
    return _space((np.clip(p - .25, 0, 1) * tone * rattle + .55 * p * hiss), distance, room, rng)


def horn(seconds=1.1, pitch=415., beeps=2, distance=6., room=.3, seed=0):
    """A small electric vehicle horn: a steel diaphragm slaps its stop once per cycle and a short flared pipe picks out the upper harmonics."""
    rng = np.random.default_rng(seed)
    n = round(seconds * SR)
    t = np.arange(n) / SR
    out = np.zeros(n)
    each = seconds / beeps
    f0 = pitch * rng.uniform(.94, 1.06)
    for k in range(beeps):
        start, stop = k * each + .01, k * each + each * rng.uniform(.66, .78)
        env = np.clip((t - start) / .012, 0, 1) * np.clip((stop - t) / .025, 0, 1)
        f = f0 * (1 - .06 * np.exp(-np.clip(t - start, 0, None) / .02))
        phase = 2 * np.pi * np.cumsum(f) / SR
        for h in range(1, int(9000 / f0)):
            hz = h * f0
            body = 1 / (1 + ((hz - 2300) / 900) ** 2) + .55 / (1 + ((hz - 3700) / 700) ** 2) + .16
            out += env * body * np.sin(h * phase + h * h * .3)
    return _space(out, distance, room, rng)


PHYSICS = {"impact": impact, "shatter": shatter, "pour": pour, "whistle": whistle, "horn": horn}


def physics(event, seed=0):
    """One 48 kHz mono take from a scene event, e.g. dict(type="impact", material="brass", size=.03, speed=2, distance=1, on="wood")."""
    event = dict(event)
    kind = event.pop("type", "impact")
    if kind not in PHYSICS:
        raise ValueError("No physics for " + str(kind))
    for key in ("material", "on"):
        if event.get(key, "wood") not in MATERIALS:
            raise ValueError("Unknown material " + str(event[key]))
    if any(isinstance(v, (int, float)) and (not np.isfinite(v) or v < 0) for v in event.values()) or not 0 < event.get("size", .1) <= 5:
        raise ValueError("Sizes, speeds and distances must be sensible positive numbers")
    x = PHYSICS[kind](seed=seed, **event)
    x = x - x.mean()
    ramp = np.sin(np.linspace(0, np.pi/2, round(.02 * SR))) ** 2
    x[-len(ramp):] *= ramp[::-1]
    head = round(.002 * SR)
    x[:head] *= np.linspace(0, 1, head)
    return (x * (.5 / np.max(np.abs(resample_poly(x, 4, 1))))).astype(np.float32)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("query")
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--seed", type=int, default=0)
    args = parser.parse_args()
    try:
        print(audition(args.query, args.out, args.seed))
    except ValueError as error:
        parser.error(str(error))
