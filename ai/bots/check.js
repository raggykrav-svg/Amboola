// Checking a program's code without running it, for a bot's job while the page is hidden (the
// screen is off with the lid closed, or another tab or app is in front). Browsers don't draw a
// hidden page, so a game can't be played and tested then; the job doesn't wait for that. Each of
// the program's own scripts is compiled and never run: new Function only reads the code, so
// nothing in it can run, whatever it says. When there's a mistake, acorn, a JavaScript parser
// (vendor/acorn, MIT license), finds its line; it loads the first time there is one.

const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
let acorn = null;
const loadAcorn = () => (acorn ||= import('../vendor/acorn/acorn.mjs').catch(() => { acorn = null; return null; }));

// The program's own scripts (not files, data, shaders or import maps), with the line each starts on.
const SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
export function scriptsOf(html) {
  const text = String(html || '');
  const out = [];
  for (const m of text.matchAll(SCRIPT)) {
    const attrs = m[1];
    if (/\bsrc\s*=/i.test(attrs)) continue;
    const type = (/\btype\s*=\s*["']?([^"'\s>]+)/i.exec(attrs)?.[1] || '').toLowerCase();
    const module = type === 'module';
    if (type && !module && !/^(text|application)\/(x-)?(java|ecma)script$/.test(type)) continue;
    const start = m.index + m[0].indexOf('>') + 1;
    out.push({ code: m[2], module, line: text.slice(0, start).split('\n').length });
  }
  return out;
}

// A module, as a function body that compiles the same: without its imports and exports.
function asBody(code) {
  return code
    .replace(/\bimport\.meta\b/g, '({ url: "" })')
    .replace(/^\s*import\s+(?:[\w$*{}\s,]+?\s+from\s*)?(['"])[^'"\n]+\1\s*;?/gm, '')
    .replace(/^\s*export\s*\{[^}]*\}\s*(?:from\s*(['"])[^'"\n]+\2)?\s*;?/gm, '')
    .replace(/^(\s*)export\s+default\s+/gm, '$1void ')
    .replace(/^(\s*)export\s+/gm, '$1');
}

// The mistakes that show without running the program: a list like the test's, of
// { kind: 'syntax', message, line, at, file, count } ([] when there are none), or null when this
// page isn't allowed to compile code (its security rules), so nothing could be checked.
export async function codeProblems(html) {
  const lines = String(html || '').split('\n');
  const problems = [];
  for (const s of scriptsOf(html)) {
    let error = null;
    try {
      if (s.module) new AsyncFunction(`'use strict';\n${asBody(s.code)}`);
      else new Function(s.code);
    } catch (e) {
      if (!(e instanceof SyntaxError)) return null;
      error = e;
    }
    if (!error) continue;
    // Where the mistake is: acorn finds its line. It also has the last word, since a module read
    // as a function body (above) is only close to how the browser reads it.
    let line = 0;
    const parser = await loadAcorn();
    if (parser) {
      try {
        parser.parse(s.code, { ecmaVersion: 'latest', sourceType: s.module ? 'module' : 'script', allowHashBang: true });
        continue; // it reads fine after all
      } catch (e) {
        if (e?.loc) line = s.line + e.loc.line - 1;
      }
    } else if (s.module) continue; // without acorn, a module can't be judged for sure
    const message = `SyntaxError: ${error.message}`; // the browser's own words
    problems.push({ kind: 'syntax', message: message.slice(0, 300), line, at: line ? (lines[line - 1] || '').trim().slice(0, 160) : '', file: '', count: 1 });
    if (problems.length >= 6) break;
  }
  return problems;
}
