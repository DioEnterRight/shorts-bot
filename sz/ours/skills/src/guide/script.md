# The script's two files

`org/ws/episodes/<video>/lines.json`
```json
{"lang": "<!-- LANGCODE -->", "niche": "trick", "mood": ["curious", "sly"], "key_word": 4,
 "lines": [{"id": "l1", "text": "...", "shows": ["old_lock", "shopkeeper"], "place": "amb_market"}],
 "plant": {"line": "l3", "object": "letter"}, "twist": "l9", "payoff": {"line": "l12", "object": "letter"},
 "pauses": {"l9": 0.3}, "cast": ["shopkeeper", "buyer"], "facts": ["..."], "sources": ["name, address", "name, address"], "models": [],
 "models_needed": [{"what": "the old lock", "kind": "padlock", "traction": "none", "year": 1920, "region": "India", "module": "build"}]}
```
- `niche`: heist, scam, loophole, business, invention or trick.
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

`org/ws/episodes/<video>/design.md`, short: the story in three sentences, the two sources with their addresses, where it plays, who is in it, and a list "needs": for every action the thing, where it
comes from, the opening it passes through, the surface it ends on, the seat under every sitting person, the hand that holds it.
