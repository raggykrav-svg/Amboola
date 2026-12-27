// Amboola 2.1, 4.4 and 4.5 going back when they write the same thing over and over
// (open/repeats.js), and not when a program rightly repeats a few lines.
import test from 'node:test';
import assert from 'node:assert/strict';
import { repeatAt, repeatWatch, noRepeats, rewindSampling, periodOf, openFence, pastProgram, testRunsOn, answerGuard, SPAN, SAME_LINES, RUN, RUN_TIMES, WORDY_LINE, MOST_REWINDS, MOST_TEST_LINES } from '../open/repeats.js';

const fn = (name, lines) => `        function ${name}() {\n${lines.map((l) => `            ${l};`).join('\n')}\n        }\n\n`;
const CLICK = fn('handleCellClick', ['const cell = event.target', 'const index = Number(cell.dataset.index)', 'if (board[index] || !playing) return', 'board[index] = player', 'cell.textContent = player', 'checkWinner()', "player = player === 'X' ? 'O' : 'X'", 'status.textContent = `Player ${player}`']);
const WINNER = fn('checkWinner', ['for (const [a, b, c] of lines) {', '  if (board[a] && board[a] === board[b] && board[a] === board[c]) {', '    status.textContent = `${board[a]} wins!`', '    playing = false', '  }', '}', "if (!board.includes('')) status.textContent = 'A draw!'"]);
const RESTART = fn('restart', ["board = Array(9).fill('')", 'playing = true', "player = 'X'", "cells.forEach((c) => { c.textContent = ''; })", "status.textContent = 'Player X'"]);
const START = 'A tic-tac-toe game for two players.\n\n```html\n<!DOCTYPE html>\n<html>\n<body>\n    <script>\n';

// Where the watch first says to go back, as the text is written a few letters at a time.
function firstBack(text, step = 5) {
  const watch = repeatWatch();
  for (let n = step; n <= text.length + step; n += step) {
    const back = watch(text.slice(0, n));
    if (back >= 0) return { at: Math.min(n, text.length), back };
  }
  return null;
}

test('copying functions it already wrote: back to the end of the line where the copying started', () => {
  const good = START + CLICK + WINNER + RESTART;
  const looping = good + CLICK + WINNER + RESTART + CLICK;
  const found = firstBack(looping);
  assert.ok(found, 'it goes back');
  assert.equal(looping.slice(0, found.back), good.trimEnd(), 'it keeps everything up to the copy, ending at the end of a line');
  // SPAN letters once spaces in a row count as one (these lines are deeply indented).
  assert.ok(found.at - good.length <= SPAN * 1.6, `it notices soon after the copy starts (${found.at - good.length} letters in)`);
  assert.equal(firstBack(good), null, 'a program written once is fine');
});

test('a numbered list of the same step after a finished program ends the answer at its first copy', () => {
  const program = `${START}${CLICK}${WINNER}${RESTART}    </script>\n</body>\n</html>\n\`\`\`\n\n### How to use it:\n1.  **Click a square** to play.\n\n### Test Steps:\n1.  **Click "Add"** in the input box.\n2.  **Type "Buy milk"** in the input box.\n`;
  const looping = program + Array.from({ length: 90 }, (_, k) => `${k + 3}.${k + 3 < 10 ? '  ' : ' '}**Click "Add"** again.\n`).join('');
  const found = firstBack(looping);
  assert.ok(found, 'numbers that count up still copy');
  assert.equal(looping.slice(0, found.back), `${program}3.  **Click "Add"** again.`);
  assert.equal(pastProgram(looping.slice(0, found.back)), true, 'after a finished program: the answer ends there');
  assert.equal(pastProgram(START + CLICK), false, 'inside the program: it goes back and writes on');
  assert.equal(openFence(START + CLICK), 'html');
  assert.equal(openFence(program), null);
});

test('a few lines that two parts of a program share are fine, like 4.4\'s win and draw', () => {
  const shared = ['gameActive = false', "document.querySelector('.board').style.opacity = '0.5'", "document.querySelector('.board').style.pointerEvents = 'none'", 'return'];
  const code = START + fn('checkForWinner', ['if (roundWon) {', '    status.innerText = `Player ${currentPlayer} has won!`', ...shared.map((l) => `    ${l}`), '}', "if (!board.includes('')) {", '    status.innerText = "It\'s a draw!"', ...shared.map((l) => `    ${l}`), '}', 'currentPlayer = currentPlayer === "X" ? "O" : "X"']) + RESTART;
  assert.equal(firstBack(code), null);
});

test('lines over and over are fine for a board, and too many of them is copying', () => {
  const square = '            <div class="cell"></div>\n';
  assert.equal(firstBack(`${START}        <div class="board">\n${square.repeat(81)}        </div>\n`), null, 'a 9 by 9 board');
  const card = '        <div class="card">\n            <div class="front">?</div>\n            <div class="back"></div>\n        </div>\n';
  assert.equal(firstBack(`${START}${card.repeat(24)}`), null, 'a memory game of 24 cards');
  const endless = `${START}        <div class="board">\n${square.repeat(400)}`;
  const found = firstBack(endless);
  assert.ok(found && found.at <= START.length + 30 + SAME_LINES + SPAN, 'it goes back once the same lines run past SAME_LINES');
  assert.equal(endless.slice(0, found.back), `${START}        <div class="board">\n${square}`.trimEnd(), 'it keeps the first of them');
  assert.equal(periodOf('abcabcab'), 3);
  assert.equal(periodOf('abcd'), 4);
});

test('short text, few lines or no words never count', () => {
  assert.equal(repeatAt('x\n'.repeat(400)), -1, 'no words');
  assert.equal(repeatAt('a'.repeat(RUN - 1)), -1, 'a short line');
  assert.equal(repeatAt('short\ntext\n'), -1);
  const watch = repeatWatch(48);
  assert.equal(watch('a'), -1);
});

test('a line that never ends, the same few letters over and over, goes back to the line before', () => {
  // 4.4 wrote a typing test's time as 0.000… for 3,000 zeros (a number counts as one letter
  // when it compares lines, so only this finds it), and its indents once grew for ever.
  const stats = `${START}        <div class="stats">\n`;
  const zeros = `${stats}            <span id="time">0.${'0'.repeat(3000)}`;
  const found = firstBack(zeros);
  assert.ok(found && found.at <= stats.length + 30 + RUN + 48, `it notices soon (${found?.at - stats.length} letters in)`);
  assert.equal(zeros.slice(0, found.back), stats.trimEnd(), 'back to the end of the line before');
  const spaces = `${START}        function tick() {\n${' '.repeat(3000)}`;
  assert.equal(spaces.slice(0, repeatAt(spaces)), `${START}        function tick() {`);
  assert.equal(repeatAt(`${START}        const cells = [${'0, '.repeat(400)}`), START.trimEnd().length, 'a few letters, not only one');
  assert.equal(repeatAt('a'.repeat(5000)), 0, 'on the first line: back to the start');
  // Lines that are fine: a long rule in a comment, a board's row, a board's squares on one
  // line (fewer than RUN_TIMES), and a long line that changes.
  assert.equal(repeatAt(`${START}        // ${'='.repeat(120)}\n        let score = 0;\n`), -1);
  assert.equal(repeatAt(`${START}        const row = [${'0, '.repeat(60)}0];\n`), -1);
  const square = '<div class="cell" style="width:60px;height:60px;border:1px solid #000"></div>';
  assert.equal(repeatAt(`${START}<div class="board">${square.repeat(24)}`), -1, '24 squares on one line');
  assert.ok(repeatAt(`${START}<div class="board">${square.repeat(RUN_TIMES)}`) >= 0, `${RUN_TIMES} of them is a line that never ends`);
  assert.equal(repeatAt(`${START}        const path = '${Array.from({ length: 200 }, (_, k) => `L${k} ${k % 7}`).join(' ')}`), -1);
});

test('a long line of a few words over and over in any order goes back to the line before', () => {
  // 4.5 filled a typing test's list of words with "cereb", "cereb", "cerebr", "cerebri"… and
  // "crust", "crust", "crystal"… for 20 minutes: never the same letters twice in a row.
  let k = 7;
  const dice = () => { k = (k * 1103515245 + 12345) % 2147483648; return k / 2147483648; };
  const head = `${START}        const words = [\n`;
  const stems = ['cere', 'cereb', 'cerebr', 'cerebri', 'crust', 'crusty', 'crush', 'crash', 'crass', 'crystal'];
  const list = Array.from({ length: 400 }, () => `"${stems[Math.floor(dice() * stems.length)]}"`).join(', ');
  const stuck = `${head}            "algorithm", "beautiful", ${list}`;
  const found = firstBack(stuck);
  assert.ok(found, 'it notices');
  assert.ok(found.at - head.length <= WORDY_LINE + 100, `soon after ${WORDY_LINE} letters (${found.at - head.length} in)`);
  assert.equal(stuck.slice(0, found.back), head.trimEnd(), 'back to the end of the line before');
  // Fine: a long list of different words, a long sentence, the same stuck list but shorter,
  // and a board's 64 squares on one line, each the same but for its number.
  const syll = ['ba', 'ce', 'di', 'fo', 'gu', 'ha', 'ji', 'ko', 'lu', 'me', 'no', 'pa', 'ri', 'su', 'te', 'vo'];
  const bank = Array.from({ length: 400 }, (_, n) => `"${syll[n % 16]}${syll[Math.floor(n / 16) % 16]}${syll[(n * 7) % 16]}"`).join(', ');
  assert.equal(repeatAt(`${head}            ${bank}`), -1, 'different words');
  const nouns = Array.from({ length: 300 }, (_, n) => `${syll[n % 16]}${syll[(n * 5 + 3) % 16]}${syll[Math.floor(n / 16) % 16]}`);
  const sentence = nouns.map((w, n) => (n % 3 ? w : `the ${w} of`)).join(' and ');
  assert.equal(repeatAt(`Here it is. ${sentence}`), -1, 'a long sentence');
  assert.equal(repeatAt(`${head}            ${list.slice(0, WORDY_LINE - 100)}`), -1, 'shorter than WORDY_LINE');
  const board = Array.from({ length: 64 }, (_, n) => `<div class="cell" id="c${n}" data-row="${Math.floor(n / 8)}"></div>`).join('');
  assert.equal(repeatAt(`${START}<div class="board">${board}`), -1, '64 squares on one line');
});

test('after going back it writes on with more chance, and it can\'t copy what it wrote in this answer', () => {
  const s = rewindSampling({ temperature: 0.3, top_p: 0.9, top_k: 20, repetition_penalty: 1 });
  assert.deepEqual(s, { temperature: 0.7, top_p: 0.95, top_k: 20, repetition_penalty: 1 });
  assert.equal(rewindSampling({ temperature: 0.9 }).temperature, 0.9, 'never less chance than before');
  assert.equal(MOST_REWINDS, 2);

  // input_ids: the question (1 to 6), then the answer (from index 6). Rule: no 3 tokens in a row twice.
  const banned = (ids, rule = noRepeats(6, 3)) => {
    const logits = [{ data: new Float32Array(40) }];
    rule([ids.map(BigInt)], logits);
    return [...logits[0].data.keys()].filter((i) => logits[0].data[i] === -Infinity);
  };
  const question = [1, 2, 3, 4, 5, 6];
  assert.deepEqual(banned([...question, 20, 21, 22, 23, 20, 21]), [22], '20 21 22 was already written');
  assert.deepEqual(banned([...question, 20, 21, 22, 23, 21, 23]), [], 'nothing to copy yet');
  assert.deepEqual(banned([...question, 30, 1, 2]), [], 'copying the question (the program it was sent) is fine');
  // As generate() calls it: the same rule, with one more token each time.
  const rule = noRepeats(6, 3);
  const answer = [20, 21, 22, 23, 20, 21];
  const seen = answer.map((_, i) => banned([...question, ...answer.slice(0, i + 1)], rule));
  assert.deepEqual(seen, [[], [], [], [], [], [22]]);
});

test('a test block that runs on is closed after its first lines, so the answer goes on to the program', () => {
  const start = 'A cookie clicker.\n\n```test\nclick "Start"\nclick "Cookie"\n';
  const prices = Array.from({ length: 40 }, (_, i) => `click "Buy"\nsee "Cookie price: $${(i * 37) % 500}"\n`).join('');
  assert.equal(MOST_TEST_LINES, 12);
  assert.equal(testRunsOn(start), -1, 'a short test is fine');
  const long = start + prices;
  const at = testRunsOn(long);
  assert.ok(at > start.length);
  const kept = long.slice(0, at);
  assert.equal(kept.split('\n').filter((l) => l && !l.startsWith('```') && l !== 'A cookie clicker.').length, MOST_TEST_LINES);
  assert.equal(openFence(`${kept}\`\`\`\n`), null, 'closed there');
  assert.equal(testRunsOn(`${kept}\`\`\`\n`), -1);
  // Its newest line counts once it's finished, blank lines don't count, and other blocks never.
  const eight = `${start}${'see "1"\n\n'.repeat(MOST_TEST_LINES - 2)}`;
  assert.equal(testRunsOn(eight), -1);
  assert.equal(testRunsOn(`${eight}see "2`), -1);
  assert.equal(testRunsOn(`${eight}see "2"\n`), eight.length);
  assert.equal(testRunsOn(`\`\`\`html\n${'<p>hi</p>\n'.repeat(50)}`), -1);
  assert.equal(testRunsOn(`${start}see "1"\n\`\`\`\n\`\`\`html\n${'<p>hi</p>\n'.repeat(50)}`), -1);
});

// An answer written a few letters at a time through the guard, as the worker does: where it
// first stops (or null).
function feed(guard, text, from = 0, step = 5) {
  for (let n = from + step; n < text.length + step; n += step) {
    const upto = Math.min(n, text.length);
    if (guard.see(text.slice(0, upto), text.slice(Math.max(from, upto - step), upto))) return upto;
  }
  return null;
}

test('the guard over a whole answer: test steps that run on, test steps with no program, copying', () => {
  const usual = { temperature: 0.3, top_p: 0.9 };
  // A test block that runs on: closed after its first lines, and on as usual.
  let guard = answerGuard(usual);
  const steps = `A cookie clicker.\n\n\`\`\`test\nclick "Start"\nclick "Cookie"\n${Array.from({ length: 30 }, (_, i) => `click "Buy"\nsee "Cookie price: $${(i * 37) % 500}"\n`).join('')}`;
  const stopped = feed(guard, steps);
  assert.ok(stopped, 'it stops');
  let go = guard.after(steps.slice(0, stopped), { ended: false, room: 3000, answerFrom: 100 });
  assert.equal(go.why, 'test');
  assert.equal(go.done, false);
  assert.match(go.text, /see "Cookie price: \$\d+"\n```\n$/);
  assert.equal(openFence(go.text), null);
  assert.equal(guard.closed, true);
  assert.deepEqual([guard.sampling, guard.rules], [usual, null]);
  // Then it ends with no program: its block is opened for it, once.
  go = guard.after(go.text, { ended: true, room: 3000 });
  assert.equal(go.why, 'program');
  assert.match(go.text, /```\n\n```html\n$/);
  assert.equal(guard.opened, true);
  assert.equal(guard.after(`${go.text}<p>hi</p>\n\`\`\`\n`, { ended: true, room: 3000 }), null, 'a program now: done');
  // Not when it was cut short, or the room is nearly gone, or it wrote a program or other code.
  const testOnly = 'A page.\n\n```test\nclick "Go"\nsee "Hi"\n```\n';
  assert.equal(answerGuard(usual).after(testOnly, { ended: false, room: 3000 }), null);
  assert.equal(answerGuard(usual).after(testOnly, { ended: true, room: 100 }), null);
  assert.equal(answerGuard(usual).after(`${testOnly}\`\`\`html\n<p>hi</p>\n\`\`\`\n`, { ended: true, room: 3000 }), null);
  assert.equal(answerGuard(usual).after(`${testOnly}\`\`\`python\nprint(1)\n\`\`\`\n`, { ended: true, room: 3000 }), null);
  assert.equal(answerGuard(usual).after('What is a variable? A name for a value.', { ended: true, room: 3000 }), null);
  assert.equal(answerGuard(usual).after(testOnly, { ended: true, room: 3000 }).why, 'program');

  // Copying in its test steps: the block ends there, with no going back used up.
  guard = answerGuard(usual);
  guard.closed = true; // (so it isn't the number of lines that ends it)
  const looping = `A to-do list.\n\n\`\`\`test\n${Array.from({ length: 60 }, (_, k) => `type "Task ${k}" in "New task" and click the "Add" button\n`).join('')}`;
  const at = feed(guard, looping);
  assert.ok(at, 'it notices the copying');
  go = guard.after(looping.slice(0, at), { ended: false, room: 3000, answerFrom: 100 });
  assert.equal(go.why, 'test');
  assert.match(go.text, /```test\ntype "Task 0" in "New task" and click the "Add" button\n```\n$/);
  assert.equal(guard.rewinds, 0);
  assert.deepEqual([guard.sampling, guard.rules], [usual, null]);

  // Copying in the words before: back, with more chance and the no-copy rule, until a test block ends.
  guard = answerGuard(usual);
  const words = `Here is the plan.\n${'The game has a board of nine squares.\nThe two players take turns.\n'.repeat(30)}`;
  const at2 = feed(guard, words);
  assert.ok(at2, 'it notices the copying');
  go = guard.after(words.slice(0, at2), { ended: false, room: 3000, answerFrom: 100 });
  assert.equal(go.why, 'copying');
  assert.equal(go.text, 'Here is the plan.\nThe game has a board of nine squares.\nThe two players take turns.');
  assert.equal(guard.rewinds, 1);
  assert.equal(guard.sampling.temperature, 0.7);
  assert.equal(guard.rules.length, 1);
  const closing = `${go.text}\n\n\`\`\`test\nclick square 1\nsee "X"\n\`\`\`\n`;
  const end = closing.lastIndexOf('```') + 3;
  assert.equal(feed(guard, closing, go.text.length, 1), end, 'the test block ends: it stops there');
  go = guard.after(closing.slice(0, end), { ended: false, room: 2000 });
  assert.equal(go.why, 'calm');
  assert.deepEqual([guard.sampling, guard.rules], [usual, null], 'and writes the program as usual');

  // Copying in a program: back, then stuck after MOST_REWINDS, and after a finished program it just ends.
  guard = answerGuard(usual);
  const program = START + CLICK + WINNER + RESTART;
  for (let i = 0; i <= MOST_REWINDS; i += 1) {
    const again = program + CLICK + WINNER + RESTART + CLICK;
    assert.ok(feed(guard, again, program.length - 200), `copy ${i + 1} noticed`);
    go = guard.after(again, { ended: false, room: 3000, answerFrom: 100 });
    assert.equal(go.why, 'copying');
    assert.equal(go.done, i === MOST_REWINDS);
  }
  assert.equal(guard.stuck, true);
  assert.equal(guard.rewinds, MOST_REWINDS);
});

test('a program right after test steps that weren\'t closed counts as the program', () => {
  assert.equal(openFence('```test\nclick "Go"\n```html\n<p>'), 'html');
  assert.equal(openFence('```test\nclick "Go"\n```html\n<p>hi</p>\n```\n'), null);
  assert.equal(pastProgram('```test\nclick "Go"\n```html\n<p>hi</p>\n```\nDone.'), true);
  assert.equal(openFence('```md\n```html\n<p>'), 'md', 'in other blocks a fence with a language is part of the block');
  assert.equal(testRunsOn(`\`\`\`test\nclick "Go"\n\`\`\`html\n${'<p>hi</p>\n'.repeat(40)}`), -1);
});
