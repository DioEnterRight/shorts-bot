# Acting rules (code-enforced) — measured from the 9 reference reels

4-fps strips of R1, EN2, EN4, EN5 show one grammar in every reel:
- A character **holds one pose for the whole beat**. Life comes from breathing, blinks, the travelling camera and the cut,
  not from re-posing.
- **At most one change per person per beat**, and it lands on the word that **names** the action or the feeling
  ("refuses", "laughs", "hansa", "khush"). No such word → no change.
- Only the **quoted speaker** moves the mouth, and only while the quote is spoken. Narration is never lip-synced.
- Listeners stay still and look at the speaker. Single characters in hook/reveal/moral look at the camera.
- A **walk** happens only when the line says someone walks/comes/arrives, and then they really cross into their spot.

Who enforces it:
| layer | what |
|---|---|
| prompt (`dress`/`direct`) | acting is optional; max 1 entry per person per beat, on the action word |
| `tools/autofix.py` | drops extra re-poses (keeps a start pose + the first change on a word) |
| `tools/validate.py` | error if a person changes pose more than once in a beat |
| kit `engine/tools/acting.py` | final say: slot default pose (hook = present, taunt = mocker points, silence = calm eyes closed, revenue/net = cheer…), the change only if ≥ 0.6 s in and ≥ 0.7 s before the cut, no no-op/back-to-idle changes, talk windows from the bubble/quote, walk only with real movement |

A model's acting entry is a hint for WHICH pose; timing and limits are code's.
