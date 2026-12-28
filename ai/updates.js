// Updates, as the page sees them. The service worker (sw.js) keeps the app on this device and
// gets each new version ready in the background; this module asks it which version the page
// uses and whether a newer one is ready (with what's new in it), checks for one now and then,
// and installs it when the person presses Update. versions.json lists every version with
// what's new; the app reads its own copy for "What's new".

const HOUR = 60 * 60 * 1000;

// mode: 'release' (updates through sw.js), 'dev' (run from the person's own computer with
// npm start: the files are always the newest, so there are no updates) or 'none' (no service
// worker here: inside Claude, or opened from a file). page: the version this page runs.
// version: the version in use now (another window can update the app). latest: the newest
// version saved on this device. ready: it's newer than the one in use, and installs with
// Update. news: what's new in the versions after the one in use, newest first.
// busy: '' | 'checking' | 'downloading' | 'updating'. problem: why the last check or update
// didn't work. checked: when the last check finished.
export const updates = { mode: 'none', page: 0, version: 0, latest: 0, ready: false, news: [], busy: '', problem: '', checked: 0 };

let reg = null;
let onChange = () => {};
let started = false;
let history = null;

function set(changes) {
  Object.assign(updates, changes);
  onChange(updates);
}

// Every version, newest first, as this page's own versions.json lists them.
export function versionHistory() {
  history ||= fetch(new URL('versions.json', import.meta.url))
    .then((r) => (r.ok ? r.json() : { versions: [] }))
    .then((d) => (Array.isArray(d.versions) ? d.versions : []))
    .catch(() => { history = null; return []; });
  return history;
}

// Asks the service worker that controls this page; null when there's none, or no answer.
function talk(type, ms = 8000) {
  const worker = navigator.serviceWorker?.controller;
  if (!worker) return Promise.resolve(null);
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    const timer = setTimeout(() => resolve(null), ms);
    channel.port1.onmessage = (e) => { clearTimeout(timer); resolve(e.data); };
    worker.postMessage({ type }, [channel.port2]);
  });
}

async function refresh() {
  const s = await talk('status');
  if (!s || s.error) return;
  set({
    mode: s.mode,
    page: updates.page || s.version,
    version: s.version,
    latest: s.latest,
    ready: Boolean(s.ready),
    news: Array.isArray(s.news) ? [...s.news].sort((a, b) => b.version - a.version) : [],
    // Ready means its files are all saved: done downloading, though the browser can take a few
    // more seconds to finish switching workers.
    ...(s.ready && updates.busy === 'downloading' ? { busy: '' } : {}),
  });
}

// When a worker is done installing (or gave up).
const settled = (w) => new Promise((resolve) => {
  if (!w || w.state === 'activated' || w.state === 'redundant') { resolve(w?.state || ''); return; }
  w.addEventListener('statechange', () => { if (w.state === 'activated' || w.state === 'redundant') resolve(w.state); });
});

// Starts updates: registers the service worker where the app can have one, and calls
// changed(updates) whenever something about them changes.
export function startUpdates(changed) {
  onChange = changed;
  if (started) return;
  started = true;
  const can = 'serviceWorker' in navigator && !window.claude?.use && window.isSecureContext && /^https?:$/.test(location.protocol);
  if (!can) {
    versionHistory().then((list) => set({ mode: 'none', page: list[0]?.version || 0, version: list[0]?.version || 0, latest: list[0]?.version || 0 }));
    return;
  }
  const sw = navigator.serviceWorker;
  sw.addEventListener('controllerchange', refresh);
  sw.addEventListener('message', (e) => {
    if (e.data?.type !== 'amboola-update' || (e.data.what !== 'status' && e.data.what !== 'updated')) return;
    refresh();
  });
  const register = () => sw.register(new URL('sw.js', import.meta.url), { updateViaCache: 'none' }).then((r) => {
    reg = r;
    // A new version found while the page is open: it downloads first, then shows as ready.
    r.addEventListener('updatefound', () => {
      const w = r.installing;
      if (!w || !sw.controller) return; // the first worker of all: nothing to update yet
      set({ busy: updates.busy || 'downloading' });
      settled(w).then(async (state) => {
        if (updates.busy === 'downloading') set({ busy: '' });
        await refresh();
        if (state === 'redundant' && !updates.ready) set({ problem: "The update didn't download. Amboola tries again later." });
      });
    });
    refresh();
  }).catch(() => { /* still works, just not offline and without updates */ });
  if (document.readyState === 'complete') register(); else addEventListener('load', register, { once: true });
  // While the app stays open: a look for a new version every hour, and when it comes back.
  setInterval(() => { if (!document.hidden) checkUpdates(true); }, HOUR);
  addEventListener('online', () => checkUpdates(true));
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && Date.now() - updates.checked > HOUR) checkUpdates(true);
  });
}

// Looks for a new version now (Check for updates, or quiet for the regular look).
export async function checkUpdates(quiet = false) {
  if (!reg || updates.mode !== 'release' || updates.busy === 'updating') return;
  if (!quiet) set({ busy: 'checking', problem: '' });
  try {
    await reg.update();
    const w = reg.installing || reg.waiting;
    if (w) {
      if (!quiet) set({ busy: 'downloading' });
      const state = await settled(w);
      if (state === 'redundant' && !quiet) set({ problem: "The update didn't download. Try again in a few minutes." });
    }
  } catch {
    if (!quiet) set({ problem: navigator.onLine === false ? "You're offline, so Amboola can't check for updates." : "Couldn't check for updates. Try again later." });
  }
  updates.checked = Date.now();
  await refresh();
  if (!quiet || updates.busy === 'downloading') set({ busy: '' });
}

// Update: the newer version is used from now on, and the page opens again with it.
export async function installUpdate() {
  if (!updates.ready) return false;
  set({ busy: 'updating', problem: '' });
  const answer = await talk('update', 15000);
  if (answer?.ok) {
    location.reload();
    return true;
  }
  set({ busy: '', problem: "The update didn't install. Try again." });
  await refresh();
  return false;
}
