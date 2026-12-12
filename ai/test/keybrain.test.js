// The brain from a Claude API key: streaming, Auto's JSON, errors, and the key check.
import test from 'node:test';
import assert from 'node:assert/strict';
import { keySample, checkKey, looksLikeKey, maskKey, KEY_MODELS } from '../keybrain.js';

const KEY = `sk-ant-api03-${'k'.repeat(40)}`;
const sse = (events) => new Response(events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join(''), { headers: { 'content-type': 'text/event-stream' } });
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

test('it streams the answer and sends the key from the browser', async () => {
  let sent;
  const sample = keySample(KEY, {
    fetchImpl: async (url, init) => {
      sent = { url, headers: init.headers, body: JSON.parse(init.body) };
      return sse([
        { type: 'message_start' },
        { type: 'content_block_delta', delta: { type: 'thinking_delta', thinking: 'hmm' } },
        { type: 'content_block_delta', delta: { type: 'text_delta', text: 'Hello ' } },
        { type: 'content_block_delta', delta: { type: 'text_delta', text: 'there!' } },
        { type: 'message_delta', delta: { stop_reason: 'max_tokens' } },
      ]);
    },
  });
  const seen = [];
  const out = await sample([{ role: 'user', content: 'Hi' }], { modelTier: 'quick', effort: 'low', onText: ({ text }) => seen.push(text) });
  assert.deepEqual(seen, ['Hello ', 'Hello there!']);
  assert.deepEqual(out, { text: 'Hello there!', truncated: true });
  assert.equal(sent.url, 'https://api.anthropic.com/v1/messages');
  assert.equal(sent.headers['x-api-key'], KEY);
  assert.equal(sent.headers['anthropic-dangerous-direct-browser-access'], 'true');
  assert.equal(sent.body.model, KEY_MODELS.quick);
  assert.equal(sent.body.stream, true);
  assert.deepEqual(sent.body.thinking, { type: 'adaptive' });
  assert.deepEqual(sent.body.output_config, { effort: 'low' });
});

test("Auto's pick comes back as JSON", async () => {
  const sample = keySample(KEY, { fetchImpl: async () => json(200, { content: [{ type: 'text', text: 'Sure: {"model":"2.1","level":"fast"}' }] }) });
  assert.deepEqual(await sample.json('pick'), { model: '2.1', level: 'fast' });
});

test('errors are said in plain words', async () => {
  const fails = async (status, body) => {
    const sample = keySample(KEY, { fetchImpl: async () => json(status, body) });
    return sample([{ role: 'user', content: 'Hi' }]).then(() => null, (e) => e);
  };
  assert.equal((await fails(401, { error: { message: 'invalid x-api-key' } })).code, 'bad_key');
  assert.equal((await fails(429, {})).code, 'slow_down');
  assert.equal((await fails(529, {})).code, 'busy');
  assert.equal((await fails(400, { error: { message: 'Your credit balance is too low' } })).code, 'no_credit');
  // An error in the middle of the stream keeps the words that already came.
  const sample = keySample(KEY, { fetchImpl: async () => sse([
    { type: 'content_block_delta', delta: { type: 'text_delta', text: 'Half' } },
    { type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } },
  ]) });
  const e = await sample([{ role: 'user', content: 'Hi' }]).then(() => null, (x) => x);
  assert.equal(e.code, 'busy');
  assert.equal(e.text, 'Half');
});

test('the key check, and what a key looks like', async () => {
  assert.equal(await checkKey(KEY, { fetchImpl: async (u, init) => { assert.equal(JSON.parse(init.body).max_tokens, 1); return json(200, {}); } }), true);
  await assert.rejects(checkKey(KEY, { fetchImpl: async () => json(401, {}) }), { code: 'bad_key' });
  assert.ok(looksLikeKey(KEY));
  assert.ok(!looksLikeKey('hello'));
  assert.ok(!looksLikeKey('sk-ant-short'));
  assert.equal(maskKey(KEY), 'sk-ant-…kkkk');
});
