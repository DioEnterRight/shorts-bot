---
name: animated-shorts-kit
description: HEAD SKILL of shorts-bot (Cons & Coins channel) for every AI that works on the videos - Claude or the free models. Makes 2D-character / 3D-world animated story Shorts and Reels with Three.js + Remotion. Use to write, direct, build, check, judge or improve a Short - story formula, characters, places and props, camera grammar, shot-plan format, the English and Hindi channel packs, the mistakes list, render checks.
---

# Animated Shorts Kit — head skill of shorts-bot
Every AI that touches a video follows this skill. **Read `references/11_MISTAKES.md` first** — every mistake already
made on this channel; none may be repeated. **Then read `references/00_MASTER_SKILL.md`** — the one rulebook with
the measured reference numbers, the DO / DO NOT rules and the JSON templates for English and Hindi.

## What is inside
| Folder | What | Read it when |
|---|---|---|
| `references/11_MISTAKES.md` | Every mistake made so far + the judge's first checklist | **Always, first** |
| `references/00_MASTER_SKILL.md` | The master rulebook: reference numbers, rules for free models, templates | **Always, second** |
| `references/01_WORKFLOW.md` | The method: versions, render, checks | Starting |
| `references/02_STORY_FORMULA.md` | Hook, arc, details, ending, captions, sound | Writing the idea / script |
| `references/03_CAMERA_GRAMMAR.md` | Measured camera rules | Planning shots |
| `references/04_SHAPE_GUIDE.md` | The one character design, costumes, acting, lip-sync | Characters |
| `references/05_AGENT_TEAM.md` | Prompts for the agent team, director and judge | Improving a version |
| `references/06_CHECKS.md` | Logic + framing checklists and hard gates | Before every render |
| `references/07_BASIC_LIGHT.md` | Light rigs, ink pass, focus, grade | Lighting |
| `references/08_OUR_PIPELINE.md` | **This repo**: who does what, daily run, config, channel packs | Working on shorts-bot |
| `references/09_PLAN_FORMAT.md` | The shot plan (JSON) the director writes | Directing (any model) |
| `references/10_JUDGE.md` | The judge brief + its JSON reply | Scoring a preview |
| `references/12_TOOLS.md` | Free tools and packs in use / worth trying | Upgrading the kit |
| `references/13_REFERENCE_BLUEPRINT.md` | The 4 reference Shorts measured: 36 testable rules (R1-R36), gap table, asset list | Directing, judging, upgrading the look |
| `references/14_REEL_LOOK.md` | The 2026-12 REEL look (15 reels): scene types + light, camera grammar, props, characters, VFX | Making a reel-style video |
| `brains/` | The rules of the 4 skills for the bot: `free-en`, `free-hi` (small freedom, fixed steps) and `claude-en`, `claude-hi` (full freedom), + `director` (the judge). The skills that work alone are built from them: `sz/ours/skills/build.py` | An ORG video (free models vs Claude) |
| `library/assets/` | The Blender library index (`LIBRARY.md` by scene type, `ASSETS.json`) | Building a reel set |
| `blender/` | Blender generators of the library (headless or Blender MCP), register + QA | Adding / improving 3D models |
| `library/characters/` | The cast | Casting |
| `library/environments/` | Places (`places.json`), props (`things.json`, KayKit `MODELS.md`), named spots, palette | Building the set |
| `library/style_spec.json` | Measured look of the reference reels | Checking a render |
| `channels/english/`, `channels/hindi/` | Cons & Coins production packs (timing, captions, pop-ups, bubbles, end card, voice, music, validators) | Making a channel video |
| `code/` | The studio: rig, places, camera, look, checkers, render, plan compiler, render validator | Building — `code/CODE_README.md` |

## How it runs
- **The bot:** `pipeline/studio.py` — the director writes the shot plan (09), `code/src/engine/tools/plan.py` compiles it,
  the gates (06) send problems back for repair, a preview is rendered and judged (10), the better version wins, the
  final is rendered and mixed. If everything fails, the flat 2D engine (`toon2d/`) makes the video so one always ships.
- **A channel pack:** `channels/<lang>/SKILL.md` — voice → timeline → kit picture (`skill_render.py`) → 2D layer →
  music + mix → `validate_render.py`. A video is done only when the validator passes.
- **By hand (Claude Code):** same steps; improvements go into the shared engine, never into one video's copy.

## Rules
1. One character design for every video; stories change clothes and accessories only.
2. The picture shows what the narrator says, where it says it, with the right number of people and the named object.
3. Code checks first (validators, gates, `validate_render.py`); the judge model only judges what code cannot see.
4. The user is the final judge.
5. Models are real (`blender/PARTS.md`): interiors behind real openings, every movable part a pivoted part (doors, lids,
   hatches), and they animate like the real thing (props `act`: drive, aim, open, spin). A model the library lacks is
   logged first (`data/missing_models.jsonl` / `library/assets/MISSING.jsonl`), then made (props `make`, or a Blender
   generator in a Claude session). Claude has wide freedom; free models follow the stricter rules in `brains/free-*`.
