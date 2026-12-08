// Shared plumbing for render.js, check.js and make-character.js:
// a tiny static server, a headless Chromium (software WebGL, works on any machine), and frame grabbing.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function loadPlaywright() {
  const req = createRequire(import.meta.url);
  try { return req('playwright'); } catch {}
  try { const g = execSync('npm root -g', { encoding: 'utf8' }).trim(); return req(path.join(g, 'playwright')); } catch {}
  console.error('\nPlaywright is missing. Run:  npm install  and then  npx playwright install chromium\n');
  process.exit(1);
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg' };
export function startServer() {
  return new Promise((resolve) => {
    const srv = http.createServer((q, r) => {
      const rel = decodeURIComponent(q.url.split('?')[0]);
      const p = path.join(ROOT, rel);
      if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
      fs.readFile(p, (e, d) => {
        if (e) { r.writeHead(404); return r.end(); }
        r.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(d);
      });
    }).listen(0, '127.0.0.1', () => resolve({ srv, port: srv.address().port }));
  });
}

export async function launch() {
  const { chromium } = loadPlaywright();
  try {
    return await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  } catch (e) {
    console.error('\nCould not start Chromium. Run:  npx playwright install chromium\n\n' + e.message);
    process.exit(1);
  }
}

// Opens the player on an episode file. mode: render | layout
export async function openEpisode(browser, port, epRel, mode = 'render') {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${port}/player.html?ep=${encodeURIComponent(epRel)}&mode=${mode}`);
  await page.waitForFunction('window.READY === true || window.FAILED', null, { timeout: 120000 });
  const failed = await page.evaluate('window.FAILED || null');
  if (failed) throw new Error(failed);
  if (errors.length) throw new Error(errors.join('\n'));
  const info = await page.evaluate('window.EP');
  return { page, info, errors };
}

export async function grab(page, t, file, type = 'png') {
  await page.evaluate((tt) => window.renderAt(tt), t);
  return page.screenshot(file ? { path: file, type, ...(type === 'jpeg' ? { quality: 95 } : {}) } : { type, ...(type === 'jpeg' ? { quality: 95 } : {}) });
}

export function rel(p) { return path.relative(ROOT, path.resolve(p)).split(path.sep).join('/'); }
