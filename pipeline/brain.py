"""Brain: Claude Code (your subscription) writes the script + storyboard for the chosen idea."""

import itertools
import json
import os
import re

from . import freellm, languages, variants
from .common import DATA, ROOT, load_config, log, norm_text, now_ist, run, skill_text

MIN_SCENES, MAX_SCENES = 8, 18  # one beat = one line = one picture (kit: a scene change every 1-3.5 s)


# ---------------- performance summary (from data/analytics.json) ----------------
def score(rec):
    """One number per video so Claude can see winners/losers."""
    m = rec.get("metrics", {})
    views = m.get("ig_views", 0) + m.get("yt_views", 0)
    eng = m.get("ig_shares", 0) * 20 + m.get("ig_saves", 0) * 10 + m.get("ig_likes", 0) + m.get("yt_likes", 0)
    return views + eng + m.get("yt_avg_view_pct", 0) * 5


def performance_summary(analytics, language=None):
    rated = [r for r in analytics.get("videos", {}).values() if r.get("metrics")]
    if language:
        same = [r for r in rated if r.get("language") == language]
        rated = same if len(same) >= 3 else rated
    if len(rated) < 3:
        return "No data yet."
    rated.sort(key=score, reverse=True)

    def row(r):
        m = r["metrics"]
        return (
            f"- [{r.get('language', 'en')}/{r.get('theme', 'explainer')}] {r.get('topic')} | "
            f"hook={r.get('hook_type')} | {r.get('duration') or 0:.0f}s | IG views={m.get('ig_views', 0)} "
            f"shares={m.get('ig_shares', 0)} saves={m.get('ig_saves', 0)} "
            f"avg_watch={m.get('ig_avg_watch_ms', 0)}ms | YT views={m.get('yt_views', 0)} "
            f"avg%={m.get('yt_avg_view_pct', 0)} | first line: \"{r.get('hook_line', '')}\""
        )

    best = "\n".join(row(r) for r in rated[:5])
    worst = "\n".join(row(r) for r in rated[-5:]) if len(rated) > 5 else "(not enough yet)"
    return f"BEST:\n{best}\nWORST:\n{worst}"


# ---------------- Claude ----------------
def extract_json(text):
    text = text.strip()
    text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text)
    start, end = text.find("{"), text.rfind("}")
    if start < 0 or end < 0:
        raise ValueError("No JSON object in Claude's reply")
    return json.loads(text[start : end + 1])


def claude_model_args(effort=None, model=None):
    """Model flags from config.yaml `claude:` (pinned so runs don't depend on the account default)."""
    cc = load_config().get("claude", {})
    args = ["--model", model or cc.get("model", "opus")]
    if cc.get("fallback_model"):
        args += ["--fallback-model", cc["fallback_model"]]
    if effort or cc.get("effort"):
        args += ["--effort", effort or cc["effort"]]
    return args


_FREE = {"budget": None}
# this run's answers so far ("claude" / "free") and a hit usage limit: once Claude says the account's limit is used up, the
# rest of the run goes straight to the free models (no more doomed CLI starts) and the owner gets one issue
USED = {"claude": 0, "free": 0, "limit": None}


def used():
    """who answered this run: 'claude', 'free', 'mixed' or None"""
    c, f = USED["claude"], USED["free"]
    return "mixed" if c and f else "claude" if c else "free" if f else None


def _limit_hit(msg):
    if USED["limit"]:
        return
    USED["limit"] = msg
    if not os.environ.get("GITHUB_ACTIONS"):  # a run on the PC never opens issues on the real repo
        return
    try:
        from .publish import open_issue_once

        open_issue_once(
            f"{LIMIT_ISSUE}: {msg[:80]}",
            f"Claude Code answered: **{msg}**\n\nUntil it resets, the free models (FreeLLMAPI) write the ideas, "
            "scripts and shot plans, so videos keep coming but quality drops. Nothing to do if the reset is soon; "
            "otherwise lower `schedule.every_minutes` videos or check the plan behind CLAUDE_CODE_OAUTH_TOKEN.",
        )
    except Exception as e:  # noqa: BLE001 - a missing issue never stops a video
        log(f"could not open the Claude-limit issue: {e}", "WARN")


LIMIT_ISSUE = "⚠️ Claude usage limit"


def _limit_cleared():
    """Claude answered: a usage-limit issue from an earlier run is stale (the limit reset), so close it. Once per run,
    only inside GitHub Actions."""
    if not os.environ.get("GITHUB_ACTIONS"):
        return
    try:
        from .publish import close_issues

        close_issues(LIMIT_ISSUE, "Claude Code answered again in a Make run, so the usage limit has reset. Closing; a new limit opens a new issue.")
    except Exception as e:  # noqa: BLE001 - an issue hiccup never stops a video
        log(f"could not close the Claude-limit issue: {e}", "WARN")


def call_claude(prompt, tools="WebSearch,WebFetch", max_turns=20, effort=None, cwd=None, timeout=None, model=None, system=None):
    """Claude first. When Claude cannot answer (usage limit, outage, no token) the SAME prompt goes to the free models
    through FreeLLMAPI (config `claude_fallback_to_free`), so ideas, script, director and storyboard still get made.
    The free models get no web tools: facts the prompt asks to check rely on the model's own knowledge."""
    try:
        if USED["limit"]:
            raise RuntimeError(f"Claude usage limit this run: {USED['limit']}")
        out = _call_claude(prompt, tools, max_turns, effort, cwd, timeout, model, system)
        USED["claude"] += 1
        if USED["claude"] == 1:
            _limit_cleared()
        return out
    except RuntimeError as e:
        cfg = load_config()
        if not cfg.get("claude_fallback_to_free", True) or not freellm.configured(cfg):
            raise
        log(f"Claude unavailable ({str(e)[:200]}); the free models answer instead", "WARN")
        USED["free"] += 1
        if _FREE["budget"] is None:
            _FREE["budget"] = freellm.Budget(cfg)
        msgs = ([{"role": "system", "content": system}] if system else []) + [{"role": "user", "content": prompt}]
        return freellm.chat(cfg, msgs, _FREE["budget"])


def bot_env():
    """The CLI's environment for a bot call: no CLAUDE.md (user or project) and no auto-memory. On the PC the owner's global
    ~/.claude/CLAUDE.md ("never ask", report lists ...) reached every bot call (seen 14 Dec); the bot's rules are in its prompt."""
    return dict(os.environ, CLAUDE_CODE_DISABLE_CLAUDE_MDS="1", CLAUDE_CODE_DISABLE_AUTO_MEMORY="1")


def call_free(prompt, tools="WebSearch,WebFetch", max_turns=20, effort=None, cwd=None, timeout=None, model=None, system=None):
    """The free models first (FreeLLMAPI); when they cannot answer (not configured, monthly cap, every model failed) Claude
    backs them up with the SAME prompt (config `free_fallback_to_claude`). Owner rule 14 Dec: backups cross both ways, so
    work the free models do is never lost to a free outage, as Claude's work is never lost to a Claude limit (call_claude)."""
    cfg = load_config()
    try:
        if not freellm.configured(cfg):
            raise RuntimeError("FreeLLMAPI is not configured")
        if _FREE["budget"] is None:
            _FREE["budget"] = freellm.Budget(cfg)
        msgs = ([{"role": "system", "content": system}] if system else []) + [{"role": "user", "content": prompt}]
        out = freellm.chat(cfg, msgs, _FREE["budget"])
        USED["free"] += 1
        return out
    except RuntimeError as e:
        if not cfg.get("free_fallback_to_claude", True) or USED["limit"]:
            raise
        log(f"free models unavailable ({str(e)[:200]}); Claude answers instead", "WARN")
        out = _call_claude(prompt, tools, max_turns, effort, cwd, timeout, model, system)
        USED["claude"] += 1
        return out


def writer(cfg):
    """Who writes the idea and the script first (config `writer`): call_claude (the free models back it up) or call_free
    (Claude backs it up)."""
    return call_free if str(cfg.get("writer", "claude")).lower() == "free" else call_claude


def _call_claude(prompt, tools, max_turns, effort, cwd, timeout, model, system):
    """prompt goes by stdin (no argv size cap). system = our own system prompt instead of Claude Code's big default one,
    with no tools: a plain one-shot answer, the cheapest call there is."""
    # on GitHub the token is the only login; on the PC the CLI's own /login session answers (no token in the env)
    if os.environ.get("GITHUB_ACTIONS") and not os.environ.get("CLAUDE_CODE_OAUTH_TOKEN", "").strip():
        raise RuntimeError("CLAUDE_CODE_OAUTH_TOKEN is not set")
    extra = ["--system-prompt", system, "--tools", ""] if system else (["--tools", tools, "--allowedTools", tools] if tools else [])
    # BOT_ISOLATION: the repo's own .claude (session hooks, the owner's plugins and toolkit skills) is for people working on
    # the repo, not for the bot's one-shot calls: user settings only, no skills/commands (the kit text is in the prompt)
    res = run(
        [
            "claude",
            "-p",
            "--output-format",
            "json",
            "--setting-sources",
            "user",
            "--disable-slash-commands",
            "--strict-mcp-config",  # no MCP servers: on the PC the owner's servers added ~300k tokens a call (USD 1.25 -> 0.04)
            *claude_model_args(effort, model),
            *extra,
            "--max-turns",
            str(max_turns),
        ],
        capture=True,
        check=False,
        cwd=cwd,
        timeout=timeout,
        input=prompt,
        env=bot_env(),
    )
    if res.returncode != 0:
        print(res.stdout[-3000:], res.stderr[-3000:])
        try:  # the CLI still prints its JSON verdict, e.g. "You've hit your weekly limit · resets Dec 7, 2am (UTC)" (429)
            w = json.loads(res.stdout or "{}")
        except ValueError:
            w = {}
        why = str(w.get("result") or "").strip()
        if w.get("api_error_status") == 429 or re.search(r"\blimit\b", why, re.IGNORECASE):
            _limit_hit(why or "HTTP 429")
        raise RuntimeError(f"Claude Code call failed: {why[:200]}" if why else "Claude Code call failed (check CLAUDE_CODE_OAUTH_TOKEN or usage limits)")
    wrapper = json.loads(res.stdout)
    u = wrapper.get("usage") or {}
    log(
        f"Claude usage: in={u.get('input_tokens', 0)} out={u.get('output_tokens', 0)} "
        f"cache_read={u.get('cache_read_input_tokens', 0)} cache_write={u.get('cache_creation_input_tokens', 0)} "
        f"turns={wrapper.get('num_turns', '?')} cost_equiv=${wrapper.get('total_cost_usd', 0) or 0:.2f}"
    )
    if wrapper.get("is_error"):
        raise RuntimeError(f"Claude returned an error: {wrapper.get('result', '')[:500]}")
    return wrapper.get("result", "")


# ---------------- validation ----------------
def word_budget(cfg, lp):
    """kit pace (02_STORY_FORMULA): 3.3-3.8 words/s, 45-65 s -> words for the target length"""
    target, wps = cfg["video"]["target_seconds"], float(lp["words_per_second"])
    return int(target * wps * 0.85), int(target * wps * 1.15)


def validate(s, cfg, lp, theme="explainer"):
    """Normalise a script and reject ones that would make a bad video. Raises ValueError."""
    scenes = s.get("scenes") or []
    if not (MIN_SCENES <= len(scenes) <= MAX_SCENES):
        raise ValueError(f"Bad scene count: {len(scenes)} (want {MIN_SCENES}-{MAX_SCENES})")
    for i, sc in enumerate(scenes):
        sc["line"] = (sc.get("line") or "").strip()
        sc["visual"] = (sc.get("visual") or "").strip()
        if not sc["line"] or not sc["visual"]:
            raise ValueError(f"Scene {i + 1}: empty line or visual")
        sc["overlay"] = " ".join((sc.get("overlay") or "").split()[:3])[:28]
        if norm_text(sc.get("emphasis", "")) not in {norm_text(w) for w in sc["line"].split()}:
            sc["emphasis"] = ""
        for k in [k for k in sc if k not in ("line", "visual", "overlay", "emphasis") + (("caption",) if lp["code"] == "hi" else ())]:
            del sc[k]
    visuals = [norm_text(sc["visual"]) for sc in scenes]
    if any(a == b for a, b in itertools.pairwise(visuals)):
        raise ValueError("Two consecutive scenes have the same visual")
    overlays = [sc for sc in scenes if sc["overlay"]]
    for sc in overlays[4:]:
        sc["overlay"] = ""
    text = " ".join(sc["line"] for sc in scenes)
    if not languages.script_ok(text, lp["code"]):
        raise ValueError(f"Narration is not in {lp['name']}")
    for i, sc in enumerate(scenes):
        if lp["code"] == "hi":  # the screen shows Roman Hinglish, the voice reads the Devanagari line
            sc["caption"] = " ".join((sc.get("caption") or "").split())
            if not sc["caption"] or re.search(r"[\u0900-\u097F]", sc["caption"]):
                raise ValueError(f"Scene {i + 1}: \"caption\" must be the line in Roman Hinglish (Latin letters only)")
    words = len(text.split())
    lo, hi = word_budget(cfg, lp)
    if not (lo * 0.8 <= words <= hi * 1.15):
        raise ValueError(f"Bad word count: {words}")
    for k in ("topic", "title", "description"):
        if not s.get(k):
            raise ValueError(f"Missing {k}")
    s["title"] = s["title"][:95]
    tags = [t if t.startswith("#") else "#" + t for t in s.get("hashtags", [])]
    s["hashtags"] = [re.sub(r"[^#\w]", "", t) for t in tags][: cfg["publish"]["hashtags_max"]]
    s.setdefault("canonical_en", s["topic"])
    s.setdefault("category", "other")
    s.setdefault("hook_type", "other")
    s.setdefault("playbook_update", "")
    s["language"], s["theme"] = lp["code"], theme
    return s


# ---------------- script ----------------
def build_prompt(cfg, idea, lp, theme, performance):
    tpl = (ROOT / "prompts" / "script.md").read_text(encoding="utf-8")
    lo, hi = word_budget(cfg, lp)
    playbook_path = DATA / "playbook.md"
    playbook = playbook_path.read_text(encoding="utf-8") if playbook_path.exists() else "(empty)"
    playbook += (
        "\n(Sound levels are set by code, not by this playbook: music sits 20-25 dB under the voice while anyone speaks (M33). Ignore any other dB rule above.)"
    )
    today = now_ist()
    sunday = today.weekday() == 6 and f"reviewed {today:%Y-%m-%d}" not in playbook  # once per Sunday (Make runs hourly)
    shown = {
        k: idea.get(k)
        for k in (
            "canonical_en",
            "title",
            "question",
            "hook",
            "angle",
            "why_care",
            "payoff",
            "format",
            "series",
            "visual_moments",
            "fact_status",
            "research_basis",
        )
    }
    return tpl.format(
        idea=json.dumps(shown, ensure_ascii=False, indent=2),
        theme_name=theme,
        theme_guidance=cfg["themes"][theme]["guidance"].strip(),
        language_rules=languages.prompt_text(lp),
        target_seconds=cfg["video"]["target_seconds"],
        min_words=lo,
        max_words=hi,
        min_scenes=11,
        max_scenes=16,
        story_formula=skill_text("references/02_STORY_FORMULA.md"),
        performance=performance,
        playbook=playbook,
        playbook_instruction=(
            "Today is review day: in \"playbook_update\" write the FULL improved playbook "
            "(max 25 bullet points, in English) based on the data above: story, writing and topic "
            "rules only, never sound levels (code mixes them)."
            if sunday
            else "Leave \"playbook_update\" as an empty string today."
        ),
        playbook_field_hint="full new playbook text on review day, otherwise empty string",
        category=idea.get("category", "other"),
        hook_type=idea.get("hook_type", "why"),
        variant_rules=variants.rules(idea, lp),
    )


def sample_script(cfg, lp, theme="explainer"):
    path = ROOT / "prompts" / f"sample_script_{lp['code']}.json"
    log(f"Test mode: using {path.name} (no Claude call)")
    return validate(json.loads(path.read_text(encoding="utf-8")), cfg, lp, theme)


def write_script(cfg, idea, lp, theme, performance):
    prompt = build_prompt(cfg, idea, lp, theme, performance)
    write = writer(cfg)
    last_err = None
    for attempt in range(1, 4):
        try:
            log(f"Asking {'the free models' if write is call_free else 'Claude'} for the script (attempt {attempt})")
            reply = write(prompt if attempt == 1 else prompt + f"\n\nYour previous reply was invalid ({last_err}). Reply with ONLY the JSON object.")
            script = validate(extract_json(reply), cfg, lp, theme)
            script["canonical_en"] = idea.get("canonical_en", script["canonical_en"])
            log(f"Topic: {script['topic']}  ({len(script['scenes'])} scenes)")
            return script
        except Exception as e:  # noqa: BLE001
            last_err = str(e)[:200]
            log(f"Script attempt failed: {last_err}", "WARN")
    raise RuntimeError(f"Claude could not produce a valid script: {last_err}")
