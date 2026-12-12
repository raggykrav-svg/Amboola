// Lets the installed app open without internet. Files come from the network first, so
// updates show up straight away; the saved copy is used only when the network fails.
// Answers (/api/) always go to the server and are never saved.
const CACHE = 'amboola-v3';
const SHELL = [
  './', 'index.html', 'app.css', 'app.js', 'apps.js', 'auth.js', 'auto.js', 'brain.js', 'config.js',
  'loopguard.js', 'markdown.js', 'program.js', 'usage.js', 'voice.js', 'keybrain.js', 'manifest.webmanifest',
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
  if (url.origin !== location.origin || url.pathname.includes('/api/')) return;
  e.respondWith((async () => {
    try {
      const res = await fetch(req);
      if (res.ok && res.type === 'basic') {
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
