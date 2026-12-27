// Lets the installed app open without internet. Files come from the network first, so
// updates show up straight away; the saved copy is used only when the network fails.
// Answers (/api/) always go to the server and are never saved. Amboola's fact book
// (facts/) is saved with the app, so 2.1 and 4.4 check facts offline too. Amboola 1.3 and 1.5's
// model files (own/models/) are kept by their own code, in a cache of their own, and so are
// Amboola 2.1 and 4.4's (they come from Hugging Face, kept in 'transformers-cache'). The
// engine that runs 2.1 and 4.4 (vendor/transformers/ with WebGPU, about 28 MB, or
// vendor/onnxruntime/ without, about 14 MB) is saved the first time it's used, so only
// people who use them download it, and so is Transformers.js, which comes from jsDelivr
// at a pinned version (TRANSFORMERS_URL, the same as in open/worker.js). So are Amboola's
// 3D kit and Three.js (kit3d/amboola3d.js and vendor/three/, about 0.9 MB), which the app reads
// the first time a 3D game runs (kit3d/imports.js), so 3D games run offline after that.
//
// It also makes the app's pages cross-origin isolated, so 2.1 and 4.4 can use several of
// the processor's cores at once (open/threads.js; almost 4 times as fast on four cores).
// Browsers allow that only to an isolated page, and GitHub Pages can't send the header
// that asks for it, so this worker adds it to each page it serves: Document-Isolation-
// Policy (Chrome and Edge; other browsers ignore it, and the models use one core there).
// Unlike the older way (COOP and COEP headers), it leaves sign-in pop-ups alone, and the
// models' worker is isolated with its page. One pop-up reads a page of the app: Microsoft's
// ends on redirect.html, and MSAL reads that page's address from the page that opened it,
// which works only when both are isolated or neither is. So that page notes which, just
// before it opens the pop-up (auth.js), in the FLAGS cache, under redirect.html's address.
// The first visit isn't isolated (the page came before this worker); the next ones are.
const CACHE = 'amboola-v13';
const FLAGS = 'isolation'; // not 'amboola-…': a new version of this file keeps it
const ISOLATION = ['Document-Isolation-Policy', 'isolate-and-credentialless'];
const TRANSFORMERS_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';
const SHELL = [
  './', 'index.html', 'app.css', 'app.js', 'apps.js', 'auth.js', 'auto.js', 'brain.js', 'config.js',
  'loopguard.js', 'markdown.js', 'program.js', 'usage.js', 'voice.js', 'keybrain.js', 'manifest.webmanifest',
  'own/own.js', 'own/files.js', 'own/worker.js', 'own/engine.js', 'own/kernel.js', 'own/answer.js', 'own/tokenizer.js', 'own/memory.js', 'own/prompt.js',
  'timed.js', 'pictures.js', 'kit3d/imports.js', 'open/open.js', 'open/worker.js', 'open/threads.js', 'open/repeats.js', 'open/prompt.js', 'facts/facts.js', 'facts/general.txt', 'facts/world.txt',
  'own/kit.js', 'own/kit/runtime.js', 'own/kit/draw.js', 'own/kit/racing.js', 'own/kit/side.js', 'own/kit/sky.js', 'own/kit/board.js',
  'icons/icon-64.png', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('amboola-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// A page of the app (a navigation), with the header that isolates it.
async function isolate(req, res) {
  if (req.mode !== 'navigate' || !res || res.type !== 'basic' || !res.ok) return res;
  const url = new URL(req.url);
  if (url.pathname.endsWith('/redirect.html')) {
    const flags = await caches.open(FLAGS).catch(() => null);
    const flag = await flags?.match(url.origin + url.pathname).then((r) => r?.text()).catch(() => '');
    if (flag !== '1') return res; // the page that opened the pop-up isn't isolated
  }
  const headers = new Headers(res.headers);
  headers.set(...ISOLATION);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const pinned = url.href === TRANSFORMERS_URL;
  if ((url.origin !== location.origin && !pinned) || url.pathname.includes('/api/') || url.pathname.includes('/own/models/')) return;
  e.respondWith((async () => {
    try {
      const res = await fetch(req);
      if (res.ok && (res.type === 'basic' || (pinned && res.type === 'cors'))) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
      }
      return await isolate(req, res);
    } catch (err) {
      const saved = await caches.match(req, { ignoreSearch: true })
        || (req.mode === 'navigate' ? await caches.match('index.html') : undefined);
      if (saved) return isolate(req, saved);
      throw err;
    }
  })());
});
