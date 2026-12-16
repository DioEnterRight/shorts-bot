"""Voice candidates for the Segment Zero narrator, each on the same scripts, with the time each took on this CPU (1v).

  python sz/ours/sound/voice_bench.py en out/voice_bench zonos kokoro edge [chatterbox]      English stock voices
  python sz/ours/sound/voice_bench.py hi out/voice_bench gemini:Achird,Sulafat edge kokoro   Hindi (Gemini: one request per voice)
  a voice can carry settings: zonos:Wyatt+rate=15.5+pitch.pitch=2   gemini:Achird+style=chai
  python sz/ours/sound/voice_bench.py film out/voice_bench en hi      the two test films of sz/ours/sound/films, through pipeline/sz_voice.py

Writes <out>/<lang>/<engine>_<voice>.wav + .json. voice_score.py compares the English ones with the reference (measured, never an input here).
"""

import json
import os
import shutil
import sys
import time
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))
from pipeline import sz_voice as V

TEXT = {
    "en": [   # our own lines in the reference's manner: short, flat statements, one thing seen in each, the joke left unexplained
        "A clerk ordered one box of pins.", "The factory heard one thousand boxes.", "By noon, the pins had filled the shop.",
        "The clerk had no room left to stand, but he did have a very long shelf.", "So he hung a sign in the window.", "Buy one pin, and take the wall it holds up.",
        "Word got to the next town by supper.", "Every customer left with a pin, and the shop got a little wider.", "By Sunday the pins were gone, and so were the walls."],
    "hi": ["एक दुकानदार ने सुई का एक डिब्बा मँगवाया।", "फैक्ट्री ने हज़ार डिब्बे भेज दिए।", "दोपहर तक पूरी दुकान सुइयों से भर गई।", "खड़े होने की जगह नहीं बची, पर उसके पास एक लंबी दीवार थी।",
           "उसने दीवार पर एक बोर्ड टाँग दिया।", "एक सुई खरीदो, और साथ में एक कहानी मुफ्त ले जाओ।", "शाम तक बात पूरे बाज़ार में फैल गई।", "और रविवार को दुकान में सिर्फ कहानियाँ बची थीं।"],
}
MENU = {"zonos": ["Wyatt", "Jett", "Thaddeus", "Rupert", "Cillian"], "kokoro": ["am_michael", "am_fenrir", "am_puck", "am_onyx", "bm_george"],
        "edge": ["en-US-AndrewNeural", "en-US-BrianNeural", "en-US-ChristopherNeural"], "chatterbox": ["stock"]}
MENU_HI = {"edge": ["hi-IN-MadhurNeural"], "kokoro": ["hm_omega"], "gemini": ["Achird"]}

STYLES = {"chai": "close to the microphone, telling a friend a true story over chai; a half smile in the voice, dry humour, natural spoken Hindi, lively but unhurried, small pauses before the funny part",
          "wonder": "warm Indian storyteller, quietly amazed by every turn, eyes wide, natural spoken Hindi, quick and light, never an announcer"}


def variant(spec: str, s: dict) -> dict:
    """"Wyatt+rate=15.5+pitch.pitch=2" -> that voice with its settings changed; a key with a dot is a Zonos control, style=<name> a Gemini direction."""
    voice, *sets = spec.split("+")
    s = dict(s, voice=voice, controls=dict(s.get("controls") or {}))
    for kv in sets:
        k, v = kv.split("=")
        if "." in k:
            s["controls"][k] = float(v)
        else:
            s[k] = STYLES[v] if k == "style" else float(v)
    return s


def chatterbox(lines, s, lang, ear=None):
    """Resemble AI Chatterbox (MIT), its built-in voice."""
    import torch
    from chatterbox.tts import ChatterboxTTS

    torch.set_num_threads(os.cpu_count() or 4)
    m = ChatterboxTTS.from_pretrained(device="cpu")
    return [(V.trim(V.to_sr(m.generate(t, exaggeration=.6, cfg_weight=.35).squeeze(0).numpy(), m.sr)), None) for t in lines]


def main():
    lang, out, todo = sys.argv[1], Path(sys.argv[2]) / sys.argv[1], sys.argv[3:]
    out.mkdir(parents=True, exist_ok=True)
    if lang == "film":
        for f in todo:
            shutil.copytree(ROOT / "sz" / "ours" / "sound" / "films" / f, out / f, dirs_exist_ok=True)
            print(V.make(out / f), flush=True)
        return
    st, gap, rows = V.settings(lang), np.zeros(int(.3 * V.SR), np.float32), []
    for item in todo:
        eng, _, names = item.partition(":")
        for voice in names.split(",") if names else (MENU_HI if lang == "hi" else MENU)[eng]:
            s = variant(voice, st.get(eng, {}))
            t = time.time()
            try:
                segs = chatterbox(TEXT[lang], s, lang) if eng == "chatterbox" else V.ENGINES[eng](TEXT[lang], s, lang)
            except Exception as e:  # noqa: BLE001 - one candidate that fails never stops the bench
                rows.append({"engine": eng, "voice": voice, "error": str(e)[:300]})
                print(rows[-1], flush=True)
                continue
            took = time.time() - t
            xs = V.level([x for x, _ in segs])
            talk = sum(len(x) for x in xs) / V.SR
            sf.write(str(out / f"{eng}_{voice}.wav"), np.concatenate([p for x in xs for p in (x, gap)]), V.SR)
            n = sum(len(x.split()) for x in TEXT[lang])
            rows.append({"engine": eng, "voice": voice, "seconds": round(talk, 2), "made_in": round(took, 1), "per_45s": round(took / talk * 45, 1), "wpm_no_pause": round(n / talk * 60), "cpus": os.cpu_count()})
            print(rows[-1], flush=True)
            (out / "bench.json").write_text(json.dumps({"text": TEXT[lang], "rows": rows}, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
