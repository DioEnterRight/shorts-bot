"""Transcribe a batch in the local, offline speech-recognition environment."""
import json
import sys
from pathlib import Path


def main():
    import soundfile as sf
    from faster_whisper import WhisperModel
    from scipy.signal import resample_poly

    path = Path(sys.argv[1])
    job = json.loads(path.read_text(encoding="utf-8"))
    model = WhisperModel(job["model"], device="cpu", compute_type="int8", cpu_threads=3, local_files_only=True)
    results = []
    for filename in job["files"]:
        x, sr = sf.read(filename, dtype="float32")
        segments, _ = model.transcribe(resample_poly(x, 16000, sr), language="en", beam_size=5,
                                       condition_on_previous_text=False, word_timestamps=True)
        results.append([(word.start, word.end, word.word.strip()) for s in segments for word in s.words or []])
    path.write_text(json.dumps(results), encoding="utf-8")


if __name__ == "__main__":
    main()
