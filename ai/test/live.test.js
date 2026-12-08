// The live channel: one connection per page carries the replies of all its chats,
// so 10 chats can answer at once (5 of them coding). Demo replies, no AI is called.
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
  dataDir = await mkdtemp(path.join(tmpdir(), 'amboola-ai-live-'));
  child = spawn(process.execPath, ['server.js'], {
    cwd: AI_DIR,
    env: { ...process.env, PORT: '0', AMBOOLA_FAKE_BRAIN: '1', AMBOOLA_DATA_DIR: dataDir, AMBOOLA_SESSION_MESSAGES: '200', AMBOOLA_WEEKLY_MESSAGES: '900' },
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

// Opens a live channel and collects its events.
async function openLive(id) {
  const controller = new AbortController();
  const events = [];
  const waiters = new Set();
  const res = await fetch(`${base}/api/live?channel=${id}`, { signal: controller.signal });
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/event-stream/);
  (async () => {
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) return;
        buffer += decoder.decode(value, { stream: true });
        let cut;
        while ((cut = buffer.indexOf('\n\n')) !== -1) {
          const raw = buffer.slice(0, cut);
          buffer = buffer.slice(cut + 2);
          for (const line of raw.split('\n')) {
            if (!line.startsWith('data:')) continue;
            events.push(JSON.parse(line.slice(5)));
            for (const w of [...waiters]) w();
          }
        }
      }
    } catch { /* closed */ }
  })();
  const waitFor = (pred, ms = 10000) => new Promise((resolve, reject) => {
    const check = () => {
      const e = events.find(pred);
      if (!e) return false;
      waiters.delete(check);
      clearTimeout(timer);
      resolve(e);
      return true;
    };
    const timer = setTimeout(() => { waiters.delete(check); reject(new Error('timed out waiting for an event')); }, ms);
    if (!check()) waiters.add(check);
  });
  await waitFor((e) => e.type === 'ready');
  return { id, events, waitFor, close: () => controller.abort() };
}

const post = (url, body) => fetch(`${base}${url}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const ask = (channel, job, userId, extra = {}, apps = []) => post('/api/chat', {
  messages: [{ role: 'user', content: 'Make me a game' }],
  user: { id: userId, name: 'Sam', demo: true, apps },
  channel: channel.id,
  job,
  ...extra,
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const doneOf = (ch, job) => ch.waitFor((e) => e.job === job && e.type === 'done');

test('a reply arrives on the live channel, tagged with its job', async () => {
  const ch = await openLive('channel-test-000001');
  const res = await ask(ch, 'job-single-0000001', 'live.user01');
  assert.equal(res.status, 202);
  assert.deepEqual(await res.json(), { ok: true, job: 'job-single-0000001' });
  const done = await doneOf(ch, 'job-single-0000001');
  assert.equal(done.stopReason, 'end_turn');
  const mine = ch.events.filter((e) => e.job === 'job-single-0000001');
  assert.equal(mine[0].type, 'usage');
  assert.match(mine.filter((e) => e.type === 'text').map((e) => e.text).join(''), /Demo reply/);
  ch.close();
});

test('10 chats answer at once, and 5 of them can be coding', async () => {
  const ch = await openLive('channel-test-000002');
  const jobs = [];
  for (let i = 0; i < 5; i++) {
    const job = `job-coding-${i}000000`;
    assert.equal((await ask(ch, job, 'live.user02', { mode: 'coding' })).status, 202);
    jobs.push(job);
  }
  const sixth = await ask(ch, 'job-coding-6000000', 'live.user02', { mode: 'coding' });
  assert.equal(sixth.status, 429);
  const info = await sixth.json();
  assert.equal(info.code, 'busy');
  assert.match(info.message, /5 coding chats/);
  for (let i = 0; i < 5; i++) {
    const job = `job-chat-${i}0000000`;
    assert.equal((await ask(ch, job, 'live.user02')).status, 202);
    jobs.push(job);
  }
  const eleventh = await ask(ch, 'job-chat-x0000000', 'live.user02');
  assert.equal(eleventh.status, 429);
  assert.match((await eleventh.json()).message, /10 chats/);
  // Someone else on the same network can still chat.
  const other = await ask(ch, 'job-other-0000000', 'live.user03');
  assert.equal(other.status, 202);
  await Promise.all([...jobs, 'job-other-0000000'].map((j) => doneOf(ch, j)));
  for (const j of jobs.slice(0, 5)) {
    const text = ch.events.filter((e) => e.job === j && e.type === 'text').map((e) => e.text).join('');
    assert.match(text, /```html\n<!DOCTYPE html>/, `${j} got its own whole reply`);
  }
  // Once they're done, there's room again.
  const again = await ask(ch, 'job-again-0000000', 'live.user02', { mode: 'coding' });
  assert.equal(again.status, 202);
  await doneOf(ch, 'job-again-0000000');
  ch.close();
});

test('Stop ends one reply and frees its place', async () => {
  const ch = await openLive('channel-test-000003');
  assert.equal((await ask(ch, 'job-mega-00000000', 'live.user04', { level: 'megacode' }, ['github'])).status, 202);
  for (let i = 1; i < 5; i++) assert.equal((await ask(ch, `job-code-${i}0000000`, 'live.user04', { mode: 'coding' })).status, 202);
  assert.equal((await ask(ch, 'job-code-50000000', 'live.user04', { mode: 'coding' })).status, 429);
  const stop = await (await post('/api/stop', { channel: ch.id, job: 'job-mega-00000000' })).json();
  assert.equal(stop.stopped, true);
  await sleep(50);
  assert.equal((await ask(ch, 'job-code-60000000', 'live.user04', { mode: 'coding' })).status, 202);
  await Promise.all(['job-code-10000000', 'job-code-60000000'].map((j) => doneOf(ch, j)));
  assert.ok(!ch.events.some((e) => e.job === 'job-mega-00000000' && e.type === 'done'), 'a stopped reply never finishes');
  assert.equal((await (await post('/api/stop', { channel: ch.id, job: 'job-nope-00000000' })).json()).stopped, false);
  ch.close();
});

test('closing the page stops its replies', async () => {
  const ch = await openLive('channel-test-000004');
  for (let i = 0; i < 10; i++) assert.equal((await ask(ch, `job-gone-${i}0000000`, 'live.user05')).status, 202);
  ch.close();
  await sleep(100);
  const next = await openLive('channel-test-000005');
  for (let i = 0; i < 10; i++) assert.equal((await ask(next, `job-next-${i}0000000`, 'live.user05')).status, 202);
  await Promise.all(Array.from({ length: 10 }, (_, i) => doneOf(next, `job-next-${i}0000000`)));
  next.close();
});

test('a channel the server does not know is refused', async () => {
  const res = await post('/api/chat', {
    messages: [{ role: 'user', content: 'hi' }],
    user: { id: 'live.user06', name: 'Sam', demo: true },
    channel: 'channel-not-open-0001',
    job: 'job-lost-00000000',
  });
  assert.equal(res.status, 409);
  assert.equal((await res.json()).code, 'no_channel');
  assert.equal((await fetch(`${base}/api/live?channel=bad`)).status, 400);
});
