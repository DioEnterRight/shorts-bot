import json
import pathlib

import yaml

from pipeline import produce

ROOT = pathlib.Path(__file__).resolve().parent.parent
WF = ROOT / ".github" / "workflows"


def load(name):
    return yaml.safe_load((WF / name).read_text())


def steps(wf):
    return [s for job in wf["jobs"].values() for s in job["steps"]]


def test_workflows_parse_and_queue_apart():
    groups = {}
    for f in WF.glob("*.yml"):
        wf = yaml.safe_load(f.read_text())
        groups[f.name] = wf["concurrency"]["group"]
        assert wf["concurrency"]["cancel-in-progress"] is False, f
    # a long Make never blocks (or cancels) a Post; both save data/ through the JSON merge driver
    assert groups["make-video.yml"] == "${{ inputs.story && 'story-film' || 'shorts-make' }}" and groups["post-video.yml"] == "shorts-post"


def test_state_push_failures_are_not_swallowed():
    for f in WF.glob("*.yml"):
        txt = f.read_text()
        assert "git push || true" not in txt and "pull --rebase -q || true" not in txt, f
        if yaml.safe_load(txt)["permissions"].get("contents") == "write" and f.name not in ("render-chunks.yml", "voice-chunks.yml"):
            # read-only checks save nothing; the render and voice farms only write release assets
            assert "tools/save_state.sh" in txt, f
    script = (ROOT / "tools" / "save_state.sh").read_text()
    assert "set -euo pipefail" in script and "exit 1" in script


def test_language_selector():
    on = load("make-video.yml")[True]  # PyYAML reads the key `on` as True
    assert on["workflow_dispatch"]["inputs"]["language"]["options"] == ["auto", "en", "hi"]
    assert "provider" not in on["workflow_dispatch"]["inputs"]


def test_schedules():
    assert load("make-video.yml")[True]["schedule"][0]["cron"] == "13 * * * *"
    assert load("post-video.yml")[True]["schedule"][0]["cron"] == "8,20,32,44,56 * * * *"  # follows the slots (test_ticker)


def test_idle_post_runs_stop_at_the_gate():
    st = steps(load("post-video.yml"))
    gate = next(i for i, x in enumerate(st) if x.get("id") == "gate")
    assert "pipeline.schedule" in st[gate]["run"]
    assert all(x.get("if") == "steps.gate.outputs.due == 'true'" for x in st[gate + 1 :] if "save_state" not in x.get("run", ""))


def test_post_takes_in_the_films_of_the_skills_before_it_looks_for_a_due_slot():
    gate = next(s for s in steps(load("post-video.yml")) if s.get("id") == "gate")["run"]
    assert gate.index("skill_film take ||") < gate.index("pipeline.schedule")


def test_scheduled_run_is_never_test_mode():
    env = load("make-video.yml")["jobs"]["make"]["env"]
    assert env["TEST"].startswith("${{ github.event_name == 'workflow_dispatch' &&")


def test_save_steps_always_run():
    for name in ("make-video.yml", "post-video.yml", "clear-queue.yml"):
        save = [s for s in steps(load(name)) if "save_state.sh" in s.get("run", "")]
        assert save and "always()" in save[0].get("if", ""), name


def test_config_languages_and_themes(cfg):
    assert cfg["languages"]["enabled"] == ["en", "hi"]
    for code in cfg["languages"]["enabled"]:
        lp = cfg["languages"][code]
        assert (ROOT / lp["prompt"]).exists()
    shares = {k: t["share"] for k, t in cfg["themes"].items()}
    assert abs(sum(shares.values()) - 1) < 1e-6 and 0.75 <= shares["explainer"] <= 0.85


def test_daily_schedule(cfg):
    from pipeline import schedule

    s = schedule.slots(cfg)
    assert len(s) == 10 and s[0] == ("00:00", "en") and [t for t, l in s if l == "hi"] == ["19:12"]  # 10 a day
    assert produce.choose_theme(cfg, {"videos": []}) == "explainer"
    assert cfg["publish"]["youtube_channel_daily_cap"] > len(s)  # one spare, else each slot waits for yesterday's upload to leave the 24 h window


def test_make_video_installs_the_kit_studio_and_keeps_versions():
    wf = load("make-video.yml")
    st = steps(wf)
    kit = [x for x in st if x.get("working-directory") == ".claude/skills/animated-shorts-kit/code"]
    assert kit and "npm ci" in kit[0]["run"]
    assert any("requirements.txt" in x.get("run", "") for x in st)
    up = [x for x in st if x.get("with", {}).get("name") == "versions"]
    assert up and "always()" in up[0]["if"]
    text = (WF / "make-video.yml").read_text(encoding="utf-8")
    assert "playwright" not in text.lower() and "CF_API_TOKEN" not in text and not (WF / "long-video.yml").exists()


def test_render_and_voice_config(cfg):
    assert set(cfg) >= {"studio", "toon2d", "freellm", "voice", "claude"}
    assert not {"longform", "cartoon3d", "reel_qc", "render", "visuals", "captions", "audio"} & set(cfg)
    assert 45 <= cfg["video"]["target_seconds"] <= 65  # kit story formula
    assert "music_db" not in cfg["studio"]  # music is ducked 20-25 dB under the voice (pipeline/sound.py)
    assert cfg["voice"]["engine"] in ("gemini", "edge", "kokoro")
    if cfg["voice"]["engine"] == "gemini":  # one voice for both languages, picked by ear
        assert cfg["voice"]["gemini"]["voice"] == "Puck" and set(cfg["voice"]["gemini"]["style"]) >= {"en", "hi"}
    for code in cfg["languages"]["enabled"]:
        assert cfg["languages"][code].get("edge_voice") and 2.3 <= cfg["languages"][code]["words_per_second"] <= 3.8
    assert all(set(t) == {"share", "guidance"} for t in cfg["themes"].values())


def test_make_chains_itself_only_while_videos_are_needed():
    """GitHub's cron fires hours late: a real Make that queued a video starts the next one while the gate still wants
    one. A chained run is never a test, still passes the gate, and a run that queued nothing never chains."""
    wf = load("make-video.yml")
    assert wf[True]["workflow_dispatch"]["inputs"]["chain"]["default"] is False
    gate = wf["jobs"]["gate"]
    assert "!inputs.chain" in gate["outputs"]["make"] and "inputs.chain" in next(s for s in gate["steps"] if s.get("id") == "gate")["if"]
    assert "!inputs.chain" in wf["jobs"]["make"]["env"]["TEST"]
    st = steps(wf)
    names = [s.get("name", "") for s in st]
    chain = st[names.index("Chain the next Make while uploads still need videos")]
    assert names.index("Count the ready videos before making") < names.index("Make the video") < names.index(chain["name"])
    assert names.index("Save memory (history, stats, ideas, playbook)") < names.index(chain["name"])  # gate sees the new video
    assert chain["if"].startswith("success()") and "env.TEST != 'true'" in chain["if"]
    assert chain["env"]["BEFORE"] == "${{ steps.before.outputs.ids }}" and "not in b" in chain["run"]  # NEW ids, not a count
    assert '[ "$new" -gt 0 ] && python -m pipeline.schedule make' in chain["run"]
    assert "-f chain=true -f test=false" in chain["run"] and "|| echo \"::warning::" in chain["run"]  # a failed dispatch only warns


def test_post_can_be_started_like_the_timer():
    """a finished Make (and anyone covering a stalled cron) can start Post in 'scheduled' mode: it posts only if a slot
    is due, with the slot's own id, so a late cron run never posts the same slot twice"""
    wf = load("post-video.yml")
    assert wf[True]["workflow_dispatch"]["inputs"]["scheduled"]["default"] is False
    st = steps(wf)
    gate = next(s for s in st if s.get("id") == "gate")["run"]
    assert 'inputs.scheduled }}" != "true"' in gate and "python -m pipeline.schedule" in gate
    post = next(s for s in st if "pipeline.publish" in s.get("run", ""))["run"]
    assert "!inputs.scheduled && '--now'" in post
    chain = next(s for s in steps(load("make-video.yml")) if s.get("name") == "Chain the next Make while uploads still need videos")["run"]
    assert "gh workflow run post-video.yml" in chain and "-f scheduled=true" in chain


def test_a_story_film_can_only_read_and_never_queues_or_posts():
    wf = load("make-video.yml")
    job = wf["jobs"]["story_film"]
    assert wf[True]["workflow_dispatch"]["inputs"]["story"]["default"] == ""      # off unless somebody names a story
    assert job["permissions"] == {"contents": "read"} and "inputs.story != ''" in job["if"]
    text = json.dumps(job)
    assert "--test" in text and not any(x in text for x in ("--release", "gh release", "save_state", "IG_", "YT_", "GH_TOKEN"))
    assert "inputs.story == ''" in wf["jobs"]["gate"]["if"] and wf["jobs"]["make"]["needs"] == "gate"      # the daily video stays out of such a run
