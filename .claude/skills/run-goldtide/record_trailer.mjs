// Record GOLD TIDE challenge trailers to MP4: node .claude/skills/run-goldtide/record_trailer.mjs <outDir> <id> [id...]
// (ids: jumps loan banner lights fishing van endurance concert posters property crown, or "all").
// The page runs paused (?test=1); every video frame is stepped (2 ticks of 1/60 s = 30 fps), rendered and grabbed as
// JPEG straight into ffmpeg, so a slow software renderer still gives a smooth video. The score is rendered offline
// in the page (renderTrailerWav, the same notes the game plays live) and muxed in.
// Env: GT_VIEWPORT (default 1280x720), GT_Q (default mid), GT_FPS (30 or 60).
import { createRequire } from 'node:module';
import { spawn, execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(path.join(execSync('npm root -g').toString().trim(), 'noop.js'))('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.mjs': 'application/javascript', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.png': 'image/png', '.json': 'application/json', '.mp3': 'audio/mpeg', '.md': 'text/plain' };
const out = path.resolve(process.argv[2] || '/tmp/goldtide-trailers');
let ids = process.argv.slice(3);
const ALL = ['jumps', 'loan', 'banner', 'lights', 'fishing', 'van', 'endurance', 'concert', 'posters', 'property', 'crown'];
if (!ids.length || ids[0] === 'all') ids = ALL;
fs.mkdirSync(out, { recursive: true });
const [vw, vh] = (process.env.GT_VIEWPORT || '1280x720').split('x').map(Number);
const FPS = +(process.env.GT_FPS || 30), TICKS = 60 / FPS;

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const id of ids) {
  const t0 = Date.now();
  const page = await (await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1 })).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('https://fonts.googleapis.com/**', r => r.abort());
  await page.route('https://fonts.gstatic.com/**', r => r.abort());
  await page.route('http://goldtide.test/**', r => {
    const p = path.join(ROOT, decodeURIComponent(new URL(r.request().url()).pathname));
    fs.existsSync(p) && fs.statSync(p).isFile() ? r.fulfill({ path: p, contentType: MIME[path.extname(p)] || 'application/octet-stream' }) : r.fulfill({ status: 404, body: 'not found' });
  });
  await page.goto(`http://goldtide.test/goldtide/index.html?test=1&q=${process.env.GT_Q || 'mid'}&start=free&who=marcus`);
  await page.waitForFunction(() => !!window.goldtide, null, { timeout: 600000, polling: 400 });
  // settle the world, then start the trailer in recording mode (no skip hint, no live music)
  const plan = await page.evaluate(async id => {
    const g = window.goldtide.game; window.goldtide.step(1 / 60, 90);
    g.trailer.rec = true; g.trailer.play(id); return g.trailer.plan(id);
  }, id);
  const wavB64 = await page.evaluate(async plan => {
    const { renderTrailerWav } = await import('./src/audio/trailer_music.js');
    const b = await renderTrailerWav(plan); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s);
  }, plan);
  const wav = path.join(out, `${id}.wav`); fs.writeFileSync(wav, Buffer.from(wavB64, 'base64'));
  const mp4 = path.join(out, `goldtide_trailer_${String(ALL.indexOf(id) + 40).padStart(2, '0')}_${id}.mp4`);
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-i', wav,
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', mp4], { stdio: ['pipe', 'inherit', 'inherit'] });
  const frames = Math.min(Math.ceil(plan.dur * FPS), +(process.env.GT_MAXF || 1e9)); // GT_MAXF: a short test clip
  for (let f = 0; f < frames; f++) {
    await page.evaluate(n => { window.goldtide.step(1 / 60, n); window.goldtide.render(); }, TICKS);
    const jpg = await page.screenshot({ type: 'jpeg', quality: 90, timeout: 240000 });
    if (!ff.stdin.write(jpg)) await new Promise(r => ff.stdin.once('drain', r));
    if (f % 60 === 0) process.stdout.write(`${id} ${f}/${frames}\r`);
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', r));
  fs.unlinkSync(wav);
  console.log(`${id}: ${mp4} (${frames} frames, ${((Date.now() - t0) / 60000).toFixed(1)} min)${errors.length ? ' errors: ' + errors.join(' | ') : ''}`);
  await page.close();
}
await browser.close();
