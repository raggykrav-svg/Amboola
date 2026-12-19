// Lets the installed app open without internet. Files come from the network first, so
// updates show up straight away; the saved copy is used only when the network fails.
// Answers (/api/) always go to the server and are never saved. Amboola's fact book
// (facts/) is saved with the app, so 2.1 and 4.4 check facts offline too. Amboola 1.3 and 1.5's
// model files (own/models/) are kept by their own code, in a cache of their own, and so are
// Amboola 2.1 and 4.4's (they come from Hugging Face, kept in 'transformers-cache'). The
// engine that runs 2.1 and 4.4 (vendor/transformers/ with WebGPU, about 28 MB, or
// vendor/onnxruntime/ without, about 14 MB) is saved the first time it's used, so only
// people who use them download it, and so is Transformers.js, which comes from jsDelivr
// at a pinned version (TRANSFORMERS_URL, the same as in open/worker.js).
const CACHE = 'amboola-v8';
const TRANSFORMERS_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';
const SHELL = [
  './', 'index.html', 'app.css', 'app.js', 'apps.js', 'auth.js', 'auto.js', 'brain.js', 'config.js',
  'loopguard.js', 'markdown.js', 'program.js', 'usage.js', 'voice.js', 'keybrain.js', 'manifest.webmanifest',
  'own/own.js', 'own/files.js', 'own/worker.js', 'own/engine.js', 'own/kernel.js', 'own/answer.js', 'own/tokenizer.js', 'own/memory.js', 'own/prompt.js',
  'timed.js', 'pictures.js', 'open/open.js', 'open/worker.js', 'open/prompt.js', 'facts/facts.js', 'facts/general.txt', 'facts/world.txt',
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
      return res;
    } catch (err) {
      const saved = await caches.match(req, { ignoreSearch: true })
        || (req.mode === 'navigate' ? await caches.match('index.html') : undefined);
      if (saved) return saved;
      throw err;
    }
  })());
});
