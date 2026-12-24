"""Uncompressed audio becomes FLAC and is proven sample for sample. Lossy files stay exactly as they came."""
import io

import numpy as np
import soundfile as sf

from .licences import Refused

RAW = {".wav", ".aif", ".aiff"}
LOSSY = {".ogg": ".ogg", ".oga": ".ogg", ".opus": ".opus", ".mp3": ".mp3"}
DEPTH = {"PCM_U8": "PCM_S8", "PCM_S8": "PCM_S8", "PCM_16": "PCM_16", "PCM_24": "PCM_24"}


def stored(body, extension):
    """Return (bytes, extension, note) for the file that goes into the pack."""
    extension = extension.lower()
    if extension in LOSSY:
        return body, LOSSY[extension], "as it came"
    if extension == ".flac":
        return body, extension, "as it came"
    if extension not in RAW:
        raise Refused(f"format not kept: {extension or 'none'}")
    try:
        with sf.SoundFile(io.BytesIO(body)) as f:
            rate, subtype, channels, samples = f.samplerate, f.subtype, f.channels, f.read(dtype="int32", always_2d=True)
            if subtype in {"FLOAT", "DOUBLE", "PCM_32"}:
                f.seek(0)
                wide = f.read(dtype="float64", always_2d=True)
    except (sf.LibsndfileError, RuntimeError) as exc:
        raise Refused("cannot be decoded") from exc
    if not len(samples):
        raise Refused("empty file")
    if channels > 8 or rate > 655350:
        raise Refused("format not kept: channels or sample rate")
    if subtype in DEPTH:
        depth, note, tolerance = DEPTH[subtype], "FLAC, bit-exact", 0
    elif subtype in {"FLOAT", "DOUBLE", "PCM_32"}:
        # FLAC holds 24 bits. Over-full floats would be cut, so they stay out.
        if not np.isfinite(wide).all() or abs(wide).max() > 1:
            raise Refused("float samples over full scale")
        depth, note, tolerance = "PCM_24", f"FLAC, 24 bits from {subtype}", 2 ** 8
    else:
        raise Refused(f"format not kept: {subtype}")
    out = io.BytesIO()
    sf.write(out, samples, rate, format="FLAC", subtype=depth)
    again, rate_again = sf.read(io.BytesIO(out.getvalue()), dtype="int32", always_2d=True)
    if rate_again != rate or again.shape != samples.shape or np.max(
            abs(again.astype(np.int64) - samples)) > tolerance:
        raise Refused("FLAC does not match its source")
    return out.getvalue(), ".flac", note
