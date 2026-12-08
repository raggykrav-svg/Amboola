// Amboola AI server: serves the app and connects it to Claude.
//
//   npm start            then open http://localhost:8787
//
// It keeps the Claude credentials on the server (never in the browser), streams
// replies to the app, lets Amboola search the web, runs the model and level each
// person picks, and enforces the 5-hour and weekly usage limits. Settings live in
// .env (see .env.example).

import http from 'node:http';
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Anthropic from '@anthropic-ai/sdk';
import CONFIG from './config.js';
import { buildSystemPrompt, cleanName, firstName } from './brain.js';
import { APP_NAMES } from './apps.js';
import { getUsage, limitFor, addMessage, refundMessage, isExpired } from './usage.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
try { process.loadEnvFile(path.join(ROOT, '.env')); } catch { /* no .env file, or an older Node */ }

const env = process.env;
const PORT = Number(env.PORT) || 8787;
// The Claude model behind each Amboola model.
const CLAUDE_MODELS = {
  '4.4': env.AMBOOLA_MODEL_44 || env.AMBOOLA_MODEL || 'claude-opus-5-5',
  '2.1': env.AMBOOLA_MODEL_21 || 'claude-haiku-5-5',
};
// How hard each level thinks (effort) and how long its answer may be, thinking included.
const LEVEL_SETTINGS = {
  fast: { effort: 'low', maxTokens: 16000 },
  medium: { effort: 'medium', maxTokens: 32000 },
  high: { effort: 'high', maxTokens: 64000 },
  megacode: { effort: 'max', maxTokens: 128000 },
};
const MAX_TOKENS_CAP = Number(env.AMBOOLA_MAX_TOKENS) || Infinity;
const LEVELS = Object.fromEntries(CONFIG.levels.map((l) => [l.id, l]));
const MODEL_IDS = CONFIG.models.map((m) => m.id);
// Server-side fallback lets another Claude model answer when a safety check declines
// a message. Only the model families matched below offer it; the small fast one doesn't.
const canFallBack = (model) => env.AMBOOLA_FALLBACKS !== 'off' && /^claude-(opus|sonnet|fable)/.test(model);
const FAKE = env.AMBOOLA_FAKE_BRAIN === '1';
const WEB_SEARCH = env.AMBOOLA_WEB_SEARCH !== 'off' && !FAKE;
const TRUST_PROXY = env.AMBOOLA_TRUST_PROXY === '1';
const ALLOWED_ORIGINS = new Set((env.AMBOOLA_ALLOWED_ORIGINS || '').split(',').map((s) => s.trim().replace(/\/+$/, '')).filter(Boolean));

const LIMITS = {
  sessionHours: Number(env.AMBOOLA_SESSION_HOURS) || CONFIG.limits.sessionHours,
  sessionMessages: Number(env.AMBOOLA_SESSION_MESSAGES) || CONFIG.limits.sessionMessages,
  weeklyDays: Number(env.AMBOOLA_WEEKLY_DAYS) || CONFIG.limits.weeklyDays,
  weeklyMessages: Number(env.AMBOOLA_WEEKLY_MESSAGES) || CONFIG.limits.weeklyMessages,
};
// One network (one IP address) may send a few people's worth of messages.
const IP_FACTOR = Number(env.AMBOOLA_IP_LIMIT_FACTOR) || 3;
const IP_LIMITS = { ...LIMITS, sessionMessages: LIMITS.sessionMessages * IP_FACTOR, weeklyMessages: LIMITS.weeklyMessages * IP_FACTOR };

// ---------- Usage records, saved in data/usage.json ----------
const DATA_DIR = env.AMBOOLA_DATA_DIR ? path.resolve(env.AMBOOLA_DATA_DIR) : path.join(ROOT, 'data');
const USAGE_FILE = path.join(DATA_DIR, 'usage.json');
let usage = {};
try { usage = JSON.parse(await readFile(USAGE_FILE, 'utf8')); } catch { /* first run */ }
let saveTimer;
function saveUsageSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    const now = Date.now();
    for (const [key, record] of Object.entries(usage)) if (isExpired(record, LIMITS, now)) delete usage[key];
    try {
      await mkdir(DATA_DIR, { recursive: true });
      await writeFile(`${USAGE_FILE}.tmp`, JSON.stringify(usage));
      await rename(`${USAGE_FILE}.tmp`, USAGE_FILE);
    } catch (e) {
      console.error('Could not save usage:', e.message);
    }
  }, 1000);
}
const snapshot = (key) => ({ record: usage[key] || {}, limits: LIMITS });

// ---------- Helpers ----------
function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}

function cors(req, res) {
  const origin = String(req.headers.origin || '').replace(/\/+$/, '');
  if (origin && (ALLOWED_ORIGINS.has(origin) || ALLOWED_ORIGINS.has('*'))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Max-Age', '600');
  }
}

function clientIp(req) {
  if (TRUST_PROXY) {
    const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    if (forwarded) return forwarded;
  }
  return req.socket.remoteAddress || 'unknown';
}

function readJson(req, limit = 600 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(Object.assign(new Error('That message is too long.'), { status: 413 }));
        req.destroy();
      } else chunks.push(chunk);
    });
    req.on('end', () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch { reject(Object.assign(new Error('Bad request.'), { status: 400 })); }
    });
    req.on('error', reject);
  });
}

const ID_RE = /^[\w.:-]{6,160}$/;
const INTEREST_IDS = ['reading', 'planning', 'discovering'];

function cleanUser(u) {
  if (!u || typeof u !== 'object' || !ID_RE.test(String(u.id || ''))) return null;
  const appIds = Array.isArray(u.apps) ? [...new Set(u.apps)].filter((id) => typeof id === 'string' && Object.hasOwn(APP_NAMES, id)) : [];
  return {
    id: String(u.id),
    name: cleanName(u.name) || 'friend',
    provider: ['google', 'microsoft', 'apple'].includes(u.provider) ? u.provider : null,
    demo: u.demo !== false,
    interests: Array.isArray(u.interests) ? u.interests.filter((i) => INTEREST_IDS.includes(i)) : [],
    appIds,
    apps: appIds.map((id) => APP_NAMES[id]),
  };
}

// The model, level and mode a chat message asked for, with safe defaults.
function cleanChoice(body) {
  const model = MODEL_IDS.includes(body.model) ? body.model : CONFIG.defaultModel;
  const level = Object.hasOwn(LEVELS, body.level) ? body.level : (body.deep === true ? 'high' : CONFIG.defaultLevel);
  const mode = body.mode === 'coding' ? 'coding' : 'chat';
  return { model, level, mode };
}

function cleanMessages(list) {
  if (!Array.isArray(list)) return null;
  let msgs = list
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .map((m) => ({ role: m.role, content: m.content.slice(0, 40000) }))
    .slice(-40);
  while (msgs.length && msgs[0].role !== 'user') msgs = msgs.slice(1);
  if (!msgs.length || msgs[msgs.length - 1].role !== 'user') return null;
  return msgs;
}

function friendlyError(err) {
  if (err instanceof Anthropic.CredentialsError) {
    return "Amboola's server isn't signed in to Claude yet. The owner needs to run `ant auth login` or add an API key (see ai/README.md).";
  }
  if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
    return "Amboola's server can't sign in to Claude. The owner needs to check its Claude sign-in or API key (see ai/README.md).";
  }
  if (err instanceof Anthropic.RateLimitError) return 'Amboola is very busy right now. Try again in a minute.';
  if (err instanceof Anthropic.BadRequestError) return "Amboola couldn't handle that message. Try a shorter or different one.";
  if (err instanceof Anthropic.InternalServerError) return 'The AI service is overloaded right now. Try again in a minute.';
  if (err instanceof Anthropic.APIConnectionError) return "Amboola's server couldn't reach the AI service. Try again.";
  if (err instanceof Anthropic.AnthropicError && /credential|api key|auth/i.test(err.message)) {
    return "Amboola's server isn't signed in to Claude yet. The owner needs to run `ant auth login` or add an API key (see ai/README.md).";
  }
  return 'Something went wrong. Try again.';
}

// ---------- Claude ----------
let anthropic;
const claude = () => (anthropic ||= new Anthropic());

function addSource(sources, url, title, cited) {
  if (!/^https:\/\//.test(String(url || ''))) return;
  const old = sources.get(url);
  sources.set(url, { url, title: String(title || old?.title || '').slice(0, 120), cited: Boolean(cited || old?.cited) });
}
const pickSources = (sources) => [...sources.values()]
  .sort((a, b) => Number(b.cited) - Number(a.cited))
  .slice(0, 6)
  .map(({ url, title }) => ({ url, title }));

async function askClaude({ system, messages, choice, out, send, signal }) {
  const tools = WEB_SEARCH ? [{ type: 'web_search_20260318', name: 'web_search', max_uses: 5 }] : undefined;
  const model = CLAUDE_MODELS[choice.model];
  const level = LEVEL_SETTINGS[choice.level];
  const systemBlocks = [{ type: 'text', text: system.core, cache_control: { type: 'ephemeral' } }];
  if (system.coding) systemBlocks.push({ type: 'text', text: system.coding, cache_control: { type: 'ephemeral' } });
  systemBlocks.push({ type: 'text', text: system.context });
  const convo = [...messages];
  const sources = new Map();
  let container;
  let text = '';
  let lastWasText = false;

  // A web search turn can pause; then we send it back and Claude carries on.
  for (let round = 0; round < 4; round++) {
    const stream = claude().beta.messages.stream({
      model,
      max_tokens: Math.min(level.maxTokens, MAX_TOKENS_CAP),
      // If Claude's safety checks decline a message, another Claude model answers it.
      ...(canFallBack(model) ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' } : {}),
      thinking: { type: 'adaptive' },
      output_config: { effort: level.effort },
      cache_control: { type: 'ephemeral' },
      system: systemBlocks,
      messages: convo,
      ...(tools ? { tools } : {}),
      ...(container ? { container } : {}),
    }, { signal });

    const blocks = new Map();
    for await (const event of stream) {
      if (event.type === 'content_block_start') {
        const b = event.content_block;
        blocks.set(event.index, { type: b.type, name: b.name, json: '' });
        if (b.type === 'text') {
          if (!lastWasText && text && !/\s$/.test(text)) { text += '\n\n'; out('\n\n'); }
          lastWasText = true;
        } else if (b.type === 'server_tool_use') {
          lastWasText = false;
          if (b.name === 'web_search') send({ type: 'status', status: 'searching' });
        } else if (b.type === 'web_search_tool_result') {
          lastWasText = false;
          if (Array.isArray(b.content)) for (const r of b.content) addSource(sources, r.url, r.title, false);
        } else if (!['fallback', 'thinking', 'redacted_thinking'].includes(b.type)) {
          lastWasText = false;
        }
      } else if (event.type === 'content_block_delta') {
        const d = event.delta;
        if (d.type === 'text_delta') { text += d.text; out(d.text); }
        else if (d.type === 'input_json_delta') { const blk = blocks.get(event.index); if (blk) blk.json += d.partial_json; }
        else if (d.type === 'citations_delta' && d.citation) addSource(sources, d.citation.url, d.citation.title, true);
      } else if (event.type === 'content_block_stop') {
        const blk = blocks.get(event.index);
        if (blk?.type === 'server_tool_use' && blk.name === 'web_search') {
          try {
            const query = JSON.parse(blk.json || '{}').query;
            if (query) send({ type: 'status', status: 'searching', query: String(query).slice(0, 200) });
          } catch { /* partial input */ }
        }
      }
    }

    const message = await stream.finalMessage();
    if (message.container?.id) container = message.container.id;
    if (sources.size) send({ type: 'sources', sources: pickSources(sources) });
    if (message.stop_reason === 'pause_turn') {
      convo.push({ role: 'assistant', content: message.content });
      continue;
    }
    return { stopReason: message.stop_reason };
  }
  return { stopReason: 'pause_turn' };
}

// A canned reply for testing the app without Claude (AMBOOLA_FAKE_BRAIN=1).
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const DEMO_GAME = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Dot Dash</title>
<style>
  html, body { margin: 0; height: 100%; background: #0a0a0b; color: #fff; font: 600 16px system-ui, sans-serif; overflow: hidden; }
  canvas { display: block; width: 100%; height: 100%; touch-action: none; }
  #hud { position: fixed; top: 12px; left: 16px; }
</style>
</head>
<body>
<div id="hud">Score: 0</div>
<canvas id="c"></canvas>
<script>
const c = document.getElementById('c'), g = c.getContext('2d'), hud = document.getElementById('hud');
const R = devicePixelRatio || 1, me = { x: 120 * R, y: 120 * R, vx: 0, vy: 0 }, keys = new Set(), dots = [];
let W = 0, H = 0, score = 0, target = null;
function size() { W = c.width = innerWidth * R; H = c.height = innerHeight * R; }
addEventListener('resize', size); size();
addEventListener('keydown', (e) => keys.add(e.key));
addEventListener('keyup', (e) => keys.delete(e.key));
c.addEventListener('pointerdown', (e) => { target = { x: e.clientX * R, y: e.clientY * R }; });
c.addEventListener('pointermove', (e) => { if (target) target = { x: e.clientX * R, y: e.clientY * R }; });
addEventListener('pointerup', () => { target = null; });
for (let i = 0; i < 12; i++) dots.push({ x: Math.random() * W, y: Math.random() * H });
function loop() {
  const a = 0.9 * R;
  if (keys.has('ArrowLeft')) me.vx -= a;
  if (keys.has('ArrowRight')) me.vx += a;
  if (keys.has('ArrowUp')) me.vy -= a;
  if (keys.has('ArrowDown')) me.vy += a;
  if (target) { me.vx += (target.x - me.x) * 0.01; me.vy += (target.y - me.y) * 0.01; }
  me.vx *= 0.9; me.vy *= 0.9;
  me.x = Math.max(0, Math.min(W, me.x + me.vx)); me.y = Math.max(0, Math.min(H, me.y + me.vy));
  g.fillStyle = 'rgba(10, 10, 11, 0.35)'; g.fillRect(0, 0, W, H);
  for (const d of dots) {
    if (Math.hypot(d.x - me.x, d.y - me.y) < 30 * R) { d.x = Math.random() * W; d.y = Math.random() * H; hud.textContent = 'Score: ' + (++score); }
    g.fillStyle = '#ffd166'; g.beginPath(); g.arc(d.x, d.y, 6 * R, 0, 7); g.fill();
  }
  g.shadowColor = '#ff3347'; g.shadowBlur = 24 * R; g.fillStyle = '#e5132b';
  g.beginPath(); g.arc(me.x, me.y, 18 * R, 0, 7); g.fill(); g.shadowBlur = 0;
  requestAnimationFrame(loop);
}
loop();
</script>
</body>
</html>`;

async function fakeReply(messages, user, out, send, signal, choice) {
  const asked = messages[messages.length - 1].content.replace(/\s+/g, ' ').slice(0, 120);
  const coding = choice.mode === 'coding' || choice.level === 'megacode';
  if (coding) {
    await sleep(choice.level === 'megacode' ? 1500 : 500);
    const reply = `**Demo reply.** The server is running with \`AMBOOLA_FAKE_BRAIN=1\`, so this answer is canned and no AI was asked.

Hi ${firstName(user.name)}! You asked: "${asked}". Here's a tiny game that shows what a coding answer looks like. Press **Run** at the top of the code to play it right here.

\`\`\`html
${DEMO_GAME}
\`\`\`

**How to play:** move the red ball with the arrow keys (or hold and drag on a phone) and collect the yellow dots.`;
    for (const chunk of reply.match(/[\s\S]{1,24}/g)) {
      if (signal.aborted) throw new Error('aborted');
      out(chunk);
      await sleep(8);
    }
    return { stopReason: 'end_turn' };
  }
  const searching = /search|news|today|latest|weather/i.test(asked);
  if (searching) {
    send({ type: 'status', status: 'searching', query: asked.slice(0, 60) });
    await sleep(900);
  }
  await sleep(600);
  const reply = `**Demo reply.** The server is running with \`AMBOOLA_FAKE_BRAIN=1\`, so this answer is canned and no AI was asked.

Hi ${firstName(user.name)}! You asked: "${asked}"

## What a real answer looks like

1. **Read** for 20 minutes a day
2. **Plan** your week on Sunday evening
3. **Discover** one new idea every day

| Day | Goal | Time |
| --- | --- | ---: |
| Mon | Pick a book | 10 min |
| Tue | Read two chapters | 30 min |

\`\`\`js
console.log('Hello from Amboola');
\`\`\`

Start the server without \`AMBOOLA_FAKE_BRAIN\` to talk to the real Amboola.`;
  for (const chunk of reply.match(/[\s\S]{1,8}/g)) {
    if (signal.aborted) throw new Error('aborted');
    out(chunk);
    await sleep(14);
  }
  if (searching) send({ type: 'sources', sources: [{ url: 'https://en.wikipedia.org/wiki/Black_hole', title: 'Black hole - Wikipedia' }] });
  return { stopReason: 'end_turn' };
}

// ---------- /api/chat ----------
async function handleChat(req, res) {
  let body;
  try { body = await readJson(req); } catch (e) { return sendJson(res, e.status || 400, { message: e.message }); }
  const user = cleanUser(body.user);
  const messages = cleanMessages(body.messages);
  if (!user || !messages) return sendJson(res, 400, { message: 'Bad request.' });
  const choice = cleanChoice(body);
  const level = LEVELS[choice.level];
  if (level.needs === 'github' && !user.appIds.includes('github')) {
    return sendJson(res, 403, {
      code: 'needs_github',
      message: `${level.name} needs GitHub. Connect GitHub with the apps button in the bottom-left corner, then try again.`,
    });
  }
  const cost = Math.max(1, Math.round(Number(level.cost) || 1));

  const userKey = `u:${user.id}`;
  const ipKey = `ip:${clientIp(req)}`;
  const now = Date.now();
  const blocked = limitFor(getUsage(usage[userKey], LIMITS, now), cost);
  if (blocked) {
    const which = blocked === 'weekly' ? 'weekly limit' : `${LIMITS.sessionHours}-hour limit`;
    const message = cost > 1
      ? `${level.name} uses ${cost} messages, and there aren't enough left in your ${which}. Pick another level or wait until it resets.`
      : 'Usage limit reached.';
    return sendJson(res, 429, { message, usage: snapshot(userKey) });
  }
  if (limitFor(getUsage(usage[ipKey], IP_LIMITS, now), cost)) {
    return sendJson(res, 429, { message: 'Too many messages from this network right now. Try again later.', usage: snapshot(userKey) });
  }
  usage[userKey] = addMessage(usage[userKey], LIMITS, now, cost);
  usage[ipKey] = addMessage(usage[ipKey], IP_LIMITS, now, cost);
  saveUsageSoon();

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  const send = (evt) => { if (!res.writableEnded) res.write(`data: ${JSON.stringify(evt)}\n\n`); };
  const ping = setInterval(() => { if (!res.writableEnded) res.write(': ping\n\n'); }, 15000);
  const abort = new AbortController();
  res.on('close', () => { if (!res.writableFinished) abort.abort(); });

  send({ type: 'usage', usage: snapshot(userKey) });
  const system = buildSystemPrompt(user, { webSearch: WEB_SEARCH, ...choice, timeZone: body.timeZone });
  let wrote = false;
  const out = (text) => { wrote = true; send({ type: 'text', text }); };

  try {
    const result = FAKE
      ? await fakeReply(messages, user, out, send, abort.signal, choice)
      : await askClaude({ system, messages, choice, out, send, signal: abort.signal });
    if (result.stopReason === 'refusal') send({ type: 'refusal' });
    send({ type: 'done', stopReason: result.stopReason });
  } catch (err) {
    if (!abort.signal.aborted) {
      console.error('Chat failed:', err?.status || '', err?.message || err);
      if (!wrote) {
        usage[userKey] = refundMessage(usage[userKey], cost);
        usage[ipKey] = refundMessage(usage[ipKey], cost);
        saveUsageSoon();
        send({ type: 'usage', usage: snapshot(userKey) });
      }
      send({ type: 'error', message: friendlyError(err) });
    }
  } finally {
    clearInterval(ping);
    res.end();
  }
}

// ---------- The app's files ----------
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webmanifest': 'application/manifest+json',
  '.ico': 'image/x-icon',
};
const PRIVATE = new Set(['server.js', 'package.json', 'package-lock.json']);

async function serveStatic(req, res, pathname) {
  let rel;
  try { rel = decodeURIComponent(pathname).replace(/^\/+/, ''); } catch { rel = ''; }
  if (rel === '' || rel.endsWith('/')) rel += 'index.html';
  const parts = rel.split('/');
  const blocked = parts.some((p) => p.startsWith('.') || ['node_modules', 'data', 'test'].includes(p)) || PRIVATE.has(rel);
  const file = path.join(ROOT, rel);
  const type = TYPES[path.extname(file).toLowerCase()];
  if (blocked || !type || !file.startsWith(ROOT + path.sep)) return sendJson(res, 404, { message: 'Not found.' });
  try {
    const data = await readFile(file);
    res.writeHead(200, {
      'Content-Type': type,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
    });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch {
    sendJson(res, 404, { message: 'Not found.' });
  }
}

// ---------- Routes ----------
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) {
      cors(req, res);
      if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
      if (url.pathname === '/api/health' && req.method === 'GET') {
        return sendJson(res, 200, { ok: true, name: CONFIG.appName, brain: FAKE ? 'demo' : 'claude', webSearch: WEB_SEARCH, limits: LIMITS });
      }
      if (url.pathname === '/api/usage' && req.method === 'GET') {
        const id = url.searchParams.get('uid') || '';
        if (!ID_RE.test(id)) return sendJson(res, 400, { message: 'Bad request.' });
        return sendJson(res, 200, { usage: snapshot(`u:${id}`) });
      }
      if (url.pathname === '/api/chat' && req.method === 'POST') return await handleChat(req, res);
      return sendJson(res, 404, { message: 'Not found.' });
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return sendJson(res, 405, { message: 'Method not allowed.' });
    return await serveStatic(req, res, url.pathname);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) sendJson(res, 500, { message: 'Server error.' });
    else res.end();
  }
});

server.listen(PORT, () => {
  console.log(`\n  Amboola AI is running at http://localhost:${server.address().port}\n`);
  console.log(`  Brain:  ${FAKE ? 'demo replies (AMBOOLA_FAKE_BRAIN=1), no AI' : `Amboola 4.4 = ${CLAUDE_MODELS['4.4']}, Amboola 2.1 = ${CLAUDE_MODELS['2.1']}, web search ${WEB_SEARCH ? 'on' : 'off'}`}`);
  console.log(`  Limits: ${LIMITS.sessionMessages} messages per ${LIMITS.sessionHours} hours, ${LIMITS.weeklyMessages} per ${LIMITS.weeklyDays} days`);
  if (!FAKE && !env.ANTHROPIC_API_KEY && !env.ANTHROPIC_AUTH_TOKEN) {
    console.log('  Claude: using your `ant auth login` sign-in. Not signed in? Run `ant auth login`, or put ANTHROPIC_API_KEY in ai/.env');
  }
  console.log('');
});
