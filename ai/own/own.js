// Amboola's own models, Amboola 1.3 and Amboola 1.5: trained from zero by Amboola
// (train/), and run right on this device, in a background thread (worker.js). They
// need no server, no key and no internet once downloaded, and don't use up the
// usage limits.

import { FILES, SHARED, fileUrl, openCache } from './files.js';

export const OWN_IDS = ['1.3', '1.5'];
export const isOwn = (id) => OWN_IDS.includes(id);
// The app's levels as the models know them.
const LEVEL_TOKEN = { fast: 'fast', medium: 'medium', high: 'high', megacode: 'mega' };

const state = new Map(OWN_IDS.map((id) => [id, { status: 'idle', loaded: 0, total: 0, info: null, error: '', files: {} }]));
const listeners = new Set();
const jobs = new Map(); // job → { onText, resolve, reject }
let worker = null;
let nextJob = 1;
const loading = new Map(); // id → Promise

function changed(id) { for (const fn of listeners) { try { fn(id, state.get(id)); } catch { /* a listener's own problem */ } } }

// Hears about downloads: fn(id, { status: 'idle'|'loading'|'ready'|'error', loaded, total, info, error }).
export function onOwnChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export const ownState = (id) => state.get(id);

function getWorker() {
  if (worker) return worker;
  worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = (e) => {
    const msg = e.data || {};
    if (msg.type === 'progress') {
      const s = state.get(msg.model);
      s.files[msg.file || 'model'] = [msg.loaded, msg.total];
      const parts = Object.values(s.files);
      Object.assign(s, { status: 'loading', loaded: parts.reduce((n, p) => n + p[0], 0), total: parts.reduce((n, p) => n + p[1], 0) });
      changed(msg.model);
    } else if (msg.type === 'ready') {
      Object.assign(state.get(msg.model), { status: 'ready', info: msg.info, error: '' });
      changed(msg.model);
    } else if (msg.type === 'text') {
      jobs.get(msg.job)?.onText(msg.text);
    } else if (msg.type === 'done') {
      const j = jobs.get(msg.job);
      jobs.delete(msg.job);
      j?.resolve(msg);
    } else if (msg.type === 'error') {
      if (msg.job) {
        const j = jobs.get(msg.job);
        jobs.delete(msg.job);
        j?.reject(new Error(msg.message));
      } else if (msg.model) {
        Object.assign(state.get(msg.model), { status: 'error', error: msg.message });
        changed(msg.model);
      }
    }
  };
  worker.onerror = (e) => {
    const err = new Error(e.message || 'Amboola’s own models stopped working on this device.');
    for (const [, j] of jobs) j.reject(err);
    jobs.clear();
    for (const [id, s] of state) if (s.status === 'loading') { Object.assign(s, { status: 'error', error: err.message }); changed(id); }
    loading.clear();
    worker = null;
  };
  return worker;
}

// Downloads the model once (it stays on the device) and gets it ready.
export function loadOwn(id) {
  if (!isOwn(id)) return Promise.reject(new Error(`There's no Amboola ${id}.`));
  const s = state.get(id);
  if (s.status === 'ready') return Promise.resolve(s.info);
  if (!loading.has(id)) {
    const p = new Promise((resolve, reject) => {
      const off = onOwnChange((which, st) => {
        if (which !== id) return;
        if (st.status === 'ready') { off(); resolve(st.info); }
        else if (st.status === 'error') { off(); reject(new Error(st.error)); }
      });
    });
    p.catch(() => {}).finally(() => loading.delete(id));
    loading.set(id, p);
    Object.assign(s, { status: 'loading', error: '' });
    changed(id);
    getWorker().postMessage({ type: 'load', model: id });
  }
  return loading.get(id);
}

// True when the model is already downloaded on this device.
export async function isDownloaded(id) {
  const cache = await openCache();
  return Boolean(cache && FILES[id] && await cache.match(fileUrl(FILES[id])));
}

// Takes the model off this device (Settings). When neither model is left, the memory
// they share goes too.
export async function removeOwn(id) {
  if (!isOwn(id)) return;
  const cache = await openCache();
  let shared = false;
  if (cache) {
    await cache.delete(fileUrl(FILES[id]));
    const left = await Promise.all(OWN_IDS.filter((o) => o !== id).map((o) => cache.match(fileUrl(FILES[o]))));
    if (!left.some(Boolean)) {
      shared = true;
      await Promise.all(SHARED.map((name) => cache.delete(fileUrl(name))));
    }
  }
  worker?.postMessage({ type: 'forget', model: id, shared });
  Object.assign(state.get(id), { status: 'idle', loaded: 0, total: 0, info: null, error: '', files: {} });
  changed(id);
}

// Asks Amboola 1.3 or 1.5. messages: [{ role: 'user'|'bot', text }], the newest last
// (the person's). onText(piece) hears the answer as it's written.
// Resolves with { text, tokens, ms, cut, doc, stopped }.
export async function askOwn({ model, level, mode, person = '', messages, onText = () => {}, signal }) {
  await loadOwn(model);
  if (signal?.aborted) throw new DOMException('Stopped', 'AbortError');
  const job = nextJob++;
  const w = getWorker();
  return new Promise((resolve, reject) => {
    jobs.set(job, { onText, resolve, reject });
    const stop = () => w.postMessage({ type: 'stop', job });
    signal?.addEventListener('abort', stop, { once: true });
    w.postMessage({
      type: 'ask', job, model, level: LEVEL_TOKEN[level] || 'medium', mode: mode === 'coding' || mode === 'code' ? 'code' : 'chat',
      person, now: Date.now(), messages,
    });
  });
}
