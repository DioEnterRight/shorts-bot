# Sound effects and the event list

## Sources

- **Real recordings first:** Epidemic sound effects (search with a page size of ~2; download as WAV) or CC0 libraries (keep the source URL and licence per file).
- **Generated sound effects** only for a gap nothing else covers, only with the user's OK for this video, never as the signature sound.
- Check **kind and era** against the picture: a modern siren under an old fire cart, a helicopter under a jet, a plastic click on an iron lock are mistakes viewers hear.

## Kit

- Raw downloads → `audio/sfx_raw/`. Cut each one into `audio/sfx/` around its peak (long recordings must be cut, or the whole file plays in the mix) and register it in `audio/sfx/kit.json`:
  ```json
  [{ "name": "door_slam_heavy", "source": "epidemic:<id> | cc0:<url>", "event": "the keeper slams the door", "start": 0.42, "len": 1.1 }]
  ```
- **Each file is used once** per video. Check duplicates by content hash, not by name (two downloads of the same recording under different names happen).
- Write the kit table into `audio/KIT.md` §2 (name, source, event, licence).
- Work on the kit one writer at a time: if two helpers download in parallel, they must not both write `kit.json` at once.

## `audio/events.json`

Built shot by shot while building the picture (the part's builder writes the event and a proposed name; real file names are filled in after downloads):

```json
[
  { "i": 18, "dt": 0.0,   "sfx": "door_slam_heavy", "db": -9,  "kind": "hit",    "event": "the keeper slams the door" },
  { "i": 18, "dt": 0.0,   "sfx": "low_thump_02",    "db": -14, "kind": "hit",    "event": "bass under the slam" },
  { "i": 22, "dt": -0.15, "sfx": "whoosh_soft_03",  "db": -18, "kind": "whoosh", "event": "move to the harbour" },
  { "i": 22, "dt": 0.0,   "sfx": "harbour_amb_day", "db": -22, "kind": "bed",    "event": "harbour ambience", "dur": 6.5, "fade": 0.4 }
]
```
- Time = `T(i) + dt`. Never seconds alone.
- `hit` and `whoosh` are aligned by their **peak** to that time; `bed` (ambience, and multi-hit sounds such as footsteps, a crowd, whispering) starts at that time.
- `db` is relative to the voice.

## Rules

- Every visible event gets a sound on its word. Blows get a **bass layer** under them (a thump or boom); big hits get two layers (the real sound + weight).
- A cut or a fast move to a new place may get a soft whoosh; not every move.
- Vehicles passing or arriving are **beds at −13…−18 dB** so they are heard; trains and engines the viewer sees must be audible.
- Ambience under **every** place, a different recording per place, crossfaded on place changes.
- Characters breathe, step, gasp, laugh, grunt: these small sounds make the cast feel alive.
- **Nothing may startle:** the loudest cue peak stays at or below the voice's 99th-percentile peak.
- The signature sound plays in the frame the end card appears, the same file in every video.

---

> Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
