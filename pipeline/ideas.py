"""IDEA ENGINE: research -> several candidate ideas -> drop near-duplicates -> pick the best.

Near-duplicates are caught locally (no API) by comparing every idea's plain-English core
question ("canonical_en", always English so a Hindi idea is compared with English ones):
  score = max(content-word overlap, character-trigram cosine)
Content words are lower-cased, stop-words removed, lightly stemmed and mapped through a small
synonym table ("tummy" -> "stomach"), so "Why does your stomach growl?" and
"What makes your tummy rumble when hungry" are recognised as the same idea.

data/ideas.json keeps every idea the bot picked (versioned), so history survives forever even
after videos are cleaned up.
"""

import datetime as dt
import json
import math
import re
from collections import Counter

from . import languages, variants
from .common import DATA, ROOT, log, now_ist, read_json, skill_text, write_json

PATH = DATA / "ideas.json"
VERSION = 1

STOP = set(
    """a an the of to in on for at by with from into about over under is are was were be been being am do does
did doing have has had having it its this that these those there here what why how when where which who whom whose
you your yours we our us i me my he she they them their his her him can could would should will shall may might must
if then than so very really just even actually ever never not no yes and or but as up down out off again more most
some any all each every one get gets got getting make makes made making happen happens happened happening thing things
really much many way ways like""".split()
)

SYNONYMS = {
    "tummy": "stomach",
    "belly": "stomach",
    "gut": "stomach",
    "rumble": "growl",
    "rumbling": "growl",
    "growling": "growl",
    "hungry": "hunger",
    "starving": "hunger",
    "brains": "brain",
    "mind": "brain",
    "sneezing": "sneeze",
    "yawning": "yawn",
    "hiccup": "hiccups",
    "goose": "goosebumps",
    "bumps": "goosebumps",
    "skin": "skin",
    "earth": "planet",
    "world": "planet",
    "sleeping": "sleep",
    "asleep": "sleep",
    "dreams": "dream",
    "dreaming": "dream",
    "cold": "cold",
    "freeze": "freeze",
    "frozen": "freeze",
    "freezing": "freeze",
    "wrinkly": "wrinkle",
    "prune": "wrinkle",
    "pruney": "wrinkle",
    "crying": "cry",
    "tears": "cry",
    "eyes": "eye",
    "kids": "child",
    "children": "child",
    "people": "human",
    "humans": "human",
    "body": "body",
    "bodies": "body",
}


def _stem(w):
    for suf in ("ing", "ies", "es", "ed", "s"):
        if len(w) > 4 and w.endswith(suf):
            return w[: -len(suf)] + ("y" if suf == "ies" else "")
    return w


def content_words(text):
    out = set()
    for w in re.findall(r"[a-z]+", (text or "").lower()):
        if w in STOP or len(w) < 3:
            continue
        w = SYNONYMS.get(w, w)
        out.add(SYNONYMS.get(_stem(w), _stem(w)))
    return out


def _trigrams(text):
    t = " ".join(sorted(content_words(text)))
    t = f"  {t}  "
    return Counter(t[i : i + 3] for i in range(len(t) - 2))


def similarity(a, b):
    """0..1 — how much two ideas are the same idea."""
    wa, wb = content_words(a), content_words(b)
    if not wa or not wb:
        return 0.0
    overlap = len(wa & wb) / min(len(wa), len(wb))  # containment: a reworded subset still counts
    jacc = len(wa & wb) / len(wa | wb)
    ta, tb = _trigrams(a), _trigrams(b)
    dot = sum(ta[k] * tb[k] for k in ta)
    cos = dot / (math.sqrt(sum(v * v for v in ta.values())) * math.sqrt(sum(v * v for v in tb.values())) or 1)
    return max(0.5 * overlap + 0.5 * jacc, cos)


# ---------------- ledger ----------------
def load():
    led = read_json(PATH, {})
    led.setdefault("version", VERSION)
    led.setdefault("ideas", [])
    return led


def save(led):
    led["version"] = VERSION
    write_json(PATH, led)


def past_ideas(history, ledger, language=None, across_languages=True):
    """Every earlier idea as (language, text) — ledger entries plus older videos' topics/titles."""
    out = [(i.get("language", "en"), i["canonical_en"]) for i in ledger["ideas"] if i.get("canonical_en")]
    for v in history["videos"]:
        if v.get("status") == "discarded":
            continue
        for key in ("canonical_en", "topic"):
            if v.get(key):
                out.append((v.get("language", "en"), v[key]))
    if not across_languages and language:
        out = [x for x in out if x[0] == language]
    return [t for _, t in out]


def is_duplicate(text, past, threshold):
    best = max(((similarity(text, p), p) for p in past), default=(0.0, None))
    return best[0] >= threshold, best


def rank_key(idea):
    s = idea.get("scores") or {}
    vals = [float(s.get(k, 5)) for k in ("curiosity", "originality", "visual", "clarity", "twist")]
    return sum(vals) + 0.5 * float(s.get("originality", 5))


def money_problem(idea):
    """the Hindi channel's "Money must add up" rule (channel skill, ledger packet): every revenue item is qty x unit_price
    and net = revenue - cost - loan_repayment. -> why it fails, or None (also when the idea carries no ledger)."""
    led = idea.get("ledger")
    if not led:
        return None
    try:
        total = 0.0
        for it in led["items"]:
            amount, kind = float(it["amount"]), it["kind"]
            if kind == "revenue":
                if it.get("qty") is not None and it.get("unit_price") is not None and abs(float(it["qty"]) * float(it["unit_price"]) - amount) > 0.5:
                    return f"{it['qty']} x {it['unit_price']} is not {amount:g}"
                total += amount
            elif kind in ("cost", "loan_repayment"):
                total -= amount
            else:
                return f"unknown item kind {kind!r}"
        if abs(total - float(led["net"])) > 0.5:
            return f"net {led['net']} but the items add up to {total:g}"
    except (KeyError, TypeError, ValueError) as e:
        return f"unreadable ledger ({type(e).__name__}: {e})"
    return None


def choose(candidates, past, threshold, keep=None):
    """Returns (best idea or None, rejected [(idea, reason)]). keep: a list that receives the other good ideas."""
    kept, rejected = [], []
    for idea in candidates:
        text = idea.get("canonical_en", "").strip()
        if not text or not idea.get("hook") or not idea.get("payoff") or idea.get("fact_status") not in ("documented", "disputed", "legend"):
            rejected.append((idea, "incomplete"))
            continue
        money = money_problem(idea)
        if money:
            rejected.append((idea, f"money does not add up: {money}"))
            continue
        dup, (score, match) = is_duplicate(text, past + [k["canonical_en"] for k in kept], threshold)
        if dup:
            rejected.append((idea, f"too close ({score:.2f}) to: {match}"))
            continue
        kept.append(idea)
    kept.sort(key=rank_key, reverse=True)
    if keep is not None:
        keep += kept[1:]
    return (kept[0] if kept else None), rejected


BACKLOG_DAYS, BACKLOG_MAX = 7, 40  # one brainstorm pitches ~8 ideas: the unused good ones wait here (saves Claude calls)


def from_backlog(ledger, language, theme, past, threshold):
    """the best still-original backlog idea for this language + theme, or None"""
    cut = (now_ist() - dt.timedelta(days=BACKLOG_DAYS)).isoformat(timespec="minutes")
    fresh = [i for i in ledger.get("backlog", []) if i.get("language") == language and i.get("theme") == theme and i.get("added", "") >= cut]
    best, _ = choose(fresh, past, threshold)
    return best


def record(ledger, idea, language, theme, video_id, status="produced"):
    """the idea is used: log it, take it off the backlog, park its brainstorm's other good ideas there"""
    backlog = [i for i in ledger.get("backlog", []) if i.get("canonical_en") != idea["canonical_en"]]
    for extra in idea.pop("_spare", []):
        if all(extra["canonical_en"] != i.get("canonical_en") for i in backlog):
            backlog.append({**extra, "language": language, "theme": theme, "added": now_ist().isoformat(timespec="minutes")})
    ledger["backlog"] = backlog[-BACKLOG_MAX:]

    ledger["ideas"].append(
        {
            "canonical_en": idea["canonical_en"],
            "question": idea.get("question"),
            "hook": idea.get("hook"),
            "angle": idea.get("angle"),
            "variants": idea.get("variants"),
            "language": language,
            "theme": theme,
            "video_id": video_id,
            "status": status,
            "created": now_ist().isoformat(timespec="minutes"),
        }
    )


# ---------------- Claude call ----------------
def build_prompt(cfg, theme, lp, past, performance, offered=None):
    tpl = (ROOT / "prompts" / "ideas.md").read_text(encoding="utf-8")
    recent = past[-150:]
    return tpl.format(
        count=int(cfg.get("ideas", {}).get("candidates", 8)),
        theme_name=theme,
        theme_guidance=cfg["themes"][theme]["guidance"].strip(),
        language_name=lp["name"],
        niche=languages.niche(cfg, lp),
        today=now_ist().date().isoformat(),  # the channel's day (India), not the runner's UTC day
        avoid_list="\n".join(f"- {t}" for t in recent) or "(nothing yet)",
        performance=performance,
        story_formula=skill_text("references/02_STORY_FORMULA.md"),
        variants=variants.block(offered),
    )


def generate(cfg, history, theme, lp, performance, call_claude, extract_json):
    """Ask Claude for candidates, drop duplicates, return the best idea."""
    icfg = cfg.get("ideas", {})
    threshold = float(icfg.get("similarity_threshold", 0.5))
    ledger = load()
    past = past_ideas(history, ledger, lp["code"], icfg.get("dedupe_across_languages", True))
    saved = from_backlog(ledger, lp["code"], theme, past, threshold)
    if saved:
        swaps = variants.repair(saved, lp, variants.offer(lp, history), strict=False)  # old ideas: no (or retired) ids
        log(
            f"Idea from the backlog (no Claude call): {saved['canonical_en']}  (variants: {saved.get('variants')}{'; set ' + ', '.join(swaps) if swaps else ''})"
        )
        return saved
    offered = variants.offer(lp, history)
    prompt = build_prompt(cfg, theme, lp, past, performance, offered)
    rejected_all = []
    for attempt in range(1, 3):
        log(f"Brainstorming ideas ({theme}, {lp['code']}) attempt {attempt}")
        extra = ""
        if rejected_all:
            extra = "\n\nThese ideas were rejected as repeats or incomplete; pitch completely different ones:\n" + "\n".join(
                f"- {i.get('canonical_en', '?')} ({why})" for i, why in rejected_all
            )
        try:
            reply = extract_json(call_claude(prompt + extra))
        except (ValueError, json.JSONDecodeError) as e:
            log(f"  Claude's idea reply was not valid JSON ({str(e)[:80]}); asking again", "WARN")
            rejected_all.append(({"canonical_en": "(unreadable reply)"}, str(e)[:100]))
            continue
        spare = []
        for idea in reply.get("ideas", []):
            swaps = variants.repair(idea, lp, offered) if isinstance(idea, dict) and offered else []
            if swaps:
                log(f"  variants fixed by code for {idea.get('canonical_en', '?')[:60]}: {', '.join(swaps)}")
        best, rejected = choose(reply.get("ideas", []), past, threshold, spare)
        for idea, why in rejected:
            log(f"  rejected: {idea.get('canonical_en', '?')} -> {why}")
        rejected_all += rejected
        if best:
            log(f"Idea: {best['canonical_en']}  (angle: {best.get('angle', '')[:80]}; variants: {best.get('variants')}); {len(spare)} more for the backlog")
            return {**best, "_spare": spare}
    raise RuntimeError("No original idea survived the duplicate filter")
