// Starts Amboola AI with canned demo replies (no Claude account needed), clicks
// through it in Chromium and saves screenshots.
//   node .claude/skills/run-amboola-ai/driver.cjs <outDir>
// Needs `npm install` in ai/ once. Prints each shot, then "no page errors" or the errors.
const { chromium, devices } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const AI = path.resolve(__dirname, '../../../ai');
const OUT = path.resolve(process.argv[2] || 'amboola-ai-shots');
fs.mkdirSync(OUT, { recursive: true });
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'amboola-ai-'));
const errors = [];

function startServer() {
  const child = spawn(process.execPath, ['server.js'], {
    cwd: AI,
    env: { ...process.env, PORT: '0', AMBOOLA_FAKE_BRAIN: '1', AMBOOLA_DATA_DIR: dataDir },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  return new Promise((resolve, reject) => {
    let text = '';
    child.stdout.on('data', (d) => {
      text += d;
      const m = text.match(/http:\/\/localhost:(\d+)/);
      if (m) resolve({ child, url: `http://localhost:${m[1]}/` });
    });
    child.on('exit', (code) => reject(new Error(`server exited (${code}); did you run npm install in ai/?`)));
  });
}

const watch = (page, tag) => {
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${tag} console: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`${tag} pageerror: ${e.message}`));
};

(async () => {
  const { child, url } = await startServer();
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    watch(page, 'desktop');
    const shot = async (p, name) => { await p.waitForTimeout(300); await p.screenshot({ path: path.join(OUT, `${name}.png`) }); console.log(`shot ${name}.png`); };

    await page.goto(url, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await shot(page, '01-signin');
    await page.click('[data-provider="google"]');            // demo sign-in: asks for a name
    await page.fill('#name-input', 'Alex');
    await page.click('#name-card button[type="submit"]');
    await page.waitForSelector('[data-screen="interests"]:not([hidden])');
    await page.click('.interest[data-id="reading"]');
    await page.click('.interest[data-id="discovering"]');
    await shot(page, '02-interests');
    await page.click('#interests-go');
    await page.waitForSelector('[data-screen="app"]:not([hidden])');
    console.log('greeting:', await page.textContent('#greeting'));
    await shot(page, '03-home');
    await page.fill('#input', 'Search the news and plan my week');
    await page.click('#send');
    await page.waitForSelector('.msg.ai .actions', { timeout: 15000 });
    await shot(page, '04-chat');
    await page.click('#open-apps');
    await page.fill('#apps-search', 'music');
    await shot(page, '05-apps-search');
    await page.click('[data-app="spotify"]');
    await shot(page, '06-app-detail');
    await page.click('#apps-modal [data-close]');
    await page.click('#open-settings');
    await shot(page, '07-settings');

    const phone = await browser.newContext({ ...devices['iPhone 13'], storageState: await ctx.storageState() });
    const p = await phone.newPage();
    watch(p, 'phone');
    await p.goto(url, { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    await shot(p, '08-phone-home');
    await p.click('#nav-open');
    await shot(p, '09-phone-menu');
  } finally {
    await browser.close();
    child.kill();
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
  console.log(errors.length ? errors.join('\n') : 'no page errors');
})().catch((e) => { console.error(e); process.exit(1); });
