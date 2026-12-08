// Starts the server with demo replies (no AI is called) and checks its API.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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
