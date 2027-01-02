# Voice through the ElevenLabs connector

One narrator per channel (`CHANNEL.md` → Narrator). One take of the whole script keeps the tone consistent.

## Rule: plain text, no tags

Send the script as **plain text without any delivery or audio tags** (`[shouting]`, `[whispers]`, `[quietly]`, `[sternly]` …), even if the model supports them. In real production every tagged take failed: a shouting tag turned the narrator into a screamer, quiet tags pulled down the delivery of the **whole** read, and a "quietly" tag swallowed the last word, which a 0.998 transcript score did not catch. The plain-text take was approved. Steer delivery with punctuation, sentence length and the pauses added later.

## Steps

1. **`lines.json`** (by hand, from the approved script): `[{ "id": "l1", "text": "<sentence exactly as in the script>" }, …]`, one item per numbered sentence. This is the reference for the transcript check and the captions.
2. **TTS text:** the same sentences joined with single spaces; numbers spelled the way they should be spoken; no tags, no SSML.
3. **Voice id:** only from the connector's voice list (or the id stored in `CHANNEL.md`, which came from that list). Never from memory.
4. **Estimate:** the episode's `Budget cap:` is in `STATUS.md` (ask for it first if not: `org-story` step 5). Call the speech tool with the estimate option (model as in `CHANNEL.md`, one generation). Tell the user the credits and, if known, the money, and what stays of the cap for the images. Wait for a clear yes.
5. **Generate one take:** set the number of generations to **1** for a full script (the connector may default to 2, which doubles the cost; use 2 only if the user wants to choose between takes). The call returns at once with ids; **poll the run status** until it completes or fails. **Never call generate again to retry**: it starts and charges a second generation.
6. **Download** the take's audio URL from the run status with `curl -L -o episodes/<slug>/audio/vo/take_v1.mp3 "<url>"`. If no URL is exposed, give the user the canvas link the tool returned and ask them to download the take into that path.
7. **Voice test before picture:** build `audio/vo_test.wav` in film tempo with the pauses (`references/timeline.md`) and let the user listen to it as a file. A rejected voice costs a retake; a rejected film costs a render too.
8. **Check level per sentence** (`references/timeline.md` §checks): a sentence 6 dB under the rest, or breathy and weak, is a suspected whisper; fix with gain or a pickup.

## Pickups (one or two sentences wrong)

1. Ask the user (a pickup costs money; give the estimate).
2. Generate a short take: the sentence before + the wrong sentence + the sentence after, same voice and model, plain text.
3. Match tempo using the shared sentence (the new take is often a few % slower or faster), match loudness by RMS on the shared sentences.
4. Splice in the silence between sentences with 10 ms fades; rebuild the timeline; rerun the check.
Because every camera key and sound is written by word index, the picture follows the new timing automatically. A real example of the saving: a new ending as a pickup cost about a quarter of a full retake and left the approved hook untouched.

## Manual fallback (not recommended)

The user generates the same plain text with the same voice and model on the ElevenLabs website and saves the MP3 as `audio/vo/take_v1.mp3`. Everything after step 6 is the same.

> **Full quality:** one full take in plain text, a voice test file in film tempo, transcript check ≥ 0.99 with every difference read, level per sentence, pickups instead of retakes.
> **Cheaper path:** skip the voice test and the level check; listen once to the final timeline.
> **You lose:** a voice problem is found after the picture is built, when fixing it costs a render too.

---

> Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
