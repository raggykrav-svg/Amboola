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
    // Demo replies 3 times slower, so several chats are still answering in the many-chats shot.
    env: { ...process.env, PORT: '0', AMBOOLA_FAKE_BRAIN: '1', AMBOOLA_FAKE_SLOW: '3', AMBOOLA_DATA_DIR: dataDir },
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

// Errors the demo programs make on purpose in the test and Run frames (Playwright reports
// frame errors as page errors too): the buggy game, the error put into Run, the endless loop.
const EXPECTED = /drawTrail is not defined|reading 'score'|the loop on line \d+ ran for over 3 seconds/;
const watch = (page, tag) => {
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${tag} console: ${m.text()}`); });
  page.on('pageerror', (e) => { if (!EXPECTED.test(e.message)) errors.push(`${tag} pageerror: ${e.message}`); });
};
const text = async (page, sel) => (await page.textContent(sel)).replace(/\s+/g, ' ').trim();

(async () => {
  const { child, url } = await startServer();
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, acceptDownloads: true });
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
    // These checks use the Amboola server's stand-in brain, so they pick Claude (the default,
    // Amboola 2.1, runs on the device: open.cjs checks that).
    await page.click('#model-btn');
    await page.click('#model-menu [data-model="claude"]');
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
    await page.click('#settings-modal [data-close]');

    // The model button: one click picks a model, a double-click shows its levels.
    await page.click('#new-chat');
    await page.click('#model-btn');
    await shot(page, '08-models');
    await page.dblclick('[data-model="claude"]');
    await page.waitForSelector('[data-level="megacode"]');
    await shot(page, '09-levels');
    await page.click('[data-level="megacode"]');                // locked: opens GitHub in Connect apps
    await page.waitForSelector('#apps-modal:not([hidden]) [data-continue="github"]');
    const [tab] = await Promise.all([ctx.waitForEvent('page'), page.click('[data-continue="github"]')]);
    await tab.close();
    await page.click('[data-confirm="github"]');
    console.log('toast:', await page.textContent('#toast'));
    await page.click('#apps-modal [data-close]');
    console.log('model button:', (await page.textContent('#model-btn')).trim());

    // Coding mode, a MEGAcode reply with a game, and the Run preview.
    await page.click('[data-mode="coding"]');
    await shot(page, '10-coding-home');
    await page.click('.chip');
    await page.waitForSelector('.elapsed');
    await shot(page, '11-megacode-building');
    await page.waitForSelector('.msg.ai .run-code', { timeout: 20000 });
    await page.waitForSelector('.msg.ai .actions');
    await page.evaluate(() => { document.querySelector('.msg.ai .code').scrollIntoView({ block: 'center' }); });
    await shot(page, '12-coding-reply');
    await page.click('.msg.ai .run-code');
    const game = page.frameLocator('#run-frame');
    await game.locator('#hud').waitFor();
    await page.waitForTimeout(500);
    await shot(page, '13-run-preview');
    const run = page.frame('run-frame');
    console.log('run sandbox:', await run.evaluate(() => {
      let parent = 'blocked';
      try { parent = window.parent.document.title; } catch { /* sealed off, as it should be */ }
      localStorage.setItem('best', '3');
      return { parent, storage: localStorage.getItem('best'), origin: origin };
    }));
    await page.click('#run-modal [data-close]');

    // Tests and fixes: the app tests every program Amboola writes, in the test window at
    // the top right, and sends the problems back to Amboola (2 fixes on its own, 1 message each).
    await page.click('#model-btn');
    await page.click('[data-levels="claude"]');
    await page.click('[data-level="medium"]');                 // Medium uses 1 message, MEGAcode 5
    await page.waitForSelector('.msg.ai .test-strip.ok', { timeout: 60000 }); // the MEGAcode game's test
    await page.click('#new-chat');
    await page.fill('#input', 'Make a buggy game with a red ball'); // "buggy": the demo game gets a bug
    await page.click('#send');
    await page.waitForSelector('#test-bay:not([hidden])', { timeout: 30000 });
    await shot(page, '14-testing');
    await page.waitForSelector('.msg.report', { timeout: 30000 });
    console.log('test:', await text(page, '.msg.ai .test-strip'), '|', await text(page, '.msg.report'));
    await page.waitForSelector('.msg.ai:last-child .test-strip.ok', { timeout: 60000 });
    console.log('after the fix:', await text(page, '.msg.ai:last-child .edit-name'), '|', await text(page, '.msg.ai:last-child .test-strip'));
    await page.evaluate(() => document.querySelector('.msg.ai .test-strip').scrollIntoView({ block: 'start' }));
    await shot(page, '15-test-and-auto-fix');
    // A change comes as an edit (only the changed lines), applied to the newest program.
    await page.fill('#input', 'make it faster with more dots');
    await page.click('#send');
    await page.waitForSelector('.msg.ai:last-child .edit-card:not(.drafting)', { timeout: 30000 });
    await page.waitForSelector('.msg.ai:last-child .test-strip.ok', { timeout: 60000 });
    await page.click('.msg.ai:last-child .edit-toggle');
    await page.evaluate(() => document.querySelector('.msg.ai:last-child .edit-card').scrollIntoView({ block: 'center' }));
    await shot(page, '16-edit');
    // A problem while playing in Run shows in a bar with Fix.
    await page.click('.msg.ai:last-child .edit-card .run-code');
    await page.frameLocator('#run-frame').locator('#hud').waitFor();
    await page.frame('run-frame').evaluate(() => { setTimeout(() => { null.score += 1; }, 50); });
    await page.waitForSelector('#run-errors:not([hidden])', { timeout: 5000 });
    console.log('run error bar:', await text(page, '#run-errors-text'));
    await shot(page, '17-run-error');
    await page.click('#run-fix');
    await page.waitForSelector('.msg.ai:last-child .actions', { timeout: 30000 });
    // An endless loop is stopped after 3 seconds (the app pauses, it doesn't freeze), reported and fixed.
    await page.click('#new-chat');
    await page.fill('#input', 'Make a game that freezes');     // "freezes": the demo game gets an endless loop
    await page.click('#send');
    await page.waitForSelector('.msg.report', { timeout: 40000 });
    console.log('endless loop:', await text(page, '.msg.ai .test-strip'));
    await page.waitForSelector('.msg.ai:last-child .test-strip.ok', { timeout: 60000 });
    await page.evaluate(() => document.querySelector('.msg.ai .test-strip').scrollIntoView({ block: 'start' }));
    await shot(page, '18-endless-loop');

    // Many chats at once: up to 10 answer together, and 5 of them can be coding.
    const send = async (text) => { await page.click('#new-chat'); await page.fill('#input', text); await page.click('#send'); };
    for (let i = 1; i <= 5; i++) await send(`Build me game number ${i}`);
    await send('Build me game number 6');                      // a 6th coding chat has to wait
    console.log('6th coding chat:', await page.textContent('#toast'));
    await page.click('[data-mode="chat"]');
    await send('Plan my week');
    await send('Draw me a picture of a dragon flying over a city at night');
    console.log('chats:', await page.textContent('#chats-label'), '| live dots:', await page.locator('.chat-item .live-dot').count());
    await shot(page, '19-many-chats');

    // Pictures: drawn as SVG, shown as a picture, saved as a PNG, opened big.
    await page.waitForSelector('.pic img', { timeout: 20000 });
    console.log('picture:', JSON.stringify(await page.$eval('.pic img', (img) => [img.alt, img.naturalWidth, img.naturalHeight])),
      '| buttons:', (await page.$$eval('.pic-bar button', (bs) => bs.map((b) => b.textContent.trim()))).join(', '));
    await shot(page, '20-picture');
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('.pic-save')]);
    const saved = path.join(OUT, download.suggestedFilename());
    await download.saveAs(saved);
    const png = fs.readFileSync(saved);
    console.log('saved:', path.basename(saved), png.slice(1, 4).toString() === 'PNG' ? `PNG ${png.readUInt32BE(16)}x${png.readUInt32BE(20)}` : 'NOT A PNG');
    await page.click('.pic-open');
    await page.waitForSelector('#pic-modal:not([hidden])');
    await shot(page, '21-picture-viewer');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.querySelector('.chat-item .live-dot'), null, { timeout: 60000 });
    console.log('all answered:', await page.textContent('#chats-label'));

    const phone = await browser.newContext({ ...devices['iPhone 13'], storageState: await ctx.storageState() });
    const p = await phone.newPage();
    watch(p, 'phone');
    await p.goto(url, { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    await shot(p, '22-phone-home');
    await p.click('#model-btn');
    await p.click('[data-levels="claude"]');
    await shot(p, '23-phone-levels');
    await p.click('[data-level="fast"]');
    await p.click('#nav-open');
    await shot(p, '24-phone-menu');
    await p.click('.chat-item:has-text("Draw me a picture")');
    await p.waitForSelector('.pic img');
    await p.evaluate(() => document.querySelector('.pic').scrollIntoView({ block: 'center' }));
    await shot(p, '25-phone-picture');
    await p.click('#nav-open');
    await p.click('.chat-item:has-text("game number 1")');
    await p.click('.msg.ai .run-code');
    await p.frameLocator('#run-frame').locator('#hud').waitFor();
    await shot(p, '26-phone-run');
  } finally {
    await browser.close();
    child.kill();
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
  console.log(errors.length ? errors.join('\n') : 'no page errors');
})().catch((e) => { console.error(e); process.exit(1); });
