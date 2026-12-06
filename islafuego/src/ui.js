// Small HUD helpers: toasts, the talk box, prompts, banners, the speedometer, screen flashes.
import { $, fmtTime } from './util.js';

export class UI {
  constructor(game) {
    this.game = game;
    this.toastEl = $('#toasts');
    this.promptEl = $('#prompt');
    this.talkEl = $('#talk');
    this.talkQueue = [];
    this.talkT = 0;
    this.toastCool = new Map(); this.toastKeyed = new Map();
    this.lastPrompt = null;
    this.bannerT = 0;
  }
  // a short pop-up message; key limits how often the same kind repeats
  toast(text, kind = '', dur = 2.6, key = null, cool = 6) {
    const t = this.game.t;
    if (key) { const last = this.toastCool.get(key); if (last !== undefined && t - last < cool) return false; this.toastCool.set(key, t); }
    // the same message again while it is still showing (like a counter going up): update it instead of stacking
    const old = key ? this.toastKeyed.get(key) : null;
    const el = old && old.isConnected ? old : document.createElement('div');
    el.className = 'toast ' + kind;
    el.innerHTML = text;
    el.style.transition = ''; el.style.opacity = ''; el.style.transform = '';
    if (el !== old) this.toastEl.appendChild(el);
    if (key) this.toastKeyed.set(key, el);
    while (this.toastEl.children.length > 4) this.toastEl.firstChild.remove();
    clearTimeout(el.fadeT); clearTimeout(el.goneT);
    el.fadeT = setTimeout(() => { el.style.transition = 'opacity .4s, transform .4s'; el.style.opacity = '0'; el.style.transform = 'translateY(-10px)'; }, dur * 1000);
    el.goneT = setTimeout(() => el.remove(), dur * 1000 + 450);
    return true;
  }
  // the character talk box at the bottom: who, face (emoji) and text; queued
  say(who, face, text, dur = 0) {
    const d = dur || Math.min(9, 2.2 + text.length * 0.045);
    this.talkQueue.push({ who, face, text, dur: d });
    if (this.talkQueue.length === 1 && this.talkT <= 0) this.nextTalk();
  }
  nextTalk() {
    const n = this.talkQueue[0];
    if (!n) { this.talkEl.classList.add('hidden'); return; }
    $('#talk-who').textContent = n.who;
    $('#talk-face').textContent = n.face;
    $('#talk-say').innerHTML = n.text;
    this.talkEl.classList.remove('hidden');
    this.talkT = n.dur;
    this.game.audio?.blip(n.who);
  }
  clearTalk() { this.talkQueue.length = 0; this.talkT = 0; this.talkEl.classList.add('hidden'); }
  get talking() { return this.talkT > 0; }
  prompt(html) {
    if (html === this.lastPrompt) return;
    this.lastPrompt = html;
    if (!html) this.promptEl.classList.add('hidden');
    else { this.promptEl.innerHTML = html; this.promptEl.classList.remove('hidden'); }
  }
  key(action) { return `<kbd>${this.game.input.label(action)}</kbd>`; }
  banner(a, b = '', dur = 2.6) {
    $('#banner-1').textContent = a; $('#banner-2').textContent = b;
    const el = $('#banner'); el.classList.remove('hidden'); el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    this.bannerT = dur;
  }
  flash(color = '#fff', a = 0.6) {
    const el = $('#flash'); el.style.transition = 'none'; el.style.background = color; el.style.opacity = a;
    requestAnimationFrame(() => { el.style.transition = 'opacity .6s'; el.style.opacity = 0; });
  }
  speedo(v) {
    const el = $('#speedo');
    if (!v) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    $('#speedo-v').textContent = Math.round(v.speedKmh);
    $('#speedo-n').textContent = (v.auto ? '🤖 TOUR AUTOPILOT · ' : '') + v.spec.name.toUpperCase() + (v.ctl.boost && v.speedKmh > 20 ? ' · TURBO!' : '');
  }
  hint(html) { $('#hint').innerHTML = html || ''; }
  objective(title, desc = '', prog = null) {
    const el = $('#obj');
    if (!title) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    $('#obj-t').innerHTML = title; $('#obj-d').innerHTML = desc;
    const bar = $('#obj-bar');
    if (prog === null) bar.classList.add('hidden'); else { bar.classList.remove('hidden'); bar.firstChild.style.width = Math.round(prog * 100) + '%'; }
  }
  timer(sec, warn = false) {
    const el = $('#timer');
    if (sec === null) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden'); el.textContent = fmtTime(sec); el.classList.toggle('warn', warn);
  }
  update(dt) {
    if (this.talkT > 0) {
      this.talkT -= dt;
      if (this.talkT <= 0) { this.talkQueue.shift(); this.nextTalk(); }
    }
    if (this.bannerT > 0) { this.bannerT -= dt; if (this.bannerT <= 0) $('#banner').classList.add('hidden'); }
  }
}
