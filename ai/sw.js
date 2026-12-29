// Amboola AI's service worker. It keeps the app on this device, so it opens without internet, and
// it brings each new version of the app as an update that the person installs with Update.
//
// Versions. Each version of the app's files (its pages, code, styles, fact book and 3D kit) has
// a number, listed in versions.json with what's new in it. The block below, which `npm run release`
// writes (tools/release.mjs), names this version and gives each of its files a fingerprint (the
// start of its SHA-256). When a new version is published, the browser sees that this file changed
// and installs the new worker in the background. The new worker saves the new version's files:
// only the files that changed are downloaded, and each one is checked against its fingerprint,
// so a version is never a mix of two. Then the app shows "Update ready", with what's new. Until the
// person presses Update, the app keeps the version it has, even after it's closed and opened
// again, so a new model, say, comes with the update. Files are kept once, by fingerprint, in one
// cache (FILES_CACHE), and each version saved on the device is a list of them, so a file that two
// versions share isn't saved twice. LAZY files are big, and only some people need them: the
// engines that run 2.1, 4.4 and 4.5 (vendor/transformers/ with WebGPU, about 27 MB, or
// vendor/onnxruntime/ without, about 14 MB), and Amboola's 3D kit with Three.js (kit3d/amboola3d.js
// and vendor/three/, about 0.9 MB), which the app reads the first time a 3D game runs
// (kit3d/imports.js). They're saved the first time they're used, and kept by the next version
// when they haven't changed. Run from the person's own computer (npm start,
// on localhost), it uses the files as they are, from the network first, so there's nothing to update.
//
// What it leaves alone: the answers (/api/) always go to the server. Amboola 1.3 and 1.5's model
// files (own/models/) are kept by their own code, in a cache of their own, and so are Amboola 2.1,
// 4.4 and 4.5's (they come from Hugging Face and are kept in 'transformers-cache'). Transformers.js
// comes from jsDelivr at a pinned version (TRANSFORMERS_URL, the same as in open/worker.js): it's
// saved the first time it's used, in a cache of its own, as an address with its version in it
// never changes.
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

// ---- Written by `npm run release` (tools/release.mjs): don't change it by hand. ----
const VERSION = 17;
const BUILD = '05703ff06c';
const FILES = {
  'app.css': 'd7c630f8e9401fb8',
  'app.js': 'f8b58f8207440124',
  'apps.js': 'f54603c100417104',
  'auth.js': '4860a6910c07bf6a',
  'auto.js': '87426354cac9ea24',
  'bot.webmanifest': 'c2d0fa0d05fa3219',
  'bots/add-face.webp': '6fcc2fcaa04848ec',
  'bots/add.webp': 'e2b687ad8e747765',
  'bots/bots.css': 'f5637dcddb0f87b0',
  'bots/bots.js': '476067faa7a351e9',
  'bots/check.js': '0f53a2f25ca28718',
  'bots/faces/aerox.webp': 'a6901ec5701b06e2',
  'bots/faces/core1.webp': '28bdc463de866012',
  'bots/faces/dash.webp': 'ef1db1e30b18de82',
  'bots/faces/mech9.webp': '496d47b548d27e3a',
  'bots/faces/medicv.webp': 'ad950c280c5881a7',
  'bots/faces/minispark.webp': 'ea6bafedf7d3a9c0',
  'bots/faces/pitpro.webp': '3d117c355f2beb6c',
  'bots/faces/scout4x.webp': '0b81b55b0fbfef09',
  'bots/faces/titanr.webp': 'c137f7d000f46ee3',
  'bots/room.js': 'b602003b47766497',
  'brain.js': 'b9204c8a8013aec9',
  'config.js': '67fc014a5bcbb8a8',
  'facts/facts.js': '44fd842a27b11ef6',
  'facts/general.txt': '2a7578c8e8fd9708',
  'facts/world.txt': '7e76dc787c6f8546',
  'icons/icon-180.png': '6a01479d2f1b5126',
  'icons/icon-192.png': '2beed9d45042b9ce',
  'icons/icon-512.png': '7dccdce48ee858b1',
  'icons/icon-64.png': 'b340a79f57e7d8f0',
  'icons/icon-maskable-512.png': 'a46831e8b828021c',
  'index.html': '21dc88d7b6a51d2b',
  'keybrain.js': '35d82cd11afc2e03',
  'kit3d/imports.js': '39cc0c517d59f069',
  'loopguard.js': '1fc6cd6ad15897e0',
  'manifest.webmanifest': 'ebeb4c1ef5ebc191',
  'markdown.js': '67142138de7523ad',
  'open/open.js': '9e045a436c5990cd',
  'open/prompt.js': '3aa2668a83ae4caf',
  'open/repeats.js': '44a33048d545fcdf',
  'open/threads.js': '70c79b4a2092555f',
  'open/worker.js': '038bb74cceb01e0f',
  'own/answer.js': 'd40b883d441a225c',
  'own/engine.js': 'd4a1a72ddded9d41',
  'own/files.js': '240a35a183511485',
  'own/kernel.js': 'e9075d868effcfa2',
  'own/kit.js': 'ba93c953d13fe703',
  'own/kit/board.js': '8b44d40a9b715bd3',
  'own/kit/draw.js': 'bfeffc60b6c834e7',
  'own/kit/racing.js': 'f22254d8c4b1d40e',
  'own/kit/runtime.js': '8a9580ccbf697445',
  'own/kit/side.js': 'bf52721bc0d0f1d5',
  'own/kit/sky.js': 'cb71adc2d28e9bfb',
  'own/memory.js': '68618cf9538a42fa',
  'own/own.js': 'd2f071b4960df26c',
  'own/prompt.js': '6b223bd70eb4d59f',
  'own/tokenizer.js': '4de3b49c43be4869',
  'own/worker.js': '785561f987fa4a0c',
  'pictures.js': '154a75c51bf62190',
  'program.js': '1011194bb19d624e',
  'redirect.html': '2e86bb4f28477188',
  'resume.js': '9e35c0e64f0004b3',
  'timed.js': 'c8ce787c2ec1d883',
  'updates.js': 'a8b88292a5f04c35',
  'usage.js': 'e252d686ea26ee28',
  'versions.json': 'e25395484a4b5c94',
  'voice.js': '06d830edbb9c00da',
};
const LAZY = {
  'bots/group.webp': '367c84f4c9718a11',
  'bots/icons/icon-180.png': '31e4364e2c774505',
  'bots/icons/icon-192.png': '83513b63dc55a00a',
  'bots/icons/icon-512.png': 'e43e0706dbacd8cf',
  'bots/icons/icon-64.png': '932dde20dada8e3d',
  'bots/icons/icon-maskable-512.png': '6e5849c8a2af72bb',
  'bots/sprites/aerox.webp': '9c9d714f2fae5863',
  'bots/sprites/core1.webp': 'a1144461a297414c',
  'bots/sprites/dash.webp': '03c244ed38afe2a4',
  'bots/sprites/mech9.webp': '835c58812f0737b2',
  'bots/sprites/medicv.webp': 'a805bda840d6e80f',
  'bots/sprites/minispark.webp': 'c29dc7003f37d6e4',
  'bots/sprites/pitpro.webp': '0ffe841a6fb83c57',
  'bots/sprites/scout4x.webp': 'b8d675a8295faacf',
  'bots/sprites/titanr.webp': '9cfc18ba54010ec1',
  'kit3d/amboola3d.js': '266432ebb71459e8',
  'vendor/acorn/acorn.mjs': '953573b8fdab7159',
  'vendor/onnxruntime/ort-wasm-simd-threaded.mjs': 'c57ca56328877353',
  'vendor/onnxruntime/ort-wasm-simd-threaded.wasm': '06ba057753da3847',
  'vendor/onnxruntime/ort.wasm.min.mjs': '1617c813ada08592',
  'vendor/three/addons/controls/OrbitControls.js': '80efaadea4f8a636',
  'vendor/three/addons/controls/PointerLockControls.js': '3bcdd5827137a5fe',
  'vendor/three/addons/environments/RoomEnvironment.js': '85869bdd22f7cf0b',
  'vendor/three/addons/geometries/RoundedBoxGeometry.js': 'd20aeaf7077c459a',
  'vendor/three/addons/math/ImprovedNoise.js': 'a199c945dcae1b0f',
  'vendor/three/addons/objects/Sky.js': 'eacd17d5debec3b9',
  'vendor/three/addons/postprocessing/EffectComposer.js': 'd234e578618fa816',
  'vendor/three/addons/postprocessing/MaskPass.js': '328cf7db0da5d9be',
  'vendor/three/addons/postprocessing/OutputPass.js': '32f879d217908767',
  'vendor/three/addons/postprocessing/Pass.js': 'b3c6128340eaa37e',
  'vendor/three/addons/postprocessing/RenderPass.js': '6c9b8a539ea16e89',
  'vendor/three/addons/postprocessing/ShaderPass.js': '3b28a1ee27e0eb96',
  'vendor/three/addons/postprocessing/UnrealBloomPass.js': '3bd23a1097af75c7',
  'vendor/three/addons/shaders/CopyShader.js': '4e3346db194db56a',
  'vendor/three/addons/shaders/LuminosityHighPassShader.js': '9f4866f9abb2d96f',
  'vendor/three/addons/shaders/OutputShader.js': '4944cecd49c0d4d1',
  'vendor/three/addons/utils/BufferGeometryUtils.js': 'c25b7930e570e9ec',
  'vendor/three/three.module.min.js': 'f7cee3c7533449a1',
  'vendor/transformers/ort-wasm-simd-threaded.asyncify.mjs': '0966b6105cd93674',
  'vendor/transformers/ort-wasm-simd-threaded.asyncify.wasm': '49871f5a44095197',
};
// ---- End of what `npm run release` writes. ----

// A version older than this changes to the newest by itself, the next time the app opens
// (for a version that turned out broken). Raise it only for that.
const MIN_VERSION = 14;

const SCOPE = new URL('./', location.href); // the app's folder, where this file is
const DEV = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
// The caches. The origin (raggykrav-svg.github.io) has other apps too, so every name starts
// with 'amboola-ai-', and only these are ever removed.
const FILES_CACHE = 'amboola-ai-files'; // every saved file, under its address with ?v=<fingerprint>
const VERSIONS_CACHE = 'amboola-ai-versions'; // the versions saved here, and which one is in use
const PINNED = 'amboola-ai-pinned'; // files whose address has their version in it
const DEV_CACHE = 'amboola-ai-dev'; // on the person's own computer: the newest files, for offline
const LEGACY = /^amboola-v\d+$/; // the versions before updates, which saved everything as it came
const FLAGS = 'isolation'; // not 'amboola-…': a new version of this file keeps it
const ISOLATION = ['Document-Isolation-Policy', 'isolate-and-credentialless'];
const TRANSFORMERS_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';

const MINE = { version: VERSION, build: BUILD };
const at = (path) => new URL(path, SCOPE).href;
const fileKey = (path, print) => `${at(path)}?v=${print}`;
const versionKey = (v) => at(`amboola-version-${v.version}-${v.build}.json`);
const IN_USE = at('amboola-in-use.json');
const SAVING = at('amboola-saving.json'); // a version being saved: { version, build, at }
const json = (value) => new Response(JSON.stringify(value), { headers: { 'Content-Type': 'application/json' } });
const same = (a, b) => Boolean(a && b && a.version === b.version && a.build === b.build);

// The start of a file's SHA-256, as tools/release.mjs writes it.
async function fingerprint(body) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', body));
  return [...digest.slice(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// A file to save: its bytes as they came, with the headers that still fit them.
function keepable(res, body) {
  const headers = new Headers(res.headers);
  headers.delete('Content-Encoding'); // the bytes are already unpacked
  headers.delete('Content-Length');
  return new Response(body, { status: res.status, statusText: res.statusText, headers });
}

// ---------- The versions saved on this device ----------

let inUse; // the version the person uses: { version, build }, or null before the first
const lists = new Map(); // a saved version's files: key → { version, build, files, lazy }
async function versionInUse() {
  if (inUse !== undefined) return inUse;
  const saved = await (await caches.open(VERSIONS_CACHE)).match(IN_USE);
  inUse = saved ? await saved.json().catch(() => null) : null;
  return inUse;
}
async function useVersion(v) {
  inUse = { version: v.version, build: v.build };
  await (await caches.open(VERSIONS_CACHE)).put(IN_USE, json(inUse));
}
// A version whose files are all saved here, or null.
async function listOf(v) {
  if (!v) return null;
  const key = versionKey(v);
  if (!lists.has(key)) {
    const saved = await (await caches.open(VERSIONS_CACHE)).match(key);
    if (!saved) return null;
    lists.set(key, await saved.json());
  }
  return lists.get(key);
}

// Saves this version's files: those already saved (by an earlier version, or before updates)
// are kept, and the others are downloaded and checked against their fingerprints. The version
// counts as saved only when all of them are. LAZY files are only kept, not downloaded.
async function saveVersion() {
  if (await listOf(MINE)) return;
  const versions = await caches.open(VERSIONS_CACHE);
  await versions.put(SAVING, json({ ...MINE, at: Date.now() }));
  try {
    await saveFiles();
    const list = { version: VERSION, build: BUILD, files: FILES, lazy: LAZY };
    await versions.put(versionKey(MINE), json(list));
    lists.set(versionKey(MINE), list);
  } finally {
    const saving = await versions.match(SAVING).then((r) => r?.json()).catch(() => null);
    if (same(saving, MINE)) await versions.delete(SAVING);
  }
}
async function saveFiles() {
  const files = await caches.open(FILES_CACHE);
  const legacy = await Promise.all((await caches.keys()).filter((k) => LEGACY.test(k)).map((k) => caches.open(k)));
  const fromLegacy = async (path, print) => {
    for (const old of legacy) {
      const res = await old.match(at(path));
      if (!res?.ok) continue;
      const body = await res.arrayBuffer();
      if ((await fingerprint(body)) === print) return keepable(res, body);
    }
    return null;
  };
  const jobs = [];
  for (const [path, print] of Object.entries(FILES)) {
    jobs.push(async () => {
      if (await files.match(fileKey(path, print))) return;
      let res = await fromLegacy(path, print);
      if (!res) {
        const got = await fetch(at(path), { cache: 'no-cache' });
        if (!got.ok) throw new Error(`${path}: ${got.status}`);
        const body = await got.arrayBuffer();
        // The site may still be publishing: this worker tries again with the next visit.
        if ((await fingerprint(body)) !== print) throw new Error(`${path} isn't the file version ${VERSION} has yet`);
        res = keepable(got, body);
      }
      await files.put(fileKey(path, print), res);
    });
  }
  for (const [path, print] of Object.entries(LAZY)) {
    jobs.push(async () => {
      if (await files.match(fileKey(path, print))) return;
      const res = await fromLegacy(path, print);
      if (res) await files.put(fileKey(path, print), res);
    });
  }
  // A few at a time.
  let next = 0;
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (next < jobs.length) await jobs[next++]();
  }));
}

// Removes what no version kept here needs: versions older than the one in use (but not this
// worker's, nor a newer one that a newer worker may be saving), files none of the kept versions
// list, and the caches of the versions before updates.
async function tidy() {
  const use = await versionInUse();
  const versions = await caches.open(VERSIONS_CACHE);
  const keep = [];
  for (const req of await versions.keys()) {
    const m = /amboola-version-(\d+)-(\w*)\.json$/.exec(req.url);
    if (!m) continue;
    const v = { version: Number(m[1]), build: m[2] };
    if (same(v, use) || same(v, MINE) || v.version > VERSION) keep.push(v);
    else { await versions.delete(req); lists.delete(req.url); }
  }
  const needed = new Set();
  for (const v of keep) {
    const list = await listOf(v);
    for (const [path, print] of Object.entries({ ...list?.files, ...list?.lazy })) needed.add(fileKey(path, print));
  }
  // A version still being saved (by a newer worker) lists nothing yet: the files stay until it's
  // done. A note older than 10 minutes is from a worker that stopped before it was done.
  const saving = await versions.match(SAVING).then((r) => r?.json()).catch(() => null);
  if (!saving || same(saving, MINE) || Date.now() - saving.at > 10 * 60 * 1000) {
    const files = await caches.open(FILES_CACHE);
    for (const req of await files.keys()) if (!needed.has(req.url)) await files.delete(req);
  }
  for (const k of await caches.keys()) if (LEGACY.test(k) || k === DEV_CACHE) await caches.delete(k);
}

// ---------- Install, take over, update ----------

self.addEventListener('install', (e) => {
  // It takes over at once: it can serve the version in use as well as its own.
  e.waitUntil((DEV ? Promise.resolve() : saveVersion()).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    if (DEV) {
      for (const k of await caches.keys()) if (LEGACY.test(k) || k === FILES_CACHE || k === VERSIONS_CACHE) await caches.delete(k);
    } else {
      // The first version here (a new visitor, or someone from before updates, whose page came
      // from the network and so is already this version), or the one in use is gone or too old.
      const use = await versionInUse();
      if (!use || use.version < MIN_VERSION || !(await listOf(use))) await useVersion(MINE);
      await tidy();
    }
    await self.clients.claim();
    await tell({ what: 'status' });
  })());
});

async function tell(message) {
  for (const c of await self.clients.matchAll({ type: 'window' })) c.postMessage({ type: 'amboola-update', ...message });
}

// The app asks: which version it uses, and whether a newer one is ready, with what's new in it.
async function status() {
  if (DEV) return { mode: 'dev', version: VERSION, latest: VERSION, ready: false, news: [] };
  const use = (await versionInUse()) || MINE;
  const ready = use.version < VERSION && Boolean(await listOf(MINE));
  let news = [];
  if (ready) {
    const res = await (await caches.open(FILES_CACHE)).match(fileKey('versions.json', FILES['versions.json']));
    const all = res ? (await res.json().catch(() => ({}))).versions || [] : [];
    news = all.filter((v) => v.version > use.version && v.version <= VERSION);
  }
  return { mode: 'release', version: use.version, build: use.build, latest: VERSION, ready, news };
}

// Update: this version is used from now on. The page that asked opens again; other windows are told.
async function update() {
  if (DEV || !(await listOf(MINE))) return { ok: false };
  await useVersion(MINE);
  await tidy();
  await tell({ what: 'updated', version: VERSION });
  return { ok: true, version: VERSION };
}

self.addEventListener('message', (e) => {
  const ask = e.data?.type;
  if (ask !== 'status' && ask !== 'update') return;
  const answer = (value) => (e.ports?.[0] || e.source)?.postMessage({ type: 'amboola-update', what: ask, ...value });
  e.waitUntil((ask === 'status' ? status() : update()).then(answer, (err) => answer({ error: String(err?.message || err) })));
});

// ---------- Serving the files ----------

// A page of the app (a navigation), with the header that isolates it.
async function isolate(req, res) {
  if (req.mode !== 'navigate' || !res || !res.ok || (res.type !== 'basic' && res.type !== 'default')) return res;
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

// The version a request is served from. A page that opens now (a navigation) moves to this
// worker's version when the one in use is the same version with other files (a fix), a newer
// one (a step back) or too old; a newer version waits for Update.
async function versionFor(navigate) {
  const use = await versionInUse();
  const mine = await listOf(MINE);
  const moves = !use || (navigate && !same(use, MINE) && (use.version >= VERSION || use.version < MIN_VERSION));
  if (mine && moves) {
    await useVersion(MINE);
    return mine;
  }
  return (await listOf(use)) || mine;
}

// A LAZY file that came from the network: saved when it's the file the version expects.
async function keepLazy(path, res, print) {
  const body = await res.arrayBuffer();
  if ((await fingerprint(body)) !== print) return; // the site has moved on: served, not saved
  await (await caches.open(FILES_CACHE)).put(fileKey(path, print), keepable(res, body));
}

async function serve(e, req, url) {
  const navigate = req.mode === 'navigate';
  let path = '';
  try { path = decodeURIComponent(url.pathname.slice(SCOPE.pathname.length)); } catch { /* not one of the app's files */ }
  if (navigate && (path === '' || path.endsWith('/'))) path += 'index.html';
  const list = await versionFor(navigate);
  const print = list?.files[path] || list?.lazy[path];
  const files = await caches.open(FILES_CACHE);
  const saved = print && (await files.match(fileKey(path, print)));
  if (saved) return isolate(req, saved);
  try {
    const res = await fetch(req);
    if (res.ok && res.type === 'basic' && print && list.lazy[path]) e.waitUntil(keepLazy(path, res.clone(), print).catch(() => {}));
    return await isolate(req, res);
  } catch (err) {
    // Offline: a page of the app that isn't saved opens the app.
    const page = navigate && list?.files['index.html'] && (await files.match(fileKey('index.html', list.files['index.html'])));
    if (page) return isolate(req, page);
    throw err;
  }
}

// Run from the person's own computer: the newest files from the network, saved for offline.
async function fresh(req) {
  try {
    const res = await fetch(req);
    if (res.ok && res.type === 'basic') {
      const copy = res.clone();
      caches.open(DEV_CACHE).then((c) => c.put(req, copy)).catch(() => {});
    }
    return await isolate(req, res);
  } catch (err) {
    const saved = await caches.open(DEV_CACHE).then((c) => c.match(req, { ignoreSearch: true })
      .then((r) => r || (req.mode === 'navigate' ? c.match(at('index.html')) : undefined)));
    if (saved) return isolate(req, saved);
    throw err;
  }
}

// Transformers.js from jsDelivr: its address has its version in it, so a saved copy is always right.
async function pinned(req) {
  const cache = await caches.open(PINNED);
  const saved = await cache.match(req);
  if (saved) return saved;
  const res = await fetch(req);
  if (res.ok && res.type === 'cors') cache.put(req, res.clone()).catch(() => {});
  return res;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.href === TRANSFORMERS_URL) { e.respondWith(pinned(req)); return; }
  if (url.origin !== location.origin || !url.pathname.startsWith(SCOPE.pathname)
    || url.pathname.includes('/api/') || url.pathname.includes('/own/models/')) return;
  e.respondWith(DEV ? fresh(req) : serve(e, req, url));
});
