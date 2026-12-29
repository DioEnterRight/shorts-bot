#!/usr/bin/env python3
"""A whole video with free models and nobody at the keyboard. This program walks the steps of SKILL.md with studio.py; a model is asked only for what needs a mind, and every question stands
alone: it carries the brief and the files it is about, never a growing chat (one long chat used up a day's free quota before the script was done).

  python free_run.py --topic "..." [--style ID] [--mood a,b] [--voice edge:NAME] [--channel @name] [--source https://... --source https://...]     begins a video
  python free_run.py                         goes on where it stood: nothing that was answered is asked again
  python free_run.py --yes                   the buyer said yes to script, look picture and final in advance (needed where nobody watches)
  python free_run.py --say "yes, go on"      the buyer's own yes to what was shown last
  python free_run.py --wish "..."            the buyer wants something else in the script
  python free_run.py --again                 a stuck step gets another try
  python free_run.py --until script|voice|camera|look|rough|mid|final      stops after that step
  python free_run.py --pack state.tgz | --unpack state.tgz                 the unfinished video as one file, for another computer

The models: FREE_KEYS = [{"platform": "google", "key": "..."}, ...] (guide/free_keys.md): every provider is asked itself, for what it has today. Or any other address: FREE_ENDPOINTS =
[{"base_url": "...", "key": "...", "models": ["..."]}], or a gateway of your own, FREELLM_BASE_URL and FREELLM_API_KEY.
"small": true in an endpoint = its models answer the small questions only, when no other small model is ready (github/start_local_model.sh).
FREE_MINUTES = how long this machine stays on (330 when nothing is said).
Ends with 0 done, 1 stuck (it says where), 2 used wrongly, 3 the buyer is asked, 75 the free quota is used up, 76 the time of this machine is over. After 75 and 76 the same command goes on.
"""
from __future__ import annotations

import argparse
import base64
import datetime as dt
import hashlib
import json
import os
import re
import signal
import subprocess
import sys
import tarfile
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

HOME = Path(__file__).resolve().parent
WS, STATE = HOME / "org" / "ws", HOME / "free_state.json"
YES = "yes, go on"
TRIES, MOST = 4, 12      # repairs of a step without any progress, and all repairs of one start of it: then a fresh start, once
# The best first; part of a name is enough, what is there today decides. Google's big Flash models give few free answers a day and read pictures, Flash-Lite gives many, OVH's Qwen has no daily limit but two answers a minute
BEST = ("gemini-3.8-flash", "gemini-3.7-flash", "qwen3.5-397b", "gemini-3.6-flash", "gemini-3.5-flash", "gemini-flash-latest", "gemini-3-flash", "qwen3.8", "glm-5", "nemotron-3-ultra", "deepseek-v4", "kimi-k2", "minimax", "qwen3-next",
        "mistral-large", "nemotron-3-super", "gemma-4-31b", "gemini-2.5-flash", "glm-4.6v", "llama-4-maverick", "llama-3.3-70b", "qwen3-32b")
SMALL = ("glm-4.7-flash", "gemma-4", "mistral-small", "qwen3-32b", "llama-3.3-70b", "gemma-3", "llama-4-scout")
NEVER = re.compile(r"gpt|embed|tts|image|audio|live|veo|whisper|guard|rerank|moderation", re.IGNORECASE)      # GPT is the owner's no; the others write no text
ROOM = {"write": 32000, "judge": 12000, "small": 8000}      # letters of an answer are counted in tokens; a thinking model thinks inside of them
nap = time.sleep


class End(Exception):
    """This run is over: code = how the program ends, line = what it says."""

    def __init__(self, code: int, line: str, ready: float = 0):
        super().__init__(line)
        self.code, self.line, self.ready = code, line, ready


def load(p: Path, default=None):
    try:
        return json.loads(Path(p).read_text(encoding="utf-8-sig"))
    except (OSError, ValueError):
        return default


def sha(*parts) -> str:
    return hashlib.sha256("|".join(map(str, parts)).encode("utf-8")).hexdigest()[:16]


# ───────────────────────── reading what a model wrote ─────────────────────────
def json_of(text: str) -> dict:
    """The first whole JSON object of an answer, without the thinking before it and the fences round it."""
    t = re.sub(r"```(?:json)?", "", re.sub(r"<think>.*?</think>", "", text or "", flags=re.DOTALL))
    at = t.find("{")
    if at < 0:
        raise ValueError("there is no JSON object in it")
    try:
        j, _ = json.JSONDecoder(strict=False).raw_decode(t[at:])
    except ValueError as e:
        raise ValueError(f"the JSON is broken or cut off: {e}") from None
    return j


def bare(t: str) -> str:
    m = re.fullmatch(r"\s*```\w*\n(.*?)\n?```\s*", t, re.DOTALL)
    return (m[1] if m else t).strip("\n") + "\n"


def left_out(q: str, j: dict) -> str:
    """Which numbered questions of a judge's file have no answer. The studio takes a gap in the answers for a no and keeps it for this film, so the reader is asked again before it sees them."""
    if "\nQUESTIONS:\n" in q and "\nPACKET:" in q:
        asked, packet = q.split("\nQUESTIONS:\n", 1)[1].split("\nPACKET:", 1)
        want = {"answers": re.findall(r"(?m)^(\d+)\. ", asked) + [f"w{n}" for n in re.findall(r"(?m)^W(\d+)\. ", asked)], "gaps": re.findall(r"(?m)^(v\d+) = ", asked), "hands": re.findall(r'"id": "(g\d+)"', packet),
                "sound": re.findall(r"(?m)^(s\d+)\. ", asked), "variety": re.findall(r"(?m)^(o\d+)\. ", asked), "earlier": re.findall(r"(?m)^(e\d+)\. ", asked)}
        form = packet.rsplit("Reply with ONLY JSON:", 1)[-1]
        lost = [f"{k}: {', '.join(gone)}" for k, ids in want.items() if f'"{k}"' in form and (gone := [i for i in dict.fromkeys(ids) if not str((j.get(k) if isinstance(j.get(k), dict) else {}).get(i) or "").strip()])]
    else:
        lost = [i for i in dict.fromkeys(re.findall(r"(?m)^([FHil]\d+) \(", q)) if i not in j] if "Reply with ONLY JSON" in q else []
    return "no answer to " + "; ".join(lost) if lost else ""


def files_of(text: str) -> tuple[dict, bool]:
    """-> ({name: its whole text, or a list of (old, new)}, is the answer cut off?)"""
    t, out = re.sub(r"<think>.*?</think>", "", text or "", flags=re.DOTALL).replace("\r\n", "\n"), {}
    end = 0
    for m in re.finditer(r"(?ms)^=== (FILE|CHANGE) (\S+)[^\n]*\n(.*?)^=== END[ =]*$", t):
        end = m.end()
        if m[1] == "FILE":
            out[m[2]] = bare(m[3])
        else:
            out.setdefault(m[2], [])
            if isinstance(out[m[2]], list):
                out[m[2]] += re.findall(r"(?ms)^<{5,}[^\n]*\n(.*?)\n^={5,}[^\n]*\n(.*?)^>{5,}", m[3])
    return out, bool(re.search(r"(?m)^=== (?:FILE|CHANGE) ", t[end:]))


def changed(old: str, pairs: list) -> tuple[str, list[str]]:
    """The places put in. A place that is not there exactly once is named and nothing is guessed."""
    bad = []
    for a, b in pairs:
        n = old.count(a)
        if n == 1:
            old = old.replace(a, b.rstrip("\n"))
        else:
            bad.append(f"this old text stands there {n} times, it must stand there exactly once: {a[:160]!r}")
    return old, bad if pairs else ["no readable change came: <<<<<<< old ======= new >>>>>>>"]


def head(p: Path, most: int = 4500) -> str:
    """How a module is used: its own comments and the first line of what it exports, never its body."""
    out = []
    for x in p.read_text(encoding="utf-8", errors="replace").splitlines():
        if (x.startswith("//") and "PRIVATE" not in x) or x.startswith("export"):
            out.append(x[:420] if x.startswith("//") else x[:200])
    return "\n".join(out)[:most]


# ───────────────────────── the free models ─────────────────────────
# Asked directly since 29 Dec 2026: a gateway in front of them listed about 40 models of which 6 answered, and cut every answer after 60 seconds, so only the weakest model could write a script.
# free = the names that cost nothing; day = the hour (UTC) at which a used-up day begins anew; one = the day's quota is for all its models together
PROVIDERS = {"google": {"base_url": "https://generativelanguage.googleapis.com/v1beta/openai", "day": 8}, "openrouter": {"base_url": "https://openrouter.ai/api/v1", "free": r":free$", "day": 0, "one": True},
             "cloudflare": {"base_url": "https://api.cloudflare.com/client/v4/accounts/{account}/ai/v1", "list": "https://api.cloudflare.com/client/v4/accounts/{account}/ai/models/search?per_page=100&task=Text%20Generation", "day": 0, "one": True},
             "zhipu": {"base_url": "https://api.z.ai/api/paas/v4", "models": ["glm-4.7-flash", "glm-4.6v-flash"]}, "groq": {"base_url": "https://api.groq.com/openai/v1"}, "nvidia": {"base_url": "https://integrate.api.nvidia.com/v1"},
             "cerebras": {"base_url": "https://api.cerebras.ai/v1"}, "mistral": {"base_url": "https://api.mistral.ai/v1"}, "ovh": {"base_url": "https://oai.endpoints.kepler.ai.cloud.ovh.net/v1"}}


def providers(text: str) -> list[dict]:
    try:
        keys = [(str(k["platform"]).strip().lower(), str(k["key"]).strip()) for k in json.loads(text)]
    except (ValueError, KeyError, TypeError):      # never the text itself: a key stands in it
        raise End(2, 'FREE_KEYS has a wrong form. It is one line: [{"platform":"google","key":"your key"}]') from None
    out = []
    for who, key in keys:
        if who not in PROVIDERS or (who == "cloudflare" and ":" not in key):
            print(f"the key of {who[:20]!r} is left out: " + ('a Cloudflare key is "accountid:token"' if who in PROVIDERS else "this program knows " + ", ".join(PROVIDERS)), flush=True)
            continue
        account, key = key.split(":", 1) if who == "cloudflare" else ("", key)
        out.append({k: v.replace("{account}", account) if isinstance(v, str) else v for k, v in PROVIDERS[who].items()} | {"who": who, "key": key})
    if out and "ovh" not in dict(keys):
        out.append(PROVIDERS["ovh"] | {"who": "ovh", "key": ""})      # needs no key
    return out


def endpoints() -> list[dict]:
    out = providers(os.environ["FREE_KEYS"]) if os.environ.get("FREE_KEYS", "").strip() else []
    if os.environ.get("FREELLM_BASE_URL"):
        out.append({"base_url": os.environ["FREELLM_BASE_URL"], "key": os.environ.get("FREELLM_API_KEY", ""), "list": os.environ["FREELLM_BASE_URL"].rstrip("/") + "/models?available=true"})
    try:
        out += json.loads(os.environ.get("FREE_ENDPOINTS") or "[]")
        return [dict(e, base_url=str(e["base_url"]).rstrip("/")) for e in out]
    except (ValueError, KeyError, TypeError):
        raise End(2, 'FREE_ENDPOINTS has a wrong form: [{"base_url": "https://.../v1", "key": "...", "models": ["..."]}]') from None


def headed(e: dict) -> dict:
    return {"Content-Type": "application/json", "User-Agent": "free-run/1.0"} | ({"Authorization": "Bearer " + str(e["key"])} if e.get("key") else {})


PER_DAY = re.compile(r"(?i)per.?day|daily")


def told_rest(why: str, day: int | None = 8) -> float | None:
    """Seconds a refusal names, else None. day = the hour (UTC) at which this provider's free day begins: Google's at 08:00."""
    unit = {"ms": .001, "s": 1, "m": 60, "h": 3600, "d": 86400}
    if m := re.search(r"reset ~\s*(\d+)\s*([smhd])", why):
        return max(20, int(m[1]) * unit[m[2]]) + 5
    if day is not None and PER_DAY.search(why):
        now = dt.datetime.now(dt.UTC)
        return ((now.replace(hour=day, minute=0, second=0, microsecond=0) - now).total_seconds() % 86400) + 60
    if m := re.search(r"(?i)(?:retry|try again)[^\d\n]{0,20}(\d+(?:\.\d+)?)\s*(ms|s|m|h)", why):
        return max(5, float(m[1]) * unit[m[2]]) + 2
    return None


def tally(book: dict, model: str, began: float, why: str = "", pics: bool = False) -> None:
    """What each free model really gave today: answers, seconds, pictures read, and what it said when it stopped. The table in guide/free_keys.md rests on it."""
    b = book.setdefault(model, {"answers": 0, "with_pictures": 0, "seconds": 0, "refused": {}, "last_answer": None})
    if not why:
        b.update(answers=b["answers"] + 1, with_pictures=b["with_pictures"] + pics, seconds=round(b["seconds"] + time.time() - began, 1), last_answer=time.strftime("%H:%M", time.gmtime()))
        return
    kind = next((k for k, w in (("no key", "usable provider key"), ("no JSON mode", "response_format"), ("timeout", "timeout"), ("timeout", "timed out"), ("used up or resting", "HTTP 429"), ("used up or resting", "rate_limited")) if w in why), "error of the provider")
    b["refused"][kind] = b["refused"].get(kind, 0) + 1


class Models:
    """Who is asked. What a model cannot do (pictures, JSON mode, long questions) is learnt from its refusal and kept in the state."""

    def __init__(self, st: dict, last: float, save):
        self.st, self.last, self.save, self.ends = st, last, save, endpoints()
        if not self.ends:
            raise End(2, "No free models are named. guide/free_keys.md tells how to get free keys, guide/github.md how to use them.")
        self.there: dict[str, tuple[int, str]] = {}
        self.aide: set[str] = set()     # a small model on this machine: small questions only, after all others
        self.extra: list[str] = []      # a buyer's own list counts, also when we do not know the names
        self.gone: set[str] = set()     # refused for good, in this run
        self.misses: dict[str, int] = {}
        self.latest = ""
        self.rest = {m: t for m, t in st.setdefault("rest", {}).items() if t > time.time()}
        st["rest"] = self.rest
        self.look()

    def knows(self, m: str) -> dict:
        return self.st.setdefault("models", {}).setdefault(m, {})

    def look(self) -> None:
        """The models that are ready now. The gateway leaves a used-up one out until its day begins; who was there once stays in our list and only rests."""
        said, wrong = [], 0
        for n, e in enumerate(self.ends):
            ids = e.get("models")
            if ids and e.get("small"):
                self.aide |= {self.name(n, m) for m in ids}
            elif ids:
                self.extra += [self.name(n, m) for m in ids if self.name(n, m) not in self.extra]
            else:
                try:
                    with urllib.request.urlopen(urllib.request.Request(e.get("list") or e["base_url"] + "/models", headers=headed(e)), timeout=60) as r:
                        d = json.loads(r.read())
                    ids = [str(m["name"] if "result" in d else m["id"]).removeprefix("models/") for m in (d["result"] if "result" in d else d["data"])]
                    ids = [m for m in ids if re.search(e.get("free", ""), m)]
                except (OSError, ValueError, KeyError, TypeError) as x:
                    bad = getattr(x, "code", 0) in (400, 401, 403)
                    wrong += bad
                    said.append(f"{e.get('who') or f'list {n + 1} of the free models'} does not answer ({str(x)[:80]})" + (": its key is wrong or switched off" if bad else ""))
                    continue
            self.there |= {self.name(n, m): (n, m) for m in ids if not NEVER.search(m)}
        if said:
            print("; ".join(said), flush=True)
        if not set(self.there) - self.aide:
            if wrong and wrong == sum(not e.get("small") and e.get("who") != "ovh" for e in self.ends):
                raise End(2, "no key is accepted: they are wrong or switched off. guide/free_keys.md tells how they are made.")
            raise End(75, "the free quota is used up: no free model is ready", time.time() + 3600)

    def name(self, n: int, m: str) -> str:
        return m if n == 0 else f"{m}@{self.ends[n].get('who') or n + 1}"

    def order(self, role: str, pics: bool, size: int) -> tuple[list[str], list[str]]:
        """(who is asked, who is asked only when none of those is back soon). Small questions go to the small models first, so the best quota is kept; Flash-Lite writes and judges only as the last one
        before a pause: every check stays, so it lets nothing weak through."""
        can = [m for m in self.there if m not in self.gone and m not in self.aide and not (pics and self.knows(m).get("blind")) and size < self.knows(m).get("letters", 9e9)]
        pick = lambda want: list(dict.fromkeys(m for w in want for m in can if w in m.lower()))
        lite = [m for m in can if "lite" in m.lower()]
        best = [m for m in dict.fromkeys([*pick(BEST), *(x for x in self.extra if x in can)]) if m not in lite]
        small = [*lite, *(m for m in pick(SMALL) if m not in lite)]
        first, then = (small, best) if role == "small" else (best, small)
        then = [m for m in then if m not in first]
        if role == "small" and not pics and size < 24000:      # what its memory holds; it was measured on these questions alone (sketches, second reader)
            then = [*(m for m in self.aide if m not in self.gone), *then]      # before the best ones: their quota is for the writing
            first = first or then
        return (first, then) if first or then else (can, [])

    def ask(self, role: str, text: str, pics: list[Path], as_json: bool, step: str) -> tuple[str, bool]:
        """-> (answer, cut off?). Waits as long as waiting helps, else ends the run with the state kept."""
        since = time.time()
        while True:
            if time.time() > self.last:
                raise End(76, "the time of this machine is over")
            first, then = self.order(role, bool(pics), len(text))
            if not first and not then and not set(self.there) - self.gone - self.aide:
                raise End(2, "every free model refused for good: the keys are wrong, or they belong to other providers. guide/free_keys.md tells how they are made.")
            if not first and not then:
                raise End(1, "none of the free models that are there can read pictures. Add a free Google key (guide/free_keys.md), then: python free_run.py" if pics else "none of the free models that are there takes a question this long")
            now, back = time.time(), lambda some: min((self.rest.get(m, 0) for m in some), default=9e12)
            ready = [m for m in first if self.rest.get(m, 0) <= now] or ([m for m in then if self.rest.get(m, 0) <= now] if back(first) > now + 90 else [])
            if ready:
                if got := self.try_one(ready[0], role, text, pics, as_json, step):
                    return got
                continue
            soon = back([*first, *then])
            if now - since > 3600:
                raise End(75, "the free quota is used up: no free model answered for an hour", soon)
            if soon > self.last:
                raise End(75, "the free quota is used up: every free model rests", soon)
            if soon - now > 60:
                print(f"all free models rest, {(soon - now) / 60:.0f} minutes", flush=True)
            nap(min(600, max(1, soon - now)))
            self.look()

    def try_one(self, m: str, role: str, text: str, pics: list[Path], as_json: bool, step: str) -> tuple[str, bool] | None:
        n, mid = self.there[m]
        k, e, began = self.knows(m), self.ends[n], time.time()
        see = [{"type": "image_url", "image_url": {"url": f"data:image/{'png' if p.suffix == '.png' else 'jpeg'};base64,{base64.b64encode(p.read_bytes()).decode()}"}} for p in pics]
        mode = as_json and not k.get("no_json_mode")
        body = {"model": mid, "messages": [{"role": "user", "content": [{"type": "text", "text": text}, *see] if see else text}], "temperature": .5, "max_tokens": min(ROOM[role], k.get("room", 10**6))} | ({"response_format": {"type": "json_object"}} if mode else {}) | ({"reasoning_effort": "none"} if m in self.aide else {})
        c = self.st.setdefault("count", {}).setdefault(step, {"calls": 0, "in": 0, "out": 0, "seconds": 0, "refused": {}})
        try:
            req = urllib.request.Request(e["base_url"] + "/chat/completions", data=json.dumps(body).encode(), method="POST", headers=headed(e))
            with urllib.request.urlopen(req, timeout=max(30, min(600, self.last - time.time()))) as r:
                d = json.loads(r.read())
            said, use = str(d["choices"][0]["message"].get("content") or ""), d.get("usage") or {}
            if not re.sub(r"<think>.*?</think>", "", said, flags=re.DOTALL).strip():
                raise ValueError("an empty answer")
        except urllib.error.HTTPError as x:
            why = f"HTTP {x.code} " + x.read()[:6000].decode("utf-8", "replace") + (f" retry after {x.headers['Retry-After']} s" if str(x.headers.get("Retry-After") or "").isdigit() else "")
        except (OSError, ValueError, KeyError, IndexError, TypeError) as x:
            why = f"{type(x).__name__}: {x}"
        else:
            tally(self.st.setdefault("book", {}), m, began, pics=bool(pics))
            c.update(calls=c["calls"] + 1, seconds=round(c["seconds"] + time.time() - began, 1), **{"in": c["in"] + int(use.get("prompt_tokens") or len(text) / 4), "out": c["out"] + int(use.get("completion_tokens") or len(said) / 4)})
            self.misses.pop(m, None)
            self.latest = m
            print(f"  {step}: {m} answered ({role}, {time.time() - began:.0f} s)", flush=True)
            return said, str(d["choices"][0].get("finish_reason")) == "length"
        tally(self.st.setdefault("book", {}), m, began, why)
        c["refused"][m] = c["refused"].get(m, 0) + 1
        self.refused(m, why, len(text), bool(pics), mode)
        self.save()
        return None

    def refused(self, m: str, why: str, size: int, pics: bool, mode: bool) -> None:
        k, code = self.knows(m), int((re.match(r"HTTP (\d+)", why) or (0, 0))[1])
        low = why.lower()
        e = self.ends[self.there[m][0]]
        mates = [x for x, (n, _) in self.there.items() if n == self.there[m][0]]
        if code == 401 and e.get("who"):      # one key, one answer for all its models
            self.gone |= set(mates)
        elif code == 429 and re.search(r"\blimit: 0\b", why):      # Google's word for: this model is not free
            self.gone.add(m)
        elif code in (402, 429) and e.get("one") and PER_DAY.search(why):
            self.rest |= dict.fromkeys(mates, time.time() + told_rest(why, e["day"]))
        elif m in self.aide:      # it still loads, or the drawing needs the machine: later again
            self.rest[m] = time.time() + 300
        elif mode and "response_format" in why:      # the gateway says it with 429 too
            k["no_json_mode"] = True
        elif code in (400, 413, 422, 429) and re.search(r"max_tokens|max_completion_tokens", low) and k.get("room", 10**6) > 4000:
            k["room"] = max(4000, min(ROOM["write"], k.get("room", 10**6)) // 2)
        elif code == 413 or (code in (400, 429) and re.search(r"too large|too long|context.{0,12}(?:length|window)|maximum context", low)):
            k["letters"] = min(k.get("letters", 9e9), max(4000, size * .8))
        elif pics and code in (400, 404, 415, 422):
            k["blind"] = True
        elif "usable provider key" in why or (400 <= code < 500 and code not in (408, 409, 425, 429)):
            self.gone.add(m)
        else:
            self.misses[m] = self.misses.get(m, 0) + 1
            self.rest[m] = time.time() + (told_rest(why, e.get("day", None if e.get("who") else 8)) or (60, 120, 300, 600)[min(self.misses[m], 4) - 1] * (10 if code == 504 else 1))      # 504 = it let us wait five minutes for nothing
        print(f"  {m} refused: {' '.join(why.split())[:140]}", flush=True)

    def distrust(self, m: str, pics: bool = False) -> None:
        """Its answer could not be used: somebody else is asked now. Twice wrong about a picture = it does not see."""
        self.rest[m] = time.time() + 600
        if pics:
            k = self.knows(m)
            k["missed_sight"] = k.get("missed_sight", 0) + 1
            if k["missed_sight"] >= 2:
                k["blind"] = True


# ───────────────────────── the steps ─────────────────────────
FORM = """HOW TO ANSWER. You cannot run or open anything: all you need stands below. Answer with files alone, no word before, between or after them. One file:
=== FILE {one}
its whole new content
=== END
Files you may send: {names}.{change}
"""
CHANGE = """ Of a long file that is there already send only the places that change (one block for each place, as many as you need):
=== CHANGE film.js
<<<<<<<
the old lines, letter for letter as they stand in the file, enough of them to be there exactly once
=======
the new lines
>>>>>>>
=== END"""
PLACES = (("THREE SKETCHES", "sketch"), ("SCRIPT.", "script"), ("SHOW THE BUYER THE SCRIPT", "yes script"), ("VOICE.", "voice"), ("CAMERA PLAN.", "camera"), ("LOOK, part 1", "engine"), ("LOOK, part 2", "look"), ("SHOW THE BUYER THE LOOK", "yes look"),
          ("ROUGH,", "rough"), ("judge rough", "judge rough"), ("MID,", "mid"), ("judge mid", "judge mid"), ("FINAL.", "final"), ("judge final", "judge final"), ("SHOW THE BUYER THE FINAL", "yes final"), ("TITLE,", "package"), ("nothing:", "done"))
ORDER = [p for _, p in PLACES]
LAST = {"script": "yes script", "voice": "voice", "camera": "camera", "look": "yes look", "rough": "judge rough", "mid": "judge mid", "final": "yes final"}
NAMES = {"sketch": "story idea", "script": "script", "voice": "voice", "camera": "camera plan", "look": "look picture", "judge rough": "rough film", "judge mid": "mid film", "yes final": "final film"}


class Run:
    def __init__(self, st: dict, opt, last: float):
        self.st, self.opt, self.last, self.step = st, opt, last, "start"
        self.lang = (re.search(r"(?m)^lang: *(\w+)", (HOME / "config.yaml").read_text(encoding="utf-8")) or ("", "en"))[1]
        self.v = st.get("video", "")
        self.pool = None

    # ── small helpers ──
    @property
    def ep(self) -> Path:
        return WS / "episodes" / self.v

    @property
    def qc(self) -> Path:
        return WS / "qc" / self.v

    def save(self) -> None:
        tmp = STATE.with_suffix(".tmp")
        tmp.write_text(json.dumps(self.st, ensure_ascii=False, indent=0), encoding="utf-8")
        tmp.replace(STATE)

    def text(self, p, most: int = 60000) -> str:
        p = Path(p) if Path(p).is_absolute() else self.ep / p
        return p.read_text(encoding="utf-8-sig", errors="replace")[:most] if p.is_file() else ""

    def studio(self, *a) -> tuple[int, str]:
        """One command of the studio. A draw can be longer than this machine stays on: then it is stopped in time, and the same command goes on with the pieces that are there."""
        with tempfile.TemporaryFile("w+", encoding="utf-8", errors="replace") as f:
            p = subprocess.Popen([sys.executable, "studio.py", *map(str, a)], cwd=HOME, stdout=f, stderr=subprocess.STDOUT, env={**os.environ, "PYTHONIOENCODING": "utf-8"}, **({"start_new_session": True} if os.name != "nt" else {}))
            try:
                p.wait(timeout=max(1, self.last - time.time()))
            except subprocess.TimeoutExpired:
                if os.name == "nt":
                    subprocess.run(["taskkill", "/F", "/T", "/PID", str(p.pid)], capture_output=True, check=False)
                else:
                    os.killpg(p.pid, signal.SIGTERM)      # asked first: the drawing program closes its own browser then, killed at once it would leave it running
                    nap(8)
                    try:
                        os.killpg(p.pid, signal.SIGKILL)
                    except ProcessLookupError:
                        pass
                p.wait()
                raise End(76, "the time of this machine is over") from None
            f.seek(0)
            out = f.read()
        print(f"[{self.step}] studio.py {' '.join(map(str, a))[:90]} -> {p.returncode}", flush=True)
        card = HOME / "card.txt"      # no picture because of this machine is no fault of the film: on 29 Dec a free model rewrote its thing eight times for it, and the day's quota was gone
        if p.returncode and "WebGL context" in out and not (card.is_file() and card.read_text(encoding="utf-8").strip() == "none"):
            print("the graphics card of this machine cannot draw: from now on the processor draws, slowly but surely", flush=True)
            card.write_text("none", encoding="utf-8")
            return self.studio(*a)
        if p.returncode and "Error creating WebGL context" in out:
            raise End(1, "this machine cannot draw at all, not even with its processor. The video is kept: go on with it on another computer (--pack, --unpack), or on GitHub (guide/github.md)")
        return p.returncode, out[-60000:]

    # ── asking ──
    def ask(self, role: str, text: str, pics=(), as_json: bool = False, fresh: bool = False) -> str:
        """An answer is kept under its question, so a run that was stopped asks nothing twice. fresh: a judge; his answer lies in the studio's own file."""
        key = sha(text, *(f"{p.name}{hashlib.sha256(p.read_bytes()).hexdigest()}" for p in pics))
        kept = self.st.setdefault("answers", {})
        if not fresh and key in kept:
            return kept[key]
        said, cut = self.pool.ask(role, text, list(pics), as_json, self.step)
        for _ in range(3):      # a long film.js is longer than one answer
            if as_json or not (cut or files_of(said)[1]):
                break
            more, cut = self.pool.ask(role, f"{text}\n\nYOUR ANSWER SO FAR was cut off. Go on with the very next letter, repeat nothing, end as asked:\n{said}", [], False, self.step)
            said += more
        if not fresh:
            kept[key] = said
        self.save()
        return said

    def ask_json(self, role: str, text: str, pics=(), fresh: bool = False, right=None) -> dict:
        """right(answer) -> what is wrong with it, or nothing."""
        why = ""
        for n in range(5):
            said = self.ask(role, text + (f"\n\n(Try {n + 1}. The last answer could not be used: {why}. Answer with the one JSON object alone.)" if n else ""), pics, True, fresh)
            try:
                j = json_of(said)
                if not (why := right(j) if right else ""):
                    return j
            except ValueError as e:
                why = str(e)
            print(f"  the answer could not be used ({why[:120]}), asked again", flush=True)
        raise End(75, "no free model gave an answer that can be read", time.time() + 3600)

    def make(self, task: str, names: list[str], parts: list[tuple[str, str]], change: bool = False) -> list[str]:
        """One maker's call: the files it sends are written. -> what is wrong with their form (then nothing of that file is written)."""
        text = task.strip() + "\n\n" + FORM.format(one=names[0], names=", ".join(names), change=CHANGE if change else "") + "".join(f"\n\n########## {n}\n{t}" for n, t in parts if t.strip())
        said = self.ask("write", text)
        got, _ = files_of(said)
        if not got and len(names) == 1 and names[0].endswith(".json"):      # the content alone, without the marks
            got = {names[0]: said}
        bad = [f"no file came in the asked form (=== FILE {names[0]} ... === END)"] if not got else []
        for n, new in got.items():
            n = n.split(f"episodes/{self.v}/")[-1]
            if n not in names and not (n.startswith(("props/", "sets/")) and n in self.st.get("own", [])):
                bad.append(f"{n} is not one of the files asked for: {', '.join(names)}")
                continue
            p = self.ep / n
            if isinstance(new, list):
                new, wrong = changed(self.text(p, 10**7), new)
                bad += [f"{n}: {w}" for w in wrong]
            if n.endswith(".json"):
                j = self.readable(n, new)
                if j is None:
                    bad.append(f"{n} is no valid JSON")
                    continue
                new = json.dumps(self.same_words(j) if n == "lines.json" else j, ensure_ascii=False, indent=1)
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(new, encoding="utf-8")
        self.save()
        return bad

    def readable(self, name: str, text: str):
        """The JSON of a file; a broken one is put right by a small model: form only, no word changed."""
        for n in range(3):
            t = bare(text)
            at = min((i for i in (t.find("{"), t.find("[")) if i >= 0), default=0)
            try:
                return json.JSONDecoder(strict=False).raw_decode(t[at:])[0]
            except ValueError as e:
                if n < 2:
                    text = self.ask("small", f"This file {name} is no valid JSON: {e}. Often a quotation mark inside a text without a backslash, or a comma too much. Answer with the same content as valid JSON alone. Change no word of it.\n\n{t}")
        return None

    def same_words(self, new: dict) -> dict:
        """After the buyer's yes the spoken words are fixed: a repair of the film may change what lines.json says about models or the music, never a line."""
        old = load(self.ep / "lines.json", {}) or {}
        if self.step in ("script", "voice") or not isinstance(new, dict) or not old.get("lines"):
            return new
        was = {x["id"]: x for x in old["lines"]}
        rows = {x.get("id"): x for x in new.get("lines") or [] if isinstance(x, dict)}
        return dict(new, lines=[dict(rows.get(i, x), id=i, text=x["text"], **({"roman": x["roman"]} if "roman" in x else {})) for i, x in was.items()])

    def judged(self, *a) -> tuple[int, str]:
        """A command of the studio, with every question it writes answered by a call that sees that one file only."""
        for _ in range(60):      # a film is read in rounds: parts, a second look, questions to the maker, the verdict
            rc, out = self.studio(*a)
            if rc == 3 and (asks := re.findall(r"Read (.+?\.ask\.md) and (?:do|answer)", out)):
                for q in map(Path, asks):
                    self.answer(q, "THE JUDGE ASKS YOU" in out)
                continue
            if rc and re.search(r"[Rr]un the same command again and give", out) and (n := self.st.setdefault("unread", {}).get(self.step, 0)) < 6:      # no verdict came of it: another reader, not a repair
                self.st["unread"][self.step] = n + 1
                self.pool.distrust(self.pool.latest)
                continue
            if rc == 0:
                self.st.setdefault("unread", {}).pop(self.step, None)
            return rc, out
        raise End(1, f"the judge of the {self.step} never came to an end")

    def answer(self, q: Path, maker: bool) -> None:
        to = q.with_name(q.name.replace(".ask.md", ".answer.json"))
        if to.exists():
            return
        t, d = q.read_text(encoding="utf-8"), q.with_name(q.name.split(".")[0])
        pics = [p for p in sorted(d.glob("*.*")) if p.suffix in (".png", ".jpg", ".jpeg")]
        pics.sort(key=lambda p: t.rfind(str(p.resolve())))      # in the order in which the question lists them
        sight = next((m[1] for p in pics if (m := re.fullmatch(r"sight_(\d{4})\.png", p.name))), None)
        t = re.sub(r"(?m)^Write your answer.*\n", "", t).split("\n\nPICTURES. Open every one")[0] + "\n\nYou cannot open or write files: answer with the JSON object alone."
        if pics:
            t += "\nThe pictures are attached in this order: " + ", ".join(p.name for p in pics)
        t = re.sub(r"sight_\d{4}", "sight", t)      # its name tells the number: a model that sees nothing could copy it from there
        if maker:
            t += f"\n\n########## design.md\n{self.text('design.md', 9000)}\n\n########## camera.json\n{self.text('camera.json', 9000)}"
        role = "write" if maker else "small" if "You watch many short story videos" in t or "You are a strict reader" in t else "judge"

        def right(j) -> str:
            if not isinstance(j, dict) or not j:
                return "it is no JSON object with an answer"
            if sight and str(j.get("sight", "")).strip() != sight:
                self.pool.distrust(self.pool.latest, pics=True)
                return "the number in the first picture was not copied into sight"
            return left_out(t, j)
        j = self.ask_json(role, t, pics, fresh=True, right=right)
        to.write_text(json.dumps(j, ensure_ascii=False), encoding="utf-8")
        self.save()

    # ── one step until it holds ──
    def work(self, step: str, check, write, fix, fresh=None) -> None:
        """check() -> (level, faults): faults "" = passed, level = how far it came. Repairs that bring nothing end in one fresh start, then in a plain sentence. No check is ever skipped."""
        s = self.st.setdefault("steps", {}).setdefault(step, {})
        new = lambda: {"best": None, "calls": 0, "all": 0}
        n = s.setdefault("n", 0)      # counts on for ever: after a fresh start the same words would else find the old answer
        if not s.get("begun"):
            write("")
            s.update(begun=True, fresh=0, **new())
            self.save()
        while True:
            level, faults = check()
            if not faults:
                s.update(fresh=0, **new())
                self.save()
                return
            score = [level, -max(1, len(re.findall(r"(?m)^\s*(?:- |FAIL )", faults)))]
            if s["best"] is None or score > s["best"]:
                s.update(best=score, calls=0)
            if s["calls"] >= TRIES or s["all"] >= MOST:
                if s["fresh"]:
                    s["stuck"] = faults[-1500:]
                    raise End(1, f"STUCK at the {step}: {s['all']} repairs and a fresh start did not bring it through. What is still named:\n{faults[-1500:]}\nAnother try: python free_run.py --again. Or another topic.")
                s["n"] = n = n + 1
                (fresh or write)(f"\n\nAN EARLIER TRY DID NOT PASS (start {n}). What was named at its end; go another, simpler way so that none of it can happen:\n{faults[-3000:]}")
                s.update(fresh=1, **new())
            else:
                s["n"] = n = n + 1
                fix(faults, n)
                s.update(calls=s["calls"] + 1, all=s["all"] + 1)
            self.save()

    @staticmethod
    def named(out: str) -> str:
        """What a command of the studio found wrong, without its own talk about the next command."""
        t = out[out.rfind("\n\n", 0, m.start()) if (m := re.search(r"(?m)^[A-Z]+: (?:FIX|REJECT)", out)) and "\n\n" in out[:m.start()] else 0:]
        return re.sub(r"(?m)^(?:Repair exactly these|This was reading \d|NEXT:|  note:|\[\d\d:).*\n?", "", t).strip()[-9000:] or "it stopped without a word"

    @staticmethod
    def level(out: str) -> int:
        """How far a script or picture came: its form, the machine's counts, the reader, the judge."""
        return 3 if "(judge: free-strict)" in out else 2 if "(judge: second reader)" in out else 1 if "(judge: machine)" in out else 0

    REPAIR = "You wrote these files for one short film. Below stands what is wrong with them. Repair exactly that, in the smallest way that really does it; everything else stays word for word as it is. (Repair {n} of this step.)"

    # ── the script ──
    def begin(self) -> None:
        o = self.opt
        words = re.findall(r"[a-z0-9]+", o.topic.lower())
        base = "-".join([w for w in words if w not in ("a", "an", "the", "my", "own", "made", "up", "story", "of", "in", "and", "his", "her", "is", "that", "who")][:3])[:40].strip("-") or "video-" + sha(o.topic)[:6]
        v, n = base, 1
        while (WS / "episodes" / v).exists():
            n += 1
            v = f"{base}-{n}"
        self.step = "start"
        rc, out = self.studio("new", v, "--topic", o.topic, *(["--voice", o.voice] if o.voice else []), *(["--style", o.style] if o.style else []), *(["--mood", o.mood] if o.mood else []))
        if rc:
            raise End(2, out.strip()[-1500:])
        self.st.clear()
        self.st.update(video=v, topic=o.topic, voice=o.voice, channel=o.channel, sources=o.source, begun=time.strftime("%Y-%m-%d %H:%M", time.gmtime()))
        self.v = v
        for u in o.source:
            rc, out = self.studio("source", v, u)
            if rc:
                raise End(2, out.strip()[-1500:])
        self.save()

    def do_sketch(self) -> None:
        a = ["sketch", self.v, *(["--true"] if self.st.get("sources") else [])]
        brief = HOME / "work" / self.v / "brief_sketch.md"
        if not brief.exists():
            self.studio(*a)

        def write(note, n=0):
            q = re.sub(r"\n\nWrite org/ws.*", "", self.text(brief), flags=re.DOTALL) + self.pages() + note + '\n\nAnswer with ONE JSON object alone: {"sketches": ["...", "...", "..."]}'
            j = self.ask_json("write", q + (f"\n(Repair {n}.)" if n else ""))
            (self.ep / "sketches.json").write_text(json.dumps(j, ensure_ascii=False, indent=1), encoding="utf-8")

        def check():
            rc, out = self.judged(*a)
            return 0, "" if rc == 0 and "SKETCH" in out else self.named(out)
        self.work("sketch", check, write, lambda faults, n: write(f"\n\nYour last three were sent back: {faults}", n))

    def pages(self) -> str:
        """A true story: the kept pages, for the writer. The judge gets the same text."""
        kept = [load(p, {}) for p in sorted((HOME / "work" / self.v / "sources").glob("*.json"))]
        return "".join(f"\n\nSOURCE {p.get('url')}:\n{str(p.get('text'))[:14000]}" for p in kept)

    def do_script(self) -> None:
        names, brief = ["design.md", "lines.json"], HOME / "work" / self.v / "brief_script.md"
        rules = lambda: [("THE BRIEF", self.text(brief)), ("guide/script.md", self.text(HOME / "guide" / "script.md")), ("THE SOURCES", self.pages())]

        def write(note):
            self.studio("brief", self.v, "script")
            self.st["anyway"] = bool(note)      # a new script has other lines on purpose
            told = "" if self.st.get("sources") else ' No sources were given: it is a made-up story, "story": "own".'
            self.shape = self.make(f"Write the script of one short film: first design.md, then lines.json, both in one answer. The BRIEF is the rule, guide/script.md shows the form.{told} Tell it with models that exist wherever that is as true; at most two rows of models_needed may be things that must be built, each costs many hours. Count the words of your lines before you answer.{note}", names, rules())

        def fix(faults, n):
            self.kept = self.text("lines.json")
            wide = bool(re.search(r"\d+ words|wpm|lines\.json", faults))
            self.shape = self.make(self.REPAIR.format(n=n) + " Every line that is not named keeps every letter." + "\n\nWRONG:\n" + faults, names,
                                   [("design.md", self.text("design.md")), ("lines.json", self.kept), *(rules() if wide else [("guide/script.md", self.text(HOME / "guide" / "script.md")), ("THE SOURCES", self.pages())])])

        def check():
            if bad := self.__dict__.pop("shape", None):
                return -1, "- " + "\n- ".join(bad)
            rc, out = self.judged("judge", self.v, "script", *(["--anyway"] if self.st.get("anyway") else []))
            if "You also changed lines that nobody named" in out:      # put back by code: that needs no mind
                self.put_back(re.findall(r"(?m)^  (\S+): ", out))
                rc, out = self.judged("judge", self.v, "script")
            if self.level(out) >= 2 or rc == 0:
                self.st["anyway"] = False
            return self.level(out), "" if rc == 0 else self.named(out)
        self.work("script", check, write, fix)

    def put_back(self, ids: list[str]) -> None:
        old = {x["id"]: x for x in (json.loads(self.kept) if getattr(self, "kept", "") else {}).get("lines", [])}
        was = load(self.qc / "script_read.json", {}).get("lines", {})
        j = load(self.ep / "lines.json")
        j["lines"] = [(old[x["id"]] if x["id"] in old and old[x["id"]].get("text") == was.get(x["id"]) else dict(x, text=was.get(x["id"], x["text"]))) if x["id"] in ids else x for x in j["lines"]]
        (self.ep / "lines.json").write_text(json.dumps(j, ensure_ascii=False, indent=1), encoding="utf-8")

    def do_wish(self, wish: str) -> None:
        self.step, self.kept, self.st["anyway"] = "script", self.text("lines.json"), True
        for n in range(1, 4):
            bad = self.make(self.REPAIR.format(n=n) + f"\n\nThis time nothing is wrong: the buyer has read the script and wishes: {wish}\nDo it, and change only the lines it needs.", ["design.md", "lines.json"],
                            [("design.md", self.text("design.md")), ("lines.json", self.text("lines.json")), ("guide/script.md", self.text(HOME / "guide" / "script.md"))])
            if not bad:
                return
        raise End(1, "the wish could not be written into the script: " + "; ".join(bad))

    # ── the buyer ──
    def do_yes(self, what: str) -> None:
        if what == "script":
            j = load(self.ep / "lines.json", {})
            shown = "\n".join(f"{n}. {x.get('roman') or x['text']}" for n, x in enumerate(j.get("lines", []), 1)) + f"\nSources: {'; '.join(map(str, j.get('sources') or []))}"
        else:
            shown = str(self.ep / "look" / "frame.jpg") if what == "look" else str(HOME / "OUTPUT" / self.v / "final.mp4")
        said = self.opt.say or (YES if self.opt.yes else "")
        print(f"\nTHE {what.upper()}, passed by its judge:\n{shown}\n", flush=True)
        if not said:
            raise End(3, f"Is it good? Then: python free_run.py --say \"{YES}\"" + (" . Something else wanted: python free_run.py --wish \"...\"" if what == "script" else ""))
        self.opt.say = ""      # one yes for one thing
        rc, out = self.studio("approve", self.v, what, said)
        if rc:
            raise End(1, out.strip()[-600:])

    # ── the voice ──
    def do_voice(self) -> None:
        s = self.st.setdefault("steps", {}).setdefault("voice", {"calls": 0})
        rc, out = self.studio("voice", self.v)
        for wait in (120, 300):
            if "does not answer now" not in out and "listener could not be loaded" not in out:
                break
            nap(wait)
            rc, out = self.studio("voice", self.v)
        if "does not answer now" in out:
            if self.st.get("voice"):
                raise End(75, "the free online voice you chose does not answer", time.time() + 3600)
            subprocess.run([sys.executable, "setup.py", "--offline-voice"], cwd=HOME, check=False)      # nobody chose the voice: the studio's own way out is the offline one
            offline = re.search(r"studio\.py voice \S+ (kokoro:\S+)", out)
            _, out = self.studio("voice", self.v, offline[1] if offline else "")
        if "Every line named above is open" in out:      # a better listener first; nobody may wave a word through
            _, out = self.studio("voice", self.v, "--second")
        if self.next() != "voice":
            return
        if not re.search(r"Every line named above is open|has a slip|shorten the script", out):
            raise End(75, f"the voice could not be made: {out.strip()[-300:]}", time.time() + 3600)
        if s["calls"] >= TRIES:
            raise End(1, f"STUCK at the voice: the listener does not hear these words as they are written:\n{self.named(out)[-900:]}\nListen to OUTPUT/{self.v}/voice.wav: guide/voice.md tells how the buyer's own ear settles it.")
        s["calls"] += 1
        self.kept, self.st["anyway"] = self.text("lines.json"), True
        self.make(self.REPAIR.format(n=s["calls"]) + "\n\nThe voice has spoken the script and a listener compared it. For each line that is named write the word that was misheard another way, or say it with a plainer word of the same meaning and length.\n\nWRONG:\n" + self.named(out),
                  ["lines.json"], [("lines.json", self.kept), ("guide/script.md", self.text(HOME / "guide" / "script.md"))])

    def do_camera(self) -> None:
        brief = HOME / "work" / self.v / "brief_camera.md"
        parts = lambda: [("THE BRIEF", self.text(brief)), ("design.md", self.text("design.md"))]

        def write(note):
            self.studio("brief", self.v, "camera")
            self.shape = self.make("Write the camera plan of this short film, camera.json. The BRIEF is the rule and shows the form." + note, ["camera.json"], parts())

        def fix(faults, n):
            self.shape = self.make(self.REPAIR.format(n=n) + "\n\nWRONG:\n" + faults, ["camera.json"], [("camera.json", self.text("camera.json")), *parts()])

        def check():
            if bad := self.__dict__.pop("shape", None):
                return -1, "- " + "\n- ".join(bad)
            rc, out = self.judged("judge", self.v, "camera")
            return self.level(out), "" if rc == 0 else self.named(out)
        self.work("camera", check, write, fix)

    # ── the things of the film ──
    def do_engine(self) -> None:
        rc, out = self.studio("look", self.v)
        if rc:
            raise End(1, "the engine could not be put into the video: " + out.strip()[-600:])

    def library(self) -> str:
        if not hasattr(self, "_library"):
            self._library = self.studio("library")[1]
        sets = sorted(f"sets/{p.name}" for p in (WS / "engine" / "sets").glob("*.js") if "_demo" not in p.name)
        return self._library + "\nOTHER PLACES OF THE ENGINE\n  " + "\n  ".join(sets)

    def there(self, f: str) -> bool:
        return any((d / f).is_file() for d in (self.ep, WS / "engine"))

    def in_library(self, m: dict) -> str:
        """The library's model for a row of models_needed. The director takes an exact match only (kind, traction, region, year), so code looks, not a model."""
        low = lambda x: str(x).strip().lower()
        for e in (load(HOME / "org/ours/models/INDEX.json", {}) or {}).get("entries", []):
            t = e.get("tags") or {}
            era = t.get("era") or [0, 0]
            if (low(t.get("kind")), low(t.get("power")), low(t.get("region"))) == (low(m.get("kind")), low(m.get("traction")), low(m.get("region"))) and era[0] <= m["year"] <= era[1]:
                return e["id"]
        return ""

    def do_things(self) -> None:
        """One question: which people and places of the library play, and how the things look that it lacks. Then every missing thing, one at a time, with its own judge."""
        j = load(self.ep / "lines.json", {}) or {}
        need = [dict(m, year=int((re.search(r"\d{4}", str(m.get("year"))) or ["2000"])[0]), traction=m.get("traction") or "none", region=m.get("region") or "any") for m in j.get("models_needed") or [] if isinstance(m, dict)]
        has = {str(m.get("what")): self.in_library(m) for m in need}
        missing = [m for m in need if not has[str(m.get("what"))]]
        if not self.st.get("cast"):
            def right(c) -> str:
                if not isinstance(c.get("use"), list) or not c["use"]:
                    return '"use" is the list of library files'
                if lost := [f for f in c["use"] if not self.there(str(f))]:
                    return f"not in the library: {', '.join(map(str, lost))}"
                build = [b for b in c.get("build") or [] if isinstance(b, dict)]
                if lost := [str(m.get("what")) for m in missing if m.get("what") not in [b.get("what") for b in build]]:
                    return "no row in build for: " + ", ".join(lost)
                if bad := [str(b.get("file")) for b in build if not re.fullmatch(r"(?:props|sets)/[a-z0-9_]+\.js", str(b.get("file"))) or self.there(str(b.get("file")))]:
                    return f'"file" is a new name like props/old_lock.js; not so: {", ".join(bad)}'
                return ""
            c = self.ask_json("write", "Choose what plays in this short film: the people, the place and the things of the library that are as true as the story wants. Small things that are only held or lie about are made in film.js later, name only library files here.\n"
                "Answer with ONE JSON object:\n"
                '{"use": ["cast/<file>.js", "sets/<file>.js", "props/<file>.js"], "build": [{"what": "<word for word>", "file": "props/<new_name>.js", "near": "<the closest library file, or empty>", "facts": "<size in metres, material, parts that move; [A] = assumed>"}]}\n'
                f"One row in build for each of these, the library has none of them: {json.dumps(missing, ensure_ascii=False)}\nThese models are there, put their files into use: {json.dumps([x for x in has.values() if x])}\n\n########## design.md\n{self.text('design.md')}"
                f"\n\n########## lines.json\n{self.text('lines.json')}\n\n########## THE LOOK PLAN\n{self.text('look/plan.json', 6000)}\n\n########## THE LIBRARY\n{self.library()}", right=right)
            rows = {str(m.get("what")): m for m in missing}
            c["build"] = [dict(b, **{k: rows[b["what"]].get(k) for k in ("kind", "region")}, power=rows[b["what"]]["traction"], era=f"{rows[b['what']]['year'] - 30},{rows[b['what']]['year'] + 30}") for b in c.get("build") or [] if b.get("what") in rows]
            self.st.update(cast=c, own=[b["file"] for b in c["build"]])
            self.save()
        for b in self.st["cast"]["build"]:
            if b["file"] not in self.st.setdefault("built", []):
                self.build(b)
                self.st["built"].append(b["file"])
                self.save()
        by = {k: v for k, v in has.items() if v} | {b["what"]: Path(b["file"]).stem for b in self.st["cast"]["build"]}
        if need:      # the rows go to "models" when their module is there
            j["models"] = [*(j.get("models") or []), *(dict(m, module=by[str(m.get("what"))]) for m in need if str(m.get("what")) in by)]
            j["models_needed"] = [m for m in need if str(m.get("what")) not in by]
            (self.ep / "lines.json").write_text(json.dumps(j, ensure_ascii=False, indent=1), encoding="utf-8")

    def build(self, b: dict) -> None:
        f = b["file"]
        near = self.text(b.get("near") or "none", 14000)
        parts = [("guide/new_thing.md", self.text(HOME / "guide" / "new_thing.md")), ("WHAT IT IS", json.dumps(b, ensure_ascii=False)), ("THE KEYWORDS", self.text(HOME / "org/ours/MODEL_KEYWORDS.md", 9000)), (f"THE CLOSEST THING, {b.get('near')}, to learn from", near if "_mesh" not in near[:3000] else "")]
        flags = [x for k in ("kind", "power", "era", "region", "what", "facts") if b.get(k) for x in (f"--{k}", str(b[k]))]

        def write(note):
            self.shape = self.make(f"Build one thing for a short film as a module of three.js, {f}. Section 3 of guide/new_thing.md shows the form: build(ctx, o) and demo(ctx) with four views." + note, [f], parts)

        def fix(faults, n):
            self.shape = self.make(self.REPAIR.format(n=n) + "\n\nWRONG:\n" + faults, [f], [(f, self.text(f)), *parts[:2]], change=True)

        def check():
            if bad := [*(self.__dict__.pop("shape", None) or []), *self.code_faults([f])]:
                return 0, "- " + "\n- ".join(bad)
            rc, out = self.studio("thing", self.v, "shoot", f)
            if rc:
                return 1, "- its page does not run: " + out.strip()[-1500:]
            rc, out = self.judged("thing", self.v, "judge", f, *flags)
            if rc:
                return 2, self.named(out)
            rc, out = self.studio("thing", self.v, "save", f)
            return 3, "" if rc == 0 else self.named(out)
        self.work(f"thing {Path(f).stem}", check, write, fix)

    # ── the film ──
    def imports(self, f: str) -> list[str]:
        code = re.sub(r"(^|[^:'\"\\])//.*$", r"\1", re.sub(r"/\*.*?\*/", "", self.text(f, 10**7), flags=re.DOTALL), flags=re.MULTILINE)
        return sorted({os.path.normpath(os.path.join(os.path.dirname(f), m)).replace("\\", "/") for m in re.findall(r"(?:\bfrom\s*|\bimport\s*\(?\s*)['\"](\.{1,2}/[^'\"?]+)", code)})

    def code_faults(self, files: list[str]) -> list[str]:
        """What needs no picture and no model: does the code read, is every imported file there? A module of the engine that the video lacks is brought by the studio's own tool."""
        bad = []
        for f in files:
            if not self.text(f).strip():
                bad.append(f"{f} is missing or empty")
                continue
            p = subprocess.run(["node", "--check", str(self.ep / f)], capture_output=True, text=True, encoding="utf-8", errors="replace", check=False, cwd=WS)
            if p.returncode:
                bad.append(f"{f} is no valid JavaScript: " + "\n".join(x for x in p.stderr.splitlines() if x.strip() and "node:" not in x)[:700].replace(str(self.ep) + os.sep, ""))
                continue
            lost = [x for x in self.imports(f) if not (self.ep / x).is_file()]
            if ready := [x for x in lost if (WS / "engine" / x).is_file()]:
                subprocess.run(["node", "tools/new-episode.mjs", self.v, "--add", ",".join(ready)], cwd=WS, capture_output=True, check=False)
            bad += [f"{f} imports {x}, and there is no such file" for x in lost if not (self.ep / x).is_file()]
        return bad

    def heads(self) -> list[tuple[str, str]]:
        """How to use what the film uses: the engine's drive parts always, then the chosen people, places and things."""
        always = ["core/layout.js", "core/cam.js", "cast/figure.js", "cast/acting.js", "lib/staging.js", "lib/feeling.js", "lib/camera_ride.js", "lib/look.js", *(["lib/roman.js"] if self.lang == "hi" else [])]
        chosen = [f for f in [*((self.st.get("cast") or {}).get("use") or []), *self.st.get("own", []), *self.imports("film.js")] if f not in always]
        out = []
        for f in dict.fromkeys([*always, *chosen]):
            p = next((d / f for d in (self.ep, WS / "engine") if (d / f).is_file()), None)
            if p:
                out.append((f"HOW TO USE {f}", head(p, 6000 if f == "lib/staging.js" else 3500 if f in always else 2600)))
        return out[:34]

    def film_parts(self, stage: str, first: bool) -> list[tuple[str, str]]:
        self.studio("brief", self.v, stage)
        books = HOME / "org/pack/plugin/skills/org-visual/references"
        return [("THE BRIEF", self.text(HOME / "work" / self.v / f"brief_{stage}.md")), ("guide/film.md", self.text(HOME / "guide" / "film.md")), ("EVERY SPOKEN WORD: its number, the word, its second", self.studio("words", self.v)[1]),
                ("design.md", self.text("design.md")), ("camera.json", self.text("camera.json")), ("lines.json", self.text("lines.json")), *self.heads(),
                *([("THE ENGINE", self.text(books / "engine.md", 14000)), ("THE PEOPLE", self.text(books / "characters.md", 9500))] if first else [])]

    def film_fix(self, stage: str, faults: str, n: int, hard: str = "") -> None:
        """A repair sends the film, the faults and how the used parts work, not the whole brief again."""
        names = ["film.js", "lines.json", *(["notes.json"] if stage != "look" else []), *(["audio/events.json"] if stage == "final" else []), *self.st.get("own", [])]
        have = [(x, self.text(x, 120000)) for x in ("film.js", "notes.json", *self.st.get("own", []))] + ([("audio/events.json", self.text("audio/events.json", 20000))] if "events" in faults and stage == "final" else [])
        self.shape = self.make(self.REPAIR.format(n=n) + " Never set visible or a position in view, never hide a fault: do it right." + hard + "\n\nWRONG:\n" + faults, names,
                               [*have, ("lines.json", self.text("lines.json")), ("camera.json", self.text("camera.json")), ("guide/film.md", self.text(HOME / "guide" / "film.md")), ("EVERY SPOKEN WORD: its number, the word, its second", self.studio("words", self.v)[1]), *self.heads()], change=True)

    def form_faults(self) -> list[str]:
        return [*(self.__dict__.pop("shape", None) or []), *self.code_faults(["film.js", *(f for f in self.st.get("own", []) if (self.ep / f).exists())])]

    def do_look(self) -> None:
        self.do_things()

        def write(note):
            self.shape = self.make("Write film.js of this short film up to its first scene, in its real light: the place, the people, the camera of the first lines, and all that build(ctx) must return. The whole file. Use only names that the HOW TO USE parts show. Every name in \"shows\" of lines.json is the name (obj.name) of a thing or person in the scene."
                                   + note, ["film.js"], [("film.js AS IT IS NOW, the starting page: copy its form", self.text("film.js")), *self.film_parts("look", True)])

        def check():
            if bad := self.form_faults():
                return 0, "- " + "\n- ".join(bad)
            rc, out = self.studio("stills", self.v, "0.5")
            if rc:
                return 1, "- the page does not run: " + out.strip()[-2500:]
            rc, out = self.judged("judge", self.v, "look")
            return 2 + self.level(out), "" if rc == 0 else self.named(out)
        self.work("look", check, write, lambda faults, n: self.film_fix("look", faults, n))

    def eyes(self, stage: str) -> str:
        """The maker looks at single pictures before the only draw: every line for the rough, every place for the mid. Once for each stage."""
        done = self.st.setdefault("looked", [])
        if stage in done:
            return ""
        start: dict = {}
        words = (load(self.ep / "timeline.json", {}) or {}).get("words", [])
        for w in words:
            start.setdefault(w["line"], [w["t0"], w["t1"]])[1] = w["t1"]
        firsts = [p["lines"][0] for p in (load(self.ep / "camera.json", {}) or {}).get("places") or [] if isinstance(p, dict) and p.get("lines")]
        ids = [i for i in start if stage == "rough" or i in firsts][:24]
        ts = {i: round((start[i][0] + start[i][1]) / 2, 2) for i in ids}
        rc, out = self.studio("stills", self.v, ",".join(f"{t:.2f}" for t in ts.values()))
        m = re.search(r"open them: (.+)", out)
        if rc or not m:
            return "- the page does not run: " + out.strip()[-2500:]
        pics = sorted((p for p in Path(m[1].strip()).iterdir() if p.suffix in (".jpg", ".png")), key=lambda p: float(p.stem.lstrip("t").split("_")[0]))
        said = {x["id"]: x.get("text", "") for x in (load(self.ep / "lines.json", {}) or {}).get("lines", [])}
        found = []
        for a in range(0, len(pics), 8):
            rows = list(ts.items())[a:a + 8]
            j = self.ask_json("judge", "You made this short animated film (drawn dolls with big heads, thin line arms, in a 3D world). Before it is drawn you look at one picture of each line. Name only what a viewer would take for a mistake: nothing or black to see, the line's thing not in "
                              "the picture, a head or hand cut off, somebody inside a wall or in the floor, a thing hanging in the air, a face hidden by the captions. Nothing wrong = an empty list.\n"
                              + "\n".join(f"picture {n}: {i}, second {t}: {said.get(i)}" for n, (i, t) in enumerate(rows, 1)) + '\nAnswer with ONE JSON object: {"faults": [{"where": "l3", "what": "...", "fix": "..."}]}', pics[a:a + 8])
            found += [f"- {f.get('where')}: {f.get('what')}\n    fix: {f.get('fix')}" for f in j.get("faults") or [] if isinstance(f, dict)]
        done.append(stage)
        self.save()
        return "\n".join(found)

    def drawn(self, stage: str) -> bool:
        return (self.qc / f"drawn_{stage}.json").exists()

    SIMPLER = " Several repairs did not help: take the named part out and build it new, in the simplest way that still shows the line."

    def do_film(self, stage: str) -> None:
        """Rough, mid and final up to the draw, and for the final its judge too: a fault of the final costs only its own seconds, so it goes round here."""
        first = "Now finish the film. The first scene has passed its judge: keep it. Send the WHOLE film.js for all lines to the end, and notes.json (what looks strange but is right; [] when nothing does). Every name in \"shows\" of lines.json is the name (obj.name) of a thing or person in the scene, in the picture on its line."

        def write(note):
            if stage == "rough":
                self.captions()
                self.shape = self.make(first + note, ["film.js", "notes.json", "lines.json"], [("film.js AS IT IS NOW", self.text("film.js", 120000)), *self.film_parts("rough", True)])
                return
            self.studio("brief", self.v, stage)
            m = re.search(r"(?s)NAMED BY THE JUDGE IN THE STAGE BEFORE.*?(?=\n\n)", self.text(HOME / "work" / self.v / f"brief_{stage}.md"))
            if m:
                self.film_fix(stage, m[0], 0)

        def fresh(note):
            self.film_fix(stage, note, 0, self.SIMPLER) if stage != "rough" else write(note)

        def check():
            if bad := self.form_faults():
                return 0, "- " + "\n- ".join(bad)
            if stage in ("rough", "mid") and stage not in self.st.get("looked", []):
                rc, out = self.studio("precheck", self.v)
                if rc:
                    return 1, self.fails(out)
                if named := self.eyes(stage):
                    return 2, named
            if stage == "final":
                now = sha(*(hashlib.sha256((self.ep / f).read_bytes()).hexdigest() for f in ("film.js", "lines.json", *self.st.get("own", [])) if (self.ep / f).exists()))
                if self.st.get("repaired") != now:
                    rc, out = self.judged("repairs", self.v)
                    if rc:
                        return 2, self.named(out)
                    self.st["repaired"] = now
                    self.save()
                if self.st.get("final") != now:
                    rc, out = self.studio("draw", self.v, "final")
                    if rc:
                        return 3, self.fails(out)
                    self.st["final"] = now
                    self.save()
                rc, out = self.judged("judge", self.v, "final")
                return 4, "" if rc == 0 else self.named(out)
            rc, out = self.studio("draw", self.v, stage)
            return 3, "" if rc == 0 and self.drawn(stage) else self.fails(out)
        self.work(stage, check, write, lambda faults, n: self.film_fix(stage, faults, n), fresh)

    @staticmethod
    def fails(out: str) -> str:
        """The faults of a precheck or a draw: its FAIL rows and what the studio says at the end, not the log."""
        rows = [x for x in out.splitlines() if re.match(r"\s*(?:FAIL |fix: |- |\w+: FAIL)", x) or "Error" in x]
        end = [x for x in out.strip().splitlines()[-4:] if x not in rows]
        return "\n".join([*(x[:600] for x in rows[:45]), *end])[:9000].strip()

    def captions(self) -> None:
        """The numbers of the plan's captions: a copy, no work for a model."""
        p = (load(self.ep / "variety" / "plan.json", {}) or {}).get("caption")
        if p and not (self.ep / "variety" / "caption.json").exists():
            (self.ep / "variety" / "caption.json").write_text(json.dumps(p["p"], ensure_ascii=False, indent=1), encoding="utf-8")

    def do_read(self, stage: str) -> None:
        """The one reading of the rough or the mid. What the judge names is repaired in the next stage; what the machine names before he reads is repaired here, the film is not drawn again for it."""
        def check():
            if bad := self.form_faults():
                return 0, "- " + "\n- ".join(bad)
            _, out = self.judged("judge", self.v, stage)
            return 1 + self.level(out), "" if self.next() != f"judge {stage}" else self.named(out)
        hard = lambda note: self.film_fix(stage, note, 0, self.SIMPLER) if note else None
        self.work(f"reading of the {stage}", check, hard, lambda faults, n: self.film_fix(stage, faults, n))

    def do_package(self) -> None:
        self.studio("brief", self.v, "final")
        plan = "\n".join(re.findall(r"(?ms)^- (?:TITLE|THUMB|DESC) = .*?(?=^- [A-Z]+ = |^\S|\Z)", self.text(HOME / "work" / self.v / "brief_final.md")))
        kinds = {k: o.get("what") for k, o in ((load(HOME / "org/ours/variety/thumb.json", {}) or {}).get("options") or {}).items()}
        d, tl = self.qc / "for_thumb", (load(self.ep / "timeline.json", {}) or {}).get("words", [])
        if not list(d.glob("*.jpg")):
            ts = [tl[int(len(tl) * (k + .5) / 8)]["t0"] for k in range(8)] if tl else [1.0]
            _, out = self.studio("stills", self.v, ",".join(f"{t:.2f}" for t in ts))
            d.mkdir(parents=True, exist_ok=True)
            for p in (Path(m[1].strip()).glob("*.jpg") if (m := re.search(r"open them: (.+)", out)) else []):
                (d / p.name).write_bytes(p.read_bytes())
        pics = sorted(d.glob("*.jpg"), key=lambda p: float(p.stem.lstrip("t").split("_")[0]))[:8]
        parts = [("guide/package.md", self.text(HOME / "guide" / "package.md")), ("THE PLAN'S OPTIONS", plan), ("LAYOUTS for \"option\" in thumb.json", json.dumps(kinds, ensure_ascii=False)), ("lines.json", self.text("lines.json"))]
        names = ["thumb.json", "UPLOAD.md", "meta.json"]

        def write(note, n=0):
            old = [(x, self.text(x)) for x in names] if n else []
            text = (self.REPAIR.format(n=n) + "\n\nWRONG:\n" + note if n else "Write title, thumbnail plan and description of this finished short film: UPLOAD.md, meta.json and thumb.json, all three in one answer. The pictures are single seconds of the film, their second is their name; "
                    "choose the thumbnail's second and measure its boxes on them." + note) + "\n\n" + FORM.format(one="UPLOAD.md", names=", ".join(names), change="") + "".join(f"\n\n########## {a}\n{b}" for a, b in [*old, *parts] if b.strip()) + "\n\nThe pictures: " + ", ".join(p.name for p in pics)
            got, _ = files_of(self.ask("write", text, pics))
            for x in names:
                if isinstance(got.get(x), str):
                    j = self.readable(x, got[x]) if x.endswith(".json") else None
                    (self.ep / x).write_text(json.dumps(j, ensure_ascii=False, indent=1) if j is not None else got[x], encoding="utf-8")

        def check():
            ch = self.st.get("channel")
            rc, out = self.studio("package", self.v, *(["--channel", ch] if ch else []))
            return 0, "" if rc == 0 else self.fails(out)
        self.work("package", check, write, write)

    # ── the walk ──
    def next(self) -> str:
        """The studio itself says where the video stands."""
        for n in range(1, 6):
            _, out = self.studio("next", self.v)
            said = out.split("NEXT: ", 1)[-1]
            said = re.sub(r"judge \S+ (rough|mid|final)", r"judge \1", said)
            if "NEXT: " in out:
                return next(p for w, p in PLACES if said.startswith(w) or (w.startswith("judge") and said.startswith(f"python studio.py {w}")))
            step, self.step = self.step, "script"
            self.make(self.REPAIR.format(n=n) + "\n\nWRONG:\n" + out[-1500:], ["lines.json"], [("lines.json", self.text("lines.json")), ("guide/script.md", self.text(HOME / "guide" / "script.md"))])
            self.step = step
        raise End(1, "STUCK: lines.json stays in a wrong form: " + out.strip()[-600:])

    def go(self) -> None:
        self.pool = Models(self.st, self.last, self.save)
        do = {"sketch": self.do_sketch, "script": self.do_script, "voice": self.do_voice, "camera": self.do_camera, "engine": self.do_engine, "look": self.do_look, "rough": lambda: self.do_film("rough"), "mid": lambda: self.do_film("mid"),
              "final": lambda: self.do_film("final"), "judge final": lambda: self.do_film("final"), "judge rough": lambda: self.do_read("rough"), "judge mid": lambda: self.do_read("mid"), "package": self.do_package}
        stop, same = ORDER.index(LAST.get(self.opt.until, "done")), [None, 0]
        if self.opt.wish:
            self.do_wish(self.opt.wish)
        while True:
            at = self.next()
            self.st["at"] = at
            self.save()
            if at == "done" or ORDER.index(at) > stop:
                return
            same = [at, same[1] + 1 if same[0] == at else 0]
            if same[1] > 8:
                raise End(1, f"STUCK at the {at}: the studio asks for it again and again")
            self.step = {"judge rough": "rough", "judge mid": "mid", "judge final": "final", "engine": "look"}.get(at, at)
            self.do_yes(at[4:]) if at.startswith("yes ") else do[at]()

    def moved(self) -> bool:
        """Did this machine bring the video any further? Twice nothing = one command is longer than the machine stays on: starting again for ever helps nobody."""
        now = [self.st.get("at"), len(self.st.get("answers", {})), *(sum(1 for _ in d.rglob(k)) if d.is_dir() else 0 for d, k in ((self.ep / "out", "*.mp4"), (self.qc, "*.answer.json"), (self.qc, "drawn_*.json"))), self.st.get("repaired"), self.st.get("final")]
        was = self.st.get("over") or [None, 0]
        self.st["over"] = [now, was[1] + 1 if was[0] == now else 0]
        return self.st["over"][1] < 2

    def so_far(self) -> str:
        at = ORDER.index(self.st.get("at", "sketch"))
        return ", ".join(t for p, t in NAMES.items() if ORDER.index(p) < at) or "the topic"


# ───────────────────────── the state as one file, the end of a run ─────────────────────────
def pack(to: Path) -> int:
    """Everything an unfinished video needs on another machine: its files, its checks, its answers, the things it added to the library. Never the installed programs."""
    own = [e.get("path", "") for e in (load(HOME / "org/ours/lib/INDEX.json", {}) or {}).get("entries", []) if str(e.get("id", "")).startswith("own:")]
    want = ["free_state.json", "last_videos.json", "work", "OUTPUT", "org/ws/episodes", "org/ws/qc", "org/ours/variety_history.json", "org/ours/look_history.json", *(["org/ours/lib/INDEX.json", "org/ours/models/INDEX.json", *own] if own else [])]
    skip = lambda i: None if re.search(r"/node_modules(?:/|$)|\.part\.mp4$|/voice_samples(?:/|$)|/chunks/old(?:/|$)", i.name) else i
    with tarfile.open(to, "w:gz", compresslevel=3) as t:
        for w in want:
            if (HOME / w).exists():
                t.add(HOME / w, w, filter=skip)
    print(f"packed: {to} ({to.stat().st_size / 1e6:.0f} MB)")
    return 0


def unpack(f: Path) -> int:
    """Lays the unfinished video into this studio. The library's tables stay this studio's (it can be newer), the video's own things are written into them."""
    tables = {n: load(HOME / n) for n in ("org/ours/lib/INDEX.json", "org/ours/models/INDEX.json")}
    with tarfile.open(f) as t:
        t.extractall(HOME, filter="data")
    for n, now in tables.items():
        was = load(HOME / n)
        if now and was and was != now:
            have = {e["id"] for e in now["entries"]}
            now["entries"] += [e for e in was["entries"] if e["id"] not in have and (e["id"].startswith("own:") or str(e.get("source", "")).startswith("own work, made for "))]
            (HOME / n).write_text(json.dumps(now, ensure_ascii=False, indent=1), encoding="utf-8")
    print("the unfinished video is here: python free_run.py goes on")
    return 0


def paused(ready: float, done: str, lang: str, why: str = "") -> str:
    """One plain line; why: when it is not the quota. On GitHub the schedule (08:10 UTC, ten minutes after Google's new free day) goes on by itself; elsewhere nobody starts it but the buyer."""
    now, tz = dt.datetime.now(dt.UTC), dt.timezone(dt.timedelta(hours=5, minutes=30))
    at = max(now + dt.timedelta(minutes=5), dt.datetime.fromtimestamp(min(ready, 4e9), dt.UTC)) if ready else now + dt.timedelta(hours=1)
    auto = os.environ.get("GITHUB_ACTIONS") == "true"
    if auto:
        at = at.replace(hour=8, minute=10, second=0) + dt.timedelta(days=int((at.hour, at.minute) >= (8, 10)))
    t = at.astimezone(tz)
    when = f"{t.day} {t:%b} about {t.hour % 12 or 12}:{t:%M} {t:%p} India time"
    en = f"PAUSED: {why or 'the free quota is used up'}. It goes on {'by itself ' if auto else ''}on {when}{'' if auto else ', when you run python free_run.py again'}. Done so far: {done}. Nothing is lost."
    hi = f"RUKA HUA: {'kuch der ke liye' if why else 'aaj ka free quota khatam ho gaya'}. {t.day} {t:%b} ko lagbhag {t.hour % 12 or 12}:{t:%M} {t:%p} (India) {'par apne aap aage chalega' if auto else 'ke baad python free_run.py phir se chalao'}. Ab tak ban gaya: {done}. Kuch bhi nahi khoya."
    return en + (f" | {hi}" if lang == "hi" else "")


def options(argv: list[str]):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    for k in ("topic", "voice", "style", "mood", "channel", "say", "wish"):
        ap.add_argument(f"--{k}", default="")
    ap.add_argument("--source", action="append", default=[])
    ap.add_argument("--until", choices=tuple(LAST), default="")
    for k in ("yes", "again"):
        ap.add_argument(f"--{k}", action="store_true")
    for k in ("pack", "unpack"):
        ap.add_argument(f"--{k}", type=Path)
    return ap.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    opt = options(sys.argv[1:] if argv is None else argv)
    for s in (sys.stdout, sys.stderr):
        if hasattr(s, "reconfigure"):
            s.reconfigure(encoding="utf-8", errors="replace")
    if opt.pack or opt.unpack:
        return pack(opt.pack.resolve()) if opt.pack else unpack(opt.unpack.resolve())
    st = load(STATE, {}) or {}
    run = Run(st, opt, time.time() + 60 * float(os.environ.get("FREE_MINUTES") or 330))
    code, line = 0, ""
    try:
        if opt.topic and st.get("topic") != opt.topic:
            if st.get("video") and st.get("end") not in ("finished", "stuck"):
                raise End(2, f"the video '{st['video']}' is not finished: python free_run.py goes on with it. To leave it for good, delete free_state.json first.")
            run.begin()
        elif not st.get("video"):
            raise End(2, 'there is no video yet: python free_run.py --topic "..."')
        if opt.again:
            st["steps"] = {k: {a: b for a, b in s.items() if a in ("begun", "n")} | {"best": None, "calls": 0, "all": 0, "fresh": 0} for k, s in st.get("steps", {}).items()}
            st["unread"] = {}
        run.go()
        done = st.get("at") == "done"
        st["end"] = "finished" if done else "open"
        line = f"DONE: OUTPUT/{run.v}/ holds final.mp4, thumbnail.png and UPLOAD.md. Uploading is yours." if done else f"DONE up to the {opt.until}."
    except End as e:
        code, line = e.code, e.line
        if code == 75:
            print(e.line, flush=True)
            line = paused(e.ready, run.so_far(), run.lang, "" if e.line.startswith("the free quota") else " ".join(e.line.split())[:200].rstrip("."))
        elif code == 76:
            if not run.moved():
                code, line = 1, f"STUCK at the {run.step}: one command takes longer than this machine stays on ({run.so_far()} done). Go on on a computer with a graphics card: guide/github.md."
        if code == 76:
            line = f"TIME OVER on this machine, the quota is not used up. The same command goes on. Done so far: {run.so_far()}. Nothing is lost."
        st["end"] = "stuck" if code == 1 else st.get("end", "open") if code == 2 else "open"
    if st.get("video"):
        run.save()
    print("\n" + line, flush=True)
    return code


if __name__ == "__main__":
    raise SystemExit(main())
