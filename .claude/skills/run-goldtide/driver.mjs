#!/usr/bin/env node
// Headless driver for GOLD TIDE (goldtide/index.html, ES modules + Three.js r169).
//
//   node .claude/skills/run-goldtide/driver.mjs [outDir] [stepsJSON]
//
// - Serves the repo at http://goldtide.test/ and three.js from a local `npm pack` copy (the sandbox proxy
//   breaks the jsdelivr CDN for Chromium); Google Fonts are blocked.
// - SwiftShader software WebGL: frames are slow, so the page's own loop is paused (?test=1) and
//   every screenshot is rendered on demand (goldtide.step + goldtide.render).
// - Env: GT_Q=low|mid|high (default low), GT_VIEWPORT=1280x720, GT_MOBILE=1, GT_LOG=1 (echo console),
//   GT_PARAMS="&start=new" (extra query string; start=new|free skips the title screen),
//   GT_LIVE=1 (no ?test=1: the page runs its own requestAnimationFrame loop, for real input tests).
//
// Step fields (processed in this order): click, key, wait, eval, frames, shot
//   {"click": "css"}     click an element
//   {"key": "KeyW", "hold": 800}   press a key (held for hold ms, default a tap)
//   {"wait": 500}        wait real milliseconds (live mode)
//   {"eval": "js"}       run JS in the page (awaits promises, prints the result); "@path/file.js" runs a file
//   {"frames": 60}       simulate n frames of 1/60 s (test mode only)
//   {"shot": "name"}     render and save <outDir>/name.png
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const require = createRequire(path.join(execSync('npm root -g').toString().trim(), 'noop.js'));
const { chromium } = require('playwright');

const html = fs.readFileSync(path.join(ROOT, 'goldtide/index.html'), 'utf8');
const THREE_VER = html.match(/three@([\d.]+)\/build/)[1];
const CACHE = process.env.AMBOOLA_CACHE || '/tmp/amboola-three';
const THREE_DIR = path.join(CACHE, 'package');
if (!fs.existsSync(path.join(THREE_DIR, 'build/three.module.js'))) {
  fs.mkdirSync(CACHE, { recursive: true });
  console.error(`[goldtide] fetching three@${THREE_VER} via npm pack…`);
  execSync(`npm pack three@${THREE_VER} --silent && tar xzf three-${THREE_VER}.tgz`, { cwd: CACHE, stdio: 'inherit' });
}
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.mjs': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.md': 'text/plain' };
const out = path.resolve(process.argv[2] || '/tmp/goldtide-shots');
const steps = JSON.parse(process.argv[3] || JSON.stringify([{ shot: 'start' }]));
fs.mkdirSync(out, { recursive: true });
const [vw, vh] = (process.env.GT_VIEWPORT || '1280x720').split('x').map(Number);
const q = process.env.GT_Q || 'low';
const t0 = Date.now();
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const mobile = !!process.env.GT_MOBILE;
const page = await (await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1, ...(mobile ? { isMobile: true, hasTouch: true } : {}) })).newPage();
const errors = [];
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 5).join('\n')));
page.on('console', m => {
  const t = m.text();
  if (process.env.GT_LOG) console.log('[page]', t);
  if ((m.type() === 'error' || m.type() === 'warning') && !/Failed to load resource|GPU stall|GL_CLOSE_PATH|swiftshader|KHR_parallel_shader_compile|ReadPixels|WebGL: INVALID|texImage/i.test(t)) errors.push(m.type() + ': ' + t);
});
await page.route(`https://cdn.jsdelivr.net/npm/three@${THREE_VER}/**`, r => {
  const p = new URL(r.request().url()).pathname.replace(`/npm/three@${THREE_VER}/`, '');
  r.fulfill({ path: path.join(THREE_DIR, p), contentType: 'application/javascript' });
});
await page.route('https://fonts.googleapis.com/**', r => r.abort());
await page.route('https://fonts.gstatic.com/**', r => r.abort());
await page.route('http://goldtide.test/**', r => {
  const p = path.join(ROOT, decodeURIComponent(new URL(r.request().url()).pathname));
  fs.existsSync(p) && fs.statSync(p).isFile() ? r.fulfill({ path: p, contentType: MIME[path.extname(p)] || 'application/octet-stream' }) : r.fulfill({ status: 404, body: 'not found' });
});
const LIVE = !!process.env.GT_LIVE;
await page.goto(`http://goldtide.test/goldtide/index.html?${LIVE ? '' : 'test=1&'}q=${q}${process.env.GT_PARAMS || ''}`);
const until = Date.now() + 600000;
for (;;) {
  if (errors.some(e => e.startsWith('PAGEERROR'))) { console.log(errors.join('\n')); await browser.close(); process.exit(1); }
  const ok = await page.evaluate(() => !!window.goldtide || /broke/.test(document.getElementById('load-step')?.textContent || '')).catch(() => false);
  if (ok) break;
  if (Date.now() > until) { console.log('timed out waiting for the game\n' + errors.join('\n')); await browser.close(); process.exit(1); }
  await new Promise(r => setTimeout(r, 400));
}
const msg = await page.textContent('#load-step');
console.log(`loaded in ${((Date.now() - t0) / 1000).toFixed(1)} s: ${msg}`);
if (/broke/.test(msg)) { console.log(errors.join('\n')); await browser.close(); process.exit(1); }

async function snap(f) {
  try { await page.screenshot({ path: f, timeout: 240000 }); }
  catch (e) {
    const cdp = await page.context().newCDPSession(page);
    const r = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true });
    fs.writeFileSync(f, Buffer.from(r.data, 'base64'));
  }
}
for (const s of steps) {
  const ts = Date.now();
  if (s.click) { try { await page.click(s.click, { timeout: 20000 }); console.log('click', s.click); } catch (e) { console.log('click failed', s.click, e.message.split('\n')[0]); } }
  if (s.key) { await page.keyboard.down(s.key); await new Promise(r => setTimeout(r, s.hold || 60)); await page.keyboard.up(s.key); console.log('key', s.key); }
  if (s.wait) await new Promise(r => setTimeout(r, s.wait));
  if (s.eval) {
    const code = s.eval.startsWith('@') ? fs.readFileSync(path.resolve(s.eval.slice(1)), 'utf8') : s.eval;
    try {
      const r = await page.evaluate(c => (0, eval)(c), code);
      console.log('eval', JSON.stringify(r)?.slice(0, 4000));
    } catch (e) { console.log('eval error', e.message.split('\n')[0]); }
  }
  if (s.frames && !LIVE) await page.evaluate(n => window.goldtide.step(1 / 60, n), s.frames);
  if (s.shot) {
    if (!LIVE) await page.evaluate(() => window.goldtide.render());
    const f = path.join(out, s.shot + '.png');
    await snap(f);
    console.log('shot', f, `(${((Date.now() - ts) / 1000).toFixed(1)} s)`);
  }
}
const errs = errors.filter(e => !/missing string/.test(e));
console.log(errs.length ? 'page errors:\n' + errs.join('\n') : 'no page errors');
await browser.close();
process.exit(errs.length ? 1 : 0);
