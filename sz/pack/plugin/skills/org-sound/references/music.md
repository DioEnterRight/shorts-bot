# Music

## Finding candidates (Epidemic connector)

- Search with a small page size (about 4 results per search; results are long) using the tone in `CHANNEL.md` and the episode's mood ("tense investigative pulse", "playful pizzicato mischief", "epic slow build"). Use "similar to" from a track the user liked.
- Keep the channel's musical identity consistent across a series (same families of tracks, not the same track).
- Previews need no download and no question. Pick 5–8 candidates.
- After the one download question: download MP3 (full) and, for the chosen track, stems (drums, bass, instruments) if the plan allows. The tool returns a signed URL: `curl -L -o audio/music/<name>.mp3 "<url>"` immediately (links expire). If it says "retry later", wait the given seconds.
- **Manual fallback:** YouTube Audio Library (note each track's licence and attribution line in `KIT.md`).

## Measuring (`tools/music.py`, write once per workspace)

```
python tools/music.py measure audio/music/*.mp3 --key <T(key word)> --last <end of the last word>
```
For each file: tempo, beat grid and downbeats, windows of full energy, quiet holes, the main hits and the main final hit. Prints `music_start` for the hook (`downbeat_time_in_track − T(key word)`) and candidate starts of section B. Write the table and the choice into `audio/KIT.md` §1. (Use `librosa` if installed, else onset envelope + autocorrelation with numpy/scipy.)

## Sync rules

- Music starts in a **full section**, not a quiet intro, at tempo 1.0.
- **A strong downbeat lands on the hook's key word.**
- Under a quiet story moment ("Nobody said a word.") the music dips 10–11 dB and returns fully on the next blow.
- Under the twist: a **hole of ~1.4 s at −18 dB** from the end of the sentence before the twist to the first word of the explanation, filled by a riser whose peak lands where the new section starts. A long hole can be split: −18 dB under the twist line, −11 dB in the quiet moment after it.
- **The track's final hit lands on the last word** (on the *end* of a quiet last word, not its start). Build the bed from two sections: A from the downbeat; B starting at `B0 = final_hit − (T_last − T_B)`. Or fit the tempo by ±3 % so a whole number of bars spans the first hit to the last word.
- If the track is shorter than the film from the chosen start: shift the start back by whole bars so the final hit still lands where it should.
- The picture continues ~1.35 s after the last word under the end card; the music tail and the signature sound live there.

## Level

- Music **13–15 LU below the voice** overall. Start at −16 dB and read the measured level after the first mix: loud masters need much lower settings (a −7.5 LUFS track needed about −20.5 dB).
- In the hook the music may come up by ~2 dB.
- Duck under the voice by at most 3 dB.

---

> Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
