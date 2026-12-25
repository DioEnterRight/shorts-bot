"""Offline CLAP encoder for catalogues, scene queries and reviewed pairs."""
import argparse
import os
import sys
from pathlib import Path
import json

import numpy as np


sys.path.insert(0, str(Path(__file__).resolve().parents[2]))


class Encoder:
    def __init__(self, root):
        import torch
        from transformers import ClapModel, ClapFeatureExtractor, RobertaTokenizer
        torch.set_num_threads(int(os.getenv("SHORTS_CLAP_THREADS", "3")))
        self.model = ClapModel.from_pretrained(root, local_files_only=True).eval()
        self.extractor = ClapFeatureExtractor.from_pretrained(root, local_files_only=True)
        self.tokenizer = RobertaTokenizer.from_pretrained(root, local_files_only=True)

    def _encode(self, fn, inputs):
        import torch
        with torch.inference_mode():
            result = fn(**inputs)
            return getattr(result, "pooler_output", result).cpu().numpy()

    def text(self, texts):
        tokens = self.tokenizer(texts, padding=True, truncation=True, max_length=77, return_tensors="pt")
        return self._encode(self.model.get_text_features, tokens)

    def audio(self, files):
        from pipeline.sound_judge import _open
        from scipy.signal import resample_poly
        windows, starts = [], []
        for path in files:
            starts.append(len(windows))
            with _open(path) as f:
                if not f.frames:
                    raise ValueError("Empty sound")
                size = f.samplerate * 10
                for start in sorted({0, max(0, (f.frames - size) // 2)}):
                    f.seek(start)
                    samples = f.read(size, dtype="float32", always_2d=True).mean(axis=1)
                    if not len(samples):       # an MP3 header can promise more than the file holds: no middle part there
                        if start:
                            continue
                        raise ValueError("Empty sound")
                    windows.append(resample_poly(samples, 48000, f.samplerate)[:480000])
        features = self.extractor(windows, sampling_rate=48000, return_tensors="pt", truncation="rand_trunc")
        vectors = np.add.reduceat(self._encode(self.model.get_audio_features, features), starts, axis=0)
        return vectors / np.maximum(np.linalg.norm(vectors, axis=1, keepdims=True), 1e-8)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("model", type=Path)
    p.add_argument("metrics", type=Path)
    args = p.parse_args()
    encoder = Encoder(args.model)
    rows = json.loads((args.metrics / "inventory.json").read_text())
    rows = [r for r in rows if not (args.metrics / (r["sha256"] + ".npy")).exists()]
    for start in range(0, len(rows), 4):
        batch = rows[start:start+4]
        result = encoder.audio([r["path"] for r in batch])
        for row, vector in zip(batch, result, strict=True):
            if not np.isfinite(vector).all() or np.linalg.norm(vector) < .99:
                raise ValueError(row["id"])
            file = args.metrics / (row["sha256"] + ".npy")
            with file.with_suffix(".tmp").open("wb") as f:
                np.save(f, vector.astype("float16"), allow_pickle=False)
            file.with_suffix(".tmp").replace(file)
        if start % 20 == 0:
            print(start, len(rows), flush=True)


if __name__ == "__main__":
    main()
