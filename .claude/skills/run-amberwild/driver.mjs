#!/usr/bin/env node
// Headless driver for AMBERWILD (amberwild/index.html, one page + the Blender assets in amberwild/assets/).
//
//   node .claude/skills/run-amberwild/driver.mjs [outDir] [stepsJSON]
//
// - Serves the repo at http://amber.test/; the page's three.js import (cdn.jsdelivr.net, r169) is answered with the
//   copy in islafuego/vendor/three, Google Fonts are blocked (AW_FONTS=1 lets them load), WebGL is SwiftShader.
// - The page's own loop is stopped (window.__manual) once the title screen is up; frames are stepped with
//   amberwild.tick() without drawing, and a shot draws one frame.
// - Env: AW_VIEWPORT=1280x720, AW_DSF=1 (2 for pictures people see), AW_LOG=1 (echo the console),
//   AW_Q=low|med|high (graphics preset written to the save before boot), AW_FRESH=1 (wipe the save first),
//   AW_NOASSETS=1 (answer assets/* with 404, to see the procedural fallback), AW_BLOB=1 (as on claude.ai: no assets/
//   folder, the files answer at /_blob/<id> as the page's BLOB table maps them), AW_SAVE=save.json (start from that
//   save, e.g. JSON.stringify(amberwild.S) of a game in progress), AW_FONTS=1 (load the Google Fonts),
//   AW_REDUCED=1 (prefers-reduced-motion: reduce).
//
// Steps (JSON array), each processed in this order: eval, frames, snap, shot
//   {"eval": "js"} or {"eval": "@file.js"}   run JS in the page (awaited, result printed, 4000 chars max)
//   {"frames": 60}                           step n frames of 1/60 s
//   {"shot": "name"}                         draw one frame and save <outDir>/name.png
//   {"snap": "name"}                         save <outDir>/name.png as the canvas is (after an eval that drew a frame itself)
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const require = createRequire(path.join(execSync('npm root -g').toString().trim(), 'noop.js'));
const { chromium } = require('playwright');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.glb': 'model/gltf-binary', '.json': 'application/json', '.bin': 'application/octet-stream', '.png': 'image/png', '.jpg': 'image/jpeg' };
const out = path.resolve(process.argv[2] || '/tmp/amber-shots');
const steps = JSON.parse(process.argv[3] || JSON.stringify([{ shot: 'title' }]));
fs.mkdirSync(out, { recursive: true });
const [vw, vh] = (process.env.AW_VIEWPORT || '1280x720').split('x').map(Number);
const t0 = Date.now();
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: +(process.env.AW_DSF || 1) })).newPage();
const errors = [];
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 6).join('\n')));
page.on('console', m => {
  const t = m.text();
  if (process.env.AW_LOG) console.log('[page]', t);
  if ((m.type() === 'error' || m.type() === 'warning') && !/Failed to load resource|GPU stall|swiftshader|KHR_parallel_shader_compile|ReadPixels|WebGL: INVALID|texImage/i.test(t)) errors.push(m.type() + ': ' + t);
});
if (!process.env.AW_FONTS) {   // offline by default; AW_FONTS=1 lets the page fetch its Google Fonts, as on claude.ai
  await page.route('https://fonts.googleapis.com/**', r => r.abort());
  await page.route('https://fonts.gstatic.com/**', r => r.abort());
}
await page.route('https://cdn.jsdelivr.net/npm/three@0.169.0/**', r => {
  const rel = new URL(r.request().url()).pathname.replace('/npm/three@0.169.0/', '');
  const p = path.join(ROOT, 'islafuego/vendor/three', rel);
  fs.existsSync(p) ? r.fulfill({ path: p, contentType: 'application/javascript' }) : r.fulfill({ status: 404, body: 'not found' });
});
await page.route('http://amber.test/**', r => {
  const p = path.join(ROOT, decodeURIComponent(new URL(r.request().url()).pathname));
  fs.existsSync(p) && fs.statSync(p).isFile() ? r.fulfill({ path: p, contentType: MIME[path.extname(p)] || 'application/octet-stream' }) : r.fulfill({ status: 404, body: 'not found' });
});
// registered last so they win over the route above
if (process.env.AW_NOASSETS || process.env.AW_BLOB) await page.route('http://amber.test/amberwild/assets/**', r => r.fulfill({ status: 404, body: 'not found' }));
if (process.env.AW_BLOB) {
  const m = fs.readFileSync(path.join(ROOT, 'amberwild/index.html'), 'utf8').match(/const BLOB = (\{[^}]*\})/);
  const file = Object.fromEntries(Object.entries(JSON.parse(m[1].replace(/'/g, '"'))).map(([f, id]) => [id, f]));
  await page.route('http://amber.test/_blob/**', r => {
    const f = file[new URL(r.request().url()).pathname.split('/').pop()];
    f ? r.fulfill({ path: path.join(ROOT, 'amberwild/assets', f), contentType: 'model/gltf-binary' }) : r.fulfill({ status: 404, body: 'not found' });
  });
}
// AW_SAVE=file.json starts from that save (as written to localStorage by the game), e.g. to see Continue on the title
if (process.env.AW_SAVE) await page.addInitScript(j => { try { localStorage.setItem('amberwild.save.v1', j); } catch { } }, fs.readFileSync(process.env.AW_SAVE, 'utf8'));
if (process.env.AW_Q || process.env.AW_FRESH) await page.addInitScript(([q, fresh]) => {
  try {
    if (fresh) localStorage.removeItem('amberwild.save.v1');
    if (q) { const s = JSON.parse(localStorage.getItem('amberwild.save.v1') || '{"inv":{}}'); s.opt = { ...(s.opt || {}), q }; localStorage.setItem('amberwild.save.v1', JSON.stringify(s)); }
  } catch { }
}, [process.env.AW_Q || '', !!process.env.AW_FRESH]);
if (process.env.AW_REDUCED) await page.emulateMedia({ reducedMotion: 'reduce' });   // prefers-reduced-motion
await page.goto('http://amber.test/amberwild/index.html');
const until = Date.now() + 600000;
for (;;) {
  if (errors.some(e => e.startsWith('PAGEERROR'))) { console.log(errors.join('\n')); await browser.close(); process.exit(1); }
  const st = await page.evaluate(() => window.amberwild ? 'up' : (document.getElementById('loadT') || {}).textContent || '').catch(() => '');
  if (st === 'up') break;
  if (/Could not start/.test(st)) { console.log(st + '\n' + errors.join('\n')); await browser.close(); process.exit(1); }
  if (Date.now() > until) { console.log('timed out waiting for the game\n' + errors.join('\n')); await browser.close(); process.exit(1); }
  await new Promise(r => setTimeout(r, 300));
}
await page.evaluate(() => { window.__manual = true; });
console.log(`loaded in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
async function snap(f) {
  try { await page.screenshot({ path: f, timeout: 240000 }); }
  catch (e) { const cdp = await page.context().newCDPSession(page); const r = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true }); fs.writeFileSync(f, Buffer.from(r.data, 'base64')); }
}
for (const s of steps) {
  const ts = Date.now();
  if (s.eval) {
    const code = s.eval.startsWith('@') ? fs.readFileSync(path.resolve(s.eval.slice(1)), 'utf8') : s.eval;
    try { const r = await page.evaluate(async c => { const v = await (0, eval)(c); return typeof v === 'string' ? v : JSON.stringify(v); }, code); console.log('eval', String(r).slice(0, 4000)); }
    catch (e) { console.log('eval error', e.message.split('\n')[0]); }
  }
  if (s.frames) await page.evaluate(n => { window.__skipRender = true; for (let i = 0; i < n; i++) window.amberwild.tick(1 / 60); window.__skipRender = false; }, s.frames);
  if (s.snap) { await snap(path.join(out, s.snap + '.png')); console.log('snap', s.snap); }
  if (s.shot) {
    await page.evaluate(() => { window.__skipRender = false; window.amberwild.tick(1 / 60); });
    await snap(path.join(out, s.shot + '.png'));
    console.log('shot', s.shot, `${((Date.now() - ts) / 1000).toFixed(1)} s`);
  }
}
console.log(errors.length ? errors.join('\n') : 'no page errors');
await browser.close();
process.exit(errors.some(e => e.startsWith('PAGEERROR')) ? 1 : 0);
