# Connectors: ElevenLabs and Epidemic Sound

There are two routes. The user signs in, accepts terms and pays in the provider's own windows; Claude never asks for, sees or types a key.

- **Claude app / claude.ai route:** **Settings → Connectors**. A connector added there also appears in Claude Code when the user is signed in to Claude Code with the same account (check with `/mcp`; tools appear as `mcp__…`). Simplest; for Epidemic it lacks the voiceover tools (not needed by this pack).
- **Claude Code route** (`claude mcp add`): needed when the app route does not show the tools in Claude Code, or for the full Epidemic tool set. Commands below. Check with `claude mcp list` (should say Connected) and `/mcp` inside Claude Code.

Both routes are to be confirmed on a fresh account during testing; if one does not show the tools, use the other.

## ElevenLabs (voice, transcription with word times, images)

There are two versions:
| | restricted (directory) version | **full custom connector** (recommended) |
|---|---|---|
| how it is added | Settings → Connectors → browse → ElevenLabs | Settings → Connectors → **Add custom connector** → URL `https://api.elevenlabs.io/v1/mcp` |
| voice, voice list, transcription | yes | yes |
| images (look targets), music, video | **no** | yes |

**Detect which one is connected (free calls only):**
- List its tools. Tool descriptions of the restricted one say it covers voice and speech and refuses image, video and music nodes, and point to the full connector URL.
- Ask it for the node types or guides it offers (a listing call, no credits): the full one lists image models; the restricted one does not.
- If only the restricted one is present and the user wants images through ElevenLabs: tell them to add the full custom connector with the URL above (they may keep or remove the old one; with both connected, use the full one for everything).

**Claude Code route for the full connector:**
```bash
claude mcp add --transport http elevenlabs https://api.elevenlabs.io/v1/mcp
```
then, inside Claude Code, `/mcp` → `elevenlabs` → sign in with ElevenLabs in the browser window (OAuth; no key). Claude may run the `claude mcp add` line after the user's OK; the sign-in is the user's.

**Test call:** list voices (free). Show 5 voices with name and a one-line description. Do not generate speech in setup.

Note: the restricted directory version still does voice **and** transcription with word times; only images (and music, video) need the full one. Image generation through ElevenLabs may also depend on the user's ElevenLabs plan; if it is refused, use another image route (below) or the manual fallback.

**Cost rules for later steps:** every generating tool has an estimate option; call it first, tell the user the credits (and money if known from their plan), wait for yes. Never call a generating tool again to "retry": it charges again. Check the run status instead.

**Plan:** the user needs an ElevenLabs plan that allows commercial use of generated voice for a monetised channel (check the current plan page; free plans usually do not).

## Epidemic Sound (music, stems, sound effects)

- Added from Settings → Connectors (Epidemic Sound). The user signs in with their own Epidemic account. **It needs the user's own paid plan.**
- **Safelist the channels:** in the Epidemic account the user connects each YouTube channel (and other platforms) they publish on, so Content ID claims clear automatically. Check what their plan covers (number of channels per platform, monetised use, ads or client work are usually not covered).
- **Test call:** search 4 music tracks for a mood ("tense, mysterious, cinematic") and 2 sound effects ("wooden door slam"). Searches and previews are free and need no question. Downloads happen later, after one question per episode (`org-sound`).
- Downloads return a signed URL: fetch it with `curl -L -o <file> "<url>"` into the episode's `audio/` folder.

**Claude Code route** (Claude Code has no sign-in window for this server yet; it uses a personal key that never enters the chat):
1. The **user** creates an MCP Server API key in their Epidemic account: Account → API keys (valid one year).
2. The **user** adds this line to their shell profile in their own editor (macOS `~/.zshrc` or `~/.zprofile`; Windows: a user environment variable named `EPIDEMIC_SOUND_MCP_API_KEY` in Settings → System → About → Advanced system settings → Environment Variables), then opens a new terminal:
   ```bash
   export EPIDEMIC_SOUND_MCP_API_KEY="<the key>"
   ```
   Claude never reads, prints or echoes this variable.
3. Claude (after the user's OK) adds the server; the single quotes keep the variable unexpanded, so the key is never written into the config:
   ```bash
   claude mcp add -s user --transport http epidemic-sound https://www.epidemicsound.com/a/mcp-service/mcp \
     --header 'Authorization: Bearer ${EPIDEMIC_SOUND_MCP_API_KEY}'
   ```
4. `claude mcp list` → `epidemic-sound` Connected; restart Claude Code. Remove with `claude mcp remove epidemic-sound -s user`.

## Images for look targets: Nano Banana (Google), the default

Look targets are Step 1 of the visual work (`org-visual` → `references/look-targets.md`). Three routes; ask which one the user wants and store it in `CHANNEL.md` → Setup → Images:
- **A, by hand (default, no key):** the user generates in Google's Nano Banana in the **Gemini app** (gemini.google.com → Images) or **Google AI Studio** (aistudio.google.com), with prompts Claude writes, and drops the files into the episode. Free with usage limits (refresh every 5 hours, weekly cap); Google AI plans raise them. Nothing to install.
- **B, Gemini API (automatic):** the user creates a key at aistudio.google.com/apikey, enables billing (image output has no free tier; prepay from $5), and adds `export GEMINI_API_KEY="<the key>"` to their own shell profile in their own editor (Windows: a user environment variable), then opens a new terminal. Claude never sees the key. Test without spending: `node tools/nb.mjs --estimate 1` (prints the price; no call). Price with Nano Banana 2.1: ~$0.034 at 1K, ~$0.050 at 2K per image (checked 2026-11-29).
- **C, ElevenLabs images (full connector) or the user's own tool.** Say it up front: the connector can't read files on the user's computer, so once per channel the user drags 4 style images from `look_pack/` into ElevenLabs (2 minutes; after that they are reused from the ElevenLabs library in every episode). Without that upload there is an official no-upload path (a text-only cast sheet approved against `char_01_hero`, attached to every later image). Both: `org-visual` → `references/look-targets.md` §1b.
- **Recommend B** to anyone who will make more than one episode: it is the only fully automatic route (Claude attaches the style images from disk itself).

Generated images: Google does not claim ownership of outputs; using them as look targets for the user's own videos is the intended use (they are never footage). Facts checked 2026-11-29.

## Other image connectors

If the user already has another image-generation connector that accepts reference images, it can replace ElevenLabs images. Same rules: estimate first, never retry by re-calling, files into `refs/`.

## Manual fallbacks (not recommended)

Write the chosen fallback into `CHANNEL.md` and say why it is worse: every file is downloaded and named by hand, there is no estimate step to protect the budget, and it is easier to put a wrong or unlicensed file into a video.

| need | manual fallback | where files go |
|---|---|---|
| voice | ElevenLabs website: same voice, model and plain text; download MP3 | `episodes/<slug>/audio/vo/take_v1.mp3` |
| word times | local Whisper (`mlx-whisper` / `faster-whisper`) | `timeline.json` via the voice tool |
| images | any image tool that accepts reference images; export PNG/JPG | `episodes/<slug>/refs/` with `REVIEW.md` |
| music | YouTube Audio Library (check each track's licence and attribution line) | `episodes/<slug>/audio/music/` |
| sound effects | CC0 libraries (check licence per file; keep the source URL) | `episodes/<slug>/audio/sfx_raw/` |

## Never

- Never paste or request API keys in chat. If the user pastes one: "Please revoke that key in your ElevenLabs/Epidemic account; I won't use it."
- Never bundle or share downloaded music, SFX, voice or images outside the user's workspace.

---

> Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
