import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { noteIsolation } from '../auth.js';

// The service worker (sw.js), run with stand-ins for what a browser gives it: Cache
// Storage, the network and the events. It makes the app's pages cross-origin isolated
// (so 2.1 and 4.4 can use several cores), and redirect.html only when the page that opens
// Microsoft's pop-up is isolated too, as that page notes in Cache Storage (auth.js).
const BASE = 'https://example.org/Amboola/ai/';
const ISOLATED = 'isolate-and-credentialless';
const SOURCE = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

// A browser keeps a response's type ('basic' for this site's files) when it's copied or saved.
function typed(res, type) {
  const clone = res.clone.bind(res);
  Object.defineProperties(res, { type: { value: type }, clone: { value: () => typed(clone(), type) } });
  return res;
}
const copy = (res) => res.clone();
// What a page that moved gives a service worker: a redirect it can't read (status 0).
const redirect = () => {
  const res = typed(new Response(null), 'opaqueredirect');
  return Object.defineProperties(res, { status: { value: 0 }, ok: { value: false } });
};

function fakeCaches() {
  const stores = new Map();
  const key = (r, o = {}) => {
    const url = new URL(typeof r === 'string' ? r : r.url, BASE);
    if (o.ignoreSearch) url.search = '';
    return url.href;
  };
  const open = async (name) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const m = stores.get(name);
    return {
      put: async (r, res) => { m.set(key(r), copy(res)); },
      match: async (r, o) => { const res = m.get(key(r, o)); return res && copy(res); },
      addAll: async () => {},
    };
  };
  return {
    stores,
    open,
    match: async (r, o) => {
      for (const m of stores.values()) { const res = m.get(key(r, o)); if (res) return copy(res); }
      return undefined;
    },
    keys: async () => [...stores.keys()],
    delete: async (name) => stores.delete(name),
  };
}

// Loads sw.js; `site` answers its requests (path → [status, body, type]) or throws when offline.
function serviceWorker(site) {
  const listeners = {};
  const caches = fakeCaches();
  const net = { offline: false, asked: [] };
  const fetch = async (req) => {
    const url = new URL(req.url);
    net.asked.push(url.pathname);
    if (net.offline) throw new TypeError('Failed to fetch');
    const [status, body] = site[url.pathname] || [404, 'Not found'];
    if (status === 0) return redirect();
    return typed(new Response(body, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-From': 'site' } }), 'basic');
  };
  const self = { addEventListener: (type, fn) => { listeners[type] = fn; }, skipWaiting() {}, clients: { claim() {} } };
  vm.runInContext(SOURCE, vm.createContext({ self, caches, fetch, Response, Headers, URL, location: new URL(`${BASE}sw.js`), console }));
  // What the worker answers a request with (undefined when it lets the browser do it).
  const ask = async (path, mode = 'navigate') => {
    let answer;
    listeners.fetch({ request: { method: 'GET', url: new URL(path, BASE).href, mode }, respondWith: (p) => { answer = p; } });
    return answer && (await answer);
  };
  // A new version takes over: it removes the files of older versions.
  const activate = async () => {
    let done;
    listeners.activate({ waitUntil: (p) => { done = p; } });
    await done;
  };
  return { ask, activate, caches, net };
}

const SITE = {
  '/Amboola/ai/': [200, '<!doctype html><title>Amboola AI</title>'],
  '/Amboola/ai/index.html': [200, '<!doctype html><title>Amboola AI</title>'],
  '/Amboola/ai/redirect.html': [200, '<!doctype html><p>Finishing sign-in…</p>'],
  '/Amboola/ai/app.js': [200, 'export {};'],
  '/Amboola/ai/moved': [0, null],
};

test('the app\'s pages are served cross-origin isolated, as they were sent otherwise', async () => {
  const sw = serviceWorker(SITE);
  for (const path of ['./', 'index.html', 'index.html?chat=2']) {
    const res = await sw.ask(path);
    assert.equal(res.headers.get('Document-Isolation-Policy'), ISOLATED, path);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('Content-Type'), 'text/html; charset=utf-8');
    assert.equal(res.headers.get('X-From'), 'site');
    assert.match(await res.text(), /<title>Amboola AI<\/title>/);
  }
  // Not the files a page loads (the models' worker is isolated with its page).
  const script = await sw.ask('app.js', 'same-origin');
  assert.equal(script.headers.get('Document-Isolation-Policy'), null);
  // A missing page, a redirect and the server's answers are left as they come.
  assert.equal((await sw.ask('nothing-here.html')).headers.get('Document-Isolation-Policy'), null);
  assert.equal((await sw.ask('moved')).type, 'opaqueredirect');
  assert.equal(await sw.ask('api/chat'), undefined);
});

test('offline, the saved page is isolated too', async () => {
  const sw = serviceWorker(SITE);
  await sw.ask('index.html'); // saved as it comes from the network
  await new Promise((r) => setTimeout(r, 0));
  sw.net.offline = true;
  const res = await sw.ask('index.html');
  assert.equal(res.headers.get('Document-Isolation-Policy'), ISOLATED);
  assert.match(await res.text(), /Amboola AI/);
});

test('redirect.html is isolated only when the page that opened Microsoft\'s pop-up is', async () => {
  const sw = serviceWorker(SITE);
  const redirect = `${BASE}redirect.html`;
  const isolation = async () => (await sw.ask('redirect.html')).headers.get('Document-Isolation-Policy');
  // Nothing noted yet (a first visit, before this worker served the page): not isolated.
  assert.equal(await isolation(), null);
  globalThis.caches = sw.caches; // auth.js writes where sw.js reads
  try {
    await noteIsolation(redirect, true);
    assert.equal(await isolation(), ISOLATED);
    await noteIsolation(redirect, false);
    assert.equal(await isolation(), null);
    await noteIsolation(redirect, true);
    assert.equal(await isolation(), ISOLATED);
  } finally {
    delete globalThis.caches;
  }
  // The note is kept apart from the app's files, so a new version of sw.js keeps it.
  await (await sw.caches.open('amboola-v1')).put(`${BASE}app.js`, new Response('old'));
  await sw.activate();
  assert.equal(sw.caches.stores.has('amboola-v1'), false, 'an old version\'s files go');
  assert.ok(sw.caches.stores.get('isolation').has(redirect), 'the note stays');
});

test('without Cache Storage, noting it does nothing (and nothing breaks)', async () => {
  await noteIsolation(`${BASE}redirect.html`, true); // no caches here at all
});
