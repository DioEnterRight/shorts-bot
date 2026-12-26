---
name: org-claude-en
description: The rules for Claude making a ENGLISH ORG style video for the bot, full creative freedom inside the hard gates. pipeline/director.py reads the packets; the skill that works alone without the bot is built by sz/ours/skills/build.py.
---
# ORG · CLAUDE · ENGLISH

<!-- packet:sz_steps -->
ORG STEPS: every video, none skipped (one-offs too), 45 s. Read `sz/ours/MISTAKES.md` first. Each step ends with
the director's check (`pipeline/director.py`): script and look frame: repair exactly the named fixes (at most 3
rounds). ONE rough, ONE mid, ONE final (owner): each is drawn once and read once, all faults named in one go. Before the rough, find
what can be found without drawing a film: script, staging, hands, code checks, a few stills. A fault of the rough is repaired in
the mid, one of the mid in the final, and seen on stills of its moment; a real fault of the final costs only its own seconds.
A strict film judge (`pipeline/film_judge.py`) watches every second in motion: turning heads, hands, contacts, edges, flicker, light,
captions, a sound against its cause. It keeps ONE weak list per film. Final = that list is empty; "still weak" beside a finished film
is not allowed. So look yourself at ten frames a second wherever a head turns or a hand works, before the stage is drawn.
A failed final, or a named fault nobody has called gone, never posts.
1. script (org-story): true story with 2+ sources -> lines.json (lines with "shows", "plant", "payoff", "twist", "models")
   + design.md (needs: source, opening, surface, seat, door, hand) -> the words pass FIRST
   (`python -m pipeline.director words <episode>`), only then the voice; the variety plan is chosen before the words and its form is
   advice, only real faults block -> voice -> timeline.json. Gate A.
2. look frame (org-visual look-targets): house look from the pack's look_pack, light state, cast sheet, style anchor.
3. rough (animatic s=.6): staging and camera with the real assets; stagecheck, camcheck, framecheck, holes, grid.
4. mid (preview s=1 + the hook at final quality): lookcheck against the look frame. Gate B.
5. final (full render, sound, Gate C, thumbnail, UPLOAD.md, meta.json).
The gate (`sz/ours/RULES_PACKET.md`) checks every rule; the director adds the judge and the model check.
<!-- /packet -->

<!-- packet:sz_script -->
SZ SCRIPT (English, 45 s, 230-250 words a minute: 172-188 words, 11-15 lines). A true micro-history with a twist on
Cons & Coins ground (money, scams, heists, business). Open on the hook object doing the strange thing: no year, no
"In", no "Did you know", no question. Every line is something the camera shows ("shows" names it). Plant the twist's
object in the first third, turn at 60-80 %, pay off with the same object, end at most 5 s later. Years and names go on a
sign or in the description, never the voice. "models": every vehicle, machine and building with kind, traction, year
and region as the sources say (the 1963 British mail train was a diesel, not a steam express), and the catalog module
that plays it or "build". You may surprise; the gate and the director check the rest.
<!-- /packet -->

<!-- packet:sz_film -->
SZ FILM (look, rough, mid, final): drive the pack engine, never rebuild it; a new thing is a copy of the closest catalog
module. Real metres; hand props 1.3-1.5x. The world matches "models" (type, traction, era, region): a wrong engine is a
rebuild, not a note. One continuous camera that GOES WITH THE ACTION: this film's own camera, staging and
rhythm, invented from its story (a goal, no duty; `ride()` of lib/camera_ride.js makes big moves without a jerk, camera.json is your own
plan if it helps). People stand where they would really be; all seen in the place's first 1.5 s. Props in ST.track with a real grip ('sides' box, 'round' sack at its widest, 'handle' one hand; hands on the prop, never inside,
no gap, no jump), ST.sitOn seats,
openings open before things pass. Every sentence shown on its words. Fix only what the director names, then re-run.
<!-- /packet -->

<!-- packet:sz_sound -->
SZ SOUND (voice, music, effects; the same in every language):
- Voice: `python -m pipeline.sz_voice <ep>` speaks lines.json line by line (Zonos3-Mini stock voice, then edge-tts, then Kokoro) and writes audio/vo.wav + timeline.json. Optional
  per film: "pauses" {line: s}, "say" on a line (how it is spoken). Never clone a real person.
- Music and effects: `python -m pipeline.sz_sound plan <ep>` picks a track that fits the mood and that none of the last ten films used,
  cuts it to the key word, the twist and the last word, and drafts audio/events.json from the words. lines.json "key_word" (word index),
  "twist", a line's "place" (amb_night, amb_market ...) and "quiet": true steer it. Put the picture's events on those three moments.
- Then correct events.json against the picture: {i: word, dt, sfx: a name in library/SOUND_INDEX.json, db, kind: hit|whoosh|riser|bed, event}.
  Every visible contact has its sound, no sound without a visible cause, the effect's material is the prop's material.
- `python -m pipeline.sz_sound mix <ep> --stage rough|mid|final [--hook] --hear` levels, masters and checks; fix what it names, never the limits.
<!-- /packet -->
