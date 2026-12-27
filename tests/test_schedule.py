"""Upload slots from config.yaml schedule: what to make, what to post when."""

import datetime as dt

import pytest

from pipeline import schedule

IST = dt.timezone(dt.timedelta(hours=5, minutes=30))
CFG = {
    "languages": {"enabled": ["en", "hi"]},
    "schedule": {"every_minutes": 60, "first": "00:30", "language": "en", "language_at": {"09:30": "hi"}, "make_ahead": 2, "make_per_run": 1},
}


def at(h, m, day=26):
    return dt.datetime(2026, 11, day, h, m, tzinfo=IST)


def test_slots():
    s = schedule.slots(CFG)
    assert len(s) == 24 and s[:2] == [("00:30", "en"), ("01:30", "en")] and s[9] == ("09:30", "hi")
    three = {**CFG, "schedule": {"every_minutes": 300, "first": "09:00", "language": "en", "language_at": {"09:00": "hi"}}}
    assert schedule.slots(three) == [("04:00", "en"), ("09:00", "hi"), ("14:00", "en"), ("19:00", "en")]


@pytest.mark.parametrize(
    "bad", [{"every_minutes": 5}, {"first": "9:00"}, {"language": "fr"}, {"language_at": {"09:00": "hi"}}, {"language_at": {"09:30": "fr"}}]
)
def test_bad_schedule_fails_fast(bad):
    with pytest.raises(ValueError):
        schedule.slots({**CFG, "schedule": {**CFG["schedule"], **bad}})
    with pytest.raises(TypeError):
        schedule.slots({**CFG, "schedule": [{"time": "09:00", "language": "hi"}]})  # the old list format


def test_to_make_keeps_next_uploads_ready():
    assert schedule.to_make(CFG, [], at(7, 50)) == ["en"]  # next: 08:30 en, 09:30 hi
    assert schedule.to_make(CFG, [{"language": "en"}], at(7, 50)) == ["hi"]
    assert schedule.to_make(CFG, [{"language": "en"}, {"language": "hi"}], at(7, 50)) == []
    big = {**CFG, "schedule": {**CFG["schedule"], "make_per_run": 3}}
    assert schedule.to_make(big, [], at(8, 50)) == ["hi", "en"]
    assert schedule.to_make(big, [], at(23, 50)) == ["en", "en", "hi"]  # wraps past midnight; Hindi made early


def test_a_due_slot_takes_its_ready_video_before_it_covers_a_later_one():
    """12-04: the 16:48 video sat ready while its Post ran late; Make counted it as cover for 21:36 and made nothing"""
    cfg = {**CFG, "schedule": {"every_minutes": 144, "first": "00:00", "language": "en", "language_at": {"19:12": "hi"}, "make_ahead": 2, "make_per_run": 1}}
    now = dt.datetime(2026, 12, 4, 16, 53, tzinfo=IST)
    old = {"status": "published", "language": "en", "slot": "2026-12-04 14:24"}
    ready = [{"status": "queued", "language": "hi"}, {"status": "queued", "language": "en"}]
    assert schedule.to_make(cfg, ready, now) == []  # without the due check (old behaviour)
    assert schedule.make_list(cfg, {"videos": [old, *ready]}, now) == ["en"]  # 16:48 is due: it takes the en video
    posted = {"status": "published", "language": "en", "slot": "2026-12-04 16:48"}
    assert schedule.make_list(cfg, {"videos": [old, posted, *ready]}, now) == []  # 16:48 done: en covers 21:36
    assert schedule.make_list(cfg, {"videos": [old, *ready], "missed_slots": ["2026-12-04 16:48"]}, now) == []
    half = {**ready[1], "slot": "2026-12-04 16:48"}  # half-posted (YouTube done, Instagram retrying): not cover
    assert schedule.make_list(cfg, {"videos": [old, ready[0], half]}, now) == ["en"]
    assert schedule.make_now(cfg, {"videos": [old, *ready]}, now) is True


def test_due():
    assert schedule.due(CFG, set(), at(9, 20)) == ("2026-11-26 08:30", "en")  # still inside its hour
    assert schedule.due(CFG, set(), at(9, 37)) == ("2026-11-26 09:30", "hi")
    assert schedule.due(CFG, {"2026-11-26 09:30"}, at(10, 7)) is None
    assert schedule.due(CFG, set(), at(0, 7)) == ("2026-11-25 23:30", "en")  # yesterday's last slot
    daily = {**CFG, "schedule": {"every_minutes": 1440, "first": "09:00", "language": "hi"}}
    assert schedule.due(daily, set(), at(11, 37)) == ("2026-11-26 09:00", "hi")  # late (up to 3 h) is still posted
    assert schedule.due(daily, set(), at(12, 7)) is None


def test_work_now():
    h = {"videos": [{"status": "queued", "slot": None}]}
    assert schedule.work_now(CFG, h, at(9, 37)) is True
    h = {"videos": [{"status": "published", "slot": "2026-11-26 09:30"}, {"status": "queued", "slot": None}]}
    assert schedule.work_now(CFG, h, at(9, 37)) is False and schedule.work_now(CFG, h, at(10, 37)) is True
    # nothing ready: the slot waits for the running Make (no idle Post run), then the run reports the miss
    empty = {"videos": [{"status": "published", "slot": "2026-11-26 09:30"}]}
    assert schedule.work_now(CFG, empty, at(10, 31)) is False and schedule.waiting(CFG, empty, "2026-11-26 10:30", at(10, 31))
    assert schedule.work_now(CFG, empty, at(11, 20)) is True  # 50 min and still nothing: report the missed slot


def test_a_film_that_is_an_hour_late_still_gets_its_slot():
    """26 Dec: the 00:00 slot was given up at 00:49, its film was ready at 00:54"""
    cfg = {**CFG, "schedule": {**CFG["schedule"], "every_minutes": 144, "first": "00:00", "language_at": {}}}
    none = {"videos": []}
    assert schedule.waiting(cfg, none, "2026-11-26 00:00", at(0, 54)) and not schedule.waiting(cfg, none, "2026-11-26 00:00", at(1, 12))
    assert not schedule.waiting(CFG, none, "2026-11-26 10:30", at(11, 16))  # hourly slots: 45 min as before


def test_make_gate():
    assert schedule.make_now(CFG, {"videos": []}, at(7, 50)) is True
    posted = {"status": "published", "language": "en", "slot": "2026-11-26 07:30"}  # the due 07:30 slot is done
    ready = {"videos": [posted, {"status": "queued", "language": "en"}, {"status": "queued", "language": "hi"}]}
    assert schedule.make_now(CFG, ready, at(7, 50)) is False


def test_rare_language_slot_is_made_long_before_it_is_due():
    """one Hindi slot a day: it is made as soon as no Hindi video is ready, not in the last 2 hours"""
    import datetime as dt

    from pipeline import common, schedule

    cfg = common.load_config()
    cfg = {**cfg, "schedule": {**cfg["schedule"], "every_minutes": 60, "first": "00:30", "language": "en", "language_at": {"09:30": "hi"}, "make_ahead": 2}}
    now = dt.datetime(2026, 12, 1, 1, 20, tzinfo=common.now_ist().tzinfo)
    two_en = [{"language": "en"}, {"language": "en"}]
    assert schedule.to_make(cfg, two_en, now) == ["hi"]
    assert schedule.to_make(cfg, two_en + [{"language": "hi"}], now) == []
