"""Finish an SZ episode the bot's way: silent picture + audio/mix.wav -> Cons & Coins branding (corner tag, end card from the outro line,
pipeline/branding.py) -> QC (pipeline/qc.py: 1080x1920, 30 fps, length, A/V sync) -> out/final.mp4 + meta.json.

    python sz/ours/tools/finish_episode.py sz/ws/episodes/<slug> meta.json-path
meta.json (episode) = {title, description, hashtags, comment_hook, language}
"""

import json
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))
from pipeline import branding, music_library, qc
from pipeline.common import load_config

ep = Path(sys.argv[1]).resolve()
meta = json.loads(Path(sys.argv[2]).read_text(encoding="utf-8"))
RULES = [sys.executable, str(Path(__file__).with_name("sz_rules.py")), str(ep)]
# the Segment Zero rules gate: nothing is finished without Gate B (hook passed and unchanged) and the sound stage (sz_rules.py)
for args in (["--assert", "gate-b"], ["--stage", "sound"]):
    if subprocess.run([*RULES, *args], check=False).returncode != 0:
        sys.exit(f"finish refused: sz_rules {' '.join(args)} failed (see above)")
out = ep / "out"
pic, mix = out / "picture.mp4", ep / "audio" / "mix.wav"
muxed = out / "muxed.mp4"
subprocess.run(
    [
        "ffmpeg",
        "-v",
        "error",
        "-y",
        "-i",
        str(pic),
        "-i",
        str(mix),
        "-map",
        "0:v",
        "-map",
        "1:a",
        "-vf",
        "scale=in_range=full:out_range=tv,format=yuv420p",  # the engine writes full-range JPEG frames (yuvj420p); platforms want yuv420p
        "-c:v",
        "libx264",
        "-crf",
        "15",
        "-preset",
        "slow",
        "-c:a",
        "aac",
        "-b:a",
        "256k",
        "-shortest",
        "-movflags",
        "+faststart",
        str(muxed),
    ],
    check=True,
)
meta = music_library.credited(ep, meta)  # a library track's credit line travels in the description and the caption
cfg = load_config()
tl = json.loads((ep / "kit_timeline.json").read_text(encoding="utf-8"))
script = {
    "title": meta["title"],
    "comment_hook": meta.get("comment_hook", ""),
    "language": meta.get("language", "en"),
    "scenes": [{"line": " ".join(w["word"] for w in e["words"]), "outro": e.get("outro", False)} for e in tl],
}
branded = branding.apply(cfg, muxed, tl, out / "branded.mp4", script)
dur = qc.check(branded, fps=cfg["video"]["fps"])
final = out / "final.mp4"
shutil.move(branded, final)
caption = f"{meta['title']}\n\n{meta['description']}\n\n{' '.join(meta['hashtags'])}".strip()
(out / "meta.json").write_text(json.dumps({**meta, "duration": round(dur, 2), "caption": caption}, indent=2, ensure_ascii=False), encoding="utf-8")
print(f"final {final} {dur:.2f} s")
# the director's final first (pipeline/director.py: the sound, final and publish rules + Claude, else the strict free judge, on the
# final render's strips and the mute test): its verdict is the film's independent checker, so Gate C below can only pass after it.
# Its record travels in meta.json; publish.py posts a Segment Zero video only with a passed final for this film (a failed final never posts).
from pipeline import director

res = director.run_step(ep, "final")
m = json.loads((out / "meta.json").read_text(encoding="utf-8"))
(out / "meta.json").write_text(json.dumps({**m, "engine": "sz", "sz_director": director.stamp(ep)}, indent=2, ensure_ascii=False), encoding="utf-8")
# Gate C and the upload package: the final checks (format, loudness, dark stretches, glitches, the independent checker's mute test) and publish
bad = [st for st in ("final", "publish") if subprocess.run([*RULES, "--stage", st, "--json", str(out / f"rules_{st}.json")], check=False).returncode != 0]
if res["verdict"] != "pass":
    sys.exit(f"final.mp4 written but NOT releasable: director final verdict {res['verdict']}: " + "; ".join(f.get("what", "") for f in res["fixes"][:4]))
if bad:
    sys.exit(f"final.mp4 written but NOT releasable: sz_rules stage(s) {bad} failed (out/rules_*.json)")
