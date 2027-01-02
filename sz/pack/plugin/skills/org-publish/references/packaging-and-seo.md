# Packaging and SEO

Packaging is a large part of the click-through rate. Write **three proposals**, each from a different angle:
- **the object** ("The Map That Saved a Town"),
- **the person** ("The Baker Who Never Opened"),
- **the paradox** ("Why a Sunday Law Made Him Rich").

Each proposal = title + thumbnail words + description.

## Title

- Short and concrete: about 40–60 characters; the key words in the first ~40 (titles truncate on phones).
- Shapes: "The [thing] That…", "The [person] Who…", "Why [rule] Made [absurd result]", "Why Do [objects] Have [odd feature]?".
- No clickbait the video does not pay off. No ALL CAPS words except one short acronym if needed. No emoji unless the channel uses them consistently.
- Check search interest with YouTube search autocomplete (and a keyword tool if the user has one). The title should contain the phrase a real person would type, if one exists.
- Not identical to any existing popular Short's title.

## Description

1. Two sentences of the story without the twist.
2. The real names, year and place (kept out of the voice).
3. Facts with sources (from `script.md`), and one line on what is dramatised.
4. One line about the channel (the format promise).
5. 3 hashtags (the first one shows above the title): e.g. `#history #engineering #shorts` adapted to the niche.

## Tags

8–10 tags: the target phrase, 2–3 variants, the field, the object, the place/era. Tags matter little; do not stuff them.

## Pinned comment

A question that invites opinions about the dilemma in the story ("Would you have switched the light off?"). Not "like and subscribe".

## Reels / TikTok caption (if the user cross-posts)

First line = the hook in words + the keyword; 3–5 hashtags; no YouTube-specific calls to action; check the end card text fits the platform.

## Reviewer

If the user allows a subagent: give it the three proposals and the script's facts only; it checks every factual claim in the titles and descriptions against the sources and returns the winner with a reason. Otherwise decide yourself and say why. The user has the final word.

## Lint (write `tools/title_check.py` once, or by hand)

Length per title; the key phrase within the first 40 characters; no duplicate wording between title and thumbnail text (they should add to each other, not repeat); no vague words ("amazing", "insane", "you won't believe"); no claim the video does not show.

Write the winner and the alternatives into `UPLOAD.md` (template in `templates/UPLOAD.md`).

> **Full quality:** three angles, a fact-checking reviewer, search data for the title.
> **Cheaper path:** one title, one thumbnail, the description from the script's facts.
> **You lose:** the packaging is less tested.

---

> Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
