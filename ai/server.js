// Amboola AI server: serves the app and connects it to Claude.
//
//   npm start            then open http://localhost:8787
//
// It keeps the Claude credentials on the server (never in the browser), streams
// replies to the app, lets Amboola search the web, and enforces the 5-hour and
// weekly usage limits. Settings live in .env (see .env.example).

import http from 'node:http';
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Anthropic from '@anthropic-ai/sdk';
import CONFIG from './config.js';
import { buildSystemPrompt, cleanName, firstName } from './brain.js';
import { APP_NAMES } from './apps.js';
import { getUsage, addMessage, refundMessage, isExpired } from './usage.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
try { process.loadEnvFile(path.join(ROOT, '.env')); } catch { /* no .env file, or an older Node */ }

const env = process.env;
const PORT = Number(env.PORT) || 8787;
const MODEL = env.AMBOOLA_MODEL || 'claude-opus-5-5';
const EFFORT = env.AMBOOLA_EFFORT || 'medium';
const DEEP_EFFORT = env.AMBOOLA_DEEP_EFFORT || 'high';
const MAX_TOKENS = Number(env.AMBOOLA_MAX_TOKENS) || 32000;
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
  return {
    id: String(u.id),
    name: cleanName(u.name) || 'friend',
    provider: ['google', 'microsoft', 'apple'].includes(u.provider) ? u.provider : null,
    demo: u.demo !== false,
    interests: Array.isArray(u.interests) ? u.interests.filter((i) => INTEREST_IDS.includes(i)) : [],
    apps: Array.isArray(u.apps) ? [...new Set(u.apps)].map((id) => APP_NAMES[id]).filter(Boolean) : [],
  };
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

async function askClaude({ system, messages, deep, out, send, signal }) {
  const tools = WEB_SEARCH ? [{ type: 'web_search_20260318', name: 'web_search', max_uses: 5 }] : undefined;
  const convo = [...messages];
  const sources = new Map();
  let container;
  let text = '';
  let lastWasText = false;

  // A web search turn can pause; then we send it back and Claude carries on.
  for (let round = 0; round < 4; round++) {
    const stream = claude().beta.messages.stream({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      // If Claude's safety checks decline a message, another Claude model answers it.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      thinking: { type: 'adaptive' },
      output_config: { effort: deep ? DEEP_EFFORT : EFFORT },
      cache_control: { type: 'ephemeral' },
      system: [
        { type: 'text', text: system.core, cache_control: { type: 'ephemeral' } },
        { type: 'text', text: system.context },
      ],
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
async function fakeReply(messages, user, out, send, signal) {
  const asked = messages[messages.length - 1].content.replace(/\s+/g, ' ').slice(0, 120);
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

  const userKey = `u:${user.id}`;
  const ipKey = `ip:${clientIp(req)}`;
  const now = Date.now();
  if (getUsage(usage[userKey], LIMITS, now).blockedBy) {
    return sendJson(res, 429, { message: 'Usage limit reached.', usage: snapshot(userKey) });
  }
  if (getUsage(usage[ipKey], IP_LIMITS, now).blockedBy) {
    return sendJson(res, 429, { message: 'Too many messages from this network right now. Try again later.', usage: snapshot(userKey) });
  }
  usage[userKey] = addMessage(usage[userKey], LIMITS, now);
  usage[ipKey] = addMessage(usage[ipKey], IP_LIMITS, now);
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
  const deep = body.deep === true;
  const system = buildSystemPrompt(user, { webSearch: WEB_SEARCH, deep, timeZone: body.timeZone });
  let wrote = false;
  const out = (text) => { wrote = true; send({ type: 'text', text }); };

  try {
    const result = FAKE
      ? await fakeReply(messages, user, out, send, abort.signal)
      : await askClaude({ system, messages, deep, out, send, signal: abort.signal });
    if (result.stopReason === 'refusal') send({ type: 'refusal' });
    send({ type: 'done', stopReason: result.stopReason });
  } catch (err) {
    if (!abort.signal.aborted) {
      console.error('Chat failed:', err?.status || '', err?.message || err);
      if (!wrote) {
        usage[userKey] = refundMessage(usage[userKey]);
        usage[ipKey] = refundMessage(usage[ipKey]);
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
        return sendJson(res, 200, { ok: true, name: CONFIG.appName, model: FAKE ? 'demo' : MODEL, webSearch: WEB_SEARCH, limits: LIMITS });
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
  console.log(`  Brain:  ${FAKE ? 'demo replies (AMBOOLA_FAKE_BRAIN=1), no AI' : `${MODEL}, web search ${WEB_SEARCH ? 'on' : 'off'}`}`);
  console.log(`  Limits: ${LIMITS.sessionMessages} messages per ${LIMITS.sessionHours} hours, ${LIMITS.weeklyMessages} per ${LIMITS.weeklyDays} days`);
  if (!FAKE && !env.ANTHROPIC_API_KEY && !env.ANTHROPIC_AUTH_TOKEN) {
    console.log('  Claude: using your `ant auth login` sign-in. Not signed in? Run `ant auth login`, or put ANTHROPIC_API_KEY in ai/.env');
  }
  console.log('');
});
