// Starts the server with demo replies (no AI is called) and checks its API.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readBlock } from '../tools/release.mjs';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { programHistory } from '../program.js';
import { guardLoops } from '../loopguard.js';

const AI_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let child;
let base;
let dataDir;

before(async () => {
  dataDir = await mkdtemp(path.join(tmpdir(), 'amboola-ai-test-'));
  child = spawn(process.execPath, ['server.js'], {
    cwd: AI_DIR,
    env: {
      ...process.env,
      PORT: '0',
      AMBOOLA_FAKE_BRAIN: '1',
      AMBOOLA_DATA_DIR: dataDir,
      AMBOOLA_SESSION_MESSAGES: '6',
      AMBOOLA_IP_LIMIT_FACTOR: '100', // every test user calls from the same network
      AMBOOLA_ALLOWED_ORIGINS: 'https://example.github.io',
    },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  base = await new Promise((resolve, reject) => {
    let out = '';
    child.stdout.on('data', (d) => {
      out += d;
      const m = out.match(/http:\/\/localhost:(\d+)/);
      if (m) resolve(`http://localhost:${m[1]}`);
    });
    child.on('exit', (code) => reject(new Error(`server exited (${code})`)));
  });
});

after(async () => {
  child?.kill();
  await rm(dataDir, { recursive: true, force: true });
});

const chat = (id, extra = {}, apps = ['gmail', 'not-an-app', '__proto__']) => fetch(`${base}/api/chat`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    messages: [{ role: 'user', content: 'Plan my week' }],
    user: { id, name: 'Sam <b>', demo: true, interests: ['planning'], apps },
    ...extra,
  }),
});

function events(text) {
  return text.split('\n\n').filter((b) => b.startsWith('data: ')).map((b) => JSON.parse(b.slice(6)));
}

test('health says which brain is running', async () => {
  const info = await (await fetch(`${base}/api/health`)).json();
  assert.equal(info.ok, true);
  assert.equal(info.brain, 'demo');
  assert.equal(info.limits.sessionMessages, 6);
  assert.deepEqual(info.parallel, { chats: 10, coding: 5 });
});

test('the app is served, private files are not', async () => {
  assert.equal((await fetch(`${base}/`)).status, 200);
  assert.equal((await fetch(`${base}/brain.js`)).status, 200);
  for (const p of ['/server.js', '/package.json', '/.env', '/data/usage.json', '/node_modules/@anthropic-ai/sdk/package.json', '/test/server.test.js', '/%2e%2e/README.md']) {
    assert.equal((await fetch(`${base}${p}`)).status, 404, p);
  }
});

test('the app can be installed: its manifest and the offline worker are served', async () => {
  const man = await fetch(`${base}/manifest.webmanifest`);
  assert.equal(man.status, 200);
  assert.match(man.headers.get('content-type'), /manifest\+json/);
  const m = await man.json();
  assert.equal(m.display, 'standalone');
  assert.ok(m.icons.some((i) => i.sizes === '512x512'));
  const sw = await fetch(`${base}/sw.js`);
  assert.equal(sw.status, 200);
  assert.match(sw.headers.get('content-type'), /javascript/);
  const code = await sw.text();
  // Every file the worker saves for offline use is served, or installing it would fail.
  const { files, lazy } = readBlock(code);
  assert.ok(Object.keys(files).length > 40);
  for (const f of Object.keys({ ...files, ...lazy })) assert.equal((await fetch(`${base}/${f}`)).status, 200, f);
  assert.match(code, /\/api\//); // answers are never saved
});

test('a chat streams usage, text and done', async () => {
  const res = await chat('demo.stream01');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/event-stream/);
  const evts = events(await res.text());
  assert.equal(evts[0].type, 'usage');
  assert.equal(evts[0].usage.record.session.count, 1);
  const text = evts.filter((e) => e.type === 'text').map((e) => e.text).join('');
  assert.match(text, /Demo reply/);
  assert.match(text, /Hi Sam!/);
  assert.deepEqual(evts.at(-1), { type: 'done', stopReason: 'end_turn' });
});

test('MEGAcode counts as 5 messages, and the 5-hour limit is enforced on the server', async () => {
  const mega = await chat('demo.limit01', { model: '2.1', level: 'megacode' }, ['github']);
  assert.equal(mega.status, 200);
  const evts = events(await mega.text());
  assert.equal(evts[0].usage.record.session.count, 5);
  assert.equal(evts.at(-1).type, 'done');
  await (await chat('demo.limit01', { level: 'fast' })).text();
  const res = await chat('demo.limit01');
  assert.equal(res.status, 429);
  const body = await res.json();
  assert.equal(body.usage.record.session.count, 6);
  const usage = await (await fetch(`${base}/api/usage?uid=demo.limit01`)).json();
  assert.equal(usage.usage.record.session.count, 6);
});

test('MEGAcode needs GitHub connected', async () => {
  const res = await chat('demo.mega01', { level: 'megacode' });
  assert.equal(res.status, 403);
  const body = await res.json();
  assert.equal(body.code, 'needs_github');
  assert.match(body.message, /Connect GitHub/);
  const usage = await (await fetch(`${base}/api/usage?uid=demo.mega01`)).json();
  assert.equal(usage.usage.record.session?.count ?? 0, 0);
});

test('MEGAcode is refused when fewer than 5 messages are left', async () => {
  await (await chat('demo.limit02')).text();
  await (await chat('demo.limit02')).text();
  const res = await chat('demo.limit02', { level: 'megacode' }, ['github']);
  assert.equal(res.status, 429);
  assert.match((await res.json()).message, /MEGAcode uses 5 messages/);
});

test('Auto picks for each message, counts as 1 and never needs GitHub', async () => {
  const res = await chat('demo.auto01', { model: 'auto', level: 'megacode', messages: [{ role: 'user', content: 'hi!' }] });
  assert.equal(res.status, 200);
  const evts = events(await res.text());
  assert.equal(evts[0].usage.record.session.count, 1);
  assert.deepEqual(evts.find((e) => e.type === 'auto'), { type: 'auto', model: '2.1', level: 'fast', why: 'a quick hello' });
  const game = events(await (await chat('demo.auto01', { model: 'auto', mode: 'coding', messages: [{ role: 'user', content: 'Make me a racing game' }] })).text());
  assert.deepEqual(game.find((e) => e.type === 'auto'), { type: 'auto', model: '4.4', level: 'high', why: 'a whole new program' });
  assert.match(game.filter((e) => e.type === 'text').map((e) => e.text).join(''), /```html/);
  assert.equal(game.find((e) => e.type === 'usage').usage.record.session.count, 2);
});

test('Coding mode answers with a game the Run button can play', async () => {
  const res = await chat('demo.code01', { mode: 'coding', level: 'not-a-level', model: 'constructor' });
  assert.equal(res.status, 200);
  const evts = events(await res.text());
  assert.equal(evts[0].usage.record.session.count, 1);
  const text = evts.filter((e) => e.type === 'text').map((e) => e.text).join('');
  assert.match(text, /```html\n<!DOCTYPE html>/);
  assert.match(text, /<canvas/);
});

test('asking for a picture gets one drawn in SVG', async () => {
  const res = await chat('demo.pic001', { messages: [{ role: 'user', content: 'Draw me a dragon' }] });
  assert.equal(res.status, 200);
  const text = events(await res.text()).filter((e) => e.type === 'text').map((e) => e.text).join('');
  assert.match(text, /```svg\n<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 1200 800" width="1200" height="800">\n<title>/);
  assert.match(text, /<\/svg>\n```/);
});

test('a spoken message gets a short reply in plain words', async () => {
  const res = await chat('demo.voice01', { voice: true });
  assert.equal(res.status, 200);
  const text = events(await res.text()).filter((e) => e.type === 'text').map((e) => e.text).join('');
  assert.match(text, /^Demo reply\. /);
  assert.match(text, /You said: Plan my week\./);
  assert.doesNotMatch(text, /[*`#_]/);
});

test('bad requests are refused', async () => {
  assert.equal((await chat('x')).status, 400);
  assert.equal((await chat('demo.bad001', { messages: [{ role: 'assistant', content: 'hi' }] })).status, 400);
  assert.equal((await fetch(`${base}/api/usage?uid=<bad>`)).status, 400);
  assert.equal((await fetch(`${base}/api/nope`)).status, 404);
});

test('only allowed websites may call the API from a browser', async () => {
  const ok = await fetch(`${base}/api/health`, { headers: { Origin: 'https://example.github.io' } });
  assert.equal(ok.headers.get('access-control-allow-origin'), 'https://example.github.io');
  const no = await fetch(`${base}/api/health`, { headers: { Origin: 'https://evil.example' } });
  assert.equal(no.headers.get('access-control-allow-origin'), null);
});

// What a coding reply says, for a chat so far.
async function say(id, messages, extra = {}) {
  const res = await chat(id, { mode: 'coding', messages, ...extra });
  assert.equal(res.status, 200);
  return events(await res.text()).filter((e) => e.type === 'text').map((e) => e.text).join('');
}
const REPORT = '[Automatic test report from the Amboola app, not typed by the person] The app ran your program in a test window.';
const history = (messages) => programHistory(messages.map((m) => ({ role: m.role, text: m.content })));

test('a fix counts as 1 message, but only when it answers a test report', async () => {
  const messages = [{ role: 'user', content: 'Make a game' }, { role: 'assistant', content: 'Here it is.' }, { role: 'user', content: REPORT }];
  const fix = await chat('demo.fix001', { mode: 'coding', level: 'megacode', kind: 'fix', messages }, ['github']);
  assert.equal(fix.status, 200);
  assert.equal(events(await fix.text())[0].usage.record.session.count, 1);
  // Calling something a fix doesn't make it one: without a report it costs what its level costs.
  const fake = await chat('demo.fix001', { mode: 'coding', level: 'megacode', kind: 'fix', messages: [{ role: 'user', content: 'Fix it' }] }, ['github']);
  assert.equal(fake.status, 200);
  assert.equal(events(await fake.text())[0].usage.record.session.count, 6);
});

test('carrying on with an answer the app was closed in the middle of counts as 1 message, but only after the app\'s note', async () => {
  const { RESUME_NOTE } = await import('../resume.js');
  const ask = [{ role: 'user', content: 'Make a game' }];
  const first = await chat('demo.resume0', { mode: 'coding', level: 'megacode', messages: ask }, ['github']);
  const whole = events(await first.text()).filter((e) => e.type === 'text').map((e) => e.text).join(''); // the demo's answer, all of it
  assert.match(whole, /```html/);
  const so = whole.slice(0, Math.floor(whole.length / 2));
  const more = await chat('demo.resume1', { mode: 'coding', level: 'megacode', kind: 'resume', messages: [...ask, { role: 'assistant', content: so }, { role: 'user', content: RESUME_NOTE }] }, ['github']);
  assert.equal(more.status, 200);
  const evts = events(await more.text());
  assert.equal(evts[0].usage.record.session.count, 1);
  assert.equal(so + evts.filter((e) => e.type === 'text').map((e) => e.text).join(''), whole, 'the demo carries on from exactly where it stopped');
  // Calling something that doesn't make it so: without the note it costs what its level costs.
  const fake = await chat('demo.resume1', { mode: 'coding', level: 'megacode', kind: 'resume', messages: [{ role: 'user', content: 'Go on' }] }, ['github']);
  assert.equal(fake.status, 200);
  assert.equal(events(await fake.text())[0].usage.record.session.count, 6);
});

test('when the app closed before Claude wrote anything, it answers now, for 1 message', async () => {
  const { RESUME_EMPTY } = await import('../resume.js');
  const res = await chat('demo.resume2', { mode: 'coding', level: 'megacode', kind: 'resume', messages: [{ role: 'user', content: 'Make a game' }, { role: 'user', content: RESUME_EMPTY }] }, ['github']);
  assert.equal(res.status, 200);
  const evts = events(await res.text());
  assert.equal(evts[0].usage.record.session.count, 1);
  assert.match(evts.filter((e) => e.type === 'text').map((e) => e.text).join(''), /```html/, 'the whole demo game');
});

test('demo: a buggy game is fixed and changed with edits that apply', async () => {
  const m = [{ role: 'user', content: 'Make a buggy game' }];
  m.push({ role: 'assistant', content: await say('demo.flow01', m) });
  assert.match(history(m).current, /drawTrail\(g\);/);
  m.push({ role: 'user', content: `${REPORT} 1. Uncaught ReferenceError: drawTrail is not defined` });
  m.push({ role: 'assistant', content: await say('demo.flow01', m, { kind: 'fix' }) });
  let h = history(m);
  assert.deepEqual(h.steps.get(3).edits[0].results.map((r) => r.ok), [true]);
  assert.match(h.current, /function drawTrail\(g\)/);
  m.push({ role: 'user', content: 'make it faster with more dots' });
  m.push({ role: 'assistant', content: await say('demo.flow01', m) });
  h = history(m);
  assert.deepEqual(h.steps.get(5).edits[0].results.map((r) => r.ok), [true, true]);
  assert.match(h.current, /const a = 1\.3 \* R;/);
  assert.match(h.current, /i < 18; i\+\+/);
});

test('demo: a game with an endless loop, guarded, then fixed', async () => {
  const m = [{ role: 'user', content: 'Make a game that freezes' }];
  m.push({ role: 'assistant', content: await say('demo.loop01', m) });
  const program = history(m).current;
  assert.match(program, /\} while \(Math\.hypot\(d\.x - me\.x, d\.y - me\.y\) < W \* 2\);/);
  const line = program.split('\n').findIndex((l) => l.includes('< W * 2);')) + 1;
  assert.ok(guardLoops(program).includes(`__amboolaLoop(${line})`), 'the endless loop gets a check naming its line');
  m.push({ role: 'user', content: `${REPORT} 1. Uncaught EndlessLoop: the loop on line ${line} ran for over 3 seconds` });
  m.push({ role: 'assistant', content: await say('demo.loop01', m, { kind: 'fix' }) });
  const h = history(m);
  assert.deepEqual(h.steps.get(3).edits[0].results.map((r) => r.ok), [true]);
  assert.match(h.current, /< 60 \* R\);/);
  // A change afterwards still fits the fixed program.
  m.push({ role: 'user', content: 'more dots please' });
  m.push({ role: 'assistant', content: await say('demo.loop01', m) });
  assert.deepEqual(history(m).steps.get(5).edits[0].results.map((r) => r.ok), [true, true]);
});

test('a long program fits in a message', async () => {
  const program = `<!DOCTYPE html><title>Big</title><script>\n${'const x = 1;\n'.repeat(25000)}</script>`;
  const res = await chat('demo.big001', { mode: 'coding', messages: [{ role: 'user', content: `Fix this:\n\`\`\`html\n${program}\n\`\`\`` }] });
  assert.equal(res.status, 200);
  await res.text();
});
