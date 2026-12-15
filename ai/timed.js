// Answers on a clock. Amboola 1.3 and 1.5 answer within 2 seconds on Fast
// (own/answer.js), and Amboola 4.4 within 1 second on Fast and 2 seconds on Medium
// (open/worker.js). Both end an answer at the end of a sentence; these are the parts
// they share. No imports, so the workers load it quickly.

// Does the text end a sentence ("…done." "Really?!" "(see below.)")?
const SENTENCE_END = /[.!?…]["'”’)\]*_]*\s*$/;
export const endsSentence = (text) => SENTENCE_END.test(text);
// Does it have a full sentence anywhere ("Sure! Let me…" does)?
export const hasSentence = (text) => /[.!?…]["'”’)\]*_]*(\s|$)/.test(text);
// Is a code block still open at the end of the text?
export const inCode = (text) => ((String(text).match(/```/g) || []).length % 2 === 1);

// An answer that ran out of time: it ends at its last full sentence, unless that's only
// a word or two ("Sure!") from a longer answer. Then it keeps what it has, and `cut` says
// it stops mid-way. Code keeps everything, with its code block closed.
export function endInTime(text) {
  const fences = (text.match(/```/g) || []).length;
  if (fences) return { text: fences % 2 ? `${text.trimEnd()}\n\`\`\`` : text, cut: true };
  const trimmed = text.trimEnd();
  if (endsSentence(trimmed)) return { text: trimmed, cut: false };
  let end = -1;
  for (const m of trimmed.matchAll(/[.!?…]["'”’)\]*_]*(?=\s)/g)) end = m.index + m[0].length;
  const kept = trimmed.slice(0, end);
  if (end > 0 && (end >= trimmed.length / 2 || kept.split(/\s+/).length >= 6)) return { text: kept, cut: false };
  return { text: trimmed, cut: true };
}

// Where sentences end in an answer, for Amboola 4.4's clock: after . ! ? or … (with closing
// quotes or brackets) before a space or the end, but not after a list's number ("1.") or a
// number that may go on ("5." of 5.5); and at the end of a line that is a list item with a
// few words ("- Keep a regular bedtime"). Code blocks are left out.
export function sentenceEnds(text) {
  const out = [];
  const code = [...String(text).matchAll(/```[\s\S]*?(```|$)/g)].map((m) => [m.index, m.index + m[0].length]);
  const inBlock = (i) => code.some(([a, b]) => i > a && i < b);
  for (const m of text.matchAll(/[.!?…]["'”’)\]*_]*(?=\s|$)/g)) {
    const at = m.index + m[0].length;
    if (inBlock(m.index)) continue;
    const before = text.slice(0, m.index);
    if (m[0][0] === '.' && /(^|\n)\s*\d+$/.test(before)) continue;
    if (m[0][0] === '.' && /\d$/.test(before) && at === text.length) continue;
    out.push(at);
  }
  for (const m of text.matchAll(/\n/g)) {
    if (inBlock(m.index)) continue;
    const line = text.slice(text.lastIndexOf('\n', m.index - 1) + 1, m.index);
    if (/^\s*([-*•]|\d+[.)])\s+\S+(\s+\S+){2,}/.test(line)) out.push(m.index);
  }
  return out.sort((a, b) => a - b);
}
const endedHere = (text) => sentenceEnds(text).includes(text.trimEnd().length);

// A 4.4 answer that stopped on the clock: its words end at their last full sentence (or
// list item), and a finished code block stays whole. With no full sentence at all, it keeps
// what it has, and `cut` says so.
export function endTimed(text) {
  if (inCode(text)) return { text: `${text.trimEnd()}\n\`\`\``, cut: true };
  const trimmed = text.trimEnd();
  if (/```$/.test(trimmed)) return { text: trimmed, cut: false };
  const closed = trimmed.lastIndexOf('```') + 3;
  // Found in the text as written, where a list item ends at its line break.
  const ends = sentenceEnds(text).filter((i) => i >= closed);
  if (ends.length) return { text: text.slice(0, ends.at(-1)).trimEnd(), cut: false };
  if (closed > 2) return { text: trimmed.slice(0, closed), cut: false };
  return { text: trimmed, cut: true };
}

// Amboola 4.4's clock, asked after each token it writes on Fast and Medium. s:
//   now, end – the time now, and when the answer should be done (ms)
//   firstAt, steps – when the first token came, and how many came so far
//   write – ms a token, as measured before this answer (for the first tokens)
//   text – the answer so far
//   over – how many tokens came after the time was up
// Returns 'stop' or 'go'. It stops at the end of a sentence when a new one (about
// SENTENCE tokens) wouldn't be finished in time, and when the next token wouldn't be in
// time. When the time is up before a full sentence (a slow device), it goes on to the
// end of the first one, at most EXTRA tokens more. A code block or a picture is written
// in full: it can't be used half-written.
export const SENTENCE = 12;
export const EXTRA = 32;
export function onClock({ now, end, firstAt = now, steps = 1, write = 0, text = '', over = 0 }) {
  if (inCode(text)) return 'go';
  const per = steps >= 2 ? (now - firstAt) / (steps - 1) : Math.max(write, 1);
  const ended = endedHere(text) || /```\s*$/.test(text);
  if (now + per <= end) return ended && now + SENTENCE * per > end ? 'stop' : 'go';
  if (ended || sentenceEnds(text).length) return 'stop';
  return over >= EXTRA ? 'stop' : 'go';
}

// The newest measure counts for half.
export const mix = (a, b) => (a > 0 ? (b > 0 ? (a + b) / 2 : a) : b);
