// Amboola 2.1, 4.4 and 4.5 on this device: free open models (Qwen3.5, made by Alibaba's
// Qwen team, Apache 2.0) that run right in the browser, in a background thread
// (worker.js). They need no Claude key and no server, cost nothing, don't count toward
// the usage limits, and work offline once downloaded. 4.5 runs only on a graphics chip.

import CONFIG from '../config.js';

export const OPEN_MODELS = CONFIG.models.filter((m) => m.open);
export const OPEN_IDS = OPEN_MODELS.map((m) => m.id);
export const isOpen = (id) => OPEN_IDS.includes(id);
const repoOf = (id) => OPEN_MODELS.find((m) => m.id === id)?.open.repo;
// True for a model that runs only on a graphics chip (config.js: open.gpu).
export const gpuOnly = (id) => Boolean(OPEN_MODELS.find((m) => m.id === id)?.open.gpu);
// What every message to the worker about a model says about it.
const about = (id) => ({ model: id, repo: repoOf(id), gpu: gpuOnly(id) });
// Transformers.js keeps the downloaded files in this cache.
export const CACHE = 'transformers-cache';

// speed: how fast the model reads and writes on this device ({ read, write } in ms a
// token), as the worker measured it; the app fits answers on the clock to it.
const state = new Map(OPEN_IDS.map((id) => [id, { status: 'idle', loaded: 0, total: 0, info: null, device: '', error: '', speed: null }]));
const listeners = new Set();
const jobs = new Map(); // job → { model, onText, onRewind, onThinking, resolve, reject }
const warmed = new Set(); // "model\nprefix" the worker was asked to read ahead
const loading = new Map(); // id → Promise
let worker = null;
let cpuOnly = false; // WebGPU failed here once: the processor from then on
let nextJob = 1;

function changed(id) { for (const fn of listeners) { try { fn(id, state.get(id)); } catch { /* a listener's own problem */ } } }

// Hears about downloads: fn(id, { status: 'idle'|'loading'|'ready'|'error', loaded, total, device, error }).
export function onOpenChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export const openState = (id) => state.get(id);

function getWorker() {
  if (worker) return worker;
  worker = new Worker(new URL(cpuOnly ? './worker.js?cpu' : './worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = (e) => {
    const msg = e.data || {};
    const s = msg.model ? state.get(msg.model) : null;
    if (msg.type === 'device' && s) {
      s.device = msg.device;
      changed(msg.model);
    } else if (msg.type === 'progress' && s) {
      Object.assign(s, { status: 'loading', loaded: msg.loaded, total: msg.total });
      changed(msg.model);
    } else if (msg.type === 'ready' && s) {
      Object.assign(s, { status: 'ready', info: msg.info, device: msg.info?.device || s.device, error: '' });
      changed(msg.model);
    } else if (msg.type === 'speed' && s) {
      s.speed = { read: msg.read, write: msg.write };
    } else if (msg.type === 'gone' && s) {
      // The worker let go of it to make room for a bigger one: it gets ready again when it's next asked.
      Object.assign(s, { status: 'idle', info: null });
      for (const k of warmed) if (k.startsWith(`${msg.model}\n`)) warmed.delete(k);
      changed(msg.model);
    } else if (msg.type === 'gpu-failed') {
      gpuFailed();
    } else if (msg.type === 'text') {
      jobs.get(msg.job)?.onText(msg.text);
    } else if (msg.type === 'rewind') {
      jobs.get(msg.job)?.onRewind(msg.text);
    } else if (msg.type === 'thinking') {
      jobs.get(msg.job)?.onThinking(msg.chars);
    } else if (msg.type === 'done') {
      const j = jobs.get(msg.job);
      jobs.delete(msg.job);
      if (j && msg.speed && state.has(j.model)) state.get(j.model).speed = msg.speed;
      j?.resolve(msg);
    } else if (msg.type === 'error') {
      if (msg.job) {
        const j = jobs.get(msg.job);
        jobs.delete(msg.job);
        j?.reject(new Error(msg.message));
      } else if (s) {
        Object.assign(s, { status: 'error', error: msg.message });
        changed(msg.model);
      }
    }
  };
  worker.onerror = (e) => {
    const err = new Error(e.message || 'Amboola stopped working on this device.');
    for (const [, j] of jobs) j.reject(err);
    jobs.clear();
    for (const [id, s] of state) if (s.status === 'loading') { Object.assign(s, { status: 'error', error: err.message }); changed(id); }
    loading.clear();
    warmed.clear();
    worker = null;
  };
  return worker;
}

// The graphics chip couldn't run a model: a new worker runs them on the processor, with
// the processor build of the engine. Models that were loading load again there (the
// files are already on the device); ready ones load again with their next message.
function gpuFailed() {
  cpuOnly = true;
  worker?.terminate();
  worker = null;
  warmed.clear();
  const err = new Error('Amboola moved to the processor on this device. Please try again.');
  for (const [, j] of jobs) j.reject(err);
  jobs.clear();
  for (const [id, s] of state) {
    if (s.status === 'loading') getWorker().postMessage({ type: 'load', ...about(id) });
    else if (s.status === 'ready') { Object.assign(s, { status: 'idle', info: null }); changed(id); }
  }
}

// Downloads the model once (it stays on the device) and gets it ready.
export function loadOpen(id) {
  if (!isOpen(id)) return Promise.reject(new Error(`There's no Amboola ${id} on this device.`));
  const s = state.get(id);
  if (s.status === 'ready') return Promise.resolve(s.info);
  if (!loading.has(id)) {
    const p = new Promise((resolve, reject) => {
      const off = onOpenChange((which, st) => {
        if (which !== id) return;
        if (st.status === 'ready') { off(); resolve(st.info); }
        else if (st.status === 'error') { off(); reject(new Error(st.error)); }
      });
    });
    p.catch(() => {}).finally(() => loading.delete(id));
    loading.set(id, p);
    Object.assign(s, { status: 'loading', loaded: 0, total: 0, error: '' });
    changed(id);
    getWorker().postMessage({ type: 'load', ...about(id) });
  }
  return loading.get(id);
}

async function cachedUrls(id) {
  try {
    if (!(await caches.has(CACHE))) return [];
    const cache = await caches.open(CACHE);
    const repo = `/${repoOf(id)}/`;
    return (await cache.keys()).filter((r) => r.url.includes(repo)).map((r) => r.url);
  } catch { return []; } // no Cache Storage here
}

// True when the model's weights are already on this device.
export async function openDownloaded(id) {
  return (await cachedUrls(id)).some((u) => /\.onnx_data|\.onnx(\?|$)/.test(u));
}

// Takes the model off this device (Settings).
export async function removeOpen(id) {
  if (!isOpen(id)) return;
  try {
    const cache = await caches.open(CACHE);
    await Promise.all((await cachedUrls(id)).map((u) => cache.delete(u)));
  } catch { /* nothing kept */ }
  worker?.postMessage({ type: 'forget', model: id });
  for (const k of warmed) if (k.startsWith(`${id}\n`)) warmed.delete(k);
  Object.assign(state.get(id), { status: 'idle', loaded: 0, total: 0, info: null, error: '', speed: null });
  changed(id);
}

// Gets a model that is ready ahead for the next question: it reads the first part of
// its instructions (prefix, the same from question to question) and keeps what it read,
// and it measures how fast it is on this device. Only once for each prefix.
export function warmOpen(id, prefix) {
  if (!isOpen(id) || !prefix || state.get(id).status !== 'ready') return;
  const key = `${id}\n${prefix}`;
  if (warmed.has(key)) return;
  warmed.add(key);
  getWorker().postMessage({ type: 'warm', ...about(id), prefix });
}

// Asks Amboola 2.1, 4.4 or 4.5. messages: [{ role: 'system'|'user'|'assistant', content }],
// the person's newest last. prefix: the start of the system message that stays the same
// from question to question (the worker keeps what it read of it). limitMs: the answer
// ends within this many ms, at the end of a sentence (0: no clock). onText(piece) hears
// the answer as it's written; onRewind(text), that the answer so far is now just text (it
// was writing the same thing over and over, so it went back: repeats.js); and
// onThinking(chars), how far its thinking got (High). start: what the answer already has (the
// app closed while it was written): the model writes on from there, and onText hears only
// what it adds. Resolves with { text, tokens, ms, cut, late, stopped, device, readTokens,
// cachedTokens, rewinds }, the text with the start in it.
export async function askOpen({ model, messages, prefix = '', limitMs = 0, maxTokens, think = 0, sampling, thinkSampling, start = '', onText = () => {}, onRewind = () => {}, onThinking = () => {}, signal }) {
  await loadOpen(model);
  if (signal?.aborted) throw new DOMException('Stopped', 'AbortError');
  const job = nextJob++;
  const w = getWorker();
  if (prefix) warmed.add(`${model}\n${prefix}`); // read with this question, then kept
  return new Promise((resolve, reject) => {
    jobs.set(job, { model, onText, onRewind, onThinking, resolve, reject });
    signal?.addEventListener('abort', () => w.postMessage({ type: 'stop', job }), { once: true });
    w.postMessage({ type: 'ask', job, ...about(model), messages, prefix, limitMs, maxTokens, think, sampling, thinkSampling, start });
  });
}
