# Title, thumbnail, description

Look at the key pictures in `org/ws/qc/<video>/key/` first. Write three files into `org/ws/episodes/<video>/`:

1. `UPLOAD.md`
```
## Title
<one line, at most 100 letters, the strange thing, not the twist>

## Description
<two sentences without the twist>

<real names, place and year>

Sources: <name, address>; <name, address>
Dramatised: <what was staged>

#one #two #three

## Pinned comment
<one question about the story>
```
No `<...>` may be left in it.
2. `meta.json`: `{"title": "<the same title>", "description": "...", "hashtags": ["#one", "#two", "#three"], "language": "..."}`
3. `thumb.json`: `{"t": 12.4, "hero": [x, y, w, h], "prop": [x, y, w, h], "words": "ONE *STRONG* PICTURE", "option": "<an id of org/ours/variety/thumb.json>"}`: t = the second of a clean picture, the boxes are
fractions of that picture, at most four words, one of them in stars.
<!-- only:hi -->
Everything the viewer reads is Roman Hinglish, never Devanagari.
<!-- /only -->
Then `python studio.py package <video>`.
