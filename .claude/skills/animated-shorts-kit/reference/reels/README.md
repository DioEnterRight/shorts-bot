# Reference reels as data (15 reels, `references/14_REEL_LOOK.md`)

One folder per reel, `<id>_<topic>/` (id = v01..v15, the same ids 14_REEL_LOOK cites). The reel files themselves never
enter the repo (`shorts-bot-local/reel_ref/segmentzerostories/<id>.mp4`, matched by the sha256 in `measured.json`).

| file | made by | holds |
|---|---|---|
| `measured.json` | `code/src/engine/tools/measure_ref.py spec` + `reel_spec.py import` | segments (in/out, how each starts, camera move and its rates, look numbers of the middle frame), edits, audio |
| `seen.json` | a person (or an agent) looking at the timecode-burned keyframe sheets | the picture side: shot size, angle, lens, light, models, people, VFX, SFX, overlays, camera effects |
| `spec.json` | `reel_spec.py build` | measured + seen merged: never edit by hand |

`INDEX.json` (all reels + every segment's look numbers with `reel@t`) and the `reels_2026_12` block of
`library/style_spec.json` are generated from the specs too (`reel_spec.py build`); a test checks they stay in step and
that every number names its reel and timecode.

## seen.json
```json
{
 "id": "v10",
 "segments": [
  {"i": 1, "t": 3.8, "size": "WS", "angle": "high", "height_m_est": 6, "lens_mm_est": 28,
   "move": "slow push-in over the depot yard", "speed": "slow", "focus": "the green tank in front",
   "dof": "shallow", "motion_blur": "none", "transition_in": "start",
   "light": {"scene_type": "bright day", "sun": "warm, ~40 deg high, from the left", "fog": "light far haze",
             "bloom": "soft on the sky", "grade": "warm mids, cyan sky"}}
 ],
 "people": [{"who": "tank commander", "seen_t": [3.8], "body": "...", "head": "...", "face": "...", "hair": "...",
             "outfit": "...", "accessories": "...", "moves": "...", "basis": "seen"}],
 "models": [{"what": "medium tank", "seen_t": [3.8], "size_vs_person": 3.2,
             "size_basis": "at 3.8: tank 120 px tall, the person beside it 38 px", "moving_parts": ["turret", "tracks"],
             "basis": "seen"}],
 "vfx": [{"t": 31.0, "kind": "rain", "note": "...", "basis": "seen"}],
 "sfx": [{"t": 41.4, "kind": "whoosh", "note": "percussive onset 0.48 at 41.40, a whip on screen", "basis": "estimated"}],
 "overlays": [{"t": 54.3, "kind": "equals sign", "note": "...", "basis": "seen"}],
 "camera_fx": [{"t": 41.37, "kind": "flash", "note": "white frame into the close-up", "basis": "seen"}],
 "music": {"energy": "steady", "note": "bed p20 -15..-16 LUFS, falls to -19 in the last 10 s", "basis": "measured"},
 "notes": "craft only"
}
```
- One `segments` entry per measured segment, same `i`, `t` = the keyframe time shown on the sheet (inside in..out).
- `size`: ECU CU MCU MS MFS FS WS EWS. `angle`: eye high low top worm dutch. `dof`: deep medium shallow.
  `speed`: static slow medium fast whip. `transition_in`: start cut dissolve relight (same camera, the light or the
  weather changes) flash whip through (fly-through into the next place) match zoom_cut continuous.
- `size_vs_person` = the model's height / the nearest person's height in the same frame (pixels at `seen_t[0]`);
  null when no person is near. `basis`: measured (a number from the tools), seen (looked at the frame at t),
  estimated (judged: lens, camera height, sun angle, kinds of sounds).
- Craft only: never the caption words, the narration, the story, the channel name, the watermark or the end card.
