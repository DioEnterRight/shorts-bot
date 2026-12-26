---
name: sz-rules-hi
description: Cons & Coins rules gate for every HINDI Segment Zero style Short - use with the pack's sz-* skills whenever a Hindi Segment Zero episode is written, staged, built, checked, rendered or packaged. Same staging and continuity rules as the English sz-rules skill, plus the Hindi channel's language rules (Devanagari-only voice, Roman Hinglish screen text, Hindi pace and transcript check), all checked by sz/ours/tools/sz_rules.py with lines.json "lang": "hi".
---

# sz-rules-hi: every Segment Zero rule, checked, for every Hindi video

This is the Hindi skill; `sz-rules` is the English one. They share the gate (`sz/ours/tools/sz_rules.py`) and the staging
rules (`sz/ours/CONTINUITY.md`), and differ in the language rules below. Keep them separate: a Hindi rule goes here, an
English rule goes into `sz-rules`, a staging rule into `CONTINUITY.md` (both use it).

1. `lines.json` top level: `"lang": "hi"`. Voice text in Devanagari only: no Latin letters, no ₹, no decimals; English
   loanwords as said (मशीन, सप्लाई), amounts as said (48000 रुपये) (channels/hindi rule 2: Hindi TTS spells Latin letter by letter).
2. First words: never a year ("सन् 1963 में"), "क्या आप जानते हैं" or a question. No years in the voice (a sign or the description).
3. Pace 160–185 words a minute (the Hindi channel's 2.78–2.97 words/s; English is 230–250).
4. Screen text is Roman Hinglish only: every word of `timeline.json` carries `roman`; the captions show the Roman words with
   the voice, word by word (channels/hindi rules 1 and 3).
5. Transcript check: `sz_rules.py <ep> transcribe` uses the multilingual Whisper model with language `hi` (an `.en` model is
   never used for Hindi). Accepted ASR differences go in `audio/transcript_accept.json`, each with a why.
6. Everything else is the English skill's steps 1–5 (`.claude/skills/sz-rules/SKILL.md`): the camera goes with the action and people
   stand spread through the place (a goal, never a duty: `lib/camera_ride.js`), one rough, one mid, one final, shows, plant and payoff, the needs
   list, `lib/staging.js` (`track` with grip `'sides'` or `'handle'`, `sitOn`, `doorGate`; For every hand that holds or touches something: no clipping into it, no gap, grip like a real person.), `--upto <stage>` before showing anything,
   the hook and Gate B first, then the full film, Gate C and publish (title and description in Roman Hinglish).
7. Words and shape: the Hindi block of `sz/ours/RULES_PACKET.md` ("HOW PEOPLE TALK", "STORY SHAPE desi_jugaad"). Two whole scripts in that
   shape: `sz/ours/examples/hi_kahani.json`. To use it: `python -m pipeline.variety plan <ep> --lang hi --structure desi_jugaad` before the
   script; then `python -m pipeline.variety gate <ep>` counts its lines, words, silences and sums, and the judge asks about hook, idea and joke.
8. The bot's prompt gets the same rules as text: `pipeline/sz_gate.rules_packet("hi")`.

Open (2026-12-13): the pack's caption layer burns `timeline.json` `w`; a Hindi episode needs it to show `roman` instead.
That switch is an episode-side change in the copied caption module, not in `sz/pack`.
