# Changelog

## 1.2.0 (2026-11-30)

**A library of ready assets.** 94 more places, props and character packs, built and checked in the same engine and look as the pack's own worlds. Each one is a module you can use as it is or change for your episode.

- **Places:** a stone castle on a rock with a vaulted tunnel, a vault door, barracks, a bedchamber and a study; a newsroom, a printing hall and a city street; a glass headquarters with an atrium, a board room, an executive office and a data centre; snowy railway valleys with a limestone massif and far peaks; a desert cave with a guard shack, desert plants and a 1940s test range; a field laboratory and a war room; a Dutch town crossroads with traffic, a planner's office and a car park; a railway over grassy hills with a brick town and a fairground; a flooded polder with a mill and a sluice; the open sea and a harbour; a winter front, a dugout, a winter farm; a factory yard and a steppe road in four seasons.
- **Props:** tanks, a crawler tractor, a biplane, a battleship and a background fleet, locomotives, coaches and freight trains, cars, vans, a bus and bicycles, rifles and cartridges, lanterns, keys and letters, newspapers, a money bag, an investigation board, a stock-exchange wall, explainer pieces that draw a railway's loops and slopes in the world, and more.
- **Characters:** 75 more ready characters (37 military and naval, the rest civilian: town people, press, office, railway, workers) and a crowd helper that forms columns and groups.
- **Materials and skies:** a library of 76 materials (wood, stone, brick, plaster, roofs, roads, metals, glass, fabric, paper…) and a sky library of about 50 named skies (desert, city, winter, sea, polder, hills…), each paired with its light.
- **The catalog:** `plugin/skills/org-visual/CATALOG.md` lists every asset with a small preview and one "use when" line. Claude reads it when you choose topics and when it plans each shot.
- **Nothing old changes.** The library only adds files: the four worlds you know (`town.js` included) and every engine file you already have stay as they are, so an episode you started renders the same frames after the update.

**Closer to our standard on the first try (quality pass).** A buyer's test on a brand-new topic showed where Claude fell short of our finished films: blows with no weight, a camera that barely changed the frame, empty ground in the lower part of the frame, props too small to read, flat noon light. 1.2.0 closes those gaps with rules, ready actions and checks:
- **Actions with a tool, ready to use** (`cast/acting.js`): `strike` (a two-hand blow in five phases: wind-up, a creep at the top, the blow, an impact held 2 frames, rebound and settle), `stance` and `stepInto` (a planted wide stance, reached from a walk without sliding feet), `react` (flinch, duck, jump, lean in, gasp, cheer, each a few frames late), `hop` (props near the hit jump) and `shake` (the 2-frame camera shake). Demo: `?m=cast/strike_demo`.
- **A crowd that reacts** (`cast/crowd.js`, off unless you ask): everyone flinches, ducks, jumps, leans in, gasps or cheers 1–3 frames apart; a laughing crowd is one short loop (the recipe is in the module header).
- **A big hero hammer** (`props/hammer.js`), drawn at cartoon scale so it reads on a phone.
- **Impact and transition effects** (`kit/`): sparks that bounce, a dust puff with gravel, dust trails and mud for vehicles, an x-ray band that shows what is inside, and three ways to change place without a cut (a dip to dark, a flash on the point of an object, a binocular ring).
- **New rules in the guides:** the five phases of every action and who reacts; who plays the verb is always in frame, facing the camera; the frame never stands still on screen; the full height of the frame is used (a low camera, a foreground at the bottom); hero props bigger than life; a low sun from the side by default; changing place without a cut.
- **New checks:** `tools/framecheck.mjs` checks the framing of every word without rendering (in frame, head size, facing, caption band) and measures hand-on-tool, tool-on-target and sliding feet. `--camcheck` now also reports turn speed, stretches where the frame barely changes, and a camera that comes too close to a character. Old episodes are only reported, never failed.
- **Review with the owner's eye:** before showing you any still, animatic or final, Claude checks it against the list of typical notes (`org-visual/references/notes-checklist.md`), fixes what fails (up to 3 rounds) and shows you what it checked.
- **Example episodes to start from:** two finished short films with no voice, built to these rules, that you can open, render and change: `golden-spike` (a blow with a tool, a crowd that reacts, a low sun) and `town-square` (a library place with library vehicles in living traffic, a crane move over a before/after change, a change of light without a cut). `node tools/new-episode.mjs my-film --example golden-spike`; `--list-examples` shows them.
- **Three ways to your first Short:** Claude now offers them side by side and you choose: remix the demo, start from one of the example episodes, or build from the catalog.
- **Fixes:** `new-episode.mjs` now fills the episode folder `org-story` already made; an optional `"film_dur"` in `timeline.json` keeps a tail after the last word; `lookcheck --ref` no longer counts the reference image as a still; the doctor finds Python 3.11+ in the workspace `.venv` (and on macOS suggests `python3.12`); Remotion versions are pinned; the character catalog previews show the whole line-up; the guides now describe the grip point on a handle (`{ bar, p }`), `loco.js`'s `parent`, `setState` and `sky.bake`, and a picture-only path for building the film before the voice exists. The transition layers (`kit/transitions.js`) are cleared when they switch off, so a still or frame after a flash or a dip is never left white or dark.

**Also in 1.2.0: fixes from a clean test run on a new topic (a scene in ancient Egypt, built from zero).** The engine handled a world with no ready assets; these changes close the gaps the run found. (They were prepared as 1.1.1, which was never released on its own.)

- **ElevenLabs references without a hidden step.** If you make your references with ElevenLabs, Claude now tells you up front that its connector can't open files on your computer: once per channel you drag 4 style images into ElevenLabs (2 minutes, with a picture of how), and Claude reuses them in every episode. If you can't upload, there is an official path without it (a character sheet made from words, approved against the style's hero, then attached to every later image). Every image prompt now carries the house style (a saturated sky with big white clouds, densely dressed places, no large bare surfaces). The Gemini API key stays the only fully automatic route, and Claude recommends it if you plan more than one video.
- **Budget first.** Before the first estimate of a video, Claude asks for your budget in credits or dollars and plans the voice and the references to fit it (image size, references per image, which rounds).
- **A still before the final, always.** Even a scene of a single shot now stops three times for your notes: a look frame (one still), then the animatic, then the final. Before, a short scene could go straight to the finished render.
- **Exteriors like the films.** New checks on every look frame and key still: no single material (a wall, a pyramid face, sand, a stage) filling more than about a quarter of the frame; a daytime sky with big clouds as in the sample worlds; the hero of the last beat at least a quarter of the frame tall. A new tool, `grid.mjs`, draws the grid and the quarter-height bar on a still to check them.
- **Acting with props.** The acting library can now hand an object over (`give` and `take`, timed together), drink from a jug or cup (with the head going back and the vessel tipping), raise or clink a cup (`toast`), laugh, nod, and wave beside the head. A small helper puts the prop in the right hand every frame. Demo sheet: `?m=cast/props_demo`.
- **One flowing camera and focus, by default.** In full quality a film is now one continuous camera, as in the included examples: every hard cut must have a listed reason. Every shot has depth of field: the subject of each sentence is sharp, and the focus pulls to the next subject on its word. The camera plan has a focus column. Before anything is animated, Claude shows you the plan with three stills that already have focus and a soft foreground. A new camera check finds unlisted cuts and shots without focus, and the demo shot now shows the pattern.
- **Cleaner episode folders.** A new episode now copies only the sets and props its film uses (`tools/new-episode.mjs`), and you add another world later with one command.
- **Doctor:** the setup report shows the pack version on every kind of install and your local time with its time zone.
- **Models:** a short scene (one to three shots) runs well on Opus 5.5 at extra-high effort, on any plan.

### How to update from 1.1.0 (about 5 minutes, no starting over)
Your engine stays, and your channel folder, setup and episodes keep working exactly as they are. The update only adds new things.

1. Obtain the authorized private edition update, unzip it, and replace your old `outrichguy-style` folder with the new one (same place as before).
2. In Claude Code, type `/plugin marketplace update outrichguy-style`.
3. Type `/plugin manage`, select **outrichguy-style** and choose **Update now**. (No "Update now"? Type `/plugin uninstall outrichguy-style@outrichguy-style`, then `/plugin install outrichguy-style@outrichguy-style`.)
4. Type `/reload-plugins`, or start a new session.
5. Open your channel folder and tell Claude: **"Add the new extras from org-setup."** It takes a few seconds. Nothing is reinstalled (no Node, Chrome or engine install), and files you changed yourself are kept.

If you used the fallback install, replace steps 2–4 with: copy the seven folders from `plugin/skills/` into `~/.claude/skills/` again, replacing the old ones, and restart Claude Code. Then do step 5.

## 1.1.0 (2026-11-29)

**The production engine is now part of the pack, with a complete first run.** Your channel is built on the bundled three.js production engine, instead of one Claude writes from a description, and within the first 15 minutes after the install you render a finished shot in the style on your own computer.

- **The engine, ready to use.** Setup installs it into your channel folder: the renderer with soft sun shadows, ambient occlusion, haze, sun rays, depth of field, bloom and the colour grade; 13 tested light setups (morning, summer day, overcast, drizzle, golden hour, moonlit night, dawn, winter day, sunlit interior…); materials (painted metal, brass, wood, rust, glass, coal, rope…), weathering and painted signs; skies; steam, mist and sparks.
- **The character rig from the films, with 12 ready characters.** Characters are drawn on a 3D skeleton every frame: knitted mittens and leather gloves, boots that roll on the heel, 18 expressions with natural blinks and talking mouths, and an acting library (run, climb a ladder, jump onto a moving train, load crates, lean out of a window, wave, salute, point, tip a hat…). Use the 12 ready characters in your videos as they are, or change the costume and colours to make them yours. The figure style is locked to the style's round white head and thin limbs.
- **Four ready worlds:** a snowy mountain line with tunnel portals at night, a railway depot by day, a small town square, and a sunlit kitchen; plus a steam locomotive with its cab, a full express train and boxcars. You can use them in your videos as they are; they also show the level of detail the style needs.
- **A first run that works:** a preflight check (the doctor) before anything is installed, the engine install, and **the demo shot**: a 4.6-second shot (the express crawling into the tunnel, two characters acting, captions) rendered in final quality on your machine. Your first Short remixes that demo: a ready world, ready characters re-dressed, your own story, voice and one new prop.
- **Beginner mode:** if you are new to Claude Code, every step comes in small pieces with "you should now see…" and example images of what each stage should look like.
- **The full guide on demand:** with the Guide and Coaching tiers, drop `outrichguy-style_for-claude.md` into your channel folder and Claude reads the matching chapter when you need it.
- **Fuller places.** The rules for dressing a set (no empty walls or floors, three depth layers, clusters of period objects, people at work in the back) are now part of the picture step and its checks, so your places look lived-in instead of staged.
- **New tools:** final-quality rendering with motion blur, side-by-side sheets and 6 fps strips, an image comparison for the hook lock and A/B boards, a camera check, and a see-through check that marks any spot where the camera looks into a model through a missing face or a gap.
- References (Step 1, three ways to make them), the look pack, the gates and the look check from 1.0.2 stay; they now drive the engine.

### How to update
1. Obtain the authorized private edition update and unzip it.
2. Replace your old `outrichguy-style` folder with the new one (same place as before).
3. In Claude Code run: `/plugin marketplace update outrichguy-style`, then restart Claude Code.
   (If you used the fallback install, copy the seven folders from `plugin/skills/` into `~/.claude/skills/` again, replacing the old ones.)
4. In your channel folder, tell Claude: "Install the engine from org-setup and run the smoke test." Your existing files stay as they are; an episode you already started can be moved onto the engine with "Start this episode on the engine from Step 2 of org-visual."

## 1.0.2 (2026-11-29)

**Characters and the first previews now look like the Outrichguy style from the very first step.**

- **References are now Step 1 of the picture.** Before anything is built, Claude makes (with you) images of what the shots, characters and places should look like, and everything is then built to match them. This is the step that makes the look, and it used to come too late. Three ways to make them: by hand in Google's Nano Banana in the free Gemini app or AI Studio (Claude writes every prompt and tells you which images to attach; no key needed), automatically through the Gemini API with your own key, or with ElevenLabs images or your own tool. Claude checks every image (round white heads, thin limbs, the style's light) and asks for a new one if it is off.
- **A pack of 31 style images is included** (finished film stills, character sheets, key frames, worlds, light moods, model sheets) to attach as style references, so your images start in the right style.
- **A gate keeps the order:** the cast and the first animatic only start once you have approved a style anchor image.
- **The style's characters are locked in.** Every character is built on the included rig with the style's round white head, rounded costume body and thin dark limbs. Earlier versions let Claude redesign the figure (for example square heads or tube arms); that is no longer possible. You still make each character your own with costumes, colours, hats, hair and one trait.
- **New stage kit.** Ready light setups (day, golden hour, interior, night), a painted sky, soft shadows, colour grading and real materials (wood floors, plaster walls, painted trims, rounded props). Every preview, even the earliest one, now renders with real light and materials instead of flat grey shapes.
- **You see the real look early.** Right after the references, Claude shows you a "look frame": your cast in a lit, dressed set. Early previews always come with that frame and a one-line note on what comes next.
- **Look check before anything is shown to you.** Claude checks that the limbs reach, the framing is not too close, and the light and colour are within the style's range, and fixes it before you see it.
- **Clear rules for every model.** The instructions now mark what is fixed and why, so the model (Fable 5.2 or Opus 5.5, at any effort) spends its effort on detail, light and acting instead of redesigning the style.

### How to update
1. Obtain the authorized private edition update and unzip it.
2. Replace your old `outrichguy-style` folder with the new one (same place as before).
3. In Claude Code run: `/plugin marketplace update outrichguy-style`, then restart Claude Code.
   (If you used the fallback install, copy the seven folders from `plugin/skills/` into `~/.claude/skills/` again, replacing the old ones.)
4. In a channel you already started, tell Claude to do Step 1 (references) for your current episode.

## 1.0.0 (2026-11-28)
- First release.

---

> Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
