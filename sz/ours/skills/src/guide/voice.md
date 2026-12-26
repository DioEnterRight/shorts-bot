# Voices

`python studio.py voices` lists the free ones, `--samples` makes an mp3 of each online voice. The online voices are Microsoft's and need the internet; for a paid channel read
Microsoft's terms first. The offline voices (Kokoro, Apache 2.0, free for paid work) come with `python setup.py --offline-voice`.

**The buyer's own voice.** They read the approved script, one recording per line, in a quiet room: `work/<video>/my_voice/l1.wav`, `l2.wav` ... (wav, mp3 or m4a, named after the line). Then
`python studio.py voice <video> own`. A voice made elsewhere from their own recordings works the same way. Only their own voice, or one whose owner said yes.

The studio trims, levels and times the voice, then listens to it and compares every word with the script.
<!-- only:hi -->
Hindi is compared by sound, because the listener spells the same word in many ways. A line it could not match is named: the buyer listens to it (or a better listener does: `python -m desk.hear org/ws/episodes/<video> --model large-v3`, 3 GB once). Right: `python studio.py voice <video> --ok l4,l9`.
Wrong: write that word another way, or record that line again.
<!-- /only -->
<!-- only:en -->
A word that was misheard but is right: write it into `org/ws/episodes/<video>/audio/transcript_accept.json` as `[{"script": "...", "heard": "...", "why": "..."}]`; a wrong word: record or speak that
line again.
<!-- /only -->

