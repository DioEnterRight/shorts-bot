---
name: org-publish
description: Finish and publish an Outrichguy style Short - final render and automatic checks, Gate C, the post layer (watermark, end card), the thumbnail, title, description, tags and pinned comment, the upload package for YouTube Studio, an optional YouTube Data API upload with the user's own Google Cloud project, and the first 48 hours after publishing. Use when a Short is ready for the final render, needs packaging or SEO, or is about to be uploaded.
---

> **Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.**
>
> Channel: @outrichguy | https://outrichguy.com · https://www.youtube.com/@outrichguy

# Publish: final checks → Gate C → package → upload

Output: `out/final.mp4` (1080×1920, 30 fps, H.264 + AAC, −14 LUFS), `out/preview_720p.mp4`, the thumbnail, `UPLOAD.md` with every field filled in, and after publishing a line in `topics.md` and `analytics.csv`.

## Order

1. **Final render and checks** (`references/final-checks.md`): supersampling 2, motion blur, the post layer, loudness, black frames, glitch scan, hook growth, stills, a 2 fps strip watched by you as a viewer.
2. **Gate C:** show the final (or the 720p preview), the caption-free strip from the twist to the end with the question "Do you understand the trick without sound?", and the list of weak spots already fixed. **Wait.** On a clear OK write `Gate C: approved` to `STATUS.md`.
3. **Post layer and thumbnail** (`references/post-layer-and-thumbnail.md`): watermark from 3 s, end card after the last word with the signature sound; thumbnail from a clean frame.
4. **Packaging** (`references/packaging-and-seo.md`): three angles for title + thumbnail text + description; a fact-checking reviewer picks the winner; tags, hashtags, pinned comment, Reels/TikTok caption.
5. **Upload** (`references/upload.md`): default = Claude fills `UPLOAD.md`, the user drags the MP4 into YouTube Studio and pastes the fields; Claude can guide click by click. Optional advanced module: `references/upload-api.md`.
6. **After publishing** (`references/after-publishing.md`): comments, 24 h / 48 h numbers, lessons, packs for reuse.

Policies to keep in mind at every step: `references/policies.md`.

## Never

- Never publish, schedule or change visibility without the user's explicit OK for this video.
- Never accept YouTube or Google terms, or answer account questions, for the user.
- Never claim results. "Results are not guaranteed."
