# Script

## Openings (first 1–2 sentences): shapes only

| type | shape | invented example (shape only) |
|---|---|---|
| strange deliberate act | role + odd act + drawable object | "A lighthouse keeper switched off his own light on the stormiest night of the year." |
| crime in progress, with a line | the viewer watches the cheat happen | "The inspector stamped the cracked bridge 'safe', and then walked across it himself." |
| system paradox | a known rule and its absurd result | "In this town it was illegal to close a shop on Sunday. So one baker never opened." |
| contrarian claim | the bad thing is actually the good thing | "Getting fired from this factory was the luckiest thing that could happen to you." |
| promise to the viewer | something the viewer can test | "If someone ever hands you a fake coin, there's a way to tell in two seconds." |
| world premise (fiction) | the rule of the world, then the story | "In this city, you pay your rent with hours of sleep." |
| **don't** | a question, "Did you know", a year or "In 19xx" as the first words, "Look at these…" | |

Always: the first sentence contains a drawable object, and frame 0 will show it with the hero.

## Language

- Third person; scenes may run in the present tense. 1–4 short spoken lines in the whole script.
- **No personal names or years in the voice** unless world-famous. Roles instead ("a chemist", "the guard"). Names, year and place go into the description, or into the picture as a sign after the first 3 s.
- **1–2 visible story actions per sentence.** Three actions force shots under a second: split or drop one. (Small reactions such as a glance or a flash are *events*: they belong to the picture and may come every 0.4–0.6 s.)
- The detail the twist depends on gets at least ~1 s of voice.
- Concrete numbers instead of adjectives; at most about five; each gets an object on screen (counter, calendar, map, scale) on its word.
- Write numbers the way they should be spoken ("nineteen sixty-six", "three hundred") in the voice text.
- Emphasis comes from **sentence length, punctuation and pauses**, not from tags or capitals. A short sentence after a long one hits. A full stop is a beat.

## Structure tools (not a fixed skeleton)

- **Two open questions** from the hook ("why?" and "what happens?"), closed one by one, the last in the last sentence.
- **Mockery or threat early**, and once more just before the twist.
- **Dramatic irony:** the viewer knows something a character doesn't.
- **Escalation in steps** and the rule of three ("First one shop… Then the whole street… Then the entire city.").
- **Micro-hooks** in the viewer's voice ("Wait, on purpose?", "But how?", "And here's the strange part.") and a dry joke about every 10 s.
- **The twist** is one short sentence, at roughly 60–80 % of the length in story videos. The picture must not give it away earlier.
- **"You see,"** (the explanation line): right after the hook for the rules of a world, late (≥ 75 %) for a mechanism, or not at all. If it comes early, an open question must remain.
- **Plant and pay off physically:** the rule the trick stands on is planted in the first third as an object you can draw (a map with a red X, a stamped paper, a gauge) and paid off with the same object. **Mute test:** the explanation must be clear from the picture alone.
- **Payoff:** returns to the hook in a word or an image, or is a short aphorism, a reveal of who it really was, or a consequence. It ends on the last word.
- **After the payoff: at most 3–5 s**, only proof and the loop to frame 0. A sentence that repeats the payoff in other words goes out now, at Gate A, not after the picture is built.
- **Plain cause and effect at the end:** the ending says the trick as cause → effect in simple words that already appeared in the story. If the user has to think about what the last line means, rewrite it.
- **Logic test:** ask "could the other side have done the same thing?" If yes, the hook proves nothing: make the act harder before recording the voice.

## `script.md` (template in `templates/script.md`)

Numbered sentences, a Facts section (claim — source URL, second source; what is dramatised and why it does not change the facts), a Voice section (pauses before which sentences, which sentence may be read slower).

## Lint checks (write `tools/lint.py` once, or check by hand)

First word not a year, "In", "Did you know" or a question; the first sentence has a concrete noun; no capitalised personal names or four-digit years in the voice text (allowlist for world-famous names); word count and length at 240 wpm; position of "You see,"; number of micro-hooks; sentences with more than two action verbs; count of numbers; **no square-bracket tags anywhere in the voice text**; seconds from the payoff word to the end (≤ 5). Warnings are fine when deliberate and written in the script.

## Gate A (show, then stop)

- The five answers and the chosen opening with the two rejected ones.
- The numbered script, length at 240 wpm, facts with sources.
- Plant and payoff sentence numbers; the twist position in %; seconds after the payoff.
- Lint result and deliberate exceptions.
- Ask for approval. Expect 2–4 versions; the user may rewrite lines. **Nothing paid happens before Gate A.** On a clear OK write `Gate A: approved (script vN, <date>)` to `STATUS.md`.

---

> Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
