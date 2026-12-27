// Checks Amboola 2.1, 4.4 and 4.5, the free open models that run on the device, in a real
// browser: the models menu and its groups, 4.5 saying it needs a graphics chip where there's
// none (and downloading nothing), 2.1 downloading with progress and answering on
// the device (nothing sent to a server, nothing counted), fact checks (an answer from
// Amboola's fact book, one from a Wikipedia article with a link to it, from a stand-in for
// Wikipedia, and nothing sent to Wikipedia once Settings switch it off), Settings' "Models on
// this device", a MEGAcode game from the game kit on 2.1, Auto answering a sum on the device
// with the calculator, a reload reading 2.1 from the device, and Claude, the extra choice,
// answering through the server.
//   node .claude/skills/run-amboola-ai/open.cjs <outDir> [modelCache]
// The browser asks Hugging Face for the model files; this check answers those requests from
// modelCache, a folder laid out like the Hugging Face repos (onnx-community/Qwen3.5-0.8B-Text-ONNX/
// config.json, onnx/model_q4.onnx, ...), so nothing big is downloaded. Without modelCache the
// requests go to Hugging Face for real (about 0.5 GB for 2.1).
// Headless Chromium has no graphics chip, so 2.1 runs on the processor here (slower than on a
// real computer with WebGPU): allow a few minutes. With OPEN_WEBGPU=1 Chromium gets a
// software graphics chip (SwiftShader), to check the WebGPU path: there it only checks that
// 2.1 loads on WebGPU and starts answering, because the software chip is very slow.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

const AI = path.resolve(__dirname, '../../../ai');
const OUT = path.resolve(process.argv[2] || 'amboola-open-shots');
const CACHE = process.argv[3] ? path.resolve(process.argv[3]) : null;
fs.mkdirSync(OUT, { recursive: true });
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'amboola-open-'));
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

// Stands in for Hugging Face: /{owner}/{repo}/resolve/{revision}/{file} -> modelCache/{owner}/{repo}/{file}.
function startHub(root) {
  const server = http.createServer((req, res) => {
    const m = decodeURIComponent(new URL(req.url, 'http://x').pathname).match(/^\/([^/]+\/[^/]+)\/resolve\/[^/]+\/(.+)$/);
    const file = m && path.join(root, m[1], m[2]);
    const head = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'Content-Length' };
    if (!file || !file.startsWith(root + path.sep) || !fs.existsSync(file)) { res.writeHead(404, head); res.end('not here'); return; }
    const type = file.endsWith('.json') ? 'application/json' : 'application/octet-stream';
    const size = fs.statSync(file).size;
    // Transformers.js first asks for one byte (Range: bytes=0-0) to learn a file's size.
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
    if (range) {
      const start = Number(range[1]);
      const end = Math.min(size - 1, range[2] ? Number(range[2]) : size - 1);
      res.writeHead(206, { ...head, 'Content-Type': type, 'Content-Length': end - start + 1, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Access-Control-Expose-Headers': 'Content-Length, Content-Range' });
      if (req.method === 'HEAD') res.end(); else fs.createReadStream(file, { start, end }).pipe(res);
      return;
    }
    res.writeHead(200, { ...head, 'Content-Type': type, 'Content-Length': size });
    if (req.method === 'HEAD') res.end(); else fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ server, url: `http://127.0.0.1:${server.address().port}/` })));
}

const watch = (page, tag) => {
  page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errors.push(`${tag} console: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`${tag} pageerror: ${e.message}`));
};
const GPU_DONE = Symbol('the WebGPU check is done');
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
async function lastReply(page, timeout) {
  await page.waitForSelector('.msg.ai:last-child .actions', { timeout });
  return clean(await page.textContent('.msg.ai:last-child .md').catch(() => ''));
}

(async () => {
  const { child, url } = await startServer();
  const hub = CACHE ? await startHub(CACHE) : null;
  const gpu = process.env.OPEN_WEBGPU === '1';
  const browser = await chromium.launch(gpu ? { args: ['--enable-unsafe-webgpu'] } : {});
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    const hubAsked = [];
    if (hub) {
      await ctx.route(/^https:\/\/huggingface\.co\//, (route) => {
        const u = new URL(route.request().url());
        if (!/^bytes=0-0$/.test(route.request().headers().range || '')) hubAsked.push(u.pathname); // not the size probes
        return route.fulfill({ status: 302, headers: { Location: hub.url + u.pathname.slice(1), 'Access-Control-Allow-Origin': '*' } });
      });
    }
    // Stands in for Wikipedia: it knows one article, about the zipper (the fact book doesn't).
    const wikiAsked = [];
    await ctx.route(/^https:\/\/en\.wikipedia\.org\/w\/api\.php/, (route) => {
      const u = new URL(route.request().url());
      wikiAsked.push(u);
      const pages = /zipper/i.test(u.searchParams.get('gsrsearch') || '') ? [{
        title: 'Zipper', index: 1, fullurl: 'https://en.wikipedia.org/wiki/Zipper',
        extract: 'A zipper is a device for binding together two edges of fabric. Whitcomb L. Judson invented an early version in 1893, and Gideon Sundback invented the modern zipper in 1913.',
      }] : [];
      return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ query: { pages } }) });
    });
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
    check(/2\.1/.test(await page.textContent('#model-btn')), `Amboola 2.1 is the model at the start (${clean(await page.textContent('#model-btn'))})`);

    // The models menu: Amboola 2.1 and 4.4 and Auto on the device, 1.3 and 1.5, then Claude.
    await page.click('#model-btn');
    await page.waitForSelector('[data-model="claude"]');
    const titles = await page.$$eval('#model-menu .menu-title', (els) => els.map((e) => clean(e.textContent)).filter(Boolean)).catch(() => []);
    const titles2 = titles.length ? titles : await page.$$eval('#model-menu .menu-title', (els) => els.map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
    console.log('menu groups:', titles2.join(' | '));
    check(/on your device/.test(titles2[0] || ''), 'the first group is Amboola on your device');
    check(titles2.some((t) => /Trained from zero/.test(t)), 'a group for the models trained from zero');
    check(titles2.some((t) => /Claude key/.test(t)), 'Claude is in an extra group that needs a key or server');
    const tag21 = clean(await page.textContent('[data-own-tag="2.1"]'));
    console.log('2.1 tag:', tag21);
    check(/500 MB|0\.5 GB/.test(tag21), 'the 2.1 tag says how big the download is');
    console.log('4.4 tag:', clean(await page.textContent('[data-own-tag="4.4"]')));
    console.log('claude tags:', clean(await page.textContent('[data-model="claude"]')));
    await shot(page, 'open-01-menu');
    // Fast: short answers, so the check is quicker on this slow processor.
    await page.dblclick('[data-model="2.1"]');
    await page.waitForSelector('[data-level="fast"]');
    await page.click('[data-level="fast"]');
    await page.waitForTimeout(300);
    check(/Fast/.test(await page.textContent('#model-btn')), `Amboola 2.1 Fast picked (${clean(await page.textContent('#model-btn'))})`);
    check(hubAsked.length === 0, `picking nothing downloads nothing (${hubAsked.length} files asked for)`);

    // Amboola 2.1 answers on the device: it downloads with progress first.
    await page.fill('#input', 'who are you?');
    await page.click('#send');
    const t0 = Date.now();
    await page.waitForSelector('.msg.ai:last-child .activity, .msg.ai:last-child .actions', { timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(1500);
    console.log('while it starts:', clean(await page.textContent('.msg.ai:last-child').catch(() => '')).slice(0, 120));
    await shot(page, 'open-02-downloading');
    if (gpu) {
      // The software graphics chip writes about one word every 10 seconds: check that 2.1
      // runs on WebGPU and starts answering, then stop.
      await page.waitForFunction(() => (document.querySelector('.msg.ai:last-child .md')?.textContent || '').trim().length > 0, null, { timeout: 900000 });
      console.log(`2.1 on WebGPU started answering in ${Math.round((Date.now() - t0) / 1000)} s:`, clean(await page.textContent('.msg.ai:last-child .md')));
      const s = await page.evaluate(async () => (await import('./open/open.js')).openState('2.1'));
      check(s.device === 'webgpu', `2.1 runs on the graphics chip (${JSON.stringify(s.info)})`);
      await page.click('#send'); // Stop
      await page.waitForSelector('.msg.ai:last-child .actions', { timeout: 120000 });
      check(asked.length === 0, `nothing was sent to the server (${asked.length})`);
      await shot(page, 'open-03-webgpu');
      throw GPU_DONE;
    }
    const who = await lastReply(page, 900000);
    console.log(`2.1: who are you? -> ${who} (${Math.round((Date.now() - t0) / 1000)} s, download and start included)`);
    check(/Amboola 2\.1/.test(who), 'Amboola 2.1 answers and says its name');
    check(/Qwen/.test(who), 'it says honestly what it is built on');
    console.log('files asked for:', hubAsked.join(', '));
    if (hub) check(hubAsked.filter((u) => u.endsWith('.onnx_data')).length === 1, 'the model weights were downloaded once');
    const device = await page.evaluate(async () => (await import('./open/open.js')).openState('2.1'));
    console.log('2.1 runs on:', JSON.stringify(device.info), device.device);
    check(device.device === 'wasm', '2.1 runs on the processor');
    await shot(page, 'open-03-answer');

    await page.fill('#input', 'what is the capital of australia?');
    await page.click('#send');
    const t1 = Date.now();
    const capital = await lastReply(page, 900000);
    console.log(`2.1: capital of australia -> ${capital} (${Math.round((Date.now() - t1) / 1000)} s)`);
    check(/Canberra/.test(capital), 'Amboola 2.1 knows the capital of Australia');
    check(asked.length === 0, `Amboola 2.1 sent nothing to the server (${asked.length})`);
    check(/fact book/.test(clean(await page.textContent('.msg.ai:last-child .checked').catch(() => ''))), "the reply says it's from Amboola's fact book");
    check(wikiAsked.length === 0, `the book had it, so Wikipedia wasn't asked (${wikiAsked.length})`);

    // A question the book doesn't have: 2.1 reads the start of a Wikipedia article first.
    await page.fill('#input', 'who invented the zipper?');
    await page.click('#send');
    const zipper = await lastReply(page, 900000);
    console.log(`2.1: who invented the zipper -> ${zipper}`);
    check(/Sundback|Judson/.test(zipper), '2.1 answers from the Wikipedia article');
    const chip = await page.$eval('.msg.ai:last-child .source', (a) => ({ text: a.textContent, href: a.href })).catch(() => null);
    check(Boolean(chip && /Wikipedia: Zipper/.test(chip.text) && chip.href === 'https://en.wikipedia.org/wiki/Zipper'), `the reply links to the article (${JSON.stringify(chip)})`);
    const searched = wikiAsked.map((u) => u.searchParams.get('gsrsearch'));
    console.log('sent to Wikipedia:', searched.join(' | '));
    check(wikiAsked.length >= 1 && wikiAsked.length <= 3, `Wikipedia was searched (${wikiAsked.length} times)`);
    check(searched.every((w) => /zipper/i.test(w) && !/alex/i.test(w)), 'only the question went to Wikipedia');
    await shot(page, 'open-03b-wikipedia');

    // Settings: with "Check facts on Wikipedia" off, nothing goes to Wikipedia.
    await page.click('#open-settings');
    await page.waitForSelector('#facts-online');
    check(await page.isChecked('#facts-online'), '"Check facts on Wikipedia" is on at the start');
    await page.click('label:has(#facts-online)');
    check(!(await page.isChecked('#facts-online')), 'and it switches off');
    await page.click('#settings-modal [data-close]');
    const wikiBefore = wikiAsked.length;
    await page.click('#new-chat');
    await page.fill('#input', 'who invented the zipper?');
    await page.click('#send');
    console.log(`2.1 without Wikipedia: ${(await lastReply(page, 900000)).slice(0, 160)}`);
    check(wikiAsked.length === wikiBefore, `with it off, nothing went to Wikipedia (${wikiAsked.length - wikiBefore})`);
    console.log('fine print:', clean(await page.textContent('#fine-print')));
    check(await page.$eval('#limit', (el) => el.hidden || getComputedStyle(el).display === 'none').catch(() => true), 'no usage bar for an on-device model');

    // Settings: Models on this device.
    await page.click('#open-settings');
    await page.waitForSelector('#own-list .own-row');
    await page.waitForTimeout(400);
    for (const row of await page.$$('#own-list .own-row')) console.log('settings:', clean(await row.textContent()));
    check(Boolean(await page.$('[data-own-remove="2.1"]')), 'Settings lists 2.1 as on this device, with Remove');
    await page.$eval('#own-list', (el) => el.scrollIntoView());
    await shot(page, 'open-04-settings');
    await page.click('#settings-modal [data-close]');

    // MEGAcode on 2.1: a game the kit knows is built at once, then tested.
    await page.click('#open-apps');
    await page.fill('#apps-search', 'github');
    await page.click('[data-app="github"]');
    const [tab] = await Promise.all([ctx.waitForEvent('page'), page.click('[data-continue="github"]')]);
    await tab.close();
    await page.click('[data-confirm="github"]');
    await page.click('#apps-modal [data-close]');
    await page.click('#new-chat');
    await page.click('#model-btn');
    await page.dblclick('[data-model="2.1"]');
    await page.waitForSelector('[data-level="megacode"]');
    await shot(page, 'open-05-levels');
    check(!(await page.$('#model-menu .menu-row.level .tag:text("Counts as")')), 'no "Counts as 5 messages" on 2.1 MEGAcode');
    await page.click('[data-level="megacode"]');
    await page.fill('#input', 'make a space shooter game with lots of asteroids');
    await page.click('#send');
    const t2 = Date.now();
    await page.waitForSelector('.msg.ai:last-child .test-strip.ok, .msg.ai:last-child .test-strip.bad', { timeout: 120000 });
    console.log(`game built and tested in ${Math.round((Date.now() - t2) / 1000)} s:`, clean(await page.textContent('.msg.ai:last-child .test-strip')));
    check(Boolean(await page.$('.msg.ai:last-child .test-strip.ok')), 'the 2.1 MEGAcode game passed its test');
    await shot(page, 'open-06-game');
    check(asked.length === 0, `still nothing sent to the server (${asked.length})`);

    // Auto: picks 2.1 here (4.4 isn't on the device), and answers on the device.
    await page.click('#new-chat');
    await page.click('[data-mode="chat"]');
    await page.click('#model-btn');
    await page.click('#model-menu [data-model="auto"]');
    await page.waitForTimeout(400);
    await page.fill('#input', 'what is 7 times 8?');
    await page.click('#send');
    const t3 = Date.now();
    const auto = await lastReply(page, 900000);
    console.log(`auto: 7 times 8 -> ${auto} (${Math.round((Date.now() - t3) / 1000)} s) | picked: ${clean(await page.textContent('.msg.ai:last-child .meta, .msg.ai:last-child .picked').catch(() => '-'))}`);
    check(/56/.test(auto), 'Auto answers 7 times 8 = 56');
    check(/calculator/.test(clean(await page.textContent('.msg.ai:last-child .checked').catch(() => ''))), 'the reply says the calculator worked it out');
    check(asked.length === 0, `Auto sent nothing to the server (${asked.length})`);

    // A reload: 2.1 comes from the device, nothing downloads again.
    const before = hubAsked.length;
    await page.reload({ waitUntil: 'networkidle' });
    await page.click('#model-btn');
    await page.waitForSelector('[data-own-tag="2.1"]');
    await page.waitForTimeout(1500);
    const after = clean(await page.textContent('[data-own-tag="2.1"]'));
    console.log('2.1 after a reload:', after);
    check(/On this device/.test(after), 'after a reload 2.1 is on this device');

    // Amboola 4.5 runs only on a graphics chip: its tag says so, and without one (headless
    // Chromium here, unless OPEN_WEBGPU=1) it says so at once and downloads nothing.
    const tag45 = clean(await page.textContent('[data-own-tag="4.5"]'));
    console.log('4.5 tag:', tag45);
    check(/needs a graphics chip/.test(tag45) && /2\.9 GB/.test(tag45), 'the 4.5 tag says it needs a graphics chip, and how big it is');
    const hub45 = hubAsked.length;
    await page.click('#model-menu [data-model="4.5"]');
    await page.waitForTimeout(400);
    await page.click('#new-chat');
    await page.fill('#input', 'hello');
    await page.click('#send');
    await page.waitForSelector('.msg.ai:last-child .error-box', { timeout: 30000 });
    const no45 = clean(await page.textContent('.msg.ai:last-child .error-box'));
    console.log('4.5 without a graphics chip:', no45);
    check(/Amboola 4\.5 needs a graphics chip/.test(no45) && /Amboola 4\.4 works on this device/.test(no45), '4.5 says it needs a graphics chip, and that 4.4 works here');
    check(hubAsked.slice(hub45).every((u) => !/4B/.test(u)), `nothing of 4.5 was downloaded (${hubAsked.slice(hub45).filter((u) => /4B/.test(u)).length} files)`);
    await shot(page, 'open-07-no-gpu');
    await page.click('#model-btn');
    await page.waitForSelector('[data-own-tag="4.5"]');
    console.log('4.5 tag after:', clean(await page.textContent('[data-own-tag="4.5"]')));

    // Claude, the extra choice: answers through the server and counts toward the limits.
    await page.click('#model-menu [data-model="claude"]');
    await page.waitForTimeout(400);
    console.log('toast:', clean(await page.textContent('#toast')));
    await page.click('#new-chat');
    await page.fill('#input', 'Plan my week');
    await page.click('#send');
    const plan = await lastReply(page, 30000);
    console.log('claude:', plan.slice(0, 120));
    check(asked.length === 1, `Claude asked the server once (${asked.length})`);
    await page.waitForTimeout(500);
    const limit = clean(await page.textContent('#limit').catch(() => ''));
    console.log('usage:', limit);
    await shot(page, 'open-08-claude');
    check(hubAsked.length - before <= 6, `the reload read the model from the device (${hubAsked.length - before} files asked for)`);
  } catch (e) { if (e !== GPU_DONE) errors.push(`script: ${e.message}`); } finally {
    await browser.close();
    child.kill();
    hub?.server.close();
  }
  console.log(errors.length ? `page errors:\n${errors.join('\n')}` : 'no page errors');
  console.log(failed ? `${failed} checks FAILED` : 'all checks passed');
  process.exitCode = failed || errors.length ? 1 : 0;
})().catch((e) => { console.error(e); process.exit(1); });
