// How fast Amboola 2.1 or 4.4 reads and writes in headless Chromium on the processor (no
// graphics chip), with and without cross-origin isolation (which lets the engine use
// several cores). It runs the app's own model worker (ai/open/worker.js) in a bare page.
//   node .claude/skills/run-amboola-ai/speed.cjs <none|dip|dip-page> <2.1|4.4> <modelCache> [dtype=q8] [threads=N]
// none: not isolated (one core). dip: every file sent with Document-Isolation-Policy.
// dip-page: only the page (as the app's offline worker, sw.js, does it).
// modelCache: a folder of Hugging Face files, as <owner>/<repo>/<file> (the same one
// pictures.cjs and open.cjs take). It asks one question, 60 tokens at temperature 0.
// dtype=…: the model files to run on the processor instead of the app's ('q8' for the
// 8-bit ones, model_quantized.onnx, which must be in the cache). threads=N: how many
// threads the engine uses (when isolated) instead of its own choice (half the cores, up to 4).
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');
const AI = path.resolve(__dirname, '../../../ai');
const [mode = 'none', model = '2.1', CACHE, ...more] = process.argv.slice(2);
const opts = Object.fromEntries(more.map((a) => a.split('=')));
const DTYPE = opts.dtype;
const THREADS = opts.threads ? Number(opts.threads) : 0;
const WASM_LINE = "return { device: 'wasm', dtype: 'q4' };";
const PATHS_LINE = 'ort.env.wasm.wasmPaths = {';
if (!CACHE || !fs.existsSync(CACHE)) { console.error('Give the model cache folder as the third argument.'); process.exit(2); }
const REPO = { '2.1': 'onnx-community/Qwen3.5-0.8B-Text-ONNX', '4.4': 'onnx-community/Qwen3.5-2B-ONNX' }[model];
const TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.wasm': 'application/wasm', '.json': 'application/json', '.css': 'text/css' };
const ISO = mode === 'coop' ? { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'credentialless' }
  : mode === 'dip' ? { 'Document-Isolation-Policy': 'isolate-and-credentialless' } : {};
// dip-page: the header on the page only, not on the worker's script (as a service worker would add it).
const PAGE_ISO = mode === 'dip-page' ? { 'Document-Isolation-Policy': 'isolate-and-credentialless' } : ISO;

const PAGE = `<!doctype html><meta charset="utf-8"><script type="module">
const log = (o) => fetch('/__log', { method: 'POST', body: JSON.stringify(o) });
log({ type: 'page', isolated: self.crossOriginIsolated, cores: navigator.hardwareConcurrency });
const w = new Worker('/open/worker.js', { type: 'module' });
const t0 = performance.now();
// How late the page's own timers run while the model writes (the page stays responsive?).
let late = [];
let last = performance.now();
setInterval(() => { const now = performance.now(); late.push(now - last - 20); last = now; }, 20);
const prefix = ${JSON.stringify('You are Amboola, a helpful assistant. '.repeat(1) + 'Here are some notes to keep in mind. '.repeat(60))};
w.onmessage = (e) => {
  const d = e.data;
  if (d.type === 'progress' || d.type === 'text') return;
  log({ at: Math.round(performance.now() - t0), ...d });
  if (d.type === 'ready') w.postMessage({ type: 'warm', model: 'x', repo: '${REPO}', prefix });
  if (d.type === 'speed' && !self.asked) {
    self.asked = true;
    late = [];
    w.postMessage({ type: 'ask', job: 1, model: 'x', repo: '${REPO}', prefix, maxTokens: 60, sampling: { temperature: 0 },
      messages: [{ role: 'system', content: prefix + ' Today is Saturday.' }, { role: 'user', content: 'Tell me three facts about volcanoes.' }] });
  }
  if (d.type === 'done') {
    const sorted = late.slice().sort((a, b) => a - b);
    log({ type: 'late', p50: sorted[Math.floor(sorted.length / 2)], p99: sorted[Math.floor(sorted.length * 0.99)], max: sorted.at(-1), ticks: sorted.length });
  }
  if (d.type === 'done' || d.type === 'error') log({ type: 'end' });
};
w.onerror = (e) => log({ type: 'worker-error', message: e.message });
w.postMessage({ type: 'load', model: 'x', repo: '${REPO}' });
</script>`;

function hub() {
  const server = http.createServer((req, res) => {
    const m = decodeURIComponent(new URL(req.url, 'http://x').pathname).match(/^\/([^/]+\/[^/]+)\/resolve\/[^/]+\/(.+)$/);
    const file = m && path.join(CACHE, m[1], m[2]);
    const head = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'Content-Length, Content-Range' };
    if (!file || !fs.existsSync(file)) { res.writeHead(404, head); res.end(); return; }
    const size = fs.statSync(file).size;
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
    if (range) {
      const start = Number(range[1]); const end = Math.min(size - 1, range[2] ? Number(range[2]) : size - 1);
      res.writeHead(206, { ...head, 'Content-Length': end - start + 1, 'Content-Range': `bytes ${start}-${end}/${size}` });
      if (req.method === 'HEAD') res.end(); else fs.createReadStream(file, { start, end }).pipe(res);
      return;
    }
    res.writeHead(200, { ...head, 'Content-Length': size });
    if (req.method === 'HEAD') res.end(); else fs.createReadStream(file).pipe(res);
  });
  return new Promise((r) => server.listen(0, '127.0.0.1', () => r({ server, url: `http://127.0.0.1:${server.address().port}/` })));
}

let done;
const finished = new Promise((r) => { done = r; });
const logs = [];
const site = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/__log') {
    let body = ''; req.on('data', (d) => { body += d; });
    req.on('end', () => { const o = JSON.parse(body); logs.push(o); if (o.type === 'end') done(); else console.log(JSON.stringify(o).slice(0, 300)); res.end(); });
    return;
  }
  if (u.pathname === '/__speed.html') { res.writeHead(200, { 'Content-Type': 'text/html', ...PAGE_ISO }); res.end(PAGE); return; }
  const file = path.join(AI, decodeURIComponent(u.pathname));
  if (!file.startsWith(AI) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', ...ISO, 'Cross-Origin-Resource-Policy': 'same-origin' });
  if ((DTYPE || THREADS) && u.pathname === '/open/worker.js') {
    let code = fs.readFileSync(file, 'utf8');
    if (!code.includes(WASM_LINE) || !code.includes(PATHS_LINE)) { console.error('open/worker.js changed: update speed.cjs'); process.exit(2); }
    if (DTYPE) code = code.replace(WASM_LINE, `return { device: 'wasm', dtype: ${JSON.stringify(DTYPE)} };`);
    if (THREADS) code = code.replace(PATHS_LINE, `ort.env.wasm.numThreads = ${THREADS};\n      ${PATHS_LINE}`);
    res.end(code);
    return;
  }
  fs.createReadStream(file).pipe(res);
});

(async () => {
  const h = await hub();
  await new Promise((r) => site.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch();
  const ctx = await browser.newContext();
  await ctx.route(/^https:\/\/huggingface\.co\//, (route) => {
    const u = new URL(route.request().url());
    return route.fulfill({ status: 302, headers: { Location: h.url + u.pathname.slice(1), 'Access-Control-Allow-Origin': '*' } });
  });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (/warn|error/.test(m.type())) console.log('console', m.type(), m.text().slice(0, 300)); });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.goto(`http://127.0.0.1:${site.address().port}/__speed.html`);
  await Promise.race([finished, new Promise((r) => setTimeout(r, 15 * 60 * 1000))]);
  await browser.close(); site.close(); h.server.close();
  const info = logs.find((o) => o.type === 'page') || {};
  const first = logs.find((o) => o.type === 'speed') || {};
  const done = logs.find((o) => o.type === 'done');
  const late = logs.find((o) => o.type === 'late');
  console.log(done
    ? `Amboola ${model}${DTYPE ? ` (${DTYPE})` : ''}${THREADS ? `, ${THREADS} threads` : ''}, ${mode}${info.isolated ? ' (isolated)' : ' (not isolated)'}, ${info.cores} cores: reads ${first.read.toFixed(1)} ms a token (its instructions), writes ${done.speed.write.toFixed(0)} ms a token; ${done.tokens} tokens in ${(done.ms / 1000).toFixed(1)} s; the page's timers ran late by ${late.p50.toFixed(1)} ms (median), ${late.p99.toFixed(1)} ms (99th percentile), ${late.max.toFixed(0)} ms at most`
    : 'No answer within 15 minutes.');
  process.exit(done ? 0 : 1);
})();
