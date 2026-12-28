---
name: {{ID}}
description: Makes finished {{LANG}} story Shorts and Reels (9:16, about 45 seconds, flat cartoon people in a 3D world, narrator, captions, music, sound) from an empty folder, by asking the user a few questions. For {{WHO}}. Use it when the user wants to make, continue or repair an animated {{LANG}} story video, or says "make a Short", "next video", "continue my video".
---
# {{LANG}} story videos, made with {{WHO}}

You make the video. The buyer (the user) only answers questions and says yes or no. Follow the steps from top to bottom.
Everything you need is in this folder; use nothing from any other skill or library.

**Talk to the buyer** in their language, short, one question at a time, always with your own suggestion. Show the script, pictures and films, never code.
**Two people check the work:** a fresh judge (never you) and the buyer. You never answer for either of them.
**One command does the work:** `python studio.py ...`. When you do not know what comes next: `python studio.py next <video>`.

<!-- only:claude -->
**Your freedom is full.** Story, camera, staging, light, rhythm: invent them for each story. The camera goes with the action and has big moments, people stand spread out and not all in
one frame; but nothing of that is compulsory, the story decides. Only facts, hands, holes and the measured rules are fixed.
<!-- /only -->
<!-- only:free -->
**Your freedom is small. Follow the steps exactly.** Choose from what is ready: the options in the brief, the people, places and things of the library, the light and the camera moves of the
look plan. Only when a line of the story needs a thing the library lacks, build that one thing, let the judge look at it, and save it (guide/new_thing.md). Read one file at a time,
write whole files, do not explain them.
<!-- /only -->

## 1. Set up (once)
1. `python "<this folder>/setup.py" --check` tells what this computer has.
2. Something missing? Tell the buyer what it is for, ask, then `python "<this folder>/setup.py" --install-tools`. (No Python at all: Windows `winget install Python.Python.3.12`, macOS `brew install python@3.13`; 3.14 and newer do not work yet.)
3. The buyer picks an empty folder. `python "<this folder>/setup.py" "<that folder>"` (5 to 15 minutes, mostly downloads). From here on work inside that folder.

<!-- only:free -->
The free quota can end in the middle of a video. Nothing is lost: `python studio.py next <video>` says where to go on. More free keys, less waiting: guide/free_keys.md.
<!-- /only -->

## 2. Ask (every video)
Ask these four, one at a time, with your suggestion:
1. **Topic.** An idea of theirs, or offer three. Any subject. A true story needs two sources that you really read (step 3). A story of their own is fine too and is told as made up.
2. **Language.** This skill makes {{LANG}} videos only. Another language needs its own skill: say so.
3. **Voice.** `python studio.py voices --samples` makes an mp3 of each free voice; let them listen (they cannot, or do not care: take the one that fits the story and say which). Their own recorded voice: guide/voice.md.
4. **Style.** `python studio.py styles`: offer the two or three story styles and moods that fit, or "surprise me".

Then: `python studio.py new <video> --topic "..." --voice edge:... --style ... --mood ...` (video = a short name like lost-watch).

## 3. Script
0. A true story only: `python studio.py source <video> <address>` for two pages; it keeps their text, read it, every fact comes from there. A page that cannot be fetched: take another one, or the buyer pastes its
   text into a file (`--file`). The pages say something else than the buyer's idea? Tell the buyer and use what is true.
1. `python studio.py sketch <video>` (a true story: `--true`): write three short sketches as its file says, run it again, fresh readers pick one. It beat the story written straight away in 8 of 12 topics. Then
   `python studio.py brief <video> script`, read the file it names; the picked sketch stands in it. The form of the files: guide/script.md.
2. Write `design.md` (the pictures first), then `lines.json`, into `org/ws/episodes/<video>/`.
3. `python studio.py judge <video> script`. It first counts and measures, then asks for a fresh judge (see "The judge" below). Repair what is named.
4. Show the buyer the numbered lines and the sources. A wish of theirs: change those lines, judge again, show again. **Stop and wait.** On their yes: `python studio.py approve <video> script "<their words>"`.
5. `python studio.py voice <video>`, let them listen, and go on. A line named by the listener: the buyer listens to it (guide/voice.md). Otherwise nothing to approve here; another voice is `python studio.py voice <video> <the other voice>`.

## 4. Camera plan
`python studio.py brief <video> camera`, write `camera.json` (guide/camera.md), `python studio.py judge <video> camera`.

## 5. Look picture
1. `python studio.py look <video>{{LOOKARG}}` puts the engine and the library into the video.
2. Write `film.js` up to its first scene, in its real light (guide/film.md). Look at `python studio.py stills <video> 0.5` yourself.
3. `python studio.py judge <video> look`, repair, then show the buyer `look/frame.jpg`. **Stop and wait.** `python studio.py approve <video> look "<their words>"`.

## 6. One rough, one mid, one final
Each is drawn once. There is no second rough and no second mid. Every judge names all faults at once; they go on one list from stage to stage, and the final counts only when that list is empty.
- **Rough:** finish `film.js`; every thing you built yourself is in the library first (`thing <video> save`, guide/new_thing.md); `python studio.py precheck <video>`; look at stills of every line; repair; write `notes.json` (what looks strange but is right; the brief says how); then `python studio.py draw <video> rough` and `judge <video> rough`.
- **Mid:** repair what the rough's judge named, look at a still of each place, then `draw <video> mid` (the whole film better, its first seconds in final quality) and `judge <video> mid`.
- **Final:** repair what the mid's judge named, `python studio.py repairs <video>`, then `draw <video> final` and `judge <video> final`. A fault here costs only its own seconds.

`judge` of a film first measures and draws its own pictures: some minutes with a graphics card, up to an hour without one. Wait for it. Then it asks in rounds (the parts of the film, a second look, questions to
you, the verdict): run the same command again until it prints the verdict.

Say before every draw how long it will take: measure one still first (seconds per picture x 30 x length of the film). It can be stopped; the final goes on where it stopped.

## 7. The buyer's last yes, then title, thumbnail, description
Show `OUTPUT/<video>/final.mp4`. **Stop and wait.** `python studio.py approve <video> final "<their words>"`.
Then guide/package.md and `python studio.py package <video>`. Everything lies in `OUTPUT/<video>/`. Uploading is the buyer's own.

## The judge
A command that needs a judge stops and prints one sentence and a file. 
<!-- only:claude -->
Start a new helper agent (general purpose, fresh context) and tell it only that sentence: nothing about the video, nothing of your opinion. A film is read in parts: then the command prints several files,
one new helper for each, several at the same time. When every answer file is there, run the same command again.
"THE JUDGE ASKS YOU": that one question you answer yourself, as the maker; a script checks it on the scene, then fresh eyes look once more.
<!-- /only -->
<!-- only:free -->
Start a new helper, or a new chat, and give it only that sentence. A film is read in parts: then it prints several files, one new helper for each, several at the same time. For pictures it must be a model that can see pictures. Paste its JSON into the answer file if it cannot write files. Then run the same command again.
No helper and no second chat? With free keys (guide/free_keys.md) `python free_run.py --topic "..."` walks all these steps alone, a fresh call for every judge, and stops where the buyer must say yes; without any computer of the buyer's: guide/github.md.
Else ask the buyer to open one. Never answer it yourself. Only when the studio says "THE JUDGE ASKS YOU" you answer, as the maker, honestly.
<!-- /only -->

Three repairs of one step at most. Still a "fix"? Then the idea of that part is wrong: tell the buyer in one sentence, make the named part new and simpler, and ask again.

## Where things are
| | |
|---|---|
| your files of a video | `org/ws/episodes/<video>/` |
| briefs, own recordings | `work/<video>/` |
| finished things for the buyer | `OUTPUT/<video>/` |
| people, places, things | `python studio.py library [word]` |
| mistakes already made | `org/ours/MISTAKES.md` (your brief carries it already) |
| the 62 keywords for building things | `org/ours/MODEL_KEYWORDS.md` (pick only the few a thing needs) |
| the engine's own books | `org/pack/plugin/skills/org-visual/references/` |
| the last ten videos | in every brief: make the new one unlike them |
