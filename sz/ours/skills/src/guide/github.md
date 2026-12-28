<!-- only:free -->
# A video on GitHub, without an AI program on your computer

You write a topic. GitHub's computers and the free models do the rest, over one or more days. You need a browser, nothing else.

## Once
1. **Keys.** Make your free keys: guide/free_keys.md.
2. **Repository.** On https://github.com sign in, click "+", "New repository", choose **Private** (this skill is licensed to you alone, so do not show it to others). Click "Create repository".
   Then "Releases" at the right, "Create a new release", write a tag like `v1`, drag the skill's **zip file** into the box, wait until it is loaded, "Publish release".
3. **Secret.** "Settings", "Secrets and variables", "Actions", "New repository secret": name `FREE_KEYS`, value as in guide/free_keys.md.
4. **Program.** "Code", "Add file", "Create new file". Write as its name `.github/workflows/free-video.yml`. Open the file `github/free-video.yml` of the skill folder on your computer, copy all of it, paste it, "Commit changes".

## Every video
1. "Actions", "Free video", "Run workflow". Write the topic. The other boxes can stay empty. "Run workflow".
2. Wait. Open the run any time: its page says in one line how far it is.
   - `PAUSED`: the free quota of today is used up. It goes on **by itself** every day at about 1:40 PM India time. Do nothing.
   - `TIME OVER`: only this machine's time was over. The next one starts by itself.
   - `STUCK`: one step did not pass its judge after many tries. The line says which. Start it again with the box "again" ticked, or take another topic with "give_up_old".
   - `DONE`: at the bottom of the page is `free-video`: click it, you get final.mp4, thumbnail.png and UPLOAD.md. Uploading is yours.
3. Your "yes" to script, look picture and film is given in advance here, always only after the judge has passed them. You want to see the script first? Make the video on your own computer:
   `python free_run.py --topic "..."` in the studio folder stops and asks you.

An unfinished video is kept for 90 days. One video at a time: a new topic waits until the old one is done. GitHub switches a schedule off when nothing happens in a repository for 60 days; "Enable workflow" brings it back.

## How long it takes, honestly
- **Free models:** one day or several. It depends on your keys and on how often the judge sends something back.
- **Drawing without a graphics card is slow.** GitHub's machines have none. Measured on 28 December 2026 on one test scene (two people in a kitchen) on a computer with 4 processor cores and no graphics card, for a film of 47 seconds
  (1,410 pictures): the rough about 45 minutes, the mid about 1.5 hours and its first seconds in best quality about 3 hours, **the final about 26 hours**. That is about 6 to 7 machines of 5 hours, one after the other; they start by themselves
  and no finished piece is drawn twice. A film with more in the picture takes longer. On GitHub's own machines it is **not measured yet**.
- **Minutes cost.** GitHub gives a private repository only a limited number of free minutes a month (2,000 as far as we know, and its machines for private repositories are smaller, so slower). **A whole final in best quality does not fit into that.**
  Look at your own page "Settings", "Billing" before you start. Without a payment method GitHub stops when the minutes are used up, and the video goes on next month.

## The better way for the drawing: your own computer with a graphics card
Script, voice, camera plan and look picture come from GitHub; the films are then drawn on your computer in a small part of the time.
1. On the page of the last run download `free-video-state`, unzip it: there is `state.tgz` in it.
2. Set the skill up once (step 1 of SKILL.md), go into the studio folder: `python free_run.py --unpack "<where>/state.tgz"`
3. `python free_run.py` goes on. It needs the free models there too, one line before it. Windows: `set FREE_ENDPOINTS=[{"base_url":"https://.../v1","key":"..."}]`, macOS and Linux: `export FREE_ENDPOINTS='[...]'`. The address is the one your
   provider names for "OpenAI compatible" programs.
4. Give the one on GitHub up, so that not both work on it: "Actions", "Free video", the three dots, "Disable workflow".
<!-- /only -->
