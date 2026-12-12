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
//   steps   – Map: message index → { code, whole, edits: [{ changes, results, code, title }] }
//             for each message that made or changed a program. code is the program after it.
export function programHistory(messages) {
  let current = '';
  let base = -1;
  const steps = new Map();
  (messages || []).forEach((m, i) => {
    if (m?.program) {
      current = String(m.program);
      base = i;
    }
    if (m?.role !== 'assistant' || !m.text) return;
    const step = { code: null, whole: false, edits: [] };
    for (const block of fences(m.text)) {
      if (!block.closed) continue;
      if (PROGRAM_LANGS.has(block.lang) && block.code.trim()) {
        current = block.code;
        base = i;
        step.code = current;
        step.whole = true;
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
    if (step.code !== null || step.edits.length) steps.set(i, step);
  });
  return { current, base, steps };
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
