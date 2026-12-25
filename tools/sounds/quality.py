"""Decide which clips are too broken to keep. The measurements come from the project's own sound judge."""
from .licences import Refused

# A film cue is judged again before use. These limits only keep out what nobody could use.
MIN_SECONDS, MAX_SECONDS = .05, 900
MIN_RATE = 22050
CLIPPED_SHARE = .002


def reason(m):
    """Return why a measured clip is refused, or None."""
    if m["duration"] < MIN_SECONDS:
        return "shorter than 50 ms"
    if m["duration"] > MAX_SECONDS:
        return "longer than 15 minutes"
    if m["sample_rate"] < MIN_RATE:
        return f"sample rate {m['sample_rate']} Hz"
    if m["silence_ratio"] >= .98 and m["duration"] > 1 or m["silence_ratio"] == 1:
        return "silent"
    share = m["clipped"] / (m["duration"] * m["sample_rate"] * m["channels"])
    if share > CLIPPED_SHARE:
        return f"clipped: {share:.2%} of samples at full scale"
    return None


def measured(path):
    from pipeline.sound_judge import measure
    try:
        m = measure(path)
    except Exception as exc:  # A broken download must not stop the other clips.
        raise Refused(f"cannot be measured: {type(exc).__name__}") from exc
    why = reason(m)
    if why:
        raise Refused(why)
    return {k: round(v, 5) if isinstance(v, float) else v for k, v in m.items()}
