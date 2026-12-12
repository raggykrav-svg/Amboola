// Amboola AI: the voice assistant's ears and mouth.
//
// Talking to Amboola has two halves: ears (your speech to text) and a mouth (its
// answer to speech). Inside Claude, as an artifact, both are Claude's own: the
// `dictation` capability hears you and the `tts` capability speaks in a Claude voice.
// Everywhere else the browser does it (SpeechRecognition and speechSynthesis).
// claudeEars/claudeMouth and browserEars/browserMouth wrap them behind the same few
// functions, so app.js works the same with either.
//
// Feeder turns a reply's Markdown into plain sentences to say, while the reply is
// still arriving, so Amboola starts talking after its first sentence. Feeder,
// speakable and pickVoice don't touch the browser: test/voice.test.js checks them.

// The languages people can pick to talk in (Settings, Voice). Empty means automatic:
// the browser's language, or inside Claude the viewer's own.
export const LANGUAGES = [
  ['en-US', 'English (US)'], ['en-GB', 'English (UK)'], ['en-AU', 'English (Australia)'], ['en-IN', 'English (India)'],
  ['es-ES', 'Español (España)'], ['es-MX', 'Español (México)'], ['fr-FR', 'Français'], ['de-DE', 'Deutsch'],
  ['it-IT', 'Italiano'], ['pt-BR', 'Português (Brasil)'], ['pt-PT', 'Português (Portugal)'], ['nl-NL', 'Nederlands'],
  ['pl-PL', 'Polski'], ['cs-CZ', 'Čeština'], ['sk-SK', 'Slovenčina'], ['sl-SI', 'Slovenščina'], ['hr-HR', 'Hrvatski'],
  ['sr-RS', 'Српски'], ['hu-HU', 'Magyar'], ['ro-RO', 'Română'], ['bg-BG', 'Български'], ['el-GR', 'Ελληνικά'],
  ['sv-SE', 'Svenska'], ['da-DK', 'Dansk'], ['nb-NO', 'Norsk'], ['fi-FI', 'Suomi'], ['tr-TR', 'Türkçe'],
  ['ru-RU', 'Русский'], ['uk-UA', 'Українська'], ['ar-SA', 'العربية'], ['he-IL', 'עברית'], ['hi-IN', 'हिन्दी'],
  ['id-ID', 'Bahasa Indonesia'], ['vi-VN', 'Tiếng Việt'], ['th-TH', 'ไทย'], ['zh-CN', '中文 (普通话)'],
  ['ja-JP', '日本語'], ['ko-KR', '한국어'],
];

// Said when a reply was only code or a picture, so there was nothing else to say.
export const IN_CHAT = "It's in the chat.";

// ---------- Markdown to plain sentences ----------
const EMOJI_RE = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}\u{FE0F}\u{200D}\u{20E3}]/gu;
const END_RE = /[.!?…:;,]["'”’)\]]*$/;
// A heading, list or quote mark at the start of a line.
const LEAD_RE = /^(?: {0,3}>[ \t]?)*[ \t]*(?:#{1,6}[ \t]+|(?:[-*+•]|\d{1,3}[.)])[ \t]+(?:\[[ xX]\][ \t]+)?)?/;
const SENTENCE_RE = /[.!?…]+["'”’)\]*_]*[ \t]+/g;
// A web address, read as its site's name ("example.com"). A full stop after it stays.
const URL_RE = /\b(?:https?:\/\/(?:www\.)?|www\.)([^\s/?#<>()[\]]*[^\s/?#<>()[\].,!?;:'"’”])(?:[/?#][^\s<>()[\]]*[^\s<>()[\].,!?;:'"’”]|[/?#])?/gi;

// The words of one line without Markdown: links read by their label, a web address by
// its site's name, and no emoji (voices read their long names).
function inline(text) {
  return text
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\((?:[^()\s]|\([^()]*\))*\)/g, '$1')
    .replace(/<\/?[a-z][a-z0-9-]*(?:\s[^<>]*)?>/gi, ' ')
    .replace(URL_RE, '$1')
    .replace(/[`[\]]/g, '')
    .replace(/\*\*|__|~~/g, '')
    .replace(/(^|[^\p{L}\p{N}])[*_]+(?=[\p{L}\p{N}])/gu, '$1')
    .replace(/([\p{L}\p{N}.!?,:;)])[*_]+(?![\p{L}\p{N}])/gu, '$1')
    .replace(EMOJI_RE, '')
    .replace(/\s+/g, ' ')
    .replace(/ ([.!?,;:])/g, '$1');
}

// A piece of one line as words to say. atStart: the piece starts its line, so heading,
// list and quote marks are dropped. A line that ends, and every heading, list item and
// table row, gets a full stop if it has none, so the voice pauses there.
function lineText(piece, atStart, endsLine) {
  let t = piece;
  let mark = false;
  if (atStart) {
    if (/^ {0,3}(?:[-*_][ \t]*){3,}$/.test(t) || /^[\s|:-]*-{2,}[\s|:-]*$/.test(t)) return ''; // a rule, or a table's line under its header
    const heading = t.match(/^ {0,3}#{1,6}[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/);
    if (heading) {
      t = heading[1];
      mark = true;
    } else {
      t = t.replace(/^(?: {0,3}>[ \t]?)+/, '');
      const item = t.match(/^[ \t]*(?:[-*+•]|\d{1,3}[.)])[ \t]+(?:\[[ xX]\][ \t]+)?/);
      if (item) { t = t.slice(item[0].length); mark = true; }
      if (/^\s*\|.*\|\s*$/.test(t)) {
        t = t.trim().slice(1, -1).split('|').map((c) => c.trim()).filter(Boolean).join(', ');
        mark = true;
      }
    }
  }
  t = inline(t).trim();
  if (t && (endsLine || mark) && !END_RE.test(t)) t += '.';
  return t;
}

// Square brackets, round brackets and code marks are all closed: a sentence can end here.
function balanced(text) {
  let square = 0;
  let round = 0;
  let ticks = 0;
  for (const ch of text) {
    if (ch === '[') square += 1;
    else if (ch === ']') square -= 1;
    else if (ch === '(') round += 1;
    else if (ch === ')') round -= 1;
    else if (ch === '`') ticks += 1;
  }
  return square <= 0 && round <= 0 && ticks % 2 === 0;
}

// Where the first sentence in line ends (after its spaces), from position `from`; -1 if
// none ends yet. A full stop counts only with a space after it, so "3." can't be cut
// from "3.5" while the reply is still arriving.
function sentenceEnd(line, from = 0) {
  SENTENCE_RE.lastIndex = from;
  for (let m = SENTENCE_RE.exec(line); m; m = SENTENCE_RE.exec(line)) {
    if (balanced(line.slice(0, m.index))) return m.index + m[0].length;
  }
  return -1;
}

const closesFence = (line, fence) => {
  const m = line.match(/^ {0,3}(`{3,}|~{3,})[ \t]*$/);
  return Boolean(m && m[1][0] === fence[0] && m[1].length >= fence.length);
};

// Cuts text longer than max, after a comma where there is one near the end, else at a
// space, so no single line is too long to say at once.
function splitLong(text, max = 1500) {
  const parts = [];
  let rest = text;
  while (rest.length > max) {
    const head = rest.slice(0, max + 1);
    let cut = Math.max(head.lastIndexOf(', '), head.lastIndexOf('; '), head.lastIndexOf(': ')) + 1;
    if (cut < max / 2) cut = head.lastIndexOf(' ');
    if (cut < max / 2) cut = max;
    parts.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) parts.push(rest);
  return parts;
}

// The longest line a Feeder hands out when it groups sentences (Claude's voice takes up
// to 2,000 characters at a time).
const GROUP_MAX = 1800;

// Follows a reply as it arrives and hands out what to say next: feed() it the whole
// reply so far each time it grows (done: true once it's finished), and it returns the
// new lines to say, in order. Code blocks and pictures are skipped: they're in the
// chat. min 0 gives one sentence per line; otherwise the first sentence comes at once
// and then sentences are grouped into lines of about min to max characters, as Claude's
// voice likes them. A sentence longer than split is cut into pieces.
export class Feeder {
  constructor({ min = 0, max = 600, split = 1500 } = {}) {
    this.min = min;
    this.max = max;
    this.split = split;
    this.pos = 0; // how much of the reply has been read
    this.fence = ''; // the open code block's fence, while inside one
    this.lineStart = true;
    this.buf = '';
    this.said = 0; // lines handed out
    this.skipped = false; // a code block or picture was left out
  }

  feed(raw, done = false) {
    const text = String(raw ?? '');
    const out = [];
    if (this.pos > text.length) this.pos = text.length;
    while (this.pos < text.length) {
      const rest = text.slice(this.pos);
      const nl = rest.indexOf('\n');
      const line = nl === -1 ? rest : rest.slice(0, nl);
      const whole = nl !== -1 || done; // the line has all arrived
      const next = nl === -1 ? rest.length : nl + 1;
      if (this.fence) {
        if (!whole) break;
        if (closesFence(line, this.fence)) this.fence = '';
        this.pos += next;
        this.lineStart = true;
        continue;
      }
      if (this.lineStart) {
        const open = line.match(/^ {0,3}(`{3,}|~{3,})/);
        if (open) {
          this.fence = open[1];
          this.skipped = true;
          this.pos += next;
          continue;
        }
        if (!whole && /^ {0,3}(?:`{1,2}|~{1,2})$/.test(line)) break; // may become a code block
        if (!whole && /^\s*\|/.test(line)) break; // a table row: wait for all of it
      }
      const table = this.lineStart && /^\s*\|/.test(line);
      const lead = this.lineStart ? line.match(LEAD_RE)[0].length : 0;
      const end = table ? -1 : sentenceEnd(line, lead);
      let cut;
      let endsLine;
      if (end !== -1 && (end < line.length || !whole)) {
        cut = end;
        endsLine = false;
      } else if (whole) {
        cut = next;
        endsLine = true;
      } else {
        break; // the sentence isn't finished yet
      }
      const piece = rest.slice(0, cut).replace(/\r?\n$/, '');
      const words = lineText(piece, this.lineStart, endsLine);
      this.pos += cut;
      this.lineStart = endsLine;
      if (words) this.take(words, out, endsLine);
    }
    if (done) {
      this.flush(out);
      if (!this.said && this.skipped) {
        out.push(IN_CHAT);
        this.said += 1;
      }
    }
    return out;
  }

  take(words, out, endsLine) {
    for (const part of splitLong(words, this.split)) {
      if (!this.min || !this.said) {
        this.flush(out);
        out.push(part);
        this.said += 1;
        continue;
      }
      if (this.buf && this.buf.length + 1 + part.length > GROUP_MAX) this.flush(out);
      this.buf = this.buf ? `${this.buf} ${part}` : part;
      if (this.buf.length >= this.max || (endsLine && this.buf.length >= this.min)) this.flush(out);
    }
  }

  flush(out) {
    if (!this.buf) return;
    out.push(this.buf);
    this.said += 1;
    this.buf = '';
  }
}

// A whole reply as plain words to say.
export const speakable = (markdown) => new Feeder().feed(markdown, true).join(' ');

// ---------- Picking a browser voice ----------
const GOOD_VOICE = /natural|neural|premium|enhanced|wavenet|journey|studio|siri/i;
const NOVELTY_VOICE = /\b(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|fred|junior|ralph|kathy)\b/i;

// How good a browser voice is for a language: -1 when it doesn't speak it. Natural and
// online voices sound most like a person; old novelty voices least.
export function rankVoice(voice, lang = 'en-US') {
  const want = String(lang || 'en-US').toLowerCase().replace('_', '-');
  const have = String(voice?.lang || '').toLowerCase().replace('_', '-');
  if (!have || have.split('-')[0] !== want.split('-')[0]) return -1;
  const name = String(voice.name || '');
  let score = 10;
  if (have === want) score += 30;
  if (GOOD_VOICE.test(name)) score += 40;
  if (/^google\b/i.test(name)) score += 25;
  if (/\bonline\b/i.test(name)) score += 10;
  if (/\b(samantha|daniel|karen|moira|tessa|ava|zoe|allison|susan|serena)\b/i.test(name)) score += 8;
  if (NOVELTY_VOICE.test(name)) score -= 30;
  if (voice.default) score += 3;
  return score;
}

// The voice to read with: the one named (when it's there), else the best for the language.
export function pickVoice(voices, lang, wanted = '') {
  const list = Array.isArray(voices) ? voices : [];
  if (wanted) {
    const named = list.find((v) => v.name === wanted);
    if (named) return named;
  }
  let best = null;
  let top = -1;
  for (const v of list) {
    const score = rankVoice(v, lang);
    if (score > top) { top = score; best = v; }
  }
  return best;
}

// ---------- Ears: speech to text ----------
// start({ lang, onText, onEnd }) resolves once it's listening, or rejects with { code }
// when it can't start. onText({ final, partial }) gets the words so far (final: settled,
// partial: the live guess); onEnd(reason) says why listening ended, once it had started:
// 'done' (they stopped talking, or stop() was called), 'silence' (nothing heard),
// 'cancelled', 'blocked' (the microphone isn't allowed), 'no-mic', 'network',
// 'language', 'busy', 'unavailable' or 'error'. stop() ends listening and waits for the
// last words; abort() ends it without them. handsFree: listening can start without a
// tap (Claude's dictation starts only from a tap).

const BROWSER_REASONS = {
  'no-speech': 'silence', aborted: 'cancelled', 'not-allowed': 'blocked', 'service-not-allowed': 'blocked',
  'audio-capture': 'no-mic', network: 'network', 'language-not-supported': 'language',
};

export function browserEars(win = globalThis) {
  const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
  if (typeof Rec !== 'function' || win.isSecureContext === false) return null;
  let rec = null;
  const drop = () => {
    const r = rec;
    rec = null;
    return r;
  };
  return {
    kind: 'browser',
    handsFree: true,
    start({ lang, onText, onEnd }) {
      const old = drop();
      if (old) { old.onend = null; try { old.abort(); } catch { /* already over */ } }
      const r = new Rec();
      rec = r;
      r.lang = lang || win.navigator?.language || 'en-US';
      r.continuous = false; // one turn: it ends by itself when they stop talking
      r.interimResults = true;
      r.maxAlternatives = 1;
      let error = '';
      let heard = false;
      r.onresult = (e) => {
        let final = '';
        let partial = '';
        for (let i = 0; i < e.results.length; i++) {
          const res = e.results[i];
          const words = res[0]?.transcript || '';
          if (res.isFinal) final += words; else partial += words;
        }
        heard = heard || Boolean((final + partial).trim());
        onText({ final: final.replace(/\s+/g, ' ').trim(), partial: partial.replace(/\s+/g, ' ').trim() });
      };
      r.onerror = (e) => { error = e?.error || 'error'; };
      return new Promise((resolve, reject) => {
        let started = false;
        r.onstart = () => { started = true; resolve(); };
        r.onend = () => {
          if (rec === r) rec = null;
          const reason = error ? (BROWSER_REASONS[error] || 'error') : (heard ? 'done' : 'silence');
          if (!started) reject({ code: reason });
          else onEnd(reason);
          r.afterEnd?.();
        };
        try {
          r.start();
        } catch (err) {
          if (rec === r) rec = null;
          reject({ code: 'error', message: String(err?.message || err) });
        }
      });
    },
    stop() {
      const r = rec;
      if (!r) return Promise.resolve();
      return new Promise((resolve) => {
        r.afterEnd = resolve;
        setTimeout(resolve, 2000);
        try { r.stop(); } catch { resolve(); }
      });
    },
    abort() {
      const r = drop();
      if (!r) return;
      r.onresult = null;
      r.onend = null;
      r.onerror = null;
      try { r.abort(); } catch { /* already over */ }
    },
  };
}

// Claude's dictation: words, never sound, reach the page. The first start asks the
// viewer once; start must be called straight from their tap or key press.
function claudeEarReason(code, heard) {
  switch (code) {
    case 'stopped': case 'time_limit': return heard ? 'done' : 'silence';
    case 'viewer_stopped': return heard ? 'done' : 'cancelled';
    case 'hidden': case 'dismissed': case 'no_gesture': return 'cancelled';
    case 'not_granted': return 'blocked';
    case 'unavailable': return 'unavailable';
    case 'rate_limited': return 'busy';
    case 'upstream_error': return 'network';
    default: return 'error';
  }
}

export function claudeEars(d) {
  let job = null; // { onText, onEnd, final, partial, started }
  d.onPartial(({ text }) => {
    if (!job) return;
    job.partial = String(text || '').trim();
    job.onText({ final: job.final.trim(), partial: job.partial });
  });
  d.onFinal(({ text }) => {
    if (!job) return;
    job.final = `${job.final}${String(text || '')}`.replace(/^\s+/, '');
    job.partial = '';
    job.onText({ final: job.final.trim(), partial: '' });
  });
  d.onState(({ state, reason }) => {
    if (!job) return;
    if (state === 'listening') job.started = true;
    if (state !== 'idle') return;
    const ended = job;
    job = null;
    if (ended.started) ended.onEnd(claudeEarReason(reason, Boolean(ended.final.trim())));
  });
  return {
    kind: 'claude',
    handsFree: false,
    start({ lang, onText, onEnd }) {
      const mine = { onText, onEnd, final: '', partial: '', started: false };
      job = mine;
      let started;
      try {
        started = d.start(lang ? { language: lang } : undefined);
      } catch (e) {
        started = Promise.reject(e);
      }
      return Promise.resolve(started).then(() => { mine.started = true; }, (e) => {
        if (job === mine) job = null;
        throw { code: claudeEarReason(e?.code, false), message: String(e?.message || '') };
      });
    },
    stop() { return Promise.resolve(d.stop()).catch(() => {}); },
    abort() {
      job = null;
      Promise.resolve(d.stop()).catch(() => {});
    },
  };
}

// ---------- Mouth: text to speech ----------
// say(lines, { append, voice, rate, lang }) says lines ([{ text, id }]) and resolves once
// they're said. With append they come after what is being said; without, they replace
// it. It rejects with { code: 'stopped' } when stopped, or another code when it can't
// speak. onLine(handler) hears each line's id as it starts. group: how a Feeder should
// cut replies for this mouth.

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// About how long a line takes to say, in milliseconds.
const sayMs = (text, rate) => (String(text).length / (14 * (rate || 1))) * 1000;

function loadVoices(synth) {
  return new Promise((resolve) => {
    const now = () => { try { return synth.getVoices() || []; } catch { return []; } };
    if (now().length) { resolve(now()); return; }
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      resolve(now());
    };
    try { synth.addEventListener('voiceschanged', finish, { once: true }); } catch { /* old browser */ }
    setTimeout(finish, 1500);
  });
}

export function browserMouth(win = globalThis) {
  const synth = win.speechSynthesis;
  const Utter = win.SpeechSynthesisUtterance;
  if (!synth || typeof Utter !== 'function') return null;
  const lineHandlers = new Set();
  const live = new Set(); // lines being said, kept so the browser can't drop them early
  let cancelledAt = 0;
  let unlocked = false;
  const voicesNow = () => { try { return synth.getVoices() || []; } catch { return []; } };
  const mouth = {
    kind: 'browser',
    // One sentence per line, and long ones in pieces: some browser voices stop by
    // themselves in the middle of a line that takes over about 15 seconds to say.
    group: { min: 0, split: 180 },
    // Phones speak only after a tap: an empty line said during the tap allows later ones.
    unlock() {
      if (unlocked) return;
      unlocked = true;
      try {
        const u = new Utter(' ');
        u.volume = 0;
        synth.speak(u);
      } catch { /* nothing to unlock */ }
    },
    async voices(lang) {
      const list = await loadVoices(synth);
      const mine = list.filter((v) => rankVoice(v, lang) >= 0);
      return (mine.length ? mine : list)
        .map((v) => ({ id: v.name, name: v.name, lang: v.lang, score: rankVoice(v, lang) }))
        .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
        .slice(0, 40);
    },
    say(lines, { append = false, voice = '', rate = 1, lang = '' } = {}) {
      if (!append) mouth.stop();
      return new Promise((resolve, reject) => {
        let left = lines.length;
        let failed = false;
        if (!left) { resolve(); return; }
        const picked = pickVoice(voicesNow(), lang || win.navigator?.language || 'en-US', voice);
        const sayAll = () => {
          let ahead = 0;
          for (const line of lines) {
            const u = new Utter(line.text);
            u.rate = rate || 1;
            if (picked) { u.voice = picked; u.lang = picked.lang; } else if (lang) u.lang = lang;
            let settled = false;
            let guard = 0;
            const settle = (ok) => {
              if (settled) return;
              settled = true;
              clearTimeout(guard);
              live.delete(u);
              if (!ok) {
                if (!failed) { failed = true; reject({ code: 'stopped' }); }
                return;
              }
              left -= 1;
              if (!left && !failed) resolve();
            };
            // Some browsers never say that a line ended: well after it should have, it has
            // (unless the browser is still talking).
            ahead += sayMs(line.text, u.rate);
            const check = () => {
              if (settled) return;
              if (synth.speaking) { guard = setTimeout(check, 2000); return; }
              settle(true);
            };
            guard = setTimeout(check, ahead * 2 + 8000);
            u.onstart = () => { for (const h of lineHandlers) h(line.id); };
            u.onend = () => settle(true);
            u.onerror = (e) => settle(!(e?.error === 'interrupted' || e?.error === 'canceled'));
            live.add(u);
            synth.speak(u);
          }
        };
        // Chrome can drop a line said right after cancel(), so wait a moment then.
        if (Date.now() - cancelledAt < 120) setTimeout(sayAll, 120); else sayAll();
      });
    },
    stop() {
      if (synth.speaking || synth.pending || live.size) cancelledAt = Date.now();
      try { synth.cancel(); } catch { /* nothing to stop */ }
    },
    active: () => Boolean(synth.speaking || synth.pending || live.size),
    onLine: (h) => { lineHandlers.add(h); },
  };
  return mouth;
}

// Claude's voices. With none named, the viewer's own choice in Claude's settings reads.
export const CLAUDE_VOICES = ['buttery', 'airy', 'glassy', 'rounded'];
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function claudeMouth(t) {
  const lineHandlers = new Set();
  let off = false;
  t.onLine?.(({ id }) => { for (const h of lineHandlers) h(id); });
  return {
    kind: 'claude',
    group: { min: 160, max: 600 },
    get off() { return off; },
    async voices() {
      let list = CLAUDE_VOICES;
      try { list = (await t.voices()).filter((v) => typeof v === 'string'); } catch { /* the usual four */ }
      return list.map((v) => ({ id: v, name: capital(v) }));
    },
    async say(lines, { append = false, voice = '', rate = 1 } = {}) {
      const opts = { rate: rate || 1 };
      if (CLAUDE_VOICES.includes(voice)) opts.voice = voice;
      const items = lines.map(({ text, id }) => ({ text, id }));
      for (let tries = 0; ; tries++) {
        try {
          return await (append ? t.add(items, opts) : t.speak(items, opts));
        } catch (e) {
          const code = e?.code || 'upstream_error';
          // The microphone is still finishing the last words: try again in a moment.
          if (code === 'busy' && tries < 4) { await wait(400); continue; }
          if (code === 'not_granted' || code === 'unavailable') off = true;
          throw { code, reason: e?.reason, message: String(e?.message || '') };
        }
      }
    },
    stop() { Promise.resolve(t.stop()).catch(() => {}); },
    active: () => Boolean(t.active?.()),
    setRate(rate) { Promise.resolve(t.setRate?.(rate)).catch(() => {}); },
    onLine: (h) => { lineHandlers.add(h); },
  };
}
