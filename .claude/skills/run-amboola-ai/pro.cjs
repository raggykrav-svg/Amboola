// Checks Amboola 4.4's clock and its pro builds in a real browser, with a stand-in for the
// model: open/worker.js is swapped for a small script that answers from a list, so this
// takes about a minute instead of hours on a processor. It checks what the app sends the
// model and what the app does with the answers, not how good the real model is.
//   node .claude/skills/run-amboola-ai/pro.cjs <outDir>
// Checked:
// - 4.4 on Fast and Medium asks with a clock (900 and 1850 ms), with the first part of the
//   instructions as the part the worker keeps, and reads it ahead once it's ready;
// - Coding mode isn't on the clock;
// - a pro build (4.4 at High in Coding mode): the plan (shown above the program), the
//   program written from it, the app's test, an auto-fix ("1 of 6"), the review against the
//   plan, and the note at the end; the model sees the plan and the program as it is now at
//   every step;
// - when a review breaks the program and the fixes don't mend it, the build ends with the
//   last version that passed;
// - a game Amboola's game kit knows is built by the kit (in a new chat), but a game word in a
//   chat with the model's own program goes to the model;
// - 4.4 at Medium in Coding mode has the short lesson, with nothing added to the message
//   (no test steps are asked for); a program that comes with its own ```test block anyway
//   gets it played: a calculator that shows 78 for 7 + 8 passes the usual test, but its steps
//   catch it (the strip and the report say which step failed and what the page showed), the
//   auto-fix mends it and its steps then pass; and when the worker goes back (it was copying
//   itself, open/repeats.js), the reply drops what it threw away at once;
// - 4.5 at Medium in Coding mode: "make a realistic 3d racing game" goes to 4.5 (not to the
//   game kit), with the 3D kit's lesson; the app tests the game with the kit and Three.js in
//   the page, and Run plays it (Start, then the car drives).
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const AI = path.resolve(__dirname, '../../../ai');
const OUT = path.resolve(process.argv[2] || 'amboola-pro-shots');
fs.mkdirSync(OUT, { recursive: true });
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'amboola-pro-'));
const errors = [];
let failed = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed++; };
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();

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

// The stand-in for open/worker.js. It tells the check what it was asked (POST /__open-log)
// and answers from the list below. The notes app has a mistake (setup() isn't defined) that
// the first fix mends. For "... that breaks", the review adds a new mistake, and the fixes
// after it only move a comment, so the build has to keep the last version that passed.
const FAKE_WORKER = String.raw`
const PLAN = '**Name:** Notes\n**Features:**\n- add a note\n- list the notes\n**Controls:** type, then tap Add\n**Look:** white page, big buttons\n**Parts:** add(), setup()';
const PROGRAM = '<!DOCTYPE html>\n<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Notes</title>\n<style>body{font-family:sans-serif;padding:20px} button{font-size:20px}</style></head>\n<body><h1>Notes</h1><input id="note"><button id="add">Add</button><ul id="list"></ul>\n<script>\nconst list = document.getElementById(\'list\');\n// step 0\ndocument.getElementById(\'add\').onclick = () => { const li = document.createElement(\'li\'); li.textContent = document.getElementById(\'note\').value; list.appendChild(li); };\nsetup();\n</' + 'script></body></html>';
const fence = (lang, code) => '\x60\x60\x60' + lang + '\n' + code + '\n\x60\x60\x60';
// A calculator whose + joins the numbers as text (7 + 8 = 78) until it's fixed.
const CALC = (fixed) => '<!DOCTYPE html>\n<html><head><meta charset="utf-8"><title>Calculator</title>\n<style>button{font-size:24px;width:60px}</style></head>\n<body><div id="screen">0</div>\n<button>7</button><button>8</button><button>+</button><button>=</button>\n<script>\nlet a = \'\', cur = \'\';\nconst screen = document.getElementById(\'screen\');\nfor (const b of document.querySelectorAll(\'button\')) b.onclick = () => {\n  const k = b.textContent;\n  if (k === \'+\') { a = cur; cur = \'\'; } else if (k === \'=\') { cur = String(' + (fixed ? 'Number(a) + Number(cur)' : 'a + cur') + '); } else { cur += k; }\n  screen.textContent = cur || \'0\';\n};\n</' + 'script></body></html>';
const CALC_TEST = 'click "7"\nclick "+"\nclick "8"\nclick "="\nsee "15"';
// Amboola 4.5's realistic racing game, made with Amboola's 3D kit (the lesson's own example).
const RACE = '<!DOCTYPE html>\n<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Sunset Racer</title></head>\n<body><script type="module">\nimport { Game, THREE } from \'amboola3d\';\nconst game = new Game({ title: \'Sunset Racer\', help: \'Arrows or WASD to drive. Get 20 coins in 60 seconds!\', sky: \'sunset\', ground: \'grass\' });\ngame.road({ shape: \'loop\', size: 600 });\ngame.trees({ count: 200 });\nconst car = game.car({ color: \'red\' });\ngame.drive(car, { top: 240 });\nconst coins = game.coins({ count: 20 });\ngame.collect(car, coins, () => { game.addScore(1); if (game.score === 20) game.win(\'You got them all!\'); });\ngame.hits(car, game.rocks, () => game.over(\'You crashed!\'));\ngame.timer(60, () => game.over(\'Time is up!\'));\n</script></body></html>';
const edit = (from, to) => fence('edit', '<<<<<<< SEARCH\n' + from + '\n=======\n' + to + '\n>>>>>>> REPLACE');
const log = (entry) => fetch('/__open-log', { method: 'POST', body: JSON.stringify(entry) }).catch(() => {});
// The newest program the model can see: the last html block in what it reads.
function newestProgram(messages) {
  for (let i = messages.length - 1; i >= 0; i--) {
    const all = [...String(messages[i].content).matchAll(/\x60\x60\x60html\n([\s\S]*?)\n\x60\x60\x60/g)];
    if (all.length) return all.at(-1)[1];
  }
  return '';
}
function answer(messages) {
  const last = String(messages.at(-1).content);
  const first = String(messages.find((m) => m.role === 'user')?.content || '');
  const breaks = /breaks/.test(first);
  if (/Before writing any code, plan the program/.test(last)) return PLAN;
  if (/^Good plan\. Now write/.test(last)) return 'Here is a notes app.\n\n' + fence('html', PROGRAM) + '\n\n- Type a note, then tap **Add**.';
  if (/\[Automatic review from the Amboola app/.test(last)) {
    return breaks ? 'I added a check.\n\n' + edit('// step 0', '// step 1\nbroken();') : 'All done.';
  }
  if (/realistic 3d racing game/.test(last)) return 'A realistic racing game, at sunset.\n\n' + fence('html', RACE) + '\n\n- Arrows or WASD to drive.';
  if (/make a calculator/.test(last)) return 'A calculator.\n\n' + fence('html', CALC(false)) + '\n\n' + fence('test', CALC_TEST) + '\n\n- Tap the buttons.';
  if (/\[Automatic test report from the Amboola app/.test(last) && /<title>Calculator/.test(newestProgram(messages))) {
    return 'The + button joined the numbers as text, so now it adds them as numbers.\n\n' + fence('html', CALC(true));
  }
  if (/\[Automatic (test report|message) from the Amboola app/.test(last)) {
    const program = newestProgram(messages);
    if (/\nsetup\(\);/.test(program) && !/function setup/.test(program)) {
      return 'setup() was missing, so I added it.\n\n' + edit('setup();', "function setup() { document.title = 'Notes'; }\nsetup();");
    }
    const step = Number(program.match(/\/\/ step (\d+)/)?.[1] ?? -1);
    return 'I tidied the code.\n\n' + edit('// step ' + step, '// step ' + (step + 1));
  }
  if (/capital of australia/i.test(last)) return 'The capital of Australia is Canberra. It was chosen as a compromise between Sydney and Melbourne.';
  if (/spider/i.test(last)) return 'A spider has eight legs.';
  return 'Hello! How can I help?';
}
const stopped = new Set();
self.onmessage = async (e) => {
  const m = e.data || {};
  if (m.type === 'load') {
    postMessage({ type: 'device', model: m.model, device: 'wasm' });
    postMessage({ type: 'ready', model: m.model, info: { device: 'wasm', dtype: 'q4' } });
  } else if (m.type === 'warm') {
    log({ type: 'warm', model: m.model, prefix: m.prefix });
    postMessage({ type: 'speed', model: m.model, read: 3, write: 25 });
  } else if (m.type === 'stop') {
    stopped.add(m.job);
  } else if (m.type === 'ask') {
    log({ type: 'ask', model: m.model, messages: m.messages, prefix: m.prefix, limitMs: m.limitMs, maxTokens: m.maxTokens, think: m.think });
    const text = answer(m.messages);
    const send = async (part) => {
      for (const piece of part.match(/[\s\S]{1,40}/g) || []) {
        if (stopped.has(m.job)) break;
        postMessage({ type: 'text', job: m.job, text: piece });
        await new Promise((r) => setTimeout(r, 15));
      }
    };
    // The calculator: after its program it starts copying itself, so it goes back (as the
    // real worker does: open/repeats.js), waits a moment for the check to look, and writes on.
    const back = /<title>Calculator/.test(text) && /\x60\x60\x60test/.test(text) ? text.indexOf('\n\n\x60\x60\x60test') : -1;
    if (back > 0) {
      await send(text.slice(0, back) + '\n\nThe calculator again again again again.'.repeat(3));
      postMessage({ type: 'rewind', job: m.job, text: text.slice(0, back) });
      log({ type: 'rewound' });
      await new Promise((r) => setTimeout(r, 1500));
      await send(text.slice(back));
    } else {
      await send(text);
    }
    postMessage({ type: 'done', job: m.job, text, cut: false, late: false, stopped: stopped.has(m.job), readTokens: 20, cachedTokens: 300, speed: { read: 3, write: 25 } });
  } else if (m.type === 'forget') {
    // nothing kept
  }
};
`;

(async () => {
  const { child, url } = await startServer();
  // WebGL in software (SwiftShader), for 4.5's 3D game.
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const log = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    await ctx.route(/\/open\/worker\.js(\?|$)/, (route) => route.fulfill({ status: 200, contentType: 'text/javascript', body: FAKE_WORKER }));
    await ctx.route(/\/__open-log$/, (route) => {
      try { log.push(JSON.parse(route.request().postData() || '{}')); } catch { /* not ours */ }
      return route.fulfill({ status: 204, body: '' });
    });
    // Nothing goes to Wikipedia from this check.
    await ctx.route(/^https:\/\/en\.wikipedia\.org\//, (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"query":{"pages":[]}}' }));
    const page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errors.push(`console: ${m.text()}`); });
    // The notes app's own mistakes, which the app's test window is meant to find, aren't the page's.
    page.on('pageerror', (e) => { if (!/(setup|broken) is not defined/.test(e.message)) errors.push(`pageerror: ${e.message}`); });
    const shot = async (name) => { await page.waitForTimeout(300); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); console.log(`shot ${name}.png`); };
    const lastReply = async (timeout = 60000) => {
      await page.waitForSelector('.msg.ai:last-child .actions', { timeout });
      return clean(await page.textContent('.msg.ai:last-child .md').catch(() => ''));
    };
    const pick = async (model, level) => {
      await page.click('#model-btn');
      await page.waitForSelector(`[data-model="${model}"]`);
      await page.dblclick(`[data-model="${model}"]`);
      await page.waitForSelector(`[data-level="${level}"]`);
      await page.click(`[data-level="${level}"]`);
      await page.waitForTimeout(300);
    };
    const asks = () => log.filter((x) => x.type === 'ask');

    await page.goto(url, { waitUntil: 'networkidle' });
    await page.click('[data-provider="google"]');
    await page.fill('#name-input', 'Alex');
    await page.click('#name-card button[type="submit"]');
    await page.click('#interests-skip');
    await page.waitForSelector('[data-screen="app"]:not([hidden])');

    // ---- The clock: Fast and Medium ----
    await pick('4.4', 'fast');
    check(/4\.4/.test(await page.textContent('#model-btn')) && /Fast/.test(await page.textContent('#model-btn')), `Amboola 4.4 Fast picked (${clean(await page.textContent('#model-btn'))})`);
    await page.fill('#input', 'what is the capital of australia?');
    await page.click('#send');
    const capital = await lastReply();
    console.log('4.4 Fast:', capital);
    check(/Canberra/.test(capital), '4.4 answers on Fast');
    let a = asks().at(-1);
    check(a?.limitMs === 900, `on Fast it answers on a 1-second clock (limitMs ${a?.limitMs})`);
    check(Boolean(a?.prefix) && String(a.messages[0].content).startsWith(a.prefix), 'the first part of the instructions is sent as the part the worker keeps, and starts them');
    check(!/Coding mode/.test(a?.prefix || ''), 'in Chat mode the kept part has no coding lesson');
    check(/Canberra/.test(String(a?.messages[0].content)) && /fact book/.test(clean(await page.textContent('.msg.ai:last-child .checked').catch(() => ''))), 'the fact from the fact book is in the instructions, and the reply says so');
    check(String(a?.messages[0].content).indexOf('Facts for this question') > a.prefix.length - 2, 'the facts come after the kept part');
    await shot('pro-01-fast');

    await pick('4.4', 'medium');
    await page.fill('#input', 'how many legs does a spider have?');
    await page.click('#send');
    const spider = await lastReply();
    a = asks().at(-1);
    check(/eight/.test(spider) && a?.limitMs === 1850, `on Medium it answers on a 2-second clock (limitMs ${a?.limitMs})`);
    const sameKept = asks().slice(-2).every((x) => x.prefix === a.prefix);
    check(sameKept, 'Fast and Medium keep the same first part, so it is read once');

    // ---- Coding mode: a pro build at High ----
    await page.click('#new-chat');
    await page.click('[data-mode="coding"]');
    const warmsBefore = log.filter((x) => x.type === 'warm').length;
    await pick('4.4', 'high');
    const toastText = clean(await page.textContent('#toast').catch(() => '') || await page.textContent('.toast').catch(() => ''));
    console.log('toast:', toastText);
    await page.waitForTimeout(500);
    const warms = log.filter((x) => x.type === 'warm');
    check(warms.length > warmsBefore && /Coding mode \(pro build\)/.test(warms.at(-1).prefix), `picking High in Coding mode reads the pro lesson ahead (${warms.length - warmsBefore} new)`);
    const started = Date.now();
    const before = asks().length;
    await page.fill('#input', 'make a notes app');
    await page.click('#send');
    await page.waitForSelector('details.plan', { timeout: 30000 });
    await shot('pro-02-planning');
    await page.waitForSelector('.msg.ai:last-child p.checked:has-text("Pro build")', { timeout: 180000 });
    console.log(`pro build done in ${Math.round((Date.now() - started) / 1000)} s`);
    const build = asks().slice(before);
    console.log('steps:', build.map((x) => clean(String(x.messages.at(-1).content)).slice(0, 50)).join(' | '));
    check(build.length === 4, `four steps: plan, write, fix, review (${build.length})`);
    check(build.every((x) => x.limitMs === 0), 'Coding mode is not on the clock');
    check(build.every((x) => /Coding mode \(pro build\)/.test(x.prefix) && String(x.messages[0].content).startsWith(x.prefix)), 'every step keeps the pro lesson in the kept part');
    check(/Before writing any code, plan the program/.test(String(build[0]?.messages.at(-1).content)) && build[0]?.maxTokens === 500, 'step 1 asks for a plan');
    const w = build[1]?.messages || [];
    check(w.at(-2)?.role === 'assistant' && /\*\*Features:\*\*/.test(w.at(-2)?.content) && /^Good plan\. Now write/.test(w.at(-1)?.content), 'step 2 writes the program from the plan');
    check(/\[Automatic test report from the Amboola app/.test(String(build[2]?.messages.at(-1).content)) && /setup is not defined/.test(String(build[2]?.messages.at(-1).content)), 'step 3 gets the test report with the mistake');
    check(build[2]?.messages.some((m) => m.role === 'assistant' && /\*\*Features:\*\*/.test(m.content)), 'the plan stays in what the model reads');
    const review = String(build[3]?.messages.at(-1).content || '');
    check(/\[Automatic review from the Amboola app/.test(review) && /function setup/.test(review), 'step 4, the review, gets the program as it is now (with the fix)');
    const cards = await page.$$eval('.report-card', (els) => els.map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
    console.log('cards:', cards.join(' | '));
    check(cards.some((c) => /Auto-fix 1 of 6/.test(c) && /Free, on this device/.test(c)), 'the fix card says "Auto-fix 1 of 6" and that it is free');
    check(cards.some((c) => /^Review/.test(c)), 'a review card');
    check(!cards.some((c) => /didn.t fit/.test(c)), 'every change fitted the program');
    const note = clean(await page.textContent('.msg.ai:last-child p.checked'));
    console.log('note:', note);
    check(/planned, written, tested 2 times, fixed 1 time, reviewed against its plan/.test(note), 'the note at the end says how the build went');
    check(/I checked the program against the plan/.test(clean(await page.textContent('.msg.ai:last-child .md'))), 'a review that finds nothing says so plainly');
    const tests = await page.$$eval('.msg.ai', (els) => els.map((e) => (e.querySelector('.test-card, .test')?.textContent || '').replace(/\s+/g, ' ').trim()).filter(Boolean));
    console.log('tests:', tests.join(' | '));
    check(await page.$('.msg.ai details.plan') !== null, 'the plan is kept above the program');
    await page.click('.msg.ai details.plan summary');
    await shot('pro-03-done');

    // A game word in a chat with the model's own program doesn't hand it to the game kit.
    const before3 = asks().length;
    await page.fill('#input', 'add a racing game mode to it');
    await page.click('#send');
    await lastReply();
    check(asks().length === before3 + 1, `a change to the model's own program goes to the model, not the game kit (${asks().length - before3} asked)`);
    // A new game the kit knows, in a new chat, is built by the kit in seconds.
    await page.click('#new-chat');
    const before4 = asks().length;
    await page.fill('#input', 'make a racing game');
    await page.click('#send');
    await page.waitForSelector('.msg.ai:last-child .test-strip.ok, .msg.ai:last-child .test-strip.bad', { timeout: 60000 });
    check(asks().length === before4 && Boolean(await page.$('.msg.ai:last-child .test-strip.ok')), `a racing game is built by the game kit, with no model step, and passes its test (${asks().length - before4} asked)`);

    // ---- A review that breaks the program: the last version that passed is kept ----
    await page.click('#new-chat');
    const before2 = asks().length;
    await page.fill('#input', 'make a notes app that breaks');
    await page.click('#send');
    await page.waitForSelector('.msg.ai:last-child p.checked:has-text("Pro build")', { timeout: 300000 });
    const build2 = asks().slice(before2);
    console.log('steps:', build2.length);
    const kept = clean(await page.textContent('.msg.ai:last-child .md'));
    const note2 = clean(await page.textContent('.msg.ai:last-child p.checked'));
    console.log('kept:', kept.slice(0, 120));
    console.log('note:', note2);
    check(/last version that passed/.test(kept), 'the build ends with the last version that passed');
    check(/fixed 6 times/.test(note2) && /kept the last version that passed/.test(note2), 'after 6 fixes the note says the passing version was kept');
    check(build2.length === 9, `plan, write, fix, review, then 5 more fixes (${build2.length} steps)`);
    // The newest whole program in what each fix reads has the review's change and the fix before it.
    const newest = (messages) => {
      for (let i = messages.length - 1; i >= 0; i--) {
        const all = [...String(messages[i].content).matchAll(/```html\n([\s\S]*?)\n```/g)];
        if (all.length) return all.at(-1)[1];
      }
      return '';
    };
    const seen = build2.slice(4).map((x, k) => /broken\(\);/.test(newest(x.messages)) && newest(x.messages).includes(`// step ${k + 1}`));
    check(seen.every(Boolean), `after the review, every fix sees the whole program as it is now (${seen.join(', ')})`);
    const cards2 = await page.$$eval('.report-card', (els) => els.map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
    check(!cards2.some((c) => /didn.t fit/.test(c)), 'every change fitted the program');
    check(/no errors/.test(clean(await page.textContent('.msg.ai:last-child .test-strip').catch(() => ''))), 'the kept version passes its test again');
    await shot('pro-04-kept');

    // ---- 4.4 at Medium: the program's own test steps, and going back ----
    await page.click('#new-chat');
    await pick('4.4', 'medium');
    const before5 = asks().length;
    await page.fill('#input', 'make a calculator');
    await page.click('#send');
    const t0 = Date.now();
    while (!log.some((x) => x.type === 'rewound') && Date.now() - t0 < 30000) await page.waitForTimeout(50);
    await page.waitForTimeout(400);
    const during = clean(await page.textContent('.msg.ai:last-child .md').catch(() => ''));
    check(log.some((x) => x.type === 'rewound') && /A calculator/.test(during) && !/again again/.test(during), `when the worker goes back, the reply drops what it threw away at once (${during.slice(-60)})`);
    await page.waitForSelector('.msg.ai:last-child .test-strip.ok', { timeout: 90000 });
    const calc = asks().slice(before5);
    const lesson = String(calc[0]?.messages[0].content || '');
    check(/Coding mode:\n- For a web page, app or game, write the whole program in one ```html code block/.test(lesson) && !/```test/.test(lesson), "4.4's lesson at Medium is the short one, with no test steps asked for");
    check(String(calc[0]?.messages.at(-1).content) === 'make a calculator', 'nothing is added after the message');
    check(calc.length === 2 && calc.every((x) => x.limitMs === 0), `the program, then one auto-fix (${calc.length} asked)`);
    const report = String(calc[1]?.messages.at(-1).content || '');
    console.log('report:', clean(report).slice(0, 420));
    check(/Then it played your 5 test steps on a fresh copy of the page/.test(report), 'the report says the app played its 5 test steps');
    check(/Your test step 5 \(see "15"\) failed: the page doesn.t show "15"\. The page shows: “78/.test(report), 'the report says which step failed and what the page showed (78)');
    check(/If the program is right and a test step is wrong, also send the corrected steps/.test(report), 'the report says what to do if the step is wrong');
    const strips = await page.$$eval('.msg.ai .test-strip', (els) => els.map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
    console.log('strips:', strips.slice(-2).join(' | '));
    check(/1 problem/.test(strips.at(-2) || '') && /test step 5/.test(strips.at(-2) || ''), 'the first strip shows the failed step');
    check(/Tested “Calculator”: no errors, and its 5 test steps passed/.test(strips.at(-1) || ''), 'after the fix, the strip says its 5 test steps passed');
    const labels = await page.$$eval('.msg.ai .code-bar > span:first-child', (els) => els.map((e) => e.textContent.trim()));
    check(labels.includes('Test steps'), `the test block is labelled Test steps (${labels.join(', ')})`);
    await shot('pro-05-steps');

    // ---- 4.5 at Medium: a realistic 3D game with Amboola's 3D kit ----
    // It goes to 4.5 (not to the game kit, which makes 2D games), the app tests it with the kit
    // and Three.js in the page, and Run plays it.
    await page.click('#new-chat');
    await pick('4.5', 'medium');
    const before6 = asks().length;
    await page.fill('#input', 'make a realistic 3d racing game');
    await page.click('#send');
    await page.waitForSelector('.msg.ai:last-child .test-strip.ok, .msg.ai:last-child .test-strip.bad', { timeout: 120000 });
    const race = asks().slice(before6);
    const lesson45 = String(race[0]?.messages[0].content || '');
    check(race.length === 1 && race[0].model === '4.5', `the racing game was written by 4.5, once (${race.map((x) => x.model).join(', ')})`);
    check(/use Amboola's 3D kit/.test(lesson45) && /import \{ Game, THREE \} from 'amboola3d'/.test(lesson45), "4.5's lesson has Amboola's 3D kit");
    const strip45 = clean(await page.textContent('.msg.ai:last-child .test-strip'));
    console.log('4.5 strip:', strip45);
    check(/Sunset Racer/.test(strip45) && /no errors/.test(strip45), 'the 3D game passed the app\'s test, with the kit and Three.js in the page');
    await page.click('.msg.ai:last-child .run-code');
    const game3d = page.frameLocator('#run-frame');
    await game3d.locator('.a3d-screen button').waitFor({ timeout: 60000 });
    await page.waitForTimeout(1500);
    await shot('pro-06-3d-start');
    await game3d.locator('.a3d-screen button').click();
    await page.waitForTimeout(800);
    const run3d = page.frame('run-frame');
    const played = await run3d.evaluate(async () => {
      const g = window.amboolaGame;
      const z0 = g.target.position.z;
      dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', code: 'ArrowUp', bubbles: true }));
      const t0 = g.time;
      const end = Date.now() + 20000;
      while (g.time - t0 < 1.5 && Date.now() < end) await new Promise((r) => setTimeout(r, 30));
      dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowUp', code: 'ArrowUp', bubbles: true }));
      return { state: g.state, moved: Math.abs(g.target.position.z - z0), webgl: Boolean(document.querySelector('canvas')?.getContext('webgl2')) };
    });
    console.log('4.5 game in Run:', JSON.stringify(played));
    check(played.state === 'playing' && played.moved > 2, `Run plays the 3D game: Start, and the car drives (${played.moved.toFixed(1)} m)`);
    await shot('pro-07-3d-driving');
    await page.click('#run-modal [data-close]');
  } catch (e) {
    console.log('FAIL', e.message);
    failed++;
    try { await (await browser.contexts()[0]?.pages()[0])?.screenshot({ path: path.join(OUT, 'pro-error.png') }); } catch { /* no page */ }
  } finally {
    await browser.close();
    child.kill();
  }
  for (const e of errors) console.log('error:', e);
  console.log(failed || errors.length ? `\n${failed} checks failed, ${errors.length} page errors` : '\nall checks passed');
  process.exit(failed || errors.length ? 1 : 0);
})();
