# Reading the workspace state

One folder per channel, opened in Claude Code (CLI or the desktop app's Code tab). Look, don't guess:

```bash
ls; test -f CHANNEL.md && sed -n 1,60p CHANNEL.md
ls engine 2>/dev/null | head; ls qc/smoke 2>/dev/null; test -f engine/core/Montserrat.ttf || echo 'caption font missing'
ls episodes 2>/dev/null
for d in episodes/*/; do echo "== $d"; ls "$d"; test -f "$d/STATUS.md" && cat "$d/STATUS.md"; done
```

## Signals

| signal | meaning | next |
|---|---|---|
| no `node_modules/three`, no `engine/`, `doctor` fails | setup not done | `org-setup` |
| `CHANNEL.md` missing, or `Niche:` / `Narrator:` / `Character style:` empty | step 0 not done | `org-niche` (or minimal channel if the user chose "straight to step 1") |
| `episodes/<slug>/design.md` but no `script.md` | designing | `org-story` §design |
| `script.md` without `Gate A: approved <date>` in `STATUS.md` | script in review | `org-story` §Gate A |
| Gate A approved, no `timeline.json` | voice next | `org-story` §voice |
| `timeline.json`, no `camera.md` | camera plan next | `org-visual` |
| `camera.md`, no `Gate B: approved` | animatic / hook | `org-visual` |
| Gate B approved, parts missing in `film.js` / `STATUS.md` | rest of the film | `org-visual` |
| picture done, no `audio/mix.wav` or mix report failing | sound | `org-sound` |
| `out/final.mp4` without `Gate C: approved` | final checks | `org-publish` |
| Gate C approved, no `UPLOAD.md` | packaging | `org-publish` |

## `episodes/<slug>/STATUS.md`

Claude keeps this file current. One line per event, newest last:

```markdown
# <slug> status
- 2026-12-01 design v1
- 2026-12-01 Gate A: approved (script v3)
- 2026-12-01 voice take v1, timeline ok (similarity 0.997, differences read)
- 2026-12-02 camera plan v2, animatic hook r3
- 2026-12-02 Gate B: approved (hook locked: out/hook_lock.mp4)
- in progress: part 3 (film_p3.js), stills qc/p3/r2
```

When a session starts mid-episode, read `STATUS.md` and `LESSONS.md` first, then only the headers of the files you need.

---

> Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
