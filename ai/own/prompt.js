// What Amboola 1.3 and 1.5 read before they answer, laid out exactly like their
// training conversations (train/train.py):
//
//   <|bos|> <|level|> <|mode|> <|mem|> memory <|end|> <|user|> … <|end|> <|bot|> … <|end|> … <|user|> … <|end|> <|bot|>
//
// The memory says who Amboola is, who it's talking to and when, works out a sum in
// the message, and holds the one article, lesson or Amboola fact that memory search
// found for the question. The model learned to answer from it.

import { ID } from './tokenizer.js';
import { queryFor, docText, goOn, mathFact, nowText, terms, mainTitle, talkAnswer } from './memory.js';

export const CTX = 1024;
// Room kept for the answer, in tokens (about 3.4 characters each).
export const RESERVE = { fast: 160, medium: 360, high: 640, mega: 260 };
// The longest answer each level may write, in tokens.
export const MAX_NEW = { fast: 200, medium: 440, high: 760, mega: 320 };
// How each level picks its words: Fast stays close to the likeliest answer, High
// writes a little more freely, and MEGAcode plans games carefully. A small model
// wanders off when it picks too freely, so all of them stay fairly careful.
export const SAMPLING = {
  fast: { temperature: 0.5, topK: 40, topP: 0.9, penalty: 1.1 },
  medium: { temperature: 0.6, topK: 40, topP: 0.9, penalty: 1.1 },
  high: { temperature: 0.65, topK: 40, topP: 0.9, penalty: 1.08 },
  mega: { temperature: 0.3, topK: 20, topP: 0.9, penalty: 1 },
};
// Small talk's answer is in memory, ready to say (see buildPrompt), so it's copied as
// it is: always the likeliest word, with no push away from words already used.
export function samplingFor(p, level) {
  const base = SAMPLING[RESERVE[level] ? level : 'medium'];
  return p.doc?.k === 't' ? { ...base, temperature: 0, penalty: 1 } : base;
}
// Small talk's ready answer: the Say: line of the memory buildPrompt made (p), as the
// model read it, so shortened when it had to be to fit. '' when the prompt isn't small
// talk, or its answer didn't fit at all. (The Me, Person and Now lines above it are one
// line each: the app's names have no line breaks.)
export function readyAnswer(p) {
  if (p?.doc?.k !== 't') return '';
  const at = p.memory.indexOf('\nSay: ');
  return at < 0 ? '' : p.memory.slice(at + '\nSay: '.length);
}
// Special tokens the model must never write (it ends with <|end|>).
export const BANNED = [ID.pad, ID.bos, ID.user, ID.bot, ID.mem, ID.fast, ID.medium, ID.high, ID.mega, ID.chat, ID.code];

// Does the text name this document? Every word of its title (without "(film)") is in it.
function names(text, title) {
  const topic = terms(mainTitle(title));
  const said = new Set(terms(text));
  return topic.length > 0 && topic.every((w) => said.has(w));
}
// The memory's document without its last paragraph, or without its last sentence when
// it's one paragraph. Its first line (its title) and first sentence go last, together.
function shorter(text) {
  const start = text.indexOf('\n') + 1;
  const para = text.lastIndexOf('\n\n');
  if (para > start) return text.slice(0, para);
  const body = text.slice(start).trimEnd();
  let end = -1;
  for (const m of body.matchAll(/[.!?]["')\]]*(?=\s)/g)) end = m.index + m[0].length;
  return start > 0 && end > 0 ? text.slice(0, start + end) : '';
}

// A message that goes on from the one before: "and JavaScript?", "about a dragon".
const GOES_ON = /^\W*(and|or|but|also|about|so|then|plus|with|what about|how about)\b/i;

const LAST_USER = 300; // the newest message keeps its last 300 tokens at most
const MIN_LAST = 48; // and at least its last 48 when there's little time to read
const OLD_TURN = 260; // older messages keep their first 260 tokens at most

// o: { level: 'fast'|'medium'|'high'|'mega', mode: 'chat'|'code', model: 'Amboola 1.3',
//      person: 'Alex', now: Date, messages: [{ role: 'user'|'bot', text }] (the newest last, a user's),
//      random: picks small talk's answer (Math.random when left out),
//      most: the most tokens to read (Fast on a slow device; CTX - RESERVE[level] at most) }
// Returns { ids, room, memory: the memory text, doc: the document or small talk shown (or null),
//           fresh: true when the chat before was left out }.
export function buildPrompt(tok, memory, o) {
  const level = RESERVE[o.level] ? o.level : 'medium';
  const mode = o.mode === 'code' ? 'code' : 'chat';
  const messages = o.messages.filter((m) => m.text);
  const users = messages.filter((m) => m.role === 'user').map((m) => m.text);
  const lastUser = users[users.length - 1] || '';

  const lines = [];
  if (o.model) lines.push(`Me: ${o.model}`);
  if (o.person) lines.push(`Person: ${o.person}`);
  lines.push(`Now: ${nowText(o.now || new Date())}`);
  const math = mathFact(lastUser);
  if (math) lines.push(math);
  let doc = null;
  // Small talk the memory knows by its words ("how are you?") gets its answer, ready
  // to say, with the name and the time filled in.
  const talk = !math && memory ? memory.talk(lastUser) : null;
  // Small talk, and a question that names its own topic ("what is a volcano?"),
  // start fresh, as in training: older messages about something else only lead a
  // small model astray. A question that names its topic is looked up by itself, even
  // when it's short. "And JavaScript?" or "about a dragon" go on from the message
  // before, and MEGAcode keeps the chat, because "make it faster" needs the game before.
  let fresh = false;
  if (talk) fresh = level !== 'mega';
  else if (!math && memory) {
    const code = mode === 'code';
    const own = memory.search(lastUser, 1, code)[0];
    const named = !!own && names(lastUser, own.doc.t);
    const hit = named ? own : memory.search(queryFor(users), 1, code)[0];
    if (hit) {
      const said = messages.filter((m) => m.role === 'bot').map((m) => m.text).join('\n');
      doc = goOn(hit.doc, said);
    }
    fresh = named && level !== 'mega' && !GOES_ON.test(lastUser);
  }

  const head = [ID.bos, ID[level], ID[mode]];
  let last = tok.encode(lastUser);
  if (last.length > LAST_USER) last = last.slice(-LAST_USER);
  // o.most: Fast on a slow device reads less, to answer in time (answer.js).
  const budget = Math.min(CTX - RESERVE[level], o.most || Infinity);

  // The memory, made shorter until the question fits: the document loses paragraphs,
  // then sentences, then goes.
  const memIds = (docPart) => {
    const text = [...lines, ...(docPart ? [docPart] : [])].join('\n');
    return { text, ids: [ID.mem, ...tok.encode(text), ID.end] };
  };
  let docPart = talk ? `Say: ${talkAnswer(talk, level, { model: o.model, person: o.person, now: o.now }, o.random)}` : doc ? docText(doc, level) : '';
  let mem = memIds(docPart);
  while (head.length + mem.ids.length + last.length + 3 > budget && docPart) {
    docPart = shorter(docPart);
    if (!docPart) doc = null;
    mem = memIds(docPart);
  }
  // Still too long (a long message, read on a slow device): the message keeps its end,
  // where the question usually is.
  const space = budget - head.length - mem.ids.length - 3;
  if (last.length > space) last = last.slice(-Math.max(MIN_LAST, space));
  const tail = [ID.user, ...last, ID.end, ID.bot];

  // Earlier messages, newest first, while they fit.
  const turns = [];
  let used = head.length + mem.ids.length + tail.length;
  const older = fresh ? [] : messages.slice(0, -1);
  for (let i = older.length - 1; i >= 0; i--) {
    const m = older[i];
    let t = tok.encode(m.text);
    if (t.length > OLD_TURN) t = t.slice(0, OLD_TURN);
    const part = [m.role === 'user' ? ID.user : ID.bot, ...t, ID.end];
    if (used + part.length > budget) break;
    turns.unshift(part);
    used += part.length;
  }
  // The conversation starts with one of the person's messages, as in training.
  while (turns.length && turns[0][0] !== ID.user) used -= turns.shift().length;

  const ids = [...head, ...mem.ids, ...turns.flat(), ...tail];
  return { ids, room: Math.min(CTX - ids.length, MAX_NEW[level]), memory: mem.text, doc: talk || doc, fresh };
}

// A small model sometimes gets its own version wrong ("I'm Amboola 1.5" from 1.3).
// When it says who it is, it says the name it was given.
export function fixSelf(text, name) {
  if (!/^Amboola \d+\.\d+$/.test(name || '')) return String(text || '');
  return String(text || '').replace(/\b(I'm|I am|[Mm]y name is|[Tt]his is) Amboola \d+\.\d+\b/g, `$1 ${name}`);
}
