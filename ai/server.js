// Amboola AI server: serves the app and connects it to Claude.
//
//   npm start            then open http://localhost:8787
//
// It keeps the Claude credentials on the server (never in the browser), streams
// replies to the app (up to 10 chats at once), lets Amboola search the web, runs
// the model and level each person picks (or lets Auto pick), and enforces the 5-hour
// and weekly usage limits. Settings live in .env (see .env.example).

import http from 'node:http';
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Anthropic from '@anthropic-ai/sdk';
import CONFIG from './config.js';
import { buildSystemPrompt, cleanName, firstName } from './brain.js';
import { isBot } from './bots/bots.js';
import { APP_NAMES } from './apps.js';
import { getUsage, limitFor, addMessage, refundMessage, isExpired } from './usage.js';
import { programHistory } from './program.js';
import { AUTO, PICK_SCHEMA, pickInput, quickPick, guessPick, pickPrompt, readPick } from './auto.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
try { process.loadEnvFile(path.join(ROOT, '.env')); } catch { /* no .env file, or an older Node */ }

const env = process.env;
const PORT = /^\d+$/.test(env.PORT || '') ? Number(env.PORT) : 8787; // 0 picks any free port
// The Claude model behind each choice this server answers. Amboola 2.1 and 4.4 now run
// on the person's device (open/), and Claude is the extra choice in the models menu.
// '4.4' and '2.1' stay for copies of the app from before, which still ask for them.
const CLAUDE_MAIN = env.AMBOOLA_MODEL_CLAUDE || env.AMBOOLA_MODEL_44 || env.AMBOOLA_MODEL || 'claude-opus-5-5';
const CLAUDE_MODELS = {
  claude: CLAUDE_MAIN,
  '4.4': CLAUDE_MAIN,
  '2.1': env.AMBOOLA_MODEL_21 || 'claude-haiku-5-5',
};
// MEGAcode with Claude runs on the most capable Claude model open to everyone
// ('off' keeps it on Claude's usual model). When this server's Claude account can't
// use that model, the usual model answers instead.
const MEGACODE_MODEL = env.AMBOOLA_MODEL_MEGACODE === 'off' ? '' : env.AMBOOLA_MODEL_MEGACODE || 'claude-fable-5-2';
let megacodeDownUntil = 0; // after that model failed, Amboola 4.4's model answers until then
const modelFor = (choice) => (choice.level === 'megacode' && choice.model !== '2.1' && MEGACODE_MODEL && Date.now() > megacodeDownUntil
  ? MEGACODE_MODEL : CLAUDE_MODELS[choice.model]);
// How hard each level thinks (effort) and how long its answer may be, thinking included.
// MEGAcode uses xhigh, the effort meant for the hardest long coding work (max is slower
// and rarely better). A fix (Amboola answering a test report) needs less room than a
// whole build, so a MEGAcode fix runs with High's settings.
const LEVEL_SETTINGS = {
  fast: { effort: 'low', maxTokens: 16000 },
  medium: { effort: 'medium', maxTokens: 32000 },
  high: { effort: 'high', maxTokens: 64000 },
  megacode: { effort: 'xhigh', maxTokens: 128000 },
};
const settingsFor = (choice) => (choice.kind === 'fix' && choice.level === 'megacode' ? LEVEL_SETTINGS.high : LEVEL_SETTINGS[choice.level]);
const MAX_TOKENS_CAP = Number(env.AMBOOLA_MAX_TOKENS) || Infinity;
const LEVELS = Object.fromEntries(CONFIG.levels.map((l) => [l.id, l]));
// Amboola 1.3, 1.5, 2.1 and 4.4 run on the person's device, never on this server: it
// answers only for Claude.
const MODEL_IDS = Object.keys(CLAUDE_MODELS);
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
// How many chats may answer at the same time, and how many of them may be coding.
const PARALLEL = {
  chats: Number(env.AMBOOLA_PARALLEL_CHATS) || CONFIG.parallel.chats,
  coding: Number(env.AMBOOLA_PARALLEL_CODING) || CONFIG.parallel.coding,
};
const IP_PARALLEL = { chats: PARALLEL.chats * IP_FACTOR, coding: PARALLEL.coding * IP_FACTOR };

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

// ---------- Chats answering right now, per person and per network ----------
const running = new Map(); // key → { all, coding }
// Which limit one more reply would break: 'chats', 'coding' or null.
function busyWith(key, coding, max) {
  const r = running.get(key);
  if (!r) return null;
  if (r.all >= max.chats) return 'chats';
  if (coding && r.coding >= max.coding) return 'coding';
  return null;
}
function track(key, coding, step) {
  const r = running.get(key) || { all: 0, coding: 0 };
  r.all += step;
  if (coding) r.coding += step;
  if (r.all > 0) running.set(key, r);
  else running.delete(key);
}

// ---------- Helpers ----------
const SSE_HEADERS = {
  'Content-Type': 'text/event-stream; charset=utf-8',
  'Cache-Control': 'no-cache, no-transform',
  Connection: 'keep-alive',
  'X-Accel-Buffering': 'no',
};
function writeEvent(res, evt) {
  if (!res.writableEnded) res.write(`data: ${JSON.stringify(evt)}\n\n`);
}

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

function readJson(req, limit = 2 * 1024 * 1024) {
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

// The model, level and mode a chat message asked for, with safe defaults. With Auto
// (model 'auto') the model and level are picked later, by pickFor. voice: the person
// spoke the message with the voice assistant, so the answer will be read aloud.
function cleanChoice(body) {
  const mode = body.mode === 'coding' ? 'coding' : 'chat';
  const voice = body.voice === true;
  // Amboola Bot (bots/): which bot is answering, so the answer is in its words.
  const bot = isBot(body.bot) ? body.bot : undefined;
  if (body.model === AUTO) return { model: AUTO, level: AUTO, mode, auto: true, voice, bot };
  const model = MODEL_IDS.includes(body.model) ? body.model : 'claude';
  const level = Object.hasOwn(LEVELS, body.level) ? body.level : (body.deep === true ? 'high' : CONFIG.defaultLevel);
  return { model, level, mode, voice, bot };
}

// Messages can hold whole programs (MEGAcode writes very long ones), so each may be
// up to 500,000 characters and all of them together 800,000; older ones go first.
const MESSAGE_CHARS = 500000;
const HISTORY_CHARS = 800000;
function cleanMessages(list) {
  if (!Array.isArray(list)) return null;
  let msgs = list
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .map((m) => ({ role: m.role, content: m.content.slice(0, MESSAGE_CHARS) }))
    .slice(-40);
  let total = msgs.reduce((n, m) => n + m.content.length, 0);
  while (total > HISTORY_CHARS && msgs.length > 1) total -= msgs.shift().content.length;
  while (msgs.length && msgs[0].role !== 'user') msgs = msgs.slice(1);
  if (!msgs.length || msgs[msgs.length - 1].role !== 'user') return null;
  return msgs;
}

// A fix answers a test report the app wrote (see app.js, Tests). It counts as 1 message, and so
// does carrying on with an answer the app was closed in the middle of (app.js, resumeOne).
const REPORT_RE = /^\[Automatic (test report|message) from the Amboola app\b/;
const kindOf = (body, messages) => ((body.kind === 'fix' || body.kind === 'resume') && REPORT_RE.test(messages[messages.length - 1].content) ? body.kind : 'chat');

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

// True when a model can't be used right now by this server's Claude account: it
// doesn't exist for it, isn't allowed, needs a data-retention setting, or is busy.
const unavailable = (err) => err instanceof Anthropic.NotFoundError || err instanceof Anthropic.PermissionDeniedError ||
  err instanceof Anthropic.RateLimitError || err?.status === 529 ||
  (err instanceof Anthropic.BadRequestError && /model|retention|zdr|not available|not supported/i.test(String(err.message)));

async function askClaude(opts) {
  const { choice, out } = opts;
  const model = modelFor(choice);
  const usual = CLAUDE_MODELS[choice.model];
  if (model === usual) return askModel(model, opts);
  let wrote = false;
  try {
    return await askModel(model, { ...opts, out: (text) => { wrote = true; out(text); } });
  } catch (err) {
    if (wrote || opts.signal.aborted || !unavailable(err)) throw err;
    const lasting = !(err instanceof Anthropic.RateLimitError || err?.status === 529);
    megacodeDownUntil = Date.now() + (lasting ? 6 * 3600000 : 120000);
    console.warn(`MEGAcode: ${model} can't answer right now (${err?.status || ''} ${String(err?.message || err).slice(0, 160)}), so ${usual} answers instead${lasting ? ' for the next 6 hours' : ''}.`);
    return askModel(usual, opts);
  }
}

async function askModel(model, { system, messages, choice, out, send, signal }) {
  const tools = WEB_SEARCH ? [{ type: 'web_search_20260318', name: 'web_search', max_uses: 5 }] : undefined;
  const level = settingsFor(choice);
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

// ---------- Auto ----------
// Auto picks the model and level for each message (auto.js). A hello or a thank-you
// is picked at once; anything else is read by Amboola 2.1's model, which answers in
// about a second with a small JSON pick. If it can't answer in time, the words of the
// message decide (guessPick), and after a failure the quick model rests for a while.
// AMBOOLA_AUTO_AI=off always picks from the words, without asking the quick model.
const AUTO_AI = env.AMBOOLA_AUTO_AI !== 'off' && !FAKE;
const AUTO_WAIT_MS = 5000;
let autoDownUntil = 0;

async function pickFor(messages, choice, signal) {
  const input = pickInput(messages, choice.mode, { voice: choice.voice });
  const quick = quickPick(input);
  if (quick || !AUTO_AI || Date.now() < autoDownUntil) return quick || guessPick(input);
  try {
    const message = await claude().messages.create({
      model: CLAUDE_MODELS['2.1'],
      max_tokens: 300,
      thinking: { type: 'disabled' },
      output_config: { effort: 'low', format: { type: 'json_schema', schema: PICK_SCHEMA } },
      messages: [{ role: 'user', content: pickPrompt(input) }],
    }, { signal, timeout: AUTO_WAIT_MS, maxRetries: 0 });
    const answer = message.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
    const picked = readPick(answer);
    if (picked) return picked;
    throw new Error(`answered ${message.stop_reason === 'refusal' ? 'with a refusal' : `"${answer.slice(0, 80)}"`}`);
  } catch (err) {
    if (signal.aborted) throw err;
    // A setting that can't work (a model this account can't use, say) rests it for an
    // hour; being slow or busy for a minute.
    const lasting = err instanceof Anthropic.BadRequestError || err instanceof Anthropic.NotFoundError ||
      err instanceof Anthropic.PermissionDeniedError || err instanceof Anthropic.AuthenticationError ||
      err instanceof Anthropic.CredentialsError;
    autoDownUntil = Date.now() + (lasting ? 3600000 : 60000);
    console.warn(`Auto: ${CLAUDE_MODELS['2.1']} couldn't pick (${err?.status || ''} ${String(err?.message || err).slice(0, 160)}), so Auto picks from the words of each message for the next ${lasting ? 'hour' : 'minute'}.`);
    return guessPick(input);
  }
}

// A canned reply for testing the app without Claude (AMBOOLA_FAKE_BRAIN=1).
// AMBOOLA_FAKE_SLOW=10 makes demo replies 10 times slower, to try many chats at once.
const FAKE_SLOW = Number(env.AMBOOLA_FAKE_SLOW) || 1;
// Waits ms (times FAKE_SLOW), or stops early when the reply is stopped.
const sleep = (ms, signal) => new Promise((resolve, reject) => {
  const t = setTimeout(resolve, ms * FAKE_SLOW);
  signal?.addEventListener('abort', () => { clearTimeout(t); reject(new Error('aborted')); }, { once: true });
});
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

// The picture demo replies draw (a real reply draws what was asked).
const DEMO_PICTURE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800" width="1200" height="800">
<title>Red sunset over the mountains</title>
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#07070a"/><stop offset=".5" stop-color="#4a0613"/><stop offset=".8" stop-color="#c0182c"/><stop offset="1" stop-color="#ff7a45"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#ffe2b0"/><stop offset=".25" stop-color="#ff9a52" stop-opacity=".9"/><stop offset="1" stop-color="#ff3347" stop-opacity="0"/></radialGradient>
<linearGradient id="lake" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff6a45" stop-opacity=".55"/><stop offset=".6" stop-color="#3a0610"/><stop offset="1" stop-color="#07070a"/></linearGradient>
<linearGradient id="far" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a1424"/><stop offset="1" stop-color="#3b0812"/></linearGradient>
<filter id="soft"><feGaussianBlur stdDeviation="2"/></filter>
<symbol id="star" viewBox="-5 -5 10 10"><path d="M0-5 1.1-1.1 5 0 1.1 1.1 0 5-1.1 1.1-5 0-1.1-1.1z" fill="#fff4e8"/></symbol>
<symbol id="pine" viewBox="0 0 40 110"><path d="M20 0 33 34h-7l11 30h-8l11 32H23v14h-6V96H3l11-32H6l11-30h-7z" fill="#050405"/></symbol>
</defs>
<rect width="1200" height="800" fill="url(#sky)"/>
<g opacity=".85">
<use href="#star" x="120" y="70" width="14" height="14"><animate attributeName="opacity" values="1;.25;1" dur="3s" repeatCount="indefinite"/></use>
<use href="#star" x="330" y="140" width="9" height="9"><animate attributeName="opacity" values=".3;1;.3" dur="4s" repeatCount="indefinite"/></use>
<use href="#star" x="560" y="60" width="11" height="11"><animate attributeName="opacity" values="1;.4;1" dur="5s" repeatCount="indefinite"/></use>
<use href="#star" x="910" y="110" width="13" height="13"><animate attributeName="opacity" values=".4;1;.4" dur="3.5s" repeatCount="indefinite"/></use>
<use href="#star" x="1080" y="50" width="9" height="9"/><use href="#star" x="760" y="180" width="7" height="7"/><use href="#star" x="230" y="230" width="6" height="6"/>
</g>
<circle cx="780" cy="520" r="260" fill="url(#glow)"/>
<circle cx="780" cy="520" r="96" fill="#ffe7c2"/>
<path d="M0 600 150 420 250 500 420 330 560 520 660 450 800 580 960 400 1080 500 1200 430V640H0z" fill="url(#far)"/>
<path d="M420 330 452 371 437 366 423 381 409 365 391 371z" fill="#ffd9c4" opacity=".45"/>
<path d="M960 400 986 431 973 428 961 440 949 428 936 432z" fill="#ffd9c4" opacity=".3"/>
<rect y="630" width="1200" height="170" fill="url(#lake)"/>
<path d="M0 640C120 600 230 610 340 560 470 500 560 620 700 600 840 580 950 520 1080 570 1140 590 1200 580 1200 580V645H0z" fill="#1c050a"/>
<g stroke="#ffe2b8" stroke-linecap="round" filter="url(#soft)">
<path d="M700 662h160" stroke-width="6" opacity=".8"/><path d="M720 690h120" stroke-width="5" opacity=".6"/><path d="M745 716h70" stroke-width="4" opacity=".45"/><path d="M765 740h30" stroke-width="3" opacity=".3"/>
</g>
<path d="M0 700C90 670 170 690 260 720 330 742 380 790 420 800H0z" fill="#050405"/>
<use href="#pine" x="40" y="560" width="60" height="165"/><use href="#pine" x="110" y="600" width="44" height="122"/><use href="#pine" x="170" y="630" width="34" height="94"/><use href="#pine" x="0" y="610" width="40" height="110"/>
</svg>`;

const DEMO_NOTE = '**Demo reply.** The server is running with `AMBOOLA_FAKE_BRAIN=1`, so this answer is canned and no AI was asked.';

// The demo game's endless loop: new dots must be two screens away from the ball, which never happens.
const DEMO_ENDLESS = '  } while (Math.hypot(d.x - me.x, d.y - me.y) < W * 2);';

// Demo coding replies, so Run, the tests and the fixes can be tried without Claude:
// a whole game (with one bug on purpose when the message says "bug" or "broken", or
// an endless loop when it says "freeze" or "endless"), the fix for that bug when a
// test report comes in, and a small change, sent as an edit, for any other message
// in a chat that already has the game.
function demoCoding(messages, user, choice) {
  const last = messages[messages.length - 1].content;
  const asked = last.replace(/\s+/g, ' ').slice(0, 120);
  const { current } = programHistory(messages.map((m) => ({ role: m.role, text: m.content })));
  if (choice.kind === 'fix' || REPORT_RE.test(last)) {
    if (current.includes(DEMO_ENDLESS)) {
      return `${DEMO_NOTE}

The test found an endless loop: \`place()\` keeps picking spots until a dot is two whole screens away from the ball, which can never happen on one screen, so the loop never ended and the app stopped it. A dot only has to be a little way from the ball:

\`\`\`edit
<<<<<<< SEARCH
${DEMO_ENDLESS}
=======
${DEMO_ENDLESS.replace('W * 2', '60 * R')}
>>>>>>> REPLACE
\`\`\`

Now the dots appear right away and the game starts.`;
    }
    if (current.includes('drawTrail(g);') && !current.includes('function drawTrail')) {
      return `${DEMO_NOTE}

The test found the bug: \`loop()\` calls \`drawTrail()\`, but that function was never written, so the game stopped on its first frame. This change adds it:

\`\`\`edit
<<<<<<< SEARCH
function loop() {
=======
function drawTrail(g) {
  g.fillStyle = 'rgba(229, 19, 43, 0.25)';
  g.beginPath(); g.arc(me.x - me.vx * 2, me.y - me.vy * 2, 13 * R, 0, 7); g.fill();
}
function loop() {
>>>>>>> REPLACE
\`\`\`

Now the game runs again, and the red ball leaves a soft trail as it moves.`;
    }
    return `${DEMO_NOTE}\n\nIn demo mode Amboola can only fix the demo game's own bug. Start the server without \`AMBOOLA_FAKE_BRAIN\` and the real Amboola fixes whatever the test finds.`;
  }
  const speed = current.match(/const a = ([\d.]+) \* R;/);
  const count = current.match(/for \(let i = 0; i < (\d+); i\+\+\) (dots\.push\(.*\);)/);
  const fresh = !current || /\b(new|another|different)\b/i.test(asked) || /\b(make|build|create|write|code)\s+(me\s+)?an?\b/i.test(asked);
  if (!fresh && speed && count) {
    const dots = count[2];
    return `${DEMO_NOTE}

Done: the ball is faster and there are more dots to collect. Here are the changes:

\`\`\`edit
<<<<<<< SEARCH
  const a = ${speed[1]} * R;
=======
  const a = ${(Number(speed[1]) + 0.4).toFixed(1)} * R;
>>>>>>> REPLACE
<<<<<<< SEARCH
for (let i = 0; i < ${count[1]}; i++) ${dots}
=======
for (let i = 0; i < ${Number(count[1]) + 6}; i++) ${dots}
>>>>>>> REPLACE
\`\`\`

Press **Run** on the card to play the new version.`;
  }
  const endless = /\b(freez(e|es|ing)|frozen|endless|infinite|hangs?)\b/i.test(asked);
  const buggy = !endless && /\b(bugs?|buggy|broken)\b/i.test(asked);
  let game = DEMO_GAME;
  if (buggy) game = game.replace('  requestAnimationFrame(loop);', '  drawTrail(g);\n  requestAnimationFrame(loop);');
  if (endless) {
    game = game.replace('for (let i = 0; i < 12; i++) dots.push({ x: Math.random() * W, y: Math.random() * H });', [
      'function place(d) {',
      '  do {',
      '    d.x = Math.random() * W; d.y = Math.random() * H;',
      DEMO_ENDLESS,
      '  return d;',
      '}',
      'for (let i = 0; i < 12; i++) dots.push(place({}));',
    ].join('\n'));
  }
  const why = buggy ? ' It has one bug on purpose, so you can watch the app test it and Amboola fix it.'
    : endless ? ' It has an endless loop on purpose, so you can watch the app stop it and Amboola fix it.' : '';
  return `${DEMO_NOTE}

Hi ${firstName(user.name)}! You asked: "${asked}". Here's a tiny game that shows what a coding answer looks like. Press **Run** at the top of the code to play it right here.${why}

\`\`\`html
${game}
\`\`\`

**How to play:** move the red ball with the arrow keys (or hold and drag on a phone) and collect the yellow dots.`;
}

async function fakeReply(messages, user, out, send, signal, choice) {
  const wait = (ms) => (choice.quick ? Promise.resolve() : sleep(ms, signal)); // quick: no waits
  const last = String(messages[messages.length - 1].content);
  // Carrying on with an answer the app was closed in the middle of: the rest of the canned answer
  // to the message before, from where the app's copy stops (all of it when nothing was written).
  if (choice.kind === 'resume') {
    const empty = /closed before you answered/.test(last);
    const so = empty ? '' : String(messages[messages.length - 2]?.content || '');
    let whole = '';
    await fakeReply(messages.slice(0, empty ? -1 : -2), user, (t) => { whole += t; }, () => {}, signal, { ...choice, kind: 'chat', quick: true });
    const rest = whole.startsWith(so) ? whole.slice(so.length) : `${so ? '\n\n' : ''}${whole}`;
    await wait(300);
    for (const chunk of rest.match(/[\s\S]{1,24}/g) || []) {
      if (signal.aborted) throw new Error('aborted');
      out(chunk);
      await wait(14);
    }
    return { stopReason: 'end_turn' };
  }
  const asked = last.replace(/\[A note from the Amboola app:[\s\S]*\]\s*$/, '').replace(/\s+/g, ' ').trim().slice(0, 120);
  const coding = choice.mode === 'coding' || choice.level === 'megacode';
  // The app found real pictures on the web for this message and shows them (pictures.js).
  const webPictures = !coding && /\[A note from the Amboola app: [^\]]*found (?:a real picture|\d+ real pictures)/.test(last);
  if (webPictures) {
    await wait(500);
    const reply = `${DEMO_NOTE}\n\nThe app found real pictures on the web for "${asked}" and shows them above this reply. A real reply says what it is and what it looks like.`;
    for (const chunk of reply.match(/[\s\S]{1,40}/g)) {
      if (signal.aborted) throw new Error('aborted');
      out(chunk);
      await wait(8);
    }
    return { stopReason: 'end_turn' };
  }
  const picture = !coding && /\b(draw|drawing|picture|image|logo|poster|wallpaper|sticker|illustrat\w*|paint|sketch)\b/i.test(asked);
  if (picture) {
    await wait(700);
    const reply = `**Demo reply.** The server is running with \`AMBOOLA_FAKE_BRAIN=1\`, so this answer is canned and no AI was asked. A real reply draws what you asked for.

Here's a picture for you, ${firstName(user.name)}:

\`\`\`svg
${DEMO_PICTURE}
\`\`\`

A red sunset over the mountains, with the sun shining on a lake. Want it at night, or with your name in the sky?`;
    for (const chunk of reply.match(/[\s\S]{1,40}/g)) {
      if (signal.aborted) throw new Error('aborted');
      out(chunk);
      await wait(8);
    }
    return { stopReason: 'end_turn' };
  }
  if (coding) {
    await wait(choice.level === 'megacode' ? 1500 : 500);
    for (const chunk of demoCoding(messages, user, choice).match(/[\s\S]{1,24}/g)) {
      if (signal.aborted) throw new Error('aborted');
      out(chunk);
      await wait(8);
    }
    return { stopReason: 'end_turn' };
  }
  if (choice.voice) {
    // Spoken with the voice assistant: a short reply in plain words, as Amboola would say it.
    await wait(500);
    const reply = `Demo reply. This copy of Amboola is running in demo mode, so this answer is canned and no AI was asked. You said: ${asked.replace(/[.!?]+$/, '')}. Start the server without the demo setting, and I'll answer you for real, ${firstName(user.name)}.`;
    for (const chunk of reply.match(/[\s\S]{1,8}/g)) {
      if (signal.aborted) throw new Error('aborted');
      out(chunk);
      await wait(14);
    }
    return { stopReason: 'end_turn' };
  }
  const searching = /search|news|today|latest|weather/i.test(asked);
  if (searching) {
    send({ type: 'status', status: 'searching', query: asked.slice(0, 60) });
    await wait(900);
  }
  await wait(600);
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
    await wait(14);
  }
  if (searching) send({ type: 'sources', sources: [{ url: 'https://en.wikipedia.org/wiki/Black_hole', title: 'Black hole - Wikipedia' }] });
  return { stopReason: 'end_turn' };
}

// ---------- Live channels ----------
// An open page keeps one connection (GET /api/live) that carries the replies of all
// its chats, each event tagged with its job id. Over HTTP/1.1 a browser opens at
// most six connections to one server, so one connection per chat would stall the
// seventh chat, and every other request with it.
const CHANNEL_RE = /^[\w-]{16,64}$/;
const channels = new Map(); // channel id → { res, jobs: Map<job id, AbortController> }

function openChannel(req, res, id) {
  if (!CHANNEL_RE.test(id)) return sendJson(res, 400, { message: 'Bad request.' });
  channels.get(id)?.res.end(); // a page that reconnects replaces its old channel
  res.writeHead(200, SSE_HEADERS);
  const channel = { res, jobs: new Map() };
  channels.set(id, channel);
  const ping = setInterval(() => { if (!res.writableEnded) res.write(': ping\n\n'); }, 15000);
  res.on('close', () => {
    clearInterval(ping);
    for (const job of channel.jobs.values()) job.abort(); // the page is gone: stop its replies
    if (channels.get(id) === channel) channels.delete(id);
  });
  writeEvent(res, { type: 'ready' });
}

// POST /api/stop { channel, job }: the Stop button for a reply on a live channel.
async function stopJob(req, res) {
  let body;
  try { body = await readJson(req, 4096); } catch (e) { return sendJson(res, e.status || 400, { message: e.message }); }
  const job = channels.get(String(body.channel || ''))?.jobs.get(String(body.job || ''));
  job?.abort();
  sendJson(res, 200, { ok: true, stopped: Boolean(job) });
}

// ---------- /api/chat ----------
async function handleChat(req, res) {
  let body;
  try { body = await readJson(req); } catch (e) { return sendJson(res, e.status || 400, { message: e.message }); }
  const user = cleanUser(body.user);
  const messages = cleanMessages(body.messages);
  if (!user || !messages) return sendJson(res, 400, { message: 'Bad request.' });
  // The reply goes to the page's live channel when it names one, else down this response.
  let channel = null;
  const jobId = String(body.job || '');
  if (body.channel) {
    channel = channels.get(String(body.channel)) || null;
    if (!channel || !CHANNEL_RE.test(jobId) || channel.jobs.has(jobId)) {
      return sendJson(res, 409, { code: 'no_channel', message: "Lost the live connection to Amboola's server. Try again." });
    }
  }
  const choice = { ...cleanChoice(body), kind: kindOf(body, messages) };
  const level = choice.auto ? null : LEVELS[choice.level];
  if (level?.needs === 'github' && !user.appIds.includes('github')) {
    return sendJson(res, 403, {
      code: 'needs_github',
      message: `${level.name} needs GitHub. Connect GitHub with the apps button in the bottom-left corner, then try again.`,
    });
  }
  // A fix counts as 1 message, and so does carrying on, and every Auto message: Auto never picks MEGAcode.
  const cost = choice.kind === 'fix' || choice.kind === 'resume' || choice.auto ? 1 : Math.max(1, Math.round(Number(level.cost) || 1));
  const coding = choice.mode === 'coding' || choice.level === 'megacode';

  const userKey = `u:${user.id}`;
  const ipKey = `ip:${clientIp(req)}`;
  const busy = busyWith(userKey, coding, PARALLEL);
  if (busy) {
    const message = busy === 'coding'
      ? `${PARALLEL.coding} coding chats are already building at the same time, and that's the most. Wait for one to finish, or stop one.`
      : `${PARALLEL.chats} chats are already answering at the same time, and that's the most. Wait for one to finish, or stop one.`;
    return sendJson(res, 429, { code: 'busy', message, usage: snapshot(userKey) });
  }
  if (busyWith(ipKey, coding, IP_PARALLEL)) {
    return sendJson(res, 429, { code: 'busy', message: 'Too many chats are answering on this network at the same time. Wait for one to finish.', usage: snapshot(userKey) });
  }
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
  track(userKey, coding, 1);
  track(ipKey, coding, 1);

  const abort = new AbortController();
  let send;
  let finish;
  if (channel) {
    channel.jobs.set(jobId, abort);
    if (channel.res.destroyed) abort.abort();
    send = (evt) => writeEvent(channel.res, { ...evt, job: jobId });
    finish = () => channel.jobs.delete(jobId);
    sendJson(res, 202, { ok: true, job: jobId }); // the reply itself arrives on the channel
  } else {
    res.writeHead(200, SSE_HEADERS);
    send = (evt) => writeEvent(res, evt);
    const ping = setInterval(() => { if (!res.writableEnded) res.write(': ping\n\n'); }, 15000);
    res.on('close', () => { if (!res.writableFinished) abort.abort(); });
    finish = () => { clearInterval(ping); res.end(); };
  }

  send({ type: 'usage', usage: snapshot(userKey) });
  let wrote = false;
  const out = (text) => { wrote = true; send({ type: 'text', text }); };

  try {
    if (choice.auto) {
      Object.assign(choice, await pickFor(messages, choice, abort.signal));
      send({ type: 'auto', model: choice.model, level: choice.level, why: choice.why });
    }
    const system = buildSystemPrompt(user, { webSearch: WEB_SEARCH, ...choice, timeZone: body.timeZone });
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
    track(userKey, coding, -1);
    track(ipKey, coding, -1);
    finish();
  }
}

// ---------- The app's files ----------
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  // The engine that runs Amboola 2.1 and 4.4 in the browser (vendor/transformers/).
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  // Amboola Bot's nine bots (bots/).
  '.webp': 'image/webp',
  '.webmanifest': 'application/manifest+json',
  '.ico': 'image/x-icon',
  // Amboola's own models (own/models/): the words, the model files and the memory.
  '.json': 'application/json; charset=utf-8',
  '.bin': 'application/octet-stream',
  '.gz': 'application/gzip',
  // Amboola's fact book (facts/), which 2.1 and 4.4 check facts in.
  '.txt': 'text/plain; charset=utf-8',
};
const PRIVATE = new Set(['server.js', 'package.json', 'package-lock.json']);

async function serveStatic(req, res, pathname) {
  let rel;
  try { rel = decodeURIComponent(pathname).replace(/^\/+/, ''); } catch { rel = ''; }
  if (rel === '' || rel.endsWith('/')) rel += 'index.html';
  const parts = rel.split('/');
  // own/train holds the scripts that trained Amboola 1.3 and 1.5: not part of the app.
  const blocked = parts.some((p) => p.startsWith('.') || ['node_modules', 'data', 'test', 'train', '__pycache__'].includes(p)) || PRIVATE.has(rel);
  const file = path.join(ROOT, rel);
  const type = TYPES[path.extname(file).toLowerCase()];
  if (blocked || !type || !file.startsWith(ROOT + path.sep)) return sendJson(res, 404, { message: 'Not found.' });
  try {
    const data = await readFile(file);
    res.writeHead(200, {
      'Content-Type': type,
      'Content-Length': data.length, // so a download can show how far it got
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
        return sendJson(res, 200, { ok: true, name: CONFIG.appName, brain: FAKE ? 'demo' : 'claude', webSearch: WEB_SEARCH, limits: LIMITS, parallel: PARALLEL });
      }
      if (url.pathname === '/api/usage' && req.method === 'GET') {
        const id = url.searchParams.get('uid') || '';
        if (!ID_RE.test(id)) return sendJson(res, 400, { message: 'Bad request.' });
        return sendJson(res, 200, { usage: snapshot(`u:${id}`) });
      }
      if (url.pathname === '/api/chat' && req.method === 'POST') return await handleChat(req, res);
      if (url.pathname === '/api/live' && req.method === 'GET') return openChannel(req, res, url.searchParams.get('channel') || '');
      if (url.pathname === '/api/stop' && req.method === 'POST') return await stopJob(req, res);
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
  console.log(`  Claude: ${FAKE ? 'demo replies (AMBOOLA_FAKE_BRAIN=1), no AI' : `${CLAUDE_MODELS.claude}, web search ${WEB_SEARCH ? 'on' : 'off'}`} (Amboola 1.3, 1.5, 2.1 and 4.4 run on each person's device)`);
  if (!FAKE) console.log(`  MEGAcode with Claude: ${MEGACODE_MODEL || CLAUDE_MODELS.claude}`);
  console.log(`  Limits: ${LIMITS.sessionMessages} messages per ${LIMITS.sessionHours} hours, ${LIMITS.weeklyMessages} per ${LIMITS.weeklyDays} days`);
  console.log(`  At once: ${PARALLEL.chats} chats answering, ${PARALLEL.coding} of them coding`);
  if (!FAKE && !env.ANTHROPIC_API_KEY && !env.ANTHROPIC_AUTH_TOKEN) {
    console.log('  Claude: using your `ant auth login` sign-in. Not signed in? Run `ant auth login`, or put ANTHROPIC_API_KEY in ai/.env');
  }
  console.log('');
});
