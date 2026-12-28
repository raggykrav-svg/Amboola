import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { noteIsolation } from '../auth.js';
import { writeBlock, fingerprint, manifest } from '../tools/release.mjs';

// The service worker (sw.js), run with stand-ins for what a browser gives it: Cache Storage,
// the network, the pages it controls and the events. It keeps a version of the app on the
// device until the person presses Update, saving only the files that changed; it makes the
// app's pages cross-origin isolated (so 2.1 and 4.4 can use several cores), and redirect.html
// only when the page that opens Microsoft's pop-up is isolated too, as that page notes in
// Cache Storage (auth.js).
const BASE = 'https://example.org/Amboola/ai/';
const ISOLATED = 'isolate-and-credentialless';
const SOURCE = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const tick = () => new Promise((r) => setTimeout(r, 0));

// A browser keeps a response's type ('basic' for this site's files) when it's copied or saved.
function typed(res, type) {
  const clone = res.clone.bind(res);
  Object.defineProperties(res, { type: { value: type }, clone: { value: () => typed(clone(), type) } });
  return res;
}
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
      put: async (r, res) => { m.set(key(r), res.clone()); },
      match: async (r, o = {}) => {
        if (!o.ignoreSearch) return m.get(key(r))?.clone();
        for (const [k, res] of m) if (key(k, o) === key(r, o)) return res.clone();
        return undefined;
      },
      keys: async () => [...m.keys()].map((url) => ({ url })),
      delete: async (r) => m.delete(key(r)),
    };
  };
  return {
    stores,
    open,
    has: async (name) => stores.has(name),
    match: async (r, o) => {
      for (const name of stores.keys()) { const res = await (await open(name)).match(r, o); if (res) return res; }
      return undefined;
    },
    keys: async () => [...stores.keys()],
    delete: async (name) => stores.delete(name),
  };
}

// A version of a small app: its files, and sw.js with that version's block written in.
function app(version, files, { lazy = {}, source = SOURCE } = {}) {
  const prints = (map) => Object.fromEntries(Object.entries(map).map(([p, body]) => [p, fingerprint(Buffer.from(body))]));
  const all = { 'versions.json': JSON.stringify({ versions: [{ version, title: `Version ${version}`, notes: ['New things.'], models: [] }] }), ...files };
  const filePrints = prints(all);
  const lazyPrints = prints(lazy);
  const made = { version, build: fingerprint(JSON.stringify([filePrints, lazyPrints])).slice(0, 10), files: filePrints, lazy: lazyPrints };
  return { version, build: made.build, files: { ...all, ...lazy }, sw: writeBlock(source, made) };
}
const V14 = app(14, {
  'index.html': '<!doctype html><title>Amboola AI</title><p>14',
  'redirect.html': '<!doctype html><p>Finishing sign-in…</p>',
  'app.js': 'export const v = 14;',
  'config.js': 'export default { models: [] };',
}, { lazy: { 'vendor/engine.wasm': 'ENGINE 1' } });

// The device: storage that every worker shares, the network (`site`: path → body, or
// [status, body]), and the windows the workers control.
function device(site = {}) {
  const caches = fakeCaches();
  const net = { offline: false, asked: [], site };
  const windows = [];
  const fetch = async (req) => {
    const url = new URL(typeof req === 'string' ? req : req.url);
    net.asked.push(url.pathname.replace('/Amboola/ai/', ''));
    if (net.offline) throw new TypeError('Failed to fetch');
    const path = url.pathname.replace('/Amboola/ai/', '') || 'index.html';
    const got = net.site[path] ?? (url.pathname === '/Amboola/ai/moved' ? [0, null] : [404, 'Not found']);
    const [status, body] = Array.isArray(got) ? got : [200, got];
    if (status === 0) return redirect();
    return typed(new Response(body, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-From': 'site' } }), 'basic');
  };
  return { caches, net, windows, fetch };
}

// One worker (one version of sw.js) on the device.
function worker(dev, source, origin = BASE) {
  const listeners = {};
  const self = {
    addEventListener: (type, fn) => { listeners[type] = fn; },
    skipWaiting: async () => {},
    clients: { claim: async () => {}, matchAll: async () => dev.windows },
  };
  vm.runInContext(source, vm.createContext({ self, caches: dev.caches, fetch: dev.fetch, Response, Headers, URL, crypto, location: new URL('sw.js', origin), console }));
  const run = async (type, extra = {}) => {
    const waits = [];
    const e = { ...extra, waitUntil: (p) => waits.push(p) };
    listeners[type](e);
    await Promise.all(waits);
    return e;
  };
  return {
    // Installs and takes over, as the browser does when it finds a new sw.js.
    install: async () => { await run('install'); await run('activate'); },
    // What it answers a request with (undefined when it lets the browser do it).
    ask: async (path, mode = 'navigate') => {
      let answer;
      const waits = [];
      listeners.fetch({ request: { method: 'GET', url: new URL(path, origin).href, mode }, respondWith: (p) => { answer = p; }, waitUntil: (p) => waits.push(p) });
      const res = answer && (await answer);
      await Promise.all(waits);
      return res;
    },
    // A message from a page, and its answer.
    tell: async (type) => {
      let reply;
      await run('message', { data: { type }, ports: [{ postMessage: (x) => { reply = JSON.parse(JSON.stringify(x)); } }] }); // as postMessage copies it
      return reply;
    },
  };
}
const text = async (res) => (res ? res.text() : undefined);
const site = (v) => ({ ...v.files });

test('a new visitor gets this version: its files are checked, saved, and served from the device', async () => {
  const dev = device(site(V14));
  const w = worker(dev, V14.sw);
  await w.install();
  assert.deepEqual(await w.tell('status'), { type: 'amboola-update', what: 'status', mode: 'release', version: 14, build: V14.build, latest: 14, ready: false, news: [] });
  assert.ok(!dev.net.asked.includes('vendor/engine.wasm'), 'the big engines wait until they are used');
  dev.net.asked = [];
  const page = await w.ask('./');
  assert.equal(page.headers.get('Document-Isolation-Policy'), ISOLATED);
  assert.equal(page.headers.get('Content-Type'), 'text/html; charset=utf-8');
  assert.match(await page.text(), /<p>14$/);
  assert.equal(await text(await w.ask('index.html?chat=2')), V14.files['index.html']);
  const script = await w.ask('app.js', 'same-origin');
  assert.equal(script.headers.get('Document-Isolation-Policy'), null);
  assert.equal(await script.text(), 'export const v = 14;');
  assert.deepEqual(dev.net.asked, [], 'all from the device');
  // And offline.
  dev.net.offline = true;
  assert.equal(await text(await w.ask('index.html')), V14.files['index.html']);
  assert.equal(await text(await w.ask('app.js', 'same-origin')), 'export const v = 14;');
});

test("a file that isn't the one the version names stops the install, and nothing is half saved", async () => {
  const dev = device({ ...site(V14), 'app.js': 'export const v = "still publishing";' });
  const w = worker(dev, V14.sw);
  await assert.rejects(w.install(), /app\.js isn't the file version 14 has/);
  assert.equal(await dev.caches.match(`${BASE}amboola-in-use.json`), undefined, 'no version in use');
  // The next visit, once the site is done, works.
  dev.net.site = site(V14);
  await worker(dev, V14.sw).install();
  assert.equal(await text(await worker(dev, V14.sw).ask('app.js', 'same-origin')), 'export const v = 14;');
});

test('a new version waits for Update, even after the app is closed and opened again', async () => {
  const V15 = app(15, {
    'index.html': '<!doctype html><title>Amboola AI</title><p>15',
    'redirect.html': V14.files['redirect.html'],
    'app.js': 'export const v = 15;',
    'config.js': 'export default { models: [{ id: "4.6" }] };',
  }, { lazy: { 'vendor/engine.wasm': 'ENGINE 1' } });
  const dev = device(site(V14));
  await worker(dev, V14.sw).install();
  await worker(dev, V14.sw).ask('vendor/engine.wasm', 'same-origin'); // used once: saved
  // Version 15 is published; the browser finds the new sw.js and installs it in the background.
  dev.net.site = site(V15);
  dev.net.asked = [];
  const w = worker(dev, V15.sw);
  await w.install();
  assert.deepEqual(dev.net.asked.sort(), ['app.js', 'config.js', 'index.html', 'versions.json'], 'only the files that changed');
  const status = await w.tell('status');
  assert.equal(status.version, 14);
  assert.equal(status.latest, 15);
  assert.equal(status.ready, true);
  assert.deepEqual(status.news.map((v) => v.version), [15]);
  // The page keeps version 14, and so does the app opened again later (a new worker instance).
  assert.equal(await text(await w.ask('app.js', 'same-origin')), 'export const v = 14;');
  const later = worker(dev, V15.sw);
  assert.match(await text(await later.ask('./')), /<p>14$/);
  assert.equal(await text(await later.ask('config.js', 'same-origin')), V14.files['config.js']);
  // Update.
  dev.windows.push({ messages: [], postMessage(m) { this.messages.push(JSON.parse(JSON.stringify(m))); } });
  assert.deepEqual(await later.tell('update'), { type: 'amboola-update', what: 'update', ok: true, version: 15 });
  assert.deepEqual(dev.windows[0].messages.at(-1), { type: 'amboola-update', what: 'updated', version: 15 });
  assert.match(await text(await later.ask('./')), /<p>15$/);
  assert.equal(await text(await later.ask('config.js', 'same-origin')), V15.files['config.js']);
  assert.equal((await later.tell('status')).ready, false);
  // The engine it had came along, and version 14's own files are gone.
  dev.net.offline = true;
  assert.equal(await text(await later.ask('vendor/engine.wasm', 'same-origin')), 'ENGINE 1');
  const saved = [...dev.caches.stores.get('amboola-ai-files').keys()].map((u) => u.replace(BASE, '').replace(/\?v=.*/, ''));
  assert.deepEqual(saved.sort(), ['app.js', 'config.js', 'index.html', 'redirect.html', 'vendor/engine.wasm', 'versions.json']);
});

test('the same version with other files (a fix) is used from the next time a page opens', async () => {
  const fixed = app(14, { ...Object.fromEntries(Object.entries(V14.files).filter(([p]) => !p.startsWith('vendor/') && p !== 'versions.json')), 'app.js': 'export const v = "14, fixed";' });
  const dev = device(site(V14));
  await worker(dev, V14.sw).install();
  dev.net.site = site(fixed);
  const w = worker(dev, fixed.sw);
  await w.install();
  assert.equal((await w.tell('status')).ready, false, 'not an update');
  assert.equal(await text(await w.ask('app.js', 'same-origin')), 'export const v = 14;', 'the open page keeps its files');
  await w.ask('./');
  assert.equal(await text(await w.ask('app.js', 'same-origin')), 'export const v = "14, fixed";');
});

test('a version older than MIN_VERSION moves to the newest by itself', async () => {
  const V16 = app(16, { ...Object.fromEntries(Object.entries(V14.files).filter(([p]) => !p.startsWith('vendor/') && p !== 'versions.json')), 'app.js': 'export const v = 16;' }, {
    source: SOURCE.replace(/const MIN_VERSION = \d+;/, 'const MIN_VERSION = 16;'),
  });
  const dev = device(site(V14));
  await worker(dev, V14.sw).install();
  dev.net.site = site(V16);
  const w = worker(dev, V16.sw);
  await w.install();
  assert.equal((await w.tell('status')).version, 16);
  assert.equal(await text(await w.ask('app.js', 'same-origin')), 'export const v = 16;');
});

test('a big engine is saved the first time it is used, and only when it is the right file', async () => {
  const dev = device(site(V14));
  const w = worker(dev, V14.sw);
  await w.install();
  dev.net.asked = [];
  assert.equal(await text(await w.ask('vendor/engine.wasm', 'same-origin')), 'ENGINE 1');
  assert.deepEqual(dev.net.asked, ['vendor/engine.wasm']);
  dev.net.offline = true;
  assert.equal(await text(await w.ask('vendor/engine.wasm', 'same-origin')), 'ENGINE 1', 'saved');
  // Another device, where the site has moved on: served, but not saved as version 14's.
  const other = device({ ...site(V14), 'vendor/engine.wasm': 'ENGINE 2' });
  const w2 = worker(other, V14.sw);
  await w2.install();
  assert.equal(await text(await w2.ask('vendor/engine.wasm', 'same-origin')), 'ENGINE 2');
  other.net.offline = true;
  await assert.rejects(w2.ask('vendor/engine.wasm', 'same-origin'), /Failed to fetch/);
});

test('the files saved before updates are used when they are right, and their cache goes', async () => {
  const dev = device(site(V14));
  const old = await dev.caches.open('amboola-v13');
  await old.put(`${BASE}index.html`, new Response(V14.files['index.html']));
  await old.put(`${BASE}app.js`, new Response('export const v = 13;'));
  await old.put(`${BASE}vendor/engine.wasm`, new Response('ENGINE 1'));
  await (await dev.caches.open('other-app')).put(`${BASE}x`, new Response('not ours'));
  dev.net.asked = [];
  const w = worker(dev, V14.sw);
  await w.install();
  assert.ok(!dev.net.asked.includes('index.html'), 'kept');
  assert.ok(dev.net.asked.includes('app.js'), 'downloaded again: it changed');
  assert.equal(dev.caches.stores.has('amboola-v13'), false);
  assert.equal(dev.caches.stores.has('other-app'), true, "another app's cache stays");
  dev.net.offline = true;
  assert.equal(await text(await w.ask('vendor/engine.wasm', 'same-origin')), 'ENGINE 1');
});

test("the app's pages are isolated, as they were sent otherwise; other requests are left alone", async () => {
  const dev = device(site(V14));
  const w = worker(dev, V14.sw);
  await w.install();
  for (const path of ['./', 'index.html', 'index.html?chat=2']) {
    const res = await w.ask(path);
    assert.equal(res.headers.get('Document-Isolation-Policy'), ISOLATED, path);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('X-From'), 'site');
  }
  // A missing page, a redirect and the server's answers are left as they come.
  assert.equal((await w.ask('nothing-here.html')).headers.get('Document-Isolation-Policy'), null);
  assert.equal((await w.ask('moved')).type, 'opaqueredirect');
  assert.equal(await w.ask('api/chat'), undefined);
  assert.equal(await w.ask('own/models/amboola-1.3.bin', 'same-origin'), undefined);
  assert.equal(await w.ask('https://example.com/x.js', 'cors'), undefined);
});

test("redirect.html is isolated only when the page that opened Microsoft's pop-up is", async () => {
  const dev = device(site(V14));
  const w = worker(dev, V14.sw);
  await w.install();
  const redirectUrl = `${BASE}redirect.html`;
  const isolation = async () => (await w.ask('redirect.html')).headers.get('Document-Isolation-Policy');
  // Nothing noted yet (a first visit, before this worker served the page): not isolated.
  assert.equal(await isolation(), null);
  globalThis.caches = dev.caches; // auth.js writes where sw.js reads
  try {
    await noteIsolation(redirectUrl, true);
    assert.equal(await isolation(), ISOLATED);
    await noteIsolation(redirectUrl, false);
    assert.equal(await isolation(), null);
    await noteIsolation(redirectUrl, true);
  } finally {
    delete globalThis.caches;
  }
  // The note is kept apart from the app's files, so a new version keeps it.
  dev.net.site = site(app(15, { ...V14.files, 'app.js': 'export const v = 15;' }));
  await worker(dev, app(15, { ...V14.files, 'app.js': 'export const v = 15;' }).sw).install();
  assert.ok(dev.caches.stores.get('isolation').has(redirectUrl), 'the note stays');
});

test('without Cache Storage, noting it does nothing (and nothing breaks)', async () => {
  await noteIsolation(`${BASE}redirect.html`, true); // no caches here at all
});

test("on the person's own computer (npm start) it serves the newest files, so there's nothing to update", async () => {
  const dev = device(site(V14));
  const w = worker(dev, V14.sw, 'http://localhost:3000/Amboola/ai/');
  await w.install();
  assert.deepEqual(dev.net.asked, [], 'nothing saved ahead');
  assert.equal((await w.tell('status')).mode, 'dev');
  dev.net.site = { ...site(V14), 'app.js': 'export const v = "just changed";' };
  assert.equal(await text(await w.ask('app.js', 'same-origin')), 'export const v = "just changed";');
  await tick();
  dev.net.offline = true;
  assert.equal(await text(await w.ask('app.js', 'same-origin')), 'export const v = "just changed";', 'and offline');
});

test("the real sw.js installs against the app's real files: each fingerprint checks out", async () => {
  const root = new URL('../', import.meta.url);
  const { files } = manifest();
  const real = Object.fromEntries(Object.keys(files).map((p) => [p, fs.readFileSync(new URL(p, root))]));
  const dev = device(real);
  const w = worker(dev, SOURCE);
  await w.install();
  assert.equal((await w.tell('status')).ready, false);
  dev.net.offline = true;
  assert.ok(Buffer.from(await (await w.ask('app.js', 'same-origin')).arrayBuffer()).equals(real['app.js']));
});
