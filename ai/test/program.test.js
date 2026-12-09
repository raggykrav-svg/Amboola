// Checks how Amboola's ```edit changes are read and applied to the newest program.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEdit, applyEdit, programHistory, failedChanges, programTitle } from '../program.js';

const edit = (...pairs) => pairs.map(([a, b]) => `<<<<<<< SEARCH\n${a}\n=======\n${b}\n>>>>>>> REPLACE`).join('\n');
const PAGE = '<!DOCTYPE html>\n<html><head><title>Ball Game</title></head><body>\n<script>\n  const speed = 4;\n  function loop() {\n    move(speed);\n  }\n</script>\n</body></html>';

test('edit blocks are read as SEARCH/REPLACE pairs, in order', () => {
  const changes = parseEdit(`Some words first\n${edit(['a', 'b'], ['c\nd', ''])}\n<<<<<<< SEARCH\nunfinished`);
  assert.deepEqual(changes, [{ search: 'a', replace: 'b' }, { search: 'c\nd', replace: '' }]);
  assert.deepEqual(parseEdit('<<<<<<< SEARCH\r\nx\r\n=======\r\ny\r\n>>>>>>> REPLACE'), [{ search: 'x', replace: 'y' }]);
  assert.deepEqual(parseEdit(undefined), []);
});

test('a change applies exactly, then with other spaces or indentation', () => {
  const exact = applyEdit(PAGE, parseEdit(edit(['  const speed = 4;', '  const speed = 6;'])));
  assert.deepEqual(exact.results, [{ ok: true, line: 4 }]);
  assert.match(exact.code, /const speed = 6;/);

  const trailing = applyEdit(PAGE, [{ search: '  const speed = 4;   ', replace: '  const speed = 5;' }]);
  assert.equal(trailing.results[0].ok, true);

  // Written with no indentation: the new lines get the program's indentation.
  const moved = applyEdit(PAGE, [{ search: 'function loop() {\n  move(speed);\n}', replace: 'function loop() {\n  move(speed * 2);\n}' }]);
  assert.equal(moved.results[0].ok, true);
  assert.match(moved.code, /\n  function loop\(\) \{\n    move\(speed \* 2\);\n  \}\n/);
});

test('changes that do not fit are skipped and say why', () => {
  const { code, results } = applyEdit(PAGE + '\n<!-- x --><!-- x -->', [
    { search: 'not in the program', replace: 'y' },
    { search: '<!-- x -->', replace: '' },
    { search: '   ', replace: 'z' },
    { search: '  const speed = 4;', replace: '  const speed = 7;' },
  ]);
  assert.deepEqual(results.map((r) => r.ok || r.why), ['missing', 'many', 'empty', true]);
  assert.match(code, /const speed = 7;/);
});

test('deleting whole lines leaves no blank line', () => {
  const { code } = applyEdit('a\nb\nc', [{ search: 'b', replace: '' }]);
  assert.equal(code, 'a\nc');
});

test('the chat history follows the newest program through whole programs, edits and copies', () => {
  const messages = [
    { role: 'user', text: 'make a game' },
    { role: 'assistant', text: `Here:\n\n\`\`\`html\n${PAGE}\n\`\`\`` },
    { role: 'user', text: 'faster' },
    { role: 'assistant', text: `\`\`\`edit\n${edit(['  const speed = 4;', '  const speed = 8;'], ['nope', 'x'])}\n\`\`\`` },
  ];
  let h = programHistory(messages);
  assert.equal(h.base, 1);
  assert.match(h.current, /const speed = 8;/);
  assert.equal(h.steps.get(1).whole, true);
  const step = h.steps.get(3);
  assert.equal(step.whole, false);
  assert.equal(step.edits[0].title, 'Ball Game');
  assert.deepEqual(failedChanges(step), [{ n: 2, why: 'missing' }]);

  // A message carrying a program copy starts from that copy.
  messages.push({ role: 'user', text: 'report', program: PAGE.replace('speed = 4', 'speed = 1') });
  messages.push({ role: 'assistant', text: `\`\`\`edit\n${edit(['  const speed = 1;', '  const speed = 2;'])}\n\`\`\`` });
  h = programHistory(messages);
  assert.equal(h.base, 4);
  assert.match(h.current, /const speed = 2;/);

  // An edit with no program before it changes nothing.
  const lonely = programHistory([{ role: 'assistant', text: `\`\`\`edit\n${edit(['a', 'b'])}\n\`\`\`` }]);
  assert.equal(lonely.current, '');
  assert.deepEqual(failedChanges(lonely.steps.get(0)), [{ n: 1, why: 'noprogram' }]);
});

test('an unfinished block is not a program yet', () => {
  const h = programHistory([{ role: 'assistant', text: `\`\`\`html\n${PAGE}` }]);
  assert.equal(h.current, '');
  assert.equal(programTitle(PAGE), 'Ball Game');
  assert.equal(programTitle('<p>no title</p>'), '');
});
