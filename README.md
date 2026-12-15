# 🪙 Cons & Coins — daily Shorts & Reels bot

Makes and posts **10 animated cartoon Shorts a day** (Instagram Reels + YouTube Shorts) — English, with a Hindi
slot in Indian prime time — by itself, in the cloud. Your PC and phone can be off. Cost: ₹0 (your Claude subscription + free tiers).

---

**New here? Read [GUIDE.md](GUIDE.md)** — how to use the bot and what to change for your preferences.

## The rhythm (automatic)

- **Every hour — Make video.** Keeps the next uploads of `schedule:` ready (one video per run, right language):
  idea (or one from the backlog) → Claude script → voice → Claude director → kit checks → preview + free judge → final.
- **On the slot minutes — Post video.** When a `schedule:` slot's time comes, posts that slot's video (right language) to
  Instagram + YouTube. Idle runs stop in seconds. A slot can be up to one slot interval late (max 3 h); after that its
  video waits for the next slot of that language.
- **Sundays** the bot also rewrites its own `data/playbook.md` from real view stats.

## ▶️ Buttons (GitHub → Actions tab)

| Button | What it does |
|---|---|
| **Make video** | Makes today's Short(s). **Test mode** (ticked by default: no keys, the sample story as an artifact) and **language** (`auto`, `en`, `hi`). |
| **Post video** | Posts the oldest ready Short right now (outside the schedule). |
| **Throw away ready videos** | Deletes the waiting Shorts so the next Make builds fresh ones. |
| **Test FreeLLMAPI** | Checks the free-model keys (makes nothing). |

Every Make run uploads a **versions** artifact: the contact sheets (one frame every 0.5 s), shot plan, gate report and
judge scores of each version. You are the final judge.

## ⚙️ Settings — `config.yaml`

| Want to… | Change |
|---|---|
| ⏸ Stop everything | `paused: true` |
| Change topics | the channel skill, not config: `channels/english/NICHE.md` (Hindi: `channels/hindi/profiles/style.md`) |
| Video length | `video → target_seconds` (45-65) |
| Upload times / how many a day / which language | `schedule:` — `every_minutes` (144 = 10 a day, 60 = 24), `first`, `language`, `language_at: {"19:12": hi}` (India time, 24h); `language_by_audience: true` lets the audience's countries pick each slot's language weekly |
| Explainer vs. story | `themes → <name> → share` |
| Narrator / pace | `languages → en/hi → edge_voice`, `edge_rate`, `words_per_second` |
| Who directs, repairs, judges | `studio` (+ `freellm`, see FREELLM_SETUP.md) |
| SFX level | `studio → sfx_db` (music is ducked automatically under the voice) |
| YouTube auto vs manual | `publish → youtube_mode`: `api` / `manual` / `off` |

## 🎨 How a video is made — one head skill

Everything lives in **`.claude/skills/animated-shorts-kit/`** — the head skill every AI follows (Claude and the free
models). Start at its `SKILL.md`; **`references/11_MISTAKES.md`** lists every mistake already made and is read first
by the director and checked first by the judge.

Inside: story formula, one character design (flat 2D characters in a lit 3D world, 40 cast ids, costumes per story),
28 places + 44 parametric props + 324 KayKit props, light rigs per time of day, ink + focus + grade, measured camera
grammar, the shot-plan format, checks, judge, and the **English and Hindi channel packs** (`channels/`).

1. Claude: idea + script (one line = one beat; the hero is named; plurals and objects are literal).
2. Free model (FreeLLMAPI) = **director**: a shot plan per beat, mistakes list first. Code compiles it onto the engine.
3. The kit's **gates** check every frame (faces cut, people in walls, camera inside a shelf…). Code repairs small
   mistakes itself; what is left goes back to the director, then to Claude (Opus).
4. A preview renders; contact sheets every 0.5 s go to a free vision **judge**, which checks the mistakes list
   first (any hit caps its score at 4); one fix round; the higher score wins.
5. Final render on the GitHub runner + sound mix at -14 LUFS (music ducked 22 dB under the voice, a mix that buries
   the voice fails the run), the @outrichguy tag inside the safe zone and a 4 s end card: the story's own comment
   question, like & follow @consandcoins + @outrichguy, and the outrichguy.com card.
Only if Claude's rescue also fails is that Short made by the flat 2D engine (`toon2d/`), so a video always ships.

## 🇮🇳 English + Hindi

Every video is one language. Hindi is written fresh as natural Hinglish (Devanagari, with everyday English
words in Latin letters), never translated. The captions on screen are Hinglish in Roman letters. Voices: edge-tts Andrew (English) and Madhur (Hindi); edge-tts is an unofficial Microsoft service,
so if it fails the video uses Kokoro automatically.

## 🏷 AI labels

YouTube's "altered or synthetic" flag is for realistic content; a stylised cartoon is exempt, so
`disclosure → youtube_synthetic: false`. Meta asks for disclosure of realistic-sounding audio, and the narrator
is a synthetic voice, so `instagram_ai_label: true` stays on.

## 🧪 Testing (offline, posts nothing)

```
pip install -r requirements.txt pytest && python -m pipeline.fetch_models
(cd .claude/skills/animated-shorts-kit/code && npm ci)   # on the PC instead: node tools/link_node_modules.mjs
pytest -m "not slow"                               # seconds, no keys
pytest                                             # + kit gates and a full offline render (~30 min)
python -m pipeline.produce --test                  # sample story -> out/*/final.mp4 (+ versions/)
```

On the PC, `node tools/link_node_modules.mjs` links the kit's and `sz/ws`'s `node_modules` to one shared, read-only
install in `shorts-bot-local/node_modules_store`, so a worktree no longer needs its own 1.1 GB copy (how and why: top of the script).

## 🗂 Bot memory (`data/`)

| File | What |
|---|---|
| `history.json` | every Short (queued / published, per-platform state) |
| `analytics.json` | views & stats per video |
| `ideas.json` | every idea used (for "don't repeat yourself") |
| `playbook.md` | lessons Claude rewrites on Sundays |

State is pushed by `tools/save_state.sh`, which **fails the run** if the push fails (a lost push could make the
bot post twice). Before uploading, the bot also checks the account for the same title / caption.

## 🔑 Secrets (GitHub → Settings → Secrets and variables → Actions)

| Secret | For |
|---|---|
| `CLAUDE_CODE_OAUTH_TOKEN` | ideas + scripts (`claude setup-token`) |
| `FREELLMAPI_KEYS` | free director + judge (FREELLM_SETUP.md) |
| `IG_USER_ID`, `IG_PAGE_TOKEN` | Instagram posting |
| `YT_CLIENT_ID`, `YT_CLIENT_SECRET`, `YT_REFRESH_TOKEN` | YouTube upload + stats |

`CF_ACCOUNT_ID` / `CF_API_TOKEN` are no longer used and can be deleted.

## 🆘 When a run fails

Open **Actions → the red ❌ run** → read the last lines.

| Message | Fix |
|---|---|
| `Missing secret/env var: X` | add secret X, spelled exactly |
| `Cannot call API for app … on behalf of user` | Meta app: set a Privacy Policy URL, switch to Live, re-make `IG_PAGE_TOKEN` from the admin account |
| `Claude Code call failed` | run `claude setup-token` again → update the secret |
| `studio: … still fails the checks` / `studio failed` (warning) | that Short was made by the emergency 2D engine; look at the `versions` artifact |
| `No video ready` | the Make run failed — fix it, then run Make video |
| `Could not push bot state` / permission errors | Settings → Actions → General → Workflow permissions → **Read and write** |
| `YouTube API uploads are staying private` (issue) | audit not approved yet → set `youtube_mode: manual` |

## ⚖️ License

All rights reserved — see [LICENSE](LICENSE). The code is public only so GitHub Actions runs free; nobody may use,
copy, modify or redistribute it without written permission.
