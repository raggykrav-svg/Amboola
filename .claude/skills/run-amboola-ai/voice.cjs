// Checks the voice assistant with stand-ins for the microphone and the voice (fake-speech.cjs):
// in a browser (talk, interrupt, Listen, settings, mute, a refused microphone, a phone) and
// inside Claude (dictation from a tap, Claude's voice, no voice, refused dictation).
//   node .claude/skills/run-amboola-ai/voice.cjs <outDir>
// Prints "ok"/"FAIL" for each check and saves screenshots, then "no page errors" or the errors.
const { chromium, devices } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { fakeSpeech, fakeClaude } = require('./fake-speech.cjs');

const AI = path.resolve(__dirname, '../../../ai');
const OUT = path.resolve(process.argv[2] || 'amboola-voice-shots');
fs.mkdirSync(OUT, { recursive: true });
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'amboola-voice-'));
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

const state = (page) => page.$eval('#talk', (t) => (t.hidden ? 'closed' : t.dataset.state));
const waitState = (page, s, timeout = 15000) => page.waitForFunction((want) => {
  const t = document.querySelector('#talk');
  return !t.hidden && t.dataset.state === want;
}, s, { timeout });
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) errors.push(`check failed: ${what}`); };

async function signIn(page, url, name = 'Alex') {
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.click('[data-provider="google"]');
  await page.fill('#name-input', name);
  await page.click('#name-card button[type="submit"]');
  await page.waitForSelector('[data-screen="interests"]:not([hidden])');
  await page.click('.interest[data-id="reading"]');
  await page.click('#interests-go');
  await page.waitForSelector('[data-screen="app"]:not([hidden])');
  // The stand-in brain answers for Claude (Amboola 2.1, the default, runs on the device).
  await page.click('#model-btn');
  await page.click('#model-menu [data-model="claude"]');
}

async function newPage(browser, init, options, tag) {
  const ctx = await browser.newContext(options);
  await ctx.addInitScript(init);
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${tag} console: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`${tag} pageerror: ${e.message}`));
  const shot = async (name) => { await page.waitForTimeout(250); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); console.log(`shot ${name}.png`); };
  return { ctx, page, shot };
}

// In a browser: its own speech recognition and voices.
async function browserFlow(browser, url) {
  console.log('-- in a browser');
  const { ctx, page, shot } = await newPage(browser, fakeSpeech, { viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 }, 'browser');
  await signIn(page, url);
  await page.waitForSelector('#talk-btn:not([hidden])');
  await shot('v01-home-with-voice-button');

  // 1. A whole spoken turn: listen, send, think, speak, listen again.
  await page.evaluate(() => { window.__heard.push('What should I cook tonight', 'Thanks that sounds great'); window.__wordMs = 260; });
  await page.click('#talk-btn');
  await waitState(page, 'listening');
  check(await page.evaluate(() => document.activeElement?.id) === 'talk-orb', 'the circle has the keyboard');
  check(await page.$eval('#app', (a) => a.inert), 'the chat behind is inert');
  await page.waitForFunction(() => document.querySelector('#talk-you').textContent.split(' ').length >= 3);
  await shot('v02-listening');
  await waitState(page, 'thinking');
  await shot('v03-thinking');
  await waitState(page, 'speaking');
  await page.waitForFunction(() => document.querySelector('#talk-said').textContent.length > 0);
  await shot('v04-speaking');
  // Hands-free: after the answer it listens again, and hears the second phrase.
  await page.waitForFunction(() => window.__starts >= 2, null, { timeout: 30000 });
  await waitState(page, 'thinking', 20000);
  await waitState(page, 'speaking', 20000);
  const spoken = await page.evaluate(() => window.__spoken.map((s) => s.text));
  console.log('spoken:', JSON.stringify(spoken.slice(0, 4)));
  check(spoken[0] === 'Demo reply.', 'the first sentence is read on its own');
  check(spoken.some((t) => /You said: What should I cook tonight\./.test(t)), 'it reads what you said back');
  check(!spoken.some((t) => /[*#`]/.test(t)), 'no Markdown is read aloud');
  await page.click('#talk-end');
  check(await state(page) === 'closed', 'End closes the voice screen');
  check(!(await page.$eval('#app', (a) => a.inert)), 'the chat works again');
  const users = await page.$$eval('.msg.user .bubble', (bs) => bs.map((b) => ({ text: b.textContent, spoken: Boolean(b.querySelector('.spoken')) })));
  console.log('user messages:', JSON.stringify(users));
  check(users.length === 2 && users.every((u) => u.spoken), 'both spoken messages are in the chat, with the mic mark');
  await page.waitForSelector('.msg.ai:last-child .actions');
  await shot('v05-chat-after-talking');

  // 2. Listen under a typed reply, and Stop.
  await page.evaluate(() => { window.__spoken.length = 0; window.__msPerChar = 40; });
  await page.fill('#input', 'Plan my week');
  await page.click('#send');
  await page.waitForFunction(() => document.querySelectorAll('.msg.ai .actions').length >= 3, null, { timeout: 20000 });
  const listen = page.locator('.msg.ai').last().locator('[data-listen]');
  await listen.click();
  await page.waitForFunction(() => window.__spoken.length >= 1);
  check(await listen.getAttribute('aria-pressed') === 'true', 'Listen turns into Stop while it reads');
  await shot('v06-listen');
  await listen.click();
  await page.waitForTimeout(200);
  check(await listen.getAttribute('aria-pressed') === 'false', 'Stop stops reading');
  check(await page.evaluate(() => !window.speechSynthesis.speaking), 'the voice is quiet');
  // Escape also stops reading.
  await listen.click();
  await page.waitForFunction(() => window.speechSynthesis.speaking);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  check(await page.evaluate(() => !window.speechSynthesis.speaking), 'Escape stops reading');

  // 3. Settings, Voice.
  await page.evaluate(() => { window.__msPerChar = 6; });
  await page.click('#open-settings');
  await page.waitForSelector('#voice-settings:not([hidden])');
  await page.waitForFunction(() => document.querySelectorAll('#voice-pick option').length > 1);
  const voices = await page.$$eval('#voice-pick option', (os) => os.map((o) => o.textContent));
  console.log('voices:', JSON.stringify(voices));
  check(voices[0].startsWith('Automatic') && voices[1] === 'Google US English' && !voices.includes('Thomas'), 'the best voices for the language come first');
  await page.$eval('#settings-modal .sheet-body', (b) => { b.scrollTop = b.scrollHeight; });
  await shot('v07-settings-voice');
  await page.fill('#voice-rate', '1.25');
  await page.$eval('#voice-rate', (r) => r.dispatchEvent(new Event('change')));
  check((await page.textContent('#voice-rate-out')) === '1.25×', 'the speed shows 1.25×');
  await page.selectOption('#voice-lang', 'fr-FR');
  await page.waitForFunction(() => [...document.querySelectorAll('#voice-pick option')].some((o) => o.textContent === 'Thomas'));
  await page.click('#voice-try');
  await page.waitForFunction(() => window.__spoken.some((s) => /This is how I sound/.test(s.text)));
  const tried = await page.evaluate(() => window.__spoken.find((s) => /This is how I sound/.test(s.text)));
  console.log('try:', JSON.stringify(tried));
  check(tried.rate === 1.25 && tried.voice === 'Google français', 'Try reads at the new speed in a voice for the language');
  await page.check('#voice-readall');
  await page.selectOption('#voice-lang', '');
  await page.click('#settings-modal [data-close]');
  const saved = await page.evaluate(() => Object.entries(localStorage).find(([k]) => k.includes('prefs:'))[1]);
  check(JSON.parse(saved).voice.readAll === true && JSON.parse(saved).voice.rate === 1.25, 'voice settings are saved');

  // 4. Read every reply aloud.
  await page.evaluate(() => { window.__spoken.length = 0; });
  await page.fill('#input', 'Thanks');
  await page.click('#send');
  await page.waitForFunction(() => window.__spoken.length > 0, null, { timeout: 15000 });
  check(true, 'a typed reply is read aloud with "Read every reply aloud"');
  await page.keyboard.press('Escape');

  // 5. Mute, and a microphone that isn't allowed.
  await page.evaluate(() => { window.__heard.length = 0; window.__noSpeechMs = 60000; });
  await page.click('#talk-btn');
  await waitState(page, 'listening');
  await page.click('#talk-mute');
  check(await state(page) === 'muted', 'Mute stops listening');
  await shot('v08-muted');
  await page.click('#talk-mute');
  await waitState(page, 'listening');
  await page.keyboard.press('Escape');
  check(await state(page) === 'closed', 'Escape ends the voice chat');
  await page.evaluate(() => { window.__failStart = 'not-allowed'; });
  await page.click('#talk-btn');
  await waitState(page, 'blocked');
  console.log('blocked says:', await page.textContent('#talk-hint'));
  await shot('v09-blocked');
  await page.click('#talk-end');
  await page.evaluate(() => { window.__failStart = ''; });

  await ctx.close();
}

// On a phone.
async function phoneFlow(browser, url) {
  console.log('-- on a phone');
  const { ctx: phone, page: p2 } = await newPage(browser, fakeSpeech, { ...devices['iPhone 13'] }, 'phone');
  await signIn(p2, url);
  await p2.evaluate(() => { window.__heard.push('Tell me a fun fact about octopuses'); window.__wordMs = 300; });
  await p2.click('#talk-btn');
  await p2.waitForFunction(() => document.querySelector('#talk-you').textContent.split(' ').length >= 4);
  await p2.screenshot({ path: path.join(OUT, 'v10-phone-listening.png') });
  await waitState(p2, 'speaking');
  await p2.waitForTimeout(300);
  await p2.screenshot({ path: path.join(OUT, 'v11-phone-speaking.png') });
  console.log('shot v10, v11 (phone)');
  await phone.close();
}

// Inside Claude: Claude's dictation and voice, and sample for the answers.
async function claudeFlow(browser, url) {
  console.log('-- inside Claude');
  const { ctx, page, shot } = await newPage(browser, fakeClaude, { viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 }, 'claude');
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.click('[data-provider="google"]');
  await page.fill('#name-input', 'Sam');
  await page.click('#name-card button[type="submit"]');
  await page.waitForSelector('[data-screen="interests"]:not([hidden])');
  await page.click('#interests-skip');
  await page.waitForSelector('[data-screen="app"]:not([hidden])');
  // Claude's own window.claude answers for Claude (Amboola 2.1, the default, runs on the device).
  await page.click('#model-btn');
  await page.click('#model-menu [data-model="claude"]');
  await page.waitForSelector('#talk-btn:not([hidden])');
  check(true, 'the voice button shows inside Claude');

  // 1. Tap to talk: dictation starts straight from the tap.
  await page.evaluate(() => window.__phrases.push('What should I make for dinner'));
  await page.click('#talk-btn');
  await waitState(page, 'listening');
  const start = await page.evaluate(() => window.__log.starts[0]);
  check(start.gesture === true && start.opts === null, 'dictation started from the tap, in the viewer\'s own language');
  await page.waitForFunction(() => document.querySelector('#talk-you').textContent.includes('dinner'));
  await shot('c01-claude-listening');
  await waitState(page, 'speaking', 20000);
  await shot('c02-claude-speaking');
  await waitState(page, 'ready', 30000);
  const log = await page.evaluate(() => window.__log);
  console.log('tts calls:', JSON.stringify(log.tts.map((c) => [c.how, c.lines.map((l) => l.length)])));
  check(log.samples[0].voice === true, 'a spoken message asks Claude for a spoken-style answer');
  check(log.tts[0].how === 'speak' && log.tts[0].lines[0] === 'Sure!', 'the first sentence is said at once');
  check(log.tts.slice(1).every((c) => c.how === 'add'), 'the rest is added to the same reading');
  check(log.tts.slice(1).flatMap((c) => c.lines).every((l) => l.length <= 600), 'lines stay short enough');
  check(log.spoken.join(' ').includes('Want the full recipe in the chat?'), 'the whole answer was said');
  check(await page.textContent('#talk-tip') === 'Tap it each time you want to talk.', 'inside Claude it waits for a tap');
  await shot('c03-claude-ready');

  // 2. Interrupt: tap while it talks, then talk again.
  await page.evaluate(() => { window.__phrases.push('Tell me more'); });
  await page.click('#talk-orb');
  await waitState(page, 'speaking', 20000);
  await page.click('#talk-orb');
  await waitState(page, 'listening');
  check(await page.evaluate(() => window.__log.starts.at(-1).gesture), 'interrupting starts dictation from the tap');
  // 3. Escape ends the voice chat, claimed by the page.
  await page.keyboard.press('Escape');
  check(await state(page) === 'closed', 'Escape ends the voice chat');
  check(await page.evaluate(() => window.__log.escapes.at(-1)) === true, 'that Escape was claimed (preventDefault)');

  // 4. Listen under a typed reply: code is left out.
  const replies = await page.locator('.msg.ai').count();
  check(await page.evaluate(() => /Stopped/.test(document.querySelector('.msg.ai:last-child').textContent)), 'interrupting stopped that answer, and what arrived stays in the chat');
  await page.fill('#input', 'Plan my week');
  await page.waitForFunction(() => document.querySelector('#send').getAttribute('aria-label') === 'Send');
  await page.click('#send');
  await page.waitForFunction(() => document.querySelectorAll('.msg.ai .actions').length >= 3, null, { timeout: 20000 });
  await page.evaluate(() => { window.__log.tts.length = 0; window.__log.spoken.length = 0; });
  const listen = page.locator('.msg.ai').last().locator('[data-listen]');
  await listen.click();
  await page.waitForFunction(() => window.__log.spoken.length >= 1);
  await page.waitForFunction(() => !window.claude || document.querySelector('.msg.ai:last-child [data-listen]').getAttribute('aria-pressed') === 'false', null, { timeout: 15000 });
  const read = await page.evaluate(() => window.__log.spoken.join(' | '));
  console.log('read:', read);
  check(!/console\.log|```|\*\*|#/.test(read) && read.includes('Monday: read for 20 minutes.'), 'Listen reads plain words, no code');
  // An Escape nothing in the page claims stops Claude's voice.
  await listen.click();
  await page.waitForFunction(() => window.__log.tts.length >= 2);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  check(await listen.getAttribute('aria-pressed') === 'false', 'Claude\'s Escape stops the reading and Listen comes back');

  // 5. Settings: Claude's voices, no "Keep listening".
  await page.click('#open-settings');
  await page.waitForFunction(() => document.querySelectorAll('#voice-pick option').length === 5);
  const voices = await page.$$eval('#voice-pick option', (os) => os.map((o) => o.textContent));
  console.log('voices:', JSON.stringify(voices));
  check(voices[0] === 'Your Claude voice' && voices.includes('Airy'), 'Claude\'s voices are offered');
  check(await page.$eval('#voice-hands-row', (r) => r.hidden), '"Keep listening" is hidden inside Claude');
  await page.selectOption('#voice-pick', 'airy');
  await page.fill('#voice-rate', '0.85');
  await page.$eval('#voice-rate', (r) => r.dispatchEvent(new Event('change')));
  await page.click('#voice-try');
  await page.waitForFunction(() => window.__log.tts.some((c) => /how I sound/.test(c.lines.join(' '))));
  const tried = await page.evaluate(() => window.__log.tts.find((c) => /how I sound/.test(c.lines.join(' '))));
  check(tried.opts.voice === 'airy' && tried.opts.rate === 0.85, 'Try uses the Airy voice at 0.85×');
  await page.$eval('#settings-modal .sheet-body', (b) => { b.scrollTop = b.scrollHeight; });
  await shot('c04-claude-settings');
  await page.click('#settings-modal [data-close]');

  // 6. Reading aloud switched off: the voice screen shows the words instead.
  await page.evaluate(() => { window.__ttsOff = true; window.__phrases.push('Is it going to rain'); });
  await page.click('#talk-btn');
  await waitState(page, 'speaking', 20000);
  await waitState(page, 'ready', 20000);
  const shown = await page.textContent('#talk-said');
  check(shown.includes('tomato pasta') , 'with no voice the answer shows on the voice screen');
  await shot('c05-claude-no-voice');
  await page.click('#talk-end');
  check(await page.locator('[data-listen]').count() === 0, 'Listen buttons are gone when reading aloud is off');

  // 7. Dictation refused.
  await page.evaluate(() => { window.__dictDenied = true; });
  await page.click('#talk-btn');
  await waitState(page, 'blocked');
  console.log('blocked says:', await page.textContent('#talk-hint'));
  await page.click('#talk-end');
  await ctx.close();
}

(async () => {
  const { child, url } = await startServer();
  const browser = await chromium.launch();
  try {
    await browserFlow(browser, url);
    await phoneFlow(browser, url);
    await claudeFlow(browser, url);
  } finally {
    await browser.close();
    child.kill();
  }
  console.log(errors.length ? `ERRORS:\n${errors.join('\n')}` : 'no page errors');
  process.exit(errors.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
