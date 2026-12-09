// The endless-loop guard for the programs the app runs and tests.
//
// A program runs in a sealed frame, but in most browsers that frame shares a thread
// with the app, so an endless loop in it would freeze Amboola too. Before a program
// runs, guardLoops() puts a small check into the condition of each for, while and
// do-while loop in its scripts:
//
//   while (alive) step();             ->  while (CHECK(12)&&(alive)) step();
//   for (let i = 0; i < n; i++)       ->  for (let i = 0;CHECK(14)&&( i < n); i++)
//   for (;;)                          ->  for (;CHECK(16);)
//
// where CHECK(12) is (typeof __amboolaLoop>'u'||__amboolaLoop(12)). The probe in app.js
// defines __amboolaLoop(line): when one stretch of code keeps the page busy for a few
// seconds, it stops the loop with an error naming the loop's line. Where nothing
// defines it (in a worker made from the program's own functions, say), the check
// does nothing. The checks go on the same lines, so line numbers in errors still
// match the program. Loops over lists (for...of, for...in) end on their own and are
// left as they are, and so are scripts that aren't JavaScript, like shaders.

const GUARD = '__amboolaLoop';
const check = (line) => `(typeof ${GUARD}>'u'||${GUARD}(${line}))`;

// Script types that hold JavaScript. Others (shaders, JSON, import maps, templates) are left alone.
const JS_TYPE = /^\s*(text\/javascript|application\/javascript|text\/ecmascript|application\/ecmascript|module)?\s*$/i;

// Words after which a / starts a regular expression rather than a division.
const BEFORE_REGEX = new Set(['return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void', 'throw', 'case', 'do', 'else', 'yield', 'await']);

const isWordStart = (c) => (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c === '_' || c === '$' || c > '\u007f';
const isWordChar = (c) => isWordStart(c) || (c >= '0' && c <= '9');

// Adds the loop checks to one script's JavaScript. firstLine is the line of the page
// the script starts on, so each check can name its loop's line in the page.
export function guardJs(js, firstLine = 1) {
  const src = String(js);
  const n = src.length;
  const edits = []; // [position, text to insert]
  const headers = []; // loop headers we're inside: { kind, open, level, semis, line }
  const templates = []; // depth at which each ${ ... } inside a template string began
  let depth = 0; // ( [ { nesting
  let prev = ''; // the last token that matters for telling / apart: a word, a punctuator or 'value'
  let pending = null; // a for or while keyword waiting for its (
  let lineAt = 0;
  let line = firstLine;
  const lineOf = (pos) => {
    for (; lineAt < pos; lineAt++) if (src[lineAt] === '\n') line++;
    return line;
  };
  // Nothing but spaces and comments between from and to.
  const blank = (from, to) => !src.slice(from, to).replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '').trim();

  // Reads template text from i until the closing ` (returns the index after it) or
  // the start of a ${ } expression (returns -(index after ${) - 1).
  const templateFrom = (i) => {
    while (i < n) {
      const c = src[i];
      if (c === '\\') i += 2;
      else if (c === '`') return i + 1;
      else if (c === '$' && src[i + 1] === '{') return -(i + 2) - 1;
      else i++;
    }
    return n;
  };
  const enterTemplate = (i) => {
    const r = templateFrom(i);
    if (r >= 0) { prev = 'value'; return r; }
    templates.push(depth);
    depth++;
    prev = '{';
    return -r - 1;
  };

  let i = 0;
  while (i < n) {
    const c = src[i];
    const d = src[i + 1];
    if (c === ' ' || c === '\t' || c === '\n' || c === '\r' || c === '\f' || c === '\v' || c === ' ' || c === '﻿') { i++; continue; }
    if (c === '/' && d === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && d === '*') { const end = src.indexOf('*/', i + 2); i = end < 0 ? n : end + 2; continue; }
    if (c === '<' && src.startsWith('<!--', i)) { while (i < n && src[i] !== '\n') i++; continue; }
    if (pending && c !== '(') pending = null;
    if (c === '"' || c === "'") {
      i++;
      while (i < n && src[i] !== c && src[i] !== '\n') i += src[i] === '\\' ? 2 : 1;
      i++;
      prev = 'value';
      continue;
    }
    if (c === '`') { i = enterTemplate(i + 1); continue; }
    if (isWordStart(c)) {
      let j = i + 1;
      while (j < n && isWordChar(src[j])) j++;
      const word = src.slice(i, j);
      if ((word === 'for' || word === 'while') && prev !== '.' && prev !== '?.' && prev !== '#') pending = { kind: word, line: lineOf(i) };
      prev = word;
      i = j;
      continue;
    }
    if (c >= '0' && c <= '9') {
      i++;
      while (i < n && (isWordChar(src[i]) || src[i] === '.' || ((src[i] === '+' || src[i] === '-') && /[eE]/.test(src[i - 1]) && !/^0[xX]/.test(src.slice(i - 2, i))))) i++;
      prev = 'value';
      continue;
    }
    if (c === '/') {
      const regex = prev === '' || (BEFORE_REGEX.has(prev)) || (!isWordStart(prev[0] || 'a') && prev !== 'value' && prev !== ')' && prev !== ']' && prev !== '++' && prev !== '--');
      if (regex) {
        let j = i + 1;
        let inClass = false;
        while (j < n && src[j] !== '\n') {
          const r = src[j];
          if (r === '\\') { j += 2; continue; }
          if (r === '[') inClass = true;
          else if (r === ']') inClass = false;
          else if (r === '/' && !inClass) break;
          j++;
        }
        if (j < n && src[j] === '/') {
          j++;
          while (j < n && isWordChar(src[j])) j++;
          i = j;
          prev = 'value';
          continue;
        }
      }
      prev = '/';
      i++;
      continue;
    }
    // Punctuators.
    if (c === '(') {
      if (pending) headers.push({ kind: pending.kind, open: i, level: depth, semis: [], line: pending.line });
      pending = null;
      depth++;
      prev = '(';
      i++;
      continue;
    }
    if (c === '[' || c === '{') { depth++; prev = c; i++; continue; }
    if (c === ')' || c === ']') {
      depth--;
      const h = headers[headers.length - 1];
      if (c === ')' && h && depth === h.level) {
        headers.pop();
        addGuard(h, i);
      }
      prev = c;
      i++;
      continue;
    }
    if (c === '}') {
      depth--;
      if (templates.length && depth === templates[templates.length - 1]) {
        templates.pop();
        i = enterTemplate(i + 1);
        continue;
      }
      prev = '}';
      i++;
      continue;
    }
    if (c === ';') {
      const h = headers[headers.length - 1];
      if (h && depth === h.level + 1) h.semis.push(i);
      prev = ';';
      i++;
      continue;
    }
    if ((c === '+' || c === '-') && d === c) { prev = c + c; i += 2; continue; }
    if (c === '?' && d === '.' && !/[0-9]/.test(src[i + 2] || '')) { prev = '?.'; i += 2; continue; }
    prev = c;
    i++;
  }

  function addGuard(h, close) {
    const guard = check(h.line);
    if (h.kind === 'while') {
      if (blank(h.open + 1, close)) return; // not a loop: a method called while()
      edits.push([h.open + 1, `${guard}&&(`], [close, ')']);
      return;
    }
    if (h.semis.length !== 2) return; // for...of and for...in end on their own
    const [a, b] = h.semis;
    if (blank(a + 1, b)) edits.push([a + 1, guard]);
    else edits.push([a + 1, `${guard}&&(`], [b, ')']);
  }

  if (!edits.length) return src;
  edits.sort((x, y) => x[0] - y[0]);
  const parts = [];
  let from = 0;
  for (const [at, text] of edits) { parts.push(src.slice(from, at), text); from = at; }
  parts.push(src.slice(from));
  return parts.join('');
}

// Adds the loop checks to every inline JavaScript <script> in a web page.
export function guardLoops(html) {
  const page = String(html);
  let lineAt = 0;
  let line = 1;
  return page.replace(/(<script\b([^>]*)>)([\s\S]*?)(<\/script\s*>)/gi, (all, open, attrs, body, close, offset) => {
    const type = attrs.match(/(?:^|\s)type\s*=\s*(["']?)([^"'\s>]*)\1/i)?.[2] ?? '';
    if (!JS_TYPE.test(type) || /(?:^|\s)src\s*=/i.test(attrs) || !/\b(for|while)\b/.test(body)) return all;
    for (const end = offset + open.length; lineAt < end; lineAt++) if (page[lineAt] === '\n') line++;
    return open + guardJs(body, line) + close;
  });
}
