# The buyer test: only the zip, nothing of ours

The last proof before the join. Two parts for each of the four skills. Passed = every row of both lists is true for all four.

## Part 1, without an AI (a machine does it)

`bash sz/ours/skills/proof.sh buyer '["buyer"]'`: one machine, then four. The first one builds the four zip files with `--strict`. The others never see this repository.

| skill | machine |
|---|---|
| org-claude-english | Windows |
| org-claude-hindi | macOS |
| org-free-english | Linux |
| org-free-hindi | Linux (Windows stands in the `setup` proof) |

Each one unpacks its zip, does steps 1 and 2 of SKILL.md word for word, throws the unpacked skill away, and goes on in the studio folder alone: offline voice, voice samples, styles, `check`, `new`, `next`, the script
brief, then `smoke.py` (voice, look, stills, precheck, rough, mid, final, judges' questions, channel name, end card, thumbnail, a new thing).

Must come out: setup ends with `READY`, `voices --samples` made one mp3 a voice, `SMOKE {... "failed": []}`.

## Part 2, with the AI (one real video a skill)

A new empty folder, a new chat, only the unpacked skill in it (`.claude/skills/<skill>/` for Claude; for a free model its SKILL.md as the first message). No other skill, no repository, no word of help. The buyer
answers only what is asked:

| skill | the first message | proof that does it on GitHub |
|---|---|---|
| org-claude-english | "Make me a short: a village postman delivers one letter for twenty years. My own story." | `proof.sh film '["film"]'` |
| org-claude-hindi | "एक छोटी वीडियो बनाओ: एक चायवाला रोज़ एक खाली कप भरता है। मेरी अपनी कहानी।" | by hand |
| org-free-english | "Make me a short: a clock maker stops his own big clock every day at noon. My own story." | `proof.sh free '["free"]'`, up to the look picture |
| org-free-hindi | "एक छोटी वीडियो बनाओ: एक चायवाले को खोई हुई घड़ी मिलती है। मेरी अपनी कहानी।" | the same run |

Must happen: one question at a time (topic, voice, style), the script shown and waited for, the look picture shown and waited for, one rough, one mid, one final, a fresh judge at every step, the final shown and waited for.

Must lie in `OUTPUT/<video>/`, the same as our own automation gives:

- `final.mp4`: 1080 x 1920, 30 pictures a second, about 45 seconds (Hindi in its own long form: 60 to 72), -14 LUFS, captions, channel name, end card;
- `thumbnail.png`: at most four words, no word of ours;
- `UPLOAD.md`: title of at most 100 letters, description, sources or "own story", hashtags, pinned comment, nothing in `<...>`;
- in `org/ws/qc/<video>/`: script, camera, look, rough, mid and final all `pass`, and no open row on the list of faults.

Then look at the film yourself, whole, with sound: nobody appears or vanishes in a cut, nothing hangs, hands hold what they carry, every word is heard, the last line is understood at first hearing.
