# The variety menus: how to write one

One file per step, `sz/ours/variety/<step>.json`, read by id (`pipeline/variety.py`). A free model only ever sees the option that was chosen for its film,
so every option must stand on its own. Run `python -m pipeline.variety check <step>` until it prints `ok`.

```json
{"step": "hook", "about": "one line", "options": {
  "<id>": {
    "what": "what a viewer notices, one line (max 130)",
    "how": "the instruction to the model: concrete, 2-4 short sentences, no theory (max 460)",
    "not": "the usual way it goes wrong (max 200)",
    "from": "where it comes from: a pack file and section, a kit variant id, a Claude-made film (max 200)",
    "langs": ["en", "hi"], "niches": ["any"], "moods": ["tense"],
    "never": {"<other step>": ["<option id>"]},
    "p": {"the numbers code uses and checks": "SPEC in pipeline/variety.py lists the keys and limits of each step"},
    "worked": {"en": [{"src": "", "good": "", "bad": "", "why": ""}, {}], "hi": [{}, {}]}
  }}}
```

- `niches`: heist scam loophole business invention trick, or `["any"]`. Every niche needs at least 5 options in every language. `moods`: `look.MOODS`.
- `never` is optional: only pairs that truly cannot work together.
- Two options are two options only if a viewer would notice the difference. Three spellings of one idea are one option.
- `worked`: at least two per language, different stories. `good` is the real thing (the line, the title, the beat list), `bad` is the same moment done the
  tired way, `why` says in a few words what the difference is. `src` names a true source: `examples/en.json <id>`, a pack file, or
  `invented (form only)`. A real story is told only with facts its source has: never invent a fact, a number or a source.
- Hindi: spoken text in Devanagari, natural spoken Hindi and not translated English; Indian people, places and things. Screen text, titles and thumbnail
  words in Roman Hinglish.
- Never break a rule of the pack: no first line with a year, "In", "Did you know" or a question; no names or years in the voice; no clickbait.
- Free models read this: plain words, one instruction per sentence.
