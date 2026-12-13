// Runs the server against a stand-in Claude API on this computer, so the requests it
// sends to Claude can be checked without a Claude account: Auto's quick pick first,
// then the answer with the model and level Auto picked.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AI_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const requests = [];
let mock;
let child;
let base;
let dataDir;

const sse = (type, data) => `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`;

function claudeApi(req, res) {
  let raw = '';
  req.on('data', (d) => { raw += d; });
  req.on('end', () => {
    const body = JSON.parse(raw || '{}');
    requests.push(body);
    if (!body.stream) {
      if (JSON.stringify(body.messages).includes('FAILPICK')) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ type: 'error', error: { type: 'api_error', message: 'stand-in failure' } }));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        id: 'msg_pick', type: 'message', role: 'assistant', model: body.model, stop_reason: 'end_turn', stop_sequence: null,
        content: [{ type: 'text', text: '{"model":"4.4","level":"high","why":"a whole new game"}' }],
        usage: { input_tokens: 10, output_tokens: 20 },
      }));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    res.end(
      sse('message_start', { message: { id: 'msg_1', type: 'message', role: 'assistant', model: body.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 1 } } }) +
      sse('content_block_start', { index: 0, content_block: { type: 'text', text: '' } }) +
      sse('content_block_delta', { index: 0, delta: { type: 'text_delta', text: 'Hello from the stand-in.' } }) +
      sse('content_block_stop', { index: 0 }) +
      sse('message_delta', { delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 5 } }) +
      sse('message_stop', {}),
    );
  });
}

before(async () => {
  mock = http.createServer(claudeApi);
  await new Promise((r) => mock.listen(0, '127.0.0.1', r));
  dataDir = await mkdtemp(path.join(tmpdir(), 'amboola-ai-claude-'));
  child = spawn(process.execPath, ['server.js'], {
    cwd: AI_DIR,
    env: {
      ...process.env,
      PORT: '0',
      ANTHROPIC_API_KEY: 'test-key',
      ANTHROPIC_AUTH_TOKEN: '',
      ANTHROPIC_BASE_URL: `http://127.0.0.1:${mock.address().port}`,
      AMBOOLA_WEB_SEARCH: 'off',
      AMBOOLA_FAKE_BRAIN: '',
      AMBOOLA_MODEL_44: '', AMBOOLA_MODEL: '', AMBOOLA_MODEL_21: '', AMBOOLA_AUTO_AI: '',
      AMBOOLA_DATA_DIR: dataDir,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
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
  mock?.close();
  await rm(dataDir, { recursive: true, force: true });
});

async function ask(content, extra = {}) {
  const res = await fetch(`${base}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: [{ role: 'user', content }], user: { id: 'demo.claude01', name: 'Sam', demo: true }, ...extra }),
  });
  assert.equal(res.status, 200);
  return (await res.text()).split('\n\n').filter((b) => b.startsWith('data: ')).map((b) => JSON.parse(b.slice(6)));
}
const systemText = (body) => body.system.map((b) => b.text).join('\n');

test('Auto asks the quick model first, then answers with its pick', async () => {
  requests.length = 0;
  const evts = await ask('Make me a racing game', { model: 'auto', mode: 'coding' });
  assert.equal(requests.length, 2);
  const [pick, answer] = requests;
  assert.equal(pick.model, 'claude-haiku-5-5');
  assert.equal(pick.stream, undefined);
  assert.deepEqual(pick.thinking, { type: 'disabled' });
  assert.equal(pick.output_config.effort, 'low');
  assert.equal(pick.output_config.format.type, 'json_schema');
  assert.deepEqual(pick.output_config.format.schema.properties.level.enum, ['fast', 'medium', 'high']);
  assert.match(pick.messages[0].content, /Mode: Coding[\s\S]*<message>\nMake me a racing game\n<\/message>/);
  assert.equal(answer.model, 'claude-opus-5-5');
  assert.equal(answer.stream, true);
  assert.equal(answer.output_config.effort, 'high');
  assert.equal(answer.max_tokens, 64000);
  assert.match(systemText(answer), /they use Auto, which picked Claude, level High, for this message/);
  assert.match(systemText(answer), /# Coding mode/);
  assert.deepEqual(evts.find((e) => e.type === 'auto'), { type: 'auto', model: '4.4', level: 'high', why: 'a whole new game' });
  assert.equal(evts.filter((e) => e.type === 'text').map((e) => e.text).join(''), 'Hello from the stand-in.');
  assert.equal(evts.at(-1).type, 'done');
  assert.equal(evts[0].usage.record.session.count, 1);
});

test('a hello skips the quick model and goes to Amboola 2.1 Fast', async () => {
  requests.length = 0;
  const evts = await ask('hi there!', { model: 'auto' });
  assert.equal(requests.length, 1);
  assert.equal(requests[0].model, 'claude-haiku-5-5');
  assert.equal(requests[0].output_config.effort, 'low');
  assert.equal(requests[0].max_tokens, 16000);
  assert.deepEqual(evts.find((e) => e.type === 'auto'), { type: 'auto', model: '2.1', level: 'fast', why: 'a quick hello' });
});

test('a model picked by hand never asks the quick model', async () => {
  requests.length = 0;
  const evts = await ask('Tell me about volcanoes', { model: '2.1', level: 'medium' });
  assert.equal(requests.length, 1);
  assert.equal(requests[0].model, 'claude-haiku-5-5');
  assert.equal(requests[0].output_config.effort, 'medium');
  assert.equal(evts.find((e) => e.type === 'auto'), undefined);
  assert.match(systemText(requests[0]), /Model they picked: Claude, level Medium/);
});

test('the Claude choice answers with Claude\'s main model, and unknown models fall back to it', async () => {
  requests.length = 0;
  await ask('Tell me about volcanoes', { model: 'claude', level: 'high' });
  assert.equal(requests.length, 1);
  assert.equal(requests[0].model, 'claude-opus-5-5');
  assert.equal(requests[0].output_config.effort, 'high');
  assert.match(systemText(requests[0]), /Model they picked: Claude, level High/);
  requests.length = 0;
  await ask('Tell me about volcanoes', { model: '1.5', level: 'medium' }); // on the device only: the server answers as Claude
  assert.equal(requests[0].model, 'claude-opus-5-5');
});

test('a spoken message asks Claude for a short spoken answer, and tells Auto it was spoken', async () => {
  requests.length = 0;
  await ask('Help me plan my week', { model: '4.4', level: 'medium', voice: true });
  assert.equal(requests.length, 1);
  assert.match(systemText(requests[0]), /How they talk to you: by voice, with the voice assistant/);
  assert.match(systemText(requests[0]), /## Voice\n\nThey are talking to you with the voice assistant/);
  requests.length = 0;
  await ask('Help me plan my week', { model: '4.4', level: 'medium' });
  assert.doesNotMatch(systemText(requests[0]), /## Voice/);
  requests.length = 0;
  await ask('Help me plan my week', { model: 'auto', voice: true });
  assert.equal(requests.length, 2);
  assert.match(requests[0].messages[0].content, /Spoken: yes, with the voice assistant/);
  assert.match(systemText(requests[1]), /## Voice/);
});

// Last: after a failure the quick model rests for a minute.
test('when the quick model fails, the words decide, and it rests a while', async () => {
  requests.length = 0;
  let evts = await ask('FAILPICK: prove that the square root of 2 is irrational', { model: 'auto' });
  assert.equal(requests.length, 2);
  assert.deepEqual(evts.find((e) => e.type === 'auto'), { type: 'auto', model: '4.4', level: 'high', why: 'a hard question' });
  assert.equal(requests[1].model, 'claude-opus-5-5');
  assert.equal(evts.at(-1).type, 'done');
  evts = await ask('What should I cook tonight?', { model: 'auto' });
  assert.equal(requests.length, 3); // the answer only: the quick model is resting
  assert.deepEqual(evts.find((e) => e.type === 'auto'), { type: 'auto', model: '4.4', level: 'medium', why: 'an everyday question' });
});
