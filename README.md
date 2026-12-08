# PS2 Story Reels

Make a cinematic Instagram reel series in a PS2-era low-poly 3D look, with Claude Code and nothing else. No paid AI video, no external tools: the 3D, the camera, the captions and the final mp4 are all made on your computer.

Watch `samples/demo.mp4` to see what it can do (it is a demo of the kit, not your story).

## Quickstart (3 steps)

1. **Install once.** You need [Node.js](https://nodejs.org) (the LTS version) and ffmpeg (Mac: `brew install ffmpeg`, Windows: `winget install ffmpeg`). Then, in this folder, run:
   ```
   npm install
   npx playwright install chromium
   ```
2. **Open Claude Code in this folder** (type `claude` in the terminal here).
3. **Paste the prompt from `START_PROMPT.md`**, fill in who your main character is and what happens in episode 1, and press enter. Claude makes the character, shows you his sheet, then writes, checks and renders the episode. The video lands in `out/`.

That is it. For every next episode, just tell Claude what happens.

## What is in here

| Path | What it is |
|---|---|
| `BRIEF.md` | The idea of the series. |
| `CLAUDE.md` | The rules and the how-to that Claude Code follows. |
| `characters/` | Each character as a file, plus his reference sheet. |
| `style/ps2.json` | The locked PS2 look shared by every episode. |
| `episodes/` | One file per episode (shots, camera, captions). |
| `src/` | The engine: characters, sets, poses, camera, captions. |
| `out/` | Your renders (not saved in git). |
| `samples/demo.mp4` | The demo reel. |

## Commands (Claude runs these for you)

```
node make-character.js adam            # make a character and render characters/adam/sheet.png
node check.js episodes/ep01.json       # check an episode (exits with an error if something is wrong)
node check.js --list                   # every set, anchor, pose, prop, expression and camera move
node render.js episodes/ep01.json --preview   # 6 quick stills to out/ep01_preview/
node render.js episodes/ep01.json             # the full video: out/ep01.mp4 (1080x1920, 30 fps)
node render.js episodes/ep01.json --music song.mp3   # with a music track
```

A 30 second episode renders in about 1 to 2 minutes on a normal laptop.

## Trouble?

- "Playwright is missing" or "Could not start Chromium": run `npm install` then `npx playwright install chromium`.
- "ffmpeg is not installed": install it (see step 1).
- Anything else: paste the error to Claude Code and ask it to fix it.

MIT licensed.
