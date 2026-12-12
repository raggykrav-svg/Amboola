// Checks the endless-loop guard: which loops get a check, that the guarded code still
// parses and works the same, and that a check can stop a loop that never ends.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { guardJs, guardLoops } from '../loopguard.js';

const CHECK = /\(typeof __amboolaLoop>'u'\|\|__amboolaLoop\((\d+)\)\)/g;
const lines = (code) => [...code.matchAll(CHECK)].map((m) => Number(m[1]));
const parses = (code) => assert.doesNotThrow(() => new vm.Script(code), `doesn't parse:\n${code}`);

// Runs code in a fresh context and returns what it leaves in `out`.
function run(code, guard) {
  const context = { out: undefined };
  if (guard) context.__amboolaLoop = guard;
  vm.runInNewContext(code, context, { timeout: 2000 });
  return JSON.parse(JSON.stringify(context.out ?? null)); // plain values, not the other context's objects
}

test('while, do-while and classic for loops get a check with their line', () => {
  const js = [
    'let n = 0;',
    'while (n < 3) n++;',
    'do { n--; } while (n > 0);',
    'for (let i = 0; i < 2; i++) n += i;',
    'for (;;) { break; }',
  ].join('\n');
  const out = guardJs(js);
  parses(out);
  assert.deepEqual(lines(out), [2, 3, 4, 5]);
  assert.match(out, /while \(\(typeof __amboolaLoop>'u'\|\|__amboolaLoop\(2\)\)&&\(n < 3\)\) n\+\+;/);
  assert.match(out, /for \(;\(typeof __amboolaLoop>'u'\|\|__amboolaLoop\(5\)\);\)/);
  assert.equal(out.split('\n').length, js.split('\n').length, 'no new lines');
});

test('loops over lists and look-alikes are left alone', () => {
  const js = [
    'for (const x of [1, 2]) {}',
    'for (const k in { a: 1 }) {}',
    'async function f() { for await (const x of g()) {} }',
    'const s = "while (true) {}"; const t = \'for (;;)\';',
    '// while (true) {}',
    '/* for (;;) {} */',
    'const r = /for\\s*\\(;;\\)/g; const q = /[/]while(x)/;',
    'const u = `for (;;) ${"x"} while (1)`;',
    'obj.while(1); obj?.for(2); const o = { for: 1, while: 2 };',
    'class A { for() {} while() {} #for = 1 }',
  ].join('\n');
  const out = guardJs(js);
  assert.equal(out, js);
});

test('tricky code still parses after guarding', () => {
  const snippets = [
    'outer: for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) { if (j) continue outer; } }',
    'for (let i = 0, j = 10; i < j; i++, j--) {}',
    'for (let f = () => { let a = 1; return a; }; f() > 2; ) {}',
    'for (; /* forever */ ;) break;',
    'for (var i = 0; i < "a;b".length; i++) {}',
    'let x = 0; do x++; while (x < 5)',
    'while ((x = x - 1) > 0) {}',
    'const a = 10 / 2 / 1; for (let i = 0; i < a / 2; i++) {}',
    'const t = `${(() => { let k = 0; while (k < 2) k++; return k; })()} done`;',
    'if (x) /re/.test("s"); for (let i = 0; i < 1; i++) {}',
    'function* g() { while (true) yield 1; }',
    'const v = a => { while (a--) {} return a; };',
    'for (let i = 0; i < [1, 2].map((v) => { for (let j = 0; j < v; j++); return v; }).length; i++) {}',
    'x = 1 <!-- 2 has an old html comment\nwhile (x < 3) x++;',
  ];
  for (const js of snippets) {
    const out = guardJs(js);
    assert.notEqual(out, js, `no check added to: ${js}`);
    parses(out);
  }
});

test('guarded code works the same, with or without the guard defined', () => {
  const js = `
    const seen = [];
    let n = 0;
    while (n < 5) n += 2;
    do { n -= 1; } while (n > 3);
    for (let i = 0, j = 4; i < j; i++, j--) seen.push(i * 10 + j);
    outer: for (let a = 0; a < 3; a++) { for (let b = 0; ; b++) { if (b > a) continue outer; seen.push(a + ':' + b); } }
    out = { n, seen };
  `;
  const expected = run(js);
  let calls = 0;
  assert.deepEqual(run(guardJs(js), () => { calls += 1; return true; }), expected);
  assert.ok(calls > 10, 'the guard was called');
  assert.deepEqual(run(guardJs(js)), expected, 'works where no guard exists, as in a worker');
});

test('a guard can stop a loop that never ends', () => {
  const js = 'let spins = 0;\nwhile (true) { spins++; }\n';
  const guard = (line) => {
    guard.calls = (guard.calls || 0) + 1;
    if (guard.calls > 1000) throw Object.assign(new Error(`the loop on line ${line} never ended`), { name: 'EndlessLoop' });
    return true;
  };
  assert.throws(() => run(guardJs(js), guard), /the loop on line 2 never ended/);
});

test('guardLoops guards inline JavaScript only, with the lines of the page', () => {
  const page = [
    '<!DOCTYPE html>',
    '<html><head>',
    '<script type="x-shader/x-fragment">for (int i = 0; i < 4; i++) {}</script>',
    '<script type="importmap">{"imports": {"for": "./while.js"}}</script>',
    '<script src="lib.js">while (1) {}</script>',
    '</head><body>',
    '<script>',
    'let n = 0;',
    'while (n < 2) n++;',
    '</script>',
    '<script type="module">',
    'for (let i = 0; i < 2; i++) {}',
    '</script>',
    '<script data-type="text/plain">for (;;) break;</script>',
    '</body></html>',
  ].join('\n');
  const out = guardLoops(page);
  assert.deepEqual(lines(out), [9, 12, 14]);
  assert.equal(out.split('\n').length, page.split('\n').length);
  for (const keep of [3, 4, 5]) assert.equal(out.split('\n')[keep - 1], page.split('\n')[keep - 1]);
});
