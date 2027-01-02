# The first Short: remix the demo or an example episode

The fastest way to a finished Short in this style is to change the demo instead of building from zero. The user's first Short keeps a ready world, ready characters and the demo's camera and light, and changes **the story, the voice, the captions, the costumes and one prop**. It teaches every step (script, voice, timeline, cast, camera, render, sound, publish) with a result that already looks like our films. Building a new world comes with the second Short.

## Three equal ways (1.2)

Offer all three at the first Short, one line each, recommend the one whose world and action are closest to the story, and let the user choose (`Path:` in the episode's `STATUS.md`):

1. **Remix the demo** (the rest of this page): a ready world, the demo's cast, camera and light; the simplest way. `Path: remix (<world>)`.
2. **Start from an example episode:** `node tools/new-episode.mjs --list-examples` lists them. `golden-spike` (17 s: a blow with a tool, bystanders and a crowd that react, a low sun, sparks and dust) and `town-square` (12.5 s: a library town place with living traffic, a crane move over a before/after change, a change of light under a flash). Finished films built to the 1.2 rules, no voice; they pass framecheck and camcheck as they are. See "Starting from an example episode" below. `Path: example (<name>)`.
3. **Build from the catalog** (`CATALOG.md`): ready places, props and characters chosen for the story; the most freedom and the most note rounds. Follow `SKILL.md` from Step 1. `Path: catalog (<ids>)`.

All three end in the same checks and gates. For a remix, say this to the user before starting: "Your first Short reuses one of our finished worlds and characters, so it looks right from the first preview. You bring the story, the voice and the details. Plan a few evenings."

## What stays and what changes

| stays (ready, approved) | changes (the user's own) |
|---|---|
| a ready world: `sets/portal.js` (night mountain line, tunnel portals), `sets/depot.js` (railway depot by day), `sets/town.js` (small town square by day), `sets/kitchen.js` (sunlit interior) | the story and the script (`org-story`, Gate A) |
| the light state of that world (`moon`, `yard`, `hillrace`, `kitchen`; see each `*_demo.js`) | the voice and the word timeline (`timeline.json`) |
| the rig and the acting library | the costumes: pick from the 12 ready characters (`cast/costumes.js`, `?m=cast/costumes_demo`) and change colours and one trait |
| the camera tools and the final-quality settings | **one** prop or sign that carries the story (a crate, a lever, a lettered board, a lamp…) |
| the post chain and captions | the camera keys (moved to the new words) |

Choose the story so it fits one of the worlds (a railway, a town, a home). `org-story` asks about this when the remix path is chosen.

## Steps (each ends with "you should now see …")

1. **Copy the engine for the episode:** `node tools/new-episode.mjs <slug> --with sets/<world>.js` (the world you chose: `depot`, `town`, `kitchen`; the portal comes with the demo film); render `--stills "1,2.5,4"`. *You should now see the demo frames again, now in your episode folder.*
2. **Story and voice first** (`org-story`): script → Gate A → voice → `timeline.json` copied into `episodes/<slug>/`. *You should now see your own words as captions on the demo frames.*
3. **Look targets, light version** (`look-targets.md`): route A/B/C; 2–3 key frames of the hook in the chosen world with your characters (character images from the look pack attached first), one sheet per changed costume. The gate still applies.
4. **World:** in `film.js` swap the set import for the chosen world (`sets/depot.js`, `sets/town.js`, `sets/kitchen.js` or keep `sets/portal.js`), set its light state, and place the characters at its anchors (read the set's header). *You should now see your characters standing in the world, lit.*
5. **Cast:** pick the closest ready characters; copy each def under a new name and change colours, headwear and one trait to match your design sheets (`characters.md` §3). Render the costume sheet next to `look_pack/char_01_hero.jpg`. *You should now see your cast on one sheet in the house style.*
6. **One prop:** build one story prop as a small module in `props/` in the style of `props/loco.js` (rounded edges, `kit/mat.js` materials, real size) or a lettered board with `kit/letter.js`; a prop the characters hand over or drink from goes in their hands with `give`/`take`/`drink` (`expressions-and-acting.md` §3). *You should now see the prop in the look frame.* **Stop: show the look frame (and a still of the last beat) and wait for notes,** also when the Short is a single shot.
7. **Camera on the words:** move the demo's camera keys to the new word times (`L.T(i)`), keep the push-in in the first second and one continuous camera; move the demo's focus track (`FT` in `film.js`) to your subjects and words, so every shot keeps its depth of field; acting on every sentence (`expressions-and-acting.md`). Animatic at `s=.6`. **Stop: show the animatic and wait for notes** before the final render.
8. **Hook in final quality → Gate B → the rest of the film** as a few shots in the same world, then `org-sound` and `org-publish`.

## Starting from an example episode

1. **Copy the example:** `node tools/new-episode.mjs <slug> --example <name>` puts the example's own files (film, plan, sets, props, cast) and everything they import into `episodes/<slug>/`. Render `--stills "1,5,9"` and run `node tools/framecheck.mjs episodes/<slug>/index.html`. *You should now see the example's frames in your episode folder, and framecheck passes.*
2. **Read the header of its `film.js`:** it lists what the film shows and which rule each part follows. Keep the skeleton: one continuous camera, the focus track, acting on the words, `subjects(t)` and `contacts(t)` for framecheck.
3. **Story and voice first** (`org-story`): your `timeline.json` replaces the example's estimated one. The example's times sit on its own word indexes (`T(17)`, `wJam = T(13)`…); move each to your words.
4. **Replace step by step, a still after each:** the place (another catalog set, or this one dressed for your story), the cast (copy the closest ready character, `characters.md` §3), the props, then the camera keys and the acting on your words. framecheck and camcheck keep passing after each step. **Stop: show the look frame and wait for notes.**
5. From here the steps are the remix's 7–8: animatic stop, the hook in final quality, Gate B, then `org-sound` and `org-publish`.

## What the user should expect

- First look frame: the same quality as the demo, with their characters.
- Typical time: 3–5 evenings for the whole first Short (most of it is story, voice and note rounds).
- Limits of the remix: one world, one prop built new. If the story needs a new place, do it as the second Short with the full order of work (`SKILL.md`).

---

> Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
