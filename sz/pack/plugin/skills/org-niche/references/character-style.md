# Character style bible

**The Outrichguy style has a consistent character construction.** Its characters are part of that style, so the way a figure is **built** is a core design rule; what a channel makes its own is **who the characters are and how they dress**. Never invent a new character system, never change the head shape, never draw limbs as tubes.

## Locked (the same in every channel; the engine's rig draws it this way)

| part | the standard |
|---|---|
| construction | the engine's rig (`cast/figure.js`): a 3D skeleton with fixed limb lengths, redrawn as a drawing every frame (`org-visual` → `references/characters.md`) |
| look | a **flat 2D cartoon puppet with a bold ink outline living in the 3D world**, exactly like `look_pack/char_01_hero.jpg` |
| head | **a round white ball** (warm white, soft lavender shade on the side away from the light, a light rim), big: about 1/3.3 of the figure's height; the same size for every adult |
| face | drawn and always frontal: eyes (round whites with pupils, or dots), bold brows, a simple mouth; big readable expressions |
| body | a rounded **bell or barrel** drawn as a flat graphic shape with the costume painted on it (seams, buttons, belts, aprons, patterns); never a 3D-shaded egg or capsule |
| limbs | **thin dark noodle lines** of fixed length; drawn mittens or gloves with cuffs; drawn boots |
| outline | dark, about 6.5 % of the head width, on the figure only (the world has no outlines) |
| proportions | adults ~1.72 m; differences only by build and posture (at most half a head) |
| light | figures take the scene's key and ambient, cast real shadows, and the head is never brighter than the clouds |

The rig draws these parts the same way for every character; a costume def changes only the free parts below. Do not edit the drawing code of the locked parts in `cast/figure.js`.

## Free (this is how the channel and each character become their own)

| part | choices |
|---|---|
| palette | the channel's costume colours and accent (from the look card), patterns (stripes, dots, check) |
| costume | painted on the body: panels, collars, buttons, zip, tie, belt, apron, pockets, patches, badge; era-correct clothing colours |
| headwear and hair | any hat drawn on the head (knitted cap, peaked cap, beanie, helmet, top hat, nurse's cap…); side hair, curls, a bun, sideburns; hair colour |
| facial hair | none, moustache, sideburns, beard (never covering the mouth) |
| one strong trait | goggles on the hat, a scarf, a pipe, a compass, a curl, soot smears (never covering eyes or mouth) |
| body shape and size | width, profile and limb lengths per character within adult range (a heavy stoker = a big egg, a slim builder = a narrow bell) |
| gloves and boots | mittens or gloves, cuff and boot colours |
| world and signature | the places, the light moods, the end card, the watermark, the signature sound (`brand-kit.md`) |

**Make the channel distinct through its niche, its worlds, its palette and its signature, not by changing the figure.** A rail-history channel and a medical-history channel look different because of their costumes, props and places, while both use the same figure.

## What to write (`brand/characters.md`)

1. The channel's costume palette (hex values from `brand/palette.json`).
2. A cast list per recurring role type in the niche (e.g. surgeon, nurse, porter), each with: the ready def it starts from (any of the 12 in `cast/costumes.js`: `HERO`, `OLD`, `FIREMAN`, `ENGINEER`, `SHOWMAN`, `TYCOON`, `STOKER`, `MAYOR`, `AVIATOR`, `NURSE`, `CAPTAIN`, `GUARD`; a ready character may also be used unchanged), body width, costume colours and pieces, headwear/hair, facial hair, gloves/boots, trait.
3. The rules from "Locked" in one line, so every later session reads them.

Save it as code too: `packs/cast/costumes.js` (a copy of the engine's `cast/costumes.js` with the channel's role defs added to `CAST`); episodes copy it over their `cast/costumes.js`.

## Check (before leaving step 0)

Render the costume sheet of the channel's roles in the engine (`org-visual` → `references/characters.md` §3: `?m=cast/costumes_demo&who=<roles>`, from a scratch copy of the engine with `packs/cast/costumes.js` copied in). Show the user: the sheet next to the example episode's frame (`qc/smoke/`). Ask: "Do these characters fit your stories? Anything about costumes or colours you want different?" Do not ask whether to change the head or body construction; keep the established style consistent.

The ready characters are included assets and may be used as they are or re-dressed. When you change one or make a new hero, change costume, headwear, hair and trait, not the construction.

---

> Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
