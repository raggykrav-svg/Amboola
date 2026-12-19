// Programs Amboola writes, and the changes it makes to them.
//
// A program is a whole web page in an ```html block: the Run button plays it and the
// app tests it. To change the newest program in a chat, Amboola can send only the
// changes, in an ```edit block of SEARCH/REPLACE pairs, like a coding agent editing
// a file. The app applies them in order and gets the new version of the program.
//
//   ```edit
//   <<<<<<< SEARCH
//   const speed = 4;
//   =======
//   const speed = 6;
//   >>>>>>> REPLACE
//   ```
//
// Used by the app (to draw, run and test programs) and by the server's demo replies.
import { fences } from './markdown.js';

export const PROGRAM_LANGS = new Set(['html', 'htm']);

// The SEARCH/REPLACE pairs in an edit block, in order: [{ search, replace }].
// Text outside the markers is ignored, and an unfinished pair is left out.
export function parseEdit(text) {
  const changes = [];
  let part = null;
  let search = [];
  let replace = [];
  for (const line of String(text ?? '').replace(/\r\n?/g, '\n').split('\n')) {
    if (/^\s*<{5,}\s*SEARCH\b/i.test(line)) { part = 'search'; search = []; replace = []; continue; }
    if (part === 'search' && /^\s*={5,}\s*$/.test(line)) { part = 'replace'; continue; }
    if (part === 'replace' && /^\s*>{5,}\s*REPLACE\b/i.test(line)) {
      changes.push({ search: search.join('\n'), replace: replace.join('\n') });
      part = null;
      continue;
    }
    if (part === 'search') search.push(line);
    else if (part === 'replace') replace.push(line);
  }
  return changes;
}

const lineOf = (text, index) => text.slice(0, index).split('\n').length;

// Applies one change. Its SEARCH text must be in exactly one place: as written, or
// with different spaces at the ends of lines, or with different indentation (then
// the new lines are moved to the program's indentation).
function applyChange(text, { search, replace }) {
  if (!search.trim()) return { ok: false, why: 'empty' };
  const at = text.indexOf(search);
  if (at !== -1) {
    if (text.indexOf(search, at + 1) !== -1) return { ok: false, why: 'many' };
    let start = at;
    let end = at + search.length;
    // Deleting whole lines takes their line break too, so no blank line is left behind.
    if (replace === '' && (start === 0 || text[start - 1] === '\n') && text[end] === '\n') end += 1;
    return { ok: true, text: text.slice(0, start) + replace + text.slice(end), line: lineOf(text, start) };
  }
  const lines = text.split('\n');
  const want = search.split('\n');
  while (want.length && !want[0].trim()) want.shift();
  while (want.length && !want[want.length - 1].trim()) want.pop();
  for (const same of [(l) => l.trimEnd(), (l) => l.trim()]) {
    const target = want.map(same);
    const hits = [];
    for (let i = 0; i + target.length <= lines.length && hits.length < 2; i++) {
      let k = 0;
      while (k < target.length && same(lines[i + k]) === target[k]) k++;
      if (k === target.length) hits.push(i);
    }
    if (hits.length > 1) return { ok: false, why: 'many' };
    if (hits.length === 1) {
      const i = hits[0];
      const had = want[0].match(/^\s*/)[0];
      const has = lines[i].match(/^\s*/)[0];
      let add = replace === '' ? [] : replace.split('\n');
      if (had !== has) add = add.map((l) => (l.startsWith(had) ? has + l.slice(had.length) : l));
      lines.splice(i, target.length, ...add);
      return { ok: true, text: lines.join('\n'), line: i + 1 };
    }
  }
  return { ok: false, why: 'missing' };
}

// Applies changes in order, each to the result of the ones before it. Changes that
// don't fit are skipped. Returns the new code and what happened to each change.
export function applyEdit(code, changes) {
  let text = String(code);
  const results = changes.map((change) => {
    const r = applyChange(text, change);
    if (r.ok) text = r.text;
    return r.ok ? { ok: true, line: r.line } : { ok: false, why: r.why };
  });
  return { code: text, results };
}

// A program's own test: steps Amboola writes in a ```test block after the program. The
// app's test catches errors, but not a program that runs and does the wrong thing (a
// calculator that shows 78 for 7 + 8), so after its usual test the app runs these steps
// on a fresh copy of the page and reports the first one that fails (app.js, Tests):
//
//   ```test
//   type "Sam" in "Your name"
//   click "Say hi"
//   see "Hello, Sam"
//   ```
//
// Steps: click <text> (a button, or anything else that shows the text), type <text>
// [in <box>], press <key> (Enter, Space, Escape, Tab, Backspace, an arrow, a letter or a
// digit; a word that isn't a key is clicked), wait <time>, see <text>, not see <text>, and
// see change (something on the page changed after the step before). Quotes are optional.
// Lines that aren't steps are left out, and at most MOST_STEPS are kept.
// "click the first card" or "click square 5" clicks one of a set of things that look alike
// (nth counts from 1; -1 is the last).
// Returns [{ act: 'click'|'type'|'press'|'wait'|'see'|'notSee'|'change', text, nth, into, key, ms, line }].
export const MOST_STEPS = 12;
const KEY_NAMES = {
  enter: 'Enter', return: 'Enter', space: ' ', spacebar: ' ', esc: 'Escape', escape: 'Escape', tab: 'Tab',
  backspace: 'Backspace', delete: 'Backspace', up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight',
};
// The key a word names ('' when it isn't one).
export function keyName(word) {
  const w = String(word || '').trim().replace(/^the\s+/i, '').replace(/\s*\bkey\b\s*/i, ' ').replace(/\barrow\s*|\s*arrow\b/i, '').trim();
  if (/^[a-z0-9]$/i.test(w)) return w.toLowerCase();
  return KEY_NAMES[w.toLowerCase()] || '';
}
const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'last'];
const TILES = 'card|cell|square|tile|box|button|hole|spot|space|block|brick';
const QUOTED = /"([^"]*)"|“([^”]*)”|'([^']*)'|`([^`]*)`/g;
const unquote = (s) => {
  const t = String(s || '').trim().replace(/[.;]$/, '').trim();
  const m = t.match(/^(?:"([^"]*)"|“([^”]*)”|'([^']*)'|`([^`]*)`)$/);
  return m ? (m[1] ?? m[2] ?? m[3] ?? m[4]) : t;
};
// Steps in a sentence, as a small model often writes them ("Click "7", "+", "8" and "=",
// then see "15"", "Start the game by clicking "Start"", "The app has a "Reset" button"):
// each text in double quotes goes with the last verb before it.
const IN_SENTENCE = /\b(click(?:s|ed|ing)?|tap(?:s|ped|ping)?|press(?:es|ed|ing)?|typ(?:e|es|ed|ing)|enter(?:s|ed|ing)?|see(?:s|ing)?|shows?|showing|shown|displays?|displaying|reads?|says?|ha(?:s|ve))\b|"([^"]+)"|“([^”]+)”/gi;
function sentenceSteps(line) {
  const steps = [];
  let verb = '';
  for (const m of line.matchAll(IN_SENTENCE)) {
    if (m[1]) { verb = m[1].toLowerCase(); continue; }
    const text = (m[2] ?? m[3]).trim();
    if (!verb || !text || /^(?:…|\.{3})$/.test(text)) continue;
    if (/^(?:click|tap)/.test(verb)) steps.push({ act: 'click', text, line });
    else if (/^press/.test(verb)) steps.push({ act: 'press', text, key: keyName(text), line });
    else if (/^(?:typ|enter)/.test(verb)) { steps.push({ act: 'type', text, into: '', line }); verb = ''; }
    else steps.push({ act: 'see', text, line });
  }
  return steps;
}
export function parseTest(text) {
  const steps = [];
  for (const raw of String(text ?? '').replace(/\r\n?/g, '\n').split('\n')) {
    if (steps.length >= MOST_STEPS) break;
    // A list's numbers and dashes, and a note in brackets at the end, aren't part of a step.
    const line = raw.replace(/^\s*(?:[-*•]\s*|\d+[.):]\s*|step\s*\d+\s*[.:)-]?\s*)/i, '').replace(/\s*\([^()"“”]*\)\s*$/, '').trim();
    if (!line || /^(#|\/\/)/.test(line)) continue;
    const before = steps.length;
    const quoted = [...line.matchAll(QUOTED)].map((m) => m[1] ?? m[2] ?? m[3] ?? m[4]);
    // The lesson's own placeholder (click "…"), copied as it is, isn't a step.
    if (quoted.some((q) => /^\s*(?:…|\.{3})\s*$/.test(q))) continue;
    let m;
    if ((m = line.match(/^(?:wait|pause|sleep)\s+(?:for\s+)?(\d+(?:\.\d+)?)\s*(ms|milliseconds?|s|secs?|seconds?)?\b/i))) {
      const ms = Number(m[1]) * (/^s/i.test(m[2] || '') || (!m[2] && Number(m[1]) <= 10) ? 1000 : 1);
      steps.push({ act: 'wait', ms: Math.min(3000, Math.round(ms)), line });
    } else if (!quoted.length && /^(?:see|expect|check|verify|assert|should\s+see)\b.*\b(?:changes?|changed|moves?|moved|different)\b/i.test(line)) {
      steps.push({ act: 'change', line });
    } else if ((m = line.match(/^(?:not\s+see|don'?t\s+see|do\s+not\s+see|see\s+no|expect\s+no|should\s+not\s+see)\s+(.+)$/i))) {
      steps.push({ act: 'notSee', text: quoted[0] ?? unquote(m[1]), line });
    } else if ((m = line.match(/^(?:see|expect|check|verify|assert|should\s+see|shows?|look\s+for)\s+(?:that\s+)?(?:the\s+page\s+shows\s+)?(.+)$/i))) {
      // Words without quotes count only when they're short and not a sentence ("see the
      // score go up" can't be checked), so a step the app can't read never fails a program.
      const text = quoted[0] ?? unquote(m[1]);
      if (text && (quoted.length || (text.split(/\s+/).length <= 4 && !/^(?:the|that|a|an|it|if|whether)\b/i.test(text)))) steps.push({ act: 'see', text, line });
    } else if ((m = line.match(/^(?:type|enter|write|input|fill\s+in)\s+(.+)$/i)) && !keyName(m[1])) {
      const into = quoted.length > 1 ? quoted[1] : (m[1].match(/\s(?:in|into)\s+(?:the\s+)?(.+)$/i)?.[1] ?? '');
      const text = quoted[0] ?? unquote(m[1].replace(/\s(?:in|into)\s+.+$/i, ''));
      steps.push({ act: 'type', text, into: unquote(into).replace(/\s+(?:box|field|input)$/i, ''), line });
    } else if ((m = line.match(/^(?:press|hit|push|enter|key)\s+(?:the\s+)?(.+)$/i))) {
      const text = quoted[0] ?? unquote(m[1]).replace(/\s+(?:button|key)$/i, '');
      steps.push({ act: 'press', text, key: keyName(text), line });
    } else if ((m = line.match(/^(?:click|tap|choose|select|pick|touch)\s+(?:on\s+)?(?:the\s+)?(.+)$/i))) {
      // "the first card", "square 5": one of a set of things that look alike, by its place.
      const nth = !quoted.length && (m[1].match(new RegExp(`^(${ORDINALS.join('|')})\\s+(?:\\w+\\s+)?(${TILES})s?$`, 'i'))
        || m[1].match(new RegExp(`^(?:\\w+\\s+)?(${TILES})s?\\s*(?:number\\s*|#\\s*)?(\\d{1,2})$`, 'i')));
      if (nth) {
        const word = nth[1].toLowerCase();
        const at = /^\d+$/.test(nth[2]) ? Number(nth[2]) : word === 'last' ? -1 : ORDINALS.indexOf(word) + 1;
        steps.push({ act: 'click', nth: at, text: '', line });
        continue;
      }
      // Several buttons in one line ("click "7", "+", "8" and "=" and see "15"") are read
      // as a sentence, below.
      const text = quoted[0] ?? unquote(m[1]).replace(/\s+(?:button|key|tile|card|cell|square|box|link)$/i, '');
      if (text && quoted.length < 2) steps.push({ act: 'click', text, line });
    }
    if (steps.length === before) steps.push(...sentenceSteps(line));
  }
  return steps.slice(0, MOST_STEPS);
}

// A program's name, from its <title>.
export function programTitle(code) {
  return (String(code || '').match(/<title[^>]*>([^<]{1,80})<\/title>/i)?.[1] || '').replace(/\s+/g, ' ').trim();
}

// Follows the newest program through a chat's messages ({ role, text, program? }).
// A whole program in a reply starts a new version; an edit block changes the newest
// one; a message carrying a program copy (m.program, sent along when the app tells
// Amboola what the program looks like now) counts as a whole program too.
// Returns:
//   current – the newest program's code ('' when the chat has none)
//   base    – the index of the message with the newest whole program (-1 when none)
//   test    – the newest program's own test (the text of its ```test block, '' when none):
//             a whole program comes with its own (or none; a fix for the app's test report
//             keeps the one before), and a later ```test block takes the place of the one before
//   steps   – Map: message index → { code, whole, edits: [{ changes, results, code, title }] }
//             for each message that made or changed a program. code is the program after it.
export function programHistory(messages) {
  let current = '';
  let base = -1;
  let test = '';
  const steps = new Map();
  (messages || []).forEach((m, i) => {
    if (m?.program) {
      current = String(m.program);
      base = i;
    }
    if (m?.role !== 'assistant' || !m.text) return;
    const step = { code: null, whole: false, edits: [] };
    let newTest = null;
    // A fix for the app's test report keeps the program's test (unless it brings a new one).
    const fixing = messages[i - 1]?.role === 'user' && messages[i - 1]?.kind === 'test';
    for (const block of fences(m.text)) {
      if (!block.closed) continue;
      if (block.lang === 'test') {
        newTest = block.code;
      } else if (PROGRAM_LANGS.has(block.lang) && block.code.trim()) {
        current = block.code;
        base = i;
        step.code = current;
        step.whole = true;
        if (!fixing) test = '';
      } else if (block.lang === 'edit') {
        const changes = parseEdit(block.code);
        if (!current) {
          step.edits.push({ changes, results: changes.map(() => ({ ok: false, why: 'noprogram' })), code: '', title: '' });
          continue;
        }
        const { code, results } = applyEdit(current, changes);
        step.edits.push({ changes, results, code, title: programTitle(code) });
        current = code;
        step.code = current;
      }
    }
    if (newTest !== null && current) test = newTest;
    if (step.code !== null || step.edits.length) steps.set(i, step);
  });
  return { current, base, test, steps };
}

// The changes in a message that couldn't be applied: [{ n, why }] (n counts from 1).
export function failedChanges(step) {
  const failed = [];
  let n = 0;
  for (const edit of step?.edits || []) {
    for (const r of edit.results) {
      n += 1;
      if (!r.ok) failed.push({ n, why: r.why });
    }
  }
  return failed;
}
