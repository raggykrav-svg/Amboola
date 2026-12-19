// Checks how Amboola's ```edit changes are read and applied to the newest program.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEdit, applyEdit, programHistory, failedChanges, programTitle, parseTest, keyName, MOST_STEPS } from '../program.js';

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

test('a program\'s own test steps are read from its ```test block', () => {
  const pick = (steps) => steps.map(({ line, ...s }) => s);
  assert.deepEqual(pick(parseTest([
    '1. type "Sam" in "Your name"',
    '- click "Say hi"',
    'Step 3: see "Hello, Sam"',
    '// a note, not a step',
    'check that the greeting looks friendly',
    'wait 2',
    'wait 300ms',
    'wait 10 seconds',
  ].join('\n'))), [
    { act: 'type', text: 'Sam', into: 'Your name' },
    { act: 'click', text: 'Say hi' },
    { act: 'see', text: 'Hello, Sam' },
    { act: 'wait', ms: 2000 },
    { act: 'wait', ms: 300 },
    { act: 'wait', ms: 3000 },
  ], 'a step the app can\'t read, like a sentence to check, is left out');
  assert.deepEqual(pick(parseTest('press Enter\npress the left arrow\npress Space\nsee change\ndon\'t see "Error"\nsee Score: 1\nclick Start button')), [
    { act: 'press', text: 'Enter', key: 'Enter' },
    { act: 'press', text: 'left arrow', key: 'ArrowLeft' },
    { act: 'press', text: 'Space', key: ' ' },
    { act: 'change' },
    { act: 'notSee', text: 'Error' },
    { act: 'see', text: 'Score: 1' },
    { act: 'click', text: 'Start' },
  ]);
  // One of a set of things that look alike, by its place.
  assert.deepEqual(pick(parseTest('click the first card\nclick square 5\nclick the last tile\ntap cell 10')), [
    { act: 'click', nth: 1, text: '' },
    { act: 'click', nth: 5, text: '' },
    { act: 'click', nth: -1, text: '' },
    { act: 'click', nth: 10, text: '' },
  ]);
  assert.equal(parseTest('click "Go"\n'.repeat(30)).length, MOST_STEPS);
  assert.deepEqual(parseTest(undefined), []);
  // The lesson's placeholder, copied as it is, is no step; and sentences aren't steps either.
  assert.deepEqual(pick(parseTest('click "…"\nsee "..."\nclick "Add"')), [{ act: 'click', text: 'Add' }]);
  assert.deepEqual(pick(parseTest('click square 1 (on a board)\nclick "Start" (to begin)\nsee "Score (1)"')), [{ act: 'click', nth: 1, text: '' }, { act: 'click', text: 'Start' }, { act: 'see', text: 'Score (1)' }]);
  assert.deepEqual(parseTest('1. The calculator must display the number being typed.\n2. The calculator must handle basic arithmetic correctly.'), []);
  // Steps in sentences, the way a small model often writes them.
  assert.deepEqual(pick(parseTest([
    '1. Click "7", "+", "8" and "=", then see "15"',
    '2. Start the game by clicking "Start"',
    '3. The app must have a "Reset" button.',
    '4. The display shows "0"',
  ].join('\n'))), [
    { act: 'click', text: '7' }, { act: 'click', text: '+' }, { act: 'click', text: '8' }, { act: 'click', text: '=' }, { act: 'see', text: '15' },
    { act: 'click', text: 'Start' }, { act: 'see', text: 'Reset' }, { act: 'see', text: '0' },
  ]);
  assert.equal(parseTest('click "1", "2", "3", "4", "5", "6", "7"\n'.repeat(3)).length, MOST_STEPS);
  assert.equal(keyName('the Enter key'), 'Enter');
  assert.equal(keyName('ArrowUp'), 'ArrowUp');
  assert.equal(keyName('up arrow'), 'ArrowUp');
  assert.equal(keyName('W'), 'w');
  assert.equal(keyName('Start'), '', 'a word that is no key is clicked instead');
});

test('the newest program keeps its own test: a fix for the test report keeps it, a new program brings its own', () => {
  const steps = 'click "Go"\nsee "Done"';
  const messages = [
    { role: 'user', text: 'make it' },
    { role: 'assistant', text: `Here:\n\n\`\`\`html\n${PAGE}\n\`\`\`\n\n\`\`\`test\n${steps}\n\`\`\`` },
  ];
  assert.equal(programHistory(messages).test, steps);
  // The fix for the app's test report: the whole program again, without its test.
  messages.push({ role: 'user', kind: 'test', text: '[Automatic test report]' }, { role: 'assistant', text: `\`\`\`html\n${PAGE.replace('4', '5')}\n\`\`\`` });
  assert.equal(programHistory(messages).test, steps);
  // Something new the person asked for: a whole new program, with no test of its own.
  messages.push({ role: 'user', text: 'make a different one' }, { role: 'assistant', text: `\`\`\`html\n${PAGE}\n\`\`\`` });
  assert.equal(programHistory(messages).test, '');
  // A test block later on takes the place of the one before.
  messages.push({ role: 'assistant', text: '```test\nsee "Ball"\n```' });
  assert.equal(programHistory(messages).test, 'see "Ball"');
  // With no program, a test block counts for nothing.
  assert.equal(programHistory([{ role: 'assistant', text: `\`\`\`test\n${steps}\n\`\`\`` }]).test, '');
});
