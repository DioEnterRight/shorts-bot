# shorts-bot — read this first (any AI: Claude, FreeLLMAPI models, others)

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
