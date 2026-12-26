# Workspace layout

One folder per channel. Everything the pack produces lives here; nothing is written into the plugin folder.

```
my-channel/
  package.json            three@0.170.0, puppeteer-core (from org-setup)
  node_modules/
  .venv/                  Python: numpy scipy soundfile pyloudnorm (+ whisper, optional)
  CHANNEL.md              niche, audience, narrator, look, character style, signature, budget, setup, decisions
  LESSONS.md              one line per lesson, newest first
  topics.md               scored topic list (org-niche, org-story)
  brand/                  logo, avatar, banner, watermark, end card, palette, character style bible, signature sound
  engine/                 the production engine, installed by org-setup (install-engine.mjs); the pristine template for episodes
  look_pack/              31 style images (org-visual), attached to look-target prompts
  packs/<world>/          reusable sets, props and costume defs from earlier episodes
  studio/                 Remotion project: post layer and thumbnail (optional)
  tools/                  render.mjs, lookcheck.mjs, gate.mjs, nb.mjs, sheet.mjs, diff.mjs, grid.mjs, new-episode.mjs, test-render/ (+ voice, mix tools from later steps)
  qc/                     smoke test and per-episode check stills
  episodes/<slug>/        a copy of engine/ (node tools/new-episode.mjs <slug>: only the sets/props the film uses) + the episode's own files:
    index.html main.js film.js timeline.json core/ kit/ cast/ world/ sets/ props/   (engine copy; film.js, sets/, props/, cast/costumes.js become the episode's)
    STATUS.md  design.md  script.md  lines.json  camera.md  refs/  briefs/
    audio/ (vo/, music/, sfx_raw/, sfx/, events.json, KIT.md)
    out/  UPLOAD.md
```

`.gitignore` (optional git use; the user may never use git, but it keeps a future repo clean):
```
node_modules/
.venv/
episodes/*/out/
qc/
episodes/*/audio/music/
episodes/*/audio/sfx_raw/
*.mp4
```

## `CHANNEL.md` skeleton (setup fills `Setup`; org-niche fills the rest)

```markdown
# Channel: @outrichguy

- Channel URL: https://www.youtube.com/@outrichguy
- Website: https://outrichguy.com

## Setup
- Date: …   OS: …   Claude plan: …   Budget mode: full quality | cheaper path (monthly budget: …)
- GPU (test render): …   seconds per frame (test): …
- Voice: ElevenLabs connector (full | restricted) | manual
- Images: ElevenLabs full connector | <other> | manual
- Music/SFX: Epidemic connector (channels safelisted: yes/no) | manual
- Auto-upload: no | API module (org-publish)
- Accepted warnings: …

## Niche and audience
## Format promise and tagline
## Narrator (voice name, id from the voice list, model, 240 wpm)
## Look (palette, look card, approved look target path)
## Character style bible (path: brand/characters.md)
## Captions (font, size, position)
## Signature (watermark, end card text, end-card sound file the user owns)
## Upload slot (day/time + time zone)
## Decisions (dated)
```

## `LESSONS.md`

```markdown
# Lessons (newest first, one line each)
- 2026-12-02 <episode>: <what happened> → <rule that prevents it>
```
Read it at the start of every session. Add a line after each gate and after every note round that taught something new.

---

> Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
