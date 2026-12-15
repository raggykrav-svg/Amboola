// Checks Amboola's own models, Amboola 1.3 and 1.5, in a real browser: they appear in
// the models menu, download to the device with progress, answer on the device (no
// server call, no usage), MEGAcode builds a game with the game kit that passes the
// app's own test, a follow-up changes it, the game is rebuilt from its plan after a
// reload, Settings lists the models with Download and Remove, and on Fast both answer
// within 2 seconds of pressing Send. Also Connect apps'
// "Your devices" and its AI, Messages and MEGAcode groups, and the new-chat greetings.
//   node .claude/skills/run-amboola-ai/own.cjs <outDir>
// Needs ai/own/models/amboola-1.3.bin (trained and exported, see ai/own/README.md).
const { chromium, devices } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const AI = path.resolve(__dirname, '../../../ai');
const OUT = path.resolve(process.argv[2] || 'amboola-own-shots');
fs.mkdirSync(OUT, { recursive: true });
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'amboola-own-'));
const errors = [];
let failed = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed++; };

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
  page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errors.push(`${tag} console: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`${tag} pageerror: ${e.message}`));
};
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
// A time zone where it's 8 AM-ish now, so asking the time checks AM, which Amboola 1.3
// and 1.5 used to get wrong ("It's 6:20 PM." at 6:20 AM, out of habit).
function morningZone(date = new Date()) {
  let ahead = (8 - date.getUTCHours() + 24) % 24; // hours ahead of UTC
  if (ahead > 14) ahead -= 24;
  // Etc/GMT zones count the other way: Etc/GMT-8 is 8 hours ahead of UTC.
  return ahead === 0 ? 'Etc/UTC' : `Etc/GMT${ahead > 0 ? '-' : '+'}${Math.abs(ahead)}`;
}
// The newest reply, once it's finished (and its test, when it has one).
async function lastReply(page, timeout = 120000) {
  await page.waitForSelector('.msg.ai:last-child .actions', { timeout });
  return clean(await page.textContent('.msg.ai:last-child .md').catch(() => ''));
}
// Times one answer on the page itself, from the click on Send to the finished reply
// (timing it from here would add Playwright's own steps, a few hundred ms).
async function timedAnswer(page, question) {
  await page.fill('#input', question);
  await page.evaluate(() => {
    const before = document.querySelectorAll('.msg.ai').length;
    window.answerTime = new Promise((resolve) => {
      let sent = 0;
      document.querySelector('#send').addEventListener('click', () => { sent = performance.now(); }, { once: true, capture: true });
      const watch = new MutationObserver(() => {
        const all = document.querySelectorAll('.msg.ai');
        if (sent && all.length > before && all[all.length - 1].querySelector('.actions')) {
          watch.disconnect();
          resolve(Math.round(performance.now() - sent));
        }
      });
      watch.observe(document.body, { subtree: true, childList: true });
    });
  });
  await page.click('#send');
  const ms = await page.evaluate(() => window.answerTime);
  return { ms, reply: await lastReply(page, 20000) };
}
// Small talk comes from memory with the real time filled in: the model must say it as it
// is, AM or PM included (it's morning here, see morningZone).
async function tellsTime(page, who) {
  await page.fill('#input', 'What time is it?');
  await page.click('#send');
  const reply = await lastReply(page);
  const clock = await page.evaluate(() => [0, -60000].map((ms) => {
    const d = new Date(Date.now() + ms);
    return `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${d.getHours() < 12 ? 'AM' : 'PM'}`;
  }));
  console.log(`${who}: what time is it? -> ${reply} (now ${clock[0]})`);
  check(clock.some((c) => reply.includes(c)), `${who} tells the right time, AM or PM included`);
}
// On Fast, an answer is finished within 2 seconds of pressing Send.
async function fastAnswers(page, id) {
  await page.click('#new-chat');
  await page.click('#model-btn');
  await page.dblclick(`[data-model="${id}"]`);
  await page.waitForSelector('[data-level="fast"]');
  await page.click('[data-level="fast"]');
  await page.fill('#input', 'hi');
  await page.click('#send');
  await lastReply(page); // the model is ready after this one
  let worst = 0;
  for (const q of ['what is a volcano?', 'tell me about the moon', 'how do airplanes fly?', 'tell me a story about a dragon', 'who was albert einstein?']) {
    const { ms, reply } = await timedAnswer(page, q);
    worst = Math.max(worst, ms);
    console.log(`${id} Fast: ${q} -> ${reply.slice(0, 120)} (${ms} ms)`);
  }
  check(worst < 2000, `Amboola ${id} answers within 2 seconds on Fast (slowest ${worst} ms from Send to the finished answer)`);
}

(async () => {
  if (!fs.existsSync(path.join(AI, 'own/models/amboola-1.3.bin'))) throw new Error('ai/own/models/amboola-1.3.bin is missing: train and export Amboola 1.3 first');
  const { child, url } = await startServer();
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, timezoneId: morningZone() });
    const page = await ctx.newPage();
    watch(page, 'desktop');
    const asked = [];
    page.on('request', (r) => { if (r.url().includes('/api/chat')) asked.push(r.url()); });
    const shot = async (p, name) => { await p.waitForTimeout(300); await p.screenshot({ path: path.join(OUT, `${name}.png`) }); console.log(`shot ${name}.png`); };

    await page.goto(url, { waitUntil: 'networkidle' });
    await page.click('[data-provider="google"]');
    await page.fill('#name-input', 'Alex');
    await page.click('#name-card button[type="submit"]');
    await page.click('#interests-skip');
    await page.waitForSelector('[data-screen="app"]:not([hidden])');

    // Greetings: a different one for each new chat.
    const greetings = new Set();
    for (let i = 0; i < 8; i++) {
      const g = await page.textContent('#greeting');
      greetings.add(g);
      check(g.includes('Alex'), `greeting has the name: ${g}`);
      await page.click('#new-chat');
    }
    check(greetings.size >= 5, `${greetings.size} different greetings in 8 new chats`);

    // Connect apps: your devices, and the AI, Messages and MEGAcode groups.
    await page.click('#open-apps');
    const labels = await page.$$eval('#apps-results .group-label', (els) => els.map((e) => e.textContent));
    check(labels[0] === 'Your devices', `Connect apps starts with Your devices (${labels.join(' | ')})`);
    for (const l of ['AI assistants', 'Messages', 'For MEGAcode: code, games and 3D', 'Find your devices']) check(labels.includes(l), `group ${l}`);
    console.log('device:', clean(await page.textContent('.device-card')));
    await shot(page, 'own-01-apps');
    for (const [q, id] of [['telegram', 'telegram'], ['ai', 'chatgpt'], ['blender', 'blender'], ['unreal', 'unreal'], ['megacode', 'github'], ['find my ipad', 'findmy']]) {
      await page.fill('#apps-search', q);
      check(Boolean(await page.$(`#apps-results [data-app="${id}"]`)), `searching "${q}" finds ${id}`);
    }
    await shot(page, 'own-02-apps-search');
    // Connect GitHub, for MEGAcode.
    await page.fill('#apps-search', 'github');
    await page.click('[data-app="github"]');
    const [tab] = await Promise.all([ctx.waitForEvent('page'), page.click('[data-continue="github"]')]);
    await tab.close();
    await page.click('[data-confirm="github"]');
    await page.click('#apps-modal [data-close]');

    // The models menu: Amboola's own models, on the device.
    await page.click('#model-btn');
    await page.waitForSelector('[data-model="1.3"]');
    const titles = await page.$$eval('#model-menu .menu-title', (els) => els.map((e) => e.textContent));
    check(titles.some((t) => /Trained from zero/.test(t)), `menu groups: ${titles.join(' | ')}`);
    console.log('1.3 tag:', clean(await page.textContent('[data-own-tag="1.3"]')));
    await shot(page, 'own-03-menu');
    await page.click('[data-model="1.3"]');
    await page.waitForTimeout(500);
    console.log('toast:', clean(await page.textContent('#toast')));
    check(/1\.3/.test(await page.textContent('#model-btn')), 'Amboola 1.3 picked');
    console.log('fine print:', clean(await page.textContent('#fine-print')));

    // A chat on the device: the first answer waits for the download.
    await page.fill('#input', 'hi');
    await page.click('#send');
    await page.waitForSelector('.msg.ai:last-child .thinking');
    await page.waitForTimeout(150);
    console.log('while it gets ready:', clean(await page.textContent('.msg.ai:last-child .thinking')));
    let t0 = Date.now();
    let reply = await lastReply(page);
    console.log(`hi -> ${reply} (${Date.now() - t0} ms)`);
    check(reply.length > 0, 'Amboola 1.3 answered');
    console.log('tag:', clean(await page.textContent('.msg.ai:last-child .reply-tag')));
    await page.fill('#input', 'what is a volcano');
    await page.click('#send');
    t0 = Date.now();
    reply = await lastReply(page);
    console.log(`volcano -> ${reply.slice(0, 160)}… (${Date.now() - t0} ms)`);
    check(/volcano/i.test(reply), 'it knows about volcanoes (its memory)');
    await tellsTime(page, 'Amboola 1.3 on Medium');
    await shot(page, 'own-04-chat');
    check(asked.length === 0, `no message went to the server (${asked.length})`);

    // MEGAcode: a game from the game kit, tested by the app.
    await page.click('#new-chat');
    await page.click('#model-btn');
    await page.dblclick('[data-model="1.3"]');
    await page.waitForSelector('[data-level="megacode"]');
    await shot(page, 'own-05-levels');
    check(!(await page.$('#model-menu .menu-row.level .tag:text("Counts as")')), 'no "Counts as 5 messages" on the own MEGAcode');
    await page.click('[data-level="megacode"]');
    console.log('toast:', clean(await page.textContent('#toast')));
    await page.fill('#input', 'make a racing game with a blue car at night');
    await page.click('#send');
    t0 = Date.now();
    await page.waitForSelector('.msg.ai:last-child .test-strip.ok, .msg.ai:last-child .test-strip.bad', { timeout: 120000 });
    console.log(`game built and tested in ${Date.now() - t0} ms:`, clean(await page.textContent('.msg.ai:last-child .test-strip')));
    check(Boolean(await page.$('.msg.ai:last-child .test-strip.ok')), 'the game passed its test');
    console.log('words:', clean(await page.textContent('.msg.ai:last-child .md p')));
    await shot(page, 'own-06-game');
    await page.click('.msg.ai:last-child .run-code');
    await page.waitForSelector('#run-modal:not([hidden])');
    await page.waitForTimeout(800);
    const frame = page.frame('run-frame');
    await frame.click('button').catch(() => {});
    await page.keyboard.down('ArrowLeft');
    await page.waitForTimeout(1500);
    await page.keyboard.up('ArrowLeft');
    await shot(page, 'own-07-run');
    await page.click('#run-modal [data-close]');

    // A follow-up changes the game.
    await page.fill('#input', 'make it faster and add a shield');
    await page.click('#send');
    await page.waitForSelector('.msg.ai:last-child .test-strip.ok, .msg.ai:last-child .test-strip.bad', { timeout: 120000 });
    const said = clean(await page.textContent('.msg.ai:last-child .md p'));
    console.log('follow-up:', said);
    check(/faster/.test(said) && /shield/.test(said), 'the follow-up says what changed');
    check(Boolean(await page.$('.msg.ai:last-child .test-strip.ok')), 'the changed game passed its test');

    // Saved as plans, built again after a reload.
    const stored = await page.evaluate(() => Object.entries(localStorage).filter(([k]) => k.includes(':chats:')).map(([, v]) => v.length));
    console.log('stored chats:', stored, 'characters');
    check(stored[0] < 40000, 'games are stored as their plans, not their code');
    await page.reload({ waitUntil: 'networkidle' });
    await page.click('.chat-item');
    await page.waitForSelector('.msg.ai:last-child .run-code');
    check((await page.$$('.msg.ai .run-code')).length === 2, 'both games are back after a reload');
    // After a reload the model comes from the device: nothing downloads.
    await page.click('#model-btn');
    await page.waitForSelector('[data-own-tag="1.3"]');
    await page.waitForTimeout(300);
    const tag = clean(await page.textContent('[data-own-tag="1.3"]'));
    console.log('1.3 after a reload:', tag);
    check(!/Downloading/.test(tag), 'after a reload it is read from the device, not downloaded');
    await page.keyboard.press('Escape');
    await page.mouse.click(700, 120);

    // Settings: the own models, with Download and Remove.
    await page.click('#open-settings');
    await page.waitForSelector('#own-list .own-row');
    await page.waitForTimeout(400);
    for (const row of await page.$$('#own-list .own-row')) console.log('settings:', clean(await row.textContent()));
    await page.$eval('#own-list', (el) => el.scrollIntoView());
    await shot(page, 'own-08-settings');
    await page.click('[data-own-remove="1.3"]');
    await page.waitForSelector('[data-own-get="1.3"]');
    console.log('after Remove:', clean(await page.textContent('#own-list .own-row:has([data-own-get="1.3"])')));
    check(Boolean(await page.$('[data-own-get="1.3"]')), 'Remove takes it off the device');
    await page.click('[data-own-get="1.3"]');
    await page.waitForSelector('[data-own-remove="1.3"]', { timeout: 60000 });
    check(true, 'Download puts it back');
    await page.click('#settings-modal [data-close]');

    // Amboola 1.5, once it's trained: it downloads and answers on the device too.
    if (fs.existsSync(path.join(AI, 'own/models/amboola-1.5.bin'))) {
      await page.click('#new-chat');
      await page.click('#model-btn');
      await page.dblclick('[data-model="1.5"]');
      await page.waitForSelector('[data-level="fast"]');
      await page.click('[data-level="fast"]');
      await page.fill('#input', 'who are you?');
      await page.click('#send');
      const t15 = Date.now();
      const who = await lastReply(page);
      console.log(`1.5: who are you? -> ${who} (${Date.now() - t15} ms, download included)`);
      check(/Amboola 1\.5/.test(who), 'Amboola 1.5 answers and says its name');
      await page.fill('#input', 'who was albert einstein');
      await page.click('#send');
      const einstein = await lastReply(page);
      console.log(`1.5: who was albert einstein -> ${einstein.slice(0, 160)}…`);
      check(/physic|relativity|scientist/i.test(einstein), 'Amboola 1.5 knows about Albert Einstein (its memory)');
      await tellsTime(page, 'Amboola 1.5 on Fast');
      check(asked.length === 0, `Amboola 1.5 sent nothing to the server (${asked.length})`);
      await shot(page, 'own-08b-amboola-1.5');
      await fastAnswers(page, '1.5');
      await fastAnswers(page, '1.3');
      await shot(page, 'own-08c-fast');
    } else console.log('(Amboola 1.5 is not trained yet: its check is skipped)');

    // A phone: the models sheet.
    const phone = await browser.newContext({ ...devices['iPhone 13'] });
    const p = await phone.newPage();
    watch(p, 'phone');
    await p.goto(url, { waitUntil: 'networkidle' });
    await p.click('[data-provider="apple"]');
    await p.fill('#name-input', 'Sam');
    await p.click('#name-card button[type="submit"]');
    await p.click('#interests-skip');
    await p.click('#model-btn');
    await p.waitForSelector('[data-model="1.5"]');
    await shot(p, 'own-09-phone-menu');
    await p.click('#model-menu [data-model="4.4"]');
    await p.click('#nav-open');
    await p.click('#open-apps');
    console.log('phone device:', clean(await p.textContent('.device-card strong')));
    check(/iPhone/.test(await p.textContent('.device-card strong')), 'the phone is named iPhone');
    await shot(p, 'own-10-phone-apps');
    await phone.close();
  } finally {
    await browser.close();
    child.kill();
  }
  console.log(errors.length ? `page errors:\n${errors.join('\n')}` : 'no page errors');
  console.log(failed ? `${failed} checks FAILED` : 'all checks passed');
  process.exitCode = failed || errors.length ? 1 : 0;
})().catch((e) => { console.error(e); process.exit(1); });
