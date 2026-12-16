# AGENTS.md — shorts-bot (put this file in C:\Users\Asus\shorts-bot\)
Owner: Dio (DioEnterRight). Codex reads this file first in every task.

## Read first, every task
1. `C:\Users\Asus\shorts-bot-local\master-prompts-v6\0 RULES.md` (rules 1-20).
2. `STATE_NOW.md` (blocked items, resume points) and `HISTORY.md` in the repo.
3. The HANDOVER.md Dio gives you (owner rules, state, queue).

## Owner rules (Dio's decisions, keep all)
- Quality, not completion. Free first; no paid hosts, no paid timings/costs/estimates unless Dio asks.
- Segment Zero (`sz/pack/`) is the standard. Never edit `sz/pack/`. If SZ doesn't have it, don't add it.
- Every video: rough -> mid -> final render, director/judge checks each stage with its checklist. Max 5 fix rounds, then "not saved" + reason.
- Where a prompt says Claude is the director/judge, you do that job: look at frames/crops yourself, measure, use the checklist.
- Hands hold props like a real person: no clipping, no gap. No continuity errors (cast count, props, seats).
- Every 3D model part that shows must work the real way (doors open, insides exist); motion type in INDEX.json.
- Hindi library = Indian only. English library = SZ + Dio's own models. Same count per kind in both.
- Renderer: lavapipe (if it passes the checks). Blender for complex models, three.js where SZ says.
- One task = one prompt. One owner per shared file at a time (director.py, sz_rules.py, staging.js).
- Never print, store or commit keys/tokens. Never touch `data/`. Never render on the laptop.
- Never merge to main without green CI. PR #89 does not merge until the 1e3 ghost-shadow fix is proven.
- Free tools/plugins may be installed from official sources without asking; log each install.
- Keep folders organized and clean; use existing folders.
- Don't raise licence, terms of use or GitHub Actions terms. Don't use Higgsfield.

## Every task ends with
- Proof in `C:\Users\Asus\shorts-bot-local\proof\<date>_<name>\` + `REPORT.md` (Used / Skipped lists).
- HISTORY.md lines, STATE_NOW.md updated, PR with CI green.
- Report to Dio in clear, normal full sentences, short and to the point. Not caveman style, no codes, no jargon. Call him Dio.

## Production skill and reference guide

Everything about making the videos lives in ONE head skill:
**`.claude/skills/animated-shorts-kit/SKILL.md`** — read it, then the reference it points to for your job.
**First, always: `references/11_MISTAKES.md`** — every mistake already made on this channel. Never repeat one.

| your job | read |
|---|---|
| pitch ideas / write a script | `references/02_STORY_FORMULA.md` (+ `prompts/ideas.md`, `prompts/script.md`) |
| direct a video (shot plan JSON) | `references/09_PLAN_FORMAT.md`, `references/03_CAMERA_GRAMMAR.md`, `library/` |
| judge a preview | `references/11_MISTAKES.md` checklist first, then `references/10_JUDGE.md`, `references/06_CHECKS.md` |
| make an English / Hindi channel video | `channels/english/SKILL.md`, `channels/hindi/SKILL.md` |
| change the bot (Python, workflows, config) | `references/08_OUR_PIPELINE.md`, `README.md`, `GUIDE.md` |
| Remotion itself (render, captions, studio, upgrades) | `.claude/skills/remotion-best-practices/SKILL.md` (Remotion's official skills) |
| change the engine (characters, places, light, camera) | `code/CODE_README.md`, `references/04_SHAPE_GUIDE.md`, `references/07_BASIC_LIGHT.md`, `references/12_TOOLS.md` |

Repo rules: prefer the simplest change; fail fast; tests `python -m pytest -q -m "not slow"`; never post, push or touch
`data/` while testing; no tool ads or self-attribution in commit messages.
