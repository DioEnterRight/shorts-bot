#!/usr/bin/env python3
"""Native Hindi narrator, offline: AI4Bharat Indic-TTS (FastPitch + HiFi-GAN, trained on native Indian speakers, MIT) ->
voice.wav + words.json with REAL word timings (from the model's own text-to-audio alignment, not estimates).
Replaces Kokoro for Hindi (Kokoro sounded like a foreigner reading Hindi). edge-tts hi-IN-MadhurNeural stays the
cloud option; this one needs no network at run time.

  python3 tools/voice_indic.py ... --outro-from timeline.json     -> only out/outro.wav (the end-card line)
  python3 tools/voice_indic.py script.json out/ --model-dir <dir with hi/fastpitch + hi/hifigan> [--speaker male|female] [--match-ref]
Model: github.com/AI4Bharat/Indic-TTS/releases/download/v1-checkpoints-release/hi.zip  (pip install "coqui-tts[codec]")
"""

import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf

from common import load, ref, tokens
from tts_text import tts_text
from hindi_numbers import speak_numbers


def synth_factory(model_dir):
    import torch
    from TTS.utils.synthesizer import Synthesizer

    H = (Path(model_dir) / "hi").resolve()
    # the checkpoint's config points at models/v1/hi/...: make that path exist next to the model dir
    link = Path(model_dir) / "models" / "v1"
    link.mkdir(parents=True, exist_ok=True)
    if not (link / "hi").exists():
        (link / "hi").symlink_to(H.resolve())
    import os

    here = os.getcwd()
    os.chdir(model_dir)  # the checkpoint config resolves models/v1/hi/... relative to the working directory
    s = Synthesizer(
        tts_checkpoint=str(H / "fastpitch/best_model.pth"),
        tts_config_path=str(H / "fastpitch/config.json"),
        tts_speakers_file=str(H / "fastpitch/speakers.pth"),
        vocoder_checkpoint=str(H / "hifigan/best_model.pth"),
        vocoder_config=str(H / "hifigan/config.json"),
        use_cuda=False,
    )
    os.chdir(here)
    m = s.tts_model
    sr = s.output_sample_rate

    def say(text, speaker):
        wav = np.asarray(s.tts(text, speaker_name=speaker), np.float32)
        ids = m.tokenizer.text_to_ids(text)
        with torch.no_grad():
            o = m.inference(
                torch.LongTensor(ids).unsqueeze(0), aux_input={"speaker_ids": torch.LongTensor([m.speaker_manager.name_to_id[speaker]]), "d_vectors": None}
            )
        dur = o["alignments"][0].sum(0).numpy()  # frames per text token (token = character)
        chars = [m.tokenizer.characters.id_to_char(i) for i in ids]
        return wav, sr, chars, dur

    return say, sr


def word_spans(chars, dur, total_s):
    """[(start, end)] per space-separated word, scaled to the audio length"""
    t = np.concatenate([[0], np.cumsum(dur)]) / max(1e-6, dur.sum()) * total_s
    spans, a = [], None
    for i, c in enumerate(chars + [" "]):
        if c != " " and a is None:
            a = t[i]
        if c == " " and a is not None:
            spans.append((a, t[i]))
            a = None
    return spans


def main(argv):
    script, out = load(argv[1]), Path(argv[2])
    opt = dict(zip([a for a in argv[3:] if a != "--match-ref"][::2], [a for a in argv[3:] if a != "--match-ref"][1::2]))
    say, sr = synth_factory(opt["--model-dir"])
    speaker, gap = opt.get("--speaker", "male"), float(opt.get("--gap", 0.12))
    out.mkdir(parents=True, exist_ok=True)
    if "--outro-from" in opt:  # only the end-card line (timeline.outro.spoken) -> out/outro.wav
        text = re.sub(r"\s+", " ", speak_numbers(tts_text(load(opt["--outro-from"])["outro"]["spoken"]))).strip().replace("।", ".")
        wav = say(text, speaker)[0]
        idx = np.where(np.abs(wav) > 0.01)[0]
        wav = wav[max(0, idx[0] - int(0.02 * sr)) : idx[-1] + int(0.05 * sr)]
        with tempfile.TemporaryDirectory() as td:
            raw = Path(td) / "raw.wav"
            sf.write(raw, wav, sr)
            subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(raw), "-af", "aresample=48000", str(out / "outro.wav")], check=True)
        print(f"outro line {len(wav) / sr:.1f} s -> {out / 'outro.wav'}")
        return
    audio, beats, t = [], [], 0.0
    for i, s in enumerate(script["scenes"]):
        text = re.sub(r"\s+", " ", speak_numbers(tts_text(s["line"]))).strip().replace("।", ".")
        wav, _, chars, dur = say(text, speaker)
        full = len(wav) / sr
        idx = np.where(np.abs(wav) > 0.01)[0]
        a0, a1 = max(0, idx[0] - int(0.02 * sr)), idx[-1] + int(0.05 * sr)
        lead = a0 / sr
        wav = wav[a0:a1]
        d = len(wav) / sr
        sp = [(max(0, x - lead), max(0, y - lead)) for x, y in word_spans(chars, dur, full)]
        # tts_text may expand a token (₹1,200 -> "1200 रुपये"): fold voice words back onto the caption words
        cap, line_toks, spans, j = tokens(s["caption"]), s["line"].split(), [], 0
        for lt in line_toks:
            n = len(speak_numbers(tts_text(lt)).split()) if lt.strip("।,!?.") else 1
            spans.append((sp[min(j, len(sp) - 1)][0], sp[min(j + n - 1, len(sp) - 1)][1]))
            j += n
        if len(spans) != len(cap):
            raise SystemExit(f"beat {i + 1}: {len(spans)} voice words vs {len(cap)} caption words")
        words = [{"w": c, "s": round(t + min(a, d), 3), "e": round(t + min(b, d), 3)} for c, (a, b) in zip(cap, spans)]
        pause = min(0.3, gap + float(s.get("pause_after_s", 0)))
        beats.append({"i": i, "start_s": round(t, 3), "end_s": round(t + d, 3), "words": words})
        audio += [wav, np.zeros(int(pause * sr), np.float32)]
        t += d + pause
    wav = np.concatenate(audio)
    nw = sum(len(b["words"]) for b in beats)
    k = 1.0
    if "--match-ref" in argv:  # keep the reference's pace without changing pitch (ffmpeg atempo), within +-15 %
        target = ref(script["reference"])["words_per_second"]
        k = float(min(1.15, max(0.87, target / (nw / (len(wav) / sr)))))
    with tempfile.TemporaryDirectory() as td:
        raw = Path(td) / "raw.wav"
        sf.write(raw, wav, sr)
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(raw), "-af", f"atempo={k:.4f},aresample=48000", str(out / "voice.wav")], check=True)
    for b in beats:
        b["start_s"], b["end_s"] = round(b["start_s"] / k, 3), round(b["end_s"] / k, 3)
        for w in b["words"]:
            w["s"], w["e"] = round(w["s"] / k, 3), round(w["e"] / k, 3)
    dur = len(wav) / sr / k
    (out / "words.json").write_text(
        json.dumps({"source": "indic_tts_alignment", "duration_s": round(dur, 3), "beats": beats}, ensure_ascii=False, indent=1), encoding="utf-8"
    )
    print(f"voice {dur:.1f} s, {nw} words, {nw / dur:.2f} words/s (tempo x{k:.3f}) -> {out}")


if __name__ == "__main__":
    main(sys.argv)
