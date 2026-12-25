"""python run_chatterbox_en.py <workdir>   Chatterbox English on the processor, with its own public stock voice: seconds per 45 s of speech, loading apart.
The private narrator is the same model with another voice file, so its speed is the same; that file never goes to a runner."""
import json
import os
import resource
import sys
import time
from pathlib import Path

import torch

LINES = ["A shopkeeper ordered one box of needles.", "The factory sent a thousand boxes.", "By noon the whole shop was full of needles.",
         "There was no room left to stand, but he had one long wall.", "So he hung a sign on that wall.", "Buy one needle, and take a story home for free.",
         "By evening the whole market was talking about it.", "And on Sunday, only the stories were left in the shop."]


def main():
    torch.set_num_threads(os.cpu_count() or 4)
    from chatterbox.tts import ChatterboxTTS
    t = time.time()
    model = ChatterboxTTS.from_pretrained(device="cpu")
    load, took, talk = time.time() - t, [], []
    for i, line in enumerate(LINES):
        torch.manual_seed(7 + i)
        t = time.time()
        talk.append(model.generate(line).shape[-1] / model.sr)
        took.append(round(time.time() - t, 1))
        print(i, took[-1], round(talk[-1], 1), flush=True)
    out = {"engine": "chatterbox-en", "cpus": os.cpu_count(), "download_and_load_s": round(load, 1), "lines_s": took, "talk_s": round(sum(talk), 1),
           "s_per_45s_without_load": round(sum(took) / sum(talk) * 45), "peak_mb": resource.getrusage(resource.RUSAGE_SELF).ru_maxrss // 1024}
    Path(sys.argv[1], "chatterbox_en.json").write_text(json.dumps(out, indent=1))


if __name__ == "__main__":
    main()
