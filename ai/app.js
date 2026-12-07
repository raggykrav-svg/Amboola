// Amboola AI: the app in the browser.
// Screens: sign in -> interests -> chat. The chat talks to the brain, which is
// either the Amboola server (server.js, using Claude) or, when the app runs as a
// Claude artifact, Claude directly.

import CONFIG from './config.js';
import { INTERESTS, GREETINGS, buildSystemPrompt, cleanName, firstName } from './brain.js';
import { APPS, APP_NAMES, appIcon } from './apps.js';
import { HOUR, getUsage, addMessage, refundMessage, formatDuration, formatClock } from './usage.js';
import { renderMarkdown, escapeHtml } from './markdown.js';
import { providerReady, preloadProviders, signInWith, PROVIDER_NAMES } from './auth.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const icon = (id) => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 12));
const TIME_ZONE = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return undefined; } })();
const apiUrl = (path) => (CONFIG.apiBase || '').replace(/\/+$/, '') + path;

// ---------- Saved data (this browser only) ----------
const PREFIX = 'amboola-ai:';
const memory = new Map();
const store = {
  get(key, fallback) {
    if (memory.has(key)) return memory.get(key);
    let value = fallback;
    try {
      const raw = localStorage.getItem(PREFIX + key);
      if (raw !== null) value = JSON.parse(raw);
    } catch { /* storage blocked: keep the fallback */ }
    memory.set(key, value);
    return value;
  },
  set(key, value) {
    memory.set(key, value);
    try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch { /* full or blocked */ }
  },
  remove(key) {
    memory.delete(key);
    try { localStorage.removeItem(PREFIX + key); } catch { /* blocked */ }
  },
};

function hash(text) {
  let h = 0x811c9dc5;
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0;
  return h.toString(36);
}
function deviceId() {
  let id = store.get('device', null);
  if (!id) { id = uid(); store.set('device', id); }
  return id;
}

let profile = null; // { id, provider, demo, name, email, picture, interests, apps, onboarded }
let chats = [];
let localUsage = {};
let serverUsage = null; // { record, limits } when the server is the brain

function saveProfile() {
  const accounts = store.get('accounts', {});
  accounts[profile.id] = profile;
  store.set('accounts', accounts);
  store.set('session', profile.id);
}
function loadUserData() {
  chats = store.get(`chats:${profile.id}`, []);
  localUsage = store.get(`usage:${profile.id}`, {});
  // A reply that was still arriving when the page closed counts as stopped.
  for (const c of chats) for (const m of c.messages) if (m.status === 'thinking' || m.status === 'streaming') m.status = 'stopped';
}
function saveChats() {
  chats.sort((a, b) => b.updatedAt - a.updatedAt);
  if (chats.length > 60) chats.length = 60;
  store.set(`chats:${profile.id}`, chats);
}
function saveLocalUsage() { store.set(`usage:${profile.id}`, localUsage); }

// ---------- The brain ----------
async function detectBrain() {
  if (window.claude?.use) {
    try {
      const sample = await window.claude.use('sample');
      if (sample) return { kind: 'artifact', sample };
    } catch { /* not available here */ }
  }
  if (/^https?:$/.test(location.protocol)) {
    try {
      const res = await fetch(apiUrl('/api/health'), { cache: 'no-store' });
      if (res.ok) {
        const info = await res.json();
        if (info?.ok) return { kind: 'server', info };
      }
    } catch { /* no server */ }
  }
  return { kind: 'none' };
}
const brain = detectBrain();

const NO_BRAIN = `**My brain isn't switched on yet.**

Amboola AI needs its server to think. If this is your copy of Amboola, open the \`ai\` folder and follow **Run it** in \`ai/README.md\`: sign in with \`ant auth login\` (or add an API key), run \`npm start\`, then open the address it prints.`;

// ---------- UI state ----------
const ui = {
  currentId: null,
  busy: null, // { chatId, controller }
  deep: false,
  pending: null, // sign-in waiting for a name
  apps: { id: null, waiting: false, query: '' },
  lastFocus: null,
};
const currentChat = () => chats.find((c) => c.id === ui.currentId) || null;

function show(screen) {
  for (const s of $$('[data-screen]')) s.hidden = s.dataset.screen !== screen;
}

function toast(text) {
  const t = $('#toast');
  t.textContent = text;
  t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { t.hidden = true; }, 2600);
}

function avatarHtml() {
  if (profile.picture) return `<img class="avatar" src="${escapeHtml(profile.picture)}" alt="" referrerpolicy="no-referrer">`;
  return `<span class="avatar" aria-hidden="true">${escapeHtml(firstName(profile.name).charAt(0).toUpperCase())}</span>`;
}
const providerLogo = (p) => `<svg${p === 'apple' ? ' class="apple"' : ''} aria-hidden="true"><use href="#g-${p}"/></svg>`;

// ---------- 1. Sign in ----------
function initSignin() {
  $('#demo-note').hidden = ['google', 'microsoft', 'apple'].some(providerReady);
  for (const b of $$('.provider')) b.addEventListener('click', () => chooseProvider(b.dataset.provider, b));
  $('#name-back').addEventListener('click', () => {
    $('#name-card').hidden = true;
    $('#signin-card').hidden = false;
  });
  $('#name-card').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = cleanName($('#name-input').value);
    if (!name) { $('#name-input').focus(); return; }
    completeSignIn({ ...ui.pending, name });
  });
}

async function chooseProvider(provider, button) {
  $('#signin-error').hidden = true;
  if (!providerReady(provider)) { askName({ provider, demo: true }); return; }
  button.setAttribute('aria-busy', 'true');
  try {
    const account = await signInWith(provider);
    const known = store.get('accounts', {})[account.id];
    const name = cleanName(account.name) || known?.name;
    if (name) completeSignIn({ ...account, provider, demo: false, name });
    else askName({ ...account, provider, demo: false });
  } catch (e) {
    if (e.message !== 'cancelled') {
      $('#signin-error').textContent = e.message;
      $('#signin-error').hidden = false;
    }
  } finally {
    button.removeAttribute('aria-busy');
  }
}

function askName(pending) {
  ui.pending = pending;
  const pname = PROVIDER_NAMES[pending.provider];
  $('#name-via').innerHTML = `${providerLogo(pending.provider)}<span>${pending.demo ? 'Continue with' : 'Signed in with'} ${pname}</span>` +
    (pending.demo ? '<span class="pill">Demo sign-in</span>' : '');
  $('#name-demo').hidden = !pending.demo;
  $('#name-demo').textContent = `${pname} sign-in isn't switched on for this copy of Amboola yet, so nothing is sent to ${pname}.`;
  $('#name-input').value = pending.name || '';
  $('#signin-card').hidden = true;
  $('#name-card').hidden = false;
  $('#name-input').focus();
}

function completeSignIn({ provider, demo, id, name, email = '', picture = '' }) {
  const accounts = store.get('accounts', {});
  const accountId = id || `demo.${hash(cleanName(name).toLowerCase())}.${deviceId()}`;
  const old = accounts[accountId];
  profile = {
    id: accountId,
    provider,
    demo: Boolean(demo),
    name: cleanName(name),
    email: String(email || ''),
    picture: /^https:\/\//.test(picture) ? picture : '',
    interests: old?.interests || [],
    apps: old?.apps || [],
    onboarded: Boolean(old?.onboarded),
    createdAt: old?.createdAt || Date.now(),
  };
  saveProfile();
  loadUserData();
  $('#name-card').hidden = true;
  $('#signin-card').hidden = false;
  if (profile.onboarded) enterApp();
  else showInterests();
}

function signOut() {
  ui.busy?.controller.abort();
  store.remove('session');
  profile = null;
  chats = [];
  localUsage = {};
  serverUsage = null;
  for (const m of $$('.modal')) m.hidden = true;
  show('signin');
  toast('Signed out');
}

// ---------- 2. Interests ----------
const ART = {
  reading: `<svg class="art" viewBox="0 0 160 100" aria-hidden="true">
    <path d="M80 27c-13-8-31-10-50-7v60c19-3 37-1 50 7z" fill="#17171b" stroke="#e9e3e3" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M80 27c13-8 31-10 50-7v60c-19-3-37-1-50 7z" fill="#17171b" stroke="#e9e3e3" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M39 35c10-1.5 20-1 31 3M39 46c10-1.5 20-1 31 3M39 57c10-1.5 20-1 31 3M39 68c7-1 13-.8 20 1" fill="none" stroke="#5d5557" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M90 38c11-4 21-4.5 31-3M90 49c11-4 21-4.5 31-3M90 60c11-4 21-4.5 31-3" fill="none" stroke="#5d5557" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M108 13v31l6-5 6 5V13z" fill="#e5132b"/></svg>`,
  planning: `<svg class="art" viewBox="0 0 160 100" aria-hidden="true">
    <rect x="34" y="18" width="92" height="72" rx="10" fill="#17171b" stroke="#e9e3e3" stroke-width="2.5"/>
    <path d="M34 35h92" stroke="#e9e3e3" stroke-width="2.5"/><path d="M56 11v14M104 11v14" stroke="#e9e3e3" stroke-width="3" stroke-linecap="round"/>
    ${[0, 1, 2].map((r) => [0, 1, 2, 3, 4].map((c) => `<rect x="${43 + c * 16}" y="${44 + r * 14}" width="10" height="9" rx="2.5" fill="#3a3537"/>`).join('')).join('')}
    <circle cx="96" cy="62.5" r="11" fill="#e5132b"/><path d="m90.5 62.5 3.8 3.8 7-7.6" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  discovering: `<svg class="art" viewBox="0 0 160 100" aria-hidden="true">
    <path d="M33 52a47 13 0 0 1 94 0" transform="rotate(-16 80 52)" fill="none" stroke="#e5132b" stroke-width="3" stroke-linecap="round"/>
    <circle cx="80" cy="52" r="25" fill="#17171b" stroke="#e9e3e3" stroke-width="2.5"/>
    <path d="M62 44c8 3 18 3 30-2M60 58c10 3 22 3 36-2" fill="none" stroke="#5d5557" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M33 52a47 13 0 0 0 94 0" transform="rotate(-16 80 52)" fill="none" stroke="#e5132b" stroke-width="3" stroke-linecap="round"/>
    <path d="M128 14l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#e9e3e3"/><path d="M28 70l1.5 3.5 3.5 1.5-3.5 1.5-1.5 3.5-1.5-3.5-3.5-1.5 3.5-1.5z" fill="#e9e3e3"/>
    <circle cx="34" cy="22" r="2" fill="#e9e3e3"/><circle cx="138" cy="80" r="1.8" fill="#e9e3e3"/><circle cx="120" cy="88" r="1.2" fill="#8a8183"/></svg>`,
};

function showInterests() {
  $('#interests-title').textContent = `What are you interested in, ${firstName(profile.name)}?`;
  const chosen = new Set(profile.interests);
  $('#interest-grid').innerHTML = INTERESTS.map((it) =>
    `<button type="button" class="interest" role="checkbox" aria-checked="${chosen.has(it.id)}" data-id="${it.id}">${ART[it.id]}` +
    `<span class="interest-text"><span class="interest-name">${it.label}</span><span class="interest-blurb">${it.blurb}</span></span>` +
    `<span class="tick">${icon('i-check')}</span></button>`).join('');
  syncInterests();
  show('interests');
}
function syncInterests() {
  $('#interests-go').disabled = !$$('.interest[aria-checked="true"]').length;
}
function initInterests() {
  $('#interest-grid').addEventListener('click', (e) => {
    const card = e.target.closest('.interest');
    if (!card) return;
    card.setAttribute('aria-checked', String(card.getAttribute('aria-checked') !== 'true'));
    syncInterests();
  });
  $('#interests-go').addEventListener('click', () => {
    profile.interests = $$('.interest[aria-checked="true"]').map((c) => c.dataset.id);
    profile.onboarded = true;
    saveProfile();
    enterApp();
  });
  $('#interests-skip').addEventListener('click', () => {
    profile.onboarded = true;
    saveProfile();
    enterApp();
  });
}

// ---------- 3. Chat ----------
function enterApp() {
  show('app');
  $('#me').innerHTML = `${avatarHtml()}<span>${escapeHtml(firstName(profile.name))}</span>`;
  openChat(null);
  refreshServerUsage();
}

function makeTitle(text) {
  const line = text.split('\n').find((l) => l.trim()) || 'New chat';
  const clean = line.trim().replace(/\s+/g, ' ');
  return clean.length > 46 ? clean.slice(0, 45).trimEnd() + '…' : clean;
}

function starters() {
  const picked = INTERESTS.filter((i) => profile.interests.includes(i.id));
  const pool = picked.length ? picked : INTERESTS;
  const out = [];
  for (let round = 0; round < 3 && out.length < 4; round++) {
    for (const it of pool) if (out.length < 4 && it.starters[round]) out.push(it.starters[round]);
  }
  return out;
}

function openChat(id) {
  ui.currentId = id;
  const chat = currentChat();
  $('#chat-title').textContent = chat ? chat.title : '';
  if (!chat) {
    $('#greeting').textContent = pick(GREETINGS).replace('NAME', firstName(profile.name));
    $('#chips').innerHTML = starters().map((s) => `<button type="button" class="chip">${escapeHtml(s)}</button>`).join('');
    $('#welcome').hidden = false;
    $('#thread').hidden = true;
    $('#welcome-slot').appendChild($('#composer-wrap'));
  } else {
    $('#welcome').hidden = true;
    $('#thread').hidden = false;
    $('#dock').insertBefore($('#composer-wrap'), $('#fine-print'));
    renderThread();
    scrollToBottom();
  }
  renderChatList();
  renderUsage();
  closeNav();
}

function renderChatList() {
  const list = [...chats].sort((a, b) => b.updatedAt - a.updatedAt);
  $('#chat-list').innerHTML = list.length
    ? list.map((c) => `<li><button type="button" class="chat-item${c.id === ui.currentId ? ' active' : ''}" data-open="${escapeHtml(c.id)}">${escapeHtml(c.title)}</button>` +
      `<button type="button" class="chat-del" data-del="${escapeHtml(c.id)}" aria-label="Delete chat">${icon('i-trash')}</button></li>`).join('')
    : '<li class="chat-empty">No chats yet</li>';
}

const hostOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; } };

function aiInner(chat, m, i) {
  const last = i === chat.messages.length - 1;
  const live = Boolean(ui.busy && ui.busy.chatId === chat.id && last);
  if (m.status === 'notice') return `<div class="notice-box md">${renderMarkdown(m.text)}</div>`;
  if (live && !m.text) {
    return `<div class="thinking"><span class="dots"><i></i><i></i><i></i></span><span>${escapeHtml(m.activity || 'Thinking')}</span></div>`;
  }
  let html = m.text ? `<div class="md">${renderMarkdown(m.text)}</div>` : '';
  if (m.refused) html += '<p class="note">Amboola can\'t help with that one. Try asking another way.</p>';
  if (m.cut) html += '<p class="note">This reply was cut off. Ask Amboola to keep going.</p>';
  if (m.status === 'stopped') html += '<p class="note">Stopped.</p>';
  if (m.status === 'error') html += `<div class="error-box">${escapeHtml(m.error || 'Something went wrong.')}</div>`;
  const sources = (m.sources || []).filter((s) => /^https:\/\//.test(s.url)).slice(0, 6);
  if (sources.length) {
    html += `<div class="sources">${sources.map((s) =>
      `<a class="source" href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.title || hostOf(s.url))}</a>`).join('')}</div>`;
  }
  if (!live) {
    const acts = [];
    if (m.text) acts.push(`<button type="button" class="act" data-copy="${i}">${icon('i-copy')}<span>Copy</span></button>`);
    if (last) acts.push(`<button type="button" class="act" data-retry="${i}">${icon('i-retry')}<span>${m.status === 'error' ? 'Try again' : 'Retry'}</span></button>`);
    if (acts.length) html += `<div class="actions">${acts.join('')}</div>`;
  }
  return html;
}

function renderThread() {
  const chat = currentChat();
  if (!chat) return;
  $('#thread').innerHTML = chat.messages.map((m, i) => m.role === 'user'
    ? `<div class="msg user"><div class="bubble">${escapeHtml(m.text)}</div></div>`
    : `<div class="msg ai" data-i="${i}">${icon('mark')}<div class="ai-body">${aiInner(chat, m, i)}</div></div>`).join('');
}

const scroller = () => $('#scroller');
const nearBottom = () => { const s = scroller(); return s.scrollHeight - s.scrollTop - s.clientHeight < 160; };
const scrollToBottom = () => { const s = scroller(); s.scrollTop = s.scrollHeight; };

let paintFrame = 0;
function paintLast(chat) {
  if (chat.id !== ui.currentId) return;
  const i = chat.messages.length - 1;
  const body = $(`#thread .msg.ai[data-i="${i}"] .ai-body`);
  const stick = nearBottom();
  if (body) body.innerHTML = aiInner(chat, chat.messages[i], i);
  else renderThread();
  if (stick) scrollToBottom();
}
function paintSoon(chat) {
  if (paintFrame) return;
  paintFrame = requestAnimationFrame(() => { paintFrame = 0; paintLast(chat); });
}

function historyFor(chat) {
  const msgs = chat.messages.slice(0, -1)
    .filter((m) => m.role === 'user' || (m.text && m.status !== 'notice'))
    .map((m) => ({ role: m.role, content: m.text }));
  let recent = msgs.slice(-40);
  while (recent.length && recent[0].role !== 'user') recent = recent.slice(1);
  return recent;
}

async function send(text) {
  text = String(text || '').trim();
  if (!text || ui.busy || !profile) return;
  const usage = usageNow();
  if (usage.blockedBy) { renderUsage(); toast(limitSentence(usage)); return; }
  let chat = currentChat();
  if (!chat) {
    const hadFocus = document.activeElement === $('#input');
    chat = { id: uid(), title: makeTitle(text), createdAt: Date.now(), updatedAt: Date.now(), messages: [] };
    chats.unshift(chat);
    openChat(chat.id);
    if (hadFocus) $('#input').focus();
  }
  chat.messages.push({ role: 'user', text });
  $('#input').value = '';
  autoGrow();
  await ask(chat);
}

async function ask(chat) {
  const reply = { role: 'assistant', text: '', status: 'thinking' };
  chat.messages.push(reply);
  chat.updatedAt = Date.now();
  saveChats();
  renderChatList();
  renderThread();
  scrollToBottom();
  const controller = new AbortController();
  ui.busy = { chatId: chat.id, controller };
  syncComposer();
  const history = historyFor(chat);
  try {
    const b = await brain;
    if (b.kind === 'server') await askServer(history, chat, reply, controller.signal);
    else if (b.kind === 'artifact') await askArtifact(b.sample, history, chat, reply, controller.signal);
    else { reply.status = 'notice'; reply.text = NO_BRAIN; }
    if (reply.status === 'thinking' || reply.status === 'streaming') reply.status = 'done';
  } catch (err) {
    if (controller.signal.aborted) reply.status = 'stopped';
    else { reply.status = 'error'; reply.error = describeError(err); }
  } finally {
    delete reply.activity;
    ui.busy = null;
    chat.updatedAt = Date.now();
    saveChats();
    paintLast(chat);
    renderUsage();
  }
}

function retry() {
  const chat = currentChat();
  if (!chat || ui.busy) return;
  const last = chat.messages[chat.messages.length - 1];
  if (last?.role !== 'assistant') return;
  const usage = usageNow();
  if (usage.blockedBy) { renderUsage(); toast(limitSentence(usage)); return; }
  chat.messages.pop();
  ask(chat);
}

function describeError(err) {
  if (err?.code === 'limit') return limitSentence(usageNow());
  const msg = String(err?.message || '');
  if (/failed to fetch|networkerror|load failed|network/i.test(msg)) return "Couldn't reach Amboola's server. Check your connection and try again.";
  return msg || 'Something went wrong. Try again.';
}

function brainProfile() {
  return {
    name: profile.name,
    provider: profile.provider,
    demo: profile.demo,
    interests: profile.interests,
    apps: profile.apps.map((id) => APP_NAMES[id]).filter(Boolean),
  };
}

// The Amboola server streams events: text, status, sources, usage, refusal, done, error.
async function askServer(history, chat, reply, signal) {
  const res = await fetch(apiUrl('/api/chat'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      messages: history,
      deep: ui.deep,
      timeZone: TIME_ZONE,
      user: { id: profile.id, name: profile.name, provider: profile.provider, demo: profile.demo, interests: profile.interests, apps: profile.apps },
    }),
  });
  if (res.status === 429) {
    const info = await res.json().catch(() => ({}));
    if (info.usage) serverUsage = info.usage;
    throw Object.assign(new Error('limit'), { code: 'limit' });
  }
  if (!res.ok || !res.body) {
    const info = await res.json().catch(() => ({}));
    throw new Error(info.message || `Amboola's server answered with an error (${res.status}).`);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let cut;
    while ((cut = buffer.indexOf('\n\n')) !== -1) {
      const raw = buffer.slice(0, cut);
      buffer = buffer.slice(cut + 2);
      for (const line of raw.split('\n')) {
        if (line.startsWith('data:')) onServerEvent(JSON.parse(line.slice(5)), chat, reply);
      }
    }
  }
}

function onServerEvent(evt, chat, reply) {
  switch (evt.type) {
    case 'text':
      reply.text += evt.text;
      reply.status = 'streaming';
      break;
    case 'status':
      reply.activity = evt.query ? `Searching the web for “${String(evt.query).slice(0, 80)}”` : 'Searching the web';
      break;
    case 'sources':
      reply.sources = Array.isArray(evt.sources) ? evt.sources : [];
      break;
    case 'usage':
      serverUsage = evt.usage;
      renderUsage();
      break;
    case 'refusal':
      reply.refused = true;
      break;
    case 'done':
      if (evt.stopReason === 'max_tokens') reply.cut = true;
      break;
    case 'error':
      throw new Error(evt.message || 'Something went wrong.');
    default:
      break;
  }
  paintSoon(chat);
}

// Inside Claude (as an artifact), the page asks Claude directly with `sample`.
async function askArtifact(sample, history, chat, reply, signal) {
  const { core, context } = buildSystemPrompt(brainProfile(), { webSearch: false, deep: ui.deep, timeZone: TIME_ZONE });
  const input = [
    { role: 'user', content: `${core}\n\n${context}\n\nYour conversation with this person starts with the next message. Reply as Amboola.` },
    { role: 'assistant', content: 'Understood.' },
    ...history,
  ];
  localUsage = addMessage(localUsage, CONFIG.limits);
  saveLocalUsage();
  renderUsage();
  try {
    const result = await sample(input, {
      signal,
      cache: false,
      modelTier: ui.deep ? 'complex' : 'default',
      onText: ({ text }) => {
        if (!text || /^thinking(\.\.\.|…)?$/i.test(text.trim())) return;
        reply.text = text;
        reply.status = 'streaming';
        paintSoon(chat);
      },
    });
    if (result?.text) reply.text = result.text;
    if (result?.truncated) reply.cut = true;
  } catch (e) {
    if (!signal.aborted && !reply.text) { localUsage = refundMessage(localUsage); saveLocalUsage(); }
    if (e?.text && !reply.text) reply.text = e.text;
    if (e?.code === 'not_granted') throw new Error('Amboola needs your OK to use Claude here. Allow it when Claude asks, then try again.');
    if (e?.code === 'rate_limited') throw new Error('Too many messages at once. Wait a minute, then try again.');
    throw e;
  }
}

// ---------- Composer ----------
function autoGrow() {
  const t = $('#input');
  t.style.height = 'auto';
  t.style.height = `${Math.min(t.scrollHeight, 220)}px`;
  syncComposer();
}

function syncComposer() {
  const busy = Boolean(ui.busy);
  const blocked = Boolean(profile && usageNow().blockedBy);
  const btn = $('#send');
  btn.innerHTML = icon(busy ? 'i-stop' : 'i-send');
  btn.setAttribute('aria-label', busy ? 'Stop' : 'Send');
  btn.disabled = !busy && (blocked || !$('#input').value.trim());
  $('#input').disabled = blocked && !busy;
}

// ---------- Usage limits ----------
function usageNow() {
  if (serverUsage?.record && serverUsage?.limits) return getUsage(serverUsage.record, serverUsage.limits);
  return getUsage(localUsage, CONFIG.limits);
}
const limitsNow = () => serverUsage?.limits || CONFIG.limits;

function resetPhrase(ts) {
  const ms = ts - Date.now();
  return ms < 20 * HOUR ? `in ${formatDuration(ms)}` : `on ${formatClock(ts)}`;
}
function limitName(which) {
  const l = limitsNow();
  if (which === 'session') return `${l.sessionHours}-hour limit`;
  return l.weeklyDays === 7 ? 'weekly limit' : `${l.weeklyDays}-day limit`;
}
function limitSentence(u) {
  return `You've reached your ${limitName(u.blockedBy)}. It resets ${resetPhrase(u.resetsAt)}.`;
}

function renderUsage() {
  if (!profile) return;
  const u = usageNow();
  $('#limit').hidden = !u.blockedBy;
  if (u.blockedBy) $('#limit-text').textContent = limitSentence(u);
  syncComposer();
  if (!$('#settings-modal').hidden) renderMeters();
}

function renderMeters() {
  const u = usageNow();
  const meter = (name, w) => {
    const reset = w.resetsAt ? `Resets ${resetPhrase(w.resetsAt)}` : 'Starts when you send a message';
    return `<div class="meter${w.remaining <= 0 ? ' full' : ''}">` +
      `<div class="meter-top"><div><div class="meter-name">${name}</div><div class="meter-reset">${reset}</div></div>` +
      `<div><div class="meter-pct">${w.percent}%</div><div class="meter-count">${w.used} of ${w.limit} messages</div></div></div>` +
      `<div class="bar" role="progressbar" aria-label="${name}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${w.percent}"><i style="width:${w.percent}%"></i></div></div>`;
  };
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  $('#meters').innerHTML = meter(cap(limitName('session')), u.session) + meter(cap(limitName('weekly')), u.weekly);
}

async function refreshServerUsage() {
  if (!profile || (await brain).kind !== 'server') return;
  try {
    const res = await fetch(apiUrl(`/api/usage?uid=${encodeURIComponent(profile.id)}`), { cache: 'no-store' });
    if (res.ok) {
      serverUsage = (await res.json()).usage || serverUsage;
      renderUsage();
    }
  } catch { /* keep what we have */ }
}

// ---------- Modals ----------
function openModal(id) {
  ui.lastFocus = document.activeElement;
  const m = $(`#${id}`);
  m.hidden = false;
  setTimeout(() => (m.querySelector('#apps-search') || m.querySelector('[data-close]'))?.focus(), 0);
}
function closeModal(m) {
  if (!m || m.hidden) return;
  m.hidden = true;
  ui.lastFocus?.focus?.();
}

function openSettings() {
  renderMeters();
  $('#account').innerHTML = `<div class="account">${avatarHtml()}<div><strong>${escapeHtml(profile.name)}</strong>` +
    `<small>Signed in with ${PROVIDER_NAMES[profile.provider] || 'demo'}${profile.demo ? ' (demo)' : ''}${profile.email ? ` · ${escapeHtml(profile.email)}` : ''}</small></div></div>` +
    `<button type="button" class="outline" id="sign-out">${icon('i-out')}<span>Sign out</span></button>`;
  openModal('settings-modal');
  refreshServerUsage();
}

// ---------- Connect apps ----------
function openApps() {
  ui.apps = { id: null, waiting: false, query: '' };
  renderApps();
  openModal('apps-modal');
}

function renderApps() {
  const body = $('#apps-body');
  if (ui.apps.id) {
    body.innerHTML = appDetail(APPS.find((a) => a.id === ui.apps.id));
    body.scrollTop = 0;
    return;
  }
  body.innerHTML = `<p class="muted">Search for an app, then sign in to it on the web to connect it.</p>` +
    `<div class="search">${icon('i-search')}<input id="apps-search" type="search" placeholder="Search apps" autocomplete="off" aria-label="Search apps" value="${escapeHtml(ui.apps.query)}"></div>` +
    '<div id="apps-results"></div>';
  renderAppResults();
}

function renderAppResults() {
  const q = ui.apps.query.trim().toLowerCase();
  const mine = new Set(profile.apps);
  const rows = (list) => `<div class="app-list">${list.map((a) =>
    `<button type="button" class="app-row" data-app="${a.id}">${appIcon(a)}<span class="app-text"><strong>${escapeHtml(a.name)}</strong><small>${escapeHtml(a.desc)}</small></span>` +
    `${mine.has(a.id) ? `<span class="badge">${icon('i-check')}Connected</span>` : icon('i-chev')}</button>`).join('')}</div>`;
  let html;
  if (q) {
    const hits = APPS.filter((a) => `${a.name} ${a.desc} ${a.tags.join(' ')}`.toLowerCase().includes(q));
    html = hits.length ? `<p class="group-label">Results</p>${rows(hits)}`
      : `<p class="empty">No apps match “${escapeHtml(ui.apps.query.trim())}”. Try another name.</p>`;
  } else {
    const connected = APPS.filter((a) => mine.has(a.id));
    const suggested = APPS.filter((a) => !mine.has(a.id) && a.tags.some((t) => profile.interests.includes(t))).slice(0, 6);
    html = (connected.length ? `<p class="group-label">Connected</p>${rows(connected)}` : '') +
      (suggested.length ? `<p class="group-label">Suggested for you</p>${rows(suggested)}` : '') +
      `<p class="group-label">All apps</p>${rows(APPS)}`;
  }
  $('#apps-results').innerHTML = html;
}

function appDetail(app) {
  const name = escapeHtml(app.name);
  const on = profile.apps.includes(app.id);
  let html = `<button type="button" class="ghost back" data-apps-back>${icon('i-back')}<span>All apps</span></button>` +
    `<div class="detail-top">${appIcon(app, 60)}<div><h3>${name}</h3><p>${escapeHtml(app.desc)}</p></div></div>` +
    `<p class="sheet-h">What Amboola can help with</p><ul class="uses">${app.uses.map((u) => `<li>${escapeHtml(u)}</li>`).join('')}</ul>` +
    `<p class="muted">In this version Amboola can't read your ${name} data yet. It remembers that you use ${name} so it can tailor ideas for you.</p>`;
  if (on) {
    html += `<div class="wait"><strong>Connected</strong><p>Amboola knows you use ${name}.</p></div>` +
      `<div class="detail-actions"><button type="button" class="outline" data-disconnect="${app.id}">Disconnect</button></div>`;
  } else if (ui.apps.waiting) {
    html += `<div class="wait"><strong>Finish signing in to ${name}</strong><p>Sign in on the ${name} page that just opened. If you're already signed in to ${name} on this computer, it will recognize you, so just come back here.</p></div>` +
      `<div class="detail-actions"><button type="button" class="primary" data-confirm="${app.id}">I've signed in</button>` +
      `<a class="outline" href="${escapeHtml(app.url)}" target="_blank" rel="noopener noreferrer">${icon('i-ext')}<span>Open ${name} again</span></a></div>`;
  } else {
    html += `<div class="detail-actions"><a class="primary" href="${escapeHtml(app.url)}" target="_blank" rel="noopener noreferrer" data-continue="${app.id}"><span>Continue to ${name}</span>${icon('i-ext')}</a></div>`;
  }
  return html;
}

function setApp(id, connected) {
  const app = APPS.find((a) => a.id === id);
  profile.apps = profile.apps.filter((x) => x !== id);
  if (connected) profile.apps.push(id);
  saveProfile();
  ui.apps.waiting = false;
  renderApps();
  toast(connected ? `${app.name} connected` : `${app.name} disconnected`);
}

// ---------- Navigation (phones) ----------
const openNav = () => $('#app').classList.add('nav-open');
const closeNav = () => $('#app').classList.remove('nav-open');

async function copyText(text, button) {
  try {
    await navigator.clipboard.writeText(text);
    const label = button.querySelector('span') || button;
    const before = label.textContent;
    label.textContent = 'Copied';
    setTimeout(() => { label.textContent = before; }, 1500);
  } catch {
    toast("Couldn't copy. Select the text and copy it instead.");
  }
}

function bindApp() {
  $('#composer').addEventListener('submit', (e) => {
    e.preventDefault();
    if (ui.busy) ui.busy.controller.abort();
    else send($('#input').value);
  });
  $('#input').addEventListener('input', autoGrow);
  $('#input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      if (!ui.busy) send($('#input').value);
    }
  });
  $('#think').addEventListener('click', () => {
    ui.deep = !ui.deep;
    $('#think').setAttribute('aria-pressed', String(ui.deep));
    toast(ui.deep ? 'Think harder is on' : 'Think harder is off');
  });
  $('#chips').addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (chip) send(chip.textContent);
  });
  for (const b of ['#new-chat', '#new-chat-top']) $(b).addEventListener('click', () => { openChat(null); $('#input').focus(); });
  $('#chat-list').addEventListener('click', (e) => {
    const del = e.target.closest('[data-del]');
    if (del) {
      if (ui.busy?.chatId === del.dataset.del) ui.busy.controller.abort();
      chats = chats.filter((c) => c.id !== del.dataset.del);
      saveChats();
      if (ui.currentId === del.dataset.del) openChat(null);
      else renderChatList();
      toast('Chat deleted');
      return;
    }
    const open = e.target.closest('[data-open]');
    if (open) openChat(open.dataset.open);
  });
  $('#thread').addEventListener('click', (e) => {
    const code = e.target.closest('.copy-code');
    if (code) { copyText(code.closest('.code').querySelector('code').textContent, code); return; }
    const copy = e.target.closest('[data-copy]');
    if (copy) { copyText(currentChat().messages[Number(copy.dataset.copy)].text, copy); return; }
    if (e.target.closest('[data-retry]')) retry();
  });
  $('#nav-open').addEventListener('click', openNav);
  $('#nav-close').addEventListener('click', closeNav);
  $('#scrim').addEventListener('click', closeNav);
  $('#open-apps').addEventListener('click', openApps);
  $('#open-settings').addEventListener('click', openSettings);
  $('#limit-more').addEventListener('click', openSettings);

  for (const m of $$('.modal')) {
    m.addEventListener('click', (e) => {
      if (e.target === m || e.target.closest('[data-close]')) closeModal(m);
    });
  }
  $('#settings-modal').addEventListener('click', (e) => { if (e.target.closest('#sign-out')) signOut(); });
  $('#apps-body').addEventListener('input', (e) => {
    if (e.target.id === 'apps-search') { ui.apps.query = e.target.value; renderAppResults(); }
  });
  $('#apps-body').addEventListener('click', (e) => {
    const row = e.target.closest('[data-app]');
    if (row) { ui.apps.id = row.dataset.app; ui.apps.waiting = false; renderApps(); return; }
    if (e.target.closest('[data-apps-back]')) {
      ui.apps.id = null;
      renderApps();
      $('#apps-search').focus();
      return;
    }
    if (e.target.closest('[data-continue]')) { setTimeout(() => { ui.apps.waiting = true; renderApps(); }, 0); return; }
    const confirm = e.target.closest('[data-confirm]');
    if (confirm) { setApp(confirm.dataset.confirm, true); return; }
    const off = e.target.closest('[data-disconnect]');
    if (off) setApp(off.dataset.disconnect, false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const open = $$('.modal').find((m) => !m.hidden);
    if (open) closeModal(open);
    else closeNav();
  });
}

// ---------- Start ----------
function boot() {
  initSignin();
  initInterests();
  bindApp();
  preloadProviders();
  const id = store.get('session', null);
  profile = id ? store.get('accounts', {})[id] || null : null;
  if (!profile) { show('signin'); return; }
  loadUserData();
  if (profile.onboarded) enterApp();
  else showInterests();
}

boot();
setInterval(renderUsage, 30000);
