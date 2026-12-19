// Amboola 2.1 and 4.4 going back when they write the same thing over and over
// (open/repeats.js), and not when a program rightly repeats a few lines.
import test from 'node:test';
import assert from 'node:assert/strict';
import { repeatAt, repeatWatch, noRepeats, rewindSampling, periodOf, openFence, pastProgram, SPAN, SAME_LINES, MOST_REWINDS } from '../open/repeats.js';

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
  assert.equal(repeatAt('a'.repeat(5000)), -1, 'no lines');
  assert.equal(repeatAt('short\ntext\n'), -1);
  const watch = repeatWatch(48);
  assert.equal(watch('a'), -1);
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
