// Stand-ins for speech, for checking the voice assistant without a microphone or speakers.
// Each function runs inside the page (page.addInitScript), before the app.
//   fakeSpeech: the browser's SpeechRecognition and speechSynthesis. Push phrases to
//     window.__heard (each listening turn hears the next one, word by word); what is said
//     aloud is in window.__spoken. __failStart = 'not-allowed' refuses the microphone.
//   fakeClaude: window.claude.use() with sample (canned answers; a spoken message gets a
//     short one), dictation (push phrases to window.__phrases; it must start from a tap)
//     and tts (window.__log.tts and .spoken). __ttsOff and __dictDenied refuse them.

// A fake microphone (SpeechRecognition) and a fake voice (speechSynthesis).
function fakeSpeech() {
  window.__spoken = [];
  window.__heard = [];
  window.__starts = 0;
  class FakeRec {
    constructor() { this.lang = ''; this.continuous = false; this.interimResults = false; }
    start() {
      if (this._on) throw new Error('already started');
      this._on = true;
      window.__starts += 1;
      window.__lastLang = this.lang;
      const fail = window.__failStart;
      const phrase = window.__heard.shift();
      this._phrase = phrase;
      setTimeout(() => {
        if (fail) { this._on = false; this.onerror?.({ error: fail }); this.onend?.(); return; }
        this.onstart?.();
        if (!phrase) { this._timer = setTimeout(() => this._end('no-speech'), window.__noSpeechMs || 1500); return; }
        const words = phrase.split(' ');
        let i = 0;
        const step = () => {
          i += 1;
          const part = words.slice(0, i).join(' ');
          if (i < words.length) { this._emit(part, false); this._timer = setTimeout(step, window.__wordMs || 140); }
          else { this._emit(part, true); this._timer = setTimeout(() => this._end(), 120); }
        };
        this._timer = setTimeout(step, 200);
      }, 40);
    }
    _emit(text, final) {
      const res = [{ transcript: text, confidence: 0.9 }];
      res.isFinal = final;
      this.onresult?.({ results: [res], resultIndex: 0 });
    }
    _end(error) {
      if (!this._on) return;
      this._on = false;
      clearTimeout(this._timer);
      if (error) this.onerror?.({ error });
      this.onend?.();
    }
    stop() { if (this._on) { clearTimeout(this._timer); if (this._phrase) this._emit(this._phrase, true); setTimeout(() => this._end(), 30); } }
    abort() { if (this._on) { clearTimeout(this._timer); setTimeout(() => this._end('aborted'), 10); } }
  }
  window.SpeechRecognition = FakeRec;
  window.webkitSpeechRecognition = FakeRec;
  const voices = [
    { name: 'Samantha', lang: 'en-US', default: true, localService: true, voiceURI: 'Samantha' },
    { name: 'Google US English', lang: 'en-US', default: false, localService: false, voiceURI: 'Google US English' },
    { name: 'Daniel', lang: 'en-GB', default: false, localService: true, voiceURI: 'Daniel' },
    { name: 'Zarvox', lang: 'en-US', default: false, localService: true, voiceURI: 'Zarvox' },
    { name: 'Thomas', lang: 'fr-FR', default: false, localService: true, voiceURI: 'Thomas' },
    { name: 'Google français', lang: 'fr-FR', default: false, localService: false, voiceURI: 'Google français' },
  ];
  class FakeUtter { constructor(text) { this.text = text; this.rate = 1; this.volume = 1; this.voice = null; this.lang = ''; } }
  const synth = {
    queue: [], current: null, speaking: false, pending: false,
    getVoices: () => voices,
    addEventListener() {}, removeEventListener() {},
    speak(u) { this.queue.push(u); this.pending = true; if (!this.current) this._next(); },
    _next() {
      const u = this.queue.shift();
      this.pending = this.queue.length > 0;
      if (!u) { this.current = null; this.speaking = false; return; }
      this.current = u;
      this.speaking = true;
      setTimeout(() => {
        if (this.current !== u) return;
        if (u.volume !== 0 && u.text.trim()) window.__spoken.push({ text: u.text, voice: u.voice?.name || '', rate: u.rate, lang: u.lang });
        u.onstart?.({});
        u._t = setTimeout(() => { if (this.current !== u) return; u.onend?.({}); this._next(); }, Math.max(30, u.text.length * (window.__msPerChar ?? 6)));
      }, 10);
    },
    cancel() {
      const all = [this.current, ...this.queue].filter(Boolean);
      this.queue = []; this.current = null; this.speaking = false; this.pending = false;
      for (const u of all) { clearTimeout(u._t); u.onerror?.({ error: 'interrupted' }); }
    },
    pause() {}, resume() {},
  };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  window.SpeechSynthesisUtterance = FakeUtter;
}

// Claude inside the page: sample, dictation and tts, as the artifact runtime gives them.
function fakeClaude() {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  window.__log = { samples: [], starts: [], tts: [], spoken: [], escapes: [] };
  window.__phrases = [];
  // Escape keydowns the page claimed (Claude stops its voice on the others).
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') window.__log.escapes.push(e.defaultPrevented); });

  const sample = async (input, opts) => {
    const sys = input[0].content;
    window.__log.samples.push({ voice: sys.includes('## Voice'), last: input[input.length - 1].content });
    const text = sys.includes('## Voice')
      ? "Sure! How about a tomato pasta tonight? It takes about twenty minutes, and you probably have everything at home already. Boil the pasta, warm some olive oil with garlic, add a can of tomatoes, and stir it all together. Want the full recipe in the chat?"
      : "# Your week\n\n- **Monday**: read for 20 minutes\n- **Tuesday**: a walk after lunch\n\n```js\nconsole.log('plan');\n```\n\nThat's it. Have a great week!";
    let out = '';
    for (const piece of text.match(/[\s\S]{1,14}/g)) {
      if (opts?.signal?.aborted) throw { code: 'cancelled', message: 'Stopped.' };
      out += piece;
      opts?.onText?.({ text: out });
      await wait(30);
    }
    return { text: out };
  };

  // dictation
  const dh = { partial: new Set(), final: new Set(), state: new Set() };
  let listening = false;
  let pending = '';
  let timers = [];
  const emit = (set, v) => { for (const h of set) h(v); };
  const dictation = {
    onPartial(h) { dh.partial.add(h); return () => dh.partial.delete(h); },
    onFinal(h) { dh.final.add(h); return () => dh.final.delete(h); },
    onState(h) { dh.state.add(h); return () => dh.state.delete(h); },
    start(opts) {
      const gesture = Boolean(navigator.userActivation?.isActive);
      window.__log.starts.push({ opts: opts || null, gesture });
      if (!gesture) return Promise.reject({ code: 'no_gesture', message: 'Start dictation from a click.' });
      if (window.__dictDenied) return Promise.reject({ code: 'not_granted', message: 'The viewer said no.' });
      listening = true;
      emit(dh.state, { state: 'starting' });
      return new Promise((resolve) => setTimeout(() => {
        emit(dh.state, { state: 'listening' });
        resolve();
        const phrase = window.__phrases.shift();
        if (!phrase) return;
        const words = phrase.split(' ');
        words.forEach((w, i) => timers.push(setTimeout(() => {
          if (!listening) return;
          pending = words.slice(0, i + 1).join(' ');
          if (i < words.length - 1) emit(dh.partial, { text: pending });
          else { emit(dh.final, { text: pending }); pending = ''; }
        }, 150 * (i + 1))));
      }, 60));
    },
    async stop() {
      if (!listening) return;
      timers.forEach(clearTimeout); timers = [];
      emit(dh.state, { state: 'finishing' });
      await wait(80);
      if (pending) { emit(dh.final, { text: pending }); pending = ''; }
      listening = false;
      emit(dh.state, { state: 'idle', reason: 'stopped' });
    },
    active: () => listening,
  };

  // tts
  const th = { line: new Set(), state: new Set() };
  let queue = []; // { text, id, done, fail }
  let current = null;
  let speaking = false;
  let rate = 1;
  const next = () => {
    current = queue.shift() || null;
    if (!current) { speaking = false; emit(th.state, { state: 'idle', reason: 'completed' }); return; }
    const line = current;
    window.__log.spoken.push(line.text);
    emit(th.line, { line: line.text, id: line.id });
    line.timer = setTimeout(() => { if (current !== line) return; line.done(); next(); }, Math.min(1500, line.text.length * 8));
  };
  const enqueue = (lines, opts) => {
    let left = lines.length;
    return new Promise((resolve, reject) => {
      for (const l of lines) {
        queue.push({ text: l.text, id: l.id, done: () => { left -= 1; if (!left) resolve(); }, fail: reject });
      }
      if (!speaking) { speaking = true; emit(th.state, { state: 'speaking' }); next(); }
    });
  };
  const stopAll = (reason) => {
    const all = [current, ...queue].filter(Boolean);
    queue = []; current = null;
    const was = speaking;
    speaking = false;
    for (const l of all) { clearTimeout(l.timer); l.fail({ code: 'stopped', reason }); }
    if (was) emit(th.state, { state: 'idle', reason });
  };
  const check = (lines, opts) => {
    if (!navigator.userActivation?.hasBeenActive) return { code: 'no_gesture' };
    if (window.__ttsOff) return { code: 'not_granted', message: 'Reading aloud is off.' };
    if (listening) return { code: 'busy' };
    if (!Array.isArray(lines) || lines.some((l) => typeof l.text !== 'string' || l.text.length > 2000)) return { code: 'invalid_argument' };
    if (opts?.rate && (opts.rate < 0.7 || opts.rate > 1.5)) return { code: 'invalid_argument' };
    return null;
  };
  const tts = {
    speak(lines, opts) {
      window.__log.tts.push({ how: 'speak', lines: lines.map((l) => l.text), opts });
      const bad = check(lines, opts);
      if (bad) return Promise.reject(bad);
      stopAll('replaced');
      return enqueue(lines, opts);
    },
    add(lines, opts) {
      window.__log.tts.push({ how: 'add', lines: lines.map((l) => l.text), opts });
      const bad = check(lines, opts);
      if (bad) return Promise.reject(bad);
      return enqueue(lines, opts);
    },
    stop() { stopAll('page_stopped'); },
    onLine(h) { th.line.add(h); return () => th.line.delete(h); },
    onState(h) { th.state.add(h); return () => th.state.delete(h); },
    async voices() { return ['buttery', 'airy', 'glassy', 'rounded']; },
    setRate(r) { rate = r; window.__log.rate = r; },
    active: () => speaking,
  };
  // Claude stops its voice on an Escape the page didn't claim.
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.defaultPrevented) stopAll('viewer_stopped'); });

  const caps = { sample, dictation, tts };
  window.claude = Object.freeze({ use: (name) => wait(20).then(() => caps[name] || null) });
}

module.exports = { fakeSpeech, fakeClaude };
