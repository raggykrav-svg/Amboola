// Carrying on after the app was closed (resume.js, app.js): what's marked unfinished when the
// chats load, which chat opens, and how the rest of an answer joins on to what was there.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { RESUME_NOTE, RESUME_EMPTY, joinOn, markUnfinished, unfinished, chatToOpen } from '../resume.js';

const HOUR = 60 * 60 * 1000;
const chat = (id, messages, updatedAt = 1) => ({ id, messages, updatedAt });
const ask = (text) => ({ role: 'user', text });

test('a reply that was being written carries on when it is the last one; earlier ones count as stopped', () => {
  const going = { role: 'assistant', text: 'Half an ans', status: 'streaming' };
  const thinking = { role: 'assistant', text: '', status: 'thinking' };
  const old = { role: 'assistant', text: 'Old', status: 'streaming' };
  const done = { role: 'assistant', text: 'Done.', status: 'done' };
  const stopped = { role: 'assistant', text: 'Stop', status: 'stopped' };
  const chats = [
    chat('a', [ask('Hi'), going]),
    chat('b', [ask('Hi'), thinking]),
    chat('c', [ask('Hi'), old, ask('And?'), done]),
    chat('d', [ask('Hi'), stopped]),
  ];
  markUnfinished(chats);
  assert.equal(going.status, 'interrupted');
  assert.equal(going.text, 'Half an ans', 'what it wrote is kept');
  assert.equal(thinking.status, 'interrupted');
  assert.equal(old.status, 'stopped');
  assert.equal(done.status, 'done');
  assert.equal(stopped.status, 'stopped', 'one the person stopped stays stopped');
  assert.deepEqual(chats.map(unfinished), [true, true, false, false]);
});

test('a test that hadn\'t finished runs when the app opens, if it is for the last reply', () => {
  const waiting = { role: 'assistant', text: '```html\n<p>1</p>\n```', status: 'done', test: { state: 'waiting', title: 'One' } };
  const running = { role: 'assistant', text: '```html\n<p>2</p>\n```', status: 'done', test: { state: 'running', title: 'Two' } };
  const earlier = { role: 'assistant', text: '```html\n<p>3</p>\n```', status: 'done', test: { state: 'running' } };
  const passed = { role: 'assistant', text: '```html\n<p>4</p>\n```', status: 'done', test: { state: 'passed' } };
  const chats = [chat('a', [ask('Make'), waiting]), chat('b', [ask('Make'), running]), chat('c', [ask('Make'), earlier, ask('More'), passed])];
  markUnfinished(chats);
  assert.equal(waiting.test.state, 'interrupted');
  assert.equal(waiting.test.title, 'One');
  assert.equal(running.test.state, 'interrupted');
  assert.equal(earlier.test, undefined, 'an earlier one is dropped, as before');
  assert.equal(passed.test.state, 'passed');
  assert.deepEqual(chats.map(unfinished), [true, true, false]);
});

test('the chat that carries on opens with the app; otherwise the one that was open, if it closed less than an hour ago', () => {
  const quiet = chat('quiet', [ask('Hi'), { role: 'assistant', text: 'Hello', status: 'done' }], 5);
  const older = chat('older', [ask('Hi'), { role: 'assistant', text: 'He', status: 'interrupted' }], 2);
  const newer = chat('newer', [ask('Hi'), { role: 'assistant', text: 'Wo', status: 'done', test: { state: 'interrupted' } }], 3);
  assert.equal(chatToOpen([quiet, older, newer], { was: 'quiet', away: 1000 }), 'newer', 'the newest one that carries on');
  assert.equal(chatToOpen([quiet], { was: 'quiet', away: HOUR - 1 }), 'quiet');
  assert.equal(chatToOpen([quiet], { was: 'quiet', away: HOUR + 1 }), null, 'a new chat after an hour');
  assert.equal(chatToOpen([quiet], { was: 'gone', away: 1000 }), null, 'a chat that was deleted');
  assert.equal(chatToOpen([quiet], { was: '', away: 1000 }), null, 'a new chat was open');
  assert.equal(chatToOpen([], {}), null);
});

test('the rest of an answer joins on to what was there, and an end Claude writes again shows once', () => {
  assert.equal(joinOn('The sky is ', 'blue.'), 'The sky is blue.');
  assert.equal(joinOn('Step 1: open the box. Step 2: take', 'Step 2: take out the toy.'), 'Step 1: open the box. Step 2: take out the toy.');
  assert.equal(joinOn('<div id="score">', '<div id="score">0</div>'), '<div id="score">0</div>');
  // A short overlap (under 12 characters) can be real, so it's kept.
  assert.equal(joinOn('I said no', ' no again'), 'I said no no again');
  assert.equal(joinOn('', 'Hello'), 'Hello');
  assert.equal(joinOn('Hello', ''), 'Hello');
});

test('the note Claude reads starts like the app\'s other automatic messages, so the server counts it as 1 message', () => {
  const server = fs.readFileSync(new URL('../server.js', import.meta.url), 'utf8');
  const re = new RegExp(server.match(/const REPORT_RE = \/(.+)\/;/)[1]);
  for (const note of [RESUME_NOTE, RESUME_EMPTY]) {
    assert.match(note, re);
    assert.match(note, /not typed by the person/);
  }
});

test('the app saves the chat while Amboola writes, and when it is hidden or closed', () => {
  const app = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  assert.match(app, /function paintSoon\(chat\) \{\n {2}saveSoon\(\);/, 'each change to a reply saves it soon');
  assert.match(app, /addEventListener\('pagehide', saveNow\)/);
  assert.match(app, /visibilitychange', \(\) => \{ if \(document\.hidden\) saveNow\(\); \}/);
  assert.match(app, /markUnfinished\(chats\)/);
  assert.match(app, /resumeAll\(away\)/);
});
