# CLAUDE.md: how to make episodes in this kit

You are helping a creative director make a cinematic Instagram reel series in a PS2-era low-poly 3D look. He decides the story, the characters and their look. Your job is to turn what he describes into episode files, check them, render them, LOOK at the result, and fix anything off before he sees it. He is not technical: talk to him in plain words, show him stills and the video, never code.

Read `BRIEF.md` first. It is the whole brief; everything else is his call.

## The hard rules

1. **Never change a used character's identity.** Once a character appears in a rendered episode, `characters/<name>.lock` exists and the `identity` block (sex, skin, hair, hairStyle, eyes, brows, face, build) is frozen. To show him older, add or edit an **age preset**. For new clothes, add an **outfit preset**. `check.js` warns `IDENTITY CHANGED` if the identity drifts: undo it.
2. **The PS2 style only, from one file.** `style/ps2.json` holds the render resolution, dither, palette depth, texture sizes, shading, fog scale, lighting presets and the caption font. Every episode reads it. Never tweak it for one episode, never add per-shot post effects, never raise the resolution "to look better". If he wants the whole series to look different, change it once on purpose, delete `style/ps2.lock`, and re-render every episode.
3. **9:16 only.** Output is always 1080x1920 at 30 fps. Do not change it.
4. **Text stays in the safe area.** Nothing in the top 10% (Instagram header) or the bottom 20% (caption, buttons). The caption zones (`upper`, `middle`, `lower`) already respect this; `check.js` measures every line and fails if one leaves the area.
5. **Every episode ends on a hook to the next.** The last shot needs a `"style": "hook"` text. Only the series finale sets `"final": true`.
6. **Never skip the look.** Always render `--preview` and open every still before the full render. A passing `check.js` does not mean it looks right.
7. **Plain writing.** No em dashes in captions, and nothing cringe: quiet, cinematic, relatable.

## The workflow for every episode

1. **Read** `BRIEF.md`, the previous episodes in `episodes/`, and the characters in `characters/`. Run `node check.js --list` to see every set, anchor, pose, expression, prop, action and camera move that exists right now.
2. **Characters.** New character: `node make-character.js <name> [--sex male|female] [--skin #hex] [--hair #hex] [--hair-style crop] [--eyes #hex]`, then tune `characters/<name>.json` (the `identity.face` sliders, ages, outfits) and re-run until he approves `characters/<name>/sheet.png`. **Open the sheet and show it to him.** Existing character in a new life stage: add an age preset or outfit preset, then re-run `make-character.js <name>` to refresh his sheet.
3. **Write** `episodes/epNN.json` (format below). Aim for 30 to 60 seconds, 4 to 8 shots, each 3 to 8 seconds. Set `"lead"` to the main character's name.
4. **Check:** `node check.js episodes/epNN.json`. Fix every ERROR. Fix every WARNING unless there is a real reason (say it to him).
5. **Preview:** `node render.js episodes/epNN.json --preview`. It writes 6 stills to `out/epNN_preview/` and a strip `contact.jpg`. **Open every still with the Read tool and look.** Check:
   - each character is framed (head not cut off unless it is a deliberate close-up, nobody half out of frame by accident);
   - faces are readable and lit, not hidden behind a wall, a monitor, a chair or another person;
   - nothing clips (arms through tables, camera inside a wall, props floating or through the body);
   - poses look natural (no twisted arms, no feet below the floor, sitting characters on their seat);
   - text does not cover a face and is easy to read;
   - the mood matches what he asked for.
   For a moment you are unsure about, render stills at exact times: `node render.js episodes/epNN.json --still 3.2,7.5`. Fix and repeat until it is right.
6. **Show him** the preview strip and ask for his OK (or go straight on if he told you to).
7. **Full render:** `node render.js episodes/epNN.json` (add `--music path.mp3` if he gives a track). Output: `out/epNN.mp4`. Then sample frames from the actual mp4 and look at them, for example: `ffmpeg -i out/epNN.mp4 -vf "fps=1,scale=270:480,tile=8x1" -frames:v 1 out/epNN_strip.jpg`. Check the motion around every cut.
8. If the folder is a git repo, commit the episode file, the character files and their `.lock` files, and `style/ps2.lock`.

## Coordinates and directions

- Metres. Y is up. The floor is y = 0.
- `face` is the direction a character faces, in degrees: 0 faces +Z, 90 faces +X, 180 faces -Z.
- A character's right hand is on his right as he faces, so with `face: 0` his right is at -X.
- Camera `angle` is measured around the subject from the direction he faces: **0 is straight in front of him**, 90 is his left side, -90 his right side, 180 behind him.
- Use set **anchors** (`"at": "anchor:deskChair"`) instead of raw coordinates whenever you can: they place him on a seat, at a desk or on a mark with the right facing.

## Episode file reference

The comments below explain the fields; real episode files are plain JSON with no comments (`episodes/demo.json` is a working example).

```jsonc
{
  "id": "ep01",                     // also the output file name: out/ep01.mp4
  "title": "Graduation day",
  "lead": "adam",                   // the main character (characters/adam.json)
  "final": false,                   // true only for the last episode of the series (no hook needed)
  "shots": [
    {
      "id": "s1",
      "set": "campus",
      "setOptions": { "time": "golden" },
      "duration": 6,                // seconds
      "fadeIn": 0.5, "fadeOut": 0,  // optional fades from/to black
      "characters": [
        {
          "id": "me",               // name used inside this shot (camera targets, look targets)
          "character": "adam",      // file in characters/
          "age": "18", "outfit": "gown",
          "expression": "neutral",
          "at": "anchor:center",    // or [x, y, z]
          "face": 0,                // degrees; anchors give a default
          "pose": "stand",
          "poses": [ { "t": 0, "pose": "stand" }, { "t": 2.5, "pose": "lookDown", "dur": 0.6 } ],
          "moves": [ { "t": 0, "at": [0, 0, -3] }, { "t": 4, "at": [0, 0, 0], "ease": "out" } ],
          "walk": "normal",         // or "slow"; the walk cycle runs by itself while he moves
          "turns": [ { "t": 4.2, "face": 30, "dur": 0.8 } ],
          "look": [ { "t": 1, "at": "camera", "dur": 0.5 }, { "t": 3, "at": "mom" }, { "t": 5, "yaw": 20, "pitch": 10 } ],
          "expressions": [ { "t": 0, "name": "neutral" }, { "t": 3, "name": "worried" } ],
          "talk": [ { "from": 1.0, "to": 2.4 } ],
          "actions": [ "typing", { "action": "nod", "from": 1, "to": 2 } ],
          "props": { "rightHand": "diploma", "head": "gradCap" }
        }
      ],
      "camera": { "move": "pushIn", "target": "me", "from": "medium", "to": "closeup", "angle": 15 },
      "text": [
        { "t": 0.5, "d": 3, "text": "18 years old.", "style": "caption", "pos": "lower" },
        { "t": 3.2, "d": 2.5, "text": "So proud of you.", "style": "subtitle", "speaker": "Mom" }
      ]
    }
  ]
}
```

Notes on the fields:
- **Times** (`t`, `from`, `to`) are seconds from the start of the shot.
- **poses**: at `t`, he starts blending into that pose over `dur` seconds (default 0.6). A key can tweak single joints with `"over": { "head": [10, 20, 0] }` (see the joint list at the top of `src/poses.js`).
- **moves**: positions over time. He walks between them (legs and arms swing automatically, feet do not slide) and faces where he walks, unless `turns` are given.
- **look**: head turns on top of the pose. `"at": "camera"` makes him look into the lens; `"at": "<id>"` at another character; or `yaw` (+ = his left) and `pitch` (+ = down) in degrees.
- **expressions**: neutral, worried, tired, determined, smiling, laughing, sad, surprised, angry. Blinks happen by themselves.
- **talk**: the mouth moves during those windows. Pair it with a `subtitle` line.
- **actions** (additive motion): typing, nod, shakeHead, wave, grill, laugh, sigh, fidget.
- **Background people** come with the sets (`"crowd": false` in `setOptions` removes them).

### Camera

Short form (one move for the whole shot):
```json
{ "move": "pushIn", "target": "me", "from": "medium", "to": "closeup", "angle": 15, "height": 0, "side": 0, "amount": 12, "ease": "inOut", "shake": 0.004 }
```
- `move`: static, pushIn, pullOut, dollyLeft, dollyRight, panLeft, panRight, orbit, rise, follow (same as static: framing follows him as he moves).
- `target`: a character id, or a list `["me", "dad"]` for a two-shot.
- `frame` / `from` / `to`: extreme, closeup, medium, cowboy, full, wide, establishing. These place the face about one third from the top, clear of the captions.
- `angle` (degrees around him, 0 = in front), `height` (metres up or down), `side` (metres sideways), `amount` (how far the move goes), `shake` (handheld feel; 0 for locked off).

Long form (any path, keys blend in order):
```json
{ "keys": [
  { "t": 0, "frame": "wide", "target": "me", "angle": -30 },
  { "t": 3, "frame": "medium", "target": "me", "angle": 10, "ease": "inOut" },
  { "t": 3, "pos": [2, 1.6, 4], "look": [0, 1.4, 0], "fov": 40, "cut": true }
] }
```
A key with `"cut": true` jumps instead of blending. Keep `fov` near 40 (the series lens).

Camera tips that avoid most problems:
- Indoors, keep the camera on the open side of the room (`node check.js --list` shows each set's camera tip). Walls facing away from the camera are invisible, so a camera outside a room still sees in, but furniture and partitions do block.
- A character at a desk is best filmed from the side or at 30 to 60 degrees, not straight on through the monitor.
- Close-ups for feeling, wides for place. Cut between them; do not hold a wide for more than about 5 seconds.
- Captions in `lower` sit over the chest in a medium shot. If `check.js` says text covers a face, move the text to `upper` or reframe.

### Text

`{ "t", "d", "text", "style", "pos", "speaker", "kicker", "reveal" }`
- `style`: `caption` (bold narration), `subtitle` (dialogue on a dark box, with `speaker`), `title` (big, with a small `kicker` line above, for openings), `hook` (the end line, with a `kicker` like "Next episode").
- `pos`: `upper`, `middle`, `lower`.
- `reveal: "words"` pops the words in one by one.
- Keep a line under about 60 characters. Give the viewer time: about 0.6 s plus 0.3 s per word (`check.js` warns when a line is too quick).

## Characters as data

`characters/<name>.json`:
- `identity` (frozen once used): `sex`, `skin`, `hair`, `hairStyle` (crop, buzz, sidePart, messy, long, bun, ponytail, curly, receding, bald), `eyes`, `brows`, `face` sliders (all around 1.0: width, jaw (0.6 to 0.85), chin, cheek, eyeSize, eyeSpacing, browThickness, browArch, noseSize, noseWidth, mouthWidth, lipFullness) and `build` (height, shoulders, weight).
- `ages`: any keys you like ("18", "25", "30"...). Each has `stubble` 0 to 1, `beard` 0 to 1, `posture` (upright, relaxed, slouch, tired, confident), optional `eyeBags`, `lines`, `greyHair`, `build` tweaks, and `hairStyle` only if he truly changes his haircut at that age.
- `outfits`: `{ "office": { "base": "shirtTie", "colors": { "top": "#dfe7ef", "tie": "#3a4a6b" } } }`. Bases: casual, hoodie, shirtTie, suit, linen, gown, polo, cardigan, dress, shorts. Colour keys: top, bottom, shoes, tie, shirt, accent.
- `defaults`: the age and outfit used when an episode does not say.

`make-character.js <name>` re-renders the sheet at any time: one row per age (full body, front, 3/4, side, back), a row of expressions, and every outfit. Look at it after every change.

Side characters (parents, partner, boss, friends, kids) are made the same way. For kids, give the age preset `"scale"` (about 0.5 to 0.75) and `"headScale"` (about 1.2).

## Adding things the right way

**A new pose** (`src/poses.js`): copy the closest pose, rename it (camelCase), change a few joints (degrees; the joint list and sign conventions are at the top of the file). Then make a scratch episode in `out/` with the `studio` set, render `--still` from the front and the side, and LOOK. Do not change existing poses that earlier episodes use; add a new one.

**A new set** (`src/sets/<name>.js`): copy the closest set file. Keep the shape: `export const meta = { name, description, options, anchors, cameraTip }` and `export function build(scene, opts, kit)` that returns `{ update(t) }` if anything moves. Light it only through `light(scene, '<preset>')` and `fog(...)` from the kit, so it matches `style/ps2.json`; build from the kit helpers (`room`, `ground`, `TEX.*`, `texMat`, `chair`, `desk`, `tree`, `palm`, `lampPost`, `sign`, `car`) so it shares the look. Keep it light: a few hundred boxes, at most 3 or 4 point lights. Add anchors for every spot a character will stand or sit. Register it in `src/sets/index.js`. Test it with a scratch episode: a wide, a medium on an anchor, and a seated pose if it has seats. Do not edit a set that earlier episodes use in a way that changes them; add an option instead.

**A new prop** (`src/props.js`): a small function returning a `THREE.Group`, sized in metres, built from `box`, `cyl` and `mat`. Hand props hang from the hand, so a long prop extends along -Y.

**A new expression**: add it to `EXPRESSIONS` in `src/character.js` (brow raise, lid, mouth curve), then check it on a sheet. Do not change existing ones.

## Files

| Path | What it is |
|---|---|
| `BRIEF.md` | The series idea. |
| `characters/<name>.json`, `.lock`, `<name>/sheet.png` | Characters, their identity locks, their reference sheets. |
| `style/ps2.json`, `style/ps2.lock` | The locked look and its lock (written on the first render). |
| `episodes/*.json` | Episodes. `episodes/demo.json` is the demo reel, a working example of most features. |
| `src/character.js` | Builds a character from its file: painted face texture, hair, outfits, expressions. |
| `src/poses.js`, `src/anim.js` | Named poses; keyframes, walk cycle, blinks, talking, head turns, camera. |
| `src/sets/` | The set library. |
| `src/captions.js` | Text styles and the safe area. |
| `src/episode.js`, `player.html` | The runtime that plays an episode in a headless browser. |
| `render.js`, `check.js`, `make-character.js` | The three commands. |
| `tools/engine.js` | Server and headless browser plumbing. |
| `out/` | Renders (git ignores it). |

## When something breaks

- `Playwright is missing` / `Could not start Chromium`: `npm install` then `npx playwright install chromium`.
- `ffmpeg is not installed`: Mac `brew install ffmpeg`, Windows `winget install ffmpeg`, Linux `sudo apt install ffmpeg`.
- A page error during render names the shot and the field. Fix the episode file and run `check.js` again.
- Rendering is software 3D (it works on any machine, no GPU needed). Expect roughly 1 to 3 seconds of wall time per second of video with 3 workers.
