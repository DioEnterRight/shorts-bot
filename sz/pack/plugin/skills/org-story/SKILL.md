---
name: org-story
description: Step 1 of the Outrichguy style pack - from a topic to an approved script and a timed voice-over. Use when the user picks or tests a Short topic, designs a video before writing, writes or reviews a script with a twist, wants Gate A, generates the narrator voice through the ElevenLabs connector (with a cost estimate), fixes tempo and pauses, builds the word timeline, or needs a pickup for one wrong sentence.
---

> **Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.**
>
> Channel: @outrichguy | https://outrichguy.com · https://www.youtube.com/@outrichguy

# Step 1: topic → design → script → Gate A → voice → timeline

Output: `episodes/<slug>/design.md`, `script.md` (approved at **Gate A**), `lines.json`, `audio/vo.wav`, `timeline.json`. Typical time: 1–3 hours including the user's review.

## Order

1. **Topic** from `topics.md` (or a new one): run the five questions (`references/topics-and-design.md` §2). All five must be yes. Create `episodes/<slug>/` and `STATUS.md`.
   **First Short of the channel: offer three equal ways** (one line each, recommend the one closest to the topic, the user chooses; write the choice into `STATUS.md`):
   - **remix the demo** (`org-visual` → `references/remix-demo.md`): the topic plays in one of the ready worlds (a railway line at night, a railway depot by day, a small town square, a home kitchen) with at most three characters and one new prop → `Path: remix (<world>)`;
   - **start from an example episode** (`node tools/new-episode.mjs --list-examples`): `golden-spike` (a blow with a tool and a crowd that reacts, outdoors in a low sun) or `town-square` (a town place with traffic and a before/after change); the topic shares its kind of action or place, and the story, cast and props are replaced → `Path: example (<name>)`;
   - **build from the catalog** (`org-visual` → `CATALOG.md`): the topic fits ready places, props and characters of the library → `Path: catalog (<ids>)`.
   Later Shorts are free in place.
2. **Video design** before any script (`references/topics-and-design.md` §4): core, story type, three openings of different types, beats → length, world (first check `org-visual` → `CATALOG.md` for a ready place, props and characters, and name their catalog ids), shots by beat, ending. Write `design.md` from `templates/design.md`.
3. **Script** (`references/script.md`): third person, roles instead of names, 1–2 visible actions per sentence, the rule of the twist planted as a physical object and paid off with the same object, at most 3–5 s after the payoff. Facts with two sources. Run the lint checks.
4. **Gate A** (`references/script.md` §Gate A): show the five answers, the chosen and rejected openings, the numbered script with length at 240 wpm, plant/payoff sentence numbers, lint result, facts. **Stop and wait.** Expect 2–4 versions. Write `Gate A: approved (script vN)` to `STATUS.md` only on the user's explicit OK.
5. **Budget cap, then voice.** Before the episode's first estimate ask once: "What is the most you want to spend on this episode, in credits or in dollars (voice and images)?" Write `Budget cap: <cap> (voice + images)` into `STATUS.md`. Show the voice estimate together with a rough plan for the images that fits the rest of the cap (`org-visual` → `references/look-targets.md` §1c); never plan spare calls for retries. **Voice** (`references/voice.md`): cost estimate → one take of the whole script in **plain text, no delivery or audio tags** → download → voice test file in film tempo for the user to hear before any picture is built.
6. **Timeline** (`references/timeline.md`): tempo to ~240 wpm, designated pauses, optional slower hook, word timeline, transcript check ≥ 0.99 **with every difference read**, level of each sentence. Pickups instead of a full retake when one or two sentences are wrong.

Then hand over to `org-visual` (camera plan → animatic). Tell the user the voice file and timeline are the clock of the whole film: every camera key and sound is written by word index.

## Cheaper path

Script directly with the rules in `references/script.md` and a one-paragraph design (core, opening, world, ending); skip the transcript check and listen once yourself. **You lose:** camera and asset plans are decided later and cost more; openings are weaker on average; a misread word can reach the final video.
