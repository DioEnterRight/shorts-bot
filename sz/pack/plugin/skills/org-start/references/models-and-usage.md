# Models, effort and usage

Claude cannot see the user's plan, model or effort setting. Ask once (store the answer in `CHANNEL.md` → `Claude plan`), and remind the user to switch before the visual step.

## Which model for which step

| step | Max / Ultra | Pro | why |
|---|---|---|---|
| setup, installs | Opus 5.5 high | Opus 5.5 high | routine commands |
| step 0 niche, research | Fable 5.2 high | Opus 5.5 high | judgement, web research |
| step 1 script | Fable 5.2 high or xhigh | Opus 5.5 xhigh | the script decides most of the retention |
| **visual** (engine, characters, world, camera, looks) | **Fable 5.2, `/effort xhigh`** | **Opus 5.5, `/effort xhigh`** | building is many "still → fix → still" rounds; lower effort saves exactly those rounds and the result shows it |
| **visual, a short scene** (one to three shots, up to ~15 s) | Opus 5.5, `/effort xhigh` is enough (Fable when available) | Opus 5.5, `/effort xhigh` | measured in a test run: a 10 s scene in a new world on Opus 5.5 xhigh took 25 min to a finished picture and 14 min for one round of six notes |
| sound, mixing scripts | Opus 5.5 high | Opus 5.5 high | routine |
| packaging | Fable 5.2 high | Opus 5.5 high | titles and thumbnails are judgement |

How to switch in Claude Code: type `/model` and pick the model; type `/effort xhigh`. In the desktop app's Code tab the same commands work in the message box, and the model picker is also in the UI.

Fable 5.2 on Pro is billed from usage credits on top of the plan. Tell Pro users this before they pick it.

## Ultracode (optional)

`/effort ultracode` lets Claude run a big step as a workflow: several parallel parts (for example world, hero prop, cast) and a checker for each. Use it only for a big building step the user asked to speed up.
- It needs a recent Claude Code: `claude --version` ≥ 2.1.203 (turning it off again with `/effort ultracode off` needs ≥ 2.1.284); update Claude Code first if older.
- On Pro, the user first enables **Dynamic workflows** in `/config`.
- It burns usage quickly. Say so before every use, with a rough size ("about 4 parts, likely most of your 5-hour window").
- Each part still needs a brief that names the only files it may touch (`org-visual/references/builders-and-models.md`).

## Usage numbers to quote

- One builder session for one module (a vehicle, a set, the cast): roughly **200–300 thousand tokens**.
- Four builders at once emptied a 5-hour window in about 45 minutes in real production; five parallel sessions used half a weekly limit in an hour and produced no film.
- A full first Short in a new world: about a day of sessions on Max. The next Short that reuses the world: 3–5 hours.
- On Pro, plan the work in smaller pieces: one module per session, short episodes (40–50 s), reuse worlds.

## Cheaper path and what it loses

| choice | cheaper path | you lose |
|---|---|---|
| visual model | Opus 5.5 high instead of xhigh | more rounds before a shot looks right, more errors reaching you, simpler models |
| parallel builders | one session, one module at a time | wall-clock time only (quality is often better) |
| Fable for direction | Opus 5.5 for everything | weaker look decisions and script judgement |

## When usage runs out mid-task

- Ask builders to save a runnable module first and iterate after, so an interruption leaves something usable.
- Write a short `STATUS.md` in the episode before stopping: what is done, what is next, which files are in progress.
- Next session: read `STATUS.md` and the file headers only, not whole modules (reading other modules is the most expensive part of a session).

---

> Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
