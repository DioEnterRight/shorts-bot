"""What a speech model hears in short clips. Runs in a Python that has faster-whisper (its own process, gone afterwards):  heard.py <job.json>
job: {"lang": "hi", "files": [wav, ...]} -> the same file then holds [text, ...]. The model is only taken from this PC (SZ_ASR_MODEL, else small)."""
import json
import os
import sys
from pathlib import Path


def main() -> None:
    from faster_whisper import WhisperModel

    p = Path(sys.argv[1])
    job = json.loads(p.read_text(encoding="utf-8"))
    m = WhisperModel(os.environ.get("SZ_ASR_MODEL", "small"), device="cpu", compute_type="int8", cpu_threads=3, local_files_only=True)
    out = [" ".join(s.text.strip() for s in m.transcribe(f, language=job["lang"], beam_size=5, temperature=0, condition_on_previous_text=False)[0]) for f in job["files"]]
    p.write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    main()
