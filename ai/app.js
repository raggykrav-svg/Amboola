// Amboola AI: the app in the browser.
// Screens: sign in -> interests -> chat. The chat talks to the brain, which is
// either the Amboola server (server.js, using Claude) or, when the app runs as a
// Claude artifact, Claude directly.

import CONFIG from './config.js';
import { INTERESTS, greetingFor, CODING_STARTERS, buildSystemPrompt, cleanName, firstName } from './brain.js';
import { APPS, APP_NAMES, KINDS, appIcon, deviceFrom } from './apps.js';
import { HOUR, getUsage, limitFor, addMessage, refundMessage, formatDuration, formatClock } from './usage.js';
import { renderMarkdown, escapeHtml, plural, NOT_APPLIED } from './markdown.js';
import { programHistory, failedChanges, programTitle, parseTest } from './program.js';
import { guardLoops } from './loopguard.js';
import { prepare3d, filesFor, wants3d, withImports, fileName } from './kit3d/imports.js';
import { AUTO, pickInput, quickPick, guessPick, pickPrompt, readPick } from './auto.js';
import { LANGUAGES, Feeder, browserEars, browserMouth, claudeEars, claudeMouth } from './voice.js';
import { keySample, looksLikeKey, checkKey, maskKey } from './keybrain.js';
import { providerReady, preloadProviders, signInWith, PROVIDER_NAMES } from './auth.js';
import { isOwn, askOwn, loadOwn, ownState, onOwnChange, isDownloaded, removeOwn } from './own/own.js';
import { readPlan, planFor, planBlock, describePlan, changeSentence, gameFromWords, buildGame, howToPlay } from './own/kit.js';
import { fixSelf } from './own/prompt.js';
import { isOpen, askOpen, loadOpen, openState, onOpenChange, openDownloaded, removeOpen, warmOpen, gpuOnly, OPEN_IDS } from './open/open.js';
import { openAsk, openPrefix, openSettings as openAskSettings, openLimit, clockOf, openReading, openWriting, openShare, openPro, PLAN_ASK, WRITE_ASK, REVIEW_ASK, CHARS_PER_TOKEN, fixOpenSelf } from './open/prompt.js';
import { loadBook, findFacts, kindOf } from './facts/facts.js';
import { pictureAsk, findPictures, pictureNote, wikimediaUrl } from './pictures.js';
import { updates, startUpdates, checkUpdates, installUpdate, versionHistory } from './updates.js';
import { RESUME_NOTE, RESUME_EMPTY, joinOn, markUnfinished, unfinished, chatToOpen } from './resume.js';
import { BOTS, isBot, botOf, faceUrl, spriteUrl, setMine, isMine, myBots, startingBots, nameProblem, cleanName as cleanBotName, timeAsk, withoutTime, onlyTime, spanLabel, leftLabel, buildAsk, wants3d as wants3dGame, jobTitle, improveAsk, wantsItemPictures, itemNames, appActions, MOST_MS } from './bots/bots.js';
import { createRoom } from './bots/room.js';
import { codeProblems } from './bots/check.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
// Amboola Bot is this app with another face (./?bot): robot helpers you make, one simple chat
// and jobs with a time, with no models to choose (see Amboola Bot, below).
const BOT_FACE = (() => { try { return new URLSearchParams(location.search).has('bot'); } catch { return false; } })();
if (BOT_FACE) {
  document.documentElement.classList.add('bot-face');
  document.title = 'Amboola Bot';
  $('link[rel="manifest"]')?.setAttribute('href', 'bot.webmanifest');
  $('link[rel="icon"]')?.setAttribute('href', 'bots/icons/icon-64.png');
  $('link[rel="apple-touch-icon"]')?.setAttribute('href', 'bots/icons/icon-180.png');
  const card = $('#signin-card');
  card.querySelector('.brand span').textContent = 'Amboola Bot';
  card.querySelector('h1').textContent = 'Robot helpers you make, for easy questions and big builds';
  card.querySelector('.lead').textContent = 'Sign in to make your bots and talk to them.';
  $('.hero').insertAdjacentHTML('afterbegin', '<img class="bot-hero" src="bots/group.webp" alt="">');
  $('.side-name').textContent = 'Amboola Bot';
  $('#new-chat-top').setAttribute('aria-label', 'New talk');
  $('#new-chat-top').title = 'New talk';
}
const icon = (id) => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;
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
// Auto, the third choice on the model button, picks the model and level for each message (auto.js).
const AUTO_INFO = { name: 'Auto', blurb: 'Picks the model and how hard it thinks, for each message.', ...CONFIG.auto };
const isModel = (id) => MODELS.some((m) => m.id === id);
// Amboola 1.3 and 1.5 are Amboola's own models: they answer right on this device (own/).
// Amboola 2.1 and 4.4 (open models) and Amboola 1.3 and 1.5 (trained from zero) run on
// this device; Claude, the extra choice, runs with a key or a server.
const OPEN_LIST = MODELS.filter((m) => m.open);
const OWN_MODELS = MODELS.filter((m) => m.own);
const DEVICE_MODELS = [...OPEN_LIST, ...OWN_MODELS];
const CLAUDE_LIST = MODELS.filter((m) => m.cloud);
const onDevice = (id) => isOwn(id) || isOpen(id);
const isClaude = (id) => CLAUDE_LIST.some((m) => m.id === id);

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
  // pack(value): what is written to storage, when that differs from what is kept in memory.
  set(key, value, pack = null) {
    memory.set(key, value);
    try { localStorage.setItem(PREFIX + key, JSON.stringify(pack ? pack(value) : value)); } catch { /* full or blocked */ }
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
let prefs = null; // { model: model id or 'auto', levels: { [model id]: level id }, mode: 'chat' | 'coding', voice: {...} }

function saveProfile() {
  const accounts = store.get('accounts', {});
  accounts[profile.id] = profile;
  store.set('accounts', accounts);
  store.set('session', profile.id);
}
// A game that Amboola 1.3 or 1.5 made with the game kit is saved as its plan, not as
// its 60 KB of code: the kit builds the same game again when the chats load.
const KIT_MARK = '<!-- A game from Amboola\'s game kit: built again from its plan when the chat loads -->';
const packChats = (list) => list.map((c) => (c.messages.some((m) => m.kit?.intro)
  ? { ...c, messages: c.messages.map((m) => (m.kit?.intro ? { ...m, text: KIT_MARK } : m)) } : c));
function unpackChats(list) {
  for (const c of list) {
    for (const m of c.messages) {
      if (m.text !== KIT_MARK) continue;
      try { m.text = kitText(m.kit); } catch { m.text = m.kit?.intro || ''; }
    }
  }
  return list;
}

function loadUserData() {
  chats = unpackChats(store.get(`chats:${profile.id}`, []));
  localUsage = store.get(`usage:${profile.id}`, {});
  closedFor = Math.max(0, Date.now() - (Number(store.get(`alive:${profile.id}`, 0)) || Date.now()));
  const froze = frozenTest();
  // A reply that was still being written when the app closed carries on when it opens again
  // (resumeAll), and so does a test that hadn't finished, and with it the build. One the
  // person stopped stays stopped.
  markUnfinished(chats);
  if (froze) saveChats();
  loadPrefs();
}
let closedFor = 0; // how long the app was closed before it opened now, in ms
function saveChats() {
  chats.sort((a, b) => b.updatedAt - a.updatedAt);
  if (chats.length > 60) chats.length = 60;
  store.set(`chats:${profile.id}`, chats, packChats);
  store.set(`alive:${profile.id}`, Date.now()); // when the app last saved: how long it was closed
}
// While Amboola writes, what it wrote so far is saved every couple of seconds, so a closed app
// (or one the phone stopped) has it when it opens again. Everything is saved when it's hidden.
let saveTimer = 0;
function saveSoon() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = 0;
    if (profile) saveChats();
  }, 2000);
}
function saveNow() {
  clearTimeout(saveTimer);
  saveTimer = 0;
  if (!profile) return;
  saveChats();
  saveDraft();
}
addEventListener('pagehide', saveNow);
document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });

// What the person was typing, for each chat ('' for a new one), kept when the app closes.
const draftKey = () => `drafts:${profile.id}`;
let draftTimer = 0;
function saveDraft() {
  clearTimeout(draftTimer);
  if (!profile) return;
  const drafts = store.get(draftKey(), {});
  const text = $('#input').value;
  const at = ui.currentId || '';
  if (text.trim()) drafts[at] = text.slice(0, 20000);
  else delete drafts[at];
  for (const id of Object.keys(drafts)) if (id && !chats.some((c) => c.id === id)) delete drafts[id];
  store.set(draftKey(), drafts);
}
const saveDraftSoon = () => { clearTimeout(draftTimer); draftTimer = setTimeout(saveDraft, 400); };
const draftFor = (id) => (profile ? store.get(draftKey(), {})[id || ''] || '' : '');
function saveLocalUsage() { store.set(`usage:${profile.id}`, localUsage); }

// Inside Claude (as an artifact), Claude answers for free with the person's own plan, and
// the page may not be able to download the models on the device, so it starts with Claude.
const startModel = () => (window.claude?.use ? 'claude' : CONFIG.defaultModel);
function loadPrefs() {
  const saved = store.get(`prefs:${profile.id}`, null) || {};
  const levels = {};
  for (const m of MODELS) levels[m.id] = LEVELS.some((l) => l.id === saved.levels?.[m.id]) ? saved.levels[m.id] : CONFIG.defaultLevel;
  const v = saved.voice || {};
  prefs = {
    model: saved.model === AUTO || isModel(saved.model) ? saved.model : startModel(),
    levels,
    mode: saved.mode === 'coding' ? 'coding' : 'chat',
    // Whether 2.1 and 4.4 may look a question up on Wikipedia when Amboola's fact book
    // doesn't have the answer (Settings, Models on this device).
    factsOnline: saved.factsOnline !== false,
    // Whether Amboola may look for real pictures on Wikipedia when someone asks to see
    // something ("show me a picture of a tiger"): Settings, Models on this device.
    webPictures: saved.webPictures !== false,
    // Amboola Bot: the bots you made (none at first: you make each one and give it a name),
    // the one you talk to, its sounds, and whether it naps when you're away. Someone who used
    // Amboola Bot before bots were made keeps the ones they talked to or gave jobs.
    myBots: setMine(Array.isArray(saved.myBots) ? saved.myBots : startingBots(chats)),
    bot: isBot(saved.bot) ? saved.bot : '',
    botSound: saved.botSound !== false,
    botNaps: saved.botNaps !== false,
    botAwake: saved.botAwake !== false,
    // The voice assistant (Settings, Voice): the voice that reads ('' picks the best one),
    // its speed, the language you speak ('' automatic), whether it keeps listening after
    // Amboola talks, and whether every reply is read aloud.
    voice: {
      name: typeof v.name === 'string' ? v.name.slice(0, 200) : '',
      rate: Math.min(1.5, Math.max(0.75, Number(v.rate) || 1)),
      lang: LANGUAGES.some(([tag]) => tag === v.lang) ? v.lang : '',
      handsFree: v.handsFree !== false,
      readAll: v.readAll === true,
    },
  };
  if (!isMine(prefs.bot)) prefs.bot = prefs.myBots[0]?.id || '';
  if (!Array.isArray(saved.myBots)) savePrefs(); // the bots kept from before stay, whatever happens to their chats
}
function savePrefs() {
  try { keepTheirBots(JSON.parse(localStorage.getItem(`${PREFIX}prefs:${profile.id}`) || 'null')?.myBots); } catch { /* storage blocked */ }
  store.set(`prefs:${profile.id}`, prefs);
}
// Amboola AI and Amboola Bot can be open at once (two windows, or two installed apps), and each
// saves all its settings: a bot made in the other one is kept, not saved over.
function keepTheirBots(there) {
  if (!prefs?.myBots || !Array.isArray(there) || !there.some((b) => isBot(b?.id) && !isMine(b.id))) return false;
  prefs.myBots = setMine([...prefs.myBots, ...there].sort((a, b) => (Number(a?.madeAt) || 0) - (Number(b?.madeAt) || 0)));
  return true;
}
addEventListener('storage', (e) => {
  if (!profile || !prefs || e.key !== `${PREFIX}prefs:${profile.id}` || !e.newValue) return;
  let there = null;
  try { there = JSON.parse(e.newValue)?.myBots; } catch { return; }
  if (!keepTheirBots(there) || !BOT_FACE || !bots.room) return;
  // A bot made in another Amboola Bot window shows here too (and with none here yet, it's in the room).
  if (currentBot()) renderBotSide();
  else pickBot(prefs.myBots[0].id);
});
const hasGitHub = () => Boolean(profile?.apps.includes('github'));
// The level a model answers with. MEGAcode works only while GitHub is connected.
const levelFor = (modelId) => (needsGitHub(prefs.levels[modelId]) && !hasGitHub() ? 'high' : levelOf(prefs.levels[modelId]).id);
// With Auto the model and level are picked for each message; until then both read 'auto'.
const choice = () => (prefs.model === AUTO
  ? { model: AUTO, level: AUTO, mode: prefs.mode, auto: true }
  : { model: prefs.model, level: levelFor(prefs.model), mode: prefs.mode });
// Coding mode and MEGAcode count toward the coding limit for chats answering at once.
const isCoding = (c) => c.mode === 'coding' || c.level === 'megacode';
// A test report the app sends to Amboola after testing a program (see Tests below).
const isReport = (m) => m?.role === 'user' && m.kind === 'test';

// The newest program in a chat and how each reply made or changed it (program.js).
// Worked out again only when the chat's messages change.
const programCache = new WeakMap();
function programsOf(chat) {
  const msgs = chat.messages;
  const last = msgs[msgs.length - 1];
  const key = { n: msgs.length, last, len: last?.text?.length || 0, copy: last?.program || '' };
  const hit = programCache.get(chat)?.key;
  if (hit && hit.n === key.n && hit.last === key.last && hit.len === key.len && hit.copy === key.copy) return programCache.get(chat).value;
  const value = programHistory(msgs);
  programCache.set(chat, { key, value });
  return value;
}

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
  // No server: a Claude API key saved on this device (Settings, Claude).
  const key = store.get('apiKey', '');
  if (key) return { kind: 'key', sample: keySample(key) };
  return { kind: 'none' };
}
// Claude, the extra choice in the model button, answers through this brain. The models
// on the device (Amboola 2.1, 4.4, 1.3 and 1.5) don't need it.
let brain = detectBrain();
let brainKind = 'none'; // what brain turned out to be, for the model menu's Claude row
const watchBrain = () => brain.then((b) => { brainKind = b.kind; });
watchBrain();

const NO_BRAIN = `**Claude isn't switched on here.**

There's no Amboola server here, so Claude needs a Claude API key: press **Add a Claude key** below (it takes a minute). Or pick **Amboola 2.1** or **4.4** in the model button: they run right on your device, free and without a key.`;

// ---------- UI state ----------
const ui = {
  currentId: null,
  running: new Map(), // chat id → { controller, coding }: replies still arriving, up to 10 at once
  pending: null, // sign-in waiting for a name
  apps: { id: null, waiting: false, query: '' },
  menu: { view: 'models', model: null, timer: 0, pending: null }, // the model button's menu
  wantMega: null, // { model, level } to switch on once GitHub is connected
  runCode: '', // the page shown in the Run preview
  runFrom: null, // { chat, reply } the Run preview's program came from
  run: null, // { token, errors }: what the probe in the Run preview reported
  lastFocus: null,
  greeting: '', // the last new-chat greeting, so the next one is different
  news: null, // what the What's new window shows: { ready, updated, list }
};
const currentChat = () => chats.find((c) => c.id === ui.currentId) || null;

function show(screen) {
  for (const s of $$('[data-screen]')) s.hidden = s.dataset.screen !== screen;
}

function toast(text) {
  const t = $('#toast');
  toast.last = text;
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
  if (profile.onboarded || BOT_FACE) enterApp();
  else showInterests();
}

function signOut() {
  closeTalk();
  stopReading();
  for (const r of ui.running.values()) r.controller.abort();
  ui.running.clear();
  closeMenu(false);
  stopRun();
  stopTests();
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
  // A model on this device picked, and already downloaded: get it ready for the first answer.
  checkOwnFiles().then(() => {
    if (!profile) return;
    if (BOT_FACE) { if (!currentChat()) renderBotWelcome(); workSoon(); return; }
    if (onDevice(prefs.model) && ownOnDevice.has(prefs.model)) loadDevice(prefs.model).catch(() => {});
  });
  $('#me').innerHTML = `${avatarHtml()}<span>${escapeHtml(firstName(profile.name))}</span>`;
  renderMode();
  renderModelButton();
  // The chat that was still answering or building when the app closed, or the one that was
  // open if it closed less than an hour ago, opens again; otherwise a new chat.
  const away = closedFor;
  closedFor = 0;
  if (BOT_FACE) enterBot(away);
  else openChat(chatToOpen(chats.filter((c) => !c.work), { was: store.get(`open:${profile.id}`, ''), away })); // a bot's job waits for Amboola Bot
  refreshServerUsage();
  renderUpdates();
  resumeAll(away);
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
  if (reader.chat && reader.chat.id !== id && !talk.open) stopReading();
  if (profile && ui.currentId !== id) saveDraft();
  ui.currentId = id;
  if (profile) {
    if (!BOT_FACE) store.set(`open:${profile.id}`, id || '');
    $('#input').value = draftFor(id);
    autoGrow();
  }
  const chat = currentChat();
  $('#chat-title').textContent = chat ? chat.title : '';
  closeMenu(false);
  if (!chat && BOT_FACE) {
    // Amboola Bot: the bot says hi; the message box stays at the bottom.
    renderBotWelcome();
    $('#welcome').hidden = false;
    $('#thread').hidden = true;
    $('#dock').insertBefore($('#composer-wrap'), $('#fine-print'));
  } else if (!chat) {
    // A different greeting for each new chat (brain.js has lots of them).
    const g = greetingFor(firstName(profile.name), { last: ui.greeting });
    ui.greeting = g.template;
    $('#greeting').textContent = g.text;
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
  if (BOT_FACE) renderBotComposer();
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
        `${working ? '<span class="live-dot" aria-hidden="true"></span>' : ''}${c.bot ? `<img class="chat-face" src="${faceUrl(botOf(c.bot))}" alt="${escapeHtml(botOf(c.bot).name)}:" width="18" height="18" loading="lazy">` : ''}${escapeHtml(c.title)}${working ? '<span class="sr">, answering</span>' : ''}</button>` +
        `<button type="button" class="chat-del" data-del="${escapeHtml(c.id)}" aria-label="Delete chat">${icon('i-trash')}</button></li>`;
    }).join('')
    : '<li class="chat-empty">No chats yet</li>';
  // How many chats are answering, and a dot on the phone's menu button for the ones you can't see.
  $('#chats-label').textContent = ui.running.size ? `Chats · ${ui.running.size} answering` : 'Chats';
  $('#app').classList.toggle('bg-working', [...ui.running.keys()].some((id) => id !== ui.currentId));
  if (BOT_FACE) { renderBotSide(); syncRoom(); }
}

const hostOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; } };

const DOTS = '<span class="dots"><i></i><i></i><i></i></span>';
// "4:07": minutes and seconds.
const clock = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const elapsedHtml = (since) => `<span class="elapsed" data-since="${since}">${clock(Date.now() - since)}</span>`;

// "Auto picked Amboola 4.4 · High: a whole new game."
const pickedName = (m) => `${modelOf(m.model).name} · ${levelOf(m.level).name}`;
const autoSentence = (m) => `Auto picked ${pickedName(m)}${m.why ? `: ${m.why}` : ''}.`;
const wasPicked = (m) => Boolean(m.auto && isModel(m.model));

function replyTag(m, i) {
  if (!m.model || !m.level) return '';
  const parts = isModel(m.model) ? [modelOf(m.model).name, levelOf(m.level).name] : [];
  if (m.auto) parts.unshift(AUTO_INFO.name);
  if (m.mode === 'coding' && m.level !== 'megacode') parts.push('Coding');
  if (m.level === 'megacode' && m.tookMs > 0) parts.push(`took ${clock(m.tookMs)}`);
  // Phones leave out "Amboola ", so the tag fits next to Copy and Retry.
  const text = parts.map((p) => escapeHtml(p).replace(/^Amboola /, '<span class="wide-only">Amboola </span>')).join(' · ');
  // What Auto picked, and why: on hover, or in a message when tapped.
  if (wasPicked(m)) return `<button type="button" class="reply-tag auto" data-auto="${i}" title="${escapeHtml(autoSentence(m))}">${icon('i-auto')}<span class="tag-text">${text}</span></button>`;
  return `<span class="reply-tag">${text}</span>`;
}

// Under "Thinking": what Auto picked for this reply.
const autoNote = (m) => (wasPicked(m)
  ? `<p class="auto-note">${icon('i-auto')}<span>Auto picked <strong>${escapeHtml(pickedName(m))}</strong>${m.why ? `: ${escapeHtml(m.why)}` : ''}</span></p>` : '');

// Under a reply from 2.1 or 4.4: where the facts it answered from came from (factsFor).
// Wikipedia shows as a link instead.
const CHECKED = { book: "From Amboola's fact book", calculator: 'Worked out with the calculator' };

function aiInner(chat, m, i) {
  const last = i === chat.messages.length - 1;
  const live = Boolean(last && ui.running.has(chat.id));
  if (m.card) return jobCardHtml(m, i);
  const plainBot = BOT_FACE && m.bot; // Amboola Bot: no model names, no tags
  if (plainBot && m.activity) m = { ...m, activity: botActivity(m.activity) };
  if (plainBot && m.error) m = { ...m, error: botError(m.error) };
  if (m.status === 'notice') return `<div class="notice-box md">${renderMarkdown(m.text, MD)}` +
    `<button class="primary brain-go" type="button" data-brain-setup>${icon('i-bolt')}<span>Add a Claude key</span></button></div>`;
  const mega = m.level === 'megacode';
  const own = onDevice(m.model); // a model on this device: no 10-minute MEGAcode builds there
  const since = (Number(m.startedAt) || Date.now()) + (m.paused || 0);
  // A pro build's plan (4.4): open while it's written, then folded away above the program.
  const plan = m.pro?.plan ? `<details class="plan"${live && !m.text ? ' open' : ''}><summary>${icon('i-think')}<span>The plan</span></summary>` +
    `<div class="md">${renderMarkdown(m.pro.plan, MD)}</div></details>` : '';
  if (live && !m.text && m.pro) {
    return `${plan}<div class="thinking">${DOTS}<span>${escapeHtml(m.activity || 'Planning the build')} · ${elapsedHtml(since)}</span></div>` +
      `<p class="note">A pro build plans the program, writes it, then tests, fixes and reviews it. It can take about 10 minutes${openState(m.model)?.device === 'wasm' ? ", and longer here: this browser can't use a graphics chip, so Amboola writes more slowly" : ''}. Keep this tab open; you can use other chats meanwhile.</p>`;
  }
  if (live && !m.text) {
    if (plainBot) return `${picturesHtml(m)}<div class="thinking">${DOTS}<span>${escapeHtml(m.activity || 'Thinking')} · ${elapsedHtml(since)}</span></div>`;
    if (!mega || own) return `${picturesHtml(m)}<div class="thinking">${DOTS}<span>${escapeHtml(m.activity || 'Thinking')}</span></div>${autoNote(m)}`;
    return `<div class="thinking">${DOTS}<span>${escapeHtml(m.activity || 'MEGAcode is planning your build')} · ${elapsedHtml(since)}</span></div>` +
      '<p class="note">MEGAcode can take about 10 minutes. Keep this tab open while it builds; you can use other chats meanwhile.</p>';
  }
  // Edit blocks show as cards that say what changed in the program (program.js).
  const edits = /```|~~~/.test(m.text || '') ? programsOf(chat).steps.get(i)?.edits || [] : [];
  let html = plan + picturesHtml(m) + (m.text ? `<div class="md">${renderMarkdown(m.text, { ...MD, edits })}</div>` : '');
  if (live && m.pro && !mega) html += `<div class="thinking building">${DOTS}<span>Building · ${elapsedHtml(since)}</span></div>`;
  // Carrying on after the app was closed: until the rest starts coming (the model loads again first).
  else if (live && m.resumed && m.status === 'thinking' && !mega) html += `<div class="thinking building">${DOTS}<span>Carrying on from where it stopped</span></div>`;
  if (live && mega) {
    html += isOwn(m.model) ? `<div class="thinking building">${DOTS}<span>Planning your game</span></div>`
      : own ? `<div class="thinking building">${DOTS}<span>Building · ${elapsedHtml(since)}</span></div>`
      : `<div class="thinking building">${DOTS}<span>MEGAcode is building · ${elapsedHtml(since)}</span></div>`;
  }
  if (m.bot && !live) html += itemsHtml(m) + appsHtml(m, i);
  if (m.test && !live) html += testHtml(chat, m, i);
  if (m.buildNote && !live) {
    // A bot says it plainly: "Planned, written, tested 2 times · 3:10 in all".
    const note = plainBot ? m.buildNote.replace(/^Pro build: (.)/, (_, ch) => ch.toUpperCase()) : m.buildNote;
    html += `<p class="checked">${icon('i-check')}<span>${escapeHtml(note)}</span></p>`;
  }
  if (m.refused) html += '<p class="note">Amboola can\'t help with that one. Try asking another way.</p>';
  if (m.cut) html += '<p class="note">This reply was cut off. Ask Amboola to keep going.</p>';
  if (m.status === 'stopped') html += '<p class="note">Stopped.</p>';
  if (m.status === 'interrupted' && !live) {
    // A bot's job carries on in Amboola Bot.
    const job = !BOT_FACE && chat.work && last && jobOn(chat);
    html += job ? `<p class="note">${escapeHtml(botOf(chat.bot).name)} carries on with this in <a href="./?bot">Amboola Bot</a>.</p>`
      : last ? `<p class="note">The app closed while Amboola was writing this. <button type="button" class="link-btn" data-resume="${i}">Carry on</button></p>`
      : '<p class="note">Stopped when the app closed.</p>';
  }
  if (m.status === 'error') {
    const connect = m.errorCode === 'needs_github' && !hasGitHub()
      ? ' <button type="button" class="link-btn" data-connect="github">Connect GitHub</button>' : '';
    html += `<div class="error-box">${escapeHtml(m.error || 'Something went wrong.')}${connect}</div>`;
  }
  if (m.checked && m.text && !live && CHECKED[m.checked]) html += `<p class="checked">${icon('i-check')}<span>${CHECKED[m.checked]}</span></p>`;
  const sources = (m.sources || []).filter((s) => /^https:\/\//.test(s.url)).slice(0, 6);
  if (sources.length) {
    html += `<div class="sources">${sources.map((s) =>
      `<a class="source" href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.title || hostOf(s.url))}</a>`).join('')}</div>`;
  }
  if (!live && !m.canned) {
    const acts = [];
    if (m.text) acts.push(`<button type="button" class="act" data-copy="${i}">${icon('i-copy')}<span>Copy</span></button>`);
    if (m.text && canSpeak()) acts.push(listenButton(i, reader.reply === m));
    if (last) acts.push(`<button type="button" class="act" data-retry="${i}">${icon('i-retry')}<span>${m.status === 'error' ? 'Try again' : 'Retry'}</span></button>`);
    const tag = plainBot ? '' : replyTag(m, i);
    if (acts.length || tag) html += `<div class="actions">${acts.join('')}${tag}</div>`;
  }
  return html;
}

function renderThread() {
  const chat = currentChat();
  if (!chat) return;
  $('#thread').innerHTML = chat.messages.map((m, i) => {
    if (isReport(m)) return `<div class="msg report" data-i="${i}">${reportHtml(chat, m, i)}</div>`;
    if (m.role === 'user' && m.auto === 'improve') return `<div class="msg round"><span>${icon('i-wrench')}Round ${Number(m.round) || 1}: making it better</span></div>`;
    if (m.role === 'user') {
      const spoken = m.voice ? `<svg class="spoken" role="img" aria-label="Spoken"><use href="#i-mic"/></svg>` : '';
      return `<div class="msg user"><div class="bubble">${spoken}${escapeHtml(m.text)}</div></div>`;
    }
    const face = m.bot && isBot(m.bot) ? `<img class="msg-face" src="${faceUrl(botOf(m.bot))}" alt="" width="30" height="30">` : icon('mark');
    return `<div class="msg ai" data-i="${i}">${face}<div class="ai-body">${aiInner(chat, m, i)}</div></div>`;
  }).join('');
}

// Draws one message of the open chat again (a reply whose test just finished, say).
function paintMessage(chat, m) {
  if (chat.id !== ui.currentId) return;
  const i = chat.messages.indexOf(m);
  if (i < 0) return;
  const body = $(`#thread .msg.ai[data-i="${i}"] .ai-body`);
  const report = $(`#thread .msg.report[data-i="${i}"]`);
  const stick = nearBottom();
  if (body) swapHtml(body, aiInner(chat, m, i));
  else if (report) report.innerHTML = reportHtml(chat, m, i);
  else renderThread();
  if (stick) scrollToBottom();
}

const scroller = () => $('#scroller');
const nearBottom = () => { const s = scroller(); return s.scrollHeight - s.scrollTop - s.clientHeight < 160; };
const scrollToBottom = () => { const s = scroller(); s.scrollTop = s.scrollHeight; };

// Replaces el's HTML, but keeps the pictures that didn't change, so they don't
// flicker while the rest of a reply streams in.
function swapHtml(el, html) {
  const old = new Map($$('.pic img, .web-pic img, .item-pic img', el).map((img) => [img.getAttribute('src'), img]));
  // Panels the person opened (a picture's code, an edit's changes) stay open.
  const opened = (root) => $$('.pic-code, .edit-toggle', root).map((b) => b.getAttribute('aria-expanded') === 'true');
  const wasOpen = opened(el);
  el.innerHTML = html;
  $$('.pic-code, .edit-toggle', el).forEach((b, k) => {
    if (!wasOpen[k]) return;
    const panel = b.classList.contains('pic-code') ? b.closest('.pic').querySelector('.code') : b.closest('.edit-card').querySelector('.edit-diff');
    panel.hidden = false;
    b.setAttribute('aria-expanded', 'true');
  });
  for (const img of $$('.pic img, .web-pic img, .item-pic img', el)) {
    const keep = old.get(img.getAttribute('src'));
    if (!keep) continue;
    img.replaceWith(keep);
    if (keep.dataset.broken) keep.closest('.pic, .web-pic, .item-pic')?.classList.add('broken');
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
  saveSoon();
  if (chat.id !== ui.currentId || paintFrame) return;
  paintFrame = requestAnimationFrame(() => {
    paintFrame = 0;
    const open = currentChat();
    if (open) paintLast(open);
    if (BOT_FACE) syncRoom();
  });
}

// What Amboola reads of a message. A message can carry a copy of the newest program
// (m.program), so Amboola sees it exactly as it is now before changing it.
function contentOf(m) {
  if (!m.program) return m.text;
  const label = isReport(m) ? 'The program as it is now' : '(The app attached the newest version of the program, as it is now, so you can change it exactly.)';
  return `${m.text}\n\n${label}\n\n\`\`\`html\n${m.program}\n\`\`\``;
}

// Older copies of a program, left out when a chat gets very long.
const elidePrograms = (text) => text.replace(/^( {0,3})(`{3,}|~{3,})[ \t]*html?\b[^\n]*\n[\s\S]*?\n {0,3}\2[ \t]*$/gim,
  (_, pad, fence) => `${pad}${fence}html\n<!-- An older version of the program, left out to save space. The newest version is further down. -->\n${pad}${fence}`);

// About 150,000 words of code at most, so long coding chats stay fast and affordable.
const HISTORY_CHARS = 600000;

// The conversation as Amboola reads it: the last 40 messages, starting with one of the
// person's. It only grows at the end, so the server can cache the start (cheaper and
// faster). Only a chat over HISTORY_CHARS leaves out older copies of its programs.
function historyFor(chat) {
  let list = chat.messages.slice(0, -1)
    .map((m, i) => ({ m, i }))
    .filter(({ m }) => m.role === 'user' || (m.text && m.status !== 'notice'))
    .slice(-40);
  while (list.length && list[0].m.role !== 'user') list = list.slice(1);
  const out = list.map(({ m, i }) => ({ role: m.role, content: contentOf(m), i }));
  let total = out.reduce((n, x) => n + x.content.length, 0);
  if (total > HISTORY_CHARS) {
    const { base } = programsOf(chat);
    for (const x of out) {
      if (total <= HISTORY_CHARS || x.i >= base) break;
      const slim = elidePrograms(x.content);
      total -= x.content.length - slim.length;
      x.content = slim;
    }
    while (total > HISTORY_CHARS && out.length > 1) {
      total -= out.shift().content.length;
      while (out.length > 1 && out[0].role !== 'user') total -= out.shift().content.length;
    }
  }
  return out.map(({ role, content }) => ({ role, content }));
}

// True when Amboola should get a fresh copy of the newest program with the next
// message: some of its changes didn't fit, it made several changes since it last saw
// the whole program, or that was long ago.
function needsProgramCopy(chat) {
  const { current, base, steps } = programsOf(chat);
  if (!current) return false;
  let edits = 0;
  for (const [i, step] of steps) {
    if (i < base) continue;
    if (failedChanges(step).length) return true;
    if (i > base && step.edits.length) edits += 1;
  }
  return edits >= 3 || base < chat.messages.length - 24;
}

// Sends a message in the open chat (a new chat when none is open). voice: it was spoken
// with the voice assistant; onReply(chat, reply) hears about the reply as soon as it
// exists. Returns the reply's promise, or null when the message can't be sent now (a
// toast says why).
function send(text, { voice = false, onReply = null, choice: c = choice(), extra = null } = {}) {
  text = String(text || '').trim();
  if (!text || !profile) return null;
  if (ui.running.has(ui.currentId)) {
    if (voice) toast('Amboola is still answering in this chat. Wait for it to finish, then try again.');
    return null;
  }
  if (!canStart(c) || !canAfford(costOf(c))) return null;
  if (!voice) {
    $('#input').value = '';
    autoGrow();
    saveDraft(); // sent: no longer a draft
  }
  let chat = currentChat();
  if (!chat) {
    const hadFocus = document.activeElement === $('#input');
    chat = { id: uid(), title: makeTitle(text), createdAt: Date.now(), updatedAt: Date.now(), messages: [], ...extra };
    chats.unshift(chat);
    openChat(chat.id);
    if (hadFocus) $('#input').focus();
  }
  const msg = { role: 'user', text };
  if (voice) msg.voice = true;
  chat.messages.push(msg);
  // (Amboola 1.3 and 1.5 read a game as its plan, so they don't need the copy.)
  if (isCoding(c) && isClaude(c.model) && needsProgramCopy(chat)) msg.program = programsOf(chat).current;
  return ask(chat, { voice, onReply, choice: c });
}

// Up to 10 chats can answer at the same time, and 5 of them can be coding
// (CONFIG.parallel). Says so (unless quiet) and returns false when one more would be too many.
function canStart(c = choice(), quiet = false) {
  const most = CONFIG.parallel;
  if (ui.running.size >= most.chats) {
    if (!quiet) toast(`${most.chats} chats are already answering at the same time, and that's the most. Wait for one to finish, or stop one.`);
    return false;
  }
  const coding = [...ui.running.values()].filter((r) => r.coding).length;
  if (isCoding(c) && coding >= most.coding) {
    if (!quiet) toast(`${most.coding} coding chats are already building at the same time, and that's the most. Wait for one to finish, or stop one.`);
    return false;
  }
  return true;
}

// What one message costs from the usage limits. Only Claude's messages count: MEGAcode
// as 5, and a fix (Claude fixing the problems a test found) as 1. The models on this
// device cost nothing, and so does Auto, which picks one of them.
const costOf = (c, kind = 'chat') => (onDevice(c.model) || c.auto ? 0 : kind === 'fix' || kind === 'resume' ? 1 : levelOf(c.level).cost);

// True when the usage limits leave room for one message that costs this much.
// Otherwise says why (unless quiet) and returns false.
function canAfford(cost = costOf(choice()), quiet = false) {
  const usage = usageNow();
  const which = limitFor(usage, cost);
  if (!which) return true;
  renderUsage();
  if (quiet) return false;
  if (usage.blockedBy) toast(`${limitSentence(usage)} Amboola 2.1, 4.4, 1.3 and 1.5 still work: they run on your device, with no limits.`);
  else {
    const w = which === 'weekly' ? usage.weekly : usage.session;
    const wait = w.resetsAt ? `, or wait until it resets ${resetPhrase(w.resetsAt)}` : '';
    toast(`${levelOf(choice().level).name} uses ${cost} messages, and you have ${w.remaining} left in your ${limitName(which)}. Pick another level${wait}.`);
  }
  return false;
}

// kind 'fix': Amboola answers a test report (see Tests), with the model and level
// that wrote the program, and it counts as 1 message. voice: the message was spoken,
// so Amboola answers in a few plain sentences to be read aloud.
// resume: a reply that was still being written when the app closed, which carries on from
// what it has (see resumeAll).
async function ask(chat, { kind = 'chat', choice: c = choice(), voice = false, onReply = null, resume = null } = {}) {
  const owner = profile;
  if (voice) c = { ...c, voice: true };
  const reply = resume || { role: 'assistant', text: '', status: 'thinking', ...c, startedAt: Date.now() };
  if (resume) {
    reply.status = 'thinking';
    reply.resumed = (reply.resumed || 0) + 1;
    reply.activity = 'Carrying on from where it stopped';
    delete reply.error;
  } else {
    if (kind === 'fix') reply.fix = true;
    if (c.auto) reply.activity = 'Auto is picking a model';
    chat.messages.push(reply);
  }
  chat.updatedAt = Date.now();
  // Running first, so the new reply is drawn as "Thinking", never as a finished reply.
  const controller = new AbortController();
  ui.running.set(chat.id, { controller, coding: isCoding(c) });
  saveChats();
  renderChatList();
  renderThread();
  scrollToBottom();
  syncComposer();
  onReply?.(chat, reply);
  // "Read every reply aloud" (Settings, Voice) reads it as it arrives.
  if (!voice && !resume && kind === 'chat' && prefs.voice.readAll && canSpeak() && chat.id === ui.currentId) readReply(chat, reply, { live: true });
  // "Show me a picture of a tiger": real pictures from the web, found while the model answers
  // (again, for a reply that carries on, if they hadn't been found yet).
  if (resume) { if (reply.web?.status === 'looking') searchPictures(chat, reply); } else if (kind === 'chat') lookForPictures(chat, reply, c);
  try {
    if (c.auto) {
      c = { ...c, ...autoPick(chat, c) };
      if (c.bot && c.level === 'megacode') c.level = 'high';
      applyPick(reply, c);
      paintSoon(chat);
      replyChanged(reply);
    }
    if (isOwn(c.model)) await askOwnReply(chat, reply, controller.signal, c);
    else if (isOpen(c.model)) await askOpenReply(chat, reply, controller.signal, c);
    else {
      const history = historyFor(chat);
      const note = pictureNote(await picturesIn(reply, 4000));
      if (note && history.at(-1)?.role === 'user') history.at(-1).content += `\n\n[A note from the Amboola app: ${note}]`;
      // Carrying on: Claude reads what it wrote so far and writes the rest, or answers now when
      // the app closed before it wrote anything. Either way it counts as 1 message.
      const from = resume ? reply.text : '';
      if (resume) {
        history.push(...(from ? [{ role: 'assistant', content: from }, { role: 'user', content: RESUME_NOTE }] : [{ role: 'user', content: RESUME_EMPTY }]));
        kind = 'resume';
      }
      // A server on a free plan sleeps when nobody uses it: say so while it wakes.
      let b = await Promise.race([brain, delay(2500).then(() => null)]);
      if (!b) {
        reply.activity = "Waking up Amboola's server. The first answer can take a minute";
        paintSoon(chat);
        b = await brain;
        if (reply.activity?.startsWith('Waking')) delete reply.activity;
      }
      if (b.kind === 'server') await askServer(history, chat, reply, controller.signal, c, kind, from);
      else if (b.kind === 'artifact' || b.kind === 'key') await askArtifact(b.sample, history, chat, reply, controller.signal, c, kind, from);
      else { reply.status = 'notice'; reply.text = NO_BRAIN; }
    }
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
    delete reply.raw;
    reply.tookMs = Date.now() - reply.startedAt - (reply.paused || 0);
    if (ui.running.get(chat.id)?.controller === controller) ui.running.delete(chat.id);
    if (profile === owner) { // not signed out meanwhile
      chat.updatedAt = Date.now();
      // A program Amboola wrote or changed in Coding mode gets tested before the reply counts as finished.
      const testing = reply.status === 'done' && isCoding(reply) && chats.includes(chat) && testReply(chat, reply);
      if (!testing && chats.includes(chat)) endBuild(chat, reply);
      saveChats();
      renderChatList();
      paintLast(chat);
      renderUsage();
      if (!testing && chat.id !== ui.currentId && chats.includes(chat) && !chat.work) finishedElsewhere(chat, reply);
      if (reply.bot && !chat.work && !isCoding(reply) && reply.status === 'done' && chats.includes(chat)) botAnswered(chat, reply);
      if (chat.work) workSoon();
    }
    replyChanged(reply);
  }
}

// ---------- Carrying on after the app was closed (resume.js) ----------
// When the app opens again, each of them carries on: the reply from where it stopped, or the
// test (and the build after it). away: how long the app was closed, which a build's time doesn't count.
function resumeAll(away = 0) {
  for (const chat of chats.filter(unfinished).sort((a, b) => b.updatedAt - a.updatedAt)) resumeOne(chat, chat.messages.length - 1, false, away);
}
function resumeOne(chat, i, asked = false, away = 0) {
  const m = chat?.messages[i];
  if (!m || i !== chat.messages.length - 1 || ui.running.has(chat.id) || !profile) return;
  // A bot's job carries on in Amboola Bot only, and not once it was stopped or is done.
  if (chat.work && !BOT_FACE) return;
  if (chat.work && !jobOn(chat)) {
    if (m.test?.state === 'interrupted') { delete m.test; endBuild(chat, m); saveChats(); paintMessage(chat, m); }
    if (m.status === 'interrupted') { m.status = 'stopped'; saveChats(); paintMessage(chat, m); }
    return;
  }
  if (away > 0) {
    m.paused = (m.paused || 0) + away;
    const build = proOf(chat, m);
    if (build && !build.done) build.paused = (build.paused || 0) + away;
  }
  if (m.test?.state === 'interrupted') {
    delete m.test;
    if (!testReply(chat, m)) endBuild(chat, m);
    saveChats();
    paintMessage(chat, m);
    return;
  }
  if (m.status !== 'interrupted') return;
  const c = { model: isModel(m.model) ? m.model : CONFIG.defaultModel, level: LEVELS.some((l) => l.id === m.level) ? m.level : CONFIG.defaultLevel, mode: m.mode === 'coding' ? 'coding' : 'chat' };
  if (m.auto && !isModel(m.model)) c.auto = true;
  if (m.voice) c.voice = true;
  if (isBot(m.bot)) c.bot = m.bot;
  if (m.job) c.job = true;
  // Claude counts 1 message for carrying on.
  if (!canStart(c, !asked) || !canAfford(costOf(c, 'resume'), !asked)) return;
  ask(chat, { kind: m.fix ? 'fix' : 'chat', choice: c, resume: m });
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
  // A hidden tab pauses the test window, so a test that was running starts again later.
  // (A bot's job doesn't wait: its new versions get a quick check of their code: checkHidden.)
  if (document.hidden) { if (tests.current) endTest(tests.current, true); nextTest(); }
  else { testLater(); nextTest(); }
});

// Asks again. An answer to a test report is asked again as a fix.
function retry() {
  const chat = currentChat();
  if (!chat || ui.running.has(chat.id)) return;
  const last = chat.messages[chat.messages.length - 1];
  if (last?.role !== 'assistant') return;
  const fix = isReport(chat.messages[chat.messages.length - 2]);
  const c = fix ? fixChoice(last) : chat.work ? jobChoice(chat) : chat.bot ? botChoice(chat.bot) : choice();
  if (!canStart(c) || !canAfford(costOf(c, fix ? 'fix' : 'chat'))) return;
  chat.messages.pop();
  ask(chat, { kind: fix ? 'fix' : 'chat', choice: c });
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
async function askServer(history, chat, reply, signal, c, kind, from = '') {
  const body = {
    messages: history,
    model: c.model,
    level: c.level,
    mode: c.mode,
    kind,
    voice: c.voice === true,
    bot: c.bot || undefined,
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
    const onEvent = carryOn(from, reply, onServerEvent);
    live.jobs.set(job, (evt) => {
      if (evt.type === 'lost') { settle.reject(new Error(evt.message)); return; }
      try { onEvent(evt, chat, reply); } catch (e) { settle.reject(e); return; }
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
  const onEvent = carryOn(from, reply, onServerEvent);
  await readEvents(res.body, (evt) => onEvent(evt, chat, reply));
}

// Carrying on with a reply the app closed in the middle of: Claude reads what it wrote so far
// (as its own last answer, then RESUME_NOTE) and writes the rest, which goes after it. carryOn
// wraps the server's events so the text that comes in is what follows; when Claude starts by
// writing the end of what was there again, that part shows once (joinOn).
function carryOn(from, reply, onEvent) {
  if (!from) return onEvent;
  let more = '';
  return (evt, chat) => {
    if (evt.type !== 'text') return onEvent(evt, chat, reply);
    more += evt.text;
    delete reply.activity;
    reply.text = joinOn(from, more);
    reply.status = 'streaming';
    paintSoon(chat);
    replyChanged(reply);
    return undefined;
  };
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
    case 'auto': {
      const picked = readPick(evt);
      if (picked && reply.auto) applyPick(reply, picked);
      break;
    }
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
  replyChanged(reply);
}

// What Auto picked for a reply: the model and level it answers with, and why.
function applyPick(reply, picked) {
  reply.model = picked.model;
  reply.level = picked.level;
  reply.why = picked.why || '';
  delete reply.activity;
}

// Inside Claude, Auto asks Claude's quick model to pick (auto.js). When that can't
// answer, the words of the message decide. Stop, a missing OK and Claude's own limits
// end the message instead, as they would end the answer itself.
const PICK_STOPS = new Set(['cancelled', 'not_granted', 'rate_limited', 'sampling_disabled', 'session_expired', 'not_declared', 'capability_disabled']);
async function artifactPick(sample, history, c, signal) {
  const input = pickInput(history, c.mode, { voice: c.voice });
  const quick = quickPick(input);
  if (quick) return quick;
  if (typeof sample.json !== 'function') return guessPick(input);
  try {
    return readPick(await sample.json(pickPrompt(input), { modelTier: 'quick', signal })) || guessPick(input);
  } catch (e) {
    // Without e.text: the picker's own words must never show as the reply.
    if (signal.aborted || PICK_STOPS.has(e?.code)) throw { code: e?.code || 'cancelled', message: String(e?.message || 'Stopped.') };
    return guessPick(input);
  }
}

// Inside Claude (as an artifact), the page asks Claude directly with `sample`.
async function askArtifact(sample, history, chat, reply, signal, c, kind, from = '') {
  const cost = costOf(c, kind);
  localUsage = addMessage(localUsage, CONFIG.limits, Date.now(), cost);
  saveLocalUsage();
  renderUsage();
  try {
    if (c.auto) {
      c = { ...c, ...(await artifactPick(sample, history, c, signal)) };
      applyPick(reply, c);
      paintSoon(chat);
      replyChanged(reply);
    }
    const { core, coding, context } = buildSystemPrompt(brainProfile(), { webSearch: false, ...c, timeZone: TIME_ZONE });
    const input = [
      { role: 'user', content: `${[core, coding, context].filter(Boolean).join('\n\n')}\n\nYour conversation with this person starts with the next message. Reply as Amboola.` },
      { role: 'assistant', content: 'Understood.' },
      ...history,
    ];
    const result = await sample(input, {
      signal,
      cache: false,
      modelTier: c.model === '2.1' ? 'quick' : 'complex',
      effort: ARTIFACT_EFFORT[c.level] || 'medium',
      onText: ({ text }) => {
        if (!text || /^thinking(\.\.\.|…)?$/i.test(text.trim())) return;
        reply.text = from ? joinOn(from, text) : text;
        reply.status = 'streaming';
        paintSoon(chat);
        replyChanged(reply);
      },
    });
    if (result?.text) reply.text = from ? joinOn(from, result.text) : result.text;
    if (result?.truncated) reply.cut = true;
  } catch (e) {
    if (!signal.aborted && !reply.text) { localUsage = refundMessage(localUsage, cost); saveLocalUsage(); }
    if (e?.text && !reply.text) reply.text = e.text;
    if (e?.code === 'not_granted') throw new Error('Amboola needs your OK to use Claude here. Allow it when Claude asks, then try again.');
    if (e?.code === 'rate_limited') throw new Error("Claude asked Amboola to slow down: there were too many messages at once, or your Claude plan's usage limit is reached. Wait a little, then try again.");
    throw e;
  }
}

// ---------- Amboola 1.3 and 1.5: Amboola's own models, on this device ----------
const mb = (bytes) => (bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : `${Math.max(1, Math.round(bytes / 1e6))} MB`);

// What a reply says while its model gets ready (it downloads only the first time).
// How far a real download has got, in percent, or null when nothing is downloading
// (the model is read from this device, or the download is done and it's getting ready).
function ownPercent(s) {
  if (s.status !== 'loading' || !s.total || s.loaded >= s.total) return null;
  return Math.min(99, Math.floor((100 * s.loaded) / s.total));
}
function ownActivity(id, s = ownState(id)) {
  const name = modelOf(id).name;
  const pct = ownPercent(s);
  return pct === null ? `Getting ${name} ready` : `Downloading ${name} to this device · ${pct}% of ${mb(s.total)}`;
}

// Small models sometimes say the same sentence twice: the copies go. Code stays as it is.
function tidyOwn(text, name = '') {
  const seen = new Set();
  const once = (part) => part.replace(/[^.!?\n]*[.!?]+["')\]]*[ \t]*/g, (sentence) => {
    const key = sentence.trim().toLowerCase();
    if (key.length < 16) return sentence;
    if (seen.has(key)) return '';
    seen.add(key);
    return sentence;
  });
  const tidy = String(text || '').split(/(```[\s\S]*?(?:```|$))/).map((part, k) => (k % 2 ? part : once(part))).join('')
    .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  return name ? fixSelf(tidy, name) : tidy;
}

// MEGAcode's first words: what comes before its plan (the plan itself isn't shown).
const introOf = (raw) => tidyOwn(String(raw || '').split('```')[0].replace(/`+$/, ''));

// The chat as Amboola 1.3 and 1.5 read it: the person's messages and the replies,
// taking turns. A game the kit built is read as its plan, the way the model wrote it,
// and long code from other models is left out.
function ownMessages(chat) {
  const out = [];
  const asks = chat.messages.slice(0, -1);
  for (const [k, m] of asks.entries()) {
    if (isReport(m) || (m.role !== 'user' && (m.status === 'notice' || m.status === 'error'))) continue;
    const role = m.role === 'user' ? 'user' : 'bot';
    let text = role === 'user' ? m.text : m.planText || m.text || '';
    // A picture from the web is the app's to find: the model says what the thing is, from
    // its memory ("what does a narwhal look like?" would find a song called "Look at Me").
    if (role === 'user' && k === asks.length - 1 && chat.messages.at(-1)?.web) text = whatIs(chat.messages.at(-1).web.subject);
    if (role === 'bot') text = text.replace(/```(\w*)[^\n]*\n[\s\S]*?(?:```|$)/g, (all, lang) => (lang === 'plan' ? all : '(code)'));
    text = text.trim();
    if (!text) continue;
    const last = out[out.length - 1];
    if (last?.role === role) last.text += `\n\n${text}`;
    else out.push({ role, text });
  }
  return out.slice(-16);
}

// The reply under a game the kit built: a few words, the game, and how to play it.
const kitText = (kit) => `${kit.intro}\n\n\`\`\`html\n${buildGame(kit.plan, { safe: kit.safe })}\n\`\`\`\n\n**How to play**\n\n${howToPlay(kit.plan)}`;

// MEGAcode on Amboola 1.3 and 1.5: the model writes a sentence and a plan for the
// game, and Amboola's game kit (own/kit.js) builds the whole game from that plan. The
// person's own words win where the small model got a detail wrong. Returns false
// when the reply isn't about a game, so it shows as the model wrote it.
function finishGame(chat, reply, raw) {
  const before = chat.messages.slice(0, chat.messages.indexOf(reply)).reverse();
  const request = before.find((m) => m.role === 'user' && !isReport(m))?.text || '';
  const prev = before.find((m) => m.kit)?.kit.plan || null;
  const fromModel = readPlan(raw);
  const plan = planFor(fromModel, request, prev);
  if (!fromModel && !gameFromWords(request) && (!prev || planBlock(plan) === planBlock(prev))) return false;
  // A changed game says exactly what changed. A new one keeps the model's own words
  // when they match the game (with its title spelled as in the plan), or gets words that do.
  let intro = changeSentence(prev, plan);
  if (!intro) {
    intro = introOf(raw);
    const matches = fromModel && ['game', 'player', 'color', 'theme'].every((k) => !fromModel[k] || fromModel[k] === plan[k]);
    if (!matches || intro.length < 8) intro = `Here's ${describePlan(plan)}: **${plan.title}**.`;
    else intro = intro.replace(/\*\*[^*\n]+\*\*/, () => `**${plan.title}**`);
  }
  reply.kit = { plan, intro, safe: false };
  reply.planText = `${intro}\n\n${planBlock(plan)}`;
  reply.text = kitText(reply.kit);
  return true;
}

// Amboola 1.3 and 1.5 answer right on this device (own/own.js). The first time, the
// model downloads (then it stays on the device), and the reply shows how far that got.
async function askOwnReply(chat, reply, signal, c) {
  const name = modelOf(c.model).name;
  reply.text = ''; // carrying on: they answer in seconds, so they answer again
  const mega = c.level === 'megacode';
  const thinking = mega ? `${name} is planning your game` : 'Thinking';
  const off = onOwnChange((id, s) => {
    if (id !== c.model || reply.text) return;
    reply.activity = s.status === 'loading' ? ownActivity(id, s) : thinking;
    paintSoon(chat);
  });
  reply.activity = ownState(c.model).status === 'ready' ? thinking : ownActivity(c.model);
  paintSoon(chat);
  let raw = '';
  let result;
  try {
    result = await askOwn({
      model: c.model,
      level: c.level,
      mode: c.mode,
      person: firstName(profile.name),
      messages: ownMessages(chat),
      signal,
      onText: (piece) => {
        raw += piece;
        const text = mega ? introOf(raw) : tidyOwn(raw, name);
        if (!text) return;
        delete reply.activity;
        reply.text = text;
        reply.status = 'streaming';
        paintSoon(chat);
        replyChanged(reply);
      },
    });
  } catch (e) {
    if (signal.aborted) throw e;
    if (ownState(c.model).status === 'error') {
      throw new Error(/fetch|network|load failed/i.test(String(e?.message))
        ? `Couldn't download ${name}. Check your internet connection and try again: it needs the internet only the first time.`
        : `${name} couldn't start on this device. ${e?.message || ''}`.trim());
    }
    throw e;
  } finally {
    off();
  }
  raw = result.text || raw;
  if (result.stopped || signal.aborted) {
    reply.text = mega ? introOf(raw) : tidyOwn(raw, name);
    reply.status = 'stopped';
    return;
  }
  if (mega && finishGame(chat, reply, raw)) return;
  reply.text = tidyOwn(raw.replace(/```plan[\s\S]*?(?:```|$)/g, ''), name) || "Sorry, I couldn't think of an answer to that. Try asking another way.";
  if (result.cut) reply.cut = true;
}

// ---------- Amboola 2.1, 4.4 and 4.5: free open models, on this device ----------
// Auto picks Amboola 2.1, 4.4 or 4.5 and the level from the words of each message (auto.js),
// right here: no AI has to read the message first. It picks 4.5 (realistic 3D games) and 4.4
// only once they're on this device, so Auto never starts a big download by itself.
function autoPick(chat, c) {
  const input = pickInput(historyFor(chat), c.mode, { voice: c.voice });
  let pick = quickPick(input) || guessPick(input);
  if (pick.model === '4.5' && !deviceHas('4.5')) pick = { ...pick, model: '4.4', why: `${pick.why}; Amboola 4.5 isn't on this device yet` };
  if (pick.model === '4.4' && !deviceHas('4.4')) {
    return { ...pick, model: '2.1', why: `${pick.why ? `${pick.why}; ` : ''}Amboola 4.4 isn't on this device yet` };
  }
  return pick;
}

// The chat as Amboola 2.1 and 4.4 read it. A game from the game kit is read as the
// few words above it (its code is long and the kit wrote it, not the model).
function openMessages(chat) {
  const msgs = chat.messages.slice(0, -1);
  const list = msgs
    .filter((m) => m.role === 'user' || (m.text && m.status !== 'notice' && m.status !== 'error'))
    .map((m) => ({ role: m.role, content: m.role !== 'user' && m.kit ? m.kit.intro : m.pro?.plan ? `${m.pro.plan}\n\n${contentOf(m)}` : contentOf(m) }));
  // 2.1 and 4.4 read only the newest program in the chat in full (openHistory), so when it
  // was changed with edits since, the newest message gets a copy of it as it is now.
  const { current, base, steps } = programsOf(chat);
  const last = list.at(-1);
  if (current && last?.role === 'user' && !msgs.at(-1)?.program && [...steps.keys()].some((i) => i > base && i < msgs.length)) {
    last.content = `${last.content}\n\n(The app attached the newest version of the program, as it is now, so you can change it exactly.)\n\n\`\`\`html\n${current}\n\`\`\``;
  }
  return list;
}

function openActivity(id, s = openState(id)) {
  const name = modelOf(id).name;
  const pct = ownPercent(s);
  return pct === null ? `Getting ${name} ready` : `Downloading ${name} to this device · ${pct}% of ${mb(s.total)}`;
}

// Amboola 2.1 and 4.4 answer right on this device (open/open.js). The first time, the
// model downloads from Hugging Face (then it stays on the device), and the reply shows
// how far that got. At High they think first, which the reply shows while it lasts.
// With MEGAcode, a game Amboola's game kit knows is built by the kit, in seconds.
// Amboola's fact book (facts/): read the first time a question needs it, then kept.
let factBook = null;
const getFactBook = () => (factBook ||= loadBook().catch((e) => { factBook = null; throw e; }));

// What 2.1 and 4.4 should know before they answer the newest message (facts/facts.js):
// lines from Amboola's fact book, the calculator's answer to a sum, and, when the book
// has nothing good and Settings allow it, the start of a Wikipedia article. Only the
// question (and, for a follow-up like "and its population?", the one before) goes to
// Wikipedia. Never for coding. If anything fails, the model just answers without facts.
// On the clock (4.4 on Fast and Medium), Wikipedia gets this long to answer, in ms.
// (A bot's answers, on Amboola Bot's 10-second clock, give it longer.)
const WIKI_MS = { fast: 600, medium: 1000, bot: 1500 };
async function factsFor(chat, c, signal, about = '') {
  if (c.mode === 'coding' || c.level === 'megacode') return null;
  const asks = chat.messages.filter((m) => m.role === 'user');
  // Asking to see something ("show me a picture of a tiger") is checked as "What is a
  // tiger?", so what the reply says about it comes from the facts too.
  const message = about || String(asks.at(-1)?.text || '');
  if (!message.trim()) return null;
  try {
    return await findFacts(message, {
      book: kindOf(message) === 'fact' ? await getFactBook() : null,
      previous: String(asks.at(-2)?.text || ''),
      online: prefs.factsOnline && navigator.onLine !== false,
      timeoutMs: openLimit(c) ? WIKI_MS[clockOf(c)] : undefined,
      signal,
    });
  } catch {
    return null;
  }
}

// ---------- Pictures from the web ----------
// When the newest message asks to see something real ("show me a picture of a tiger",
// "what does a narwhal look like?"), the app looks for free pictures of it on Wikipedia
// while the model answers, and the reply shows them with who made them (pictures.js).
// Only the words for what they want to see go to Wikipedia. Never in Coding mode, and
// asking to draw one still draws. reply.web: { subject, search, many, status:
// 'looking'|'found'|'none'|'off'|'offline', pictures }. While a search runs, it's here:
const picturesWork = new WeakMap(); // reply → its search
function lookForPictures(chat, reply, c) {
  if (isCoding(c)) return;
  const wanted = pictureAsk(chat.messages.filter((m) => m.role === 'user').at(-1)?.text);
  if (!wanted) return;
  reply.web = { subject: wanted.asked, search: wanted.subject, many: wanted.many };
  searchPictures(chat, reply);
}
function searchPictures(chat, reply) {
  const web = reply.web;
  if (!prefs.webPictures) { web.status = 'off'; return; }
  if (navigator.onLine === false) { web.status = 'offline'; return; }
  web.status = 'looking';
  delete web.pictures;
  const work = findPictures(web.search, { many: web.many })
    .then((pictures) => { web.pictures = pictures; web.status = pictures.length ? 'found' : 'none'; })
    .catch(() => { web.status = 'none'; })
    .finally(() => {
      picturesWork.delete(reply);
      if (!chats.includes(chat)) return;
      saveChats();
      paintMessage(chat, reply);
    });
  picturesWork.set(reply, work);
}
// The reply's pictures once they're found, waiting at most ms (the search goes on after
// that, and they show when they come): reply.web, or null while still looking.
async function picturesIn(reply, ms) {
  const work = picturesWork.get(reply);
  if (work) await Promise.race([work, delay(ms)]);
  return reply.web && reply.web.status !== 'looking' ? reply.web : null;
}
// What 1.3 and 1.5 are asked instead of "show me a picture of a tiger".
const whatIs = (subject) => `What ${/[^s]s$/i.test(subject) && !/^(?:a|an|the)\s/i.test(subject) ? 'are' : 'is'} ${subject}?`;

// The pictures a reply shows: the article's name once, and under each picture who made
// it and its license. Tapping a picture opens it full size on Wikimedia Commons.
function picturesHtml(m) {
  const web = m.web;
  if (!web) return '';
  const subject = escapeHtml(web.subject);
  if (web.status === 'looking') return picturesWork.has(m) ? `<div class="web-pics looking">${DOTS}<span>Finding pictures of ${subject} on the web</span></div>` : '';
  if (web.status === 'off') return `<p class="note web-note">Pictures from the web are off, so Amboola didn't look for one. <button type="button" class="link-btn" data-web-on>Turn them on</button></p>`;
  if (web.status === 'offline') return '<p class="note web-note">You\'re offline, so Amboola couldn\'t look for pictures on the web.</p>';
  const pictures = (web.pictures || []).filter((p) => wikimediaUrl(p.thumb) && /^https:\/\/commons\.wikimedia\.org\//.test(p.filePage) && /^https:\/\/en\.wikipedia\.org\//.test(p.page));
  if (!pictures.length) return `<p class="note web-note">Amboola found no free picture of ${subject} on the web.</p>`;
  const first = pictures[0];
  return `<div class="web-pics n${pictures.length}"><div class="web-grid">${pictures.map((p) =>
    `<figure class="web-pic"><a href="${escapeHtml(p.filePage)}" target="_blank" rel="noopener noreferrer" title="See it full size on Wikimedia Commons">` +
    `<img src="${escapeHtml(p.thumb)}" alt="${escapeHtml(p.file || p.title)}" loading="lazy" referrerpolicy="no-referrer"` +
    `${p.width > 0 && p.height > 0 ? ` width="${Math.round(p.width)}" height="${Math.round(p.height)}"` : ''}></a>` +
    `<figcaption>${escapeHtml(p.artist)} · ${escapeHtml(p.license)}</figcaption></figure>`).join('')}</div>` +
    `<p class="web-from">${icon('i-ext')}<span>${pictures.length === 1 ? 'A picture' : 'Pictures'} from <a href="${escapeHtml(first.page)}" target="_blank" rel="noopener noreferrer">Wikipedia: ${escapeHtml(first.title)}</a>, via Wikimedia Commons. Tap ${pictures.length === 1 ? 'it' : 'one'} to see it full size.</span></p></div>`;
}

// What the reply shows about its facts: a note, and a link for each Wikipedia article.
function noteFacts(reply, found) {
  const facts = found?.facts || [];
  const wiki = facts.filter((f) => f.source === 'wikipedia' && /^https:\/\//.test(f.url || ''));
  if (wiki.length) reply.sources = wiki.map((f) => ({ title: `Wikipedia: ${f.title}`, url: f.url }));
  if (facts.some((f) => f.source === 'calculator')) reply.checked = 'calculator';
  else if (facts.some((f) => f.source === 'book')) reply.checked = 'book';
}

// A pro build's plan as it's kept: the plan alone, without code or a closing chat line.
const tidyPlan = (text) => String(text || '').replace(/```[\s\S]*?(```|$)/g, '').replace(/<\|im_end\|>/g, '').trim().split('\n').slice(0, 24).join('\n');

async function askOpenReply(chat, reply, signal, c) {
  const name = modelOf(c.model).name;
  // A game Amboola's game kit knows is built by the kit, in seconds: with MEGAcode, and
  // on 4.4 in Coding mode at every level. Not over a program the model wrote itself, and not
  // on 4.5, which writes its games itself, in 3D, with Amboola's 3D kit (kit3d/).
  const { current, base } = programsOf(chat);
  const kitFits = !current || Boolean(chat.messages[base]?.kit);
  if (c.model !== '4.5' && !c.job && (c.level === 'megacode' || (c.model === '4.4' && c.mode === 'coding')) && !reply.fix && kitFits && finishGame(chat, reply, '')) return;
  // A pro build (4.4 at High in Coding mode, or MEGAcode): a new program is planned first,
  // then written from the plan, then tested, fixed and reviewed (see Tests).
  const pro = openPro(c) && !reply.fix;
  // Carrying on (the app closed while it wrote): a plan that was done is kept, and the program
  // goes on from what it has. A plan that wasn't done is made again.
  // (planned: the plan is done, or the build changes a program and needs none.)
  if (pro && reply.pro && !reply.pro.planned) { reply.pro.plan = ''; reply.text = ''; delete reply.raw; }
  const planFirst = pro && !current && !reply.pro?.planned;
  if (pro && !reply.pro) reply.pro = { started: reply.startedAt, plan: '', reviews: 0, fixes: 0, tests: 0, planned: !planFirst };
  const working = planFirst ? 'Planning the build' : pro ? `${name} is building` : c.level === 'megacode' ? `${name} is building` : 'Thinking';
  // Questions of fact and sums are looked up while the model gets ready.
  let checking = true;
  const factsWork = factsFor(chat, c, signal, reply.web ? whatIs(reply.web.subject) : '').finally(() => { checking = false; });
  const off = onOpenChange((id, s) => {
    if (id !== c.model || reply.text) return;
    reply.activity = s.status === 'loading' ? openActivity(id, s) : working;
    paintSoon(chat);
  });
  reply.activity = openState(c.model).status === 'ready' ? working : openActivity(c.model);
  paintSoon(chat);
  let raw = '';
  let result;
  try {
    await loadOpen(c.model);
    if (checking && !reply.text) {
      reply.activity = 'Checking the facts';
      paintSoon(chat);
    }
    const facts = await factsWork;
    noteFacts(reply, facts);
    // The pictures it shows from the web, when they're found in time to say so.
    const pictures = pictureNote(await picturesIn(reply, openLimit(c) ? WIKI_MS[clockOf(c)] : 4000));
    if (reply.activity === 'Checking the facts') {
      reply.activity = working;
      paintSoon(chat);
    }
    // On the clock (4.4 on Fast and Medium) the answer ends within 1 or 2 seconds, so it
    // reads what fits in that time at this device's speed: the newest message and its best
    // fact always, then more facts and older messages. Otherwise, on the processor (no
    // graphics chip the browser can use) it reads less of a long chat, so it answers sooner.
    const settings = openAskSettings({ ...c, device: openState(c.model).device, facts });
    const question = String(chat.messages.filter((m) => m.role === 'user').at(-1)?.text || '');
    const share = settings.limitMs ? openShare(openReading(openState(c.model).speed, clockOf(c)), { facts, question }) : {};
    // In Coding mode the newest program always fits, with room for the chat around it.
    const program = c.mode === 'coding' || c.level === 'megacode' ? (programsOf(chat).current || '').length : 0;
    const budget = share.budget ?? Math.min(Math.max(openState(c.model).device === 'webgpu' ? 12000 : 6000, program + 6000), 60000);
    const fits = settings.limitMs ? openWriting(openState(c.model).speed, clockOf(c)) : undefined;
    const asking = { ...c, timeZone: TIME_ZONE, budget, facts, timed: settings.limitMs > 0, fits, factsMost: share.factsMost, pictures };
    let messages = openAsk({ name: profile.name }, openMessages(chat), asking);
    const prefix = openPrefix({ name: profile.name }, asking);
    if (planFirst) {
      // The plan: shown above the reply while it's written, and kept with it.
      const asked = messages.at(-1);
      const plan = await askOpen({
        model: c.model,
        messages: [...messages.slice(0, -1), { role: 'user', content: `${asked.content}\n\n${PLAN_ASK}` }],
        prefix,
        ...settings,
        maxTokens: 500,
        think: 0,
        signal,
        onText: (piece) => {
          reply.pro.plan += piece;
          paintSoon(chat);
        },
        onRewind: (text) => {
          reply.pro.plan = text;
          paintSoon(chat);
        },
      });
      if (plan.stopped || signal.aborted) { reply.status = 'stopped'; return; }
      reply.pro.plan = tidyPlan(plan.text || reply.pro.plan);
      reply.pro.planned = true;
      reply.activity = `${name} is writing the program`;
      paintSoon(chat);
    }
    if (pro && reply.pro.planned && (planFirst || reply.pro.plan)) messages = [...messages, { role: 'assistant', content: reply.pro.plan }, { role: 'user', content: WRITE_ASK }];
    // On from what it wrote before the app closed (not on the clock, where answers take a second or two).
    const start = settings.limitMs ? '' : reply.raw ?? reply.text ?? '';
    raw = start;
    if (!start) reply.text = '';
    result = await askOpen({
      model: c.model,
      messages,
      prefix,
      ...settings,
      start,
      signal,
      onThinking: () => {
        if (reply.text || reply.activity === `${name} is thinking`) return;
        reply.activity = `${name} is thinking`;
        paintSoon(chat);
      },
      onText: (piece) => {
        raw += piece;
        const text = fixOpenSelf(raw.replace(/^\s+/, ''), c.model);
        if (!text) return;
        delete reply.activity;
        reply.raw = raw; // what the model wrote, kept until it's done in case it has to carry on
        reply.text = text;
        reply.status = 'streaming';
        paintSoon(chat);
        replyChanged(reply);
      },
      // It was writing the same thing over and over: it went back, and writes on from text.
      onRewind: (text) => {
        raw = text;
        reply.raw = raw;
        reply.text = fixOpenSelf(raw.replace(/^\s+/, ''), c.model);
        paintSoon(chat);
        replyChanged(reply);
      },
    });
  } catch (e) {
    if (signal.aborted) throw e;
    // 4.5 says itself what it needs (a graphics chip), and which model works here.
    if (openState(c.model).status === 'error' && !(gpuOnly(c.model) && /graphics chip/.test(String(e?.message)))) {
      throw new Error(/fetch|network|load failed|failed to load|404|403/i.test(String(e?.message))
        ? `Couldn't download ${name}. Check your internet connection and try again: it needs the internet only the first time.`
        : `${name} couldn't start on this device. ${e?.message || ''} Amboola 1.3 and 1.5 are much smaller and may work here.`.trim());
    }
    throw e;
  } finally {
    off();
  }
  raw = result.text || raw;
  reply.text = fixOpenSelf(raw.trim(), c.model, true);
  if (result.stopped || signal.aborted) { reply.status = 'stopped'; return; }
  const asked = chat.messages[chat.messages.indexOf(reply) - 1];
  if (asked?.source === 'review' && !/```/.test(reply.text) && /^\W*all done\b/i.test(reply.text)) {
    reply.text = 'I checked the program against the plan: everything in it is there and works.';
  }
  if (!reply.text) reply.text = "Sorry, I couldn't think of an answer to that. Try asking another way.";
  if (result.cut) reply.cut = true;
}

// The models on this device: Amboola 2.1 and 4.4 (open/) and Amboola 1.3 and 1.5 (own/).
const deviceState = (id) => (isOpen(id) ? openState(id) : ownState(id));
const loadDevice = (id) => (isOpen(id) ? loadOpen(id) : loadOwn(id));
const deviceHas = (id) => ownOnDevice.has(id) || deviceState(id)?.status === 'ready';
// Gets a model ready as soon as it's picked, so the first answer is quicker. The open models
// are big downloads, so they only start with the first message, unless they're already here.
const preload = (id) => { if (isOwn(id) || deviceHas(id)) loadDevice(id).catch(() => {}); };
// Amboola 2.1 and 4.4, once ready, read the first part of their instructions ahead (the
// worker keeps it), so the first answer is as quick as the next ones. For the model that's
// picked, in the mode that's on (with Auto: both, if they're on the device).
function warmPicked() {
  if (!profile) return;
  const auto = prefs.model === AUTO;
  for (const id of auto ? OPEN_IDS : isOpen(prefs.model) ? [prefs.model] : []) {
    const c = { model: id, level: auto ? 'medium' : levelFor(id), mode: prefs.mode };
    warmOpen(id, openPrefix({ name: profile.name }, { ...c, timeZone: TIME_ZONE }));
  }
}
onOpenChange((id, s) => { if (s.status === 'ready') setTimeout(warmPicked, 0); });
const sizeText = (megabytes) => (megabytes >= 1000 ? `${(megabytes / 1000).toFixed(1)} GB` : `${megabytes} MB`);

// ---------- Composer ----------
function autoGrow() {
  const t = $('#input');
  t.style.height = 'auto';
  t.style.height = `${Math.min(t.scrollHeight, 220)}px`;
  syncComposer();
}

function syncComposer() {
  const busy = ui.running.has(ui.currentId);
  // Amboola 1.3 and 1.5 still answer when a limit is reached: they run on this device.
  const blocked = Boolean(profile && usageNow().blockedBy && isClaude(prefs.model));
  const btn = $('#send');
  btn.innerHTML = icon(busy ? 'i-stop' : 'i-send');
  btn.setAttribute('aria-label', busy ? 'Stop' : 'Send');
  // Amboola Bot with no bots yet: there's nobody to talk to until you make one.
  const noBot = Boolean(BOT_FACE && profile && !currentChat()?.work && !currentBot());
  btn.disabled = !busy && (blocked || noBot || !$('#input').value.trim());
  $('#input').disabled = (blocked || noBot) && !busy;
  $('#talk-btn').disabled = blocked && !busy;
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
  $('#limit').hidden = !u.blockedBy || !isClaude(prefs.model);
  if (u.blockedBy) $('#limit-text').textContent = `${limitSentence(u)} Amboola 1.3 and 1.5 still work: they run on your device.`;
  syncComposer();
  if (!$('#settings-modal').hidden) renderMeters();
}

function renderMeters() {
  const u = usageNow();
  const meter = (name, w) => {
    const reset = w.resetsAt ? `Resets ${resetPhrase(w.resetsAt)}` : 'Starts when you send a message';
    return `<div class="meter${w.remaining <= 0 ? ' full' : ''}">` +
      `<div class="meter-top"><div><div class="meter-name">${name}</div><div class="meter-reset">${reset}</div></div>` +
      `<div><div class="meter-pct">${w.percent}%</div><div class="meter-count">${w.used.toLocaleString()} of ${w.limit.toLocaleString()} messages</div></div></div>` +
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

function openSettings({ brain: toBrain = false } = {}) {
  renderMeters();
  renderOwnSettings();
  renderBrainSettings(toBrain);
  renderVoiceSettings();
  $('#facts-online').checked = prefs.factsOnline;
  $('#web-pictures').checked = prefs.webPictures;
  brain.then((b) => { $('#limits-claude').hidden = b.kind !== 'artifact'; });
  $('#account').innerHTML = `<div class="account">${avatarHtml()}<div><strong>${escapeHtml(profile.name)}</strong>` +
    `<small>Signed in with ${PROVIDER_NAMES[profile.provider] || 'demo'}${profile.demo ? ' (demo)' : ''}${profile.email ? ` · ${escapeHtml(profile.email)}` : ''}</small></div></div>` +
    `<button type="button" class="outline" id="sign-out">${icon('i-out')}<span>Sign out</span></button>`;
  openModal('settings-modal');
  refreshServerUsage();
}


// Settings: the models on this device (Amboola 4.5, 4.4, 2.1, 1.3 and 1.5), with Download and Remove.
async function renderOwnSettings() {
  const draw = () => {
    $('#own-list').innerHTML = DEVICE_MODELS.map((m) => {
      const s = deviceState(m.id);
      const here = s.status === 'ready' || ownOnDevice.has(m.id);
      const button = s.status === 'loading' ? ''
        : here ? `<button type="button" class="ghost small" data-own-remove="${m.id}">${icon('i-trash')}<span>Remove</span></button>`
          : `<button type="button" class="ghost small" data-own-get="${m.id}">${icon('i-download')}<span>Download</span></button>`;
      return `<div class="own-row"><span class="model-badge">${escapeHtml(m.id)}</span>` +
        `<div class="own-text"><strong>${escapeHtml(m.name)}</strong><small data-own-tag="${m.id}">${escapeHtml(ownTagText(m))}</small></div>${button}</div>`;
    }).join('');
  };
  draw();
  await checkOwnFiles();
  draw();
}

async function ownSettingsClick(e) {
  const get = e.target.closest('[data-own-get]');
  const drop = e.target.closest('[data-own-remove]');
  if (get) {
    const m = modelOf(get.dataset.ownGet);
    loadDevice(m.id).then(() => toast(`${m.name} is on this device now. It works offline.`), (err) => toast(`Couldn't download ${m.name}. ${err?.message || ''}`.trim()));
  } else if (drop) {
    const m = modelOf(drop.dataset.ownRemove);
    await (isOpen(m.id) ? removeOpen(m.id) : removeOwn(m.id));
    ownOnDevice.delete(m.id);
    toast(`${m.name} is removed from this device. It downloads again when you use it.`);
  } else return;
  renderOwnSettings();
}

// ---------- Claude: a Claude API key on this device ----------
// Shown where there's no server and no Claude around it (GitHub Pages, the downloaded app).
async function renderBrainSettings(focus = false) {
  const b = await brain;
  const box = $('#brain-settings');
  box.hidden = !(b.kind === 'none' || b.kind === 'key');
  if (box.hidden) return;
  const key = store.get('apiKey', '');
  const st = $('#brain-state');
  st.className = `brain-state ${key ? 'on' : 'off'}`;
  st.innerHTML = key
    ? `${icon('i-check')}<span>Switched on with your key ${escapeHtml(maskKey(key))}</span>`
    : `${icon('i-bolt')}<span>Switched off</span>`;
  $('#brain-add').hidden = Boolean(key);
  $('#brain-remove').hidden = !key;
  $('#brain-error').hidden = true;
  if (focus) setTimeout(() => { box.scrollIntoView({ block: 'start' }); if (!key) $('#brain-key').focus(); }, 30);
}

async function saveBrainKey(e) {
  e.preventDefault();
  const key = $('#brain-key').value.trim();
  const err = $('#brain-error');
  const fail = (text) => { err.textContent = text; err.hidden = false; };
  if (!looksLikeKey(key)) { fail('That doesn\'t look like a Claude API key. It starts with sk-ant- and is long; copy the whole key.'); return; }
  const btn = $('#brain-save');
  btn.disabled = true;
  btn.textContent = 'Checking…';
  try {
    await checkKey(key);
  } catch (x) {
    btn.disabled = false;
    btn.textContent = 'Switch on';
    fail(/failed to fetch|network|load failed/i.test(String(x?.message)) ? "Couldn't reach Claude. Check your internet connection and try again." : String(x?.message || 'That key didn\'t work.'));
    return;
  }
  btn.disabled = false;
  btn.textContent = 'Switch on';
  store.set('apiKey', key);
  $('#brain-key').value = '';
  brain = Promise.resolve({ kind: 'key', sample: keySample(key) });
  watchBrain();
  renderBrainSettings();
  toast('Claude is switched on. Pick Claude in the model button to use it.');
}

function removeBrainKey() {
  store.set('apiKey', '');
  brain = detectBrain();
  watchBrain();
  renderBrainSettings();
  toast('The key is removed from this device.');
}

// ---------- The model button ----------
// One click on a model picks it. A double-click shows its levels: Fast, Medium,
// High and MEGAcode. (The level button on each model does the same with one tap.)
function renderModelButton() {
  if (prefs.model === AUTO) {
    $('#fine-print').textContent = 'Amboola AI can make mistakes. Check important info.';
    $('#model-btn').innerHTML = `${icon('mark')}<span class="model-name"><span class="wide-only">Amboola </span>${escapeHtml(AUTO_INFO.name)}</span>` +
      `<span class="model-level auto">${icon('i-auto')}</span>${icon('i-down')}`;
    $('#model-btn').setAttribute('aria-label', `Model: ${AUTO_INFO.name}, picks the model and level for each message. Change model`);
    return;
  }
  const c = choice();
  const m = modelOf(c.model);
  const l = levelOf(c.level);
  $('#fine-print').textContent = m.own
    ? `${m.name} is a small model that Amboola trained from zero, so it makes lots of mistakes. Check important info.`
    : m.open ? `${m.name} runs on your device. It can make mistakes, so check important info.`
      : 'Amboola AI can make mistakes. Check important info.';
  $('#model-btn').innerHTML = `${icon('mark')}<span class="model-name">${m.cloud ? escapeHtml(m.name) : `<span class="wide-only">Amboola </span>${escapeHtml(m.id)}`}</span>` +
    `<span class="model-level${l.id === 'megacode' ? ' mega' : ''}">${escapeHtml(l.name)}</span>${icon('i-down')}`;
  $('#model-btn').setAttribute('aria-label', `Model: ${m.name}, ${l.name}. Change model`);
}

// The models on this device: whether they're downloaded yet.
const ownOnDevice = new Set();
function ownTagText(m) {
  const s = deviceState(m.id);
  if (s.status === 'loading') { const pct = ownPercent(s); return pct === null ? 'Getting ready' : `Downloading · ${pct}%`; }
  if (s.status === 'ready' || ownOnDevice.has(m.id)) {
    const n = s.info?.parameters;
    if (n) return `On this device · ${(n / 1e6).toFixed(1)} million parameters`;
    if (m.open) return `On this device · ${m.open.base}${s.device === 'webgpu' ? ' · graphics chip' : s.device === 'wasm' ? ' · processor' : ''}`;
    return 'On this device';
  }
  if (s.status === 'error') return m.open?.gpu && /graphics chip/.test(s.error) ? 'Needs a graphics chip this browser can use' : "Couldn't download. Try again";
  return `Downloads once · about ${sizeText(m.size)}${m.open?.gpu ? ' · needs a graphics chip' : ''}`;
}
// Claude's row: whether it's switched on here, and that it counts toward the limits.
const claudeTags = () => `<span class="tags">${brainKind === 'none'
  ? `<span class="tag lock">${icon('i-lock')}Needs a Claude key</span>` : `<span class="tag ok">${icon('i-check')}Switched on</span>`}` +
  '<span class="tag">Counts toward the limits</span></span>';
const ownTags = (m) => `<span class="tags"><span class="tag ok">${icon('i-check')}Free · works offline</span>` +
  `<span class="tag" data-own-tag="${m.id}">${escapeHtml(ownTagText(m))}</span></span>`;
// Looks in this device's storage for the models downloaded before.
async function checkOwnFiles() {
  await Promise.all(DEVICE_MODELS.map(async (m) => {
    if (await (m.open ? openDownloaded(m.id) : isDownloaded(m.id))) ownOnDevice.add(m.id);
    else if (deviceState(m.id).status !== 'ready') ownOnDevice.delete(m.id);
  }));
  for (const m of DEVICE_MODELS) for (const el of $$(`[data-own-tag="${m.id}"]`)) el.textContent = ownTagText(m);
}

function modelRow(m, c) {
  const on = m.id === c.model;
  const l = levelOf(levelFor(m.id));
  return `<div class="menu-item"><button type="button" class="menu-row${on ? ' on' : ''}" data-model="${m.id}" aria-pressed="${on}">` +
    `<span class="model-badge">${escapeHtml(m.badge || m.id)}</span>` +
    `<span class="menu-text"><strong>${escapeHtml(m.name)}</strong><small>${escapeHtml(m.blurb)}</small>${m.own || m.open ? ownTags(m) : claudeTags()}</span></button>` +
    `<button type="button" class="level-pill${l.id === 'megacode' ? ' mega' : ''}" data-levels="${m.id}" aria-label="${escapeHtml(m.name)} levels, now ${escapeHtml(l.name)}">` +
    `${escapeHtml(l.name)}${icon('i-chev')}</button></div>`;
}

// The third choice: Auto, which has no levels of its own.
function autoRow(c) {
  const on = Boolean(c.auto);
  return `<div class="menu-item"><button type="button" class="menu-row auto${on ? ' on' : ''}" data-model="${AUTO}" aria-pressed="${on}">` +
    `<span class="model-badge">${icon('i-auto')}</span>` +
    `<span class="menu-text"><strong>${escapeHtml(AUTO_INFO.name)}</strong><small>${escapeHtml(AUTO_INFO.blurb)}</small>` +
    `<span class="tags"><span class="tag">Amboola 2.1 or 4.4</span><span class="tag">Fast, Medium or High</span></span></span></button></div>`;
}

function levelRow(m, l, current) {
  const locked = l.needs === 'github' && !hasGitHub();
  const on = l.id === current;
  let tags = '';
  if (l.needs === 'github') tags += locked ? `<span class="tag lock">${icon('i-lock')}Needs GitHub</span>` : `<span class="tag ok">${icon('i-check')}GitHub connected</span>`;
  if (l.cost > 1 && m.cloud) tags += `<span class="tag">Counts as ${l.cost} messages</span>`;
  return `<button type="button" class="menu-row level${on ? ' on' : ''}${locked ? ' locked' : ''}${l.id === 'megacode' ? ' mega' : ''}" data-level="${l.id}" data-for="${m.id}" aria-pressed="${on}">` +
    `<span class="level-icon">${icon(LEVEL_ICONS[l.id] || 'i-gauge')}</span>` +
    `<span class="menu-text"><strong>${escapeHtml(l.name)}</strong><small>${escapeHtml(m.levelBlurbs?.[l.id] || l.blurb)}</small>${tags ? `<span class="tags">${tags}</span>` : ''}</span>` +
    `${on ? `<span class="menu-check">${icon('i-check')}</span>` : ''}</button>`;
}

// A model that comes with the update that's ready: pressing it shows the update.
const soonRow = (m) => `<div class="menu-item"><button type="button" class="menu-row soon" data-soon="${escapeHtml(m.id)}">` +
  `<span class="model-badge">${escapeHtml(m.id)}</span><span class="menu-text"><strong>${escapeHtml(m.name)}</strong><small>${escapeHtml(m.blurb || '')}</small>` +
  `<span class="tags"><span class="tag new">New</span><span class="tag">${icon('i-download')}Update to get it</span></span></span></button></div>`;

function renderModelMenu() {
  const menu = $('#model-menu');
  if (ui.menu.view === 'levels') {
    const m = modelOf(ui.menu.model);
    menu.innerHTML = `<div class="menu-head"><button type="button" class="icon-btn" data-menu-back aria-label="Back to models">${icon('i-back')}</button>` +
      `<div><strong>${escapeHtml(m.name)}</strong><small>Pick a level</small></div></div>` +
      `<div class="menu-list">${LEVELS.map((l) => levelRow(m, l, levelFor(m.id))).join('')}</div>`;
  } else {
    const c = choice();
    const coming = comingModels();
    const soon = coming.length ? '<p class="menu-title">New · comes with the update</p><div class="menu-list">' + coming.map((m) => soonRow(m)).join('') + '</div>' : '';
    menu.innerHTML = `${soon}<p class="menu-title">Amboola · on your device</p><div class="menu-list">${OPEN_LIST.map((m) => modelRow(m, c)).join('')}${autoRow(c)}</div>` +
      `<p class="menu-title">Trained from zero by Amboola · on your device</p><div class="menu-list">${OWN_MODELS.map((m) => modelRow(m, c)).join('')}</div>` +
      `<p class="menu-title">Extra · needs a Claude key or server</p><div class="menu-list">${CLAUDE_LIST.map((m) => modelRow(m, c)).join('')}</div>` +
      '<p class="menu-tip">Double-click a model to see its levels.</p>';
    checkOwnFiles();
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
  // A model clicked once counts even when the menu closes before the double-click wait ends.
  if (ui.menu.pending) setModel(ui.menu.pending);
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
  ui.menu.pending = null;
  const id = row.dataset.model;
  // Auto has no levels: a double-click just picks it (the menu stays open in between,
  // so the second click can't land on whatever is under the menu).
  if (clicks >= 2) { if (id === AUTO) pickModel(id); else showLevels(id); return; }
  for (const r of $$('#model-menu [data-model]')) {
    r.classList.toggle('on', r === row);
    r.setAttribute('aria-pressed', String(r === row));
  }
  if (clicks === 0) { pickModel(id); return; } // from the keyboard: no double-click to wait for
  ui.menu.pending = id;
  ui.menu.timer = setTimeout(() => pickModel(id), 300);
}
function setModel(id) {
  ui.menu.pending = null;
  const was = prefs.model;
  prefs.model = id;
  savePrefs();
  renderModelButton();
  renderUsage();
  if (id === AUTO && was !== AUTO) toast('Auto is on. For each message it picks Amboola 2.1, 4.4 or 4.5, and how hard it thinks. It runs on your device and is free.');
  if (onDevice(id) && id !== was) {
    const m = modelOf(id);
    toast(deviceHas(id) ? `${m.name} is on. It runs on this device: free, no limits, and it works offline.`
      : `${m.name} is on. ${m.open?.gpu ? 'It needs a graphics chip this browser can use. ' : ''}It downloads once (about ${sizeText(m.size)})${isOpen(id) ? ' with your first message' : ''}, then runs on this device: free, no limits, and it works offline.`);
    preload(id);
  }
  warmPicked();
  if (isClaude(id) && id !== was) brain.then((b) => { if (b.kind === 'none') toast('Claude needs a Claude API key. Add one in Settings, under Claude.'); });
}
function pickModel(id) {
  setModel(id);
  closeMenu(true);
}
function showLevels(id) {
  clearTimeout(ui.menu.timer);
  ui.menu.pending = null;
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
  const was = prefs.model;
  prefs.model = modelId;
  prefs.levels[modelId] = l.id;
  savePrefs();
  renderModelButton();
  renderUsage();
  closeMenu(true);
  if (onDevice(modelId)) {
    if (was !== modelId) preload(modelId);
    warmPicked();
    if (modelId === '4.5' && (l.id === 'megacode' || l.id === 'high')) {
      toast(`${l.id === 'megacode' ? 'MEGAcode is on.' : 'High is on. In Coding mode'} ${modelOf(modelId).name} makes realistic 3D games with Amboola's 3D kit, and apps, as pro builds: planned, written, tested, fixed and reviewed, in about 15 minutes. It needs a graphics chip.`);
    } else if (openPro({ model: modelId, level: l.id, mode: 'coding' })) {
      toast(l.id === 'megacode' ? `MEGAcode is on. ${modelOf(modelId).name} makes games Amboola's game kit knows in seconds, and builds other apps and games as a pro build: planned, written, tested, fixed and reviewed, in about 10 minutes.`
        : `High is on. In Coding mode ${modelOf(modelId).name} makes pro builds: planned, written, tested, fixed and reviewed, in about 10 minutes.`);
    } else if (l.id === 'megacode') {
      toast(isOwn(modelId) ? `MEGAcode is on. ${modelOf(modelId).name} makes games with Amboola's game kit: racing, platformers, space shooters, snake and more.`
        : `MEGAcode is on. ${modelOf(modelId).name} makes games with Amboola's game kit in seconds, and builds other apps itself.`);
    }
  } else if (l.cost > 1) toast(`${l.name} is on. It can take about 10 minutes and counts as ${l.cost} messages.`);
}

// ---------- Chat and Coding mode ----------
function setMode(mode) {
  closeNav();
  if (prefs.mode === mode) return;
  prefs.mode = mode;
  savePrefs();
  renderMode();
  warmPicked();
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

// The page to run: the program with its loops guarded (see loopguard.js) and the shim
// (and the probe, see Tests) put in right after <head>, on the same line, so error
// line numbers match the program's lines. A program that uses Amboola's 3D kit or
// Three.js gets them there too, in an import map (kit3d/imports.js).
function runDoc(program, probe = '') {
  const code = guardLoops(program);
  const im = withImports(code);
  return atHead(im ? im.code : code, RUN_SHIM + probe + (im?.tag || ''));
}
// The page with `add` right after its <head> (or its <html>, or at the start).
function atHead(code, add) {
  const after = (re) => {
    const at = code.search(re);
    if (at < 0) return null;
    const end = code.indexOf('>', at) + 1;
    return code.slice(0, end) + add + code.slice(end);
  };
  return after(/<head[\s>]/i) ?? after(/<html[\s>]/i) ?? after(/<!doctype[\s>]/i) ?? add + code;
}
const runTitle = () => programTitle(ui.runCode);

// from: { chat, reply } when the program came from a reply, so Fix can send its errors.
function openRun(code, from = null) {
  ui.runCode = code;
  ui.runFrom = from;
  $('#run-heading').textContent = runTitle() || 'Preview';
  openModal('run-modal');
  startRun();
}
function startRun() {
  const frame = $('#run-frame');
  frame.removeAttribute('srcdoc');
  const run = { token: uid(), errors: [] };
  ui.run = run;
  renderRunErrors();
  const reading = filesFor(ui.runCode); // a 3D game, the first time: the kit's files
  if (reading) { reading.then(() => { if (ui.run === run) frame.srcdoc = runDoc(ui.runCode, probeScript(run.token, false)); }); return; }
  frame.srcdoc = runDoc(ui.runCode, probeScript(run.token, false));
}
function stopRun() {
  $('#run-frame').removeAttribute('srcdoc');
  ui.run = null;
  ui.runFrom = null;
  $('#run-errors').hidden = true;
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
    // A 3D game is saved with the kit and Three.js in it, so the file works anywhere.
    let code = ui.runCode;
    if (wants3d(code)) {
      await prepare3d();
      const im = withImports(code);
      if (im) code = atHead(im.code, im.tag);
    }
    downloadBlob(new Blob([code]), name);
    toast(`Saved ${name}`);
  } catch {
    toast("Couldn't download here. Copy the code instead.");
  }
}

// ---------- Tests ----------
// Like a coding agent running what it wrote, the app tests every program Amboola
// writes or changes in Coding mode. It opens the program in a small test window,
// and the probe below plays it for a few seconds: it types into the first text box,
// clicks Start, presses Enter, Space, the arrow keys and W A S D, and taps and drags,
// while it reports every error. When the test finds problems (or some of Amboola's
// changes didn't fit the program), the app sends Amboola a test report and Amboola
// fixes the program: up to CONFIG.coding.autoFixRounds times in a row on its own, and
// after that when the person presses Fix. Each fix counts as 1 message.
// The test window stays on the screen while it runs, because browsers pause
// animations in frames nobody can see, and tests wait while the tab is hidden.

// The probe, a one-line script put into the page after the shim. It reports errors
// to the app (with the token, so other frames can't pretend to be it) and, in a test,
// plays the page once it has loaded. It never runs in Amboola's own page.
// It also defines the loop guard (see loopguard.js): when one stretch of the page's
// code (one task, ended by a message posted to itself) keeps a loop going for over
// 3 seconds, the guard stops it with an EndlessLoop error naming the loop's line, and
// that loop stops at once if it runs again, so the page (and Amboola) keeps responding.
// A test step's click (findEl) goes to a button, link or other control whose text is the
// step's, else to something else that shows exactly that text (a card, a square), else to
// a control whose text holds it or a short text that does (never a heading: "Rock Paper
// Scissors" isn't a Rock button), else to one whose id or class names it, else to the one
// control that shares the most words with it (a step's "Add Note" for the page's "Save Note").
const PROBE = String.raw`(()=>{
const T=__TOKEN__,TEST=__TEST__,STEPS=__STEPS__;
const say=(kind,o)=>{try{parent.postMessage(Object.assign({amboolaTest:T,kind:kind},o||{}),'*');}catch(e){}};
const str=(x)=>{try{if(x instanceof Error){return x.name&&x.message?x.name+': '+x.message:String(x);}if(x&&typeof x==='object'){return JSON.stringify(x).slice(0,300);}return String(x);}catch(e){return String(x);}};
let lpArmed=false,lpSince=0,lpN=0,lpAny=false;const lpStopped={};
const lpCh=new MessageChannel();lpCh.port1.onmessage=()=>{lpArmed=false;};
const lpStop=(line)=>{lpStopped[line]=1;lpAny=true;const e=new Error('the loop on line '+line+' ran for over 3 seconds without finishing, so the app stopped it');e.name='EndlessLoop';e.amboolaLine=line;return e;};
try{Object.defineProperty(window,'__amboolaLoop',{value:(line)=>{if(lpAny&&lpStopped[line]){throw lpStop(line);}if(!lpArmed){lpArmed=true;lpSince=performance.now();lpCh.port2.postMessage(0);}else if((++lpN&127)===0&&performance.now()-lpSince>3000){throw lpStop(line);}return true;}});}catch(e){}
const lineOf=(x)=>{try{return x&&x.amboolaLine||0;}catch(e){return 0;}};
say('hello');
addEventListener('error',(e)=>{
const t=e.target;
if(t&&t!==window&&t.tagName){
if(t.tagName==='SCRIPT'){say('load',{message:t.src?"Couldn't load the script "+t.src:"A module script couldn't load one of the files it imports"});}
else if(t.tagName==='LINK'&&/stylesheet/i.test(t.rel||'')){say('load',{message:"Couldn't load the stylesheet "+t.href});}
return;
}
const L=lineOf(e.error);
say('error',{message:String(e.message||str(e.error)||'Error'),line:L||e.lineno||0,col:L?0:e.colno||0,file:String(e.filename||'').replace(/^(data:[^,]{0,80}?;name=[^;,]+)[\s\S]*$/,'$1').slice(0,300)});
},true);
addEventListener('unhandledrejection',(e)=>{const L=lineOf(e.reason);say('error',Object.assign({message:'Uncaught (in promise) '+str(e.reason)},L?{line:L,file:'about:srcdoc'}:{}));});
document.addEventListener('securitypolicyviolation',(e)=>{say('blocked',{message:String(e.blockedURI||e.violatedDirective||'')});});
const ce=console.error;
console.error=function(){say('console',{message:[].map.call(arguments,str).join(' ').slice(0,500)});return ce.apply(this,arguments);};
for(const n of ['alert','confirm','prompt']){const f=window[n];window[n]=function(){say('modal',{message:n});return f?f.apply(window,arguments):undefined;};}
let poked=false;
addEventListener('load',()=>{say('loaded');if(TEST){setTimeout(play,STEPS?500:700);}});
if(!TEST){return;}
setInterval(()=>say('alive'),400);
setTimeout(()=>play(),6000);
const vis=(el)=>{if(!el||!el.getBoundingClientRect){return false;}const r=el.getBoundingClientRect();if(r.width<4||r.height<4||r.bottom<0||r.right<0||r.top>innerHeight||r.left>innerWidth){return false;}const s=getComputedStyle(el);return s.visibility!=='hidden'&&s.display!=='none'&&Number(s.opacity)>0.05;};
const mid=(el)=>{const r=el.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2];};
const ptr=(el,type,x,y)=>{try{const P=type.indexOf('pointer')===0&&window.PointerEvent?PointerEvent:MouseEvent;el.dispatchEvent(new P(type,{bubbles:true,cancelable:true,composed:true,view:window,clientX:x,clientY:y,screenX:x,screenY:y,button:0,buttons:/down|move/.test(type)?1:0,pointerId:1,pointerType:'mouse',isPrimary:true}));}catch(e){}};
const tap=(el)=>{if(!el){return;}const p=mid(el);ptr(el,'pointerdown',p[0],p[1]);ptr(el,'mousedown',p[0],p[1]);ptr(el,'pointerup',p[0],p[1]);ptr(el,'mouseup',p[0],p[1]);try{if(typeof el.click==='function'){el.click();}else{ptr(el,'click',p[0],p[1]);}}catch(e){}};
const KC={Enter:13,' ':32,ArrowLeft:37,ArrowUp:38,ArrowRight:39,ArrowDown:40,a:65,d:68,s:83,w:87};
const KN={Enter:'Enter',' ':'Space',ArrowLeft:'ArrowLeft',ArrowUp:'ArrowUp',ArrowRight:'ArrowRight',ArrowDown:'ArrowDown',a:'KeyA',d:'KeyD',s:'KeyS',w:'KeyW'};
const key=(type,k,el)=>{try{const code=KN[k]||(k.length===1?(/[0-9]/.test(k)?'Digit'+k:'Key'+k.toUpperCase()):k);const kc=KC[k]||(k.length===1?k.toUpperCase().charCodeAt(0):({Escape:27,Tab:9,Backspace:8})[k]||0);const ev=new KeyboardEvent(type,{key:k,code:code,bubbles:true,cancelable:true,composed:true,view:window});Object.defineProperty(ev,'keyCode',{get:()=>kc});Object.defineProperty(ev,'which',{get:()=>kc});(el||document.activeElement||document.body||document).dispatchEvent(ev);}catch(e){}};
const press=(k,ms,el)=>{key('keydown',k,el);setTimeout(()=>key('keyup',k,el),ms||90);};
const START=/\b(start|play|begin|go|new game|tap|click|launch|continue|ready|restart|again|starten|jugar|jouer|iniciar)\b/i;
const label=(el)=>String(el.textContent||el.value||el.getAttribute('aria-label')||el.title||'').slice(0,80);
const startButton=()=>[...document.querySelectorAll('button,[role=button],a,input[type=button],input[type=submit],.btn,.button,[onclick]')].find((el)=>vis(el)&&!el.disabled&&START.test(label(el)));
const mainEl=()=>[...document.querySelectorAll('canvas')].filter(vis).sort((a,b)=>b.clientWidth*b.clientHeight-a.clientWidth*a.clientHeight)[0]||document.elementFromPoint(innerWidth/2,innerHeight/2)||document.body;
const typeIn=()=>{
const f=[...document.querySelectorAll('input,textarea')].find((el)=>vis(el)&&!el.disabled&&!el.readOnly&&(el.tagName==='TEXTAREA'||el.type==='text'||el.type==='search'));
if(!f){return;}
try{const d=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(f),'value');if(d&&d.set){d.set.call(f,'Test');}else{f.value='Test';}}catch(e){f.value='Test';}
f.dispatchEvent(new Event('input',{bubbles:true}));
f.dispatchEvent(new Event('change',{bubbles:true}));
press('Enter',60,f);
if(f.form){f.form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));}
else{const b=[...document.querySelectorAll('button,[role=button],input[type=button]')].find((el)=>vis(el)&&/^\s*(\+|add|save|ok|create|send|submit|go)\b/i.test(label(el)));if(b){tap(b);}}
};
const drag=()=>{const el=mainEl();const p=mid(el);ptr(el,'pointerdown',p[0],p[1]);ptr(el,'mousedown',p[0],p[1]);for(let k=1;k<=4;k++){setTimeout(()=>{ptr(el,'pointermove',p[0]+k*15,p[1]+k*8);ptr(el,'mousemove',p[0]+k*15,p[1]+k*8);},k*40);}setTimeout(()=>{ptr(el,'pointerup',p[0]+60,p[1]+32);ptr(el,'mouseup',p[0]+60,p[1]+32);},220);};
const seen=()=>{const b=document.body;if(!b){return false;}if(String(b.innerText||'').trim()){return true;}return [...document.querySelectorAll('canvas,svg,img,video,iframe,input,button,textarea,select,object,embed')].some((el)=>{const r=el.getBoundingClientRect();return r.width>=16&&r.height>=16;});};
function poke(){
if(poked){return;}
poked=true;
const steps=[[0,typeIn],[250,()=>{const b=startButton();tap(b||document.elementFromPoint(innerWidth/2,innerHeight/2)||document.body);}],[550,()=>{press('Enter');press(' ');}],[800,()=>press('ArrowUp',450)],[1300,()=>press('ArrowRight',400)],[1750,()=>press('ArrowLeft',300)],[2100,()=>{press('w',200);press('d',200);}],[2400,()=>{press('s',150);press('a',150);press('ArrowDown',150);}],[2650,drag],[3100,()=>{const b=startButton();if(b){tap(b);}tap(mainEl());}],[3500,()=>say('look',{visible:seen()})]];
for(const s of steps){setTimeout(()=>{try{s[1]();}catch(e){}},s[0]);}
}
function play(){if(STEPS){runSteps();}else{poke();}}
const sleep=(ms)=>new Promise((r)=>setTimeout(r,ms));
const norm=(x)=>String(x==null?'':x).replace(/\s+/g,' ').trim().toLowerCase();
const shown=(el)=>{if(!el||!el.getBoundingClientRect){return false;}const r=el.getBoundingClientRect();if(r.width<2||r.height<2){return false;}const s=getComputedStyle(el);return s.visibility!=='hidden'&&s.display!=='none';};
const textNow=()=>{const b=document.body;const v=[].map.call(document.querySelectorAll('input,textarea,select,output'),(el)=>String(el.value||'')).join(' ');return norm((b?String(b.innerText||''):'')+' '+v);};
const labelOf=(el)=>norm(el.innerText||el.textContent||el.value||el.getAttribute('aria-label')||el.title||el.getAttribute('alt')||'');
const classOf=(el)=>norm(el.className&&el.className.baseVal!==undefined?el.className.baseVal:el.className||'');
const findEl=(text)=>{const n=norm(text);if(!n){return null;}const ctl=[].slice.call(document.querySelectorAll('button,[role=button],a,input[type=button],input[type=submit],input[type=checkbox],input[type=radio],label,summary,.btn,.button,[onclick],[tabindex]')).filter(shown);const leaves=[].slice.call(document.querySelectorAll('body *')).filter((el)=>shown(el)&&!el.children.length&&!/^(SCRIPT|STYLE|OPTION)$/.test(el.tagName));const short=(el)=>!/^H[1-6]$/.test(el.tagName)&&labelOf(el).split(' ').length<=3;const whole=(l)=>l===n;const part=(l)=>l.indexOf(n)>=0;for(const [same,list] of [[whole,ctl],[whole,leaves],[part,ctl],[part,leaves.filter(short)]]){const hit=list.find((el)=>same(labelOf(el)));if(hit){return hit;}}const w=' '+n.replace(/\s+/g,' ')+' ';const named=[].slice.call(document.querySelectorAll('body *')).filter(shown).find((el)=>(' '+norm(String(el.id||'')+' '+classOf(el)).replace(/[-_]/g,' ')+' ').indexOf(w)>=0);if(named){return named;}const words=(x)=>x.split(/[^a-z0-9]+/).filter((v)=>v.length>2&&!/^(the|and|for|your|with|button)$/.test(v));const want=words(n);let best=null;let most=0;let tie=false;for(const el of ctl){const has=words(labelOf(el));const k=want.filter((v)=>has.indexOf(v)>=0).length;if(k>most){best=el;most=k;tie=false;}else if(k&&k===most){tie=true;}}return tie?null:best;};
const tilesNow=()=>{const groups=new Map();for(const el of document.querySelectorAll('body *')){if(!shown(el)||/^(SCRIPT|STYLE|BR|OPTION)$/.test(el.tagName)){continue;}const r=el.getBoundingClientRect();if(r.width<14||r.height<14||r.width>innerWidth*0.7||r.height>innerHeight*0.7){continue;}const k=el.tagName+'|'+classOf(el).split(' ').filter((c)=>c&&!/^(x|o|flipped|flip|open|matched|match|revealed|active|selected|taken|show|shown|hidden|done|on|off|win|winner|disabled|correct|wrong)$/.test(c)).sort().join('.')+'|'+Math.round(r.width/8)+'x'+Math.round(r.height/8);if(!groups.has(k)){groups.set(k,[]);}groups.get(k).push(el);}return [...groups.values()].filter((g)=>g.length>=3).sort((a,b)=>b.length-a.length)[0]||[];};
const fieldFor=(name)=>{const fs=[].slice.call(document.querySelectorAll('input,textarea')).filter((el)=>shown(el)&&!el.disabled&&!el.readOnly&&!/^(button|submit|checkbox|radio|color|range|file|hidden|reset|image)$/i.test(el.type||''));const n=norm(name);if(!n){return fs[0]||null;}const about=(el)=>{const l=el.id?document.querySelector('label[for="'+String(el.id).replace(/["\\]/g,'')+'"]'):null;const w=el.closest('label');return norm([el.placeholder,el.getAttribute('aria-label'),el.name,el.id,el.title,l?l.textContent:'',w?w.textContent:''].join(' ')).replace(/[-_]/g,' ');};return fs.find((el)=>about(el).indexOf(n)>=0)||fs[0]||null;};
const setValue=(f,v)=>{try{f.focus();}catch(e){}try{const d=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(f),'value');if(d&&d.set){d.set.call(f,v);}else{f.value=v;}}catch(e){f.value=v;}f.dispatchEvent(new Event('input',{bubbles:true}));f.dispatchEvent(new Event('change',{bubbles:true}));};
const hash=(x)=>{let h=0;for(let i=0;i<x.length;i+=3){h=(h*31+x.charCodeAt(i))|0;}return h;};
const snap=()=>{let x=textNow()+'|'+(document.body?hash(document.body.innerHTML):0);for(const c of [].slice.call(document.querySelectorAll('canvas')).filter(shown).slice(0,3)){try{x+='|'+hash(c.toDataURL());}catch(e){}}return x;};
const hasText=(want)=>{const w=norm(want);const t=textNow();if(/^-?\d+(\.\d+)?$/.test(w)){return new RegExp('(^|[^\\d.])'+w.replace('.','\\.')+'(\\.0+)?(?!\\.?\\d)').test(t);}return t.indexOf(w)>=0;};
let stepped=false;
async function runSteps(){
if(stepped){return;}
stepped=true;
let before=snap();
for(let i=0;i<STEPS.length;i++){
const s=STEPS[i];
const fail=(why)=>say('steps',{ok:false,n:i+1,line:String(s.line||'').slice(0,120),why:why,shows:String(document.body?document.body.innerText||'':'').replace(/\s+/g,' ').trim().slice(0,160)});
try{
if(s.act==='wait'){await sleep(Math.min(3000,Number(s.ms)||300));continue;}
if(s.act==='see'||s.act==='notSee'){let ok=false;for(let k=0;k<10&&!ok;k++){ok=hasText(s.text)===(s.act==='see');if(!ok){await sleep(100);}}if(!ok){fail(s.act==='see'?'the page doesn\'t show "'+s.text+'"':'the page still shows "'+s.text+'"');return;}continue;}
if(s.act==='change'){let ok=false;for(let k=0;k<12&&!ok;k++){ok=snap()!==before;if(!ok){await sleep(100);}}if(!ok){fail('nothing on the page changed');return;}continue;}
before=snap();
if(s.act==='type'){const f=fieldFor(s.into);if(!f){fail('there\'s no text box to type in');return;}setValue(f,String(s.text));}
else if(s.nth){const g=tilesNow();const el=s.nth<0?g[g.length-1]:g[s.nth-1];if(!el){fail(g.length?'there are only '+g.length+' of them':'there\'s no set of cards, squares or buttons to pick from');return;}tap(el);}
else{const k=s.act==='press'?s.key:'';const el=!k||k.length===1?findEl(s.text):null;if(el){tap(el);}else if(k){press(k,80,document.activeElement||document.body);}else{fail('there\'s no button or anything else that shows "'+s.text+'"');return;}}
await sleep(250);
}catch(e){fail('the step went wrong: '+str(e));return;}
}
say('steps',{ok:true,count:STEPS.length});
}
})();`.replace(/\n/g, '');
// steps: the program's own test steps (program.js: parseTest), played instead of the usual
// taps, on a fresh copy of the page. (A function replaces them, so no $ in them is special.)
const probeScript = (token, test, steps = null) => `<script>${PROBE.replace('__TOKEN__', JSON.stringify(token)).replace('__TEST__', String(Boolean(test)))
  .replace('__STEPS__', () => (steps?.length ? JSON.stringify(steps).replace(/</g, '\\u003c') : 'null'))}</script>`;

// Problems that come from the preview, not from the program: sound and full screen
// need a real click, pointer lock and saving are blocked in the sealed box, and
// some graphics cards can't make a WebGL context.
const HARMLESS = /NotAllowedError|user (gesture|activation)|pointer ?lock|fullscreen|permissions check failed|play\(\)|autoplay|ResizeObserver loop|^(uncaught )?script error\.?$|webgl context|creating webgl|audiocontext|sandboxed|allow-same-origin|allow-modals/i;

// The probe's raw reports as a short list of problems: harmless ones left out,
// repeats counted, at most 6, each with the line of the program it happened on.
function cleanErrors(raw, code) {
  const lines = String(code).split('\n');
  const found = new Map();
  for (const e of raw) {
    let message = String(e.message || '').replace(/\s+/g, ' ').trim().slice(0, 300);
    if (!message || HARMLESS.test(message)) continue;
    if (e.kind === 'console') message = `console.error: ${message}`;
    if (e.kind === 'modal') message = `${message}() was called, but the preview doesn't show pop-ups`;
    const inPage = /^about:srcdoc/.test(e.file || ''); // the program's own page, so its lines match
    const line = inPage && e.line > 0 && e.line <= lines.length ? e.line : 0;
    const key = `${message}|${line}`;
    const old = found.get(key);
    if (old) { old.count += 1; continue; }
    found.set(key, {
      kind: e.kind,
      message,
      line,
      at: line ? lines[line - 1].trim().slice(0, 160) : '',
      file: e.file && !inPage ? fileName(e.file).slice(0, 200) : '',
      count: 1,
    });
  }
  return [...found.values()].slice(0, 6);
}

const tests = { queue: [], current: null, focusBack: null };

// Tests the program a finished reply wrote or changed. Returns false when the reply
// has no program to test. Changes that didn't fit go to Amboola even when nothing changed.
function testReply(chat, reply) {
  const history = programsOf(chat);
  const step = history.steps.get(chat.messages.indexOf(reply));
  if (!step?.code?.trim()) return false;
  const changed = step.whole || step.edits.some((e) => e.results.some((r) => r.ok));
  // The program's own test steps (program.js: parseTest), played after the usual test.
  const steps = changed ? parseTest(history.test) : [];
  reply.test = { state: changed ? 'waiting' : 'skipped', title: programTitle(step.code), errors: [], failed: failedChanges(step), steps: steps.length };
  if (changed) tests.queue.push({ chat, reply, code: step.code, steps });
  setTimeout(() => (changed ? nextTest() : afterTest(chat, reply)), 0);
  return true;
}

// While a test runs, a note in storage says which reply it is for. If the page is
// opened again and the note is still there, the test froze the page for good (in a
// way the loop guard couldn't stop), so that test fails instead of running again.
const testingKey = () => `testing:${profile.id}`;
const FROZE = 'The test froze the page and never finished (an endless loop, or code that is far too slow)';
function frozenTest() {
  const note = store.get(testingKey(), null);
  if (!note) return false;
  store.remove(testingKey());
  const reply = chats.find((c) => c.id === note.chat)?.messages.find((m) => m.role === 'assistant' && m.startedAt === note.reply);
  if (!reply?.test) return false;
  reply.test = { ...reply.test, state: 'failed', errors: [{ kind: 'frozen', message: FROZE, line: 0, at: '', file: '', count: 1 }], next: 'froze' };
  return true;
}
// Closing the page normally isn't a freeze.
addEventListener('pagehide', () => { if (tests.current && profile) store.remove(testingKey()); });

function nextTest() {
  if (tests.current || !profile) return;
  if (document.hidden) { checkHidden(); return; }
  const job = tests.queue.shift();
  if (!job) return;
  if (!chats.includes(job.chat) || !job.chat.messages.includes(job.reply)) { nextTest(); return; } // deleted meanwhile
  // A 3D game waits for the kit's files (read the first time), so its seconds of play aren't spent loading.
  const reading = filesFor(job.code);
  if (reading) { tests.queue.unshift(job); reading.then(nextTest); return; }
  Object.assign(job, { token: uid(), raw: [], blocked: [], heard: 0, alive: 0, loaded: false, visible: null, started: Date.now(), pass: 1, found: [], blockedAll: [], heardAny: false, stepped: null });
  tests.current = job;
  store.set(testingKey(), { chat: job.chat.id, reply: job.reply.startedAt });
  job.reply.test.state = 'running';
  paintMessage(job.chat, job.reply);
  const title = job.reply.test.title || 'the program';
  $('#test-bay-name').textContent = `Testing “${title}”`;
  $('#test-bay-chat').textContent = job.chat.id === ui.currentId ? 'Playing it for a few seconds' : `In “${job.chat.title}”`;
  $('#test-bay').hidden = false;
  $('#test-frame').srcdoc = runDoc(job.code, probeScript(job.token, true));
  job.deadline = setTimeout(() => endTest(job), 14000);
}

function onTestProbe(job, d) {
  job.heard = Date.now();
  switch (d.kind) {
    case 'alive': job.alive = Date.now(); break;
    case 'loaded': job.loaded = true; break;
    case 'blocked': job.blocked.push(String(d.message || '')); break;
    case 'look':
      job.visible = d.visible !== false;
      clearTimeout(job.deadline);
      job.deadline = setTimeout(() => endTest(job), 1200); // errors from the last taps still count
      break;
    case 'steps':
      job.stepped = d;
      clearTimeout(job.deadline);
      job.deadline = setTimeout(() => endTest(job), 400); // errors from the last step still count
      break;
    case 'error': case 'console': case 'load': case 'modal':
      if (job.raw.length < 300) job.raw.push(d);
      break;
    default: break;
  }
}

// How long the program's own test steps may take: a wait as long as it says, a check up
// to about a second (it looks again for a moment), anything else less than half a second.
const stepsMs = (steps) => steps.reduce((n, s) => n + (s.act === 'wait' ? s.ms : /^(see|notSee|change)$/.test(s.act) ? 1300 : 450), 0);
// A test step that failed, as the person and Amboola read it.
const stepProblem = (d) => `Your test step ${d.n} (${d.line}) failed: ${d.why}${d.shows ? `. The page shows: “${d.shows}”` : ''}`;

// Ends a test: its first part (the usual taps), then, when the program has its own test
// steps, a second part that plays them on a fresh copy of the page. again: put it back in
// the queue (the tab was hidden, so the test window was paused and the result wouldn't be fair).
function endTest(job, again = false) {
  if (tests.current !== job) return;
  clearTimeout(job.deadline);
  const t = job.reply.test;
  if (!again) {
    // What this part found.
    const raw = [...job.raw];
    const frozen = job.heard && Date.now() - Math.max(job.alive, job.heard) > 2500;
    if (frozen) raw.push({ kind: 'frozen', message: 'The page stopped responding during the test (an endless loop, or code that is far too slow)' });
    if (job.visible === false) raw.push({ kind: 'blank', message: 'Nothing showed on the page: it stayed blank' });
    if (job.pass === 2 && job.heard && !frozen) {
      if (!job.stepped) raw.push({ kind: 'step', message: "Your test steps didn't finish" });
      else if (!job.stepped.ok) raw.push({ kind: 'step', message: stepProblem(job.stepped) });
    }
    job.found.push(...raw);
    job.blockedAll.push(...job.blocked);
    job.heardAny = job.heardAny || Boolean(job.heard);
    // Then the program's own test steps, unless the page froze or never ran.
    if (job.pass === 1 && job.steps?.length && job.heard && !frozen) {
      Object.assign(job, { pass: 2, token: uid(), raw: [], blocked: [], heard: 0, alive: 0, loaded: false, visible: null, stepped: null });
      $('#test-bay-chat').textContent = `Playing its ${plural(job.steps.length, 'test step')}`;
      $('#test-frame').srcdoc = runDoc(job.code, probeScript(job.token, true, job.steps));
      job.deadline = setTimeout(() => endTest(job), 5000 + stepsMs(job.steps));
      return;
    }
  }
  tests.current = null;
  store.remove(testingKey());
  $('#test-frame').removeAttribute('srcdoc');
  $('#test-bay').hidden = true;
  if (again) {
    t.state = 'waiting';
    tests.queue.unshift(job);
    paintMessage(job.chat, job.reply);
    return;
  }
  t.errors = cleanErrors(job.found, job.code);
  t.blocked = [...new Set(job.blockedAll.map((u) => { try { return new URL(u).hostname; } catch { return u; } }).filter(Boolean))].slice(0, 3);
  t.state = !job.heardAny ? 'skipped' : t.blocked.length ? 'limited' : t.errors.length ? 'failed' : 'passed';
  t.stepsPassed = job.pass === 2 && job.stepped?.ok === true;
  afterTest(job.chat, job.reply);
  nextTest();
}

// One chat's tests only (a job that was stopped): the other chats' tests go on.
function dropTests(chat) {
  const dropped = tests.queue.filter((j) => j.chat === chat).map((j) => j.reply);
  for (const m of chat.messages) if (m.test?.quick && m.test.state === 'running') dropped.push(m); // a quick check (checkHidden)
  tests.queue = tests.queue.filter((j) => j.chat !== chat);
  if (tests.current?.chat === chat) {
    dropped.push(tests.current.reply);
    clearTimeout(tests.current.deadline);
    tests.current = null;
    store.remove(testingKey());
    $('#test-frame').removeAttribute('srcdoc');
    $('#test-bay').hidden = true;
    nextTest();
  }
  for (const reply of dropped) {
    delete reply.test;
    endBuild(chat, reply);
  }
  return dropped.length;
}
function stopTests() {
  tests.queue = [];
  if (tests.current) {
    clearTimeout(tests.current.deadline);
    tests.current = null;
    store.remove(testingKey());
  }
  $('#test-frame').removeAttribute('srcdoc');
  $('#test-bay').hidden = true;
}

// How many fixes in a row came before this reply (counted from the person's last message).
function roundOf(chat, reply) {
  const prev = chat.messages[chat.messages.indexOf(reply) - 1];
  return isReport(prev) ? Number(prev.round) || 0 : 0;
}

// A fix is asked with the model and level that wrote the program (the ones Auto
// picked, when it did), in Coding mode.
// Amboola 1.3 and 1.5 can't fix code yet, and a game from the game kit is too long for
// the models on the device to write again, so Claude fixes those (with a key or a server).
const KIT_FIXER = 'claude';
const kitFix = (reply) => isOwn(reply?.model) || Boolean(reply?.kit);
function fixChoice(reply) {
  if (kitFix(reply)) return { model: KIT_FIXER, level: 'high', mode: 'coding' };
  const model = [reply?.model, prefs.model].find((id) => isModel(id) && !isOwn(id)) || CONFIG.defaultModel;
  let level = LEVELS.some((l) => l.id === reply?.level) ? reply.level : levelFor(model);
  if (needsGitHub(level) && !hasGitHub()) level = 'high';
  return { model, level, mode: 'coding' };
}

// Pro builds (Amboola 4.4 or 4.5 at High in Coding mode, or MEGAcode). The reply that started
// one keeps its record in reply.pro: { started, plan, reviews, fixes, tests, bestAt, done }.
// After its tests it gets up to PRO_FIXES fixes on its own, and once the program passes,
// up to PRO_REVIEWS reviews against the plan (each tested again). A new step starts only if
// it can end within PRO_MS of the start, so a build takes about 10 minutes at most (15 for
// 4.5, a bigger model that writes more slowly). If later changes break a program that
// passed, the build ends with the last version that passed.
const PRO_FIXES = 6;
const PRO_REVIEWS = 1;
const PRO_MS = 10 * 60 * 1000;
const proMs = (model) => (model === '4.5' ? 15 * 60 * 1000 : PRO_MS);
// The pro build a reply belongs to: the reply itself, or the one before its run of fixes
// and reviews (and a kept copy of the last version that passed).
function proOf(chat, reply) {
  let i = chat.messages.indexOf(reply);
  while (i >= 0) {
    const m = chat.messages[i];
    if (m?.role !== 'assistant') return null;
    if (m.pro) return m.pro;
    if (m.keptBest) { i -= 1; continue; }
    if (!isReport(chat.messages[i - 1])) return null;
    i -= 2;
  }
  return null;
}
// Is there time for another step? It reads the program and writes its changes; at the speed
// measured on this device, it must end within proMs of the start (a minute a step, before
// the speed is known).
function proTime(chat, reply, build) {
  const speed = openState(reply.model)?.speed;
  const tokens = (programsOf(chat).current || '').length / CHARS_PER_TOKEN + 600;
  const step = speed?.read > 0 ? tokens * speed.read + 800 * (speed.write > 0 ? speed.write : speed.read * 4) : 60 * 1000;
  if (chat.work && Date.now() + step > chat.work.until) return false;
  return Date.now() - build.started - (build.paused || 0) + step < proMs(reply.model);
}
// How a finished pro build went, under its last reply.
function proNote(build) {
  const parts = [build.plan ? 'planned' : '', 'written', `tested ${plural(build.tests, 'time')}`];
  if (build.fixes) parts.push(`fixed ${plural(build.fixes, 'time')}`);
  if (build.reviews) parts.push('reviewed against its plan');
  if (build.kept) parts.push('kept the last version that passed');
  return `Pro build: ${parts.filter(Boolean).join(', ')} · ${clock(Date.now() - build.started - (build.paused || 0))} in all`;
}
// A reply in a pro build that has no program to test (a review that found nothing to
// change, or a stop): the build ends there.
function endBuild(chat, reply) {
  const build = proOf(chat, reply);
  if (!build || build.done) return;
  build.done = Date.now();
  if (build.tests) reply.buildNote = proNote(build);
}
// The newest changes broke a program that passed: the build ends with that version.
function keepBest(chat, reply, build) {
  const code = programsOf(chat).steps.get(build.bestAt)?.code;
  if (!code) return false;
  build.kept = true;
  const kept = {
    role: 'assistant', model: reply.model, level: reply.level, mode: 'coding', status: 'done', startedAt: Date.now(), tookMs: 0, keptBest: true,
    text: `The newest changes broke the program, so here is the last version that ${chat.messages[build.bestAt]?.test?.quick ? 'read fine when its code was checked' : 'passed its test'}.\n\n\`\`\`html\n${code}\n\`\`\``,
  };
  chat.messages.push(kept);
  programCache.delete(chat);
  saveChats();
  paintLast(chat);
  if (!testReply(chat, kept)) afterTest(chat, kept);
  return true;
}

// After a test: send Amboola the problems to fix, or say the reply is ready.
function afterTest(chat, reply) {
  const t = reply.test;
  if (!t || !profile || !chats.includes(chat)) return;
  const problems = (t.state === 'failed' ? t.errors.length : 0) + t.failed.length;
  const last = chat.messages[chat.messages.length - 1] === reply && !ui.running.has(chat.id);
  const build = last && !reply.kit ? proOf(chat, reply) : null;
  if (build && !build.done) {
    const at = chat.messages.indexOf(reply);
    build.tests += 1;
    if (!problems && t.state !== 'skipped') build.bestAt = at;
    const c = fixChoice(reply);
    const free = !build.kept && canStart(c, true) && canAfford(costOf(c, 'fix'), true) && proTime(chat, reply, build);
    if (problems && build.fixes < PRO_FIXES && free) {
      build.fixes += 1;
      sendFix(chat, reply, { auto: true, round: build.fixes, of: PRO_FIXES });
      return;
    }
    if (!problems && t.state !== 'skipped' && build.plan && build.reviews < PRO_REVIEWS && free) {
      build.reviews += 1;
      sendFix(chat, reply, { auto: true, round: build.reviews, source: 'review', errors: [], failed: [] });
      return;
    }
    if (problems && !build.kept && build.bestAt != null && build.bestAt !== at && keepBest(chat, reply, build)) return;
    build.done = Date.now();
    reply.buildNote = proNote(build);
    if (problems) t.next = 'gave-up';
  }
  // A game from Amboola's game kit that had problems: the kit builds it again its
  // careful way (no sound, fewer effects), and that gets tested too.
  if (problems && last && reply.kit?.intro && !reply.kit.safe) {
    reply.kit.safe = true;
    reply.text = kitText(reply.kit);
    programCache.delete(chat);
    if (testReply(chat, reply)) { saveChats(); paintMessage(chat, reply); return; }
  }
  // Amboola 1.3 and 1.5 don't fix code on their own, and a kit game that still has
  // problems isn't sent anywhere on its own: the Fix button asks Claude.
  if (problems && last && kitFix(reply)) t.next = 'own';
  else if (problems && last && !build) {
    const round = roundOf(chat, reply) + 1;
    const c = fixChoice(reply);
    if (round > CONFIG.coding.autoFixRounds) t.next = 'gave-up';
    else if (!canStart(c, true)) t.next = 'busy';
    else if (!canAfford(costOf(c, 'fix'), true)) t.next = 'no-room';
    else {
      sendFix(chat, reply, { auto: true, round });
      return;
    }
  }
  saveChats();
  paintMessage(chat, reply);
  if (chat.id !== ui.currentId && !chat.work) finishedElsewhere(chat, reply);
  if (chat.work) workSoon();
}

// The test report, as Amboola reads it.
function reportText(r) {
  if (r.source === 'review') {
    const ask = r.quick ? REVIEW_ASK.replace('The program passed its test.', "The screen is off, so the app couldn't play the program, but its code reads fine.") : REVIEW_ASK;
    return `${ask}${r.program ? '\n\nThe program as it is now is below.' : ''}`;
  }
  const name = r.title ? `“${r.title}”` : 'your program';
  const out = [r.source === 'run'
    ? `[Automatic message from the Amboola app, not typed by the person] The person ran ${name} with the Run button, and these problems happened while they used it:`
    : r.quick
    ? `[Automatic test report from the Amboola app, not typed by the person] The screen was off, so the app couldn't play ${name}: it checked its code without running it instead.${r.errors.length ? ` It found ${plural(r.errors.length, 'mistake')}:` : ''}`
    : `[Automatic test report from the Amboola app, not typed by the person] The app ran ${name} in a test window for a few seconds: it loaded the page, typed into the first text box, clicked anything that looked like a Start or Play button, pressed Enter, Space, the arrow keys and W A S D, and tapped and dragged on the screen.${r.steps ? ` Then it played your ${plural(r.steps, 'test step')} on a fresh copy of the page.` : ''}${r.errors.length ? ` It found ${plural(r.errors.length, 'problem')}:` : ''}`];
  if (r.errors.length) {
    out.push(r.errors.map((e, k) => `${k + 1}. ${e.message}${e.line ? ` (line ${e.line}: ${e.at})` : e.file ? ` (in ${e.file})` : ''}${e.count > 1 ? `, ${e.count} times` : ''}`).join('\n'));
  }
  if (r.failed.length) {
    out.push(`${r.failed.length === 1 ? 'One of your changes' : `${r.failed.length} of your changes`} couldn't be applied, so the program doesn't have ${r.failed.length === 1 ? 'it' : 'them'}: ${r.failed.map((f) => `change ${f.n} (${NOT_APPLIED[f.why] || NOT_APPLIED.missing})`).join(', ')}.`);
  }
  out.push(`${r.program ? 'The program as it is now is below. ' : ''}Find the root cause of each problem, not just the line where it shows up, and fix it without breaking anything else. Send the fix as an \`\`\`edit block whose SEARCH text is copied exactly from the program as it is now, or as a whole new \`\`\`html program if most of it has to change. Then say in a sentence or two what was wrong.${r.errors.some((e) => e.kind === 'step') ? ' If the program is right and a test step is wrong, also send the corrected steps in a new ```test block.' : ''}`);
  return out.join('\n\n');
}

// Sends Amboola a test report and asks it to fix the program (counts as 1 message).
function sendFix(chat, reply, { auto, round, of, source = 'test', errors = reply.test?.errors || [], failed = reply.test?.failed || [] }) {
  const report = { role: 'user', kind: 'test', auto, round, of, source, title: programTitle(programsOf(chat).current), errors, failed, steps: source === 'test' ? reply.test?.steps || 0 : 0, text: '' };
  if (reply.test?.quick && (source === 'test' || source === 'review')) { report.quick = true; report.steps = 0; }
  chat.messages.push(report);
  if (source === 'review' || needsProgramCopy(chat)) report.program = programsOf(chat).current;
  report.text = reportText(report);
  ask(chat, { kind: 'fix', choice: fixChoice(reply) });
}

// The Fix button under a test that found problems.
function manualFix(i) {
  const chat = currentChat();
  const reply = chat?.messages[i];
  if (!reply?.test || ui.running.has(chat.id) || chat.messages[chat.messages.length - 1] !== reply) return;
  const c = fixChoice(reply);
  if (!canStart(c) || !canAfford(1)) return;
  delete reply.test.next;
  sendFix(chat, reply, { auto: false, round: roundOf(chat, reply) + 1 });
}

const errorItem = (e) => `<li><code>${escapeHtml(e.message)}</code>${e.line ? `<span class="where">line ${e.line}</span>` : ''}` +
  `${e.count > 1 ? `<span class="times">×${e.count}</span>` : ''}</li>`;

// Under a reply: how its program's test went.
function testHtml(chat, m, i) {
  const t = m.test;
  const name = `“${escapeHtml(t.title || 'the program')}”`;
  if (t.state === 'waiting') return `<div class="test-strip wait">${DOTS}<span>Testing ${name} next</span></div>`;
  if (t.state === 'interrupted') {
    const now = i === chat.messages.length - 1 ? ` <button type="button" class="link-btn" data-resume="${i}">Test it now</button>` : '';
    return `<div class="test-strip wait"><span>The app closed before ${name} was tested.</span>${now}</div>`;
  }
  if (t.state === 'running') return `<div class="test-strip run">${DOTS}<span>${t.quick ? `Checking the code of ${name}` : `Testing ${name}: playing it for a few seconds`}</span></div>`;
  const errors = t.errors || [];
  const failed = t.failed || [];
  const fixable = (errors.length || failed.length) && i === chat.messages.length - 1 && !ui.running.has(chat.id);
  let head;
  if (t.state === 'skipped') head = failed.length ? '' : `${icon('i-alert')}<span>Couldn't test ${name} here</span>`;
  else if (t.state === 'later') head = t.unchecked ? `${icon('i-alert')}<span>Couldn't check the code of ${name} here. It gets played and tested when the screen is on again</span>`
    : `${icon('i-check')}<span>Checked the code of ${name}: no mistakes. It gets played and tested when the screen is on again</span>`;
  else if (t.quick) head = `${icon('i-alert')}<span>Checked the code of ${name}: ${plural(errors.length, 'mistake')}</span>`;
  else if (t.state === 'passed') head = `${icon('i-check')}<span>Tested ${name}: no errors${t.stepsPassed ? `, and its ${plural(t.steps, 'test step')} passed` : ''}</span>`;
  else if (t.state === 'limited') head = `${icon('i-alert')}<span>Tested ${name}, but this preview blocked files from ${escapeHtml((t.blocked || []).join(', '))}, so the test couldn't check everything</span>`;
  else head = `${icon('i-alert')}<span>Tested ${name}: ${plural(errors.length, 'problem')}</span>`;
  let html = head ? `<div class="test-head">${head}</div>` : '';
  if (errors.length) html += `<ol class="test-errors">${errors.map(errorItem).join('')}</ol>`;
  if (fixable) {
    const why = {
      'gave-up': `Amboola tried to fix it ${CONFIG.coding.autoFixRounds} times in a row. Press Fix to try again, or tell Amboola what you see.`,
      busy: "It wasn't fixed on its own because other chats are busy.",
      'no-room': "It wasn't fixed on its own because your usage limit is nearly reached.",
      froze: 'The test froze the page, so it wasn\'t fixed on its own. Press Fix to send Amboola the problem.',
      own: isOwn(m.model) ? `${isModel(m.model) ? modelOf(m.model).name : 'This model'} can't fix code yet. ${modelOf(KIT_FIXER).name} can fix it for you.`
        : `The game kit couldn't make it pass. ${modelOf(KIT_FIXER).name} can fix it for you.`,
    }[t.next];
    const fixer = fixChoice(m).model;
    const fixLabel = kitFix(m) ? `Fix with ${modelOf(fixer).name}` : 'Fix it';
    const cost = onDevice(fixer) ? '<small>Free, on this device</small>' : '<small>1 message</small>';
    html += `<div class="test-foot">${why ? `<span>${why}</span>` : ''}<button type="button" class="fix-btn" data-fix="${i}">${icon('i-wrench')}<span>${fixLabel}</span></button>${cost}</div>`;
  }
  if (!html) return '';
  const look = t.state === 'later' && !failed.length ? 'wait' : t.state === 'passed' && !failed.length ? 'ok' : 'bad';
  return `<div class="test-strip ${look}">${html}</div>`;
}

// A test report in the chat: a small card instead of a message bubble.
function reportHtml(chat, m) {
  const fixer = chat.messages[chat.messages.indexOf(m) + 1];
  const free = Boolean(fixer && isModel(fixer.model) && onDevice(fixer.model));
  const parts = [];
  if (m.errors?.length) parts.push(`${plural(m.errors.length, 'problem')} ${m.source === 'run' ? 'from your Run' : m.quick ? 'the code check found' : 'the test found'}`);
  if (m.failed?.length) parts.push(`${plural(m.failed.length, 'change')} that didn't fit`);
  if (m.source === 'review') {
    return `<div class="report-card">${icon('i-check')}<div class="report-text"><strong>Review</strong>` +
      `<span>${m.quick ? "The program's code reads fine" : 'The program passed its test'}, so Amboola checks it against its plan and adds anything missing.</span></div></div>`;
  }
  const head = m.auto ? `Auto-fix ${m.round} of ${m.of || CONFIG.coding.autoFixRounds}` : 'Fix';
  return `<div class="report-card">${icon('i-wrench')}<div class="report-text"><strong>${head}</strong>` +
    `<span>Sent Amboola ${escapeHtml(parts.join(' and ') || 'a test report')}${m.program ? ', with the program as it is now' : ''}. ${free ? 'Free, on this device.' : 'Counts as 1 message.'}</span></div></div>`;
}

// Problems while the person plays in the Run preview show in a bar with a Fix button.
let runErrorsFrame = 0;
function onRunProbe(d) {
  if (!['error', 'console', 'load', 'modal'].includes(d.kind) || ui.run.errors.length >= 300) return;
  ui.run.errors.push(d);
  if (!runErrorsFrame) runErrorsFrame = requestAnimationFrame(() => { runErrorsFrame = 0; renderRunErrors(); });
}
// Fix works when the preview shows the newest program of a chat that isn't answering.
function runFixable() {
  const from = ui.runFrom;
  return Boolean(from && chats.includes(from.chat) && !ui.running.has(from.chat.id) && programsOf(from.chat).current === ui.runCode);
}
function renderRunErrors() {
  const errors = ui.run ? cleanErrors(ui.run.errors, ui.runCode) : [];
  $('#run-errors').hidden = !errors.length;
  if (!errors.length) return;
  const e = errors[0];
  $('#run-errors-text').textContent = `${e.message}${e.line ? ` (line ${e.line})` : ''}${errors.length > 1 ? `, and ${plural(errors.length - 1, 'more problem')}` : ''}`;
  $('#run-fix').hidden = !runFixable();
}
function runFix() {
  if (!ui.run || !runFixable()) return;
  const { chat } = ui.runFrom;
  const errors = cleanErrors(ui.run.errors, ui.runCode);
  const reply = [...chat.messages].reverse().find((m) => m.role === 'assistant');
  const c = fixChoice(reply);
  if (!errors.length || !canStart(c) || !canAfford(1)) return;
  closeModal($('#run-modal'));
  if (ui.currentId !== chat.id) openChat(chat.id);
  sendFix(chat, reply, { auto: false, round: 1, source: 'run', errors, failed: [] });
}

// Messages from the probes. Each frame's token and window must match.
addEventListener('message', (e) => {
  const d = e.data;
  if (!d || typeof d !== 'object' || typeof d.amboolaTest !== 'string') return;
  const job = tests.current;
  if (job && d.amboolaTest === job.token && e.source === $('#test-frame').contentWindow) onTestProbe(job, d);
  else if (ui.run && d.amboolaTest === ui.run.token && e.source === $('#run-frame').contentWindow) onRunProbe(d);
});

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
  body.innerHTML = `<p class="muted">Search for any app: AIs, messages like Telegram and WhatsApp, or apps for MEGAcode like GitHub, Blender and Unreal Engine. Then sign in to it on the web to connect it.</p>` +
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
    const words = (a) => `${a.name} ${a.desc} ${a.tags.join(' ')} ${KINDS.find((k) => k.id === (a.kind || ''))?.words || ''}`.toLowerCase();
    const hits = APPS.filter((a) => q.split(/\s+/).every((w) => words(a).includes(w)));
    html = hits.length ? `<p class="group-label">Results</p>${rows(hits)}`
      : `<p class="empty">No apps match “${escapeHtml(ui.apps.query.trim())}”. Try another name.</p>`;
  } else {
    const connected = APPS.filter((a) => mine.has(a.id));
    const suggested = APPS.filter((a) => !mine.has(a.id) && a.tags.some((t) => profile.interests.includes(t))).slice(0, 6);
    html = devicesHtml() + (connected.length ? `<p class="group-label">Connected</p>${rows(connected)}` : '') +
      (suggested.length ? `<p class="group-label">Suggested for you</p>${rows(suggested)}` : '') +
      KINDS.map((k) => {
        const list = APPS.filter((a) => (a.kind || '') === k.id);
        return list.length ? `<p class="group-label">${escapeHtml(k.name)}</p>${rows(list)}` : '';
      }).join('');
  }
  $('#apps-results').innerHTML = html;
}

// Connect apps starts with the device Amboola is open on. A web page can't see the
// person's other devices or the apps on them, so it says how to use Amboola there.
function devicesHtml() {
  const d = deviceFrom(navigator.userAgent || '', navigator.maxTouchPoints || 0);
  const others = { phone: 'tablet or computer', tablet: 'phone or computer', computer: 'phone or tablet' }[d.type];
  return '<p class="group-label">Your devices</p>' +
    `<div class="device-card">${appIcon({ glyph: d.glyph, color: '#2a2a30' })}<span class="app-text"><strong>This ${escapeHtml(d.name)}</strong>` +
    `<small>You're using Amboola here, ${standalone() ? 'as the app' : 'in the browser'}</small></span><span class="badge">${icon('i-check')}Here</span></div>` +
    `<p class="fine device-note">Amboola can't see your other devices or the apps on them from here (no website can). To use Amboola on your ${others} too, open it there and sign in. Lost a device? Look in Find your devices below.</p>`;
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

// ---------- Voice: the voice assistant, Listen and reading replies aloud ----------
// The sound-wave button next to Send opens the voice assistant: you talk, Amboola
// answers out loud, and the conversation stays in the chat. Its ears and mouth come
// from voice.js: Claude's own inside Claude (the dictation and tts capabilities), the
// browser's everywhere else.
const speech = { ears: null, mouth: null };
const SILENCE_MS = 1300; // a pause this long ends what you're saying
const IDLE_MS = 20000; // with nothing said for this long, it stops listening until a tap
const delay = (ms) => new Promise((r) => setTimeout(r, ms));

async function loadSpeech() {
  try {
    if (window.claude?.use) {
      const use = (name) => Promise.resolve(window.claude.use(name)).catch(() => null);
      const [dictation, tts] = await Promise.all([use('dictation'), use('tts')]);
      speech.ears = dictation ? claudeEars(dictation) : null;
      speech.mouth = tts ? claudeMouth(tts) : null;
    } else {
      speech.ears = browserEars(window);
      speech.mouth = browserMouth(window);
    }
  } catch { /* no voice here */ }
  speech.mouth?.onLine(onLine);
  syncVoiceUi();
}

const canSpeak = () => Boolean(speech.mouth && !speech.mouth.off);
// The language they speak: the one picked in Settings, else the browser's (inside
// Claude the viewer's own, so none is named).
const earsLang = () => prefs.voice.lang || (speech.ears?.kind === 'claude' ? '' : navigator.language || 'en-US');
const mouthOpts = () => ({ voice: prefs.voice.name, rate: prefs.voice.rate, lang: prefs.voice.lang || navigator.language || 'en-US' });
const langName = (tag) => (LANGUAGES.find(([t]) => t === tag) || LANGUAGES.find(([t]) => t.split('-')[0] === String(tag).split('-')[0]) || [tag, tag])[1];
const rateText = (r) => `${Number(r).toFixed(2).replace(/\.?0+$/, '')}×`;

// The voice button shows where the app can hear you; Listen where it can speak.
function syncVoiceUi() {
  $('#talk-btn').hidden = !speech.ears;
  if (profile && currentChat() && !$('#thread').hidden) renderThread();
  if (!$('#settings-modal').hidden) renderVoiceSettings();
}

// ---------- Reading aloud ----------
// One reply is read at a time: on the voice screen, with Listen, or with "Read every
// reply aloud". A Feeder (voice.js) cuts it into lines while it arrives, so reading
// starts after the first sentence.
const reader = {
  session: 0, reply: null, chat: null, live: false, onDone: null, feeder: null,
  fed: false, pending: 0, out: 0, ids: new Map(), said: [], line: '', silent: false,
};
const replyLive = (m) => m.status === 'thinking' || m.status === 'streaming';

// live: the reply is still arriving. onDone(reason) is called once it has all been
// said ('completed') or reading ended early.
function readReply(chat, reply, { live = false, onDone = null } = {}) {
  stopReading();
  Object.assign(reader, {
    reply, chat, live, onDone, fed: false, pending: 0, out: 0, ids: new Map(), said: [], line: '',
    feeder: new Feeder(speech.mouth?.group), silent: !canSpeak(),
  });
  syncListenButtons();
  feedReader();
}

// Says the part of the reply that arrived since last time.
function feedReader() {
  const r = reader;
  const reply = r.reply;
  if (!reply || r.fed) return;
  if (r.live && reply.status === 'stopped') { endReading('stopped'); return; } // Stop was pressed
  const done = !r.live || !replyLive(reply);
  const text = reply.status === 'error' ? [reply.text, reply.error || 'Something went wrong.'].filter(Boolean).join('\n\n') : reply.text || '';
  const lines = r.feeder.feed(text, done);
  if (done) r.fed = true;
  if (lines.length) sayLines(lines);
  else checkReadDone();
}

function sayLines(lines) {
  const r = reader;
  const session = r.session;
  const first = r.out === 0;
  const items = lines.map((text) => {
    r.out += 1;
    return { text, id: `line-${session}-${r.out}` };
  });
  for (const it of items) r.ids.set(it.id, it.text);
  r.said.push(...lines);
  if (r.silent) {
    // No voice here: the voice screen shows the words instead.
    r.line = r.said.join(' ');
    if (talk.open && talk.reply === r.reply) { talk.shown = r.line; setTalk('speaking'); }
    checkReadDone();
    return;
  }
  r.pending += 1;
  speech.mouth.say(items, { ...mouthOpts(), append: !first }).then(() => {
    if (session !== reader.session) return;
    reader.pending -= 1;
    checkReadDone();
  }, (e) => {
    if (session !== reader.session) return;
    reader.pending -= 1;
    if (reader.silent) checkReadDone(); // already showing the words instead
    else readFailed(e);
  });
}

function checkReadDone() {
  if (reader.reply && reader.fed && reader.pending <= 0) finishReading('completed');
}

const SPEAK_PROBLEMS = {
  not_granted: "Reading aloud is switched off here, so Amboola's answers show as text.",
  unavailable: "Amboola's voice isn't available right now, so its answers show as text.",
  rate_limited: "Amboola's voice needs a short rest. The answer is in the chat.",
  busy: "Amboola can't talk while you're dictating. The answer is in the chat.",
  no_gesture: 'Tap Listen under the reply to hear it.',
  upstream_error: "Amboola's voice stopped for a moment. The answer is in the chat.",
};
function readFailed(e) {
  const code = e?.code || 'upstream_error';
  if (code === 'stopped') { endReading(e?.reason || 'stopped'); return; } // the viewer stopped it
  toast(SPEAK_PROBLEMS[code] || SPEAK_PROBLEMS.upstream_error);
  if (code === 'not_granted' || code === 'unavailable') syncVoiceUi();
  if (talk.open && talk.reply && talk.reply === reader.reply) {
    // On the voice screen the answer shows as words instead.
    reader.silent = true;
    reader.line = reader.said.join(' ');
    talk.shown = reader.line;
    speech.mouth?.stop();
    setTalk('speaking');
    checkReadDone();
    return;
  }
  endReading(code);
}

// All of it was said: onDone hears 'completed'.
function finishReading(reason) {
  const done = reader.onDone;
  reader.session += 1;
  Object.assign(reader, { reply: null, chat: null, onDone: null, feeder: null, pending: 0 });
  syncListenButtons();
  done?.(reason);
}

// Reading ended early: it stops, and onDone hears why.
function endReading(reason) {
  const done = reader.onDone;
  stopReading();
  done?.(reason);
}

// Stops reading aloud, whatever is being read.
function stopReading() {
  const reading = Boolean(reader.reply);
  reader.session += 1;
  Object.assign(reader, { reply: null, chat: null, onDone: null, feeder: null, pending: 0, line: '' });
  if (reading || speech.mouth?.active()) speech.mouth?.stop();
  if (reading) syncListenButtons();
}

// The mouth started saying a line: show it on the voice screen.
function onLine(id) {
  const text = reader.ids.get(id);
  if (text === undefined) return; // a line of an earlier reading
  reader.line = text;
  if (!talk.open || !talk.reply || talk.reply !== reader.reply) return;
  if (talk.state === 'speaking') paintTalk(); else setTalk('speaking');
  bumpOrb();
}

// A reply changed (more text, Auto's pick, finished): read on, and update the voice screen.
function replyChanged(reply) {
  if (reader.reply === reply) feedReader();
  if (talk.open && talk.reply === reply) paintTalk();
}

const listenButton = (i, on) => `<button type="button" class="act" data-listen="${i}" aria-pressed="${on}">` +
  `${icon(on ? 'i-stop' : 'i-speaker')}<span>${on ? 'Stop' : 'Listen'}</span></button>`;
function syncListenButtons() {
  const chat = currentChat();
  for (const b of $$('#thread [data-listen]')) {
    const on = Boolean(chat && reader.reply && chat.messages[Number(b.dataset.listen)] === reader.reply);
    if (b.getAttribute('aria-pressed') === String(on)) continue;
    b.setAttribute('aria-pressed', String(on));
    b.innerHTML = `${icon(on ? 'i-stop' : 'i-speaker')}<span>${on ? 'Stop' : 'Listen'}</span>`;
  }
  const trying = Boolean(voiceSample && reader.reply === voiceSample);
  $('#voice-try').innerHTML = `${icon(trying ? 'i-stop' : 'i-speaker')}<span>${trying ? 'Stop' : 'Try the voice'}</span>`;
}

// Listen under a reply: reads it aloud, or stops.
function listenTo(i) {
  const chat = currentChat();
  const m = chat?.messages[i];
  if (!m?.text || !canSpeak()) return;
  if (reader.reply === m) { stopReading(); return; }
  speech.mouth.unlock?.();
  readReply(chat, m);
}

// ---------- The voice screen ----------
// Turns: listen until you pause, send what you said (as a spoken message, so Amboola
// answers in a few plain sentences), read the answer aloud as it arrives, then listen
// again. Inside Claude, dictation starts only from a tap, so there you tap to talk.
const talk = {
  open: false, state: 'ready', session: 0, heard: '', partial: '', sent: '', shown: '', reply: null,
  muted: false, error: '', finishing: false, timer: 0, idleSince: 0, listenAt: 0, back: null,
};
const TALK_HINTS = {
  ready: 'Tap the circle to talk',
  starting: 'One moment…',
  listening: 'Listening…',
  sending: 'Got it',
  thinking: 'Thinking…',
  muted: 'Your microphone is off',
};
const EAR_PROBLEMS = {
  blocked: () => (speech.ears?.kind === 'claude'
    ? "Amboola can't hear you: dictation is switched off for this page. Switch it on in the page's Permissions menu, then tap the circle."
    : "Amboola can't hear you: the microphone isn't allowed. Allow it for this page (the icon next to the address), then tap the circle."),
  'no-mic': () => 'No microphone was found. Connect one, then tap the circle.',
  network: () => "Couldn't turn your speech into text. Check your connection, then tap the circle to try again.",
  language: () => "Listening doesn't work in the language picked in Settings. Pick another one, then tap the circle.",
  busy: () => 'Listening is busy right now. Wait a moment, then tap the circle.',
  unavailable: () => "Talking to Amboola isn't available here. You can still type.",
  error: () => 'Something went wrong with listening. Tap the circle to try again.',
};

function talkLabel() {
  const c = choice();
  const parts = c.auto ? [AUTO_INFO.name] : [modelOf(c.model).name, levelOf(c.level).name];
  if (c.mode === 'coding') parts.push('Coding');
  return parts.join(' · ');
}

function openTalk() {
  if (!profile || !speech.ears || talk.open) return;
  closeMenu(false);
  closeNav();
  stopReading();
  Object.assign(talk, {
    open: true, muted: false, error: '', sent: '', shown: '', heard: '', partial: '', reply: null,
    finishing: false, idleSince: Date.now(), back: document.activeElement,
  });
  $('#talk').hidden = false;
  $('#app').inert = true;
  $('#talk-model').textContent = talkLabel();
  $('#talk-note').textContent = speech.ears.kind === 'claude' ? 'Claude turns your speech into text.' : 'Your browser turns your speech into text.';
  speech.mouth?.unlock?.();
  $('#talk-orb').focus({ preventScroll: true });
  // A reply still arriving in this chat is read aloud first.
  const chat = currentChat();
  const last = chat?.messages[chat.messages.length - 1];
  if (chat && ui.running.has(chat.id) && last?.role === 'assistant' && replyLive(last)) {
    talk.reply = last;
    setTalk('thinking');
    readReply(chat, last, { live: true, onDone: afterTalkReply });
    return;
  }
  listen(); // straight from the tap: Claude's dictation starts only from one
}

// Ends the voice chat. A reply still arriving keeps arriving in the chat.
function closeTalk() {
  if (!talk.open) return;
  talk.open = false;
  stopListening();
  if (talk.reply && reader.reply === talk.reply) stopReading();
  talk.reply = null;
  $('#talk').hidden = true;
  $('#app').inert = false;
  const back = talk.back && document.contains(talk.back) && !$('#talk').contains(talk.back) ? talk.back : $('#input');
  back?.focus?.({ preventScroll: true });
  if (currentChat()) scrollToBottom();
}

function setTalk(state) {
  talk.state = state;
  paintTalk();
}

function listen() {
  if (!talk.open || talk.muted || !speech.ears) return;
  const session = ++talk.session;
  clearTimeout(talk.timer);
  Object.assign(talk, { heard: '', partial: '', error: '', shown: '', finishing: false, listenAt: Date.now() });
  setTalk('starting');
  let started;
  try {
    started = speech.ears.start({
      lang: earsLang(),
      onText: ({ final, partial }) => heardWords(session, final, partial),
      onEnd: (reason) => listenEnded(session, reason),
    });
  } catch (e) {
    started = Promise.reject(e);
  }
  Promise.resolve(started).then(() => {
    if (session !== talk.session || talk.finishing) return;
    if (talk.state === 'starting') setTalk('listening');
    armTimer(session);
  }, (e) => listenEnded(session, e?.code || 'error'));
}

// After a pause in what they say, their turn ends; with nothing said for a long while,
// listening stops until a tap.
function armTimer(session) {
  clearTimeout(talk.timer);
  const heard = Boolean(`${talk.heard}${talk.partial}`.trim());
  talk.timer = setTimeout(() => {
    if (session !== talk.session || !talk.open || talk.finishing) return;
    if (heard) finishTurn(session);
    else { stopListening(); setTalk('ready'); }
  }, heard ? SILENCE_MS : IDLE_MS);
}

function stopListening() {
  talk.session += 1;
  clearTimeout(talk.timer);
  talk.finishing = false;
  speech.ears?.abort();
}

function heardWords(session, final, partial) {
  if (session !== talk.session) return;
  talk.heard = final;
  talk.partial = partial;
  if (talk.finishing) return; // the last words of a turn that is being sent
  if (talk.state === 'starting') talk.state = 'listening';
  talk.idleSince = Date.now();
  bumpOrb();
  paintTalk();
  armTimer(session);
}

function listenEnded(session, reason) {
  if (session !== talk.session || talk.finishing || !talk.open) return;
  clearTimeout(talk.timer);
  const said = `${talk.heard}${talk.partial}`.trim();
  if (reason === 'done' || reason === 'silence') {
    if (said) { finishTurn(session, true); return; }
    // Nothing heard. Hands-free it keeps listening for a while, then waits for a tap.
    if (speech.ears.handsFree && prefs.voice.handsFree && Date.now() - talk.idleSince < IDLE_MS) {
      setTimeout(() => { if (session === talk.session && talk.open) listen(); }, Math.max(0, 800 - (Date.now() - talk.listenAt)));
      return;
    }
    setTalk('ready');
    return;
  }
  if (reason === 'cancelled') { setTalk('ready'); return; }
  talk.error = (EAR_PROBLEMS[reason] || EAR_PROBLEMS.error)();
  setTalk('blocked');
}

// They stopped talking (or tapped): send what they said.
async function finishTurn(session, ended = false) {
  if (session !== talk.session || talk.finishing || !talk.open) return;
  talk.finishing = true;
  clearTimeout(talk.timer);
  setTalk('sending');
  if (!ended) await Promise.race([speech.ears.stop(), delay(1500)]); // the last words arrive
  if (session !== talk.session || !talk.open) return;
  const text = `${talk.heard} ${talk.partial}`.replace(/\s+/g, ' ').trim();
  talk.session += 1;
  talk.heard = '';
  talk.partial = '';
  if (!text) { talk.finishing = false; setTalk('ready'); return; }
  talk.sent = text;
  setTalk('thinking');
  toast.last = '';
  const sent = send(text, {
    voice: true,
    onReply: (chat, reply) => {
      talk.reply = reply;
      readReply(chat, reply, { live: true, onDone: afterTalkReply });
    },
  });
  if (!sent) { // a limit, say: the toast says which, and so does the voice screen
    talk.finishing = false;
    talk.sent = '';
    talk.error = toast.last || "Couldn't send that. Tap the circle to try again.";
    setTalk('blocked');
  }
}

// Amboola finished saying its answer, or stopped.
function afterTalkReply(reason) {
  talk.reply = null;
  talk.finishing = false;
  if (!talk.open) return;
  talk.idleSince = Date.now();
  if (talk.muted) { setTalk('muted'); return; }
  if (reason === 'completed' && !talk.shown && speech.ears.handsFree && prefs.voice.handsFree) {
    const session = talk.session;
    setTimeout(() => { if (talk.open && session === talk.session && !talk.reply) listen(); }, 250);
    return;
  }
  setTalk('ready');
}

// Stops a reply that is still arriving.
function stopAnswer(reply) {
  if (!reply || !replyLive(reply)) return;
  const chat = chats.find((c) => c.messages.includes(reply));
  if (chat) ui.running.get(chat.id)?.controller.abort();
}

// The circle: talk, send now, or interrupt Amboola.
function tapOrb() {
  if (!talk.open) return;
  switch (talk.state) {
    case 'starting':
    case 'listening':
      if (`${talk.heard}${talk.partial}`.trim()) finishTurn(talk.session);
      else { stopListening(); setTalk('ready'); }
      return;
    case 'sending':
      return; // what they said is on its way
    case 'thinking':
    case 'speaking': {
      // Interrupting stops the answer too (what arrived stays in the chat), so what
      // they say next can be sent.
      const reply = talk.reply;
      talk.reply = null;
      talk.finishing = false;
      if (reply && reader.reply === reply) stopReading();
      stopAnswer(reply);
      listen(); // straight from the tap
      return;
    }
    default: // ready, muted, blocked
      talk.muted = false;
      talk.idleSince = Date.now();
      listen();
  }
}

function toggleMute() {
  talk.muted = !talk.muted;
  if (talk.muted && ['starting', 'listening', 'ready', 'blocked'].includes(talk.state)) {
    stopListening();
    setTalk('muted');
    return;
  }
  if (!talk.muted && talk.state === 'muted') {
    talk.idleSince = Date.now();
    listen();
    return;
  }
  paintTalk();
}

function bumpOrb() {
  const orb = $('#talk-orb');
  orb.classList.remove('bump');
  void orb.offsetWidth; // starts the animation again
  orb.classList.add('bump');
}

function paintTalk() {
  if (!talk.open) return;
  const s = talk.state;
  $('#talk').dataset.state = s;
  let hint = TALK_HINTS[s] || '';
  if (s === 'blocked') hint = talk.error;
  if (s === 'thinking' && talk.reply && wasPicked(talk.reply)) hint = `Thinking · ${pickedName(talk.reply)}`;
  $('#talk-hint').textContent = hint; // empty, it keeps its place, so nothing below jumps
  const heard = `${talk.heard}${talk.partial}`.trim();
  let tip = '';
  if (s === 'listening' && heard) tip = 'Stop talking to send, or tap the circle.';
  else if (s === 'speaking' || (s === 'thinking' && talk.reply)) tip = 'Tap the circle to interrupt.';
  else if (s === 'ready' && !speech.ears?.handsFree) tip = 'Tap it each time you want to talk.';
  $('#talk-tip').textContent = tip;
  const you = $('#talk-you');
  if (s === 'starting' || s === 'listening' || s === 'sending') {
    you.innerHTML = `${escapeHtml(talk.heard)}${talk.partial ? ` <span class="guess">${escapeHtml(talk.partial)}</span>` : ''}`;
    you.hidden = !heard;
  } else {
    you.textContent = s === 'thinking' || s === 'speaking' ? talk.sent : '';
    you.hidden = !you.textContent;
  }
  const said = s === 'speaking' ? reader.line : s === 'ready' ? talk.shown : '';
  $('#talk-said').textContent = said;
  $('#talk-said').hidden = !said;
  $('#talk-orb').setAttribute('aria-label', {
    starting: 'Send now', listening: 'Send now', sending: 'Sending', thinking: 'Interrupt Amboola', speaking: 'Interrupt Amboola',
  }[s] || 'Start talking');
  const mute = $('#talk-mute');
  mute.hidden = !speech.ears?.handsFree;
  mute.setAttribute('aria-pressed', String(talk.muted));
  mute.innerHTML = `${icon(talk.muted ? 'i-mic-off' : 'i-mic')}<span>${talk.muted ? 'Unmute' : 'Mute'}</span>`;
}

// ---------- Voice settings ----------
async function renderVoiceSettings() {
  const box = $('#voice-settings');
  const any = Boolean(speech.ears || canSpeak());
  box.hidden = !any || !prefs;
  if (box.hidden) return;
  const v = prefs.voice;
  const inClaude = speech.ears?.kind === 'claude' || speech.mouth?.kind === 'claude';
  $('#voice-about').textContent = inClaude
    ? 'Here inside Claude, Claude turns your speech into text and reads answers aloud in a Claude voice.'
    : 'Your browser turns your speech into text and reads answers aloud. Chrome and Edge use their online speech services to turn speech into text.';
  for (const id of ['#voice-pick-row', '#voice-rate-row', '#voice-readall-row', '#voice-try']) $(id).hidden = !canSpeak();
  $('#voice-hands-row').hidden = !speech.ears?.handsFree;
  $('#voice-rate').value = String(v.rate);
  $('#voice-rate-out').textContent = rateText(v.rate);
  $('#voice-hands').checked = v.handsFree;
  $('#voice-readall').checked = v.readAll;
  const auto = speech.ears?.kind === 'claude' ? 'Automatic: your language' : `Automatic: ${langName(navigator.language || 'en-US')}`;
  $('#voice-lang').innerHTML = `<option value="">${escapeHtml(auto)}</option>` +
    LANGUAGES.map(([tag, name]) => `<option value="${tag}"${tag === v.lang ? ' selected' : ''}>${escapeHtml(name)}</option>`).join('');
  if (!canSpeak()) return;
  const n = (renderVoiceSettings.n || 0) + 1;
  renderVoiceSettings.n = n;
  const list = await speech.mouth.voices(mouthOpts().lang);
  if ($('#settings-modal').hidden || n !== renderVoiceSettings.n) return; // closed, or drawn again since
  const first = speech.mouth.kind === 'claude' ? 'Your Claude voice' : 'Automatic: the best one';
  $('#voice-pick').innerHTML = `<option value="">${first}</option>` +
    list.map((x) => `<option value="${escapeHtml(x.id)}"${x.id === v.name ? ' selected' : ''}>${escapeHtml(x.name)}</option>`).join('');
}

// The Try button reads this, in the voice picked.
let voiceSample = null;
function tryVoice() {
  if (!canSpeak()) return;
  if (voiceSample && reader.reply === voiceSample) { stopReading(); return; }
  voiceSample = { role: 'assistant', status: 'done', text: `Hi ${firstName(profile.name)}! This is how I sound when I read my answers to you.` };
  speech.mouth.unlock?.();
  readReply(null, voiceSample);
}

function bindVoiceSettings() {
  const save = () => { if (profile) savePrefs(); };
  $('#voice-pick').addEventListener('change', (e) => {
    prefs.voice.name = e.target.value;
    save();
  });
  $('#voice-rate').addEventListener('input', (e) => {
    prefs.voice.rate = Math.min(1.5, Math.max(0.75, Number(e.target.value) || 1));
    $('#voice-rate-out').textContent = rateText(prefs.voice.rate);
  });
  $('#voice-rate').addEventListener('change', () => {
    save();
    speech.mouth?.setRate?.(prefs.voice.rate); // Claude's voice changes speed while it reads
  });
  $('#voice-lang').addEventListener('change', (e) => {
    prefs.voice.lang = e.target.value;
    if (speech.mouth?.kind === 'browser') prefs.voice.name = ''; // the browser's voices go with the language
    save();
    renderVoiceSettings();
  });
  $('#voice-hands').addEventListener('change', (e) => { prefs.voice.handsFree = e.target.checked; save(); });
  $('#voice-readall').addEventListener('change', (e) => { prefs.voice.readAll = e.target.checked; save(); });
  $('#voice-try').addEventListener('click', tryVoice);
}

// Settings: whether 2.1 and 4.4 may check facts on Wikipedia.
function bindFactSettings() {
  $('#facts-online').addEventListener('change', (e) => {
    prefs.factsOnline = e.target.checked;
    if (profile) savePrefs();
  });
  $('#web-pictures').addEventListener('change', (e) => {
    prefs.webPictures = e.target.checked;
    if (profile) savePrefs();
  });
}

// ---------- Download the app ----------
// Amboola installs like an app (on the home screen, the dock or the Start menu) from
// browsers that can: Chrome, Edge, Samsung Internet, Safari on iPhone, iPad and Mac.
// The installed app opens even without internet; answers still need its brain.
const install = { prompt: null, done: false };
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault(); // the Download button asks instead, when they want it
  install.prompt = e;
  if (!$('#install-modal').hidden) renderInstall();
});
addEventListener('appinstalled', () => {
  install.prompt = null;
  install.done = true;
  if (!$('#install-modal').hidden) renderInstall();
  toast('Amboola is installed. Open it like any other app.');
});

function deviceKind() {
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios) return /CriOS|FxiOS|EdgiOS/.test(ua) ? 'ios-other' : 'ios';
  if (/Android/.test(ua)) return /Firefox/.test(ua) ? 'android-firefox' : 'android';
  if (/Firefox/.test(ua)) return 'firefox';
  if (/Macintosh/.test(ua) && /Safari/.test(ua) && !/Chrome|Chromium|Edg\//.test(ua)) return 'mac-safari';
  return 'desktop';
}

const steps = (list) => `<ol class="install-steps">${list.map((s) => `<li>${s}</li>`).join('')}</ol>`;

async function renderInstall() {
  const box = $('#install-body');
  const b = await brain;
  let html = '<div class="install-hero"><img src="icons/icon-192.png" alt="" width="64" height="64"><div><strong>Amboola AI</strong>' +
    '<small>On your phone, tablet or computer, with its own icon and window.</small></div></div>';
  if (b.kind === 'artifact') {
    html += '<p>Here inside Claude, Claude can install this page as an app for Mac, Windows or Linux. Use Claude\'s menu for this page to install it. That app thinks with Claude, so it answers for real.</p>';
  } else if (standalone() || install.done) {
    html += `<p class="install-ok">${icon('i-check')}<span>Amboola is installed on this device. Open it from your home screen, dock or Start menu.</span></p>`;
  } else if (install.prompt) {
    html += '<button class="primary wide install-go" type="button" id="install-go">' + `${icon('i-download')}<span>Install Amboola</span></button>` +
      '<p class="fine">It takes a few seconds and doesn\'t need an app store.</p>';
  } else {
    const kind = deviceKind();
    html += {
      ios: steps([`Tap the Share button ${icon('i-share-ios')} at the bottom of Safari (on iPad, at the top).`, 'Scroll down and tap <strong>Add to Home Screen</strong>.', 'Tap <strong>Add</strong>. Amboola is now on your home screen.']),
      'ios-other': steps([`Tap the Share button ${icon('i-share-ios')} next to the address.`, 'Tap <strong>Add to Home Screen</strong>. (If you don\'t see it, open this page in Safari.)', 'Tap <strong>Add</strong>.']),
      android: steps(['Tap your browser\'s menu <strong>⋮</strong> at the top right.', 'Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.', 'Tap <strong>Install</strong>.']),
      'android-firefox': steps(['Tap Firefox\'s menu <strong>⋮</strong>.', 'Tap <strong>Install</strong> or <strong>Add to Home screen</strong>.']),
      'mac-safari': steps(['In the menu bar, click <strong>File</strong>.', 'Click <strong>Add to Dock</strong>, then <strong>Add</strong>.']),
      firefox: '<p>Firefox on computers can\'t install apps. Open this page in <strong>Chrome</strong> or <strong>Edge</strong>, then press Download the app again.</p>',
      desktop: steps(['Click the install icon at the right end of the address bar, or open the browser\'s menu <strong>⋮</strong>.', 'Choose <strong>Install Amboola AI</strong> (in Chrome it may be under <strong>Cast, save and share</strong>; in Edge under <strong>Apps</strong>).', 'Click <strong>Install</strong>.']),
    }[kind];
  }
  if (b.kind === 'none') {
    html += '<p class="install-note">There\'s no Amboola server here, so switch on Amboola\'s brain in the installed app with a Claude API key (Settings, <strong>Amboola\'s brain</strong>). Or use Amboola inside Claude.</p>';
  } else if (b.kind === 'key') {
    html += '<p class="install-note">The installed app thinks with the Claude API key saved on this device. Add the key again in the installed app if it asks: on some phones the app keeps its own storage.</p>';
  } else if (b.kind === 'server') {
    html += '<p class="install-note">The app opens even without internet, but Amboola needs the internet to answer.</p>';
  }
  box.innerHTML = html;
  $('#install-go')?.addEventListener('click', async () => {
    const p = install.prompt;
    if (!p) return;
    install.prompt = null;
    p.prompt();
    const { outcome } = await p.userChoice.catch(() => ({ outcome: 'dismissed' }));
    if (outcome === 'accepted') install.done = true;
    renderInstall();
  });
}

function openInstall() {
  renderInstall();
  openModal('install-modal');
}

// ---------- Updates ----------
// A new version of the app gets ready in the background (sw.js, updates.js): the bar above the
// message box says so, with what's new, and Update installs it. Until then the app keeps the
// version it has, so a new model comes with the update: the model menu shows it as "New".
// After an update, What's new shows once.
const LATER = 'amboola-ai:update-later'; // the update the person put off, for this visit (sessionStorage)
const SEEN = 'seen-version'; // the newest version whose What's new this device has shown
const RETURNING = (() => { try { return localStorage.getItem(PREFIX + 'accounts') !== null; } catch { return false; } })();
let newsShown = false;

function later() { try { return Number(sessionStorage.getItem(LATER)) || 0; } catch { return 0; } }
const dateText = (iso) => {
  const d = new Date(`${iso}T12:00:00`);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
};
// The models that come with the update and aren't in this version.
const comingModels = () => (updates.ready ? updates.news.flatMap((v) => v.models || []).filter((m) => m?.id && !isModel(m.id)) : []);
// Another window updated the app: this one still runs the version it opened with.
const updatedElsewhere = () => updates.mode === 'release' && updates.page > 0 && updates.version > updates.page;

function renderUpdates() {
  // The bar above the message box.
  const bar = $('#update-bar');
  const elsewhere = updatedElsewhere();
  const show = Boolean(profile) && (elsewhere || (updates.ready && later() < updates.latest));
  bar.hidden = !show;
  if (show) {
    const newest = updates.news[0];
    const models = comingModels();
    const what = models.length ? `New: ${models.map((m) => m.name).join(', ')}` : newest?.title || "See what's new";
    $('#update-text').innerHTML = elsewhere
      ? `Amboola AI was updated to version ${updates.version} in another window.<small>Open it again here to use it.</small>`
      : `Version ${updates.latest} is ready to install.<small>${escapeHtml(what)}</small>`;
    $('#update-news').hidden = elsewhere;
    $('#update-go').textContent = updates.busy === 'updating' ? 'Updating…' : elsewhere ? 'Open again' : 'Update';
    $('#update-go').disabled = updates.busy === 'updating';
  }
  // Settings, The app: Updates.
  const v = updates.page || updates.version;
  const about = [];
  if (updates.mode === 'dev') about.push(`Version ${v}. This copy runs from your own computer, so it always has the newest files: there's nothing to update.`);
  else if (updates.mode === 'none') about.push(v ? `Version ${v}. Here it updates itself each time it opens.` : 'It updates itself each time it opens.');
  else if (elsewhere) about.push(`Version ${updates.version} is installed. This window still runs version ${updates.page}: open the app again to use the new one.`);
  else if (updates.busy === 'checking') about.push(`Version ${v}. Checking for updates…`);
  else if (updates.busy === 'downloading') about.push(`Version ${v}. Downloading the newest version…`);
  else if (updates.ready) about.push(`Version ${v}. Version ${updates.latest} is ready: press Update now to get it.`);
  else if (v) about.push(`Version ${v}. You have the newest version.`);
  else about.push('Getting the app ready on this device…');
  if (updates.mode === 'release' && !updates.ready && !elsewhere) about.push('New versions download by themselves, and Amboola tells you when one is ready.');
  $('#update-about').textContent = about.join(' ');
  $('#update-problem').textContent = updates.problem;
  $('#update-problem').hidden = !updates.problem;
  $('#update-now').hidden = !updates.ready;
  $('#update-now').disabled = updates.busy === 'updating';
  $('#update-now').textContent = updates.busy === 'updating' ? 'Updating…' : `Update now to version ${updates.latest}`;
  const check = $('#update-check');
  check.hidden = updates.mode !== 'release';
  check.disabled = Boolean(updates.busy);
  check.classList.toggle('spin', updates.busy === 'checking' || updates.busy === 'downloading');
  check.querySelector('span').textContent = updates.busy === 'checking' ? 'Checking…' : updates.busy === 'downloading' ? 'Downloading…' : 'Check for updates';
  if (!$('#model-menu').hidden && ui.menu.view === 'models') renderModelMenu();
  if (!$('#news-modal').hidden && ui.news?.ready) renderNews(ui.news);
  maybeShowNews();
}

// After an update (or the first time someone who had the app before sees this version): What's new, once.
async function maybeShowNews() {
  const v = updates.page;
  if (newsShown || !profile || !v || $('#app').hidden || updatedElsewhere()) return;
  newsShown = true;
  const seen = store.get(SEEN, null);
  store.set(SEEN, Math.max(v, Number(seen) || 0));
  const since = seen === null ? (RETURNING ? v - 1 : v) : Number(seen);
  if (since >= v) return;
  const list = (await versionHistory()).filter((x) => x.version > since && x.version <= v);
  if (list.length && $$('.modal').every((m) => m.hidden)) openNews({ list, updated: true });
}

// What's new: { ready: true } for the update that's ready, or a list of versions this device has had.
async function openNews(opts = {}) {
  const list = opts.ready ? updates.news : opts.list || (await versionHistory()).filter((x) => x.version <= (updates.page || Infinity));
  ui.news = { ...opts, list };
  renderNews(ui.news);
  openModal('news-modal');
}

function renderNews(news) {
  const list = news.ready ? updates.news : news.list;
  $('#news-heading').textContent = news.ready ? `Version ${updates.latest} is ready` : news.updated ? `What's new in version ${updates.page}` : "What's new";
  const modelHtml = (m) => {
    const here = isModel(m.id);
    return `<div class="news-model"><span class="model-badge">${escapeHtml(m.id)}</span><span class="menu-text"><strong>${escapeHtml(m.name)}</strong><small>${escapeHtml(m.blurb || '')}</small></span>` +
      (here ? `<button class="ghost small" type="button" data-try="${escapeHtml(m.id)}">Try it</button>` : '<span class="tag new">Comes with the update</span>') + '</div>';
  };
  $('#news-body').innerHTML = list.length ? list.map((x) => `<section class="news-version"><h3>Version ${x.version}${x.title ? `: ${escapeHtml(x.title)}` : ''}</h3>` +
    `<p class="news-date">${escapeHtml(dateText(x.date))}</p><ul>${(x.notes || []).map((n) => `<li>${escapeHtml(n)}</li>`).join('')}</ul>` +
    `${(x.models || []).map(modelHtml).join('')}</section>`).join('') : '<p class="muted">Nothing to show yet.</p>';
  const foot = $('#news-foot');
  foot.hidden = !news.ready;
  foot.innerHTML = news.ready
    ? `<button class="ghost small" type="button" data-close>Later</button><button class="primary small" type="button" data-update${updates.busy === 'updating' ? ' disabled' : ''}>${updates.busy === 'updating' ? 'Updating…' : 'Update now'}</button>` : '';
}

function updateNow() {
  if (updatedElsewhere()) { saveChats(); location.reload(); return; }
  if (!updates.ready) return;
  saveChats();
  installUpdate();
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
    else if (BOT_FACE) botSend($('#input').value);
    else send($('#input').value);
  });
  $('#input').addEventListener('input', () => { autoGrow(); saveDraftSoon(); });
  $('#input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      if (!ui.running.has(ui.currentId)) (BOT_FACE ? botSend : send)($('#input').value);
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
    if (e.target.closest('[data-soon]')) { closeMenu(false); openNews({ ready: true }); return; }
    const pill = e.target.closest('[data-levels]');
    if (pill) { showLevels(pill.dataset.levels); return; }
    const row = e.target.closest('[data-model]');
    if (row) { modelClick(row, e.detail); return; }
    const level = e.target.closest('[data-level]');
    if (level) pickLevel(level.dataset.for, level.dataset.level);
  });
  $('#model-menu').addEventListener('dblclick', (e) => {
    const row = e.target.closest('[data-model]');
    if (row && row.dataset.model !== AUTO) showLevels(row.dataset.model);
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
  $('#run-fix').addEventListener('click', runFix);
  // A program in the test window must not take the keyboard from the message box.
  document.addEventListener('focusin', (e) => { if (e.target !== $('#test-frame')) tests.focusBack = e.target; });
  $('#test-frame').addEventListener('focus', () => {
    const back = tests.focusBack;
    if (back && back !== document.body && document.contains(back)) back.focus({ preventScroll: true });
    else $('#test-frame').blur();
  });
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
    if (!(img instanceof HTMLImageElement) || !img.closest('.pic, .web-pic')) return;
    img.dataset.broken = '1';
    img.closest('.pic, .web-pic').classList.add('broken');
  }, true);
  // Put the keyboard in the game once it has loaded, so arrow keys work right away.
  $('#run-frame').addEventListener('load', () => {
    if (!$('#run-modal').hidden && $('#run-frame').hasAttribute('srcdoc')) $('#run-frame').focus();
  });
  $('#chips').addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (chip) (BOT_FACE ? botSend : send)(chip.textContent);
  });
  // Amboola Bot: a new talk with the bot (the old one stays in Amboola AI's chats).
  for (const b of ['#new-chat', '#new-chat-top']) $(b).addEventListener('click', () => { openChat(null); $('#input').focus(); });
  bindBots();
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
    // In an edit card, Run and Copy work on the whole updated program kept hidden in it.
    const codeOf = (button) => (button.closest('.edit-card')?.querySelector(':scope > .code') || button.closest('.code')).querySelector('code').textContent;
    const code = e.target.closest('.copy-code');
    if (code) { copyText(codeOf(code), code); return; }
    const run = e.target.closest('.run-code');
    if (run) {
      const chat = currentChat();
      const reply = chat?.messages[Number(run.closest('.msg.ai')?.dataset.i)];
      openRun(codeOf(run), reply ? { chat, reply } : null);
      return;
    }
    const changes = e.target.closest('.edit-toggle');
    if (changes) {
      const diff = changes.closest('.edit-card').querySelector('.edit-diff');
      diff.hidden = !diff.hidden;
      changes.setAttribute('aria-expanded', String(!diff.hidden));
      return;
    }
    const fix = e.target.closest('[data-fix]');
    if (fix) { manualFix(Number(fix.dataset.fix)); return; }
    if (e.target.closest('[data-connect]')) {
      openApps('github');
      ui.wantMega = { model: isModel(prefs.model) ? prefs.model : CONFIG.defaultModel, level: 'megacode' };
      return;
    }
    const why = e.target.closest('[data-auto]');
    if (why) { toast(autoSentence(currentChat().messages[Number(why.dataset.auto)])); return; }
    const copy = e.target.closest('[data-copy]');
    if (copy) { copyText(currentChat().messages[Number(copy.dataset.copy)].text, copy); return; }
    const listen = e.target.closest('[data-listen]');
    if (listen) { listenTo(Number(listen.dataset.listen)); return; }
    if (e.target.closest('[data-brain-setup]')) { openSettings({ brain: true }); return; }
    const webOn = e.target.closest('[data-web-on]');
    if (webOn) {
      const chat = currentChat();
      const m = chat?.messages[Number(webOn.closest('.msg.ai')?.dataset.i)];
      prefs.webPictures = true;
      savePrefs();
      toast('Pictures from the web are on.');
      if (m?.web) searchPictures(chat, m);
      if (m) paintMessage(chat, m);
      return;
    }
    const carry = e.target.closest('[data-resume]');
    if (carry) { resumeOne(currentChat(), Number(carry.dataset.resume), true); return; }
    if (e.target.closest('[data-retry]')) retry();
  });
  $('#nav-open').addEventListener('click', openNav);
  $('#nav-close').addEventListener('click', closeNav);
  $('#scrim').addEventListener('click', closeNav);
  $('#open-apps').addEventListener('click', () => openApps());
  $('#open-settings').addEventListener('click', () => (BOT_FACE ? openBotSettings() : openSettings()));
  $('#open-install').addEventListener('click', openInstall);
  $('#brain-form').addEventListener('submit', saveBrainKey);
  $('#brain-remove').addEventListener('click', removeBrainKey);
  $('#settings-install')?.addEventListener('click', () => { closeModal($('#settings-modal')); openInstall(); });
  $('#limit-more').addEventListener('click', openSettings);
  $('#update-go').addEventListener('click', updateNow);
  $('#update-now').addEventListener('click', updateNow);
  $('#update-news').addEventListener('click', () => openNews({ ready: true }));
  $('#update-later').addEventListener('click', () => {
    try { sessionStorage.setItem(LATER, String(updates.latest)); } catch { /* blocked */ }
    renderUpdates();
  });
  $('#update-check').addEventListener('click', () => checkUpdates());
  $('#update-history').addEventListener('click', () => openNews());
  $('#news-modal').addEventListener('click', (e) => {
    if (e.target.closest('[data-update]')) { updateNow(); return; }
    const tryIt = e.target.closest('[data-try]');
    if (tryIt && isModel(tryIt.dataset.try)) {
      closeModal($('#news-modal'));
      setModel(tryIt.dataset.try);
      $('#input').focus();
    }
  });

  for (const m of $$('.modal')) {
    m.addEventListener('click', (e) => {
      if (e.target === m || e.target.closest('[data-close]')) closeModal(m);
    });
  }
  $('#settings-modal').addEventListener('click', (e) => { if (e.target.closest('#sign-out')) signOut(); });
  $('#own-list').addEventListener('click', ownSettingsClick);
  // Amboola 1.3 and 1.5 downloading: the menu and Settings say how far it got.
  onOwnChange((id, st) => {
    if (st.status === 'ready') ownOnDevice.add(id);
    const m = modelOf(id);
    for (const el of $$(`[data-own-tag="${id}"]`)) el.textContent = ownTagText(m);
    if (st.status !== 'loading' && !$('#settings-modal').hidden) renderOwnSettings();
  });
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
  $('#talk-btn').addEventListener('click', openTalk);
  $('#talk-orb').addEventListener('click', tapOrb);
  $('#talk-mute').addEventListener('click', toggleMute);
  $('#talk-end').addEventListener('click', closeTalk);
  bindVoiceSettings();
  bindFactSettings();
  // Escape closes what's open. Escapes the app uses are claimed (preventDefault), so
  // inside Claude they don't also stop Claude's voice; any other Escape stops reading.
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    if (talk.open) { e.preventDefault(); closeTalk(); return; }
    if (!$('#model-menu').hidden) { e.preventDefault(); closeMenu(true); return; }
    const open = $$('.modal').find((m) => !m.hidden);
    if (open) { e.preventDefault(); closeModal(open); return; }
    if ($('#app').classList.contains('nav-open')) { e.preventDefault(); closeNav(); return; }
    if (reader.reply && speech.mouth?.kind !== 'claude') stopReading(); // Claude stops its own voice
  });
  // A hidden tab can't listen: it waits for a tap when you come back.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && talk.open && (talk.state === 'starting' || talk.state === 'listening')) {
      stopListening();
      setTalk('ready');
    }
  });
}

// ---------- Amboola Bot (?bot) ----------
// The same app with another face: AMBOOLA robot helpers who live in a little room
// (bots/room.js), and one simple chat with no models to choose. You start with no bots: you
// make each one from the nine looks, give it a name, and watch it being built in the room. Each
// bot picks its brain itself (Auto, on this device), and nobody sees which. It shows a picture of each thing it
// lists, buttons that open other apps with the answer ready, and jobs with a time ("make a
// racing game, you have 1 day"): it builds the program, then keeps making it better until
// the time is up. A job runs while the app is open: closed, the bot naps, and it carries on
// when the app opens again (models on a device can't run while it's closed).
const NAP_AWAY = 2 * 60 * 1000; // away this long, and the bot is asleep in bed when you come back
const NAP_IDLE = 3 * 60 * 1000; // nothing to do for this long, and it goes to bed by itself
const NAP_FIRST = 6000; // back with a job to do: how long it sleeps before it carries on
const JOB_MS = 10 * 60 * 1000; // a build with no time given: about one pro build
const JOB_ROUNDS = 60; // a job's rounds are spread over its time: about this many at most
const ROUND_GAP = 30 * 1000; // the shortest break between two rounds
const JOB_ERRORS = 3; // this many rounds in a row that go wrong, and the job stops
const bots = { room: null, id: '', lastActive: Date.now(), hiddenAt: 0, napUntil: 0, said: '' };
const currentBot = () => (isMine(bots.id) ? botOf(bots.id) : null); // null: no bots yet
const inClaude = () => Boolean(window.claude?.use);
// A bot's talk is its newest chat that isn't a job; a job is a chat with chat.work.
const talkOf = (id) => chats.filter((c) => c.bot === id && !c.work).sort((a, b) => b.updatedAt - a.updatedAt)[0] || null;
const jobsOf = (id) => chats.filter((c) => c.work && (!id || c.bot === id)).sort((a, b) => b.work.started - a.work.started);
const jobOn = (c) => c.work.state === 'working' || c.work.state === 'waiting';
const jobById = (id) => chats.find((c) => c.id === id && c.work) || null;

// What a bot answers with: Auto picks Amboola 2.1 or 4.4 on this device for each message, on
// the bot's 10-second clock (open/prompt.js), and inside Claude it's Claude.
const botChoice = (id) => (inClaude()
  ? { model: 'claude', level: 'fast', mode: 'chat', bot: id }
  : { model: AUTO, level: AUTO, mode: 'chat', auto: true, bot: id });
// What a job builds with: Amboola 4.4 at High in Coding mode (a pro build: planned, written,
// tested, fixed and reviewed), 4.5 for a realistic 3D game once it's on this device, and
// Claude inside Claude. job: the model writes it itself (not the game kit), so it can go on
// making it better.
const jobChoice = (chat) => ({ model: inClaude() ? 'claude' : chat.work.model || '4.4', level: 'high', mode: 'coding', bot: chat.bot, job: true });
const needsBuilder = (chat) => !inClaude() && !deviceHas(jobChoice(chat).model);
const passed = (m) => m?.role === 'assistant' && (m.keptBest || ['passed', 'limited', 'later'].includes(m.test?.state));
const testsBusy = (chat) => tests.current?.chat === chat || tests.queue.some((j) => j.chat === chat) ||
  ['waiting', 'running'].includes(chat.messages.at(-1)?.test?.state);

// The bot says what a model said, without its name: "Downloading my brain to this device · 34% of 500 MB".
function botActivity(text) {
  if (!text) return '';
  return String(text)
    .replace(/^Downloading Amboola \d\.\d to this device/, 'Downloading my brain to this device')
    .replace(/^Getting Amboola \d\.\d ready$/, 'Getting my brain ready')
    .replace(/^Amboola \d\.\d is thinking$/, 'Thinking')
    .replace(/^Amboola \d\.\d is writing the program$/, 'Writing the program')
    .replace(/^Amboola \d\.\d is building$/, 'Building')
    .replace(/^Auto is picking a model$/, 'Thinking')
    .replace(/Amboola \d\.\d/g, 'my brain');
}
function botError(text) {
  const t = String(text || '');
  if (/^Couldn't download Amboola/.test(t)) return "I couldn't download my brain. Check your internet connection and try again: I need the internet only the first time.";
  if (/couldn't start on this device/.test(t)) return "My brain couldn't start on this device. Try Chrome or Edge on a computer.";
  return t.replace(/Amboola \d\.\d/g, 'my brain');
}

// A bot's own short line, with no model: when it starts a job, gets more time, and so on.
function botSays(chat, text, extra = {}) {
  const m = { role: 'assistant', text, status: 'done', bot: chat.bot, startedAt: Date.now(), tookMs: 0, canned: true, ...extra };
  chat.messages.push(m);
  chat.updatedAt = Date.now();
  return m;
}
const jobCard = (chat, job) => botSays(chat, '', { card: { job: job.id } });
// A job's name in a sentence: "the racing game".
function jobName(job) {
  const t = String(job.title || 'your program').replace(/^./, (ch) => ch.toLowerCase());
  return /^(a|an|the|my|your)\b/i.test(t) ? t : `the ${t}`;
}
// The bot's talk, ready for a new message (a new one if it has none, named after what you said).
function talkFor(bot, text) {
  let chat = currentChat();
  if (!(chat && chat.bot === bot.id && !chat.work)) chat = null;
  if (!chat) {
    chat = { id: uid(), bot: bot.id, title: makeTitle(text), createdAt: Date.now(), updatedAt: Date.now(), messages: [] };
    chats.unshift(chat);
  }
  if (chat.id !== ui.currentId) openChat(chat.id);
  return chat;
}
function clearInput() {
  $('#input').value = '';
  autoGrow();
  saveDraft();
}
// Something to draw after a bot line: the talk, saved and drawn again.
function botShow(chat) {
  saveChats();
  renderChatList();
  if (chat.id === ui.currentId) { renderThread(); scrollToBottom(); }
  syncComposer();
}

// What you send a bot. A build ("make a racing game, you have 1 day") becomes a job; just a
// time ("you have 1 day") is more time for its job; anything else, it answers. Looking at a
// job, what you write goes to that job ("make the car red").
function botSend(text) {
  text = String(text || '').trim();
  if (!text || !profile) return null;
  bots.lastActive = Date.now();
  const chat = currentChat();
  const bot = currentBot();
  if (chat?.work) return jobMessage(chat, text);
  if (!bot) { openMaker(); return null; }
  const time = onlyTime(text);
  if (time) return giveTime(bot, text, time);
  if (buildAsk(text)) return startJob(bot, text);
  if (ui.running.has(ui.currentId)) return null;
  return send(text, { choice: botChoice(bot.id), extra: { bot: bot.id } });
}

function startJob(bot, text) {
  const time = timeAsk(text);
  const task = withoutTime(text, time) || text;
  const talk = talkFor(bot, text);
  clearInput();
  talk.messages.push({ role: 'user', text });
  const now = Date.now();
  const ms = time?.ms || JOB_MS;
  const job = {
    id: uid(), bot: bot.id, title: jobTitle(task), createdAt: now, updatedAt: now,
    messages: [{ role: 'user', text: task }],
    work: { task, talk: talk.id, started: now, until: now + ms, given: Boolean(time), rounds: 0, state: 'working', phase: '', errors: 0, model: wants3dGame(task) && deviceHas('4.5') ? '4.5' : '4.4' },
  };
  chats.unshift(job);
  const line = time
    ? `On it! I'll make ${jobName(job)} and keep making it better for ${time.label}${time.capped ? ' (a week is the longest job I take)' : ''}. Keep me open and I work the whole time, even with the screen off. If your computer goes to sleep, I nap too and carry on when it wakes up.`
    : `On it! I'll build ${jobName(job)}: it takes about 10 minutes. Want me to keep making it better after that? Tell me how long, like “you have 1 day”.`;
  botSays(talk, line);
  jobCard(talk, job);
  if (needsBuilder(job)) { job.work.state = 'waiting'; job.work.needs = 'builder'; }
  botShow(talk);
  renderBotSide();
  workSoon();
  return null;
}

// Just a time: more (or less) time for the bot's newest job, from now.
function giveTime(bot, text, time) {
  const talk = talkFor(bot, text);
  clearInput();
  talk.messages.push({ role: 'user', text });
  const job = jobsOf(bot.id)[0];
  if (!job) {
    botSays(talk, `What should I make? Tell me, like “make a racing game, you have ${time.label}”.`);
    botShow(talk);
    return null;
  }
  setJobTime(job, time.ms);
  botSays(talk, `Okay! I'll keep working on ${jobName(job)} for ${time.label}${time.capped ? ' (a week is the longest job I take)' : ''}.`);
  jobCard(talk, job);
  botShow(talk);
  return null;
}
function setJobTime(job, ms) {
  const w = job.work;
  const now = Date.now();
  w.until = now + Math.min(MOST_MS, ms);
  w.given = true;
  if (!jobOn(job)) {
    w.state = 'working';
    w.phase = 'rest';
    w.nextAt = now;
    w.errors = 0;
    delete w.why;
    delete w.doneAt;
  }
  job.updatedAt = now;
  saveChats();
  paintJob(job);
  renderBotSide();
  workSoon();
}
// A message in a job: the bot changes the program now, then its rounds go on.
function jobMessage(job, text) {
  const time = onlyTime(text);
  clearInput();
  if (time) {
    job.messages.push({ role: 'user', text });
    setJobTime(job, time.ms);
    botSays(job, `Okay! I'll keep working on this for ${time.label}.`);
    botShow(job);
    return null;
  }
  if (ui.running.has(job.id) || testsBusy(job)) { toast(`${botOf(job.bot).name} is busy with this job right now. Try again in a minute.`); $('#input').value = text; autoGrow(); return null; }
  const c = jobChoice(job);
  if (!canStart(c) || !canAfford(costOf(c))) { $('#input').value = text; autoGrow(); return null; }
  const msg = { role: 'user', text };
  job.messages.push(msg);
  if (isClaude(c.model) && needsProgramCopy(job)) msg.program = programsOf(job).current;
  if (!jobOn(job)) { job.work.state = 'working'; job.work.until = Math.max(job.work.until, Date.now() + JOB_MS); delete job.work.doneAt; }
  job.work.phase = 'build';
  return ask(job, { choice: c });
}
function stopJob(job, why = 'stopped') {
  const w = job.work;
  ui.running.get(job.id)?.controller.abort();
  dropTests(job);
  w.state = 'stopped';
  w.why = why;
  w.doneAt = Date.now();
  w.phase = 'rest';
  job.updatedAt = Date.now();
  const talk = chats.find((c) => c.id === w.talk);
  if (talk && why === 'error') {
    botSays(talk, `I stopped working on ${jobName(job)}: something kept going wrong. Press See the work to find out what, or tell me to try again with more time, like “you have 1 hour”.`);
    jobCard(talk, job);
  }
  if (why === 'error' && bots.room?.bot.id === job.bot) bots.room.oops();
  saveChats();
  if (talk) botShow(talk);
  paintJob(job);
  renderBotSide();
}
function finishJob(job) {
  const w = job.work;
  w.state = 'done';
  w.doneAt = Date.now();
  w.phase = 'rest';
  job.updatedAt = Date.now();
  const talk = chats.find((c) => c.id === w.talk);
  const program = jobProgram(job);
  if (talk) {
    const better = w.rounds ? ` and made it better ${plural(w.rounds, 'time')}` : '';
    botSays(talk, program
      ? `I finished ${jobName(job)}! I built it${better}. Press Play to try it.`
      : `My time for ${jobName(job)} is up, but I didn't get a program working. Tell me more time, like “you have 1 hour”, and I'll try again.`);
    jobCard(talk, job);
    botShow(talk);
  }
  if (bots.room?.bot.id === job.bot && program) bots.room.celebrate();
  if (job.bot !== bots.id || !BOT_FACE) toast(`${botOf(job.bot).name} finished ${jobName(job)}`);
  saveChats();
  paintJob(job);
  renderBotSide();
}

// The newest program of a job that passed its test (or the newest program, while none has).
function jobProgram(job) {
  const { steps, current } = programsOf(job);
  for (let i = job.messages.length - 1; i >= 0; i--) {
    if (!passed(job.messages[i])) continue;
    const code = steps.get(i)?.code;
    if (code) return { code, i, ok: true };
  }
  return current ? { code: current, i: -1, ok: false } : null;
}
// The newest changes broke the program: the job goes on from the last version that passed.
function keepPassing(job) {
  const { steps, current } = programsOf(job);
  for (let i = job.messages.length - 1; i >= 0; i--) {
    const m = job.messages[i];
    if (!passed(m)) continue;
    const code = steps.get(i)?.code;
    if (!code || code === current) return false;
    job.messages.push({
      role: 'assistant', bot: job.bot, model: m.model, level: m.level, mode: 'coding', status: 'done', startedAt: Date.now(), tookMs: 0, keptBest: true,
      text: `That change broke the program, so I went back to the last version that worked.\n\n\`\`\`html\n${code}\n\`\`\``,
    });
    programCache.delete(job);
    return true;
  }
  return false;
}

// The jobs go on by themselves: each one builds its program, then keeps making it better in
// rounds spread over its time, with a break between them, until the time is up.
const gapOf = (w) => Math.max(ROUND_GAP, Math.round((w.until - w.started) / JOB_ROUNDS));
let workTimer = 0;
const workSoon = () => { clearTimeout(workTimer); workTimer = setTimeout(workTick, 80); };
function workTick() {
  // Jobs work in Amboola Bot only: in Amboola AI a job's chat waits for Amboola Bot to open.
  if (!profile || !BOT_FACE) return;
  testLater();
  keepAwake();
  const now = Date.now();
  for (const job of jobsOf()) {
    const w = job.work;
    if (w.state === 'waiting' && w.needs === 'builder' && !builderLoading && !needsBuilder(job)) builderReady(job);
    if (w.state !== 'working') continue;
    if (ui.running.has(job.id) || testsBusy(job)) continue;
    const last = job.messages.at(-1);
    if (last?.status === 'interrupted' || last?.test?.state === 'interrupted') continue; // carries on by itself (resumeAll)
    // A step (the build, or a round with its tests and fixes) just ended.
    if (w.phase === 'build') { endStep(job); continue; }
    const first = !job.messages.some((m) => m.role === 'assistant');
    if (!first && now >= w.until) { finishJob(job); continue; }
    if (now < bots.napUntil && job.bot === bots.id) continue; // napping first, after you were away
    if (needsBuilder(job)) {
      w.state = 'waiting';
      w.needs = 'builder';
      saveChats();
      paintJob(job);
      continue;
    }
    if (now < (w.nextAt || 0)) continue;
    const c = jobChoice(job);
    if (!canStart(c, true) || !canAfford(costOf(c), true)) { w.nextAt = now + 15000; continue; }
    if (first || last?.role === 'user') {
      w.phase = 'build';
      ask(job, { choice: c });
      continue;
    }
    startRound(job, c);
  }
  syncRoom();
}
function endStep(job) {
  const w = job.work;
  const last = job.messages.at(-1);
  w.phase = 'rest';
  if (last?.status === 'stopped') { stopJob(job); return; }
  if (last?.status === 'error' || last?.status === 'notice') {
    w.errors = (w.errors || 0) + 1;
    if (w.errors >= JOB_ERRORS) { stopJob(job, 'error'); return; }
  } else if (passed(last)) w.errors = 0;
  if (!passed(last)) keepPassing(job);
  w.nextAt = Date.now() + gapOf(w);
  job.updatedAt = Date.now();
  saveChats();
  paintJob(job);
  renderBotSide();
  workSoon();
}
function startRound(job, c) {
  const w = job.work;
  const steps = programsOf(job).steps;
  const newest = job.messages[job.messages.findLastIndex((m, k) => m.role === 'assistant' && steps.has(k))];
  w.rounds += 1;
  w.phase = 'build';
  // Still broken, with no version that passed to go back to: this round fixes it. (That's also
  // a version whose code was checked with the screen off, and that broke when it was played.)
  if (newest?.test && !passed(newest) && (newest.test.errors?.length || newest.test.failed?.length)) {
    sendFix(job, newest, { auto: true, round: 1 });
    return;
  }
  const msg = { role: 'user', auto: 'improve', round: w.rounds, text: improveAsk({ left: leftLabel(w.until - Date.now()), round: w.rounds }) };
  job.messages.push(msg);
  if (isClaude(c.model) && needsProgramCopy(job)) msg.program = programsOf(job).current;
  ask(job, { choice: c });
}
setInterval(workTick, 5000);

// ---- With the screen off ----
// A hidden page (the screen off with the lid closed, or another tab or app in front) can't play
// a game: browsers don't draw it. So the test window waits for the page to show again, and a
// bot's job doesn't wait: each new version gets a quick check of its code instead
// (bots/check.js: every script compiled, never run). A mistake goes back to be fixed, like a
// test's, and the newest version is played for real when the page shows again (testLater).
function checkHidden() {
  if (!BOT_FACE || !profile) return;
  const mine = tests.queue.filter((j) => j.chat.work);
  if (!mine.length) return;
  tests.queue = tests.queue.filter((j) => !j.chat.work);
  for (const { chat, reply, code } of mine) {
    if (!chats.includes(chat) || !chat.messages.includes(reply) || !reply.test) continue;
    const t = reply.test;
    t.state = 'running';
    t.quick = true;
    paintMessage(chat, reply);
    const done = (problems) => {
      if (reply.test !== t || t.state !== 'running') return; // stopped meanwhile (dropTests)
      t.errors = problems || [];
      t.state = problems?.length ? 'failed' : 'later';
      if (!problems) t.unchecked = true; // this page may not compile code (inside Claude, say)
      afterTest(chat, reply);
    };
    codeProblems(code).then(done, () => done(null));
  }
}
// Back on screen: a job's newest version that only had its code checked is played now.
function testLater() {
  if (!BOT_FACE || !profile || document.hidden) return;
  for (const job of jobsOf()) {
    if (ui.running.has(job.id) || testsBusy(job)) continue;
    const steps = programsOf(job).steps;
    const m = job.messages[job.messages.findLastIndex((x, k) => x.role === 'assistant' && steps.has(k))];
    if (m?.test?.state === 'later') testReply(job, m);
  }
}
// While a bot works on a job and the page shows, the computer doesn't fall asleep by itself (a
// screen wake lock, which the browser lets go of when the page is hidden: then the computer's own
// settings decide, as when its lid is closed).
let wakeLock = null;
function keepAwake() {
  const want = BOT_FACE && profile && prefs.botAwake !== false && !document.hidden && jobsOf().some((j) => j.work.state === 'working');
  if (want && !wakeLock && navigator.wakeLock) {
    wakeLock = 'asking';
    navigator.wakeLock.request('screen').then((lock) => {
      wakeLock = lock;
      lock.addEventListener('release', () => { if (wakeLock === lock) wakeLock = null; });
      keepAwake(); // still wanted? (the job may have ended meanwhile)
    }, () => { wakeLock = 'no'; }); // not allowed here (or the battery is low): asked again next time the page shows
  } else if (!want && wakeLock && wakeLock !== 'asking' && wakeLock !== 'no') {
    const lock = wakeLock;
    wakeLock = null;
    lock.release().catch(() => {});
  }
}
document.addEventListener('visibilitychange', () => {
  if (wakeLock === 'no') wakeLock = null;
  if (!document.hidden) keepAwake();
});

// The builder brain (Amboola 4.4, or 4.5), downloaded once when a job needs it. A job waits
// for it, and its time starts once it's here, so the download doesn't use it up.
let builderLoading = null;
function builderReady(job) {
  const w = job.work;
  w.state = 'working';
  delete w.needs;
  delete w.problem;
  const ms = w.until - w.started;
  w.started = Date.now();
  w.until = w.started + ms;
  saveChats();
  paintJob(job);
}
function getBuilder(job) {
  const id = jobChoice(job).model;
  if (builderLoading) return;
  job.work.needs = 'builder';
  builderLoading = loadOpen(id)
    .then(() => {
      for (const j of jobsOf()) if (j.work.state === 'waiting' && j.work.needs === 'builder' && !needsBuilder(j)) builderReady(j);
      checkOwnFiles();
    })
    .catch((e) => { job.work.problem = /fetch|network|load failed|failed to load|404|403/i.test(String(e?.message)) ? "I couldn't download it. Check your internet connection and try again." : "My builder brain couldn't start on this device. It works best in Chrome or Edge on a computer with a graphics chip."; })
    .finally(() => {
      builderLoading = null;
      saveChats();
      for (const j of jobsOf()) paintJob(j);
      renderBotSide();
      workSoon();
    });
  paintJob(job);
}
onOpenChange((id) => { if (builderLoading && (id === '4.4' || id === '4.5')) for (const j of jobsOf()) if (j.work.state === 'waiting') paintJob(j); });

// ---------- A job's card in the talk, and the job's work ----------
function jobDoing(job) {
  const w = job.work;
  const now = Date.now();
  const last = job.messages.at(-1);
  if (w.state === 'waiting') return '';
  if (w.state === 'done') return w.rounds ? `Done · built it and made it better ${plural(w.rounds, 'time')}` : 'Done';
  if (w.state === 'stopped') return w.why === 'error' ? 'Stopped: something kept going wrong' : 'Stopped';
  if (ui.running.has(job.id)) {
    if (last?.pro && !last.text && !last.pro.planned) return 'Planning it';
    return botActivity(last?.activity) || (last?.text ? (last.fix ? 'Fixing a problem' : 'Writing the program') : 'Thinking');
  }
  if (['waiting', 'running'].includes(last?.test?.state)) return 'Testing it';
  if (w.phase === 'rest' && w.nextAt > now) return now >= w.until - gapOf(w) ? 'Almost done' : `Taking a break · next round in ${leftLabel(w.nextAt - now)}`;
  return 'Working';
}
function jobCardHtml(m, i) {
  const job = jobById(m.card.job);
  if (!job) return '<p class="note">This job was deleted.</p>';
  const w = job.work;
  const now = Date.now();
  const bot = botOf(job.bot);
  const total = Math.max(1, w.until - w.started);
  const end = w.doneAt || now;
  const pct = w.state === 'done' ? 100 : Math.max(2, Math.min(100, Math.round(((Math.min(end, w.until) - w.started) / total) * 100)));
  const program = jobProgram(job);
  const on = jobOn(job);
  const doing = jobDoing(job);
  const busy = on && w.state === 'working' && (ui.running.has(job.id) || testsBusy(job));
  let need = '';
  if (w.state === 'waiting' && w.needs === 'builder') {
    const id = jobChoice(job).model;
    const s = openState(id);
    const loading = builderLoading && s.status === 'loading';
    need = loading
      ? `<p class="job-doing">${DOTS}<span>${escapeHtml(botActivity(openActivity(id, s)).replace('my brain', 'my builder brain'))}</span></p>`
      : `<p class="job-need">To build, I need my builder brain on this device: about ${mb(modelOf(id).size * 1e6)}, downloaded once. Then my time starts.` +
        `<small>${escapeHtml(w.problem || 'It works best on a computer with a graphics chip, in Chrome or Edge.')}</small></p>` +
        `<div class="job-buttons"><button class="primary small" type="button" data-get-builder="${escapeHtml(job.id)}">${icon('i-download')}<span>Get it</span></button></div>`;
  }
  const meta = w.state === 'done' || w.state === 'stopped'
    ? `<span>${escapeHtml(bot.name)} worked ${spanLabel(Math.max(60000, end - w.started))}</span><span>${w.state === 'done' ? 'Finished' : 'Stopped'}</span>`
    : w.state === 'waiting' ? `<span>${spanLabel(total)} of work</span><span>Waiting</span>`
    : `<span>${leftLabel(w.until - now)} left</span><span>${w.rounds ? `Round ${w.rounds}` : 'First build'}</span>`;
  const buttons = [];
  if (program) buttons.push(`<button class="primary small" type="button" data-job-play="${escapeHtml(job.id)}">${icon('i-play')}<span>Play</span></button>`);
  if (job.messages.length > 1) buttons.push(`<button class="ghost small" type="button" data-job-open="${escapeHtml(job.id)}">${icon('i-code')}<span>See the work</span></button>`);
  if (on) buttons.push(`<button class="ghost small" type="button" data-job-stop="${escapeHtml(job.id)}">${icon('i-stop')}<span>Stop</span></button>`);
  const more = w.state !== 'waiting'
    ? `<div class="job-more"><span>${on ? 'Give me more time:' : 'Keep going:'}</span>${[['1 hour', 3600e3], ['1 day', 864e5], ['1 week', 6048e5]].map(([label, ms]) =>
      `<button type="button" data-job-time="${escapeHtml(job.id)}" data-ms="${ms}">${label}</button>`).join('')}</div>` : '';
  return `<div class="job-card ${escapeHtml(w.state)}"><div class="job-head"><span class="job-icon">${icon('i-wrench')}</span>` +
    `<div><strong>${escapeHtml(job.title)}</strong><small>${escapeHtml(bot.name)}'s job${w.given || w.state !== 'working' ? '' : ' · about 10 minutes'}</small></div></div>` +
    `<div class="job-bar" role="progressbar" aria-label="Time used" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div>` +
    `<div class="job-meta">${meta}</div>` +
    (doing ? `<p class="job-doing">${busy ? DOTS : ''}<span>${escapeHtml(doing)}</span></p>` : '') +
    need +
    (buttons.length && !need ? `<div class="job-buttons">${buttons.join('')}</div>` : '') +
    (program && !program.ok && w.state === 'working' ? '<p class="note">It hasn\'t passed its test yet: Play shows it as it is now.</p>' : '') +
    more + '</div>';
}
// Draws a job's cards (and the job, when it's open) again.
function paintJob(job) {
  const open = currentChat();
  if (!open) return;
  if (open.id === job.id) { renderBotTop(); return; }
  open.messages.forEach((m) => { if (m.card?.job === job.id) paintMessage(open, m); });
}
function openJob(id) {
  const job = jobById(id);
  if (!job) return;
  if (job.bot !== bots.id) pickBot(job.bot, { open: false });
  openChat(job.id);
  scrollToBottom();
}

// ---------- After a bot answers: pictures of the things it listed, and apps ----------
const itemsWork = new WeakSet();
function botAnswered(chat, reply) {
  const question = String(chat.messages[chat.messages.indexOf(reply) - 1]?.text || '');
  reply.apps = appActions(question, reply.text, { title: chat.title });
  if (!reply.web && !reply.items && wantsItemPictures(question)) {
    const names = itemNames(reply.text);
    if (names.length >= 2) {
      reply.items = { status: 'looking', list: names.map((name) => ({ name })) };
      findItemPictures(chat, reply);
    }
  }
  saveChats();
  paintMessage(chat, reply);
}
function findItemPictures(chat, reply) {
  const it = reply.items;
  if (!prefs.webPictures) { it.status = 'off'; return; }
  if (navigator.onLine === false) { it.status = 'offline'; return; }
  it.status = 'looking';
  itemsWork.add(reply);
  const keep = (p) => (p ? { title: p.title, page: p.page, thumb: p.thumb, filePage: p.filePage, artist: p.artist, license: p.license } : null);
  Promise.all(it.list.map((x) => findPictures(x.name).then((found) => { x.picture = keep(found[0]); }).catch(() => { x.picture = null; })))
    .then(() => { it.status = it.list.some((x) => x.picture) ? 'found' : 'none'; })
    .finally(() => {
      itemsWork.delete(reply);
      if (!chats.includes(chat)) return;
      saveChats();
      paintMessage(chat, reply);
    });
}
function itemsHtml(m) {
  const it = m.items;
  if (!it) return '';
  if (it.status === 'looking') return itemsWork.has(m) ? `<div class="web-pics looking">${DOTS}<span>Finding a picture of each one</span></div>` : '';
  if (it.status === 'off') return '<p class="note web-note">Pictures from the web are off, so I didn\'t look for any. <button type="button" class="link-btn" data-items-on>Turn them on</button></p>';
  const list = (it.list || []).filter((x) => x.picture && wikimediaUrl(x.picture.thumb) && /^https:\/\/commons\.wikimedia\.org\//.test(x.picture.filePage));
  if (!list.length) return '';
  return `<div class="item-pics">${list.map((x) => `<figure class="item-pic"><a href="${escapeHtml(x.picture.filePage)}" target="_blank" rel="noopener noreferrer" title="See it full size on Wikimedia Commons">` +
    `<img src="${escapeHtml(x.picture.thumb)}" alt="${escapeHtml(x.name)}" loading="lazy" referrerpolicy="no-referrer"></a>` +
    `<figcaption><strong>${escapeHtml(x.name)}</strong><small>${escapeHtml(x.picture.artist)} · ${escapeHtml(x.picture.license)}</small></figcaption></figure>`).join('')}</div>` +
    `<p class="web-from">${icon('i-ext')}<span>Pictures from Wikipedia, via Wikimedia Commons. Tap one to see it full size.</span></p>`;
}
const CAN_SHARE_TEXT = CAN_DOWNLOAD && typeof navigator.share === 'function';
function appsHtml(m, i) {
  const acts = (m.apps || []).filter((a) => /^(https:\/\/|mailto:)/.test(a.url));
  const share = CAN_SHARE_TEXT && m.text ? `<button type="button" class="app-act" data-share="${i}">${icon('i-share')}<span>Share</span></button>` : '';
  if (!acts.length && !share) return '';
  return `<div class="app-acts">${acts.map((a) => `<a class="app-act" href="${escapeHtml(a.url)}" target="_blank" rel="noopener noreferrer">${icon('i-ext')}<span>${escapeHtml(a.label)}</span></a>`).join('')}${share}</div>`;
}
function shareReply(i) {
  const chat = currentChat();
  const m = chat?.messages[i];
  if (!m?.text || !CAN_SHARE_TEXT) return;
  const text = m.text.replace(/```[\s\S]*?```/g, '').replace(/\*\*|__|`/g, '').replace(/^#+\s*/gm, '').trim();
  navigator.share({ title: chat.title, text }).catch(() => {});
}

// ---------- The screen ----------
function pickBot(id, { open = true } = {}) {
  if (!isMine(id)) return;
  bots.id = id;
  prefs.bot = id;
  savePrefs();
  bots.lastActive = Date.now();
  bots.room?.setBot(botOf(id));
  if (open) openChat(talkOf(id)?.id || null);
  renderBotSide();
  syncRoom();
}
function renderBotSide() {
  if (!BOT_FACE || !profile) return;
  const room = bots.room;
  const mine = myBots();
  // After your bots: Add a bot. With none yet, it's a big picture.
  const add = mine.length >= BOTS.length ? '' : mine.length
    ? '<li><button type="button" class="bot-item add-bot" data-make-bot><img src="bots/add-face.webp" alt="" width="40" height="40"><span class="bot-text"><strong>Add a bot</strong><small>Make a new helper</small></span></button></li>'
    : '<li><button type="button" class="add-bot-card" data-make-bot><img src="bots/add.webp" alt="" width="640" height="400"><span><strong>Add a bot</strong><small>Make your first robot helper</small></span></button></li>';
  $('#bot-list').innerHTML = mine.map((b) => {
    const job = jobsOf(b.id).find(jobOn);
    const talk = talkOf(b.id);
    const thinking = talk && ui.running.has(talk.id);
    const asleep = room?.bot?.id === b.id && room.asleep;
    const dot = thinking ? 'thinking' : job?.work.state === 'working' ? 'working' : asleep ? 'asleep' : '';
    const line = thinking ? 'Thinking…' : job ? `Working on ${jobName(job)}` : asleep ? 'Asleep' : b.role;
    return `<li><button type="button" class="bot-item${b.id === bots.id ? ' active' : ''}" data-bot="${b.id}" aria-current="${b.id === bots.id}">` +
      `<img src="${faceUrl(b)}" alt="" width="40" height="40" loading="lazy"><span class="bot-text"><strong>${escapeHtml(b.name)}</strong><small>${escapeHtml(line)}</small></span>` +
      `<span class="bot-dot ${dot}" aria-hidden="true"></span></button></li>`;
  }).join('') + add;
  const jobs = jobsOf().slice(0, 12);
  $('#jobs-label').hidden = !jobs.length;
  $('#job-list').innerHTML = jobs.map((j) => {
    const w = j.work;
    const line = w.state === 'working' ? `${leftLabel(w.until - Date.now())} left` : w.state === 'waiting' ? 'Waiting to start' : w.state === 'done' ? 'Done' : 'Stopped';
    return `<li><button type="button" class="job-item${j.id === ui.currentId ? ' active' : ''}" data-job="${escapeHtml(j.id)}">` +
      `<img src="${faceUrl(botOf(j.bot))}" alt="" width="30" height="30" loading="lazy"><span class="job-text"><strong>${escapeHtml(j.title)}</strong><small>${escapeHtml(line)}</small></span></button></li>`;
  }).join('');
  renderBotTop();
}
function botStatusLine() {
  const room = bots.room;
  const bot = currentBot();
  if (!bot) return 'Make your first bot';
  const talk = talkOf(bot.id);
  if (talk && ui.running.has(talk.id)) return 'Thinking…';
  const job = jobsOf(bot.id).find(jobOn);
  if (job) return `Working on ${jobName(job)}`;
  if (room?.asleep) return 'Asleep · tap me to wake me up';
  return bot.role;
}
function renderBotTop() {
  if (!BOT_FACE || !profile) return;
  const chat = currentChat();
  const bot = currentBot();
  const top = $('#bot-top');
  top.hidden = false;
  if (chat?.work) {
    top.innerHTML = `<button type="button" class="back" data-back-talk>${icon('i-back')}<span>${escapeHtml(botOf(chat.bot).name)}</span></button>` +
      `<span class="who"><strong>${escapeHtml(chat.title)}</strong><small>${escapeHtml(jobDoing(chat) || 'Waiting to start')}</small></span>`;
    return;
  }
  if (!bot) { top.innerHTML = `<img src="bots/add-face.webp" alt="" width="32" height="32"><span class="who"><strong>Amboola Bot</strong><small>${escapeHtml(botStatusLine())}</small></span>`; return; }
  top.innerHTML = `<img src="${faceUrl(bot)}" alt="" width="32" height="32"><span class="who"><strong>${escapeHtml(bot.name)}</strong><small>${escapeHtml(botStatusLine())}</small></span>`;
}
// The room shows what the bot is doing for you.
function syncRoom() {
  const room = bots.room;
  if (!room || !profile) return;
  const id = room.bot?.id;
  if (!id) return;
  const talk = talkOf(id);
  let status = 'idle';
  if (talk && ui.running.has(talk.id)) status = talk.messages.at(-1)?.status === 'streaming' ? 'talking' : 'thinking';
  else if (jobsOf(id).some((j) => j.work.state === 'working' && j.work.phase === 'build')) status = 'working';
  if (status !== 'idle' && Date.now() < bots.napUntil) return; // still napping a little
  room.setStatus(status);
  if (bots.said !== `${id}:${room.mood}:${status}`) {
    bots.said = `${id}:${room.mood}:${status}`;
    renderBotSide();
  }
}
// The bot's welcome: it says hi, what it's good at, and some things to ask.
function renderBotWelcome() {
  const bot = currentBot();
  const name = firstName(profile.name);
  if (!bot) {
    // No bots yet: make the first one.
    $('#greeting').textContent = `Hi ${name}! You don't have any bots yet`;
    $('#welcome-sub').hidden = false;
    $('#welcome-sub').textContent = 'Make your first one: pick how it looks, give it a name, and watch it being built.';
    $('#chips').innerHTML = `<button type="button" class="primary make-first" data-make-bot>${icon('i-plus')}<span>Make a bot</span></button>`;
    $('#bot-note')?.setAttribute('hidden', '');
    return;
  }
  $('#greeting').textContent = `Hi ${name}, I'm ${bot.name}!`;
  $('#welcome-sub').hidden = false;
  $('#welcome-sub').textContent = bot.about;
  $('#chips').innerHTML = bot.starters.map((s) => `<button type="button" class="chip">${escapeHtml(s)}</button>`).join('');
  // The first answer downloads the brain, once.
  let note = $('#bot-note');
  if (!note) {
    note = document.createElement('p');
    note.id = 'bot-note';
    note.className = 'bot-note';
    $('#chips').after(note);
  }
  const ready = inClaude() || deviceHas('2.1') || deviceHas('4.4');
  note.hidden = ready;
  note.textContent = ready ? '' : `My first answer downloads my brain to this device (about ${mb(modelOf('2.1').size * 1e6)}), once. Then I answer in about 10 seconds, even offline.`;
}
function renderBotComposer() {
  const chat = currentChat();
  const bot = chat?.work ? botOf(chat.bot) : currentBot();
  $('#input').placeholder = !bot ? 'Make a bot first' : chat?.work ? `Tell ${bot.name} what to change` : `Ask ${bot.name} anything`;
}

function enterBot(away) {
  document.title = 'Amboola Bot';
  bots.id = isMine(prefs.bot) ? prefs.bot : '';
  if (!bots.room) {
    $('#bot-room').hidden = false;
    $('#bot-side').hidden = false;
    bots.room = createRoom($('#bot-room'), { onTap: roomTapped, onMake: openMaker, name: () => (profile ? firstName(profile.name) : '') });
    // The program being tested plays on the bot's monitor.
    bots.room.screen.appendChild($('#test-bay'));
    // The other bots' pictures, once, so they're saved for when there's no internet.
    setTimeout(() => { for (const b of BOTS) new Image().src = spriteUrl(b); }, 6000);
  }
  bots.room.sound.on = prefs.botSound !== false;
  bots.lastActive = Date.now();
  // Back after a while: the bot is asleep in bed, snoring. With a job to do, it sleeps a few
  // seconds, then gets up and carries on.
  const nap = away > NAP_AWAY && prefs.botNaps !== false;
  if (nap && jobsOf(bots.id).some((j) => j.work.state === 'working')) bots.napUntil = Date.now() + NAP_FIRST;
  // No bots yet: the room is empty, with a picture to make the first one.
  if (currentBot()) bots.room.setBot(currentBot(), { asleep: nap });
  else bots.room.empty();
  openChat(currentBot() ? talkOf(bots.id)?.id || null : null);
  renderBotSide();
  syncRoom();
}
function roomTapped(kind) {
  bots.lastActive = Date.now();
  if (kind === 'woke') { bots.napUntil = 0; syncRoom(); }
  renderBotSide();
}
// Nothing to do for a while: it goes to bed by itself. Away from the tab for a while: it's asleep
// when you come back (unless it was working).
setInterval(() => {
  const room = bots.room;
  if (!BOT_FACE || !room || !profile || document.hidden || prefs.botNaps === false) return;
  syncRoom();
  if (room.mood === 'awake' && Date.now() - bots.lastActive > NAP_IDLE && !$('#input').value.trim()) {
    const id = room.bot.id;
    const talk = talkOf(id);
    if (!(talk && ui.running.has(talk.id)) && !jobsOf(id).some((j) => j.work.state === 'working' && j.work.phase === 'build')) {
      room.sleep();
      setTimeout(renderBotSide, 4000);
    }
  }
}, 2000);
document.addEventListener('visibilitychange', () => {
  if (!BOT_FACE || !bots.room || !profile) return;
  if (document.hidden) { bots.hiddenAt = Date.now(); return; }
  const away = bots.hiddenAt ? Date.now() - bots.hiddenAt : 0;
  bots.hiddenAt = 0;
  if (away > NAP_AWAY && prefs.botNaps !== false && bots.room.mood === 'awake') {
    const id = bots.room.bot.id;
    const talk = talkOf(id);
    if (!(talk && ui.running.has(talk.id)) && !jobsOf(id).some((j) => j.work.state === 'working' && j.work.phase === 'build')) {
      bots.room.sleep(true);
      renderBotSide();
    }
  }
});
for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => { bots.lastActive = Date.now(); }, { capture: true, passive: true });

// ---------- Making a bot ----------
// Pick how it looks (one of the nine, each once), give it a name, and it's built in the room.
const maker = { look: '' };
const lookOf = (id) => BOTS.find((b) => b.id === id);
function openMaker() {
  if (!BOT_FACE || !profile) return;
  const free = BOTS.filter((b) => !isMine(b.id));
  if (!free.length) { toast('You have made every bot there is'); return; }
  maker.look = free[0].id;
  $('#make-name').value = free[0].name;
  $('#make-error').hidden = true;
  renderMaker();
  openModal('make-bot-modal');
}
function renderMaker() {
  $('#make-looks').innerHTML = BOTS.map((b) => {
    const have = isMine(b.id);
    const on = b.id === maker.look;
    return `<button type="button" class="make-look${on ? ' on' : ''}" data-look="${b.id}" aria-pressed="${on}"${have ? ' disabled' : ''}>` +
      `<img src="${faceUrl(b)}" alt="" width="64" height="64"><strong>${escapeHtml(b.name)}</strong><small>${have ? 'You have it' : escapeHtml(b.role)}</small></button>`;
  }).join('');
  renderMakerAbout();
}
// What the bot you're making is good at, with the name you gave it.
function renderMakerAbout() {
  const look = lookOf(maker.look);
  if (!look) return;
  const name = cleanBotName($('#make-name').value);
  const say = name && !nameProblem(name) ? name : look.name;
  $('#make-about').textContent = `${look.role}. ${look.about.split(look.name).join(say)}`;
}
function makeBot(id, name) {
  if (!isBot(id) || isMine(id)) return;
  prefs.myBots = setMine([...prefs.myBots, { id, name, madeAt: Date.now() }]);
  prefs.bot = id;
  bots.id = id;
  savePrefs();
  closeModal($('#make-bot-modal'));
  bots.lastActive = Date.now();
  bots.napUntil = 0;
  bots.room?.build(currentBot());
  openChat(talkOf(id)?.id || null);
  renderBotSide();
  syncRoom();
}
function bindMaker() {
  $('#make-looks').addEventListener('click', (e) => {
    const b = e.target.closest('[data-look]');
    if (!b || b.disabled) return;
    maker.look = b.dataset.look;
    // The new look's own name, unless you wrote one of your own.
    const name = cleanBotName($('#make-name').value);
    if (!name || BOTS.some((x) => x.name.toLowerCase() === name.toLowerCase())) $('#make-name').value = lookOf(maker.look).name;
    $('#make-error').hidden = true;
    renderMaker();
    $(`#make-looks [data-look="${maker.look}"]`)?.focus();
  });
  $('#make-name').addEventListener('input', () => { $('#make-error').hidden = true; renderMakerAbout(); });
  $('#make-bot-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = cleanBotName($('#make-name').value);
    // (Made in another window meanwhile: pick another look.)
    const why = isMine(maker.look) ? 'You have this one already: pick another look' : nameProblem(name, myBots().map((b) => b.name));
    if (why) {
      if (isMine(maker.look)) renderMaker();
      $('#make-error').textContent = why;
      $('#make-error').hidden = false;
      $('#make-name').focus();
      return;
    }
    makeBot(maker.look, name);
  });
  // Add a bot (in your bots, the room and the welcome).
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-make-bot]')) { e.preventDefault(); closeNav(); openMaker(); }
  });
}

// ---------- Settings (simple: no models to see) ----------
function openBotSettings() {
  const has = (id) => inClaude() || deviceHas(id);
  const brain = (label, id, about) => `<div class="bot-brain"><span class="set-name">${label}<small>${about}</small></span>` +
    `<span class="pill">${has(id) ? 'Ready' : `${mb(modelOf(id).size * 1e6)} · not yet`}</span></div>`;
  const v = updates.page || updates.version;
  $('#bot-settings-body').innerHTML = `
    <h3 class="sheet-h">Your bots</h3>
    <p class="muted">Your bots pick their brain by themselves for each message. Their brains run right on this device, so they're free and private, and work offline once downloaded.</p>
    <div class="bot-brains">
      ${brain('Brain', '2.1', 'For answers. Downloaded with the first answer.')}
      ${brain('Builder brain', '4.4', 'For jobs: games and apps. Downloaded when the first job starts, if you say yes.')}
    </div>
    <div class="set-rows">
      <label class="set-row check"><span class="set-name">Sounds<small>Snoring, beeps and stomps. Your browser plays them after your first tap.</small></span><input type="checkbox" class="switch" id="bot-sound"${prefs.botSound !== false ? ' checked' : ''}></label>
      <label class="set-row check"><span class="set-name">Naps<small>When you're away for a few minutes, your bot goes to bed. Tap it to wake it up.</small></span><input type="checkbox" class="switch" id="bot-naps"${prefs.botNaps !== false ? ' checked' : ''}></label>
      <label class="set-row check"><span class="set-name">Keep the computer awake<small>While a bot works on a job and Amboola Bot is on the screen, the computer doesn't go to sleep by itself.</small></span><input type="checkbox" class="switch" id="bot-awake"${prefs.botAwake !== false ? ' checked' : ''}></label>
      <label class="set-row check"><span class="set-name">Pictures from the web<small>When an answer lists things you can see, like foods or animals, your bot finds a free picture of each one on Wikipedia. Only their names go to Wikipedia.</small></span><input type="checkbox" class="switch" id="bot-pictures"${prefs.webPictures ? ' checked' : ''}></label>
      <label class="set-row check"><span class="set-name">Check facts on Wikipedia<small>For a question of fact, your bot can read the start of a Wikipedia article. Only your question goes there.</small></span><input type="checkbox" class="switch" id="bot-facts"${prefs.factsOnline ? ' checked' : ''}></label>
    </div>
    <h3 class="sheet-h">Jobs</h3>
    <p class="muted">Tell a bot what to build and how long it has, like “make a racing game, you have 1 day”. It builds it, tests it, then keeps making it better until the time is up. It works while Amboola Bot is open, also behind other windows and with the screen off. When your computer sleeps, your bot naps too and carries on when it wakes up.</p>
    <h3 class="sheet-h">Working with the lid closed</h3>
    <p class="muted">Your bots work on this computer, so it has to stay awake. Leave Amboola Bot open, plug the computer in, and then:</p>
    <ul class="bot-steps">
      <li><b>Windows:</b> in Settings, search for <i>lid</i> and set closing the lid to <i>Do nothing</i> when plugged in. Then search for <i>sleep</i> and set sleep to <i>Never</i> when plugged in.</li>
      <li><b>Chromebook:</b> in Settings, open Device, then Power. Turn off <i>Sleep when cover is closed</i>, and when idle while charging, pick <i>Turn off display</i> instead of <i>Sleep</i>.</li>
      <li><b>Mac:</b> a Mac sleeps when its lid closes (unless a screen is plugged in), so leave the lid open: Amboola Bot keeps it awake while a bot works. To let the screen go dark too, open System Settings, then Battery, then Options, turn on <i>Prevent automatic sleeping on power adapter when the display is off</i>, and turn off Keep the computer awake above.</li>
    </ul>
    <p class="muted">Some laptops sleep with the lid closed whatever their settings say. If yours does, leave the lid open. A computer that's asleep or turned off can't work: for that, your bots would need a server that stays on.</p>
    <h3 class="sheet-h">Amboola Bot</h3>
    <p class="muted">${v ? `Version ${escapeHtml(String(v))}. ` : ''}${updates.ready ? 'A new version is ready.' : ''}</p>
    <div class="bot-links">
      ${updates.ready ? '<button class="primary small" type="button" data-bot-update>Update now</button>' : '<button class="ghost small" type="button" data-bot-check>Check for updates</button>'}
      <a class="ghost small" href="./">Open Amboola AI</a>
      <button class="ghost small" type="button" data-bot-signout>${icon('i-out')}<span>Sign out</span></button>
    </div>`;
  openModal('bot-settings-modal');
}
function bindBots() {
  if (!BOT_FACE) return;
  bindMaker();
  $('#bot-side').addEventListener('click', (e) => {
    const b = e.target.closest('[data-bot]');
    if (b) { pickBot(b.dataset.bot); closeNav(); return; }
    const j = e.target.closest('[data-job]');
    if (j) { openJob(j.dataset.job); closeNav(); }
  });
  $('#bot-top').addEventListener('click', (e) => {
    if (e.target.closest('[data-back-talk]')) openChat(talkOf(bots.id)?.id || null);
  });
  $('#thread').addEventListener('click', (e) => {
    const play = e.target.closest('[data-job-play]');
    if (play) {
      const job = jobById(play.dataset.jobPlay);
      const p = job && jobProgram(job);
      if (p) openRun(p.code, p.i >= 0 ? { chat: job, reply: job.messages[p.i] } : null);
      return;
    }
    const see = e.target.closest('[data-job-open]');
    if (see) { openJob(see.dataset.jobOpen); return; }
    const stop = e.target.closest('[data-job-stop]');
    if (stop) { const job = jobById(stop.dataset.jobStop); if (job) stopJob(job); return; }
    const more = e.target.closest('[data-job-time]');
    if (more) {
      const job = jobById(more.dataset.jobTime);
      if (!job) return;
      const ms = Number(more.dataset.ms);
      setJobTime(job, ms);
      const talk = chats.find((c) => c.id === job.work.talk);
      if (talk) { botSays(talk, `Okay! I'll keep working on ${jobName(job)} for ${spanLabel(ms)}.`); botShow(talk); }
      return;
    }
    const builder = e.target.closest('[data-get-builder]');
    if (builder) { const job = jobById(builder.dataset.getBuilder); if (job) getBuilder(job); return; }
    const share = e.target.closest('[data-share]');
    if (share) { shareReply(Number(share.dataset.share)); return; }
    if (e.target.closest('[data-items-on]')) {
      const chat = currentChat();
      const m = chat?.messages[Number(e.target.closest('.msg.ai')?.dataset.i)];
      prefs.webPictures = true;
      savePrefs();
      if (m?.items) findItemPictures(chat, m);
      if (m) paintMessage(chat, m);
    }
  });
  $('#input').addEventListener('input', () => {
    bots.lastActive = Date.now();
    if (bots.room?.asleep && $('#input').value.trim()) bots.room.wake();
  });
  $('#bot-settings-modal').addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'bot-sound') { prefs.botSound = t.checked; if (bots.room) bots.room.sound.on = t.checked; }
    else if (t.id === 'bot-naps') prefs.botNaps = t.checked;
    else if (t.id === 'bot-awake') { prefs.botAwake = t.checked; keepAwake(); }
    else if (t.id === 'bot-pictures') prefs.webPictures = t.checked;
    else if (t.id === 'bot-facts') prefs.factsOnline = t.checked;
    else return;
    savePrefs();
  });
  $('#bot-settings-modal').addEventListener('click', (e) => {
    if (e.target.closest('[data-bot-signout]')) { closeModal($('#bot-settings-modal')); signOut(); return; }
    if (e.target.closest('[data-bot-update]')) { updateNow(); return; }
    if (e.target.closest('[data-bot-check]')) { checkUpdates(); toast('Checking for updates…'); setTimeout(() => { if (!$('#bot-settings-modal').hidden) openBotSettings(); }, 2500); }
  });
  // The cards' time left, and the bots' lines, stay up to date.
  setInterval(() => {
    if (!BOT_FACE || !profile || document.hidden) return;
    const open = currentChat();
    if (open) for (const m of open.messages) if (m.card) paintMessage(open, m);
    renderBotSide();
  }, 15000);
}

// ---------- Start ----------
function boot() {
  initSignin();
  initInterests();
  bindApp();
  preloadProviders();
  loadSpeech();
  startUpdates(renderUpdates);
  $('#open-install').hidden = standalone();
  const id = store.get('session', null);
  profile = id ? store.get('accounts', {})[id] || null : null;
  if (!profile) { show('signin'); return; }
  loadUserData();
  if (profile.onboarded || BOT_FACE) enterApp();
  else showInterests();
}

boot();
setInterval(renderUsage, 30000);
// The MEGAcode timer on a reply that is still being built.
setInterval(() => {
  for (const el of $$('.elapsed[data-since]')) el.textContent = clock(Date.now() - Number(el.dataset.since));
}, 1000);
