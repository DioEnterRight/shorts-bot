"""When Claude cannot answer, the same prompt goes to the free models (FreeLLMAPI)."""

import pytest

from pipeline import brain


def test_claude_failure_falls_back_to_free_models(monkeypatch):
    def down(*a, **k):
        raise RuntimeError("Claude Code call failed (usage limits)")

    seen = {}
    monkeypatch.setattr(brain, "_call_claude", down)
    monkeypatch.setattr(brain.freellm, "configured", lambda cfg: True)
    monkeypatch.setattr(brain.freellm, "Budget", lambda cfg: object())
    monkeypatch.setattr(brain.freellm, "chat", lambda cfg, msgs, budget: seen.setdefault("msgs", msgs) and '{"ok": true}')
    brain._FREE["budget"] = None
    assert brain.call_claude("write the script", system="be brief") == '{"ok": true}'
    assert seen["msgs"][0] == {"role": "system", "content": "be brief"} and seen["msgs"][1]["content"] == "write the script"


def test_no_fallback_when_switched_off(monkeypatch):
    monkeypatch.setattr(brain, "_call_claude", lambda *a, **k: (_ for _ in ()).throw(RuntimeError("limit")))
    monkeypatch.setattr(brain, "load_config", lambda: {"claude_fallback_to_free": False})
    with pytest.raises(RuntimeError, match="limit"):
        brain.call_claude("x")


def test_missing_token_is_a_normal_failure_not_an_exit(monkeypatch):
    monkeypatch.setenv("GITHUB_ACTIONS", "true")
    monkeypatch.delenv("CLAUDE_CODE_OAUTH_TOKEN", raising=False)
    with pytest.raises(RuntimeError, match="not set"):
        brain._call_claude("x", None, 1, None, None, None, None, None)


def test_on_the_pc_the_cli_login_answers_without_a_token(monkeypatch):
    """14 Dec: the PC CLI was logged in (/login) but the token guard refused every call before the CLI started."""
    import json
    import types

    monkeypatch.delenv("GITHUB_ACTIONS", raising=False)
    monkeypatch.delenv("CLAUDE_CODE_OAUTH_TOKEN", raising=False)
    monkeypatch.setattr(brain, "load_config", dict)
    cli = []
    monkeypatch.setattr(brain, "run", lambda *a, **k: cli.append((a, k)) or types.SimpleNamespace(returncode=0, stdout=json.dumps({"result": "pong"}), stderr=""))
    assert brain._call_claude("x", "Read", 1, None, None, None, None, None) == "pong" and len(cli) == 1
    (cmd,), kw = cli[0]
    assert cmd[cmd.index("--tools") + 1] == "Read" and "--strict-mcp-config" in cmd   # only the tools it asked for, no MCP servers
    # no CLAUDE.md (the owner's global one reached every PC bot call) and no auto-memory
    assert kw["env"]["CLAUDE_CODE_DISABLE_CLAUDE_MDS"] == "1" and kw["env"]["CLAUDE_CODE_DISABLE_AUTO_MEMORY"] == "1"


def test_usage_limit_is_named_once_and_skips_claude_for_the_rest_of_the_run(monkeypatch):
    """Dec 2: 'You've hit your weekly limit · resets Dec 7' came back as a bare 'call failed', and every later call of the
    run started the CLI again. Now the reason is logged, the run goes straight to the free models, one issue is opened."""
    import json
    import types

    monkeypatch.setenv("CLAUDE_CODE_OAUTH_TOKEN", "t")
    monkeypatch.setenv("GITHUB_ACTIONS", "true")   # the issue opens from GitHub only; a PC run never touches the real repo
    monkeypatch.setattr(brain, "USED", {"claude": 0, "free": 0, "limit": None})
    monkeypatch.setattr(brain, "_limit_cleared", lambda: None)
    cli = []
    verdict = json.dumps({"is_error": True, "api_error_status": 429, "result": "You've hit your weekly limit · resets Dec 7, 2am (UTC)"})
    monkeypatch.setattr(brain, "run", lambda *a, **k: cli.append(1) or types.SimpleNamespace(returncode=1, stdout=verdict, stderr=""))
    issues = []
    from pipeline import publish

    monkeypatch.setattr(publish, "open_issue_once", lambda t, b: issues.append(t))
    monkeypatch.setattr(brain.freellm, "configured", lambda cfg: True)
    monkeypatch.setattr(brain.freellm, "Budget", lambda cfg: object())
    monkeypatch.setattr(brain.freellm, "chat", lambda cfg, msgs, budget: "free answer")
    brain._FREE["budget"] = None
    assert brain.call_claude("a") == "free answer" and brain.call_claude("b") == "free answer"
    assert cli == [1]  # the CLI ran once, not per call
    assert issues == ["⚠️ Claude usage limit: You've hit your weekly limit · resets Dec 7, 2am (UTC)"]
    assert brain.used() == "free"


def test_a_claude_answer_closes_the_stale_limit_issue_once(monkeypatch):
    """issue #58 stayed open for days after the limit reset: the first answer of a run closes it (GitHub only)"""
    from pipeline import publish

    monkeypatch.setattr(brain, "USED", {"claude": 0, "free": 0, "limit": None})
    monkeypatch.setattr(brain, "_call_claude", lambda *a, **k: "ok")
    closed = []
    monkeypatch.setattr(publish, "close_issues", lambda prefix, comment: closed.append(prefix))
    brain.call_claude("a")
    assert closed == []  # not inside GitHub Actions: never touches the real repo
    monkeypatch.setattr(brain, "USED", {"claude": 0, "free": 0, "limit": None})
    monkeypatch.setenv("GITHUB_ACTIONS", "true")
    brain.call_claude("a"), brain.call_claude("b")
    assert closed == [brain.LIMIT_ISSUE]


def test_a_bounded_run_passes_the_prompt_by_stdin():
    """14 Dec: brain.call_claude(timeout=...) goes through common._run_bounded, which had no stdin: a timed Claude call
    crashed with "unexpected keyword argument 'input'" before the CLI started (no caller passed a timeout until the
    director's judge got one)."""
    import sys

    from pipeline import common

    res = common.run([sys.executable, "-c", "import sys; print(sys.stdin.read().upper())"], capture=True, timeout=60, input="judge me")
    assert res.returncode == 0 and res.stdout.strip() == "JUDGE ME"


def test_free_work_falls_back_to_claude(monkeypatch):
    """Owner 14 Dec: backups cross both ways. Free models do the work -> when they fail, Claude does it with the same prompt."""
    monkeypatch.setattr(brain, "USED", {"claude": 0, "free": 0, "limit": None})
    monkeypatch.setattr(brain, "load_config", dict)
    monkeypatch.setattr(brain.freellm, "configured", lambda cfg: True)
    monkeypatch.setattr(brain.freellm, "Budget", lambda cfg: object())
    brain._FREE["budget"] = None

    def down(*a, **k):
        raise RuntimeError("FreeLLMAPI: every model failed")

    monkeypatch.setattr(brain.freellm, "chat", down)
    seen = []
    monkeypatch.setattr(brain, "_call_claude", lambda prompt, *a: seen.append((prompt, a[-1])) or "claude answer")
    write = brain.writer({"writer": "free"})
    assert write is brain.call_free and brain.writer({}) is brain.call_claude
    assert write("write the script", system="be brief") == "claude answer"
    assert seen == [("write the script", "be brief")] and brain.used() == "claude"
    monkeypatch.setattr(brain.freellm, "chat", lambda cfg, msgs, budget: "free answer")
    assert write("x") == "free answer" and len(seen) == 1   # the free side answered: Claude not asked
    monkeypatch.setattr(brain, "load_config", lambda: {"free_fallback_to_claude": False})
    monkeypatch.setattr(brain.freellm, "chat", down)
    with pytest.raises(RuntimeError, match="every model failed"):
        brain.call_free("x")
