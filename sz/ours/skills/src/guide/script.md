# The script's two files

`org/ws/episodes/<video>/lines.json`
```json
{"lang": "<!-- LANGCODE -->", "niche": "trick", "mood": ["curious", "sly"], "key_word": 4,
 "lines": [{"id": "l1", "text": "...", "shows": ["old_lock", "shopkeeper"], "place": "amb_market", "feel": "plain"}], "intended": [],
 "plant": {"line": "l3", "object": "letter"}, "twist": "l9", "payoff": {"line": "l12", "object": "letter"},
 "pauses": {"l9": 0.3}, "cast": ["shopkeeper", "buyer"], "facts": ["..."], "sources": ["name, address", "name, address"], "models": [],
 "models_needed": [{"what": "the old lock", "kind": "padlock", "traction": "none", "year": 1920, "region": "India", "module": "build"}]}
```
- `niche`: heist, scam, loophole, business, invention or trick: the nearest one, for any subject (it only picks examples).
- `facts`: every claim, number and event that a line says must stand here, for a made-up story too: the judge reads the lines against it.
- A made-up story chooses its own time and country: write them into the rows of `models_needed` (they decide how things look).
- A judge's note on a passed script needs no repair.
- An option of the brief that this story has no person or thing for: `python studio.py swap <video> <option>` (the prop may be the story's own main object). Never add a second story to please an option.
- A true story: `python studio.py source <video> <address>` for two pages, read what it keeps, and take every fact from there. The judge gets the same text.
- `key_word`: the number of the hook's most important word, counted from 0; the music's first hit falls on it. `pauses`: extra seconds of silence before a line.
- `feel` on a line: how it is said and how long the feeling is, like "sad long" or "surprised short" (left out = plain). `faces`: who shows which face, short, mid or long, and on which word. Both lists stand in the brief. `react`: who answers the line with face or body, and how. `model_at`: the word on which the main thing of
  the line comes into the picture.
- `who` on a line: who speaks it ("narr" or left out = the narrator). `voices`: one setting for each person who speaks, never the same for two; the list stands in the brief.
- `intended`: what the script WANTS although it would look broken (a ghost, somebody flying, a thing cut open to show its inside, upside down, bursting ...), each with the words of its line. The judge says yes to it at the script
  or at the look picture; after that nothing can be excused. Nothing of the kind in the story = `[]`. The form stands in the brief.
- `place`: only for the background sound: amb_street amb_market amb_harbour amb_night amb_rain amb_birds amb_factory amb_station amb_kitchen amb_room amb_wind.
- A jump in time or place costs one of the film's two hard cuts. Plan them while writing: never more than two jumps in a story.
- `shows`: English names of what proves the line on screen. `plant` and `payoff` name the same object, and it is in the `shows` of the plant's line.
- `models_needed`: every vehicle, machine, building and special thing, as the sources describe it. When it is in the film (look, rough) move its row to `models` and
  put the file's name without .js into `module`: a thing of the library, or your own after `studio.py thing ... save`.
<!-- only:hi -->
- `text` is Devanagari only: no Latin letter, no ₹, no decimal number. Every line also has `"roman"`: the same line in Roman Hinglish, exactly one Roman word for each Devanagari word. The captions show it.
- 160 to 185 words a minute: 120 to 139 words for 45 seconds, unless the brief's style has its own numbers.
<!-- /only -->
<!-- only:en -->
- 230 to 250 words a minute: 172 to 188 words for 45 seconds, unless the brief's style has its own numbers.
<!-- /only -->
- A story of the buyer's own: `"story": "own"`, no real person, place or firm, `facts` lists what happens in the story, `sources` says "own story", and the description says it is made up.

`org/ws/episodes/<video>/design.md`: think the pictures out BEFORE you write the words. First the story in three sentences and, for a true one, the two sources with their addresses. Then for every line one
item of 15 to 40 words: the place, who is there, where every thing of that line's `shows` lies or stands (the same names), what the hands do (from where they take a thing, through which opening, on what surface
it ends), the seat under every sitting person, the light, what the camera goes to. A few words are no design: the machine sends a stub back (under 100 words, or the shown things without their place).
