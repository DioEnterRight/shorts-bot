"""Language profiles (config.yaml -> languages). One video = one language.

The repo config has no niche: every language's niche lives in its channel skill.
A language with `skill:` (Hindi) takes its niche, language rules and voices from that channel skill
(channels/<lang>/SKILL.md + profiles/), so the skill is the single source; a language with `niche:` (English) reads the
`niche` packet of that skill file (channels/english/NICHE.md) and keeps config.yaml's voices and prompt file.
"""
import json
import re

from .common import ROOT

LATIN = re.compile(r"[A-Za-z]")
DEVANAGARI = re.compile(r"[ऀ-ॿ]")


def profile(cfg, code):
    langs = cfg["languages"]
    if code not in langs.get("enabled", []) or code not in langs:
        raise ValueError(f"Language '{code}' is not enabled in config.yaml -> languages")
    p = dict(langs[code])
    p["code"] = code
    if p.get("skill"):
        p.update(skill_pack(p["skill"]))
    return p


PACKET = re.compile(r"<!-- packet:(\w+) -->\n(.*?)<!-- /packet -->", re.S)
NICHE_PACKETS = ("pitch", "hi_card_story", "ledger")            # what the channel makes: ideas + story shape + money
RULE_PACKETS = ("language", "tts_line", "roman_lock")          # how the narration and the screen text are written


def skill_pack(skill_dir):
    """the parts of a language channel skill the pipeline routes by: niche, language rules, voices. Script length keeps
    config words_per_second (it sizes the script for OUR voice; the skill's 2.6-3.1 is the reference creator's pace)"""
    base = ROOT / skill_dir
    packets = dict(PACKET.findall((base / "profiles" / "style.md").read_text(encoding="utf-8")))
    missing = [k for k in NICHE_PACKETS + RULE_PACKETS if k not in packets]
    if missing:
        raise ValueError(f"{skill_dir}: profiles/style.md is missing packets {missing}")
    tts = json.loads((base / "profiles" / "profiles.json").read_text(encoding="utf-8"))["tts"]
    return {
        "niche": "\n\n".join(packets[k].strip() for k in NICHE_PACKETS),
        "rules": "\n\n".join(packets[k].strip() for k in RULE_PACKETS),
        "edge_voice": tts.get("edge_voice") or None,
        "voice": tts.get("kokoro_voice") or None,
    }


def niche_file(rel):
    """the `niche` packet of a channel skill's NICHE.md, word for word"""
    packets = dict(PACKET.findall((ROOT / rel).read_text(encoding="utf-8")))
    if "niche" not in packets:
        raise ValueError(f"{rel}: no <!-- packet:niche --> block")
    return packets["niche"]


def niche(cfg, p):
    """the content niche for this language: its channel skill's niche (skill: packets, or the niche: NICHE.md file)"""
    if not p.get("skill") and not p.get("niche"):   # a bare {"code": ...}: the configured profile of that language
        p = profile(cfg, p["code"])
    if p.get("skill"):
        return p["niche"].strip()
    if not p.get("niche"):
        raise ValueError(f"languages.{p.get('code')}: needs `niche:` (a channel skill NICHE.md) or `skill:`")
    return niche_file(p["niche"]).strip()


def enabled(cfg):
    return list(cfg["languages"]["enabled"])


def prompt_text(p):
    """language rules for the script writer: the skill's rules when the language has a skill, else its prompt file"""
    return p["rules"] if p.get("rules") else (ROOT / p["prompt"]).read_text(encoding="utf-8")


def is_latin_word(word):
    return bool(LATIN.search(word)) and not DEVANAGARI.search(word)


def script_ok(text, code):
    """Light sanity check that a Hindi script really is mostly Devanagari (and English is not)."""
    words = [w for w in text.split() if LATIN.search(w) or DEVANAGARI.search(w)]
    if not words:
        return False
    deva = sum(1 for w in words if DEVANAGARI.search(w)) / len(words)
    return deva >= 0.5 if code == "hi" else deva < 0.05
