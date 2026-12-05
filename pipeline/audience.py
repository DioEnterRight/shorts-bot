"""AUDIENCE: which language each upload slot gets, from where the audience actually is and when it is awake.

Once a week (in the daily stats run) it reads:
  - YouTube Analytics: views by country, last 28 days (same OAuth token as the stats)
  - Instagram: follower_demographics by country (same IG_PAGE_TOKEN as the stats)
and writes data/audience.json:
  {"updated": ISO time, "countries": {"IN": 0.61, "US": 0.2, ...}, "language_at": {"09:30": "hi", ...}, "sample": 1234}

Each India-time slot goes to the language whose audience is most active at that hour: Hindi = viewers in IN/PK/NP/BD,
English = everyone else, each country weighted by its share and by a typical phone-activity curve at its local time.
At least `min_slots_each` slots stay in each language (the smaller audience still gets fed, and keeps being measured).
With `schedule.language_by_audience: false`, too little data, or a stale file, the config's language/language_at are used.

  apply(cfg) -> cfg with the audience's language_at (used by the Make run, the Post run and the workflow gates)
"""

import copy
import datetime as dt
import zoneinfo

from . import common
from .common import env, log, now_ist, parse_time, read_json, write_json

HINDI = {"IN", "PK", "NP", "BD"}
MIN_SAMPLE = 300  # views + followers needed before the audience decides anything
MAX_AGE_DAYS = 21  # an older file is ignored (the token broke; the config decides again)
REFRESH_DAYS = 7
# one representative time zone per country (the big audience centre); countries not listed are skipped
ZONES = {
    "IN": "Asia/Kolkata",
    "PK": "Asia/Karachi",
    "NP": "Asia/Kathmandu",
    "BD": "Asia/Dhaka",
    "US": "America/Chicago",
    "CA": "America/Toronto",
    "GB": "Europe/London",
    "IE": "Europe/Dublin",
    "AU": "Australia/Sydney",
    "NZ": "Pacific/Auckland",
    "AE": "Asia/Dubai",
    "SA": "Asia/Riyadh",
    "QA": "Asia/Qatar",
    "KW": "Asia/Kuwait",
    "OM": "Asia/Muscat",
    "SG": "Asia/Singapore",
    "MY": "Asia/Kuala_Lumpur",
    "PH": "Asia/Manila",
    "ID": "Asia/Jakarta",
    "NG": "Africa/Lagos",
    "KE": "Africa/Nairobi",
    "ZA": "Africa/Johannesburg",
    "DE": "Europe/Berlin",
    "FR": "Europe/Paris",
    "NL": "Europe/Amsterdam",
    "IT": "Europe/Rome",
    "ES": "Europe/Madrid",
    "BR": "America/Sao_Paulo",
    "MX": "America/Mexico_City",
    "JP": "Asia/Tokyo",
    "LK": "Asia/Colombo",
}
# share of a day's phone use by local hour (typical short-video pattern: lunch bump, evening peak, quiet night)
ACTIVITY = [2, 1, 0.6, 0.4, 0.4, 0.8, 1.6, 2.8, 3.4, 3.6, 3.8, 4.2, 4.8, 5.0, 4.6, 4.4, 4.6, 5.0, 5.6, 6.4, 7.0, 7.2, 6.2, 4.0]
PATH_NAME = "audience.json"


def path():
    return common.DATA / PATH_NAME


def _norm(counts):
    total = sum(v for v in counts.values() if v > 0)
    return {k: v / total for k, v in counts.items() if v > 0} if total else {}


def youtube_countries():
    """-> {country: views} for the last 28 days, {} without a token"""
    from . import youtube

    if not youtube._creds():
        return {}
    from googleapiclient.discovery import build

    ya = build("youtubeAnalytics", "v2", credentials=youtube._creds(), cache_discovery=False)
    end = dt.datetime.now(dt.UTC).date()
    rep = (
        ya.reports()
        .query(
            ids="channel==MINE",
            startDate=(end - dt.timedelta(days=28)).isoformat(),
            endDate=end.isoformat(),
            metrics="views",
            dimensions="country",
            sort="-views",
            maxResults=50,
        )
        .execute()
    )
    return {row[0]: int(row[1]) for row in rep.get("rows", [])}


def instagram_countries():
    """-> {country: followers}, {} without a token (needs 100+ followers on Instagram's side)"""
    import requests

    from .instagram import GRAPH

    ig_id, token = env("IG_USER_ID"), env("IG_PAGE_TOKEN")
    if not (ig_id and token):
        return {}
    r = requests.get(
        f"{GRAPH}/{ig_id}/insights",
        params={
            "metric": "follower_demographics",
            "period": "lifetime",
            "metric_type": "total_value",
            "breakdown": "country",
            "timeframe": "this_month",
            "access_token": token,
        },
        timeout=60,
    ).json()
    if "error" in r:
        raise RuntimeError(r["error"].get("message", "insights error"))
    out = {}
    for d in r.get("data", []):
        for b in (d.get("total_value") or {}).get("breakdowns", []):
            for res in b.get("results", []):
                out[res["dimension_values"][0]] = int(res["value"])
    return out


def activity(country, ist_hhmm, day=None):
    """how active the audience of `country` is at this India time (ACTIVITY at its local hour)"""
    day = day or dt.date(2026, 1, 15)
    h, m = int(ist_hhmm[:2]), int(ist_hhmm[3:])
    t = dt.datetime.combine(day, dt.time(h, m), tzinfo=zoneinfo.ZoneInfo("Asia/Kolkata"))
    return ACTIVITY[t.astimezone(zoneinfo.ZoneInfo(ZONES[country])).hour]


def plan_languages(times, shares, min_each=1):
    """-> {time: "en"|"hi"} for every slot time. shares = {country: share}"""
    shares = {c: s for c, s in shares.items() if c in ZONES}
    score = {}
    for t in times:
        hi = sum(s * activity(c, t) for c, s in shares.items() if c in HINDI)
        en = sum(s * activity(c, t) for c, s in shares.items() if c not in HINDI)
        score[t] = (hi, en)
    out = {t: "hi" if hi > en else "en" for t, (hi, en) in score.items()}
    for lang, other in (("hi", "en"), ("en", "hi")):
        need = min(min_each, len(times)) - sum(1 for v in out.values() if v == lang)
        if need > 0:  # give the smaller audience its best hours (highest share of its own activity)
            idx = 0 if lang == "hi" else 1
            best = sorted((t for t in times if out[t] == other), key=lambda t: -score[t][idx] / max(1e-9, sum(score[t])))
            for t in best[:need]:
                out[t] = lang
    return out


def refresh(cfg):
    """Weekly: measure where the audience is and rewrite data/audience.json. Every source may fail on its own."""
    from .schedule import slots

    if not cfg["schedule"].get("language_by_audience"):
        return None
    old = read_json(path(), {})
    if old.get("updated") and now_ist() - parse_time(old["updated"]) < dt.timedelta(days=REFRESH_DAYS):
        return old
    counts, sample = {}, 0
    for name, fn in (("YouTube", youtube_countries), ("Instagram", instagram_countries)):
        try:
            got = fn()
            log(f"audience: {name} countries {dict(sorted(got.items(), key=lambda x: -x[1])[:6])}")
            sample += sum(got.values())
            for c, n in _norm(got).items():  # each platform counts equally, whatever its size
                counts[c] = counts.get(c, 0) + n
        except Exception as e:  # noqa: BLE001  (a missing permission never stops the stats run)
            log(f"audience: {name} countries skipped ({str(e)[:160]})", "WARN")
    shares = _norm(counts)
    if not shares:
        log("audience: no country data yet; the config's languages stay", "WARN")
        return old or None
    times = [t for t, _ in slots(dict(cfg, schedule={k: v for k, v in cfg["schedule"].items() if k != "language_at"}))]
    lang = plan_languages(times, shares, int(cfg["schedule"].get("min_slots_each", 1)))
    rec = {
        "updated": now_ist().isoformat(timespec="minutes"),
        "countries": {c: round(s, 3) for c, s in sorted(shares.items(), key=lambda x: -x[1])[:15]},
        "sample": sample,
        "language_at": lang,
        "hindi_share": round(sum(s for c, s in shares.items() if c in HINDI), 3),
    }
    write_json(path(), rec)
    n_hi = sum(1 for v in lang.values() if v == "hi")
    log(f"audience: Hindi share {rec['hindi_share']:.0%} -> {n_hi} Hindi / {len(lang) - n_hi} English slots a day")
    return rec


def apply(cfg):
    """-> cfg whose schedule languages come from data/audience.json (when enabled, fresh and backed by enough data)"""
    s = cfg["schedule"]
    if not s.get("language_by_audience"):
        return cfg
    rec = read_json(path(), {})
    if not rec.get("language_at") or not rec.get("updated"):
        return cfg
    if now_ist() - parse_time(rec["updated"]) > dt.timedelta(days=MAX_AGE_DAYS) or rec.get("sample", 0) < MIN_SAMPLE:
        return cfg
    out = copy.deepcopy(cfg)
    langs = list(rec["language_at"].values())
    base = max(set(langs), key=langs.count)
    out["schedule"]["language"] = base
    out["schedule"]["language_at"] = {t: l for t, l in rec["language_at"].items() if l != base}
    from .schedule import slots

    try:
        slots(out)  # the file was made for another schedule (times changed in config): config decides
    except ValueError:
        return cfg
    return out
