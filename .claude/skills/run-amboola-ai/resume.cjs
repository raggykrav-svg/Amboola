// Checks that chats carry on after the app is closed, in a real browser: the app is closed (its
// window shut) while Amboola writes, and opened again with the same browser profile.
//   node .claude/skills/run-amboola-ai/resume.cjs <outDir>
// Checked:
// - a chat with Claude (the demo server, slowed down) closed while the answer arrives: the app
//   opens that chat again, with what was written, and the answer carries on from there to the
//   end, with nothing written twice; carrying on counts as 1 message;
// - a program Claude was writing in Coding mode carries on, and then the app tests it;
// - a program whose test was running when the app closed is tested when it opens;
// - Amboola 4.4's pro build (a stand-in for the model, as in pro.cjs) closed while it writes the
//   program: the plan is kept, the model writes on from what it had (the app sends it as
//   `start`, with no thinking), the build is tested and reviewed, and its time doesn't count
//   the minutes the app was closed;
// - a reply the person stopped stays stopped;
// - what was typed and not sent is still in the box.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path');
const AI = path.resolve(__dirname, '../../../ai');
const OUT = path.resolve(process.argv[2] || 'amboola-resume-shots');
fs.mkdirSync(OUT, { recursive: true });
const errors = [];
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) errors.push(what); };
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const count = (text, part) => text.split(part).length - 1;

function startServer(data) {
  const child = spawn(process.execPath, ['server.js'], {
    cwd: AI,
    env: { ...process.env, PORT: '0', AMBOOLA_FAKE_BRAIN: '1', AMBOOLA_FAKE_SLOW: '8', AMBOOLA_DATA_DIR: data },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  return new Promise((res, rej) => {
    let t = '';
    child.stdout.on('data', (d) => { t += d; const m = t.match(/http:\/\/localhost:(\d+)/); if (m) res({ child, url: `http://localhost:${m[1]}/` }); });
    child.on('exit', (code) => rej(new Error(`server exited (${code})`)));
  });
}

// The stand-in for open/worker.js: a plan, then a notes app written slowly (30 letters every
// 120 ms), so the check can close the app part way. With `start` it writes on from there.
const FAKE_WORKER = String.raw`
const PLAN = '**Name:** Notes\n**Features:**\n- add a note\n- list the notes\n**Controls:** type, then tap Add\n**Look:** white page, big buttons\n**Parts:** add()';
const LINES = Array.from({ length: 24 }, (_, i) => '// Note ' + (i + 1) + ': the list keeps each note in the order it was added.').join('\n');
const PROGRAM = '<!DOCTYPE html>\n<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Notes</title>\n<style>body{font-family:sans-serif;padding:20px} button{font-size:20px}</style></head>\n<body><h1>Notes</h1><input id="note"><button id="add">Add</button><ul id="list"></ul>\n<script>\n' + LINES + '\nconst list = document.getElementById(\'list\');\ndocument.getElementById(\'add\').onclick = () => { const li = document.createElement(\'li\'); li.textContent = document.getElementById(\'note\').value; list.appendChild(li); };\n</' + 'script></body></html>';
const fence = (lang, code) => '\x60\x60\x60' + lang + '\n' + code + '\n\x60\x60\x60';
const log = (entry) => fetch('/__open-log', { method: 'POST', body: JSON.stringify(entry) }).catch(() => {});
function answer(messages) {
  const last = String(messages.at(-1).content);
  if (/Before writing any code, plan the program/.test(last)) return PLAN;
  if (/^Good plan\. Now write/.test(last)) return 'Here is a notes app.\n\n' + fence('html', PROGRAM) + '\n\n- Type a note, then tap **Add**.';
  if (/\[Automatic review from the Amboola app/.test(last)) return 'All done.';
  return 'Hello! How can I help?';
}
const stopped = new Set();
self.onmessage = async (e) => {
  const m = e.data || {};
  if (m.type === 'load') {
    postMessage({ type: 'device', model: m.model, device: 'wasm' });
    postMessage({ type: 'ready', model: m.model, info: { device: 'wasm', dtype: 'q4' } });
  } else if (m.type === 'warm') {
    postMessage({ type: 'speed', model: m.model, read: 3, write: 25 });
  } else if (m.type === 'stop') {
    stopped.add(m.job);
  } else if (m.type === 'ask') {
    const text = answer(m.messages);
    const start = m.start || '';
    log({ type: 'ask', last: String(m.messages.at(-1).content).slice(0, 60), start, think: m.think, fits: text.startsWith(start) });
    for (const piece of text.slice(text.startsWith(start) ? start.length : 0).match(/[\s\S]{1,30}/g) || []) {
      if (stopped.has(m.job)) break;
      postMessage({ type: 'text', job: m.job, text: piece });
      await new Promise((r) => setTimeout(r, 120));
    }
    postMessage({ type: 'done', job: m.job, text: text.startsWith(start) ? text : start + text, cut: false, late: false, stopped: stopped.has(m.job), readTokens: 20, cachedTokens: 300, speed: { read: 3, write: 25 } });
  }
};
`;

(async () => {
  const profile = path.join(OUT, 'profile'), data = path.join(OUT, 'data');
  for (const d of [profile, data]) { fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); }
  const { child, url } = await startServer(data);
  const asks = [];
  const chatBodies = [];
  let ctx, page;
  const open = async (tag) => {
    ctx = await chromium.launchPersistentContext(profile, { viewport: { width: 1280, height: 860 } });
    await ctx.route(/\/open\/worker\.js(\?|$)/, (route) => route.fulfill({ status: 200, contentType: 'text/javascript', body: FAKE_WORKER }));
    await ctx.route(/\/__open-log$/, (route) => {
      try { asks.push(JSON.parse(route.request().postData() || '{}')); } catch { /* not ours */ }
      return route.fulfill({ status: 204, body: '' });
    });
    await ctx.route(/^https:\/\/en\.wikipedia\.org\//, (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"query":{"pages":[]}}' }));
    ctx.on('request', (r) => { if (/\/api\/chat$/.test(r.url())) { try { chatBodies.push(JSON.parse(r.postData() || '{}')); } catch { /* */ } } });
    page = ctx.pages()[0] || await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|404/.test(m.text())) errors.push(`${tag}: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`${tag} pageerror: ${e.message}`));
    await page.goto(url, { waitUntil: 'domcontentloaded' });
  };
  // Closing the app: its window shuts, then the browser.
  const close = async () => { await page.close(); await ctx.close(); };
  const replyText = () => page.evaluate(() => document.querySelector('.msg.ai:last-child .ai-body > .md')?.textContent || '');
  const waitWriting = (letters) => page.waitForFunction((n) => (document.querySelector('.msg.ai:last-child .ai-body > .md')?.textContent || '').length > n, letters, { timeout: 60000 });
  const done = (timeout = 90000) => page.waitForSelector('.msg.ai:last-child .actions', { timeout });
  const pick = async (model, level) => {
    await page.click('#model-btn');
    await page.waitForSelector(`#model-menu [data-model="${model}"]`);
    if (!level) { await page.click(`#model-menu [data-model="${model}"]`); return; }
    await page.dblclick(`#model-menu [data-model="${model}"]`);
    await page.waitForSelector(`[data-level="${level}"]`);
    await page.click(`[data-level="${level}"]`);
    await page.waitForTimeout(300);
  };
  const shot = (name) => page.screenshot({ path: path.join(OUT, `${name}.png`) });
  try {
    await open('sign-in');
    await page.click('[data-provider="google"]');
    await page.fill('#name-input', 'Alex');
    await page.click('#name-card button[type="submit"]');
    await page.click('#interests-skip');
    await page.waitForSelector('[data-screen="app"]:not([hidden])');

    // ---- 1. A chat with Claude, closed while the answer arrives ----
    await pick('claude');
    await page.fill('#input', 'Plan my week');
    await page.click('#send');
    await waitWriting(120);
    const part = await replyText();
    await shot('r1-before-close');
    await close();
    await open('chat');
    await page.waitForSelector('[data-screen="app"]:not([hidden])');
    check(clean(await page.textContent('#chat-title')) === 'Plan my week', 'the chat that was answering opens with the app');
    const shown = await replyText();
    check(shown.startsWith(part.slice(0, 100)), `what was written is there (${shown.length} letters)`);
    const carrying = await page.waitForSelector('.msg.ai:last-child .thinking.building', { timeout: 5000 }).then(() => true).catch(() => false);
    await shot('r2-carrying-on');
    check(carrying, 'it says it is carrying on from where it stopped');
    await done();
    const whole = clean(await replyText());
    check(count(whole, 'Demo reply.') === 1 && count(whole, 'What a real answer looks like') === 1 && /to talk to the real Amboola\.$/.test(whole), 'the answer carries on to the end, with nothing written twice');
    const again = chatBodies.at(-1);
    check(again?.kind === 'resume' && again.messages.at(-2)?.role === 'assistant' && /^\[Automatic message from the Amboola app/.test(again.messages.at(-1)?.content), 'Claude got its answer so far and the note to carry on (1 message)');
    await shot('r3-carried-on');

    // ---- 2. A program Claude was writing, closed part way: it carries on, then it's tested ----
    await page.click('#new-chat');
    await page.click('[data-mode="coding"]');
    await page.fill('#input', 'Make a game');
    await page.click('#send');
    await waitWriting(300);
    await close();
    await open('coding');
    await page.waitForSelector('[data-screen="app"]:not([hidden])');
    check(clean(await page.textContent('#chat-title')) === 'Make a game', 'the coding chat opens with the app');
    await done();
    const program = await page.evaluate(() => document.querySelectorAll('.msg.ai:last-child .run-code').length);
    check(program >= 1, 'the program is whole again (it has its Run button)');
    const tested = await page.waitForSelector('.msg.ai:last-child .test-strip.ok, .msg.ai:last-child .test-strip.bad', { timeout: 60000 }).then((el) => el.evaluate((x) => x.className)).catch(() => '');
    check(/\bok\b/.test(tested), `then the app tests it, and it passes (${tested || 'no test'})`);
    await shot('r4-program-tested');

    // ---- 3. Closed while the program's test was running: tested when the app opens ----
    await page.click('#new-chat');
    await page.fill('#input', 'Make a game with a red ball');
    await page.click('#send');
    await page.waitForSelector('.msg.ai:last-child .test-strip.run', { timeout: 90000 });
    await close();
    await open('test');
    await page.waitForSelector('[data-screen="app"]:not([hidden])');
    check(clean(await page.textContent('#chat-title')) === 'Make a game with a red ball', 'the chat whose test was running opens with the app');
    const retested = await page.waitForSelector('.msg.ai:last-child .test-strip.ok, .msg.ai:last-child .test-strip.bad', { timeout: 60000 }).then((el) => el.evaluate((x) => x.textContent)).then(clean).catch(() => '');
    check(/^Tested .*no errors/.test(retested), `the test runs again and passes (“${retested}”), not marked as frozen`);

    // ---- 4. Amboola 4.4's pro build, closed while it writes the program ----
    await page.click('#new-chat');
    await pick('4.4', 'high');
    await page.fill('#input', 'make a notes app');
    const sentAt = Date.now();
    await page.click('#send');
    await page.waitForFunction(() => /<!DOCTYPE html>/.test(document.querySelector('.msg.ai:last-child .ai-body > .md')?.textContent || ''), null, { timeout: 60000 });
    await waitWriting(500);
    const asked = asks.length;
    const closedAt = Date.now();
    await close();
    await new Promise((r) => setTimeout(r, 20000)); // closed for 20 seconds
    const away = Date.now() - closedAt;
    await open('pro');
    await page.waitForSelector('[data-screen="app"]:not([hidden])');
    check(clean(await page.textContent('#chat-title')) === 'make a notes app', 'the build opens with the app');
    const note = await page.waitForSelector('.msg.ai:last-child p.checked', { timeout: 120000 }).then((el) => el.evaluate((x) => x.textContent)).then(clean).catch(() => '');
    const after = asks.slice(asked);
    const write = after.find((a) => /^Good plan\. Now write/.test(a.last));
    check(!after.some((a) => /plan the program/.test(a.last)), 'the plan is kept (not made again)');
    check(Boolean(write?.start) && write.fits && write.think === 0, `the model writes on from what it had (start: ${write?.start?.length || 0} letters, no thinking)`);
    // The reply with the plan has the program (the note at the end is on the review's reply).
    const text = clean(await page.evaluate(() => document.querySelector('.msg.ai:has(details.plan) .ai-body > .md')?.textContent || ''));
    check(count(text, '<!DOCTYPE html>') === 1 && count(text, 'Note 1:') === 1 && count(text, 'Note 24:') === 1 && count(text, '</html>') === 1, `the program is there once, whole (${count(text, '<!DOCTYPE html>')} start, ${count(text, '</html>')} end, ${text.length} letters)`);
    check(/^Pro build: planned, written, tested/.test(note) && /reviewed against its plan/.test(note), `the build is tested and reviewed: “${note}”`);
    // The build's clock against the time it was open: all of it, less the time it was closed.
    const clock = note.match(/(\d+):(\d\d) in all/);
    const took = clock ? (Number(clock[1]) * 60 + Number(clock[2])) * 1000 : NaN;
    const opened = Date.now() - sentAt - away;
    check(took <= opened + 3000, `its time doesn't count the ${Math.round(away / 1000)} s the app was closed (${clock?.[0] || 'no time'}, open ${Math.round(opened / 1000)} s)`);
    await shot('r5-pro-build');

    // ---- 5. A reply the person stopped stays stopped ----
    await page.click('#new-chat');
    await pick('claude');
    await page.click('[data-mode="chat"]');
    await page.fill('#input', 'Plan my month');
    await page.click('#send');
    await waitWriting(60);
    await page.click('#send'); // Stop
    await page.waitForSelector('.msg.ai:last-child .actions');
    const stoppedText = await replyText();
    // ---- 6. What was typed and not sent ----
    await page.fill('#input', 'Half a thought');
    await page.waitForTimeout(700);
    await close();
    await open('stopped');
    await page.waitForSelector('[data-screen="app"]:not([hidden])');
    await page.waitForTimeout(2500);
    check(clean(await page.textContent('#chat-title')) === 'Plan my month', 'the chat that was open opens again (closed less than an hour ago)');
    check(await replyText() === stoppedText && /Stopped\./.test(await page.textContent('.msg.ai:last-child')), 'the stopped reply stays stopped');
    check(await page.inputValue('#input') === 'Half a thought', 'what was typed and not sent is still in the box');
    await shot('r6-stopped-and-draft');
  } catch (e) {
    errors.push(`crashed: ${e.stack || e.message}`);
    console.log(`FAIL crashed: ${e.message}`);
    await page?.screenshot({ path: path.join(OUT, 'crash.png') }).catch(() => {});
  } finally {
    await ctx?.close().catch(() => {});
    child.kill();
  }
  console.log(errors.length ? `${errors.length} problem(s):\n  ${errors.join('\n  ')}` : 'no page errors, all checks passed');
  process.exit(errors.length ? 1 : 0);
})();
