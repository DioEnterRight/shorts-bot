# Post layer and thumbnail

## Safe zones on a 1080×1920 frame

- The Shorts player on tall phones crops ~60 px from each side: keep marks at least **110 px from the side**.
- The player's top icons reach ~225 px: the watermark's top positions sit at **y ≥ 260 px**.
- The right column of buttons and the bottom title area (from y ~1650) cover the picture: nothing important there.
- **First 3 s: only captions on screen.** No watermark, no title card.

## Post layer in Remotion (`studio/`)

Composition `Post` (1080×1920, 30 fps, duration = film length) with props `{ video, timeline, mark, endText, signature, markFrom: 3 }`:
- `<OffthreadVideo src={video} />` as the base (the engine render with captions).
- **Watermark** (`brand/watermark.png`): fades in over 10 frames at 3.0 s, ~55 % opacity; every ~6 s it moves to another safe corner (top-left → top-right → left above the caption band).
- **End card**: appears in the frame after the last word ends (`T1(last)`), never over the punchline; a short pop or slide; the channel's text and colours (`brand/endcard.md`); stays until the file ends (~1.35 s).
- **Signature sound**: `<Audio>` of `brand/signature.wav` in the end-card frame, at a level that sits clearly above the music tail but below the voice peaks.
- Render: `npx remotion render Post out/final.mp4 --props=props.json --codec h264 --crf 16 --audio-codec aac`. Re-check loudness on the result (the signature adds a little).

Keep the Remotion project small: one `Root.tsx` registering `Post` and `Thumb`, assets in `studio/public/` (copied, not linked, from `brand/` and the episode's `out/`).

## Without Remotion (fallback)

The engine draws the same overlays on its 2D overlay canvas (the film's `layers(t)`; `core/captions.js` draws the captions), and the signature sound is placed by `mix.py` at `T1(last)`. Result is identical in function; Remotion is easier to restyle.

## Thumbnail (9:16, 1080×1920 PNG/JPG)

1. Pick a clean frame from the film **without captions** (render a still with `nocap=1`, `s=2`): the hero and the key object, readable at small size, ideally the most surprising moment that does not give away the twist.
2. At most **4 words** in the thumbnail font: white with a thick dark outline, one word in the accent colour.
3. One marker on the key object (ring or arrow in the accent colour).
4. The channel mark small in a corner.
5. **No text in the bottom 22 %** (covered by the player UI).
6. Remotion composition `Thumb` renders it with `npx remotion still Thumb out/thumb.png --props=…`; fallback: an HTML page rendered with `tools/render.mjs --still`, or ffmpeg `drawtext`.
7. Check at phone size: downscale to 270×480 and to the 120 px feed size; the words must still read.

Make three thumbnail variants (one per packaging angle) and let the reviewer pick (`packaging-and-seo.md`).

---

> Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
