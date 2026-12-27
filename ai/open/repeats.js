// Stops Amboola 2.1, 4.4 and 4.5 writing the same thing over and over.
//
// Small models sometimes get stuck: halfway through a program, 4.4 starts writing a
// function it already wrote, then the ones after it, again and again, until it runs out of
// room. The reply then has no finished program at all, after minutes of writing. (In a
// test of 4.4 at Medium, one program in five did that: a tic-tac-toe game went back to its
// click handler after its last function and wrote the same three functions over and over.)
//
// The worker watches the answer as it's written (worker.js). When its newest SPAN letters
// (LINES lines or more) are a copy of something it already wrote, it goes back to the end
// of the line where the copy started and writes on from there, with a little more chance in
// its choices and a rule that it can't write NO_REPEAT tokens in a row that it already
// wrote in this answer. At most MOST_REWINDS times; after that the answer ends where the
// copying started.
//
// Numbers and spaces don't count when it compares (a list that goes "9.  Click Add again",
// "10. Click Add again"… is copying too: 4.4 wrote 90 of those after a to-do app). So a
// line that never ends, the same few letters over and over (4.4 once wrote a typing test's
// time as 0.000… with over 3,000 zeros, for 13 minutes), is looked for as it was written:
// past RUN letters and RUN_TIMES times, it goes back to the end of the line before. So does a
// long line of a few words over and over in any order (4.5 once filled a typing test's list of
// words with "cereb", "cereb", "cerebr", "cerebri"… and then "crust", "crust", "crystal",
// "crush"… for 20 minutes, never the same letters twice in a row, so nothing else saw it):
// past WORDY_LINE letters, when the newest WORDY_SPAN letters have at least WORDY_WORDS words
// and at most WORDY_KINDS of them are different (wordRunAt).
// Copying after a finished program, in the words around it, just ends the answer there:
// the program is what counts.
//
// Some repeats are right: a few lines that two parts of a program share (4.4's tic-tac-toe
// had the same 244 letters, 5 deeply indented lines, after a win and after a draw), so SPAN
// is well over that; and, in a program, a few lines over and over, like the squares of a
// board or the cards of a memory game, so there a short stretch over and over only counts
// once it's longer than SAME_LINES. In words, it counts at SPAN.
//
// A program's ```test block (the app plays one when it's there, program.js: parseTest; no
// lesson asks for one now, as 4.4 wrote fewer working programs when it was asked to) can run
// on without copying itself exactly: 4.4 once wrote a hundred lines of click "Buy" and see
// "Cookie price: $5" in a cookie clicker's test, each price a little different, and never got
// to the program. So past MOST_TEST_LINES lines the worker closes the block after that many,
// and the model goes on from there to the program (testRunsOn). And when an answer ends right
// after its test steps, with no program (4.4 sometimes took the test for the whole answer),
// the worker opens the program's ```html block for it, once, and it writes on. answerGuard
// does all of this, the same way in the worker and in the eval.

export const SPAN = 600;
export const LINES = 6;
export const SAME_LINES = 4000;
export const RUN = 400;
export const RUN_TIMES = 40;
export const WORDY_LINE = 1800;
export const WORDY_SPAN = 1200;
export const WORDY_WORDS = 100;
export const WORDY_KINDS = 0.2;
export const NO_REPEAT = 24;
export const MOST_REWINDS = 2;
export const MOST_TEST_LINES = 12; // as many steps as the app plays (MOST_STEPS)

// The language of the code block the text ends inside ('' for a block with no language),
// or null when it isn't inside one.
// A bare fence ends a block, and a fence with a language inside a block is part of it, as
// in markdown.js; but a program's fence right after test steps that weren't closed starts
// the program (the app closes the test block there: closeTests in prompt.js).
const FENCES = /^ {0,3}```[ \t]*([\w+#.-]*)[^\n`]*$/gm;
function blocks(text) {
  const out = []; // [{ lang, at: where its first line starts, closed }]
  for (const m of String(text).matchAll(FENCES)) {
    const lang = m[1].toLowerCase();
    const open = out.at(-1);
    if (!open || open.closed) out.push({ lang, at: m.index + m[0].length + 1, closed: false });
    else if (!lang) open.closed = true;
    else if (open.lang === 'test') {
      open.closed = true;
      out.push({ lang, at: m.index + m[0].length + 1, closed: false });
    }
  }
  return out;
}
export function openFence(text) {
  const last = blocks(text).at(-1);
  return last && !last.closed ? last.lang : null;
}
// Blocks of words, not program code: a program's test steps, or plain text.
const WORDS = new Set(['test', 'text', 'txt', 'md', 'markdown', 'plain']);
const inProgram = (text) => {
  const lang = openFence(text);
  return lang !== null && !WORDS.has(lang);
};
// True when the text has a finished ```html program and is in the words after it now.
export const pastProgram = (text) => openFence(text) === null && /^ {0,3}```[ \t]*html?[ \t]*\n[\s\S]*?^ {0,3}```[ \t]*$/im.test(text);

// The shortest shift that maps the text onto itself, or its length when there's none.
export function periodOf(text) {
  for (let p = 1; p < text.length; p += 1) {
    if (text.startsWith(text.slice(p))) return p;
  }
  return text.length;
}

// The text as it's compared: every number is 0 and spaces in a row are one space, with
// where each of its letters came from in the text.
function flatten(text) {
  let flat = '';
  const from = [];
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    const digit = c >= '0' && c <= '9';
    const space = c === ' ' || c === '\t';
    if (digit && text[i - 1] >= '0' && text[i - 1] <= '9') continue;
    if (space && (text[i - 1] === ' ' || text[i - 1] === '\t')) continue;
    flat += digit ? '0' : space ? ' ' : c;
    from.push(i);
  }
  from.push(text.length);
  return { flat, from };
}

// When the text ends in a line that is a few letters over and over, at least `run` letters
// and RUN_TIMES times (a board's 9 squares can be on one line), the end of the line before it
// started (0 when there's none). No program has a line like that; -1 when the text doesn't
// end in one.
function runAt(text, run = RUN) {
  if (text.length < run) return -1;
  const tail = text.slice(-run);
  if (tail.includes('\n')) return -1;
  const p = periodOf(tail);
  if (p > run / 4) return -1;
  let start = text.length - run;
  while (start > 0 && text[start - 1] === text[start - 1 + p]) start -= 1;
  if (text.length - start < p * RUN_TIMES) return -1;
  const line = text.lastIndexOf('\n', start - 1);
  return line < 0 ? 0 : text.slice(0, line).trimEnd().length;
}

// When the text ends in a long line of a few words over and over in any order, the end of
// the line before it (0 when there's none), else -1. The same few letters over and over (a
// board's squares on one line: the same words, the same way each time) are runAt's to judge.
// In the answers from the tests (468 different ones: chats and programs from 2.1, 4.4 and
// 4.5), only one has such a line, the typing test above; only 2 have a line of 1,200 letters
// at all.
function wordRunAt(text) {
  const line = text.lastIndexOf('\n');
  if (text.length - line - 1 < WORDY_LINE) return -1;
  const tail = text.slice(-WORDY_SPAN);
  const words = tail.match(/[A-Za-z]{2,}/g) || [];
  if (words.length < WORDY_WORDS) return -1;
  if (new Set(words.map((w) => w.toLowerCase())).size > words.length * WORDY_KINDS) return -1;
  const { flat } = flatten(tail);
  if (periodOf(flat) <= flat.length / 4) return -1;
  return line < 0 ? 0 : text.slice(0, line).trimEnd().length;
}

// Where to go back to when the end of `text` is a copy of something earlier in it, or a line
// that never ends (runAt, wordRunAt): the length to keep, at the end of a line. -1 when it
// isn't copying.
export function repeatAt(text, span = SPAN) {
  const run = runAt(String(text));
  if (run >= 0) return run;
  const words = wordRunAt(String(text));
  if (words >= 0) return words;
  const { flat, from } = flatten(String(text));
  if (flat.length < span * 2) return -1;
  const tail = flat.slice(-span);
  if ((tail.match(/\n/g) || []).length < LINES || !/[A-Za-z]{3}/.test(tail)) return -1;
  let cut = flat.length - span; // in flat
  const p = periodOf(tail);
  if (p <= span / 2) {
    // A few lines over and over: in a program fine up to SAME_LINES (in words, not at all),
    // then keep the first of them, to the end of its line.
    let start = cut;
    while (start > 0 && flat[start - 1] === flat[start - 1 + p]) start -= 1;
    if (text.length - from[start] < (inProgram(text.slice(0, from[start])) ? SAME_LINES : span)) return -1;
    const end = flat.indexOf('\n', start + p - 1);
    cut = from[end >= 0 ? end : start + p];
  } else {
    let at = flat.lastIndexOf(tail, cut - 1);
    if (at < 0) return -1;
    // The copy may have started before its last SPAN letters: back to where it did, and to
    // the end of a whole line: this one when the copy starts at its end, else the one before.
    while (at > 0 && flat[at - 1] === flat[cut - 1]) {
      at -= 1;
      cut -= 1;
    }
    cut = from[cut];
    if (text[cut] !== '\n') {
      const line = text.lastIndexOf('\n', cut - 1);
      if (line > 0) cut = line;
    }
  }
  return text.slice(0, cut).trimEnd().length;
}

// A watch to call with the answer so far as it grows: it looks again after every `every`
// new letters, and says where to go back to when the answer is copying (repeatAt), else -1.
export function repeatWatch(every = 48) {
  let checked = 0;
  return (text) => {
    if (text.length - checked < every) return -1;
    checked = text.length;
    return repeatAt(text);
  };
}

// Where to close a ```test block the text ends inside when it has more than `most` lines:
// the start of the first line past them (the worker puts the block's closing ``` there), or
// -1 while it's shorter, or when the text isn't in a test block.
export function testRunsOn(text, most = MOST_TEST_LINES) {
  const s = String(text);
  const last = blocks(s).at(-1);
  if (!last || last.closed || last.lang !== 'test') return -1;
  let lines = 0;
  for (let i = last.at; i < s.length;) {
    const end = s.indexOf('\n', i);
    if (end < 0) return -1; // its newest line isn't finished yet
    if (s.slice(i, end).trim()) {
      lines += 1;
      if (lines > most) return i;
    }
    i = end + 1;
  }
  return -1;
}

// How it writes on after going back: a little more chance in its choices.
export const rewindSampling = (s = {}) => ({
  ...s,
  temperature: Math.max(0.7, s.temperature || 0),
  top_p: Math.max(0.95, s.top_p ?? 0.8),
});

// A rule for Transformers.js's generate() (logits_processor): it can't write `size` tokens in
// a row that it already wrote after `from` (the start of its answer in input_ids). Only the
// answer counts, so a fix can still copy the program it was sent.
export function noRepeats(from, size = NO_REPEAT) {
  const seen = new Map(); // `size - 1` tokens → the tokens that came after them
  let next = from; // where the next run of `size` tokens to remember starts
  return (inputIds, logits) => {
    const ids = inputIds[0];
    for (; next + size <= ids.length; next += 1) {
      const key = ids.slice(next, next + size - 1).join(',');
      if (!seen.has(key)) seen.set(key, new Set());
      seen.get(key).add(Number(ids[next + size - 1]));
    }
    if (ids.length - from >= size - 1) {
      const after = seen.get(ids.slice(ids.length - size + 1).join(','));
      if (after) {
        const scores = logits[0].data;
        for (const t of after) scores[t] = -Infinity;
      }
    }
    return logits;
  };
}

// True when every code block in the answer is a closed test block, and there's one at least:
// it wrote a program's test steps and stopped.
function testsOnly(text) {
  const all = blocks(text);
  return all.length > 0 && all.every((b) => b.closed && b.lang === 'test') && !/<!DOCTYPE|<html/i.test(text);
}

// The whole watch over an answer, the same in the worker (worker.js) and in the eval. After
// each new piece of text, see() says when to stop the part being written. After each part,
// after() says how to go on: { text, why, done } (the answer to go on from, and why), or null
// when the answer is finished. The part after that is written with guard.sampling and
// guard.rules. It goes back when the answer copies itself (repeatAt), closes a test block
// that runs on (testRunsOn) or copies itself and then writes on as usual, writes as usual
// again once a test block after the place it went back to ends, and when an answer ends
// after its test steps with no program, opens the program's block for it once (4.4
// sometimes took the test for the whole answer).
export function answerGuard(sampling = {}) {
  const watch = repeatWatch();
  let fence = null; // the code block the answer is in now
  let back = -1; // where to go on from, once see() has stopped the part
  let why = '';
  const usual = () => Object.assign(guard, { sampling, rules: null });
  const guard = {
    sampling,
    rules: null,
    rewinds: 0, // times it went back for copying
    closed: false, // its test block ran on and was closed
    opened: false, // it ended after its test steps, so the program's block was opened for it
    stuck: false, // it copied itself once more than it may go back
    restarts: 0, // parts after the first
    see(text, piece) {
      if (back >= 0) return true;
      const was = fence;
      if (/[\n`]/.test(piece)) fence = openFence(text);
      let at = watch(text);
      // Copying in its test steps: the steps so far are enough, so the block ends there.
      if (at >= 0) why = fence === 'test' ? 'test' : 'copying';
      else if (!guard.closed && fence === 'test' && piece.includes('\n') && (at = testRunsOn(text)) >= 0) why = 'test';
      else if (guard.rules && was === 'test' && fence !== 'test') { at = text.length; why = 'calm'; }
      if (at < 0) return false;
      back = at;
      return true;
    },
    after(text, { ended = false, room = Infinity, answerFrom = 0 } = {}) {
      if (back < 0) {
        if (!ended || guard.opened || room < 256 || !testsOnly(text)) return null;
        guard.opened = true;
        guard.restarts += 1;
        usual();
        fence = 'html';
        return { text: `${text.trimEnd()}\n\n\`\`\`html\n`, why: 'program', done: false };
      }
      const at = back;
      const was = why;
      back = -1;
      why = '';
      guard.restarts += 1;
      if (was === 'calm') {
        usual();
        return { text, why: was, done: false };
      }
      if (was === 'test') {
        guard.closed = true;
        usual();
        const kept = `${text.slice(0, at).trimEnd()}\n\`\`\`\n`;
        fence = null;
        return { text: kept, why: was, done: pastProgram(kept) || room < 64 };
      }
      const kept = text.slice(0, at);
      fence = openFence(kept);
      if (pastProgram(kept)) return { text: kept, why: was, done: true };
      if (guard.rewinds >= MOST_REWINDS || room < 64) {
        guard.stuck = true;
        return { text: kept, why: was, done: true };
      }
      guard.rewinds += 1;
      Object.assign(guard, { sampling: rewindSampling(sampling), rules: [noRepeats(answerFrom)] });
      return { text: kept, why: was, done: false };
    },
  };
  return guard;
}
