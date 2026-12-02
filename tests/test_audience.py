"""Slot languages follow the audience: the most-awake audience at each India-time slot gets it, >= 1 of each."""
import datetime as dt

from pipeline import audience, common, schedule


def hourly(cfg):
    """these tests are about the audience logic, so they pin an hourly schedule (00:30, 01:30 ...) whatever config.yaml says"""
    return {**cfg, "schedule": {**cfg["schedule"], "every_minutes": 60, "first": "00:30", "language_at": {"09:30": "hi"}}}


def test_mostly_indian_audience_gets_indian_evening_and_keeps_one_english():
    times = [t for t, _ in schedule.slots(hourly(common.load_config()))]
    lang = audience.plan_languages(times, {"IN": 0.8, "US": 0.2})
    assert lang["20:30"] == "hi" and lang["12:30"] == "hi"
    assert sum(1 for v in lang.values() if v == "en") >= 1
    en_slot = [t for t, v in lang.items() if v == "en"][0]
    assert en_slot in {"00:30", "01:30", "02:30", "03:30", "04:30", "05:30", "06:30", "07:30"}   # US evening = India night/morning


def test_mostly_us_audience_is_english_with_one_hindi():
    times = [t for t, _ in schedule.slots(hourly(common.load_config()))]
    lang = audience.plan_languages(times, {"US": 0.7, "GB": 0.1, "IN": 0.2})
    assert sum(1 for v in lang.values() if v == "hi") >= 1 and lang["06:30"] == "en"


def test_apply_uses_fresh_file_only(tmp_state):
    cfg = hourly(common.load_config())
    times = [t for t, _ in schedule.slots(cfg)]
    rec = {"updated": common.now_ist().isoformat(timespec="minutes"), "sample": 5000,
           "language_at": {t: ("hi" if t in ("19:30", "20:30", "21:30") else "en") for t in times}}
    common.write_json(audience.path(), rec)
    out = dict(schedule.slots(audience.apply(cfg)))
    assert out["20:30"] == "hi" and out["09:30"] == "en"
    rec["sample"] = 10                                                     # too little data: config decides
    common.write_json(audience.path(), rec)
    assert audience.apply(cfg) is cfg
    rec.update(sample=5000, updated=(common.now_ist() - dt.timedelta(days=40)).isoformat(timespec="minutes"))
    common.write_json(audience.path(), rec)
    assert audience.apply(cfg) is cfg                                      # stale file: config decides
    off = {**cfg, "schedule": {**cfg["schedule"], "language_by_audience": False}}
    assert audience.apply(off) is off


def test_refresh_merges_platforms(tmp_state, monkeypatch):
    monkeypatch.setattr(audience, "youtube_countries", lambda: {"IN": 900, "US": 100})
    monkeypatch.setattr(audience, "instagram_countries", lambda: {"IN": 50, "US": 50})
    rec = audience.refresh(common.load_config())
    assert rec["sample"] == 1100 and abs(rec["countries"]["IN"] - 0.7) < 1e-6
    assert set(rec["language_at"].values()) == {"en", "hi"}
