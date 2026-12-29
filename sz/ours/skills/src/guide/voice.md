# Voices

`python studio.py voices` lists the free ones, `--samples` makes an mp3 of each online voice. The online voices are Microsoft's and need the internet; for a paid channel read
Microsoft's terms first. The offline voices (Kokoro, Apache 2.0, free for paid work) come with `python setup.py --offline-voice`.

**The buyer's own voice.** They read the approved script, one recording per line, in a quiet room: `work/<video>/my_voice/l1.wav`, `l2.wav` ... (wav, mp3 or m4a, named after the line). Then
`python studio.py voice <video> own`. A voice made elsewhere from their own recordings works the same way. Only their own voice, or one whose owner said yes.

**More people than voices.** One good voice speaks for everybody: `"who"` on a line and `"voices": {"<person>": "<setting>"}` in `lines.json` change its pitch, tone and speed, one setting per person for the
whole film: child, woman, man, young, sharp, old, big, deep, with a number for weaker or stronger (`"old .7"`). A person may also have another free voice, with or without a setting: `"edge:<name>"`,
`"edge:<name> old"`. `man` is for a woman's voice and `woman` for a man's; a man's voice made deeper than `big` gets muddy. A line named by the listener because of its setting: make the number smaller, then `python studio.py voice <video>` again. Every line comes out equally loud.

The studio trims, levels and times the voice, then listens to every line and compares it with the script (Hindi by its sound, English word for word). A line that does not match is named and stays open
until one of these: `python studio.py voice <video> --second` (a better listener, 3 GB once), the buyer listens and says it is right (`--ok l4,l9 --said "<their words>"`), or the word is written another
way and spoken again. The maker never says yes to it.
