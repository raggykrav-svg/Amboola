// Amboola AI: the app in the browser.
// Screens: sign in -> interests -> chat. The chat talks to the brain, which is
// either the Amboola server (server.js, using Claude) or, when the app runs as a
// Claude artifact, Claude directly.

import CONFIG from './config.js';
import { INTERESTS, GREETINGS, CODING_STARTERS, buildSystemPrompt, cleanName, firstName } from './brain.js';
import { APPS, APP_NAMES, appIcon } from './apps.js';
import { HOUR, getUsage, limitFor, addMessage, refundMessage, formatDuration, formatClock } from './usage.js';
import { renderMarkdown, escapeHtml } from './markdown.js';
import { providerReady, preloadProviders, signInWith, PROVIDER_NAMES } from './auth.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const icon = (id) => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 12));
const TIME_ZONE = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return undefined; } })();
const apiUrl = (path) => (CONFIG.apiBase || '').replace(/\/+$/, '') + path;
// Claude's artifact viewer refuses downloads and sharing, so there Save copies instead.
const CAN_DOWNLOAD = !window.claude?.use;
const CAN_SHARE = CAN_DOWNLOAD && (() => {
  try { return Boolean(navigator.canShare?.({ files: [new File([''], 'picture.png', { type: 'image/png' })] })); } catch { return false; }
})();
// How replies are drawn: pictures get Save (or Copy) and, on phones, Share.
const MD = { canDownload: CAN_DOWNLOAD, canShare: CAN_SHARE };
const slug = (text, fallback) => String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || fallback;

// ---------- Models, levels and modes ----------
const MODELS = CONFIG.models;
const LEVELS = CONFIG.levels;
const modelOf = (id) => MODELS.find((m) => m.id === id) || MODELS.find((m) => m.id === CONFIG.defaultModel);
const levelOf = (id) => LEVELS.find((l) => l.id === id) || LEVELS.find((l) => l.id === CONFIG.defaultLevel);
const needsGitHub = (levelId) => levelOf(levelId).needs === 'github';
const LEVEL_ICONS = { fast: 'i-bolt', medium: 'i-gauge', high: 'i-think', megacode: 'i-mega' };
// Inside Claude (as an artifact) the levels become these settings of `sample`.
const ARTIFACT_EFFORT = { fast: 'low', medium: 'medium', high: 'high', megacode: 'high' };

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
let prefs = null; // { model, levels: { [model id]: level id }, mode: 'chat' | 'coding' }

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
  loadPrefs();
}
function saveChats() {
  chats.sort((a, b) => b.updatedAt - a.updatedAt);
  if (chats.length > 60) chats.length = 60;
  store.set(`chats:${profile.id}`, chats);
}
function saveLocalUsage() { store.set(`usage:${profile.id}`, localUsage); }

function loadPrefs() {
  const saved = store.get(`prefs:${profile.id}`, null) || {};
  const levels = {};
  for (const m of MODELS) levels[m.id] = LEVELS.some((l) => l.id === saved.levels?.[m.id]) ? saved.levels[m.id] : CONFIG.defaultLevel;
  prefs = {
    model: MODELS.some((m) => m.id === saved.model) ? saved.model : CONFIG.defaultModel,
    levels,
    mode: saved.mode === 'coding' ? 'coding' : 'chat',
  };
}
function savePrefs() { store.set(`prefs:${profile.id}`, prefs); }
const hasGitHub = () => Boolean(profile?.apps.includes('github'));
// The level a model answers with. MEGAcode works only while GitHub is connected.
const levelFor = (modelId) => (needsGitHub(prefs.levels[modelId]) && !hasGitHub() ? 'high' : levelOf(prefs.levels[modelId]).id);
const choice = () => ({ model: prefs.model, level: levelFor(prefs.model), mode: prefs.mode });
// Coding mode and MEGAcode count toward the coding limit for chats answering at once.
const isCoding = (c) => c.mode === 'coding' || c.level === 'megacode';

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
  running: new Map(), // chat id → { controller, coding }: replies still arriving, up to 10 at once
  pending: null, // sign-in waiting for a name
  apps: { id: null, waiting: false, query: '' },
  menu: { view: 'models', model: null, timer: 0 }, // the model button's menu
  wantMega: null, // { model, level } to switch on once GitHub is connected
  runCode: '', // the page shown in the Run preview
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
  toast.timer = setTimeout(() => { t.hidden = true; }, Math.min(7000, Math.max(2600, text.length * 55)));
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
  for (const r of ui.running.values()) r.controller.abort();
  ui.running.clear();
  closeMenu(false);
  stopRun();
  store.remove('session');
  profile = null;
  prefs = null;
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
  renderMode();
  renderModelButton();
  openChat(null);
  refreshServerUsage();
}

function makeTitle(text) {
  const line = text.split('\n').find((l) => l.trim()) || 'New chat';
  const clean = line.trim().replace(/\s+/g, ' ');
  return clean.length > 46 ? clean.slice(0, 45).trimEnd() + '…' : clean;
}

function starters() {
  if (prefs.mode === 'coding') return CODING_STARTERS;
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
  closeMenu(false);
  if (!chat) {
    $('#greeting').textContent = pick(GREETINGS).replace('NAME', firstName(profile.name));
    renderChips();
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
  syncComposer();
  closeNav();
}

function renderChips() {
  $('#chips').innerHTML = starters().map((s) => `<button type="button" class="chip">${escapeHtml(s)}</button>`).join('');
  $('#welcome-sub').hidden = prefs.mode !== 'coding';
}

function renderChatList() {
  const list = [...chats].sort((a, b) => b.updatedAt - a.updatedAt);
  $('#chat-list').innerHTML = list.length
    ? list.map((c) => {
      const working = ui.running.has(c.id);
      return `<li><button type="button" class="chat-item${c.id === ui.currentId ? ' active' : ''}" data-open="${escapeHtml(c.id)}">` +
        `${working ? '<span class="live-dot" aria-hidden="true"></span>' : ''}${escapeHtml(c.title)}${working ? '<span class="sr">, answering</span>' : ''}</button>` +
        `<button type="button" class="chat-del" data-del="${escapeHtml(c.id)}" aria-label="Delete chat">${icon('i-trash')}</button></li>`;
    }).join('')
    : '<li class="chat-empty">No chats yet</li>';
  // How many chats are answering, and a dot on the phone's menu button for the ones you can't see.
  $('#chats-label').textContent = ui.running.size ? `Chats · ${ui.running.size} answering` : 'Chats';
  $('#app').classList.toggle('bg-working', [...ui.running.keys()].some((id) => id !== ui.currentId));
}

const hostOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; } };

const DOTS = '<span class="dots"><i></i><i></i><i></i></span>';
// "4:07": minutes and seconds.
const clock = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const elapsedHtml = (since) => `<span class="elapsed" data-since="${since}">${clock(Date.now() - since)}</span>`;

function replyTag(m) {
  if (!m.model || !m.level) return '';
  const parts = [modelOf(m.model).name, levelOf(m.level).name];
  if (m.mode === 'coding' && m.level !== 'megacode') parts.push('Coding');
  if (m.level === 'megacode' && m.tookMs > 0) parts.push(`took ${clock(m.tookMs)}`);
  return `<span class="reply-tag">${escapeHtml(parts.join(' · '))}</span>`;
}

function aiInner(chat, m, i) {
  const last = i === chat.messages.length - 1;
  const live = Boolean(last && ui.running.has(chat.id));
  if (m.status === 'notice') return `<div class="notice-box md">${renderMarkdown(m.text, MD)}</div>`;
  const mega = m.level === 'megacode';
  const since = Number(m.startedAt) || Date.now();
  if (live && !m.text) {
    if (!mega) return `<div class="thinking">${DOTS}<span>${escapeHtml(m.activity || 'Thinking')}</span></div>`;
    return `<div class="thinking">${DOTS}<span>${escapeHtml(m.activity || 'MEGAcode is planning your build')} · ${elapsedHtml(since)}</span></div>` +
      '<p class="note">MEGAcode can take about 10 minutes. Keep this tab open while it builds; you can use other chats meanwhile.</p>';
  }
  let html = m.text ? `<div class="md">${renderMarkdown(m.text, MD)}</div>` : '';
  if (live && mega) html += `<div class="thinking building">${DOTS}<span>MEGAcode is building · ${elapsedHtml(since)}</span></div>`;
  if (m.refused) html += '<p class="note">Amboola can\'t help with that one. Try asking another way.</p>';
  if (m.cut) html += '<p class="note">This reply was cut off. Ask Amboola to keep going.</p>';
  if (m.status === 'stopped') html += '<p class="note">Stopped.</p>';
  if (m.status === 'error') {
    const connect = m.errorCode === 'needs_github' && !hasGitHub()
      ? ' <button type="button" class="link-btn" data-connect="github">Connect GitHub</button>' : '';
    html += `<div class="error-box">${escapeHtml(m.error || 'Something went wrong.')}${connect}</div>`;
  }
  const sources = (m.sources || []).filter((s) => /^https:\/\//.test(s.url)).slice(0, 6);
  if (sources.length) {
    html += `<div class="sources">${sources.map((s) =>
      `<a class="source" href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.title || hostOf(s.url))}</a>`).join('')}</div>`;
  }
  if (!live) {
    const acts = [];
    if (m.text) acts.push(`<button type="button" class="act" data-copy="${i}">${icon('i-copy')}<span>Copy</span></button>`);
    if (last) acts.push(`<button type="button" class="act" data-retry="${i}">${icon('i-retry')}<span>${m.status === 'error' ? 'Try again' : 'Retry'}</span></button>`);
    const tag = replyTag(m);
    if (acts.length || tag) html += `<div class="actions">${acts.join('')}${tag}</div>`;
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

// Replaces el's HTML, but keeps the pictures that didn't change, so they don't
// flicker while the rest of a reply streams in.
function swapHtml(el, html) {
  const old = new Map($$('.pic img', el).map((img) => [img.getAttribute('src'), img]));
  el.innerHTML = html;
  for (const img of $$('.pic img', el)) {
    const keep = old.get(img.getAttribute('src'));
    if (!keep) continue;
    img.replaceWith(keep);
    if (keep.dataset.broken) keep.closest('.pic').classList.add('broken');
  }
}

let paintFrame = 0;
function paintLast(chat) {
  if (chat.id !== ui.currentId) return;
  const i = chat.messages.length - 1;
  const body = $(`#thread .msg.ai[data-i="${i}"] .ai-body`);
  const stick = nearBottom();
  if (body) swapHtml(body, aiInner(chat, chat.messages[i], i));
  else renderThread();
  if (stick) scrollToBottom();
}
// Repaints the open chat's reply once per frame. Replies in other chats keep
// arriving in the background and show when their chat is opened.
function paintSoon(chat) {
  if (chat.id !== ui.currentId || paintFrame) return;
  paintFrame = requestAnimationFrame(() => {
    paintFrame = 0;
    const open = currentChat();
    if (open) paintLast(open);
  });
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
  if (!text || !profile || ui.running.has(ui.currentId) || !canStart() || !canAfford()) return;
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

// Up to 10 chats can answer at the same time, and 5 of them can be coding
// (CONFIG.parallel). Says so and returns false when one more would be too many.
function canStart() {
  const most = CONFIG.parallel;
  if (ui.running.size >= most.chats) {
    toast(`${most.chats} chats are already answering at the same time, and that's the most. Wait for one to finish, or stop one.`);
    return false;
  }
  const coding = [...ui.running.values()].filter((r) => r.coding).length;
  if (isCoding(choice()) && coding >= most.coding) {
    toast(`${most.coding} coding chats are already building at the same time, and that's the most. Wait for one to finish, or stop one.`);
    return false;
  }
  return true;
}

// True when the usage limits leave room for one message at the chosen level
// (MEGAcode counts as 5). Otherwise says why and returns false.
function canAfford() {
  const level = levelOf(choice().level);
  const usage = usageNow();
  const which = limitFor(usage, level.cost);
  if (!which) return true;
  renderUsage();
  if (usage.blockedBy) toast(limitSentence(usage));
  else {
    const w = which === 'weekly' ? usage.weekly : usage.session;
    const wait = w.resetsAt ? `, or wait until it resets ${resetPhrase(w.resetsAt)}` : '';
    toast(`${level.name} uses ${level.cost} messages, and you have ${w.remaining} left in your ${limitName(which)}. Pick another level${wait}.`);
  }
  return false;
}

async function ask(chat) {
  const c = choice();
  const owner = profile;
  const reply = { role: 'assistant', text: '', status: 'thinking', ...c, startedAt: Date.now() };
  chat.messages.push(reply);
  chat.updatedAt = Date.now();
  // Running first, so the new reply is drawn as "Thinking", never as a finished reply.
  const controller = new AbortController();
  ui.running.set(chat.id, { controller, coding: isCoding(c) });
  saveChats();
  renderChatList();
  renderThread();
  scrollToBottom();
  syncComposer();
  const history = historyFor(chat);
  try {
    const b = await brain;
    if (b.kind === 'server') await askServer(history, chat, reply, controller.signal, c);
    else if (b.kind === 'artifact') await askArtifact(b.sample, history, chat, reply, controller.signal, c);
    else { reply.status = 'notice'; reply.text = NO_BRAIN; }
    if (reply.status === 'thinking' || reply.status === 'streaming') reply.status = 'done';
  } catch (err) {
    if (controller.signal.aborted) reply.status = 'stopped';
    else {
      reply.status = 'error';
      reply.error = describeError(err);
      if (err?.code === 'needs_github') reply.errorCode = 'needs_github';
    }
  } finally {
    delete reply.activity;
    reply.tookMs = Date.now() - reply.startedAt;
    if (ui.running.get(chat.id)?.controller === controller) ui.running.delete(chat.id);
    if (profile === owner) { // not signed out meanwhile
      chat.updatedAt = Date.now();
      saveChats();
      renderChatList();
      paintLast(chat);
      renderUsage();
      if (chat.id !== ui.currentId && chats.includes(chat)) finishedElsewhere(chat, reply);
    }
  }
}

// A chat you're not looking at finished: say so, and mark the tab if it's hidden.
let unseen = 0;
const PAGE_TITLE = document.title;
function finishedElsewhere(chat, reply) {
  if (reply.status === 'done') toast(`Answer ready in “${chat.title}”`);
  else if (reply.status === 'error') toast(`Something went wrong in “${chat.title}”`);
  else return;
  if (document.hidden) document.title = `(${++unseen}) ${PAGE_TITLE}`;
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && unseen) { unseen = 0; document.title = PAGE_TITLE; }
});

function retry() {
  const chat = currentChat();
  if (!chat || ui.running.has(chat.id)) return;
  const last = chat.messages[chat.messages.length - 1];
  if (last?.role !== 'assistant' || !canStart() || !canAfford()) return;
  chat.messages.pop();
  ask(chat);
}

function describeError(err) {
  if (err?.code === 'limit') {
    const u = usageNow();
    return u.blockedBy ? limitSentence(u) : String(err.message || 'Usage limit reached.');
  }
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

// Reads server-sent events from a response body and hands each one to onEvent.
async function readEvents(body, onEvent) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return;
    buffer += decoder.decode(value, { stream: true });
    let cut;
    while ((cut = buffer.indexOf('\n\n')) !== -1) {
      const raw = buffer.slice(0, cut);
      buffer = buffer.slice(cut + 2);
      for (const line of raw.split('\n')) if (line.startsWith('data:')) onEvent(JSON.parse(line.slice(5)));
    }
  }
}

// The live channel: one connection (GET /api/live) carries the replies of every
// chat at once, each event tagged with its job id. Browsers open at most six
// connections to a server over HTTP/1.1, so one per chat would stall the seventh.
const live = { id: '', ready: null, controller: null, jobs: new Map(), idle: 0 };
const jobId = () => uid().replace(/[^\w-]/g, '');

function openLive() {
  clearTimeout(live.idle);
  if (live.ready) return live.ready;
  const id = jobId();
  const controller = new AbortController();
  Object.assign(live, { id, controller });
  live.ready = new Promise((resolve, reject) => {
    let opened = false;
    (async () => {
      try {
        const res = await fetch(apiUrl(`/api/live?channel=${id}`), { signal: controller.signal, cache: 'no-store' });
        if (!res.ok || !res.body) throw new Error(`Amboola's server answered with an error (${res.status}).`);
        await readEvents(res.body, (evt) => {
          if (evt.type === 'ready') { opened = true; resolve(id); } else live.jobs.get(evt.job)?.(evt);
        });
        throw new Error("Lost the connection to Amboola's server. Try again.");
      } catch (err) {
        if (!opened) reject(err);
        dropLive(controller, err);
      }
    })();
  });
  return live.ready;
}

// Closes the channel. Replies still arriving on it fail with err.
function dropLive(controller, err) {
  if (live.controller !== controller) return; // an older channel, already replaced
  controller.abort();
  const handlers = [...live.jobs.values()];
  Object.assign(live, { id: '', ready: null, controller: null, jobs: new Map() });
  for (const handle of handlers) handle({ type: 'lost', message: describeError(err) });
}
// With nothing arriving, the channel closes after half a minute and reopens when needed.
function closeLiveSoon() {
  clearTimeout(live.idle);
  live.idle = setTimeout(() => { if (!live.jobs.size && live.controller) dropLive(live.controller, new Error('idle')); }, 30000);
}

function serverError(status, info) {
  if (info.usage) serverUsage = info.usage;
  if (status === 429) return Object.assign(new Error(info.message || 'Usage limit reached.'), { code: info.code || 'limit' });
  if (status === 403) return Object.assign(new Error(info.message || "Amboola's server said no."), { code: info.code });
  return new Error(info.message || `Amboola's server answered with an error (${status}).`);
}

// The Amboola server streams events: text, status, sources, usage, refusal, done, error.
async function askServer(history, chat, reply, signal, c) {
  const body = {
    messages: history,
    model: c.model,
    level: c.level,
    mode: c.mode,
    timeZone: TIME_ZONE,
    user: { id: profile.id, name: profile.name, provider: profile.provider, demo: profile.demo, interests: profile.interests, apps: profile.apps },
  };
  const post = (extra, opts = {}) => fetch(apiUrl('/api/chat'), {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, ...extra }), ...opts,
  });
  let channel = '';
  try { channel = await openLive(); } catch { /* no live channel: this reply gets its own connection */ }
  if (channel) {
    const job = jobId();
    let settle;
    const finished = new Promise((resolve, reject) => { settle = { resolve, reject }; });
    finished.catch(() => {}); // awaited below; this only keeps an early failure from being reported twice
    live.jobs.set(job, (evt) => {
      if (evt.type === 'lost') { settle.reject(new Error(evt.message)); return; }
      try { onServerEvent(evt, chat, reply); } catch (e) { settle.reject(e); return; }
      if (evt.type === 'done') settle.resolve();
    });
    try {
      // Not tied to the Stop button: the server answers at once, and Stop then sends /api/stop.
      const res = await post({ channel, job });
      if (res.status === 202) {
        const stop = () => {
          fetch(apiUrl('/api/stop'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ channel, job }) }).catch(() => {});
          settle.reject(new DOMException('Stopped', 'AbortError'));
        };
        if (signal.aborted) stop();
        else signal.addEventListener('abort', stop, { once: true });
        await finished;
        return;
      }
      const info = await res.json().catch(() => ({}));
      if (!(res.status === 409 && info.code === 'no_channel')) throw serverError(res.status, info);
      // The server lost the channel (it restarted, say): this reply gets its own connection.
    } finally {
      live.jobs.delete(job);
      if (!live.jobs.size) closeLiveSoon();
    }
  }
  const res = await post({}, { signal });
  if (!res.ok || !res.body) throw serverError(res.status, await res.json().catch(() => ({})));
  await readEvents(res.body, (evt) => onServerEvent(evt, chat, reply));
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
async function askArtifact(sample, history, chat, reply, signal, c) {
  const { core, coding, context } = buildSystemPrompt(brainProfile(), { webSearch: false, ...c, timeZone: TIME_ZONE });
  const input = [
    { role: 'user', content: `${[core, coding, context].filter(Boolean).join('\n\n')}\n\nYour conversation with this person starts with the next message. Reply as Amboola.` },
    { role: 'assistant', content: 'Understood.' },
    ...history,
  ];
  const cost = levelOf(c.level).cost;
  localUsage = addMessage(localUsage, CONFIG.limits, Date.now(), cost);
  saveLocalUsage();
  renderUsage();
  try {
    const result = await sample(input, {
      signal,
      cache: false,
      modelTier: c.model === '2.1' ? 'quick' : 'complex',
      effort: ARTIFACT_EFFORT[c.level] || 'medium',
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
    if (!signal.aborted && !reply.text) { localUsage = refundMessage(localUsage, cost); saveLocalUsage(); }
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
  const busy = ui.running.has(ui.currentId);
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
  if (m.id === 'run-modal') stopRun();
  if (m.id === 'pic-modal') $('#pic-big').removeAttribute('src');
  if (m.id === 'apps-modal') ui.wantMega = null;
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

// ---------- The model button ----------
// One click on a model picks it. A double-click shows its levels: Fast, Medium,
// High and MEGAcode. (The level button on each model does the same with one tap.)
function renderModelButton() {
  const c = choice();
  const m = modelOf(c.model);
  const l = levelOf(c.level);
  $('#model-btn').innerHTML = `${icon('mark')}<span class="model-name"><span class="wide-only">Amboola </span>${escapeHtml(m.id)}</span>` +
    `<span class="model-level${l.id === 'megacode' ? ' mega' : ''}">${escapeHtml(l.name)}</span>${icon('i-down')}`;
  $('#model-btn').setAttribute('aria-label', `Model: ${m.name}, ${l.name}. Change model`);
}

function modelRow(m, c) {
  const on = m.id === c.model;
  const l = levelOf(levelFor(m.id));
  return `<div class="menu-item"><button type="button" class="menu-row${on ? ' on' : ''}" data-model="${m.id}" aria-pressed="${on}">` +
    `<span class="model-badge">${escapeHtml(m.id)}</span>` +
    `<span class="menu-text"><strong>${escapeHtml(m.name)}</strong><small>${escapeHtml(m.blurb)}</small></span></button>` +
    `<button type="button" class="level-pill${l.id === 'megacode' ? ' mega' : ''}" data-levels="${m.id}" aria-label="${escapeHtml(m.name)} levels, now ${escapeHtml(l.name)}">` +
    `${escapeHtml(l.name)}${icon('i-chev')}</button></div>`;
}

function levelRow(m, l, current) {
  const locked = l.needs === 'github' && !hasGitHub();
  const on = l.id === current;
  let tags = '';
  if (l.needs === 'github') tags += locked ? `<span class="tag lock">${icon('i-lock')}Needs GitHub</span>` : `<span class="tag ok">${icon('i-check')}GitHub connected</span>`;
  if (l.cost > 1) tags += `<span class="tag">Counts as ${l.cost} messages</span>`;
  return `<button type="button" class="menu-row level${on ? ' on' : ''}${locked ? ' locked' : ''}${l.id === 'megacode' ? ' mega' : ''}" data-level="${l.id}" data-for="${m.id}" aria-pressed="${on}">` +
    `<span class="level-icon">${icon(LEVEL_ICONS[l.id] || 'i-gauge')}</span>` +
    `<span class="menu-text"><strong>${escapeHtml(l.name)}</strong><small>${escapeHtml(l.blurb)}</small>${tags ? `<span class="tags">${tags}</span>` : ''}</span>` +
    `${on ? `<span class="menu-check">${icon('i-check')}</span>` : ''}</button>`;
}

function renderModelMenu() {
  const menu = $('#model-menu');
  if (ui.menu.view === 'levels') {
    const m = modelOf(ui.menu.model);
    menu.innerHTML = `<div class="menu-head"><button type="button" class="icon-btn" data-menu-back aria-label="Back to models">${icon('i-back')}</button>` +
      `<div><strong>${escapeHtml(m.name)}</strong><small>Pick a level</small></div></div>` +
      `<div class="menu-list">${LEVELS.map((l) => levelRow(m, l, levelFor(m.id))).join('')}</div>`;
  } else {
    const c = choice();
    menu.innerHTML = `<p class="menu-title">Models</p><div class="menu-list">${MODELS.map((m) => modelRow(m, c)).join('')}</div>` +
      '<p class="menu-tip">Double-click a model to see its levels.</p>';
  }
}

function openMenu() {
  ui.menu.view = 'models';
  ui.menu.model = null;
  renderModelMenu();
  $('#model-menu').hidden = false;
  $('#model-btn').setAttribute('aria-expanded', 'true');
  placeMenu();
  focusMenu();
}
function focusMenu() {
  const menu = $('#model-menu');
  (menu.querySelector('.menu-row.on') || menu.querySelector('button'))?.focus({ preventScroll: true });
}
function closeMenu(refocus) {
  clearTimeout(ui.menu.timer);
  const menu = $('#model-menu');
  if (menu.hidden) return;
  menu.hidden = true;
  $('#model-btn').setAttribute('aria-expanded', 'false');
  if (refocus) $('#model-btn').focus();
}
// The menu opens above the model button, or below it when there is more room there.
// On phones it is a sheet along the bottom of the screen (see app.css).
const PHONE = matchMedia('(max-width: 600px)');
function placeMenu() {
  const menu = $('#model-menu');
  if (menu.hidden) return;
  if (PHONE.matches) { menu.removeAttribute('style'); return; }
  const r = $('#model-btn').getBoundingClientRect();
  const width = Math.min(380, innerWidth - 16);
  menu.style.width = `${width}px`;
  menu.style.left = `${Math.max(8, Math.min(r.left, innerWidth - width - 8))}px`;
  menu.style.maxHeight = 'none';
  const h = menu.offsetHeight;
  const above = r.top - 16;
  const below = innerHeight - r.bottom - 16;
  const up = h <= above || above >= below;
  const height = Math.min(h, up ? above : below);
  menu.style.maxHeight = `${height}px`;
  menu.style.top = `${up ? r.top - 8 - height : r.bottom + 8}px`;
}

function modelClick(row, clicks) {
  clearTimeout(ui.menu.timer);
  const id = row.dataset.model;
  if (clicks >= 2) { showLevels(id); return; }
  for (const r of $$('#model-menu [data-model]')) {
    r.classList.toggle('on', r === row);
    r.setAttribute('aria-pressed', String(r === row));
  }
  if (clicks === 0) { pickModel(id); return; } // from the keyboard: no double-click to wait for
  ui.menu.timer = setTimeout(() => pickModel(id), 300);
}
function pickModel(id) {
  prefs.model = id;
  savePrefs();
  renderModelButton();
  closeMenu(true);
}
function showLevels(id) {
  clearTimeout(ui.menu.timer);
  ui.menu.view = 'levels';
  ui.menu.model = id;
  renderModelMenu();
  placeMenu();
  focusMenu();
}
function pickLevel(modelId, levelId) {
  const l = levelOf(levelId);
  if (needsGitHub(l.id) && !hasGitHub()) {
    closeMenu(false);
    openApps('github');
    ui.wantMega = { model: modelId, level: l.id };
    toast(`Connect GitHub to unlock ${l.name}`);
    return;
  }
  prefs.model = modelId;
  prefs.levels[modelId] = l.id;
  savePrefs();
  renderModelButton();
  closeMenu(true);
  if (l.cost > 1) toast(`${l.name} is on. It can take about 10 minutes and counts as ${l.cost} messages.`);
}

// ---------- Chat and Coding mode ----------
function setMode(mode) {
  closeNav();
  if (prefs.mode === mode) return;
  prefs.mode = mode;
  savePrefs();
  renderMode();
  if (!currentChat()) renderChips();
  toast(mode === 'coding' ? 'Coding mode is on' : 'Chat mode is on');
}
function renderMode() {
  const coding = prefs.mode === 'coding';
  for (const b of $$('[data-mode]')) b.setAttribute('aria-pressed', String(b.dataset.mode === prefs.mode));
  $('#input').placeholder = coding ? 'Describe the app or game you want to build' : 'Ask Amboola anything';
  $('#mode-chip').hidden = !coding;
  $('#app').classList.toggle('coding', coding);
}

// ---------- Run ----------
// A web page from a reply runs in a sandboxed frame with a blank origin of its own,
// so its code can't reach this page, its saved chats or its accounts. Storage the
// page expects is kept in memory instead, so games that save scores still start.
const RUN_SHIM = '<script>(()=>{const mem=()=>{const m=new Map();return{get length(){return m.size},' +
  'key:(i)=>[...m.keys()][i]??null,getItem:(k)=>(m.has(String(k))?m.get(String(k)):null),' +
  'setItem:(k,v)=>{m.set(String(k),String(v))},removeItem:(k)=>{m.delete(String(k))},clear:()=>m.clear()}};' +
  "for(const n of['localStorage','sessionStorage']){try{window[n].length}catch{try{Object.defineProperty(window,n,{value:mem(),configurable:true})}catch{}}}" +
  "try{document.cookie}catch{try{Object.defineProperty(document,'cookie',{get:()=>'',set:()=>{},configurable:true})}catch{}}})();</script>";

function runDoc(code) {
  const after = (re) => {
    const at = code.search(re);
    if (at < 0) return null;
    const end = code.indexOf('>', at) + 1;
    return code.slice(0, end) + RUN_SHIM + code.slice(end);
  };
  return after(/<head[\s>]/i) ?? after(/<html[\s>]/i) ?? after(/<!doctype[\s>]/i) ?? RUN_SHIM + code;
}
const runTitle = () => (ui.runCode.match(/<title[^>]*>([^<]{1,80})<\/title>/i)?.[1] || '').trim();

function openRun(code) {
  ui.runCode = code;
  $('#run-heading').textContent = runTitle() || 'Preview';
  openModal('run-modal');
  startRun();
}
function startRun() {
  const frame = $('#run-frame');
  frame.removeAttribute('srcdoc');
  frame.srcdoc = runDoc(ui.runCode);
}
function stopRun() {
  $('#run-frame').removeAttribute('srcdoc');
}
async function runFullscreen() {
  const frame = $('#run-frame');
  try {
    if (frame.requestFullscreen) await frame.requestFullscreen();
    else if (frame.webkitRequestFullscreen) frame.webkitRequestFullscreen();
    else throw new Error('no full screen');
    frame.focus();
  } catch {
    toast("Full screen isn't available here.");
  }
}
// Saves a file. octet-stream makes the browser save it instead of opening it on this site.
function downloadBlob(blob, name) {
  const url = URL.createObjectURL(new Blob([blob], { type: 'application/octet-stream' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

// In Claude's artifact viewer downloads are refused, so there the button copies the code.
async function downloadRun() {
  const name = `${slug(runTitle(), 'amboola-app')}.html`;
  if (!CAN_DOWNLOAD) {
    try {
      await navigator.clipboard.writeText(ui.runCode);
      toast(`Code copied. Paste it into a file called ${name} to keep it.`);
    } catch {
      toast("Couldn't copy here. Use the Copy button on the code.");
    }
    return;
  }
  try {
    downloadBlob(new Blob([ui.runCode]), name);
    toast(`Saved ${name}`);
  } catch {
    toast("Couldn't download here. Copy the code instead.");
  }
}

// ---------- Pictures ----------
// Amboola draws pictures as SVG, and markdown.js shows each one as an <img>.
const svgOf = (img) => decodeURIComponent(img.getAttribute('src').replace(/^[^,]*,/, ''));
const pictureName = (img) => `${slug(img.alt, 'amboola-picture')}.png`;

// The picture as a PNG, 2048 pixels on its longest side. Kept, so a second Share is instant.
const pngs = new Map();
async function pictureBlob(img) {
  const src = img.getAttribute('src');
  if (pngs.has(src)) return pngs.get(src);
  const pic = new Image();
  pic.src = src;
  await pic.decode();
  const w = pic.naturalWidth || 1024;
  const h = pic.naturalHeight || 1024;
  const scale = 2048 / Math.max(w, h);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  canvas.getContext('2d').drawImage(pic, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('no PNG'))), 'image/png'));
  if (pngs.size >= 12) pngs.delete(pngs.keys().next().value);
  pngs.set(src, blob);
  return blob;
}

async function savePicture(img) {
  const name = pictureName(img);
  if (!CAN_DOWNLOAD) {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': pictureBlob(img) })]);
      toast('Picture copied. Paste it into a message or a document.');
    } catch {
      toast('Press and hold the picture, or right-click it, to save it.');
    }
    return;
  }
  try {
    downloadBlob(await pictureBlob(img), name);
    toast(`Saved ${name}`);
  } catch {
    // A browser that can't turn this drawing into a PNG still saves the drawing itself.
    const svgName = name.replace(/\.png$/, '.svg');
    downloadBlob(new Blob([svgOf(img)]), svgName);
    toast(`Saved ${svgName}`);
  }
}

// Sends the picture with the phone's share sheet (Messages, WhatsApp, Mail...).
async function sharePicture(img) {
  try {
    const file = new File([await pictureBlob(img)], pictureName(img), { type: 'image/png' });
    await navigator.share({ files: [file], title: img.alt });
  } catch (err) {
    if (err?.name === 'AbortError') return; // closed the share sheet
    toast(err?.name === 'NotAllowedError' ? 'Tap Share again to send the picture.' : "Couldn't share the picture here. Save it instead.");
  }
}

function openPicture(img) {
  const big = $('#pic-big');
  big.src = img.getAttribute('src');
  big.alt = img.alt;
  $('#pic-heading').textContent = img.alt || 'Picture';
  openModal('pic-modal');
}

// ---------- Connect apps ----------
function openApps(appId = null) {
  ui.apps = { id: APPS.some((a) => a.id === appId) ? appId : null, waiting: false, query: '' };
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
  let note = connected ? `${app.name} connected` : `${app.name} disconnected`;
  if (id === 'github') {
    if (connected && ui.wantMega) {
      prefs.model = ui.wantMega.model;
      prefs.levels[ui.wantMega.model] = ui.wantMega.level;
      savePrefs();
      note = `GitHub connected. ${levelOf(ui.wantMega.level).name} is on.`;
    } else if (connected) {
      note = 'GitHub connected. MEGAcode is unlocked.';
    } else if (MODELS.some((m) => needsGitHub(prefs.levels[m.id]))) {
      for (const m of MODELS) if (needsGitHub(prefs.levels[m.id])) prefs.levels[m.id] = 'high';
      savePrefs();
      note = 'GitHub disconnected, so MEGAcode is off.';
    }
    ui.wantMega = null;
    renderModelButton();
  }
  toast(note);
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
    const run = ui.running.get(ui.currentId);
    if (run) run.controller.abort();
    else send($('#input').value);
  });
  $('#input').addEventListener('input', autoGrow);
  $('#input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      if (!ui.running.has(ui.currentId)) send($('#input').value);
    }
  });
  $('#model-btn').addEventListener('click', () => {
    if ($('#model-menu').hidden) openMenu();
    else closeMenu(true);
  });
  $('#model-menu').addEventListener('click', (e) => {
    if (e.target.closest('[data-menu-back]')) {
      ui.menu.view = 'models';
      renderModelMenu();
      placeMenu();
      focusMenu();
      return;
    }
    const pill = e.target.closest('[data-levels]');
    if (pill) { showLevels(pill.dataset.levels); return; }
    const row = e.target.closest('[data-model]');
    if (row) { modelClick(row, e.detail); return; }
    const level = e.target.closest('[data-level]');
    if (level) pickLevel(level.dataset.for, level.dataset.level);
  });
  $('#model-menu').addEventListener('dblclick', (e) => {
    const row = e.target.closest('[data-model]');
    if (row) showLevels(row.dataset.model);
  });
  $('#model-menu').addEventListener('focusout', (e) => {
    const to = e.relatedTarget;
    if (to && !$('#model-menu').contains(to) && to !== $('#model-btn')) closeMenu(false);
  });
  document.addEventListener('pointerdown', (e) => {
    if (!$('#model-menu').hidden && !e.target.closest('#model-menu, #model-btn')) closeMenu(false);
  });
  addEventListener('resize', placeMenu);
  $('#scroller').addEventListener('scroll', placeMenu, { passive: true });
  for (const b of $$('[data-mode]')) b.addEventListener('click', () => setMode(b.dataset.mode));
  $('#mode-chip').addEventListener('click', () => setMode('chat'));
  $('#run-restart').addEventListener('click', startRun);
  $('#run-full').addEventListener('click', runFullscreen);
  $('#run-download').addEventListener('click', downloadRun);
  $('#pic-save').addEventListener('click', () => savePicture($('#pic-big')));
  $('#pic-share').addEventListener('click', () => sharePicture($('#pic-big')));
  $('#pic-share').hidden = !CAN_SHARE;
  if (!CAN_DOWNLOAD) {
    const copyInstead = (b, label) => {
      b.innerHTML = '<svg><use href="#i-copy"/></svg>';
      b.title = label;
      b.setAttribute('aria-label', label);
    };
    copyInstead($('#run-download'), 'Copy the code');
    copyInstead($('#pic-save'), 'Copy the picture');
  }
  // A picture with a mistake in its drawing can't be shown: say so instead.
  $('#thread').addEventListener('error', (e) => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement) || !img.closest('.pic')) return;
    img.dataset.broken = '1';
    img.closest('.pic').classList.add('broken');
  }, true);
  // Put the keyboard in the game once it has loaded, so arrow keys work right away.
  $('#run-frame').addEventListener('load', () => {
    if (!$('#run-modal').hidden && $('#run-frame').hasAttribute('srcdoc')) $('#run-frame').focus();
  });
  $('#chips').addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (chip) send(chip.textContent);
  });
  for (const b of ['#new-chat', '#new-chat-top']) $(b).addEventListener('click', () => { openChat(null); $('#input').focus(); });
  $('#chat-list').addEventListener('click', (e) => {
    const del = e.target.closest('[data-del]');
    if (del) {
      ui.running.get(del.dataset.del)?.controller.abort();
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
    const pic = e.target.closest('.pic:not(.drawing)');
    if (pic) {
      const img = pic.querySelector('img');
      if (e.target.closest('.pic-open')) { openPicture(img); return; }
      if (e.target.closest('.pic-save')) { savePicture(img); return; }
      if (e.target.closest('.pic-share')) { sharePicture(img); return; }
      const toggle = e.target.closest('.pic-code');
      if (toggle) {
        const box = pic.querySelector('.code');
        box.hidden = !box.hidden;
        toggle.setAttribute('aria-expanded', String(!box.hidden));
        return;
      }
    }
    const code = e.target.closest('.copy-code');
    if (code) { copyText(code.closest('.code').querySelector('code').textContent, code); return; }
    const run = e.target.closest('.run-code');
    if (run) { openRun(run.closest('.code').querySelector('code').textContent); return; }
    if (e.target.closest('[data-connect]')) {
      openApps('github');
      ui.wantMega = { model: prefs.model, level: 'megacode' };
      return;
    }
    const copy = e.target.closest('[data-copy]');
    if (copy) { copyText(currentChat().messages[Number(copy.dataset.copy)].text, copy); return; }
    if (e.target.closest('[data-retry]')) retry();
  });
  $('#nav-open').addEventListener('click', openNav);
  $('#nav-close').addEventListener('click', closeNav);
  $('#scrim').addEventListener('click', closeNav);
  $('#open-apps').addEventListener('click', () => openApps());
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
    if (!$('#model-menu').hidden) { closeMenu(true); return; }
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
// The MEGAcode timer on a reply that is still being built.
setInterval(() => {
  for (const el of $$('.elapsed[data-since]')) el.textContent = clock(Date.now() - Number(el.dataset.since));
}, 1000);
