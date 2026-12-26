# Upload (default: the user drags, Claude fills)

The default path needs no Google Cloud project and works for every channel:

1. Claude completes `UPLOAD.md`: file path, title, description, tags, hashtags, thumbnail path, category, language, audience ("not made for kids" unless it truly is), altered/synthetic content answer, related video, pinned comment, schedule proposal.
2. The user opens **YouTube Studio → Create → Upload videos** and drags `out/final.mp4` in.
3. The user pastes each field from `UPLOAD.md` (Claude can show them one by one, in the order Studio asks).
4. Thumbnail: on mobile Shorts thumbnails are picked in the YouTube app or from a frame; in Studio on desktop the custom thumbnail option appears for eligible Shorts. If it is not offered, the user picks the best frame in the app; note it in `UPLOAD.md`.
5. **Visibility and schedule:** the user decides. Default slot when the audience is mostly in the US: around 15:00 New York time; otherwise use Studio's "When your viewers are on YouTube" and store the slot in `CHANNEL.md`.
6. Related video: the channel's strongest long video, if any.
7. After publishing: the user tells Claude the video id; Claude sets `published <id>` in `topics.md` and adds a row to `analytics.csv`.

Claude may guide the user click by click in their browser if they want, but the user clicks Publish/Schedule. Browser automation should not upload the video file itself (large files and Studio's upload flow are unreliable that way).

## Altered or synthetic content

Answer YouTube's disclosure question honestly by its current rules. A stylised cartoon world is normally not "realistic", but check the rules for anything that could be mistaken for real footage of real people or events. The voice is AI-generated; follow the current rules on synthetic voices too. When unsure, tell the user what the rule says and let them decide.

## `UPLOAD.md`

Template in `templates/UPLOAD.md`.

---

> Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
