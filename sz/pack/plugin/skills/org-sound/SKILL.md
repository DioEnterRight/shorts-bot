---
name: org-sound
description: Sound for an Outrichguy style Short - music cut to the story, ambience under every place, character sounds and a hit on every visible event, mixed to -14 LUFS. Use when the user wants to pick or sync music, find and download music or sound effects through the Epidemic Sound connector (or manually), write the event list, build or fix the mix, check loudness, or when a mix sounds empty, too loud, startling or out of sync.
---

> **Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.**
>
> Channel: @outrichguy | https://outrichguy.com · https://www.youtube.com/@outrichguy

# Sound: music cut to the story and about one real sound per second

Output: `audio/KIT.md` (music choice and sound kit), `audio/sfx/kit.json`, `audio/events.json`, `audio/mix.wav` mastered to **−14 LUFS integrated, true peak ≤ −2 dBTP**, and a mix report. Sound starts with the hook (Gate B is judged with music and sound) and is finished after the picture.

## The four layers (plan them from the camera plan on)

1. **Music** cut to the story (`references/music.md`).
2. **Ambience bed** under every place, a different recording per place.
3. **Character sounds:** effort, laugh, gasp, footsteps, shouts, crowd murmur.
4. **Event hits:** one sound on every visible event, exactly on its word.

Target density: **about one cue per second** (a 60 s Short has 60–75 cues). A mix that passes every loudness check can still sound empty; judge by ear whether the world is alive. The **first 5 seconds matter most**: the SFX layer there must be clearly audible (`references/mix.md`).

## Order

1. With the hook: music candidates measured, one chosen, the hook's sound events written while the hook is built → hook mix for Gate B (`tools/mix.py <slug> --hook`).
2. After Gate B, each built part writes its events into `audio/events.json` (or `events_pN.json`), with the intended sound in `event` and a proposed name in `sfx`.
3. **One question per episode before downloads:** "I'll download ~8 music tracks (with stems) and ~40–70 sound effects into `audio/`. OK?" Previews for pre-selection need no question. Then build the kit (`references/sfx.md`).
4. Full mix, report, fixes; listen as a viewer; read the cue sheet.

## Licences

Music and SFX come from the user's own Epidemic plan (channels connected in their account so Content ID clears) or free libraries with checked licences. Files stay in the user's workspace. Generated sound effects only to fill a gap nothing else covers, with the user's OK for this video, never for the signature sound. Never take music or sound from other channels or films.

## Cheaper path

Music + one ambience per place + hits on the 15–25 most important events. **You lose:** the world sounds empty between events and the picture feels less alive.
