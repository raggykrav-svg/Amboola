// Checks Download the app: the offline worker (sw.js), the install sheet on a computer and an
// iPhone, the browser's install prompt, opening offline, and the button hiding once installed.
//   node .claude/skills/run-amboola-ai/install.cjs <outDir>
const { chromium, devices } = require('playwright');
const { spawn } = require('child_process');
const os = require('os'), fs = require('fs'), path = require('path');
const AI = path.resolve(__dirname, '../../../ai');
const OUT = path.resolve(process.argv[2] || 'amboola-install-shots');
fs.mkdirSync(OUT, { recursive: true });
const errors = [];
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) errors.push(what); };
function startServer() {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'amb-inst-'));
  const child = spawn(process.execPath, ['server.js'], { cwd: AI, env: { ...process.env, PORT: '0', AMBOOLA_FAKE_BRAIN: '1', AMBOOLA_DATA_DIR: dataDir }, stdio: ['ignore', 'pipe', 'inherit'] });
  return new Promise((res) => { let t = ''; child.stdout.on('data', (d) => { t += d; const m = t.match(/http:\/\/localhost:(\d+)/); if (m) res({ child, url: `http://localhost:${m[1]}/` }); }); });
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
const watch = (page, tag) => {
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`${tag}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`${tag} pageerror: ${e.message}`));
};
(async () => {
  const { child, url } = await startServer();
  const browser = await chromium.launch();
  try {
    // Desktop: offline copy, install sheet, the install prompt.
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
    const page = await ctx.newPage(); watch(page, 'desktop');
    await signIn(page, url);
    await page.waitForFunction(() => navigator.serviceWorker?.controller || navigator.serviceWorker.ready.then(() => true), null, { timeout: 10000 });
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload({ waitUntil: 'networkidle' });
    check(await page.evaluate(() => Boolean(navigator.serviceWorker.controller)), 'the offline worker runs the page');
    check(await page.isVisible('#open-install'), 'the Download button shows');
    await page.screenshot({ path: `${OUT}/i1-corner.png`, clip: { x: 0, y: 700, width: 320, height: 160 } });
    await page.click('#open-install');
    await page.waitForSelector('#install-modal:not([hidden]) .install-steps');
    check(/Install Amboola AI/.test(await page.textContent('#install-body')), 'without a prompt it shows the steps for a computer');
    await page.screenshot({ path: `${OUT}/i2-steps.png` });
    // The browser offers installing.
    await page.evaluate(() => {
      const e = new Event('beforeinstallprompt', { cancelable: true });
      e.prompt = () => { window.__prompted = true; };
      e.userChoice = Promise.resolve({ outcome: 'accepted' });
      dispatchEvent(e);
    });
    await page.waitForSelector('#install-go');
    await page.screenshot({ path: `${OUT}/i3-button.png` });
    await page.click('#install-go');
    await page.waitForSelector('.install-ok');
    check(await page.evaluate(() => window.__prompted === true), 'Install asks the browser to install');
    await page.keyboard.press('Escape');
    check(await page.$eval('#install-modal', (m) => m.hidden), 'Escape closes the sheet');
    // Settings has the button too.
    await page.click('#open-settings');
    await page.click('#settings-install');
    check(!(await page.$eval('#install-modal', (m) => m.hidden)) && await page.$eval('#settings-modal', (m) => m.hidden), 'Settings opens the download sheet');
    await page.keyboard.press('Escape');
    // Offline: the app still opens.
    await ctx.setOffline(true);
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('[data-screen="app"]:not([hidden])', { timeout: 10000 });
    check(true, 'offline, the app still opens');
    await page.screenshot({ path: `${OUT}/i4-offline.png` });
    await ctx.setOffline(false);
    await ctx.close();
    // iPhone: Share, Add to Home Screen.
    const ictx = await browser.newContext({ ...devices['iPhone 13'] });
    const ip = await ictx.newPage(); watch(ip, 'iphone');
    await signIn(ip, url);
    await ip.click('#nav-open');
    await ip.click('#open-install');
    await ip.waitForSelector('#install-modal:not([hidden])');
    check(/Add to Home Screen/.test(await ip.textContent('#install-body')), 'on an iPhone it shows Add to Home Screen');
    await ip.screenshot({ path: `${OUT}/i5-iphone.png` });
    await ictx.close();
    // Installed: no Download button.
    const sctx = await browser.newContext({ viewport: { width: 1000, height: 700 } });
    await sctx.addInitScript(() => { const m = matchMedia; window.matchMedia = (q) => (q.includes('standalone') ? { matches: true, addEventListener() {} } : m(q)); });
    const sp = await sctx.newPage(); watch(sp, 'installed');
    await signIn(sp, url);
    check(!(await sp.isVisible('#open-install')), 'in the installed app the Download button hides');
    await sctx.close();
  } catch (e) { errors.push(`script: ${e.message}`); }
  await browser.close(); child.kill();
  console.log(errors.length ? `ERRORS:\n${errors.join('\n')}` : 'no page errors');
})();
