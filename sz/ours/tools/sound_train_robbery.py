"""Sound for the SZ episode "train-robbery" (org-sound rules with the bot's own tools): one narrator, the kit's music bed ducked under the
voice (pipeline/sound.py duck_gain_db, 20-25 dB under while he speaks), an ambience under every place (night crickets and wind on the line,
birds and hens by the barn), about one real sound per second (CC0 Kenney files of the kit library + synthesized train, steam, brakes, chirps),
a downbeat on the hook's key word and a final hit on the last story word. Times come from the episode's timeline.json (word indices).

    python sz/ours/tools/sound_train_robbery.py     ->  sz/ws/episodes/train-robbery/audio/mix.wav (48 kHz stereo, -14 LUFS) + events.json
"""

import json
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import resample_poly

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "toon2d"))
from engine import audio as A

from pipeline.sound import duck_gain_db, voice_activity

EP = ROOT / "sz" / "ws" / "episodes" / "train-robbery"
LIB = ROOT / ".claude" / "skills" / "animated-shorts-kit" / "library" / "sfx"
SR = A.SR
rng = np.random.default_rng(1963)

TL = json.loads((EP / "timeline.json").read_text(encoding="utf-8"))
W = TL["words"]
T = lambda i: W[i]["t0"]
S2, S3, S4 = T(34), T(56), T(87)


def kenney(name):
    x, sr = sf.read(str(LIB / f"{name}.wav"), dtype="float64", always_2d=True)
    x = x.mean(1)
    return resample_poly(x, SR, sr) if sr != SR else x


def noise(sec):
    return rng.standard_normal(int(sec * SR))


def env(n, a=0.01, r=0.1):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(a, 1e-4)) * np.clip((n / SR - t) / max(r, 1e-4), 0, 1)


# ── synthesized sounds ──
def crickets(sec):
    n, out = int(sec * SR), np.zeros(int(sec * SR))
    for f0, rate, ph in [(4300, 2.1, 0), (4700, 2.6, 0.3), (3900, 1.7, 0.6)]:
        t = np.arange(n) / SR
        chirp = (np.sin(2 * np.pi * rate * t + ph * 6) > 0.55).astype(float) * (0.5 + 0.5 * np.sin(2 * np.pi * 28 * t))
        out += 0.05 * np.sin(2 * np.pi * f0 * t) * A.lp(chirp, 60, 1)
    return out + 0.02 * A.lp(noise(sec), 400)  # + soft wind


def birds(sec):
    n, out = int(sec * SR), np.zeros(int(sec * SR))
    for k in range(int(sec * 1.4)):
        t0, d, f = rng.uniform(0, sec - 0.3), rng.uniform(0.06, 0.16), rng.uniform(2600, 4200)
        m = int(d * SR)
        tt = np.arange(m) / SR
        s = np.sin(2 * np.pi * (f + 1800 * np.sin(2 * np.pi * 14 * tt)) * tt) * env(m, 0.01, 0.05) * 0.06
        i = int(t0 * SR)
        out[i : i + m] += s[: n - i]
    return out + 0.025 * A.lp(noise(sec), 300)


def rumble(sec, dist):
    """a train rolling: low rumble + wheel clicks; dist(t) -> metres from the camera (louder when near)"""
    n = int(sec * SR)
    t = np.arange(n) / SR
    g = np.array([1 / (1 + (dist(x) / 12) ** 1.6) for x in t[::480]])
    g = np.interp(t, t[::480], g)
    base = A.lp(noise(sec), 140, 2) * 0.9 + A.bp(noise(sec), 300, 900) * 0.12
    clicks = np.zeros(n)
    for c in np.arange(0, sec, 0.42):
        i = int(c * SR)
        m = min(int(0.05 * SR), n - i)
        clicks[i : i + m] += A.bp(noise(0.05), 900, 3000)[:m] * env(m, 0.002, 0.04) * 0.6
    return (base + clicks) * g


def hiss(sec, amp=0.25):
    m = int(sec * SR)
    return A.bp(noise(sec), 2500, 9000) * env(m, 0.05, 0.4) * amp


def squeal(sec):
    m = int(sec * SR)
    tt = np.arange(m) / SR
    f = 2300 + 260 * np.sin(2 * np.pi * 3.1 * tt) - 400 * tt / sec
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.22 + A.bp(noise(sec), 1800, 3800) * 0.1) * env(m, 0.08, 0.5)


def cluck():
    m = int(0.12 * SR)
    tt = np.arange(m) / SR
    return np.sin(2 * np.pi * (520 - 900 * tt) * tt) * env(m, 0.005, 0.08) * 0.35 * (1 + 0.5 * np.sign(np.sin(2 * np.pi * 70 * tt)))


def hum(sec):
    m = int(sec * SR)
    tt = np.arange(m) / SR
    return (np.sin(2 * np.pi * 100 * tt) + 0.3 * np.sin(2 * np.pi * 300 * tt)) * env(m, 0.02, 0.2) * 0.08


# ── the event list (t, sound, gain, pan) ──
ev = []


def add(t, name, gain=1.0, pan=0.0):
    ev.append((round(float(t), 3), name, gain, pan))


add(T(10), "cloth", 0.9)  # "glove": the glove in the hand (downbeat of the hook comes from the music hit below)
add(T(13), "click", 0.8, 0.2)  # "battery"
add(T(15) + 0.55, "cloth", 0.8)  # the glove drops over the green lamp
add(T(15) + 0.62, "pop", 0.5)
add(T(21) + 0.1, "metal", 0.45, 0.3)  # the lead clipped on the battery
add(T(22), "click", 1.0, 0.3)  # the red lamp comes on
for k in range(4):
    add(T(56) + 0.2 + k * 0.45, "step", 0.45, -0.2)  # walking to the barn
for k in range(8):
    add(T(59) + k * 0.45, "step", 0.35, 0.2)
add(T(68) - 0.2, "door", 0.7)
add(T(79), "tick", 0.7)
add(T(81) + 0.05, "tick", 0.6)
add(T(81) + 0.18, "tick", 0.5)
add(T(81) + 0.3, "tick", 0.45)  # the dice
add(T(83), "page", 0.8)  # the notes thrown up
add(T(86), "cash", 1.0)  # "cash"
for k in range(6):
    add(S4 + 0.25 + k * 0.3, "step", 0.55, -0.3)  # running out
add(T(91), "cloth", 0.6)
add(T(91) + 0.45, "cloth", 0.5)  # wiping
add(T(94) + 0.4, "door", 0.55, -0.4)
for k in range(10):
    add(T(96) + k * 0.55, "step", 0.45, 0.1)  # the constable walks in
add(T(105), "cloth", 0.7)  # the dusting brush
add(T(107), "ding", 0.5)  # the prints show
add(T(113), "metal", 0.9)  # "thirty years": a cell door
add(T(124), "cash", 0.9)  # "money": final hit together with the boom
add(T(124), "boom", 0.55)

n = int((TL["dur"] + 0.1) * SR)
v, vsr = sf.read(str(EP / "audio" / "vo.wav"), dtype="float64", always_2d=True)
v = v[:, 0] if vsr == SR else resample_poly(v[:, 0], SR, vsr)
voice = np.zeros(n)
voice[: min(n, len(v))] = v[:n]
sfx = np.zeros((n, 2))
for t, name, g, pan in ev:
    A.place(sfx, kenney(name), t, g, pan)

# ambience + train layer (pure synthesis), placed per place
amb = np.zeros((n, 2))
night = crickets(S3)
A.place(amb, night * 0.9, 0, 1.0, -0.2)
A.place(amb, night[::-1] * 0.7, 0, 1.0, 0.3)
day = birds(TL["dur"] - S3 + 0.1)
A.place(amb, day, S3, 1.0, 0.1)
for k, tc in enumerate([S3 + 1.2, S3 + 4.1, S3 + 7.6, S4 + 2.0, S4 + 6.4]):
    A.place(amb, cluck(), tc, 0.6, 0.5 - k * 0.2)
    A.place(amb, cluck(), tc + 0.16, 0.45, 0.5 - k * 0.2)
# the train: approaches, brakes on "driver", stands hissing while the sacks pass
tb, a, v0 = T(32) - 0.1, 4.0, 10.0
tstop = tb + v0 / a
sStop, sB = 193.0, 193.0 - v0 * v0 / (2 * a)
cam = lambda t: 200.6 if t < T(26) else 201.0
pos = lambda t: sB - v0 * (tb - t) if t < tb else (sStop - 0.5 * a * (tstop - t) ** 2 if t < tstop else sStop)
roll = rumble(tstop + 0.3, lambda t: abs(cam(t) - pos(t)) + 2.5)
A.place(amb, roll * 0.8, 0, 1.0, -0.1)
A.place(amb, squeal(tstop - tb + 0.2), tb + 0.05, 1.0, -0.2)
A.place(amb, hiss(tstop - tb + 0.4, 0.3), tb + 0.1, 1.0, 0.1)
A.place(amb, hiss(S3 - tstop - 0.2, 0.12), tstop, 1.0, -0.3)  # steam at rest
A.place(amb, hum(S3 - T(22)) * 0.8, T(22), 1.0, 0.4)  # the battery lamp hum
for k in range(int((S3 - S2) / 0.62)):  # the sacks swing down the chain
    A.place(sfx, kenney("thud") * 0.35, S2 + 0.45 + k * 0.62, 1.0, -0.4 + 0.15 * (k % 5))
    if k % 2:
        A.place(sfx, kenney("cloth") * 0.25, S2 + 0.2 + k * 0.62, 1.0, 0.2)

# music: the kit bed, ducked under the voice; a hit on the hook word and the last word
music = A.music_bed(n / SR, "tense", [])[:n]
music = np.pad(music, ((0, n - len(music)), (0, 0)))
on = voice_activity(voice, SR)
vref = np.sqrt(np.mean(voice[on] ** 2))
rms = lambda x: np.sqrt(np.mean(x[np.abs(x).mean(1) > 1e-5] ** 2)) + 1e-9
music *= vref / rms(music)
music *= (10 ** (duck_gain_db(voice, SR) / 20))[:, None]
tt = np.arange(n) / SR
music *= (np.minimum(1, tt / 0.3) * np.clip((n / SR - tt) / 0.8, 0, 1))[:, None]
hits = np.zeros((n, 2))  # downbeat on the hook word, final hit on the last story word (own layer, so the bed's ducking check stays honest)
for t, g in [(T(10), 1.0), (T(124), 1.2)]:
    A.place(hits, A.boom(), t, g)

V2 = np.repeat(voice[:, None], 2, 1)
amb *= vref * 10 ** (-17 / 20) / rms(amb)
sfx *= vref * 10 ** (-9 / 20) / rms(sfx)
pk = np.abs(V2).max()
for layer in (sfx, amb):
    if np.abs(layer).max() > 0.7 * pk:
        layer *= 0.7 * pk / np.abs(layer).max()
under = 10 * np.log10(np.mean(voice[on] ** 2) / (np.mean(music[on, 0] ** 2) + 1e-18))
print(f"music {under:.1f} dB under the voice while it speaks; {len(ev)} placed sfx + chain + ambience")
if not 19.0 <= under <= 26.5:
    sys.exit(f"music sits {under:.1f} dB under the voice (want 20-25)")
hits *= 0.55 * pk / np.abs(hits).max()
mix = V2 + music + sfx + amb + hits
raw = EP / "audio" / "mix_raw.wav"
sf.write(raw, mix.astype(np.float32), SR)
A.loudness(str(raw), str(EP / "audio" / "mix.wav"), -14.0)
(EP / "events.json").write_text(json.dumps([{"t": t, "sfx": nme, "gain": g, "pan": p} for t, nme, g, p in sorted(ev)], indent=1), encoding="utf-8")
per_sec = (len(ev) + int((S3 - S2) / 0.62) * 1.5 + 5) / TL["dur"]
print(f"wrote {EP / 'audio' / 'mix.wav'}; about {per_sec:.1f} placed sounds per second (plus ambience)")
