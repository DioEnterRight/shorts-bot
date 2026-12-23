"""A/B of the sound library: the same film, clock, narration, cue list, levels and mixer, once more with the sounds the bot had before the library.

  python sz/ours/sound/ab_kenney.py <episode with a finished final mix> <out folder>      needs librosa (it measures the old music as library_index.py does)

Writes two episodes beside each other, each with its own library folder, mix, stems and mix_report.json (the mixer's own checks, nothing changed in them):
  old     the 19 Kenney effects of library/sfx, the synthesized night, birds, train and steam of the first train film, the kit's synthesized "tense" music
  oldsfx  the same old effects under the library's music: tells which half of the library made a difference
A cue the old set had nothing for (a sigh, a riser) is left out, as it was in the old film; its number is printed.
"""

from __future__ import annotations

import ast
import hashlib
import json
import shutil
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parents[3]
sys.path[:0] = [str(ROOT), str(ROOT / "toon2d"), str(Path(__file__).parent)]
from engine import audio as A

from pipeline import sz_sound as S

SR = S.SR
KENNEY = S.LIB / "sfx"
#        library tag (the file name without its number) -> the old sound for the same thing; None = the old set had none
OLD = {"steps_one": "step", "steps": "walk", "cloth": "cloth", "writing": "cloth", "thump": "thud", "stamp": "thud", "lock": "click", "boom": "boom", "metal": "metal", "paper": "page", "coins": "cash",
       "glass": "ding", "kenney-impactsounds_impactWood_light": "tick", "whoosh": "whoosh", "train": "train", "amb_night": "crickets", "amb_birds": "birds", "amb_room": "birds", "sigh": None, "riser": None}


def old_recipe() -> dict:
    """The synthesized sounds of the first train film, taken from its own script (its functions only: the script itself mixes a film)."""
    src = (ROOT / "sz" / "ours" / "tools" / "sound_train_robbery.py").read_text(encoding="utf-8")
    keep = [n for n in ast.parse(src).body if isinstance(n, ast.FunctionDef)]
    names = {"np": np, "A": A, "SR": A.SR, "rng": np.random.default_rng(1963)}
    exec(compile(ast.Module(keep, []), "sound_train_robbery.py", "exec"), names)  # noqa: S102 - our own file
    return names


def sounds() -> dict[str, np.ndarray]:
    r, out = old_recipe(), {}
    for f in KENNEY.glob("*.wav"):
        x, sr = sf.read(str(f), always_2d=True)
        assert sr == SR, f
        out[f.stem] = x.mean(1)
    walk = np.zeros(4 * SR)
    for k in range(8):          # the old film walked with one step every .45 s
        i = int(k * .45 * SR)
        walk[i: i + len(out["step"])] += out["step"][: len(walk) - i]
    return out | {"walk": walk, "whoosh": A.whoosh(), "crickets": r["crickets"](20), "birds": r["birds"](24),
                  "train": r["rumble"](4, lambda t: 20 - 4 * t) + r["hiss"](4, .12)}


def build(ep: Path, out: Path, music: bool) -> Path:
    from library_index import music_times

    base, idx, ev = out / "library", {"music": {}, "sfx": {}}, []
    (base / "x").mkdir(parents=True, exist_ok=True)
    (out / "ep" / "audio").mkdir(parents=True, exist_ok=True)
    for f in ("lines.json", "timeline.json", "audio/vo.wav", "audio/sound_plan.json"):
        shutil.copyfile(ep / f, out / "ep" / f)
    made = {}
    for name, x in sounds().items():
        x = x * .7 / np.abs(x).max()
        sf.write(str(base / "x" / f"{name}.wav"), x, SR, subtype="PCM_16")
        made[name] = {"file": f"x/{name}.wav", "seconds": round(len(x) / SR, 2), "tags": [name], "peak": round(int(np.argmax(np.abs(x))) / SR, 4),
                      "sha256": hashlib.sha256((base / "x" / f"{name}.wav").read_bytes()).hexdigest()}
    idx["sfx"] = made
    gone = []
    for e in S.read(ep / "audio" / "events.json"):
        new = OLD[e["sfx"].rsplit("_", 1)[0]]
        if new is None:
            gone.append(e["event"])
            continue
        ev.append({k: v for k, v in e.items() if k != "library_id"} | {"sfx": new})
    mp = S.read(ep / "audio" / "music_plan.json")
    if music:       # the old bed is measured and cut as any library track, so its own beats get the same chance on the same moments
        x = A.music_bed(90, "tense", [])[: 90 * SR]
        x *= .5 / np.abs(x).max()
        sf.write(str(base / "x" / "kit_tense.wav"), x, SR, subtype="PCM_16")
        m = {"file": "x/kit_tense.wav", "seconds": 90.0, "tags": [], "moods": ["tense"], "what": "the kit's synthesized bed", **music_times(x)}
        idx["music"]["kit_tense"] = m
        print("old music:", m["bpm"], "bpm,", len(m["downbeats"]), "downbeats,", len(m["hits"]), "hits")
        for p in mp["parts"]:
            try:
                cut = S.cut_part(m, p, mp)
            except ValueError as err:       # no beat of its own fits: it just goes on, as it did in the old film
                print("old music:", err)
                cut = {"from": p["t0"], "hit": mp["final_hit_t"] if p["t1"] > mp["final_hit_t"] else p["t0"]}
            p.update(id="kit_tense", track=m["file"], track_moods=m["moods"], **cut)
        mp |= {"id": "kit_tense", "track": m["file"]}
    else:
        real = S.index()["music"]
        for p in mp["parts"]:
            idx["music"][p["id"]] = real[p["id"]]
            f = base / real[p["id"]]["file"]
            f.parent.mkdir(exist_ok=True)
            shutil.copyfile(S.have(real[p["id"]]), f)
    S.dump(out / "ep" / "audio" / "music_plan.json", mp)
    S.dump(out / "ep" / "audio" / "events.json", ev)
    S.dump(base / "index.json", idx)
    print(out.name, len(ev), "cues; the old set has nothing for:", ", ".join(gone))
    rep = S.mix(out / "ep", "final", idx=idx, base=base)
    for c in rep["checks"]:
        print("ok  " if c["ok"] else "FAIL", c["check"], "|", c["got"], "| wants", c["want"])
    return out / "ep"


def main() -> int:
    ep, out = Path(sys.argv[1]), Path(sys.argv[2])
    for name, music in (("old", True), ("oldsfx", False)):
        build(ep, out / name, music)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
