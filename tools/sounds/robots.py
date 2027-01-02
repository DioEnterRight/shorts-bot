"""What a site lets robots ask for. Every request of the intake to somebody else's site passes require().

Judged under our own name and under the names of the program that may be running this. The strictest answer
counts. Same rules as ingest/music_common.py in the sounds repo.
"""
import re
import time
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

AGENTS = ("sound-library-intake", "claude-code", "claude-user")
# Never asked at all, not even for robots.txt.
CLOSED = (("opengameart.org", "/"), ("ccmixter.org", "/api/"), ("commons.wikimedia.org", "/w/"))
_known = {}


class Closed(RuntimeError):
    """The site does not want this request. The unit stops: a closed site is a mistake in the plan."""


def parse(text):
    """robots.txt -> {agent: {"rules": [(allow, path)], "delay": seconds}}"""
    groups, names, in_rules = {}, [], False
    for line in text.splitlines():
        key, sep, value = line.split("#", 1)[0].partition(":")
        key, value = key.strip().lower(), value.strip()
        if not sep:
            continue
        if key == "user-agent":
            if in_rules:
                names, in_rules = [], False
            names.append(value.lower())
            groups.setdefault(value.lower(), {"rules": [], "delay": 0.})
        elif key in {"allow", "disallow", "crawl-delay"} and names:
            in_rules = True
            for name in names:
                if key == "crawl-delay":
                    groups[name]["delay"] = float(value) if re.fullmatch(r"\d+(\.\d+)?", value) else 0.
                elif value:
                    groups[name]["rules"].append((key == "allow", value))
    return groups


def judge(groups, path):
    """Return (allowed, crawl delay). The longest matching rule wins, and Allow wins a tie."""
    allowed, delay = True, 0.
    for agent in AGENTS:
        group = groups.get(agent) or groups.get("*")
        if not group:
            continue
        delay = max(delay, group["delay"])
        hits = [(len(rule), allow) for allow, rule in group["rules"]
                if re.match("".join(".*" if c == "*" else re.escape(c) for c in rule.removesuffix("$"))
                            + ("$" if rule.endswith("$") else ""), path)]
        allowed = allowed and (max(hits)[1] if hits else True)
    return allowed, delay


def _read(origin, agent):
    if origin not in _known:
        for attempt in range(5):
            try:
                request = Request(origin + "/robots.txt", headers={"User-Agent": agent})
                with urlopen(request, timeout=60) as response:
                    _known[origin] = parse(response.read(500_000).decode("utf8", "replace"))
                break
            except HTTPError as exc:
                if exc.code < 500 and exc.code != 429:
                    _known[origin] = {}  # No robots.txt: nothing is closed.
                    break
                if attempt == 4:
                    raise
            except OSError:
                if attempt == 4:
                    raise
            time.sleep(5 * 2 ** attempt)
    return _known[origin]


def require(url, agent="sound-library-intake/1.0"):
    """Raise Closed unless the site allows this address. Returns the pause it asks for, in seconds."""
    parts = urlsplit(url)
    host = (parts.hostname or "").lower()
    path = (parts.path or "/") + ("?" + parts.query if parts.query else "")
    for site, prefix in CLOSED:
        if (host == site or host.endswith("." + site)) and path.startswith(prefix):
            raise Closed(f"{site}{prefix} is closed to robots")
    allowed, delay = judge(_read(f"{parts.scheme}://{parts.netloc}", agent), path)
    if not allowed:
        raise Closed(f"robots.txt of {host} closes {parts.path}")
    return delay
