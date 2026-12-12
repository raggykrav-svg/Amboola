// Dialogue (doc 6.15): lines from tables (speaker, line, mood), subtitles default on, a short list of stances for
// important talks, never a timed choice. Lines can be skipped; a skip still sets every flag (missions own the flags).
import { t } from '../core/i18n.js';
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class Dialogue {
  constructor(game) { this.g = game; this.queue = null; this.choiceEl = null; this.lineT = 0; this.cur = null; this.resolve = null; this.convo = null; }
  get busy() { return !!this.queue || !!this.choiceEl || !!this.convo; }
  // A face-to-face talk: the game pauses and every line stays on screen in a conversation box until the player
  // moves on (Space, Enter, E, a click or a tap), so nothing a person says can be missed.
  talk(lines) {
    if (this.queue) this.finish();
    if (this.convo) this.closeTalk();
    if (!lines.length) return Promise.resolve();
    const g = this.g;
    const el = document.createElement('div'); el.className = 'convo'; el.setAttribute('role', 'dialog');
    el.innerHTML = `<div class="convo-lines" aria-live="polite"></div><button class="convo-next"></button>`;
    document.getElementById('hud').appendChild(el);
    el.addEventListener('click', () => this.advance());
    g.setBlock('talk', true); g.dialogueOpen = true; g.input.releaseLock?.();
    g.audio?.preloadVoices?.(lines);
    return new Promise(res => { this.convo = { lines, i: 0, el, res }; this.advance(); });
  }
  advance() {
    const c = this.convo; if (!c) return;
    if (c.i >= c.lines.length) return this.closeTalk();
    const l = c.lines[c.i++], box = c.el.querySelector('.convo-lines');
    box.querySelectorAll('.cl').forEach(e => e.classList.add('old'));
    const row = document.createElement('p'); row.className = 'cl';
    row.innerHTML = (l.who ? `<span class="who">${esc(l.who)}</span>` : '') + esc(l.text);
    box.appendChild(row); box.scrollTop = box.scrollHeight;
    c.el.querySelector('.convo-next').innerHTML = (c.i < c.lines.length ? t('talk.next') : t('talk.done')) + ' <kbd>Space</kbd>';
    this.g.audio?.voice(l.who, l.text);
    this.g.events.emit('dialogue:line', l);
  }
  closeTalk() {
    const c = this.convo; if (!c) return;
    c.el.remove(); this.convo = null; this.g.audio?.stopVoice?.();
    this.g.dialogueOpen = !!this.choiceEl; this.g.setBlock('talk', false);
    c.res();
  }
  // lines: [{ who, text, d }] -> Promise resolved when finished
  play(lines) {
    if (this.queue) this.finish();
    this.g.audio?.preloadVoices?.(lines);
    return new Promise(res => { this.queue = lines.slice(); this.resolve = res; this.next(); });
  }
  say(who, text) { return this.play([{ who, text }]); }
  next() {
    const g = this.g;
    if (!this.queue || !this.queue.length) return this.finish();
    this.cur = this.queue.shift();
    // a voiced line stays up until its speaker has finished
    const said = g.audio?.voice(this.cur.who, this.cur.text) || 0;
    const d = Math.max(this.cur.d || Math.min(7, Math.max(2.2, this.cur.text.length * 0.055)), said ? said + 0.45 : 0);
    this.lineT = d;
    g.hud.subtitle(this.cur.who, this.cur.text);
    g.events.emit('dialogue:line', this.cur);
  }
  finish() {
    this.g.hud.subtitle('', '');
    if (this.cur) this.g.audio?.stopVoice?.();
    const r = this.resolve; this.queue = null; this.cur = null; this.resolve = null;
    r?.();
  }
  update(dt) {
    if (this.convo) {
      const I = this.g.input;
      for (const a of ['skip', 'interact']) if (I.pressed(a)) { I.consume(a); this.advance(); break; }
      return;
    }
    if (this.queue || this.cur) {
      this.lineT -= dt;
      if (this.g.input.pressed('skip') && !this.choiceEl && this.cur) { this.g.input.consume('skip'); this.lineT = 0; }
      if (this.lineT <= 0 && this.cur) this.next();
    }
    if (this.choiceEl) {
      const I = this.g.input;
      for (let k = 1; k <= this.choiceN; k++) if (I.pressed('choice' + k)) { I.consume('choice' + k); I.consume('slot' + k); this.pick(k - 1); break; }
    }
  }
  // options: [{ text, tag }] -> Promise<index>
  choose(prompt, options) {
    const g = this.g;
    if (prompt) g.hud.subtitle('', prompt);
    return new Promise(res => {
      const el = document.createElement('div'); el.className = 'choices';
      el.innerHTML = options.map((o, i) => `<button data-i="${i}"><kbd>${i + 1}</kbd>${esc(o.text)}${o.tag ? `<span class="tag">${esc(o.tag)}</span>` : ''}</button>`).join('');
      document.getElementById('hud').appendChild(el);
      this.choiceEl = el; this.choiceN = options.length; this.choiceRes = res;
      g.dialogueOpen = true;
      el.addEventListener('click', e => { const b = e.target.closest('button'); if (b) this.pick(Number(b.dataset.i)); });
    });
  }
  pick(i) {
    const el = this.choiceEl; if (!el) return;
    el.remove(); this.choiceEl = null; this.g.dialogueOpen = false;
    this.g.hud.subtitle('', '');
    const r = this.choiceRes; this.choiceRes = null; r(i);
  }
}
