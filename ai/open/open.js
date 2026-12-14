// Amboola 2.1 and 4.4 on this device: free open models (Qwen3.5, made by Alibaba's
// Qwen team, Apache 2.0) that run right in the browser, in a background thread
// (worker.js). They need no Claude key and no server, cost nothing, don't count toward
// the usage limits, and work offline once downloaded.

import CONFIG from '../config.js';

export const OPEN_MODELS = CONFIG.models.filter((m) => m.open);
export const OPEN_IDS = OPEN_MODELS.map((m) => m.id);
export const isOpen = (id) => OPEN_IDS.includes(id);
const repoOf = (id) => OPEN_MODELS.find((m) => m.id === id)?.open.repo;
// Transformers.js keeps the downloaded files in this cache.
export const CACHE = 'transformers-cache';

const state = new Map(OPEN_IDS.map((id) => [id, { status: 'idle', loaded: 0, total: 0, info: null, device: '', error: '' }]));
const listeners = new Set();
const jobs = new Map(); // job → { onText, onThinking, resolve, reject }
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
    } else if (msg.type === 'gpu-failed') {
      gpuFailed();
    } else if (msg.type === 'text') {
      jobs.get(msg.job)?.onText(msg.text);
    } else if (msg.type === 'thinking') {
      jobs.get(msg.job)?.onThinking(msg.chars);
    } else if (msg.type === 'done') {
      const j = jobs.get(msg.job);
      jobs.delete(msg.job);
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
  const err = new Error('Amboola moved to the processor on this device. Please try again.');
  for (const [, j] of jobs) j.reject(err);
  jobs.clear();
  for (const [id, s] of state) {
    if (s.status === 'loading') getWorker().postMessage({ type: 'load', model: id, repo: repoOf(id) });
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
    getWorker().postMessage({ type: 'load', model: id, repo: repoOf(id) });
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
  Object.assign(state.get(id), { status: 'idle', loaded: 0, total: 0, info: null, error: '' });
  changed(id);
}

// Asks Amboola 2.1 or 4.4. messages: [{ role: 'system'|'user'|'assistant', content }],
// the person's newest last. onText(piece) hears the answer as it's written, and
// onThinking(chars) how far its thinking got (High). Resolves with
// { text, tokens, ms, cut, stopped, device }.
export async function askOpen({ model, messages, maxTokens, think = 0, sampling, thinkSampling, onText = () => {}, onThinking = () => {}, signal }) {
  await loadOpen(model);
  if (signal?.aborted) throw new DOMException('Stopped', 'AbortError');
  const job = nextJob++;
  const w = getWorker();
  return new Promise((resolve, reject) => {
    jobs.set(job, { onText, onThinking, resolve, reject });
    signal?.addEventListener('abort', () => w.postMessage({ type: 'stop', job }), { once: true });
    w.postMessage({ type: 'ask', job, model, repo: repoOf(model), messages, maxTokens, think, sampling, thinkSampling });
  });
}
