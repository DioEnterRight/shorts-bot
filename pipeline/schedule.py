"""Upload slots from config.yaml `schedule:` (India time). Pure functions, no I/O.

  schedule:
    every_minutes: 60            # one upload every 60 min = 24 a day
    first: "00:30"               # first upload of the day
    language: en                 # every upload is in this language...
    language_at: {"09:30": hi}   # ...except these times
    make_ahead: 2                # keep the next 2 uploads ready
    make_per_run: 1              # each (hourly) Make run makes at most this many

Making: each Make run makes the languages of the next `make_ahead` slots that no ready video covers yet.
Posting: the Post workflow runs on the slot minutes and posts the slot that is due (up to one slot interval late, max
3 h). With nothing ready it waits WAIT_FOR_MAKE for the running Make before the slot counts as missed.
A video is tied to its slot (v["slot"] = "YYYY-MM-DD HH:MM") the moment it is picked, so retries never double-post.
"""

import datetime as dt
import re

TIME = re.compile(r"([01]\d|2[0-3]):[0-5]\d")
WAIT_FOR_MAKE = dt.timedelta(minutes=70)  # a slot with nothing ready waits this long for the running Make before it is missed


def _hm(t, what):
    if not TIME.fullmatch(str(t)):
        raise ValueError(f"schedule {what}: time must look like \"09:30\" (24h, India time), got {t!r}")
    return int(t[:2]) * 60 + int(t[3:])


def settings(cfg):
    s = cfg.get("schedule")
    if not isinstance(s, dict):
        raise TypeError("config.yaml schedule: must be the every_minutes / first / language block (see GUIDE.md)")
    every = int(s.get("every_minutes", 60))
    if not 15 <= every <= 1440:
        raise ValueError("schedule every_minutes must be 15-1440")
    return s, every


def slots(cfg):
    """-> [(\"HH:MM\", language)] of one day, sorted. Fails fast on a typo."""
    s, every = settings(cfg)
    enabled = cfg["languages"]["enabled"]
    first = _hm(s.get("first", "00:30"), "first")
    lang = s.get("language", "en")
    special = {str(k): v for k, v in (s.get("language_at") or {}).items()}
    for t, l in [("language", lang)] + list(special.items()):
        if l not in enabled:
            raise ValueError(f"schedule {t}: language must be one of {enabled}, got {l!r}")
    out = []
    m = first % every
    while m < 1440:
        t = f"{m // 60:02d}:{m % 60:02d}"
        out.append((t, special.pop(t, lang)))
        m += every
    if special:
        raise ValueError(f"schedule language_at {sorted(special)}: not upload times (they are {first // 60:02d}:{first % 60:02d} + every {every} min)")
    return out


def late(cfg):
    """how late a slot may still be posted: one slot interval, at most 3 h"""
    return dt.timedelta(minutes=min(180, settings(cfg)[1]))


def upcoming(cfg, now, n):
    """the next n slots still ahead of now: [(slot id, language)]"""
    out, day = [], now.date()
    while len(out) < n:
        for t, lang in slots(cfg):
            start = dt.datetime.combine(day, dt.time(int(t[:2]), int(t[3:])), tzinfo=now.tzinfo)
            if start > now and len(out) < n:
                out.append((f"{day:%Y-%m-%d} {t}", lang))
        day += dt.timedelta(days=1)
    return out


def to_make(cfg, queued, now, done=None):
    """languages to make now: the next `make_ahead` slots, minus what ready videos already cover, at most `make_per_run`.
    done: slot ids already used (done_slots). Given, a due slot that is not done yet comes first: the ready video about
    to be posted there must not also count as cover for a later slot. None = no due check."""
    s, _ = settings(cfg)
    have = {}
    for v in queued:
        have[v.get("language", "en")] = have.get(v.get("language", "en"), 0) + 1
    need = []
    ahead = upcoming(cfg, now, int(s.get("make_ahead", 2)))
    # a language with few slots (one Hindi slot a day) is made well before its slot, not in the last 2 hours: a slow or
    # skipped Make run there would post the other language in its place
    langs = {lang for _, lang in ahead}
    for sid, lang in upcoming(cfg, now, 24 * 60 // max(1, int(s.get("every_minutes", 60)))):
        if lang not in langs:
            ahead.append((sid, lang))
            langs.add(lang)
    hit = due(cfg, done, now) if done is not None else None
    if hit:
        ahead.insert(0, hit)
    for _, lang in ahead:
        if have.get(lang, 0) > 0:
            have[lang] -= 1
        else:
            need.append(lang)
    return need[: int(s.get("make_per_run", 1))]


def due(cfg, done, now):
    """-> (slot id, language) of the earliest slot whose time has come (at most late() ago) and that is not done, else
    None. done = slot ids already used ("YYYY-MM-DD HH:MM"). Looks at yesterday too (slots just after midnight)."""
    for day in (now.date() - dt.timedelta(days=1), now.date()):
        for t, lang in slots(cfg):
            start = dt.datetime.combine(day, dt.time(int(t[:2]), int(t[3:])), tzinfo=now.tzinfo)
            sid = f"{day:%Y-%m-%d} {t}"
            if start <= now < start + late(cfg) and sid not in done:
                return sid, lang
    return None


def waiting(cfg, history, sid, now):
    """True while nothing is ready for the due slot `sid` and the slot is younger than WAIT_FOR_MAKE: the running Make
    may still finish (it starts Post when its video is ready), so the slot is not given up yet. Post runs on time
    since the cron follows the slots, which no longer leaves Make the minutes a late cron used to."""
    if any(v.get("status") == "queued" for v in history["videos"]):
        return False
    start = dt.datetime.strptime(sid, "%Y-%m-%d %H:%M").replace(tzinfo=now.tzinfo)
    return now - start < min(WAIT_FOR_MAKE, late(cfg) * 3 / 4)  # hourly slots: 45 min


def work_now(cfg, history, now):
    """True when a Post run has something to do: a half-posted video to finish, or a due slot (with a video, or past
    the wait for one)."""
    if any(v.get("status") == "queued" and v.get("slot") for v in history["videos"]):
        return True
    hit = due(cfg, done_slots(history), now)
    return hit is not None and not waiting(cfg, history, hit[0], now)


def done_slots(history):
    """slot ids already used: every video tied to a slot (posted or half-posted) + the slots reported missed"""
    return {v["slot"] for v in history["videos"] if v.get("slot")} | set(history.get("missed_slots", []))


def make_list(cfg, history, now):
    """languages a Make run makes now (to_make on the history): ready videos not tied to a slot are the cover, and a
    due slot not done yet takes one of them first"""
    free = [v for v in history["videos"] if v.get("status") == "queued" and not v.get("slot")]
    return to_make(cfg, free, now, done_slots(history))


def make_now(cfg, history, now):
    """True when a Make run has a video to make"""
    return bool(make_list(cfg, history, now))


if __name__ == "__main__":  # workflow gates, cheap (only pyyaml): post -> due=true|false, make -> make=true|false stats=true|false
    import os
    import sys

    from .audience import apply
    from .common import load_config, load_history, now_ist

    cfg, now = apply(load_config()), now_ist()
    if sys.argv[1:] == ["make"]:
        out = {"make": not cfg.get("paused") and make_now(cfg, load_history(), now), "stats": now.hour in (4, 5)}
    else:
        out = {"due": not cfg.get("paused") and work_now(cfg, load_history(), now)}
    for k, v in out.items():
        print(f"{k}={'true' if v else 'false'}")
        if os.environ.get("GITHUB_OUTPUT"):
            with open(os.environ["GITHUB_OUTPUT"], "a") as f:
                f.write(f"{k}={'true' if v else 'false'}\n")
