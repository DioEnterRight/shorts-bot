"""Run the REAL voice path (pipeline.voice.synthesize, config.yaml voice.engine) on the sample scripts and keep the
result: out/voice_check/<lang>/voice.wav + timeline.json + which engine answered. Used by the TTS A/B workflow
(mode "voice") to prove Gemini works end to end; a quota-exhausted day shows the edge fallback instead.

  python tools/voice_check.py en hi
"""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from pipeline import brain, languages, voice  # noqa: E402
from pipeline.common import ROOT, load_config  # noqa: E402


def main(langs):
    cfg = load_config()
    rows = []
    for code in langs:
        lp = languages.profile(cfg, code)
        script = brain.sample_script(cfg, lp)
        out = ROOT / "out" / "voice_check" / code
        out.mkdir(parents=True, exist_ok=True)
        path, timeline, secs, engine = voice.synthesize(cfg, script, lp, out, allow_edge=True)
        (out / "timeline.json").write_text(json.dumps(timeline, ensure_ascii=False, indent=1), encoding="utf-8")
        rows.append(f"{code}: engine={engine} lines={len(timeline)} seconds={secs:.1f} pace={voice.pace_wpm(timeline):.0f} wpm")
    print("\n".join(rows))
    (ROOT / "out" / "voice_check" / "report.txt").write_text("\n".join(rows) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main(sys.argv[1:] or ["en", "hi"])
