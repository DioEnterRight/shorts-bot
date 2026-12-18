# shorts-bot

Daily animated Shorts/Reels bot for the Cons & Coins channel, fully on GitHub Actions.
The head skill for every video task is **`.claude/skills/animated-shorts-kit/SKILL.md`** (also listed in AGENTS.md):
story formula, characters, sets, camera grammar, shot-plan format, checks, judge, and this repo's pipeline (`references/08_OUR_PIPELINE.md`).

- Python orchestrates (`pipeline/`): Claude writes idea + script, the kit studio (`pipeline/studio.py`) directs, checks, renders, mixes.
- Read `references/11_MISTAKES.md` first; every mistake there is already made once.
- `toon2d/` is the emergency 2D engine only (used when the kit build fails). Keep it.
- Tests: `python -m pytest -q -m "not slow"` (offline). `-m slow` = kit gates + full offline render (needs the kit's `node_modules`: on the PC `node tools/link_node_modules.mjs`, never a 1 GB `npm ci` per worktree; elsewhere `npm ci` in the kit's `code/`).
- Never post, push or touch `data/` while testing. Prefer the simplest change; fail fast.
- Session state: `INSTRUCTIONS.md`, `STATE_NOW.md`, `LEDGER.md`, `HANDOFF.md`, `MEMORY.md` (+ `.claude/napkin.md`); read them first.
  State files are local only (owner rule): never commit or push them; old copies on main stay. The owner's toolkit
  skills/plugins in `.claude` are for people; the bot's Claude calls skip them (`pipeline/brain.py` BOT_ISOLATION).
- Segment Zero episodes (`sz/`): every pack rule is a check in `sz/ours/tools/sz_rules.py` (read `sz/ours/CONTINUITY.md`, skill `.claude/skills/sz-rules`); nothing renders or ships past a failing stage.
- On GitHub, kit renders run as a render farm (`pipeline/farm.py` + `render-chunks.yml`); local renders stay single-process.
