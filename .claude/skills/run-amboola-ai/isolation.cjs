// Checks that the offline worker (sw.js) makes Amboola AI cross-origin isolated, so 2.1 and
// 4.4 can use several of the processor's cores, without breaking sign-in pop-ups, pictures
// from other sites or Coding mode's Run preview:
//   node .claude/skills/run-amboola-ai/isolation.cjs <outDir>
// A second local server (127.0.0.1, so another site than the app on localhost) stands in
// for the sign-in sites and for Wikimedia's pictures:
//  - /google.html posts its answer to window.opener, as Google's and Apple's pop-ups do;
//  - /ms.html goes back to the app's redirect.html#code=..., whose address the app reads
//    (MSAL's loginPopup), so the app notes first whether it is isolated (auth.js).
// Both are tried from the first visit (not isolated: the page came before the worker) and
// after a reload (isolated).
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const http = require('http');
const os = require('os'), fs = require('fs'), path = require('path');
const AI = path.resolve(__dirname, '../../../ai');
const OUT = path.resolve(process.argv[2] || 'amboola-isolation-shots');
fs.mkdirSync(OUT, { recursive: true });
let failed = 0;
const errors = [];
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed += 1; };

function startServer() {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'amb-iso-'));
  const child = spawn(process.execPath, ['server.js'], { cwd: AI, env: { ...process.env, PORT: '0', AMBOOLA_FAKE_BRAIN: '1', AMBOOLA_DATA_DIR: dataDir }, stdio: ['ignore', 'pipe', 'inherit'] });
  return new Promise((res) => { let t = ''; child.stdout.on('data', (d) => { t += d; const m = t.match(/http:\/\/localhost:(\d+)/); if (m) res({ child, url: `http://localhost:${m[1]}/` }); }); });
}

// The stand-in sign-in site and picture server.
function startOtherSite() {
  const photo = fs.readFileSync(path.join(AI, 'icons/icon-192.png'));
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    if (u.pathname === '/photo.png') { res.writeHead(200, { 'Content-Type': 'image/png' }); res.end(photo); return; }
    res.writeHead(200, { 'Content-Type': 'text/html' });
    if (u.pathname === '/google.html') res.end('<!doctype html><script>window.opener.postMessage({ token: "abc" }, "*"); setTimeout(() => window.close(), 100);</script>');
    else res.end(`<!doctype html><script>setTimeout(() => { location.href = ${JSON.stringify(u.searchParams.get('back') || '')} + '#code=123'; }, 200);</script>`);
  });
  return new Promise((r) => server.listen(0, '127.0.0.1', () => r({ server, url: `http://127.0.0.1:${server.address().port}/` })));
}

async function signIn(page, url) {
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.click('[data-provider="google"]');
  await page.fill('#name-input', 'Alex');
  await page.click('#name-card button[type="submit"]');
  await page.waitForSelector('[data-screen="interests"]:not([hidden])');
  await page.click('.interest[data-id="reading"]');
  await page.click('#interests-go');
  await page.waitForSelector('[data-screen="app"]:not([hidden])');
}

// Both kinds of sign-in pop-up, from the page as it is now.
const popups = (page, other) => page.evaluate(async (other) => {
  const out = {};
  const answer = new Promise((r) => addEventListener('message', (e) => { if (e.origin === new URL(other).origin) r(e.data); }));
  window.open(`${other}google.html`, 'google', 'width=400,height=500');
  out.google = await Promise.race([answer, new Promise((r) => setTimeout(() => r(null), 5000))]);
  const { noteIsolation } = await import(new URL('auth.js', location.href).href);
  const redirect = new URL('redirect.html', location.href).href;
  await noteIsolation(redirect);
  const w = window.open(`${other}ms.html?back=${encodeURIComponent(redirect)}`, 'microsoft', 'width=400,height=500');
  out.microsoft = await new Promise((r) => {
    const started = Date.now();
    const t = setInterval(() => {
      try { const href = w.location.href; if (href.includes('#code=')) { clearInterval(t); w.close(); r(href); return; } } catch { /* still on the other site */ }
      if (Date.now() - started > 8000) { clearInterval(t); r(null); }
    }, 50);
  });
  return out;
}, other);

const isolation = (page) => page.evaluate(async () => {
  const worker = await new Promise((r) => {
    const w = new Worker(URL.createObjectURL(new Blob(['postMessage([self.crossOriginIsolated, typeof SharedArrayBuffer])'], { type: 'text/javascript' })));
    w.onmessage = (e) => { r(e.data); w.terminate(); };
    setTimeout(() => r(null), 3000);
  });
  return { page: self.crossOriginIsolated, shared: typeof SharedArrayBuffer, worker };
});

(async () => {
  const { child, url } = await startServer();
  const other = await startOtherSite();
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
    const page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));

    // The first visit: the page came before the worker, so it isn't isolated.
    await signIn(page, url);
    let iso = await isolation(page);
    console.log('first visit:', JSON.stringify(iso));
    check(iso.page === false, 'the first visit isn\'t isolated (the page came before the worker)');
    let p = await popups(page, other.url);
    console.log('pop-ups, not isolated:', JSON.stringify(p));
    check(p.google?.token === 'abc', 'Google\'s and Apple\'s kind of pop-up answers a page that isn\'t isolated');
    check(/#code=123$/.test(p.microsoft || ''), 'Microsoft\'s kind of pop-up comes back to a page that isn\'t isolated');

    // Once the worker runs the page, it's isolated, and so is a worker it starts.
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload({ waitUntil: 'networkidle' });
    check(await page.evaluate(() => Boolean(navigator.serviceWorker.controller)), 'the offline worker runs the page');
    iso = await isolation(page);
    console.log('after a reload:', JSON.stringify(iso));
    check(iso.page === true && iso.shared === 'function', 'the page is cross-origin isolated (so the models can use several cores)');
    check(iso.worker?.[0] === true && iso.worker?.[1] === 'function', 'and a worker it starts is too (2.1 and 4.4 run in one)');
    p = await popups(page, other.url);
    console.log('pop-ups, isolated:', JSON.stringify(p));
    check(p.google?.token === 'abc', 'Google\'s and Apple\'s kind of pop-up answers an isolated page');
    check(/#code=123$/.test(p.microsoft || ''), 'Microsoft\'s kind of pop-up comes back to an isolated page');

    // A picture from another site (as Wikimedia's are in replies) still loads.
    const photo = await page.evaluate((src) => new Promise((r) => {
      const img = new Image();
      img.referrerPolicy = 'no-referrer';
      img.onload = () => r(img.naturalWidth);
      img.onerror = () => r(0);
      img.src = src;
    }), `${other.url}photo.png`);
    check(photo > 0, 'a picture from another site loads in the isolated page');

    // Coding mode's Run preview still runs the program.
    await page.click('#model-btn');
    await page.click('#model-menu [data-model="claude"]');
    await page.keyboard.press('Escape').catch(() => {});
    await page.click('[data-mode="coding"]');
    await page.click('.chip');
    await page.waitForSelector('.msg.ai .run-code', { timeout: 30000 });
    await page.click('.msg.ai .run-code');
    await page.frameLocator('#run-frame').locator('#hud').waitFor({ timeout: 15000 });
    await page.waitForTimeout(500);
    check(true, 'Run shows the program in the isolated page');
    await page.screenshot({ path: path.join(OUT, 'isolation-run.png') });
    await page.click('#run-modal [data-close]');
  } finally {
    await browser.close();
    child.kill();
    other.server.close();
  }
  const real = errors.filter((e) => !/favicon|ResizeObserver/.test(e));
  if (real.length) console.log('errors:\n' + real.join('\n'));
  check(real.length === 0, `no page errors (${real.length})`);
  console.log(failed ? `${failed} check(s) failed` : 'all checks passed');
  process.exit(failed ? 1 : 0);
})();
