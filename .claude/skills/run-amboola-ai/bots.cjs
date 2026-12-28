// Checks Amboola Bot (ai/?bot) in a real browser: the room with the bot, one simple chat with no
// models to see, pictures of the things an answer lists, buttons that open apps, a job with a
// time that builds a game and keeps making it better until the time is up, and the bot asleep
// in bed when the app opens after a while. The models (a stand-in for open/worker.js, as in
// pro.cjs), Wikipedia and its pictures are stand-ins: no request leaves the machine.
//   node .claude/skills/run-amboola-ai/bots.cjs <outDir>
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path');
const AI = path.resolve(__dirname, '../../../ai');
const OUT = path.resolve(process.argv[2] || 'amboola-bot-shots');
fs.mkdirSync(OUT, { recursive: true });
const errors = [];
let failed = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed++; };
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();

function startServer(data) {
  const child = spawn(process.execPath, ['server.js'], {
    cwd: AI,
    env: { ...process.env, PORT: '0', AMBOOLA_FAKE_BRAIN: '1', AMBOOLA_DATA_DIR: data },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  return new Promise((res, rej) => {
    let t = '';
    child.stdout.on('data', (d) => { t += d; const m = t.match(/http:\/\/localhost:(\d+)/); if (m) res({ child, url: `http://localhost:${m[1]}/` }); });
    child.on('exit', (code) => rej(new Error(`server exited (${code})`)));
  });
}

// The stand-in for open/worker.js: a list of Ghana's foods, and a pro build of a racing game
// (a plan, the game, "All done." to the review), and for each round of a job an edit that
// changes "// round N-1" to "// round N".
const FAKE_WORKER = String.raw`
const log = (entry) => fetch('/__open-log', { method: 'POST', body: JSON.stringify(entry) }).catch(() => {});
const fence = (lang, code) => '\x60\x60\x60' + lang + '\n' + code + '\n\x60\x60\x60';
const GAME = '<!DOCTYPE html>\n<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Racer</title>\n<style>body{margin:0;background:#111;color:#fff;font-family:sans-serif} canvas{display:block;margin:0 auto;background:#333}</style></head>\n<body><canvas id="c" width="480" height="300"></canvas>\n<script>\n// round 0\nconst c = document.getElementById(\'c\'), g = c.getContext(\'2d\');\nlet x = 220, t = 0;\naddEventListener(\'keydown\', (e) => { if (e.key === \'ArrowLeft\') x -= 12; if (e.key === \'ArrowRight\') x += 12; });\nfunction frame() { t++; g.fillStyle = \'#333\'; g.fillRect(0, 0, 480, 300); g.fillStyle = \'#fff\'; for (let i = 0; i < 6; i++) g.fillRect(236, ((t * 4 + i * 60) % 360) - 60, 8, 30); g.fillStyle = \'#e5132b\'; g.fillRect(x, 240, 40, 50); requestAnimationFrame(frame); }\nframe();\n</' + 'script></body></html>';
const PLAN = '**Name:** Racer\n**Features:**\n- a red car on a road\n- arrow keys move it\n**Controls:** left and right arrows\n**Look:** dark road, white lines\n**Parts:** frame()';
const GHANA = 'Ghana has lots of tasty food! Here are some to try:\n\n- **Jollof rice**: rice cooked in a spicy tomato sauce.\n- **Fufu**: soft dough made from cassava and plantain, eaten with soup.\n- **Waakye**: rice and beans cooked together.\n- **Kelewele**: spicy fried plantain.\n- **Banku**: fermented corn and cassava dough.\n\nStart with jollof rice: it is the easiest to make at home!';
function answer(messages) {
  const last = String(messages.at(-1).content);
  let m;
  if (/Before writing any code, plan the program/.test(last)) return PLAN;
  if (/^Good plan\. Now write/.test(last)) return 'Here is a racing game.\n\n' + fence('html', GAME) + '\n\nUse the arrow keys to drive.';
  if (/\[Automatic review from the Amboola app/.test(last)) return 'All done.';
  const space = /space game/i.test(String(messages.find((x) => x.role === 'user')?.content || ''));
  if (/The screen was off, so the app couldn't play/.test(last) && /let 5x = 1;/.test(last)) {
    return fence('edit', '<<<<<<< SEARCH\nlet 5x = 1;\n=======\nlet x5 = 1;\n>>>>>>> REPLACE') + '\n\nA variable name started with a number. Fixed.';
  }
  if ((m = /Round (\d+) of your job/.exec(last))) {
    const n = Number(m[1]);
    // The space game's round 2 has a mistake (a name can't start with a number).
    const add = space && n === 2 ? '\nlet 5x = 1;' : '';
    return fence('edit', '<<<<<<< SEARCH\n// round ' + (n - 1) + '\n=======\n// round ' + n + add + '\n>>>>>>> REPLACE') + '\n\nI made the road better.';
  }
  if (/ghana food/i.test(last)) return GHANA;
  return 'Hello! How can I help?';
}
const stopped = new Set();
self.onmessage = async (e) => {
  const m = e.data || {};
  if (m.type === 'load') {
    log({ type: 'load', model: m.model });
    postMessage({ type: 'device', model: m.model, device: 'wasm' });
    postMessage({ type: 'ready', model: m.model, info: { device: 'wasm', dtype: 'q4' } });
  } else if (m.type === 'warm') {
    postMessage({ type: 'speed', model: m.model, read: 1, write: 4 });
  } else if (m.type === 'stop') {
    stopped.add(m.job);
  } else if (m.type === 'ask') {
    const text = answer(m.messages);
    const system = m.messages.filter((x) => x.role === 'system').map((x) => String(x.content)).join('\n') + '\n' + String(m.prefix || '');
    const said = String(m.messages.at(-1).content);
    log({ type: 'ask', model: m.model, last: said.slice(0, 80), quick: /The screen was off/.test(said) ? (said.match(/\d+\. .*$/m) || [''])[0] : '', limitMs: m.limitMs || 0, maxTokens: m.maxTokens || 0, bot: /an AMBOOLA bot in Amboola Bot/.test(system) ? (/You are (\S+), an AMBOOLA bot/.exec(system) || [])[1] : '' });
    for (const piece of text.match(/[\s\S]{1,60}/g) || []) {
      if (stopped.has(m.job)) break;
      postMessage({ type: 'text', job: m.job, text: piece });
      await new Promise((r) => setTimeout(r, 25));
    }
    postMessage({ type: 'done', job: m.job, text, cut: false, late: false, stopped: stopped.has(m.job), readTokens: 20, cachedTokens: 300, speed: { read: 1, write: 4 } });
  }
};
`;

// Wikipedia's answers for the five foods: an article each, with its main picture.
const FOODS = ['Jollof rice', 'Fufu', 'Waakye', 'Kelewele', 'Banku'];
const commons = (name) => `https://commons.wikimedia.org/wiki/File:${name.replace(/ /g, '_')}`;
const thumb = (name) => `https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/${encodeURIComponent(name.replace(/ /g, '_'))}/960px-${encodeURIComponent(name.replace(/ /g, '_'))}`;
const fileInfo = (name) => ({
  title: `File:${name}`,
  imageinfo: [{ url: thumb(name), thumburl: thumb(name), thumbwidth: 960, thumbheight: 720, width: 2000, height: 1500, mime: 'image/jpeg', descriptionurl: commons(name),
    extmetadata: { Artist: { value: 'Ama Owusu' }, LicenseShortName: { value: 'CC BY-SA 4.0' } } }],
});

(async () => {
  const profile = path.join(OUT, 'profile'), data = path.join(OUT, 'data');
  for (const d of [profile, data]) { fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); }
  const { child, url } = await startServer(data);
  const photo = fs.readFileSync(path.join(AI, 'bots/faces/dash.webp'));
  const asks = [];
  const searched = [];
  const outside = [];
  let ctx, page;
  const open = async (tag, { awayMs = 0, size = { width: 1280, height: 860 } } = {}) => {
    ctx = await chromium.launchPersistentContext(profile, { viewport: size, deviceScaleFactor: 1 });
    // The screen wake lock, recorded: 'screen' when it's asked for, 'release' when it's let go.
    await ctx.addInitScript(() => {
      window.__wake = [];
      const wakeLock = { request: async (type) => {
        const lock = new EventTarget();
        lock.type = type;
        lock.released = false;
        lock.release = async () => { if (!lock.released) { lock.released = true; window.__wake.push('release'); lock.dispatchEvent(new Event('release')); } };
        window.__wake.push(type);
        return lock;
      } };
      Object.defineProperty(Navigator.prototype, 'wakeLock', { configurable: true, get: () => wakeLock });
    });
    // Away for a while: the app last saved that long ago.
    if (awayMs) {
      await ctx.addInitScript((ms) => {
        try {
          const id = JSON.parse(localStorage.getItem('amboola-ai:session'));
          if (id) localStorage.setItem(`amboola-ai:alive:${id}`, JSON.stringify(Date.now() - ms));
        } catch { /* not signed in */ }
      }, awayMs);
    }
    // Nothing else may leave the machine (fonts and the 3D kit's files aside). Added first, as
    // Playwright tries the routes added last first, so this one only gets what the others don't.
    await ctx.route(/^https:\/\//, (route) => {
      const u = route.request().url();
      if (!/^https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net)\//.test(u)) outside.push(u);
      return route.abort();
    });
    await ctx.route(/\/open\/worker\.js(\?|$)/, (route) => route.fulfill({ status: 200, contentType: 'text/javascript', body: FAKE_WORKER }));
    await ctx.route(/\/__open-log$/, (route) => {
      try { asks.push(JSON.parse(route.request().postData() || '{}')); } catch { /* not ours */ }
      return route.fulfill({ status: 204, body: '' });
    });
    await ctx.route(/^https:\/\/en\.wikipedia\.org\/w\/api\.php/, (route) => {
      const q = Object.fromEntries(new URL(route.request().url()).searchParams);
      let pages = [];
      if (q.generator === 'search' && !/extracts/.test(q.prop || '')) {
        searched.push(q.gsrsearch);
        const name = FOODS.find((f) => f.toLowerCase() === String(q.gsrsearch).toLowerCase());
        if (name) pages = [{ index: 1, title: name, pageimage: `${name.replace(/ /g, '_')}.jpg`, thumbnail: { source: thumb(`${name}.jpg`) }, description: 'Food from Ghana', fullurl: `https://en.wikipedia.org/wiki/${name.replace(/ /g, '_')}` }];
      } else if (q.prop === 'imageinfo') {
        pages = q.titles.split('|').map((t) => fileInfo(t.slice(5).replace(/_/g, ' ')));
      }
      return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ query: { pages } }) });
    });
    await ctx.route(/^https:\/\/(upload|thumb)\.wikimedia\.org\//, (route) => route.fulfill({ status: 200, contentType: 'image/webp', body: photo }));
    page = ctx.pages()[0] || await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|404|net::ERR_FAILED/.test(m.text())) errors.push(`${tag}: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`${tag} pageerror: ${e.message}`));
    await page.goto(`${url}?bot`, { waitUntil: 'domcontentloaded' });
  };
  const close = async () => { await page.close(); await ctx.close(); };
  const shot = async (name) => { await page.waitForTimeout(300); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); console.log(`shot ${name}.png`); };
  const mood = () => page.getAttribute('#bot-room', 'data-mood');
  const seen = () => page.evaluate(() => document.body.innerText);
  const NAMES = /Amboola \d\.\d|Qwen|Auto picked|MEGAcode|Claude/;
  try {
    // ---- Sign in: the bot face, with no interests screen ----
    await open('sign-in');
    check(await page.title() === 'Amboola Bot', 'the page is called Amboola Bot');
    check(await page.getAttribute('link[rel="manifest"]', 'href') === 'bot.webmanifest', 'it installs as its own app (bot.webmanifest)');
    check(clean(await page.textContent('#signin-card .brand')) === 'Amboola Bot', 'the sign-in says Amboola Bot');
    await shot('b0-sign-in');
    await page.click('[data-provider="google"]');
    await page.fill('#name-input', 'Alex');
    await page.click('#name-card button[type="submit"]');
    await page.waitForSelector('[data-screen="app"]:not([hidden])');
    await page.waitForSelector('#bot-room[data-mood]');
    await page.waitForTimeout(1200);
    check(await page.isVisible('#bot-room .bot-img'), 'the room shows the bot');
    check(await mood() === 'awake', `the bot is awake the first time (${await mood()})`);
    check((await page.$$('#bot-list .bot-item')).length === 9, 'Your bots: all nine');
    check(!(await page.isVisible('#model-btn')) && !(await page.isVisible('.mode-switch')), 'no model button and no modes');
    check(clean(await page.textContent('#greeting')) === "Hi Alex, I'm Core-1!", 'Core-1 says hi');
    await shot('b1-welcome');

    // ---- An easy question to Dash: about 10 seconds, pictures of each food, apps ----
    await page.click('#bot-list [data-bot="dash"]');
    await page.waitForTimeout(800);
    check(await page.getAttribute('#bot-room', 'data-bot') === 'dash', 'picking Dash puts Dash in the room');
    check(clean(await page.textContent('#greeting')) === "Hi Alex, I'm Dash!", 'Dash says hi');
    await page.fill('#input', 'How do I cook Ghana food?');
    await page.click('#send');
    await page.waitForFunction(() => ['thinking', 'waking'].includes(document.querySelector('#bot-room').dataset.mood), null, { timeout: 10000 }).catch(() => {});
    const thinkingMood = await mood();
    await page.waitForSelector('.msg.ai:last-child .actions', { timeout: 60000 });
    check(thinkingMood === 'thinking', `the bot thinks while it answers (${thinkingMood})`);
    await page.waitForFunction(() => !document.querySelector('.msg.ai:last-child .web-pics.looking'), null, { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(600);
    const ask1 = asks.filter((a) => a.type === 'ask').at(-1) || {};
    console.log('the ask:', JSON.stringify(ask1));
    check(ask1.bot === 'Dash', 'the model is told it is Dash');
    check(ask1.limitMs > 0 && ask1.limitMs <= 10000, `it answers on the bot's clock, under 10 seconds (${ask1.limitMs} ms)`);
    const items = await page.$$eval('.msg.ai:last-child .item-pic', (els) => els.map((e) => ({ name: e.querySelector('strong')?.textContent, loaded: e.querySelector('img').complete && e.querySelector('img').naturalWidth > 0 })));
    console.log('pictures:', JSON.stringify(items));
    check(items.length === 5 && items.every((x) => x.loaded), 'a picture of each of the five foods, loaded');
    check(JSON.stringify(items.map((x) => x.name)) === JSON.stringify(FOODS), 'each with its name');
    check(FOODS.every((f) => searched.includes(f)), 'only the foods\' names went to Wikipedia');
    const apps = await page.$$eval('.msg.ai:last-child .app-act', (as) => as.map((a) => [a.textContent.trim(), a.getAttribute('href') || '']));
    console.log('apps:', JSON.stringify(apps));
    check(apps.some(([t, h]) => /YouTube/.test(t) && /^https:\/\/www\.youtube\.com\/results\?search_query=How%20do%20I%20cook%20Ghana%20food/.test(h)), 'a button opens YouTube with the question ready');
    check(apps.some(([t, h]) => /WhatsApp/.test(t) && /^https:\/\/wa\.me\/\?text=Ghana%20has/.test(h)), 'a button sends the answer on WhatsApp');
    check(!NAMES.test(await seen()), 'no model names anywhere on the screen');
    await shot('b2-dash-answer');

    // ---- A job with a time: Mech-9 builds a racing game for 2 minutes ----
    await page.click('#bot-list [data-bot="mech9"]');
    await page.waitForTimeout(600);
    await page.fill('#input', 'Make a racing game. You have 2 minutes');
    await page.click('#send');
    await page.waitForSelector('.msg.ai:last-child .job-card');
    const said = clean(await page.textContent('.msg.ai:nth-last-child(2) .md'));
    console.log('Mech-9:', said);
    check(/racing game/i.test(said) && /2 minutes/.test(said), 'Mech-9 says it will make it for 2 minutes');
    check(await page.isVisible('[data-get-builder]'), 'it asks once to download its builder brain');
    check(/1\.4 GB/.test(clean(await page.textContent('.job-card'))), 'and says how big it is');
    await shot('b3-job-asks-builder');
    await page.click('[data-get-builder]');
    await page.waitForFunction(() => document.querySelector('#bot-room').dataset.mood === 'working', null, { timeout: 30000 }).catch(() => {});
    check(await mood() === 'working', 'Mech-9 goes to its desk to work');
    await page.waitForSelector('#bot-room .test-bay:not([hidden])', { timeout: 60000 }).catch(() => {});
    check(await page.isVisible('#bot-room .test-bay iframe'), 'the game being tested plays on its monitor');
    await shot('b4-job-working');
    await page.waitForSelector('[data-job-play]', { timeout: 60000 });
    check(true, 'Play shows once the game is built');
    // The first round comes after a break of about 30 seconds.
    await page.waitForFunction(() => [...document.querySelectorAll('.job-card .job-meta span')].some((s) => s.textContent.trim() === 'Round 1'), null, { timeout: 90000 }).catch(() => {});
    check(await page.evaluate(() => [...document.querySelectorAll('.job-card .job-meta span')].some((s) => /^Round [1-9]/.test(s.textContent.trim()))), 'then it starts round 1 of making it better');
    // Done when the time is up.
    await page.waitForFunction(() => document.querySelector('.msg.ai:last-child .job-card.done'), null, { timeout: 150000 }).catch(() => {});
    const doneCard = clean(await page.textContent('.msg.ai:last-child .job-card').catch(() => ''));
    const doneLine = clean(await page.textContent('.msg.ai:nth-last-child(2) .md').catch(() => ''));
    console.log('done:', doneLine, '|', doneCard);
    check(/finished/i.test(doneLine), 'when the time is up, Mech-9 says it finished');
    check(/Done/.test(doneCard), 'and the card says Done');
    await shot('b5-job-done');
    // The game it made passed its test and got better each round.
    await page.click('.msg.ai:last-child [data-job-open]');
    await page.waitForTimeout(600);
    const work = clean(await page.textContent('#thread'));
    const rounds = (work.match(/Round \d+: making it better/g) || []).length;
    check(/The plan/.test(work) && rounds >= 1, `See the work shows the plan, the game and ${rounds} round(s)`);
    const program = await page.evaluate(() => [...document.querySelectorAll('#thread code')].map((c) => c.textContent).join('\n'));
    check(new RegExp(`// round ${rounds}\\b`).test(program), `the program has every round's change (round ${rounds})`);
    check(clean(await page.textContent('#bot-top')).includes('Racing game'), 'the top says which job this is');
    await shot('b6-job-work');
    await page.click('[data-back-talk]');
    await page.waitForTimeout(400);
    // More time: "you have 1 hour" goes to its newest job.
    await page.fill('#input', 'you have 1 hour');
    await page.click('#send');
    await page.waitForTimeout(800);
    const more = clean(await page.textContent('.msg.ai:last-child .job-card'));
    check(/(59|60) min left|1 h left/.test(more), `"you have 1 hour" gives the job an hour more (${more.slice(0, 80)})`);
    await page.click('.msg.ai:last-child [data-job-stop]');
    await page.waitForTimeout(500);
    check(/Stopped/.test(clean(await page.textContent('.msg.ai:last-child .job-card'))), 'Stop stops it');
    check(!NAMES.test(await seen()), 'still no model names on the screen');
    await page.waitForTimeout(1500);
    check(await page.isHidden('#test-bay'), 'and its monitor stops playing the game');
    const asksAtStop = asks.filter((a) => a.type === 'ask').length;
    await close();

    // ---- Back after 10 minutes: the bot is asleep in bed, snoring; a tap wakes it ----
    await open('away', { awayMs: 10 * 60 * 1000 });
    await page.waitForSelector('[data-screen="app"]:not([hidden])');
    await page.waitForFunction(() => document.querySelector('#bot-room')?.dataset.mood === 'asleep', null, { timeout: 15000 }).catch(() => {});
    check(await mood() === 'asleep', 'after 10 minutes away, Mech-9 is asleep in bed');
    await page.waitForSelector('#bot-room .fx.zzz', { timeout: 8000 }).catch(() => {});
    check(Boolean(await page.$('#bot-room .fx.zzz')), 'snoring: Zzz');
    check(/Asleep/.test(clean(await page.textContent('#bot-top'))), 'the top says it is asleep');
    await shot('b7-asleep');
    await page.click('#bot-room .room-cover', { force: true });
    await page.waitForFunction(() => document.querySelector('#bot-room')?.dataset.mood === 'awake', null, { timeout: 20000 }).catch(() => {});
    check(await mood() === 'awake', `a tap wakes it up (${await mood()})`);
    // The job was stopped: it stays stopped, with no test or round starting by itself.
    await page.waitForTimeout(4000);
    check(asks.filter((a) => a.type === 'ask').length === asksAtStop, 'the stopped job stays stopped after reopening');
    check(await page.isHidden('#test-bay'), 'and nothing is tested on its monitor');

    // ---- With the screen off (the lid closed): the job goes on, with quick checks of its code ----
    // The page says it's hidden, as with the screen off (the app reads document.hidden).
    const setHidden = (on) => page.evaluate((hide) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => hide });
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (hide ? 'hidden' : 'visible') });
      document.dispatchEvent(new Event('visibilitychange'));
    }, on);
    // The job as the app saved it: its rounds, and how each version was tested.
    const space = () => page.evaluate(() => {
      const id = JSON.parse(localStorage.getItem('amboola-ai:session'));
      const job = (JSON.parse(localStorage.getItem(`amboola-ai:chats:${id}`)) || []).find((c) => c.work && /space/i.test(c.title));
      if (!job) return null;
      const tests = job.messages.filter((m) => m.test).map((m) => ({ state: m.test.state, quick: Boolean(m.test.quick), errors: (m.test.errors || []).map((e) => `${e.message} @${e.line}`) }));
      return { state: job.work.state, rounds: job.work.rounds, tests, last: tests.at(-1) || null };
    });
    const until = async (test, ms) => { const end = Date.now() + ms; let v; while (Date.now() < end) { v = await space(); if (v && test(v)) return v; await page.waitForTimeout(1000); } return v; };
    await page.fill('#input', 'Make a space game. You have 5 minutes');
    await page.click('#send');
    await page.waitForTimeout(600);
    if (await page.$('.msg.ai:last-child [data-get-builder]')) await page.click('.msg.ai:last-child [data-get-builder]');
    const asksBefore = asks.filter((a) => a.type === 'ask').length;
    await setHidden(true);
    let sp = await until((v) => v.tests.some((t) => t.state === 'later'), 60000);
    check(sp?.tests.some((t) => t.quick && t.state === 'later'), `with the screen off, the new game's code is checked, not played (${JSON.stringify(sp?.tests)})`);
    check(!(await page.getAttribute('#test-frame', 'srcdoc')), 'and nothing plays in the test window');
    sp = await until((v) => v.rounds >= 3, 150000);
    const mistake = asks.find((a) => a.quick);
    check(Boolean(mistake) && /SyntaxError/.test(mistake.quick) && /line 7: let 5x = 1;/.test(mistake.quick), `a mistake in round 2 is found without a screen, with its line (${mistake?.quick || 'no report'})`);
    check(sp?.tests.some((t) => t.quick && t.state === 'failed') && sp.rounds >= 3, `it's fixed, and the job goes on with the screen off (round ${sp?.rounds})`);
    check(asks.filter((a) => a.type === 'ask').length > asksBefore + 3, 'the bot kept asking its brain while the screen was off');
    // (The stand-in logs an ask's first 80 characters: "…] The screen is o".)
    check(asks.slice(asksBefore).some((a) => /^\[Automatic review from the Amboola app[^\]]*\] The screen is o/.test(a.last || '')), "its review says the code was checked, not that the game passed a test");
    const wakeHidden = await page.evaluate(() => window.__wake.slice());
    await setHidden(false);
    sp = await until((v) => v.last && !v.last.quick && v.last.state === 'passed', 60000);
    check(sp?.last?.state === 'passed' && !sp.last.quick, `back on screen, the newest version is played and tested (${JSON.stringify(sp?.last)})`);
    await page.waitForTimeout(6000);
    const wake = await page.evaluate(() => window.__wake.slice());
    check(wake.includes('screen'), `while the bot works and you can see it, the computer stays awake (${wake.join(', ')}; hidden: ${wakeHidden.join(', ')})`);
    await page.click('.msg.ai:last-child [data-job-stop]').catch(() => {});
    await page.waitForTimeout(6500);
    check((await page.evaluate(() => window.__wake.slice())).at(-1) === 'release', 'when the job stops, the computer may sleep again');
    await shot('b7b-screen-off-job');
    // See the work: the versions checked with the screen off say so.
    await page.click('.msg.ai:last-child [data-job-open]');
    await page.waitForTimeout(600);
    const strips = await page.$$eval('#thread .test-strip', (els) => els.map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
    console.log('strips:', JSON.stringify(strips));
    check(strips.some((t) => /^Checked the code of .*: no mistakes\. It gets played and tested when the screen is on again/.test(t)), 'See the work says which versions had their code checked with the screen off');
    check(strips.some((t) => /^Checked the code of .*: 1 mistake ?SyntaxError: .*line 7$/.test(t)), 'and the mistake it found, with its line');
    check(strips.some((t) => /^Tested .*: no errors/.test(t)), 'and the version played when the screen was on again');
    const broken = await page.$('#thread .test-strip.bad');
    if (broken) await broken.scrollIntoViewIfNeeded();
    await shot('b7c-screen-off-work');
    await page.click('[data-back-talk]');
    await page.waitForTimeout(400);
    // Settings: the switch, and how to keep a laptop working with its lid closed.
    await page.click('#open-settings');
    await page.waitForSelector('#bot-settings-modal:not([hidden])');
    check(await page.isChecked('#bot-awake'), 'Settings has Keep the computer awake, on');
    const lid = clean(await page.textContent('#bot-settings-body'));
    check(/Working with the lid closed/.test(lid) && /Windows/.test(lid) && /Chromebook/.test(lid) && /Mac/.test(lid), 'and how to keep working with the lid closed, for Windows, Chromebooks and Macs');
    await page.$eval('.bot-steps', (el) => el.scrollIntoView({ block: 'center' }));
    await shot('b7d-settings-lid');
    await page.click('#bot-awake');
    const awakeSaved = () => page.evaluate(() => JSON.parse(localStorage.getItem(`amboola-ai:prefs:${JSON.parse(localStorage.getItem('amboola-ai:session'))}`) || '{}').botAwake);
    check(await awakeSaved() === false, 'the switch turns off and is saved');
    await page.click('#bot-awake');
    check(await awakeSaved() === true, 'and back on');
    await page.click('#bot-settings-modal [data-close]');
    await close();

    // ---- On a phone ----
    await open('phone', { size: { width: 390, height: 844 } });
    await page.waitForSelector('#bot-room[data-mood]');
    await page.waitForTimeout(1500);
    await shot('b8-phone');
    await page.click('#nav-open');
    await page.waitForTimeout(500);
    await shot('b9-phone-bots');
    // The bots and jobs scroll; the way to Amboola AI stays whole above the buttons.
    const fit = await page.evaluate(() => {
      const link = document.querySelector('.face-link.to-ai').getBoundingClientRect();
      const corner = document.querySelector('.sidebar .corner').getBoundingClientRect();
      const side = document.querySelector('#bot-side');
      return { link: [Math.round(link.top), Math.round(link.bottom)], corner: Math.round(corner.top), scrolls: side.scrollHeight > side.clientHeight, height: link.height };
    });
    check(fit.height > 30 && fit.link[1] <= fit.corner + 1, `on a phone, the way to Amboola AI shows whole (${JSON.stringify(fit)})`);
    await close();

    // ---- Amboola AI shows the bots' chats, with their faces ----
    ctx = await chromium.launchPersistentContext(profile, { viewport: { width: 1280, height: 860 } });
    page = ctx.pages()[0] || await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`ai pageerror: ${e.message}`));
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    // Signed in on Amboola Bot: Amboola AI asks for interests the first time.
    await page.waitForSelector('[data-screen="interests"]:not([hidden]), [data-screen="app"]:not([hidden])');
    if (await page.isVisible('#interests-skip')) await page.click('#interests-skip');
    await page.waitForSelector('[data-screen="app"]:not([hidden])');
    check(await page.title() === 'Amboola AI', 'Amboola AI is still Amboola AI');
    check((await page.$$('#chat-list .chat-face')).length >= 2, "its chats show the bots' chats with their faces");
    check(await page.isVisible('#to-bot'), 'and a way to Amboola Bot');
    await shot('b10-amboola-ai');
    await page.close();
    await ctx.close();
  } catch (e) {
    errors.push(`check: ${e.stack || e.message}`);
    try { await shot('fail'); } catch { /* closed */ }
  } finally {
    child.kill();
  }
  check(!outside.length, `nothing else left the machine${outside.length ? `: ${outside.slice(0, 3).join(', ')}` : ''}`);
  for (const e of errors) console.log('ERROR', e);
  console.log(failed || errors.length ? `${failed} check(s) failed, ${errors.length} error(s)` : 'all bot checks passed');
  process.exit(failed || errors.length ? 1 : 0);
})();
