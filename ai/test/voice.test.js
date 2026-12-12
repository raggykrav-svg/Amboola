import test from 'node:test';
import assert from 'node:assert/strict';
import { LANGUAGES, IN_CHAT, CLAUDE_VOICES, Feeder, speakable, rankVoice, pickVoice, browserEars, claudeEars, browserMouth, claudeMouth } from '../voice.js';

// Feeds a reply in small pieces, the way it arrives, and collects what is handed out.
function stream(text, opts, size = 7) {
  const f = new Feeder(opts);
  const out = [];
  for (let i = size; i < text.length; i += size) out.push(...f.feed(text.slice(0, i)));
  out.push(...f.feed(text, true));
  return out;
}
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));

const REPLY = `## Your plan

Here is **the plan** for _today_:

- Read [a book](https://example.com/book) for 10 min
- Walk 😀

> Rest well.

---

See https://www.example.com/docs/page. Thanks!`;

test('a reply is read as plain sentences: no Markdown, links by their name, no emoji', () => {
  assert.deepEqual(new Feeder().feed(REPLY, true), [
    'Your plan.', 'Here is the plan for today:', 'Read a book for 10 min.', 'Walk.', 'Rest well.', 'See example.com.', 'Thanks!',
  ]);
  assert.equal(speakable('Go to github.com, then wait. Play at raggykrav-svg.github.io now!'), 'Go to github.com, then wait. Play at raggykrav-svg.github.io now!');
  assert.equal(speakable('See (https://en.wikipedia.org/wiki/Octopus).'), 'See (en.wikipedia.org).');
  assert.equal(speakable('Thanks 😀!'), 'Thanks!');
});

test('while a reply arrives, each sentence is handed out once it has ended', () => {
  assert.deepEqual(stream(REPLY), new Feeder().feed(REPLY, true));
  const f = new Feeder();
  assert.deepEqual(f.feed('Demo reply. This copy'), ['Demo reply.']);
  assert.deepEqual(f.feed('Demo reply. This copy is running.'), []); // the last sentence may go on
  assert.deepEqual(f.feed('Demo reply. This copy is running.', true), ['This copy is running.']);
  // "3." could still become 3.5: a full stop ends a sentence only with a space after it.
  const g = new Feeder();
  assert.deepEqual(g.feed('It costs 3.'), []);
  assert.deepEqual(g.feed('It costs 3.5 dollars. Then'), ['It costs 3.5 dollars.']);
});

test('code and pictures are left out; a reply with nothing else says it is in the chat', () => {
  const coded = 'Here you go:\n```html\n<p>Hi. There.</p>\n```\nPress Run to play it.';
  assert.deepEqual(new Feeder().feed(coded, true), ['Here you go:', 'Press Run to play it.']);
  assert.deepEqual(stream(coded, {}, 3), ['Here you go:', 'Press Run to play it.']);
  assert.deepEqual(new Feeder().feed('```svg\n<svg><title>A cat</title></svg>\n```', true), [IN_CHAT]);
  assert.deepEqual(new Feeder().feed('~~~\ncode\n~~~', true), [IN_CHAT]);
  assert.deepEqual(new Feeder().feed('', true), []);
  assert.equal(speakable('Use `npm start` to run it.'), 'Use npm start to run it.');
});

test('tables are read row by row', () => {
  const table = '| Day | Task |\n|---|---|\n| Mon | Pick a book |\n| Tue | Walk |\n\nDone.';
  assert.deepEqual(new Feeder().feed(table, true), ['Day, Task.', 'Mon, Pick a book.', 'Tue, Walk.', 'Done.']);
  assert.deepEqual(stream(table, {}, 5), new Feeder().feed(table, true));
});

test("Claude's voice gets the first sentence at once, then about a paragraph per line", () => {
  const sentence = 'This sentence has about sixty characters in it, more or less. ';
  const text = `Sure! ${sentence.repeat(20)}\n\nAnd a last short one.`;
  const lines = stream(text, { min: 160, max: 600 });
  assert.equal(lines[0], 'Sure!');
  for (const l of lines.slice(1, -1)) assert.ok(l.length >= 160 && l.length <= 700, `${l.length}`);
  assert.equal(lines.join(' ').replace(/\s+/g, ' '), speakable(text));
  // Never longer than Claude's voice takes in one line.
  const huge = `Hi. ${'A long sentence that goes on '.repeat(70)}end. `.repeat(3);
  for (const l of new Feeder({ min: 160, max: 600 }).feed(huge, true)) assert.ok(l.length <= 1800, `${l.length}`);
});

test('a long sentence is cut into pieces, after a comma where it can', () => {
  const long = 'This is a long sentence with many parts, it goes on and on, with commas here and there, and some more words to make it longer, so that it has to be cut, which is what we check.';
  const pieces = new Feeder({ split: 80 }).feed(long, true);
  assert.ok(pieces.length >= 3);
  for (const p of pieces) assert.ok(p.length <= 80, p);
  assert.equal(pieces[0], 'This is a long sentence with many parts, it goes on and on,');
  assert.equal(pieces.join(' '), long);
});

test('the best voice for the language is picked, unless one is named', () => {
  const voices = [
    { name: 'Zarvox', lang: 'en-US' },
    { name: 'Samantha', lang: 'en-US', default: true },
    { name: 'Google US English', lang: 'en-US' },
    { name: 'Microsoft Aria Online (Natural) - English (United States)', lang: 'en-US' },
    { name: 'Google UK English Female', lang: 'en-GB' },
    { name: 'Thomas', lang: 'fr-FR' },
  ];
  assert.equal(pickVoice(voices, 'en-US').name, 'Microsoft Aria Online (Natural) - English (United States)');
  assert.equal(pickVoice(voices, 'en-GB').name, 'Google UK English Female');
  assert.equal(pickVoice(voices, 'fr-FR').name, 'Thomas');
  assert.equal(pickVoice(voices, 'en-US', 'Samantha').name, 'Samantha');
  assert.equal(pickVoice(voices, 'en-US', 'Gone').name, pickVoice(voices, 'en-US').name);
  assert.equal(pickVoice(voices, 'ja-JP'), null);
  assert.equal(pickVoice(null, 'en-US'), null);
  assert.equal(rankVoice({ name: 'Thomas', lang: 'fr-FR' }, 'en-US'), -1);
  assert.ok(rankVoice(voices[0], 'en-US') < rankVoice(voices[1], 'en-US'), 'novelty voices come last');
  assert.ok(rankVoice({ name: 'Anna', lang: 'de_DE' }, 'de-DE') > 0, 'de_DE is German too');
});

test('the languages to talk in are real language tags, each once', () => {
  const tags = LANGUAGES.map(([tag]) => tag);
  assert.equal(new Set(tags).size, tags.length);
  for (const [tag, name] of LANGUAGES) {
    assert.match(tag, /^[a-z]{2}-[A-Z]{2}$/);
    assert.ok(name.length > 1);
  }
  assert.ok(tags.includes('en-US') && tags.includes('es-ES') && tags.includes('ja-JP'));
  assert.deepEqual(CLAUDE_VOICES, ['buttery', 'airy', 'glassy', 'rounded']);
});

// A stand-in for the browser's speech recognition.
function fakeRecognition() {
  class Rec {
    constructor() { Rec.made.push(this); }
    start() { this.started = true; }
    stop() { this.stopped = true; setTimeout(() => this.onend?.(), 1); }
    abort() { this.aborted = true; }
  }
  Rec.made = [];
  return Rec;
}
const result = (transcript, isFinal) => Object.assign([{ transcript }], { isFinal });

test("the browser's ears: one turn, its words and why it ended", async () => {
  assert.equal(browserEars({}), null);
  assert.equal(browserEars({ SpeechRecognition: fakeRecognition(), isSecureContext: false }), null);
  const Rec = fakeRecognition();
  const ears = browserEars({ webkitSpeechRecognition: Rec, isSecureContext: true, navigator: { language: 'en-GB' } });
  assert.equal(ears.kind, 'browser');
  assert.equal(ears.handsFree, true);

  const heard = [];
  let ended = '';
  const started = ears.start({ lang: '', onText: (t) => heard.push(t), onEnd: (r) => { ended = r; } });
  const r = Rec.made[0];
  assert.equal(r.lang, 'en-GB');
  assert.equal(r.continuous, false);
  assert.equal(r.interimResults, true);
  r.onstart();
  await started;
  r.onresult({ results: [result('what  should', false)] });
  r.onresult({ results: [result('what should I cook', true)] });
  r.onend();
  assert.deepEqual(heard, [{ final: '', partial: 'what should' }, { final: 'what should I cook', partial: '' }]);
  assert.equal(ended, 'done');

  const reasonOf = async (error, heardSomething = false) => {
    let why = '';
    const p = ears.start({ lang: 'fr-FR', onText() {}, onEnd: (x) => { why = x; } });
    const rec = Rec.made.at(-1);
    assert.equal(rec.lang, 'fr-FR');
    rec.onstart();
    await p;
    if (heardSomething) rec.onresult({ results: [result('oui', true)] });
    if (error) rec.onerror({ error });
    rec.onend();
    return why;
  };
  assert.equal(await reasonOf(''), 'silence');
  assert.equal(await reasonOf('no-speech'), 'silence');
  assert.equal(await reasonOf('aborted'), 'cancelled');
  assert.equal(await reasonOf('network', true), 'network');
  assert.equal(await reasonOf('audio-capture'), 'no-mic');
  assert.equal(await reasonOf('language-not-supported'), 'language');
  assert.equal(await reasonOf('something-new'), 'error');

  // The microphone isn't allowed: it never starts.
  const refused = ears.start({ onText() {}, onEnd() {} });
  const rec = Rec.made.at(-1);
  rec.onerror({ error: 'not-allowed' });
  rec.onend();
  await assert.rejects(refused, { code: 'blocked' });

  // stop() waits for the end; abort() ends it without a word.
  const p = ears.start({ onText() {}, onEnd: () => {} });
  Rec.made.at(-1).onstart();
  await p;
  await ears.stop();
  assert.equal(Rec.made.at(-1).stopped, true);
  const q = ears.start({ onText() {}, onEnd: () => assert.fail('no end after abort') });
  const last = Rec.made.at(-1);
  last.onstart();
  await q;
  ears.abort();
  assert.equal(last.aborted, true);
  assert.equal(last.onend, null);
});

// A stand-in for Claude's dictation.
function fakeDictation(startResult) {
  const h = {};
  const d = {
    onPartial: (f) => { h.partial = f; },
    onFinal: (f) => { h.final = f; },
    onState: (f) => { h.state = f; },
    start: (opts) => { d.opts = opts; d.starts = (d.starts || 0) + 1; return startResult ? startResult() : Promise.resolve(); },
    stop: () => { d.stopped = (d.stopped || 0) + 1; return Promise.resolve(); },
  };
  return { d, h };
}

test("Claude's dictation: started from a tap, its words and why it ended", async () => {
  const { d, h } = fakeDictation();
  const ears = claudeEars(d);
  assert.equal(ears.kind, 'claude');
  assert.equal(ears.handsFree, false);
  const heard = [];
  let ended = '';
  await ears.start({ lang: '', onText: (t) => heard.push(t), onEnd: (r) => { ended = r; } });
  assert.equal(d.opts, undefined, "no language named: the viewer's own");
  h.state({ state: 'listening' });
  h.partial({ text: 'hello' });
  h.final({ text: 'hello' });
  h.partial({ text: 'world' });
  h.final({ text: ' world' });
  h.state({ state: 'idle', reason: 'stopped' });
  assert.deepEqual(heard, [
    { final: '', partial: 'hello' }, { final: 'hello', partial: '' }, { final: 'hello', partial: 'world' }, { final: 'hello world', partial: '' },
  ]);
  assert.equal(ended, 'done');

  const endFor = async (reason, words) => {
    let why = '';
    await ears.start({ lang: 'de-DE', onText() {}, onEnd: (r) => { why = r; } });
    assert.deepEqual(d.opts, { language: 'de-DE' });
    if (words) h.final({ text: words });
    h.state({ state: 'idle', reason });
    return why;
  };
  assert.equal(await endFor('time_limit'), 'silence');
  assert.equal(await endFor('time_limit', 'hallo'), 'done');
  assert.equal(await endFor('viewer_stopped'), 'cancelled');
  assert.equal(await endFor('viewer_stopped', 'hallo'), 'done');
  assert.equal(await endFor('hidden', 'hallo'), 'cancelled');
  assert.equal(await endFor('upstream_error'), 'network');

  for (const [code, want] of [['not_granted', 'blocked'], ['dismissed', 'cancelled'], ['no_gesture', 'cancelled'], ['rate_limited', 'busy'], ['unavailable', 'unavailable']]) {
    const { d: d2 } = fakeDictation(() => Promise.reject({ code }));
    await assert.rejects(claudeEars(d2).start({ onText() {}, onEnd() {} }), { code: want });
  }
  ears.abort();
  assert.equal(d.stopped, 1);
});

// A stand-in for the browser's speech: lines start, then end, one after another.
function fakeSynth(voices = []) {
  const synth = {
    said: [], live: [], speaking: false, pending: false,
    getVoices: () => voices,
    addEventListener() {},
    speak(u) {
      synth.said.push(u);
      synth.live.push(u);
      synth.speaking = true;
      setTimeout(() => {
        if (!synth.live.includes(u)) return;
        u.onstart?.();
        setTimeout(() => {
          if (!synth.live.includes(u)) return;
          synth.live = synth.live.filter((x) => x !== u);
          synth.speaking = synth.live.length > 0;
          u.onend?.();
        }, 5);
      }, 1);
    },
    cancel() {
      const all = synth.live;
      synth.live = [];
      synth.speaking = false;
      for (const u of all) u.onerror?.({ error: 'interrupted' });
    },
  };
  return synth;
}
class Utterance { constructor(text) { this.text = text; } }

test("the browser's mouth: says lines in the best voice, and stops", async () => {
  assert.equal(browserMouth({}), null);
  const voices = [{ name: 'Samantha', lang: 'en-US' }, { name: 'Google US English', lang: 'en-US' }, { name: 'Thomas', lang: 'fr-FR' }];
  const synth = fakeSynth(voices);
  const mouth = browserMouth({ speechSynthesis: synth, SpeechSynthesisUtterance: Utterance, navigator: { language: 'en-US' } });
  assert.equal(mouth.kind, 'browser');
  assert.deepEqual(mouth.group, { min: 0, split: 180 });
  const started = [];
  mouth.onLine((id) => started.push(id));
  await mouth.say([{ text: 'One.', id: 'a' }, { text: 'Two.', id: 'b' }], { rate: 1.2, lang: 'en-US' });
  assert.deepEqual(started, ['a', 'b']);
  assert.deepEqual(synth.said.map((u) => [u.text, u.rate, u.voice.name, u.lang]), [['One.', 1.2, 'Google US English', 'en-US'], ['Two.', 1.2, 'Google US English', 'en-US']]);
  await mouth.say([{ text: 'Trois.', id: 'c' }], { voice: 'Thomas', lang: 'fr-FR' });
  assert.equal(synth.said.at(-1).voice.name, 'Thomas');

  // Stopped while it talks: the reading rejects with 'stopped'.
  const reading = mouth.say([{ text: 'A long line.', id: 'd' }]);
  assert.equal(mouth.active(), true);
  mouth.stop();
  await assert.rejects(reading, { code: 'stopped' });
  assert.equal(mouth.active(), false);

  // Phones speak only after a tap: unlock says an empty line, once.
  const before = synth.said.length;
  mouth.unlock();
  mouth.unlock();
  assert.equal(synth.said.length, before + 1);
  assert.equal(synth.said.at(-1).volume, 0);

  const french = await mouth.voices('fr-FR');
  assert.deepEqual(french.map((v) => v.id), ['Thomas']);
  assert.deepEqual((await mouth.voices('en-US')).map((v) => v.id), ['Google US English', 'Samantha']);
});

test("Claude's mouth: Claude's voices, waits while dictation finishes, and says when it's off", async () => {
  const calls = [];
  let busy = 1;
  let lineHandler;
  const t = {
    speak: async (lines, opts) => {
      calls.push(['speak', lines.map((l) => l.text), opts]);
      if (busy > 0) { busy -= 1; throw { code: 'busy' }; }
    },
    add: async (lines, opts) => { calls.push(['add', lines.map((l) => l.text), opts]); },
    stop: () => calls.push(['stop']),
    onLine: (h) => { lineHandler = h; },
    voices: async () => ['buttery', 'airy', 'glassy', 'rounded'],
    setRate: (r) => calls.push(['rate', r]),
    active: () => true,
  };
  const mouth = claudeMouth(t);
  assert.equal(mouth.kind, 'claude');
  assert.deepEqual(mouth.group, { min: 160, max: 600 });
  const started = [];
  mouth.onLine((id) => started.push(id));
  lineHandler({ line: 'Hi.', id: 'x' });
  assert.deepEqual(started, ['x']);

  await mouth.say([{ text: 'Hi.', id: 'x' }], { voice: 'airy', rate: 1.1 });
  assert.deepEqual(calls.slice(0, 2), [['speak', ['Hi.'], { rate: 1.1, voice: 'airy' }], ['speak', ['Hi.'], { rate: 1.1, voice: 'airy' }]]);
  await mouth.say([{ text: 'More.', id: 'y' }], { append: true, voice: 'Samantha' });
  assert.deepEqual(calls.at(-1), ['add', ['More.'], { rate: 1 }]);
  mouth.setRate(1.3);
  mouth.stop();
  assert.deepEqual(calls.slice(-2), [['rate', 1.3], ['stop']]);
  assert.equal(mouth.active(), true);
  assert.deepEqual(await mouth.voices(), [{ id: 'buttery', name: 'Buttery' }, { id: 'airy', name: 'Airy' }, { id: 'glassy', name: 'Glassy' }, { id: 'rounded', name: 'Rounded' }]);

  assert.equal(mouth.off, false);
  t.speak = async () => { throw { code: 'not_granted', message: 'off' }; };
  await assert.rejects(mouth.say([{ text: 'Hi.', id: 'z' }]), { code: 'not_granted' });
  assert.equal(mouth.off, true);
  await tick();
});
