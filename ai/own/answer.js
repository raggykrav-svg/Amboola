// How Amboola 1.3 and 1.5 write an answer: read the question (and what memory found
// for it), then pick one token at a time until the model says it's done. The worker
// (worker.js) runs this for the app, and the tests run it in Node.
//
// On Fast, an answer takes 2 seconds at most, from the question to its last word:
//  - time is kept for a sentence or two of answer, and the model reads what fits in the
//    rest: on a slow device, Fast gives it less to read (a shorter memory, fewer older
//    messages);
//  - it stops writing when the next word wouldn't be in time, and stops early at the end
//    of a sentence when a new one wouldn't be finished in time;
//  - an answer that ran out of time ends at its last full sentence.
//
// Small talk's answer is in memory, ready to say (prompt.js), and the model copies it.
// A small model still slips now and then ("It's 6:20 PM." at 6:20 AM, out of habit), so
// its words are shown only while they match the ready answer: at the first slip it stops,
// and the rest of the ready answer is shown at once. That takes no time, so Fast never
// waits for it, and the text the person sees is always the answer.

import { ID } from './tokenizer.js';
import { pick } from './engine.js';
import { buildPrompt, samplingFor, readyAnswer, BANNED } from './prompt.js';
import { endsSentence, endInTime, mix } from '../timed.js';

// Fast's time for one answer, in ms. The page takes a few ms more to send the question
// and show the answer, which keeps it within 2 seconds.
export const FAST_MS = 1800;
// Time is kept for an answer of about this many tokens (a sentence or two), and the
// model reads what fits in the rest: at most this share of the time, and at least
// MIN_READ tokens, because the question needs them.
export const ANSWER_TOKENS = 28;
export const READ_SHARE = 0.65;
export const MIN_READ = 64;
// A sentence is about this many tokens: one that can't be written in the time left isn't started.
const SENTENCE = 24;
// Small models can get stuck saying the same thing over and over: no run of REPEAT
// tokens may come twice in one answer.
const REPEAT = 10;

// The most tokens Fast should read on a device that reads and writes a token in
// speed.read and speed.write ms (Infinity before it's known).
export function fastReading(speed) {
  if (!(speed?.read > 0)) return Infinity;
  const time = Math.min(FAST_MS * READ_SHARE, FAST_MS - ANSWER_TOKENS * (speed.write || speed.read));
  return Math.max(MIN_READ, Math.floor(time / speed.read));
}

// Runs a newly loaded model once on a few tokens, so the browser has made its code quick
// before the first question, and measures how fast it reads and writes on this device:
// { read, write } in ms a token.
export function warmUp(model) {
  const ids = Array.from({ length: 52 }, (_, i) => 100 + i * 7);
  const s = model.session();
  s.feed(ids.slice(0, 16));
  s.feed([ids[16]]);
  let t = performance.now();
  s.feed(ids.slice(17, 49));
  const read = (performance.now() - t) / 32;
  t = performance.now();
  for (const id of ids.slice(49)) s.feed([id]);
  return { read, write: (performance.now() - t) / 3 };
}

// The speed after an answer (r, from writeAnswer): the newest measure counts for half.
export function newSpeed(was, r) {
  return {
    read: r.promptTokens >= 24 ? mix(was?.read, r.readMs) : was?.read,
    write: r.tokens >= 4 ? mix(was?.write, r.writeMs) : was?.write,
  };
}

// Sentences and answers that ran out of time: shared with Amboola 4.4 (../timed.js).
export { endsSentence, endInTime };

// o: { model (engine Model), tok, memory, level, mode, name ('Amboola 1.3'), person, now (Date),
//      messages, speed ({ read, write } ms a token on this device, when known),
//      clock (ms, performance.now by default), breathe (lets the page's messages in),
//      stopped () → true once the person pressed Stop, onText (piece) }
// Resolves with { text, tokens, promptTokens, ms, readMs, writeMs, cut, late, doc, stopped }.
export async function writeAnswer(o) {
  const { model, tok, memory, level } = o;
  const clock = o.clock || (() => performance.now());
  const breathe = o.breathe || (async () => {});
  const stopped = o.stopped || (() => false);
  const onText = o.onText || (() => {});
  const fast = level === 'fast';
  const t0 = clock();
  const end = fast ? t0 + FAST_MS : Infinity;

  const prompt = buildPrompt(tok, memory, {
    level, mode: o.mode, model: o.name, person: o.person, now: o.now || new Date(), messages: o.messages,
    most: fast ? fastReading(o.speed) : Infinity,
  });
  // Small talk: the answer to copy, word for word ('' for anything else).
  const ready = readyAnswer(prompt);
  const s = model.session();
  // Reads the question in pieces, so Stop still works while it does.
  let logits;
  for (let i = 0; i < prompt.ids.length; i += 48) {
    logits = s.feed(prompt.ids.slice(i, i + 48));
    await breathe();
    if (stopped()) break;
  }
  const t1 = clock();

  const out = [];
  const stream = tok.streamer();
  let text = '';
  let cut = false;
  let late = false;
  const settings = samplingFor(prompt, level);
  const firstBan = [...BANNED, ID.end];
  const follows = new Map(); // the REPEAT - 1 tokens before → the tokens that came next
  const before = () => out.slice(1 - REPEAT).join(',');
  while (!stopped()) {
    if (out.length >= prompt.room) { cut = true; break; }
    let banned = out.length ? BANNED : firstBan;
    const used = out.length >= REPEAT - 1 && follows.get(before());
    if (used) banned = [...banned, ...used];
    const id = pick(logits, { ...settings, recent: out, banned });
    if (id === ID.end) break;
    if (out.length >= REPEAT - 1) {
      const key = before();
      if (!follows.has(key)) follows.set(key, new Set());
      follows.get(key).add(id);
    }
    out.push(id);
    const piece = stream.push(id);
    if (piece) {
      // It slipped from the ready answer: the rest comes from memory (below).
      if (ready && !ready.startsWith(text + piece)) break;
      text += piece;
      onText(piece);
      if (ready && text === ready) break; // all of it: nothing more to say
    }
    if (fast) {
      const now = clock();
      // A token takes about this long here: measured on this answer once it has written
      // a few (each one after the first took one step), before that on the ones before.
      const steps = out.length - 1;
      const per = steps >= 2 ? (now - t1) / steps : Math.max(o.speed?.write || 0, now - t1);
      if (now + per > end) { late = true; break; }
      if (endsSentence(text) && now + SENTENCE * per > end) break;
    }
    if (s.left <= 0) { cut = true; break; }
    logits = s.feed([id]);
    await breathe();
  }
  const rest = stream.end();
  if (ready) {
    // The whole ready answer, even when the model slipped, stopped early or ran out of
    // time; after Stop, only what was shown. Either way, what was shown is the answer.
    if (!stopped() && text !== ready) { onText(ready.slice(text.length)); text = ready; }
    cut = false;
  } else {
    if (rest) { text += rest; onText(rest); }
    if (late) {
      const kept = endInTime(text);
      text = kept.text;
      cut = kept.cut;
    }
  }
  const t2 = clock();
  return {
    text, tokens: out.length, promptTokens: prompt.ids.length, ms: Math.round(t2 - t0),
    readMs: (t1 - t0) / Math.max(1, prompt.ids.length), writeMs: out.length ? (t2 - t1) / out.length : 0,
    cut, late, doc: prompt.doc ? prompt.doc.t : '', stopped: stopped(),
  };
}
