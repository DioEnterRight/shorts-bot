"""Offline Chatterbox worker. The model environment is separate from the production Python."""
import json
import os
import sys
from pathlib import Path


def main():
    os.environ.update(HF_HUB_OFFLINE="1", TRANSFORMERS_OFFLINE="1")
    import numpy as np
    import soundfile as sf
    import torch
    from chatterbox.tts import ChatterboxTTS, Conditionals

    config, request = (json.loads(Path(arg).read_text(encoding="utf-8")) for arg in sys.argv[1:3])
    torch.set_num_threads(3)
    model = ChatterboxTTS.from_local(Path(config["models"]), device="cpu")
    model.conds = Conditionals.load(Path(config["actor"]))
    for job in request:
        torch.manual_seed(job["seed"])
        audio = model.generate(job["text"], **job["controls"]).flatten().cpu().numpy()
        if not np.isfinite(audio).all() or len(audio) < .15 * model.sr or abs(audio).max() < .01:
            raise ValueError("Invalid narration take")
        dest = Path(job["output"])
        tmp = dest.with_suffix(".partial.wav")
        sf.write(tmp, audio * (.78 / abs(audio).max()), model.sr, subtype="PCM_24")
        tmp.replace(dest)


if __name__ == "__main__":
    main()
