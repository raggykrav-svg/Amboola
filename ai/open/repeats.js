// Stops Amboola 2.1 and 4.4 writing the same thing over and over.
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
// "10. Click Add again"… is copying too: 4.4 wrote 90 of those after a to-do app). Copying after a
// finished program, in the words around it, just ends the answer there: the program is
// what counts.
//
// Some repeats are right: a few lines that two parts of a program share (4.4's tic-tac-toe
// had the same 244 letters, 5 deeply indented lines, after a win and after a draw), so SPAN
// is well over that; and, in a program, a few lines over and over, like the squares of a
// board or the cards of a memory game, so there a short stretch over and over only counts
// once it's longer than SAME_LINES. In words, it counts at SPAN.

export const SPAN = 600;
export const LINES = 6;
export const SAME_LINES = 4000;
export const NO_REPEAT = 24;
export const MOST_REWINDS = 2;

// The language of the code block the text ends inside ('' for a block with no language),
// or null when it isn't inside one.
export function openFence(text) {
  let lang = null;
  for (const m of String(text).matchAll(/^ {0,3}```[ \t]*([\w+#.-]*)[^\n`]*$/gm)) lang = lang === null ? m[1].toLowerCase() : null;
  return lang;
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

// Where to go back to when the end of `text` is a copy of something earlier in it: the
// length to keep, at the end of a line. -1 when it isn't copying.
export function repeatAt(text, span = SPAN) {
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
