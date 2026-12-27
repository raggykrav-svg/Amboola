import test from 'node:test';
import assert from 'node:assert/strict';
import { AUTO_MODELS, AUTO_LEVELS, PICK_SCHEMA, pickInput, quickPick, guessPick, pickPrompt, readPick } from '../auto.js';

const one = (text, mode = 'chat') => pickInput([{ role: 'user', content: text }], mode);

test('a hello, a thank-you or a goodbye is picked at once: Amboola 2.1 Fast', () => {
  for (const t of ['hi', 'Hey Amboola, how are you?', 'good morning!', 'thanks!!', 'thank you so much amboola', 'ok thanks', 'bye', 'see you later', 'lol', 'whats up']) {
    assert.deepEqual({ ...quickPick(one(t)), why: '' }, { model: '2.1', level: 'fast', why: '' }, t);
  }
  for (const t of ['ok', 'yes', 'do it', 'hi, can you build me a racing game?', 'thanks, now add enemies', 'hello hello hello hello hello hello hello hello hello', '😂']) {
    assert.equal(quickPick(one(t)), null, t);
  }
});

test('asking to see a real picture is picked at once: 2.1 Fast, while the app finds the pictures', () => {
  for (const t of ['show me a picture of a tiger', 'Can I see photos of the Eiffel Tower?', 'what does a narwhal look like?']) {
    assert.deepEqual(quickPick(one(t)), { model: '2.1', level: 'fast', why: 'a picture from the web' }, t);
  }
  assert.equal(quickPick(one('show me a picture of a tiger', 'coding')), null);
  assert.equal(quickPick(one('draw me a picture of a cat')), null);
  assert.deepEqual(guessPick(one('draw me a picture of a cat')), { model: '4.4', level: 'medium', why: 'a picture' });
});

test('the picker reads the newest message, the one before and the end of the last reply, without code', () => {
  const input = pickInput([
    { role: 'user', content: 'build a game' },
    { role: 'assistant', content: 'Here it is:\n```html\n<!DOCTYPE html>\n<p>a</p>\n```\nWant enemies next?' },
    { role: 'user', content: 'yes\n\n```html\n<p>1</p>\n<p>2</p>\n<p>3</p>\n```' },
  ], 'coding');
  assert.equal(input.mode, 'coding');
  assert.equal(input.text, 'yes\n\n[a code block of 3 lines]');
  assert.equal(input.before, 'build a game');
  assert.equal(input.reply, 'Here it is:\n[a code block of 2 lines]\nWant enemies next?');
  assert.equal(input.program, true);
  const first = one('x'.repeat(5000));
  assert.equal(first.before, '');
  assert.equal(first.reply, '');
  assert.equal(first.program, false);
  assert.equal(first.chars, 5000);
  assert.match(first.text, /… \[3,000 more characters\]$/);
});

test('without the quick AI, the words of the message decide', () => {
  const g = (text, mode, program) => {
    const p = guessPick({ ...one(text, mode), program: Boolean(program) });
    return `${p.model} ${p.level}`;
  };
  assert.equal(g('Make me a racing game with cars', 'coding'), '4.4 high');
  assert.equal(g('make the car faster', 'coding', true), '4.4 medium');
  assert.equal(guessPick({ ...one('what does const mean?', 'coding'), program: true }).why, 'a coding question');
  assert.equal(g('what is the capital of France?'), '2.1 fast');
  assert.equal(g('Prove that there are infinitely many primes'), '4.4 high');
  assert.equal(g('draw me a red car'), '4.4 medium');
  assert.equal(g('Help me plan my week'), '4.4 medium');
  assert.equal(g('word '.repeat(400)), '4.4 high');
  assert.equal(g('hi'), '2.1 fast');
});

test('Auto never picks MEGAcode', () => {
  const words = ['make', 'a', 'huge', 'realistic', 'game', 'megacode', 'prove', 'hi', 'draw', 'what is', 'thanks', 'app', '?'];
  for (let i = 0; i < 300; i++) {
    const text = Array.from({ length: 1 + (i % 9) }, (_, k) => words[(i * 7 + k * 3) % words.length]).join(' ');
    for (const mode of ['chat', 'coding']) {
      const p = guessPick(one(text, mode));
      // 4.5 only from the words of a realistic 3D game (quickPick), never from the quick AI.
      assert.ok([...AUTO_MODELS, '4.5'].includes(p.model) && AUTO_LEVELS.includes(p.level), text);
    }
  }
  assert.deepEqual(PICK_SCHEMA.properties.level.enum, ['fast', 'medium', 'high']);
  assert.deepEqual(PICK_SCHEMA.properties.model.enum, ['2.1', '4.4']);
  assert.equal(PICK_SCHEMA.additionalProperties, false);
});

test('the quick AI gets the message, the mode and what came before', () => {
  const first = pickPrompt(one('Explain black holes'));
  assert.match(first, /Mode: Chat/);
  assert.match(first, /Earlier in this chat: nothing\. This is the first message\./);
  assert.match(first, /<message>\nExplain black holes\n<\/message>$/);
  const later = pickPrompt(pickInput([
    { role: 'user', content: 'build a game' },
    { role: 'assistant', content: '```html\n<!DOCTYPE html>\n```\nWant enemies?' },
    { role: 'user', content: 'yes' },
  ], 'coding'));
  assert.match(later, /Mode: Coding/);
  assert.match(later, /The person's previous message: "build a game"/);
  assert.match(later, /The end of Amboola's last reply: "\[a code block of 1 lines\]\nWant enemies\?"/);
  assert.match(later, /Amboola has already written a program in this chat\./);
});

test('only a real pick is accepted from the quick AI', () => {
  assert.deepEqual(readPick('{"model":"4.4","level":"high","why":"a whole new game."}'), { model: '4.4', level: 'high', why: 'a whole new game' });
  assert.deepEqual(readPick('Sure: {"model": "2.1", "level": "Fast", "why": "a hello"} done'), { model: '2.1', level: 'fast', why: 'a hello' });
  assert.deepEqual(readPick({ model: '2.1', level: 'medium', why: '<b>x</b>\n' + 'y'.repeat(99) }).why.length, 60);
  assert.doesNotMatch(readPick({ model: '2.1', level: 'medium', why: '<b>x</b>' }).why, /[<>]/);
  for (const bad of ['{"model":"4.4","level":"megacode"}', '{"model":"9.9","level":"high"}', 'nope', '', null, 42, '{"model":"4.4"']) {
    assert.equal(readPick(bad), null, String(bad));
  }
});

test('a spoken message leans toward Fast, but a hard one still gets High', () => {
  const spoken = (text) => pickInput([{ role: 'user', content: text }], 'chat', { voice: true });
  assert.equal(spoken('Help me plan my week').voice, true);
  assert.equal(one('Help me plan my week').voice, false);
  assert.equal(pickInput([{ role: 'user', content: 'hi' }], 'chat', { voice: 'yes' }).voice, false);
  assert.deepEqual(guessPick(spoken('Help me plan my week')), { model: '4.4', level: 'fast', why: 'a spoken question' });
  assert.deepEqual(guessPick(one('Help me plan my week')), { model: '4.4', level: 'medium', why: 'an everyday question' });
  assert.equal(guessPick(spoken('Prove that there are infinitely many primes')).level, 'high');
  assert.equal(guessPick(spoken('what is the capital of France')).model, '2.1');
  const prompt = pickPrompt(spoken('Help me plan my week'));
  assert.match(prompt, /Mode: Chat\nSpoken: yes, with the voice assistant/);
  assert.match(prompt, /pick "fast" whenever it will still give a good answer/);
  assert.doesNotMatch(pickPrompt(one('Help me plan my week')), /Spoken|voice assistant/);
});

test('a realistic 3D game in Coding mode is picked at once: Amboola 4.5, and so is a change to one', () => {
  const coding = (text, before = []) => quickPick(pickInput([...before, { role: 'user', content: text }], 'coding'));
  for (const ask of ['make a realistic 3d racing game', 'make a 3D game where you fly a plane through rings', 'can you make a racing game in 3D', 'build a realistic driving game in a city at night', 'make an open world game']) {
    assert.deepEqual(coding(ask), { model: '4.5', level: 'medium', why: 'a realistic 3D game' }, ask);
  }
  // Not a 3D game, or not Coding mode: the usual picks.
  assert.equal(coding('make a racing game'), null);
  assert.equal(coding('what is 3d printing?'), null);
  assert.equal(quickPick(pickInput([{ role: 'user', content: 'make a realistic 3d racing game' }], 'chat')), null);
  // A change to a game made with Amboola's 3D kit goes to 4.5 too, which knows the kit.
  const kitGame = [{ role: 'user', content: 'make a car game' }, { role: 'assistant', content: "Here it is.\n```html\n<script type=\"module\">import { Game } from 'amboola3d';</script>\n```" }];
  assert.deepEqual(coding('make the car faster', kitGame), { model: '4.5', level: 'medium', why: 'a change to the 3D game' });
  const plainGame = [{ role: 'user', content: 'make a car game' }, { role: 'assistant', content: '```html\n<canvas></canvas>\n```' }];
  assert.equal(coding('make the car faster', plainGame), null);
  // The quick AI never picks 4.5: only these words do (and the app picks 4.4 while 4.5 isn't on the device).
  assert.ok(!AUTO_MODELS.includes('4.5'));
});
