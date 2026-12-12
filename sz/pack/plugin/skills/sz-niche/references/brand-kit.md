# Brand and design kit

All files go to `brand/`. Draw in code (SVG, canvas, three.js) first: it is free, editable and consistent. Use paid image tools only with an estimate and a yes, and never as the only source of a file the channel depends on.

## 1. Name

- 8–12 ideas from three angles: the niche word ("Rail Files"), the promise ("The Clever Reason"), an invented word that is easy to say and spell.
- Check for each: easy to say aloud, no clash with a big existing channel or brand found in a web search, not a copy of the user's competitors.
- **The user checks handle and domain availability themselves** (YouTube, Instagram, TikTok, .com) and picks.

## 2. Tagline and format promise

One sentence a viewer could repeat: "True stories where the strange choice was the smart one." Write 3 options. The promise goes into the channel description and the banner.

## 3. Palette and look card

- **Palette:** 2–3 saturated main colours that contrast (a colour pair + an accent), plus a warm light colour and a cool shadow colour, for costumes and the channel's places. Store hex values in `brand/palette.json`. The base light and grade come from the engine's light states (`sz-visual`); the palette colours the world and costumes inside them.
- **Look card** (one page, `brand/look_card.md` + a sheet image): for the channel's typical places, the colour pair and accent per mood (day, golden hour, night, interior), the graphic shape of light per mood (a hard sun band through a window, a lamp cone, warm windows against a blue night), 3 big props in character scale, and 2–3 compositions in 9:16 with the character at 30–55 % of the frame height.
- The look card is the brief for every world the channel builds. `sz-visual` → `references/light-and-grade.md` turns it into numbers.

## 4. Type and captions

- Caption font: a heavy, free (OFL) sans with good digits, e.g. Montserrat ExtraBold, Inter Black, Archivo Black, Barlow Condensed ExtraBold. Download from Google Fonts into `brand/fonts/` (keep the OFL licence file). One font for captions, one (may be the same) for thumbnails.
- Caption style: 1–2 words, white with a thin dark outline and a soft shadow, centred at 69 % of the height, letter height ~3 % of the height, no colour, no emoji. A channel may change size or font but keep captions inside the 62–76 % band.

## 5. Logo, avatar, banner, watermark

- **Mark:** a simple symbol that reads at 48 px (the avatar size in comments). Draw it as SVG. Test at 48, 98 and 800 px.
- **Avatar:** the mark on the channel colour, 800×800 PNG, safe inside a circle.
- **Banner:** 2560×1440 PNG with everything important inside the centre 1546×423 safe area (name + promise).
- **Watermark:** a small version of the mark + name, used from 3 s in the video (never in the first 3 s), ~55 % opacity, at least 110 px from the side and 260 px from the top of a 1080×1920 frame.
- Export from a small HTML/SVG page rendered with the test-render tooling or Remotion (`sz-publish`).

## 6. End card and signature sound

- **End card:** appears in the frame after the last word ends, never over the punchline; the picture continues ~1.35 s under it. Text: the channel's own ("Follow for the next one", "Subscribe for more"), in the channel colours, with one small motion (a pop or a slide). Design it here; it is built in `sz-publish`.
- **Signature sound:** one short sound (bell, chime, sting, 0.5–1.5 s) the user **owns or has licensed**, the same file in every video. Options: record it (a real bell, a glass), license it from the user's music library, or commission it. Never take it from another channel. Store as `brand/signature.wav` with a line in `CHANNEL.md` on its licence.

## 7. Thumbnail template

9:16, a clean frame from the film without captions, at most 4 words in the thumbnail font (white with a thick dark outline, one word in the accent colour), one marker on the key object (a ring or arrow in the accent colour), the small channel mark; no text in the bottom 22 %. Build the template in `sz-publish` (Remotion or engine) and keep a reference image here.

## 8. Narrator

1. Pick 6–8 candidate voices from the ElevenLabs voice list (free) that fit the niche: clear, warm or dry, not the most common stock narrator. Show names and descriptions.
2. Write one hook line from a real candidate topic.
3. **Estimate** the cost of generating that line in 2–3 voices with one take each, say it, wait for yes.
4. Generate (plain text, no tags), download, play them for the user (or let them open the files). The user picks.
5. Store in `CHANNEL.md`: voice name, voice id (only from the voice list), model, target 240 words per minute. One narrator, same voice in every video.

Manual fallback: the user previews voices on the ElevenLabs site and tells you the name; you look up its id in the voice list.

## 9. Kit check before leaving step 0

`brand/` has: `interview.md`, `niche_research.md`, `palette.json`, `look_card.md` (+ sheet), `fonts/`, `mark.svg`, `avatar.png`, `banner.png`, `watermark.png`, `endcard.md` (design), `signature.wav` (or a dated note that it is pending), `characters.md` (style bible) + a rig sheet, `voice_tests/`. `CHANNEL.md` and `topics.md` are complete.
