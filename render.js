#!/usr/bin/env node
// node render.js episodes/ep01.json             full render -> out/ep01.mp4 (1080x1920, H.264, 30 fps)
//   --preview                                   6 stills -> out/ep01_preview/ (fast, for checking)
//   --still 3.5,12                              stills at those seconds -> out/ep01_stills/
//   --music path/to/track.mp3                   mux a music track (faded out at the end)
//   --workers 3                                 parallel browser pages (default: CPU cores - 1, max 4)
//   --force                                     render even if check.js finds errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, startServer, launch, openEpisode, grab, rel } from './tools/engine.js';
import { runChecks, writeLocks } from './check.js';

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const file = args.find((a, i) => !a.startsWith('--') && !['--music', '--still', '--workers'].includes(args[i - 1]));
if (!file) { console.log('usage: node render.js episodes/<id>.json [--preview] [--still 2.5,7] [--music song.mp3] [--workers N] [--force]'); process.exit(2); }

function ffmpegOk() { const r = spawnSync('ffmpeg', ['-version']); if (r.error) { console.error('\nffmpeg is not installed. Mac: brew install ffmpeg   Windows: winget install ffmpeg   Linux: sudo apt install ffmpeg\n'); process.exit(1); } }
const fmt = (s) => s >= 60 ? `${Math.floor(s / 60)}m ${Math.round(s % 60)}s` : `${s.toFixed(1)}s`;

async function main() {
  const t0 = Date.now();
  const epPath = path.resolve(file);
  const { srv, port } = await startServer();
  const browser = await launch();
  try {
    console.log('Checking ' + rel(epPath) + ' ...');
    const chk = await runChecks(epPath, { browser, port, layout: true });
    for (const w of chk.warnings) console.log('WARNING ' + w);
    for (const e of chk.errors) console.log('ERROR   ' + e);
    if (chk.errors.length && !args.includes('--force')) { console.log('\nNot rendering: fix the errors above (or pass --force).'); process.exitCode = 1; return; }
    const ep = chk.ep; const id = ep.id;
    const made = writeLocks(chk.usedChars);
    if (made.length) console.log('Locked character identity: ' + made.map((n) => `characters/${n}.lock`).join(', '));
    const outDir = path.join(ROOT, 'out'); fs.mkdirSync(outDir, { recursive: true });

    const stillList = opt('--still');
    if (args.includes('--preview') || stillList) {
      const { page, info } = await openEpisode(browser, port, rel(epPath), 'render');
      let times;
      if (stillList) times = stillList.split(',').map(Number);
      else {
        // 6 stills spread over the shots, never on a cut
        const n = 6, S = info.shots; times = [];
        const per = S.map((s) => s.duration / info.duration * n);
        let alloc = per.map((p) => Math.max(1, Math.floor(p))); while (alloc.reduce((a, b) => a + b, 0) > n) alloc[alloc.indexOf(Math.max(...alloc))]--;
        while (alloc.reduce((a, b) => a + b, 0) < n) { let best = 0, bv = -1; per.forEach((p, i) => { const v = p - alloc[i]; if (v > bv) { bv = v; best = i; } }); alloc[best]++; }
        S.forEach((s, i) => { for (let k = 0; k < alloc[i]; k++) times.push(+(s.start + s.duration * (k + 0.6) / (alloc[i] + 0.2)).toFixed(2)); });
        times = times.slice(0, n);
      }
      const dir = path.join(outDir, `${id}_${stillList ? 'stills' : 'preview'}`); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
      const files = [];
      for (const [i, t] of times.entries()) {
        const shot = info.shots.find((s) => t < s.start + s.duration) || info.shots[info.shots.length - 1];
        const f = path.join(dir, `${String(i + 1).padStart(2, '0')}_${shot.id || 'shot'}_t${t.toFixed(2)}.png`);
        await grab(page, t, f); files.push(f); console.log('  still ' + rel(f));
      }
      ffmpegOk();
      const sheet = path.join(dir, 'contact.jpg');
      spawnSync('ffmpeg', ['-y', '-loglevel', 'error', ...files.flatMap((f) => ['-i', f]), '-filter_complex', files.map((_, i) => `[${i}:v]scale=360:640[v${i}]`).join(';') + ';' + files.map((_, i) => `[v${i}]`).join('') + `hstack=inputs=${files.length}`, '-q:v', '3', sheet]);
      console.log(`\nPreview done in ${fmt((Date.now() - t0) / 1000)}. Look at each still, then the strip: ${rel(sheet)}`);
      return;
    }

    ffmpegOk();
    const probe = await openEpisode(browser, port, rel(epPath), 'render');
    const { info } = probe; await probe.page.close();
    const total = Math.round(info.duration * info.fps);
    const framesDir = path.join(outDir, `${id}_frames`); fs.rmSync(framesDir, { recursive: true, force: true }); fs.mkdirSync(framesDir, { recursive: true });
    const workers = Math.max(1, Math.min(+(opt('--workers') || Math.min(4, Math.max(1, os.cpus().length - 1))), total));
    console.log(`Rendering ${total} frames (${info.duration}s at ${info.fps} fps) with ${workers} worker(s) ...`);
    let done = 0; const tr = Date.now();
    const chunk = Math.ceil(total / workers);
    await Promise.all(Array.from({ length: workers }, async (_, w) => {
      const a = w * chunk, b = Math.min(total, a + chunk); if (a >= b) return;
      const { page } = await openEpisode(browser, port, rel(epPath), 'render');
      for (let i = a; i < b; i++) {
        await grab(page, i / info.fps, path.join(framesDir, `f${String(i).padStart(5, '0')}.jpg`), 'jpeg');
        done++;
        if (done % 30 === 0 || done === total) { const el = (Date.now() - tr) / 1000; process.stdout.write(`\r  ${done}/${total} frames, ${fmt(el)} elapsed, about ${fmt(el / done * (total - done))} left   `); }
      }
      await page.close();
    }));
    process.stdout.write('\n');
    const mp4 = path.join(outDir, `${id}.mp4`);
    const music = opt('--music');
    const enc = ['-y', '-loglevel', 'error', '-framerate', String(info.fps), '-i', path.join(framesDir, 'f%05d.jpg')];
    if (music) {
      if (!fs.existsSync(music)) { console.error('music file not found: ' + music); process.exitCode = 1; return; }
      enc.push('-i', music, '-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '192k', '-af', `afade=t=in:d=0.4,afade=t=out:st=${Math.max(0, info.duration - 1.5)}:d=1.5`, '-shortest');
    }
    enc.push('-vf', 'scale=1080:1920:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-profile:v', 'high', '-r', String(info.fps), '-movflags', '+faststart', mp4);
    const r = spawnSync('ffmpeg', enc, { stdio: 'inherit' });
    if (r.status !== 0) { console.error('ffmpeg failed'); process.exitCode = 1; return; }
    fs.rmSync(framesDir, { recursive: true, force: true });
    const mb = fs.statSync(mp4).size / 1e6;
    console.log(`\nDone: ${rel(mp4)} (${mb.toFixed(1)} MB, ${info.duration}s) in ${fmt((Date.now() - t0) / 1000)}`);
  } finally { await browser.close(); srv.close(); }
}
main().catch((e) => { console.error(e.stack || e); process.exit(1); });
