// Runs Amboola 1.3 and 1.5 in a background thread, so the page stays smooth while
// they think. The page (own.js) sends:
//   { type: 'load', model: '1.3' }                      downloads it once, then it's on the device
//   { type: 'ask', job, model, level, mode, person, now, messages }
//   { type: 'stop', job }
//   { type: 'forget', model, shared }                    lets go of a model removed from the device
// and hears back:
//   { type: 'progress', model, file, loaded, total }    while downloading
//   { type: 'ready', model, info }
//   { type: 'text', job, text }                          the answer, a few letters at a time
//   { type: 'done', job, text, tokens, ms, cut, doc, stopped }
//   { type: 'error', job?, model?, message }
// Answers are worked out one at a time; a second chat's question waits its turn.

import { Model, pick } from './engine.js';
import { Tokenizer, ID } from './tokenizer.js';
import { Memory } from './memory.js';
import { buildPrompt, samplingFor, BANNED } from './prompt.js';
import { FILES, fileUrl, openCache } from './files.js';

const NAMES = { '1.3': 'Amboola 1.3', '1.5': 'Amboola 1.5' };
const REPEAT = 10; // see answer()

const post = (msg, transfer) => self.postMessage(msg, transfer || []);

// A file, from the device's cache when it's there, else downloaded (with progress) and kept.
async function getFile(name, onProgress) {
  const url = fileUrl(name);
  const cache = await openCache();
  const kept = cache ? await cache.match(url) : null;
  if (kept) return new Uint8Array(await kept.arrayBuffer()); // already on this device: no download to show
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Couldn't download ${name} (${res.status}).`);
  if (cache) {
    const copy = res.clone();
    // Old versions of this file go, so the device keeps one copy.
    cache.keys().then((keys) => Promise.all(keys.filter((k) => k.url.includes(`/models/${name}?`) && k.url !== url).map((k) => cache.delete(k))))
      .then(() => cache.put(url, copy)).catch(() => {});
  }
  const total = Number(res.headers.get('Content-Length')) || 0;
  if (!res.body || !onProgress) return new Uint8Array(await res.arrayBuffer());
  const reader = res.body.getReader();
  const chunks = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.length;
    onProgress(loaded, total);
  }
  const out = new Uint8Array(loaded);
  let at = 0;
  for (const c of chunks) { out.set(c, at); at += c.length; }
  return out;
}

async function gunzip(bytes) {
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes; // the server already unpacked it
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

// Shared by both models: the words (tokenizer) and the memory.
let shared = null;
function loadShared(onProgress) {
  shared ||= (async () => {
    const vocab = JSON.parse(new TextDecoder().decode(await getFile('vocab.json')));
    const tok = new Tokenizer(vocab);
    let memory = null;
    try {
      const docs = JSON.parse(new TextDecoder().decode(await gunzip(await getFile('memory.json.gz', onProgress))));
      memory = new Memory(docs);
    } catch (e) {
      // Without its memory the model still talks, it just knows fewer facts.
      console.warn('Amboola memory not loaded:', e);
    }
    return { tok, memory };
  })();
  shared.catch(() => { shared = null; });
  return shared;
}

const models = new Map(); // '1.3' → Promise<Model>
function loadModel(id) {
  if (!FILES[id]) return Promise.reject(new Error(`There's no Amboola ${id}.`));
  if (!models.has(id)) {
    // Progress for each file this model needs (the model, and its memory the first time).
    const progress = (file) => {
      let last = 0;
      return (loaded, total) => {
        const now = Date.now();
        if (now - last < 80 && loaded < total) return;
        last = now;
        post({ type: 'progress', model: id, file, loaded, total });
      };
    };
    const p = Promise.all([
      getFile(FILES[id], progress('model')).then((bytes) => new Model(bytes.buffer)),
      loadShared(progress('memory')),
    ]).then(([model]) => model);
    p.catch(() => models.delete(id));
    models.set(id, p);
  }
  return models.get(id);
}

// ---------- Answering ----------
const queue = [];
let current = null;
const stopped = new Set();

// Lets waiting messages (like Stop) in, between tokens.
const channel = new MessageChannel();
const waiting = [];
channel.port1.onmessage = () => waiting.shift()?.();
const breathe = () => new Promise((resolve) => { waiting.push(resolve); channel.port2.postMessage(0); });

async function answer(job) {
  const model = await loadModel(job.model);
  const { tok, memory } = await loadShared();
  const level = job.level;
  const t0 = performance.now();
  const prompt = buildPrompt(tok, memory, {
    level, mode: job.mode, model: NAMES[job.model], person: job.person, now: new Date(job.now || Date.now()), messages: job.messages,
  });
  const s = model.session();
  // Reads the question in pieces, so Stop still works while it does.
  let logits;
  for (let i = 0; i < prompt.ids.length; i += 48) {
    logits = s.feed(prompt.ids.slice(i, i + 48));
    await breathe();
    if (stopped.has(job.job)) break;
  }
  const out = [];
  const stream = tok.streamer();
  let text = '';
  let cut = false;
  const settings = samplingFor(prompt, level);
  const firstBan = [...BANNED, ID.end];
  // Small models can get stuck saying the same thing over and over: no run of
  // REPEAT tokens may come twice in one answer.
  const follows = new Map(); // the REPEAT - 1 tokens before → the tokens that came next
  const before = () => out.slice(1 - REPEAT).join(',');
  while (!stopped.has(job.job)) {
    if (out.length >= prompt.room) { cut = true; break; }
    let banned = out.length ? BANNED : firstBan;
    const used = out.length >= REPEAT - 1 && follows.get(before());
    if (used) banned = [...banned, ...used];
    const id = pick(logits, { ...settings, recent: out, banned });
    if (id === ID.end) break;
    if (out.length >= REPEAT - 1) {
      const key = before();
      if (!follows.has(key)) follows.set(key, new Set());
      follows.get(key).add(id);
    }
    out.push(id);
    const piece = stream.push(id);
    if (piece) {
      text += piece;
      post({ type: 'text', job: job.job, text: piece });
    }
    if (s.left <= 0) { cut = true; break; }
    logits = s.feed([id]);
    await breathe();
  }
  const rest = stream.end();
  if (rest) { text += rest; post({ type: 'text', job: job.job, text: rest }); }
  post({
    type: 'done', job: job.job, text, tokens: out.length, promptTokens: prompt.ids.length, ms: Math.round(performance.now() - t0), cut,
    doc: prompt.doc ? prompt.doc.t : '', stopped: stopped.has(job.job),
  });
}

async function next() {
  if (current || !queue.length) return;
  current = queue.shift();
  try {
    if (!stopped.has(current.job)) await answer(current);
    else post({ type: 'done', job: current.job, text: '', tokens: 0, ms: 0, stopped: true });
  } catch (e) {
    post({ type: 'error', job: current.job, message: String(e?.message || e) });
  } finally {
    stopped.delete(current.job);
    current = null;
    next();
  }
}

self.onmessage = (e) => {
  const msg = e.data || {};
  if (msg.type === 'load') {
    loadModel(msg.model).then(
      (m) => post({ type: 'ready', model: msg.model, info: { name: m.info.name, parameters: m.parameters, trained: m.info.trained || null } }),
      (err) => post({ type: 'error', model: msg.model, message: String(err?.message || err) }),
    );
  } else if (msg.type === 'ask') {
    queue.push(msg);
    next();
  } else if (msg.type === 'forget') {
    // The person removed the model from this device (Settings).
    models.delete(msg.model);
    if (msg.shared) shared = null;
  } else if (msg.type === 'stop') {
    stopped.add(msg.job);
    const i = queue.findIndex((j) => j.job === msg.job);
    if (i >= 0) {
      queue.splice(i, 1);
      stopped.delete(msg.job);
      post({ type: 'done', job: msg.job, text: '', tokens: 0, ms: 0, stopped: true });
    }
  }
};
