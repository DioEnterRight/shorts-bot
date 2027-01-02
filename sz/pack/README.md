# Outrichguy | ORG private edition: install in 5 minutes

Original creator: **Outrichguy (ORG)** · Contact: outrichguy@gmail.com

Channel **[@outrichguy](https://www.youtube.com/@outrichguy)** · [Outrichguy.com](https://outrichguy.com)

Read [LICENSE.txt](LICENSE.txt) before installing. Keep all skill files private. Only finished videos cleared for release may be shared.

A private skill pack for **Claude Code** that guides you, step by step, from an empty folder to a finished faceless story Short: a true story with a twist, an AI narrator, a stylised 3D world written in code, captions, music and dense sound, 1080×1920.

## What you need

- **Claude Code** (the `claude` command in a terminal, or the **Code** tab of the Claude desktop app). A Claude **Max** plan is recommended; **Pro** works with a lighter result.
- **macOS 15 or newer**, or **Windows 10/11** (64-bit).
- About 20 GB free disk space. The pack installs the free tools for you (Node.js, ffmpeg, Python, Chrome, three.js) and the engine, with your OK at every step. A Mac with Apple silicon or a PC with a dedicated GPU renders fastest.
- Optional, your own accounts: ElevenLabs (voice and images) and Epidemic Sound (music and sound effects). You can start without them.

## Install (recommended: as a local plugin)

1. Unzip the download. Move the folder `outrichguy-style` somewhere permanent, for example your Documents folder (not Downloads, which you may clean up).
2. Open Claude Code and type (use the real path of the folder; drag the folder into the terminal to paste its path):
   ```
   /plugin marketplace add /path/to/outrichguy-style
   ```
3. Then install the plugin:
   ```
   /plugin install outrichguy-style@outrichguy-style
   ```
4. Restart Claude Code (or start a new session).

## Start

Create an empty folder for your channel (e.g. `Documents/my-channel`), open it in Claude Code, and type:

```
/org-start
```
(Claude Code may show it as `outrichguy-style:org-start`.) You can also just say: *"I want to make Shorts in the Outrichguy style."*

Claude checks where you are and leads you through: **setup → niche and brand → story and voice → picture → sound → publish**.

**The production engine is included.** Setup installs into your channel folder the bundled three.js production engine: renderer, light and colour grade, the character rig with its acting library, 12 ready characters and 4 ready worlds (a night mountain line, a railway depot, a small town, a sunlit kitchen) you can use in your videos as they are, camera tools, captions and an example episode. Within the first 15 minutes after the install you render a finished 4.6-second shot in the style on your own computer, and every episode is built on that engine. Your first Short starts from that demo (a ready world, ready characters re-dressed, your own story), from one of the two finished example episodes, or from the catalog of ready places, props and characters: you choose.

**A library of ready assets (new in 1.2).** 94 more ready places, props and character packs come with the engine, each with a preview image and a line on when to use it: castles, tunnels and vault doors, a newsroom and a printing hall, a glass headquarters and a data centre, snowy railway valleys, a desert cave and test range, a flooded polder, a town crossroads, the open sea and a harbour, a winter front, tanks, ships, planes, locomotives and road vehicles, plus 75 more characters, a library of 76 materials and about 50 named skies. Claude reads the catalog (`plugin/skills/org-visual/CATALOG.md`) when you choose topics and when it plans every shot, so a story that fits a ready place is faster to make and looks finished from the first still. The included assets can be used as they are or adapted in your video projects.

**Closer to our standard on the first try (new in 1.2).** Ready actions for blows with a tool and for reactions (also for a whole crowd), a big hero hammer, impact sparks and dust, and three ways to change place without a cut. Before you see any preview, Claude reviews it the way we review our own films, with the list of typical notes, fixes what it finds (up to 3 rounds) and tells you what it checked. Short example episodes with no voice show the standard in finished films you can open, render and change: `node tools/new-episode.mjs my-film --example golden-spike`.

In the picture step, **step 1 is the references**: images of what your shots, characters and places should look like, made with Google's Nano Banana (by hand in the free Gemini app, or automatically with your own Gemini API key, the only fully automatic way). Everything is then built to match them. **Without them you won't get this look.** A pack of 31 style images is included to start from. If you make the references with ElevenLabs instead: its connector can't open files on your computer, so once per channel you drag 4 style images into ElevenLabs (2 minutes; Claude shows you how), and Claude reuses them from then on. Claude asks for your budget for each video before the first estimate, plans within it, stops for your approval at three gates, and always tells you the cost before anything paid. In the picture you see a still first, then a rough animatic, then the final, with a stop for your notes after each.

## A living pack

This is a living pack. I'll keep adding to it: more ready characters and worlds, more assets, and more guides, so every new Short gets faster to make. Updates within version 1.x are free for you, and you'll get an email each time something new is ready.

## Fallback install (if `/plugin` is not available)

Copy the seven folders from `outrichguy-style/plugin/skills/` into your personal skills folder:
- macOS: `~/.claude/skills/`
- Windows: `C:\Users\<you>\.claude\skills\`

so that you have, for example, `~/.claude/skills/org-start/SKILL.md`. Restart Claude Code and type `/org-start`.

## Updates (from 1.1.0 or later: about 5 minutes, no starting over)

What changed in each version: `CHANGELOG.md`.

An update only adds new things. The engine you installed stays, and your channel folder, setup and episodes keep working exactly as they are: an episode you already started renders the same frames after the update.

1. Obtain the authorized private edition update, unzip it, and replace your old `outrichguy-style` folder with the new one (same place as before).
2. In Claude Code, type `/plugin marketplace update outrichguy-style`.
3. Type `/plugin manage`, select **outrichguy-style** and choose **Update now**. (No "Update now"? Type `/plugin uninstall outrichguy-style@outrichguy-style`, then `/plugin install outrichguy-style@outrichguy-style`.)
4. Type `/reload-plugins`, or start a new session.
5. Open your channel folder and tell Claude: **"Add the new extras from org-setup."** It takes a few seconds. Nothing is reinstalled (no Node, Chrome or engine install), and files you changed yourself are kept.

If you used the fallback install, replace steps 2–4 with: copy the seven folders from `plugin/skills/` into `~/.claude/skills/` again, replacing the old ones, and restart Claude Code. Then do step 5.

## Good to know

- **Your channel, your look.** The pack teaches the method; your niche, palette and stories are your own. The included ready characters, worlds and props can be used as they are or adapted in your videos. Never copy other channels' videos, topics or looks.
- **No keys in chat.** Connectors sign in through their own windows. Never paste an API key or password into the chat.
- **Results are not guaranteed.** Views and income depend on your niche, topics, timing and the platform.
- Channel: @outrichguy | https://outrichguy.com

---

> Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
