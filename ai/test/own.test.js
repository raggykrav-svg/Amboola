// Amboola's own models, Amboola 1.3 and 1.5 (own/): the words they know, their
// memory, what they read before answering, the game kit MEGAcode builds games with,
// and the models themselves.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { Tokenizer, ID, SPECIAL } from '../own/tokenizer.js';
import { Memory, mathFact, queryFor, talkKeys, talkAnswer } from '../own/memory.js';
import { buildPrompt, fixSelf, samplingFor, readyAnswer, CTX, MAX_NEW } from '../own/prompt.js';
import { Model, pick, CHUNK } from '../own/engine.js';
import { writeAnswer, warmUp, newSpeed, endInTime, endsSentence, fastReading, FAST_MS, MIN_READ, READ_SHARE, ANSWER_TOKENS } from '../own/answer.js';
import { GAMES, GAME_IDS, COLORS, gameFromWords, readPlan, fixPlan, planFor, planBlock, describePlan, changeSentence, buildGame, howToPlay } from '../own/kit.js';
import { FILES } from '../own/files.js';
import CONFIG from '../config.js';

const models = new URL('../own/models/', import.meta.url);
const tok = new Tokenizer(JSON.parse(fs.readFileSync(new URL('vocab.json', models), 'utf8')));
const memoryFile = new URL('memory.json.gz', models);
const memory = fs.existsSync(memoryFile) ? new Memory(JSON.parse(zlib.gunzipSync(fs.readFileSync(memoryFile)).toString('utf8'))) : null;

test('the app lists Amboola 1.3 and 1.5 as its own models, on the device', () => {
  const own = CONFIG.models.filter((m) => m.own).map((m) => m.id);
  assert.deepEqual(own, ['1.3', '1.5']);
  assert.deepEqual(Object.keys(FILES), own);
  for (const m of CONFIG.models.filter((x) => x.own)) {
    assert.ok(m.size > 0 && m.blurb && m.levelBlurbs.megacode, m.id);
  }
});

test('the words: any text goes in and comes back out the same', () => {
  for (const text of ['Hi Amboola! What is 12 × 7?', 'function add(a, b) {\n  return a + b;\n}', 'Café, naïve, 日本語 and 🚗💨', '   spaces   and\ttabs\n\n']) {
    assert.equal(tok.decode(tok.encode(text)), text);
  }
  assert.equal(SPECIAL.length, 12);
  assert.equal(ID.end, 2);
  // Special tokens are never made from ordinary text.
  assert.ok(!tok.encode('<|end|> <|user|>').some((id) => id < SPECIAL.length));
});

test('the words stream out whole, even when a letter takes several tokens', () => {
  const ids = tok.encode('Snow ❄️ and fire 🔥!');
  const s = tok.streamer();
  let text = '';
  for (const id of ids) text += s.push(id);
  text += s.end();
  assert.equal(text, 'Snow ❄️ and fire 🔥!');
});

test('sums are worked out before the model answers', () => {
  assert.match(mathFact('what is 12 times 7'), /= 84$/);
  assert.match(mathFact('what is 100 divided by 8?'), /= 12\.5$/);
  assert.match(mathFact('5 / 0'), /divide by zero/);
  assert.equal(mathFact('I have 3 cats and 2 dogs, which is better for a long trip to the mountains?'), '');
});

test('memory search finds the right article or lesson', { skip: !memory && 'own/models/memory.json.gz is not built yet' }, () => {
  const title = (q, code = false) => memory.search(queryFor([q]), 1, code)[0]?.doc.t || '';
  assert.match(title('what is a volcano'), /volcano/i);
  assert.match(title('who was albert einstein'), /einstein/i);
  assert.match(title('tell me about photosynthesis'), /photosynthesis/i);
  assert.match(title('how do i make a for loop in javascript', true), /loop/i);
});

test('the prompt is laid out like the training conversations and leaves room to answer', () => {
  const messages = [
    { role: 'user', text: 'make a racing game' },
    { role: 'bot', text: 'Here it is!' },
    { role: 'user', text: 'what is a volcano? '.repeat(200) },
  ];
  for (const level of ['fast', 'medium', 'high', 'mega']) {
    const p = buildPrompt(tok, memory, { level, mode: 'chat', model: 'Amboola 1.3', person: 'Alex', now: new Date(2026, 11, 12, 9, 5), messages });
    assert.equal(p.ids[0], ID.bos);
    assert.equal(p.ids[1], ID[level]);
    assert.equal(p.ids[2], ID.chat);
    assert.equal(p.ids[3], ID.mem);
    assert.equal(p.ids[p.ids.length - 1], ID.bot);
    assert.ok(p.ids.length + p.room <= CTX && p.room > 0 && p.room <= MAX_NEW[level], level);
    assert.match(p.memory, /Me: Amboola 1\.3\nPerson: Alex\nNow: /);
  }
});

test('a question that names its own topic starts fresh; a game change keeps the game before', { skip: !memory && 'no memory file' }, () => {
  const earlier = [
    { role: 'user', text: 'good night' },
    { role: 'bot', text: 'Good Night Rich is a movie from 1994 about a family.' },
  ];
  const ask = (level, text, mode = 'chat') => buildPrompt(tok, memory, { level, mode, model: 'Amboola 1.3', person: 'Alex', now: new Date(2026, 11, 12, 9, 5), messages: [...earlier, { role: 'user', text }] });
  const film = tok.encode('Good Night Rich');
  const has = (ids, part) => ids.some((_, i) => part.every((id, k) => ids[i + k] === id));

  const volcano = ask('medium', 'what is a volcano?');
  assert.equal(volcano.doc?.t, 'Volcano');
  assert.equal(volcano.fresh, true);
  assert.ok(!has(volcano.ids, film), 'the answer before is left out');

  const more = ask('medium', 'and why?');
  assert.equal(more.fresh, false);
  assert.ok(has(more.ids, film), 'a question that names no topic keeps the chat');

  const game = ask('mega', 'make a racing game', 'code');
  assert.equal(game.fresh, false);
  assert.ok(has(game.ids, film));
});

test('small talk is found by its words, and its answer comes with the name and the time', { skip: !memory?.talks.size && 'no small talk in memory' }, () => {
  assert.deepEqual(talkKeys("Hey, what's your name??").slice(0, 2), ['hey whats your name', 'whats your name']);
  assert.deepEqual(talkKeys('how are you amboola').slice(0, 2), ['how are you amboola', 'how are you']);
  assert.equal(talkKeys('I am happy')[0], talkKeys("i'm happy")[0]);
  const found = (q) => memory.talk(q)?.t;
  for (const q of ['How are you?', 'hey, how are you', 'What time is it?', 'thanks amboola!', 'who made you', 'Tell me a joke please :)']) {
    assert.ok(found(q), q);
  }
  assert.equal(found('hey amboola, how are you doing today?'), 'how are you');
  assert.equal(found('i am so bored'), "i'm bored");
  assert.equal(found('can you tell me a joke'), 'tell me a joke');
  assert.equal(found('i am happy today'), "i'm happy");
  // A "not" is never left out: "i'm not sad" isn't "i'm sad".
  assert.equal(found("i'm not sad"), undefined);
  assert.equal(found('i am not bored at all'), undefined);
  assert.equal(found('what is a volcano'), undefined);
  assert.equal(found('who made the eiffel tower'), undefined);
  assert.equal(found('how are you doing with the volcano essay'), undefined);
  // Small talk isn't searched like articles: the search is the same as in training.
  assert.ok(memory.docs.every((d) => d.k !== 't'));

  const now = new Date(2026, 11, 12, 18, 42);
  const time = memory.talk('what time is it');
  assert.match(talkAnswer(time, 'fast', { model: 'Amboola 1.3', person: 'Alex', now }), /6:42 PM/);
  const name = memory.talk('what is your name');
  assert.match(talkAnswer(name, 'fast', { model: 'Amboola 1.5', person: 'Alex', now }), /Amboola 1\.5/);
  const mine = memory.talk('what is my name');
  assert.match(talkAnswer(mine, 'fast', { model: 'Amboola 1.3', person: 'Alex', now }), /Alex/);
  assert.match(talkAnswer(mine, 'fast', { model: 'Amboola 1.3', person: '', now }), /What should I call you/);
  for (const level of ['fast', 'medium', 'high', 'mega']) assert.ok(!/[{}]/.test(talkAnswer(name, level, { model: 'Amboola 1.3', person: 'Alex', now })), level);

  // In the prompt, the answer is in memory, ready to say, and the chat before is left out.
  const p = buildPrompt(tok, memory, { level: 'fast', mode: 'chat', model: 'Amboola 1.3', person: 'Alex', now, messages: [
    { role: 'user', text: 'what is a volcano' }, { role: 'bot', text: 'A volcano is a mountain.' }, { role: 'user', text: 'What time is it?' }] });
  assert.match(p.memory, /\nSay: .*6:42 PM/);
  assert.equal(p.fresh, true);
  // It's copied as it is: always the likeliest word.
  assert.equal(samplingFor(p, 'fast').temperature, 0);
  const volcano = buildPrompt(tok, memory, { level: 'medium', mode: 'chat', model: 'Amboola 1.3', person: 'Alex', now, messages: [{ role: 'user', text: 'what is a volcano' }] });
  assert.ok(samplingFor(volcano, 'medium').temperature > 0);
});

test("small talk's ready answer is the Say line the model read", { skip: !memory?.talks.size && 'no small talk in memory' }, () => {
  const now = new Date(2026, 11, 15, 6, 20);
  const ask = (text, level, most) => buildPrompt(tok, memory, { level, mode: 'chat', model: 'Amboola 1.3', person: 'Alex', now, messages: [{ role: 'user', text }], most, random: () => 0 });
  assert.equal(readyAnswer(ask('What time is it?', 'fast')), "It's 6:20 AM.");
  assert.equal(readyAnswer(ask('what is a volcano?', 'fast')), '', 'only small talk has one');
  // buildPrompt shortens the line when it has to: the ready answer is the line as it was read.
  const full = ask('hi', 'high');
  const short = ask('hi', 'high', full.ids.length - 1);
  assert.match(readyAnswer(full), /\n\n/);
  assert.ok(readyAnswer(short).length < readyAnswer(full).length && readyAnswer(full).startsWith(readyAnswer(short)), readyAnswer(short));
  assert.ok(short.memory.endsWith(`\nSay: ${readyAnswer(short)}`));
  // And when the line doesn't fit at all (Fast on a slow device), there's none.
  const none = ask('are you better than chatgpt', 'fast', MIN_READ);
  assert.equal(none.doc?.k, 't');
  assert.equal(readyAnswer(none), '');
});

// A stand-in for a model that writes `words`, then stops, whatever it read: its scores
// always favor the next token of them.
function saying(words) {
  const ids = [...tok.encode(words), ID.end];
  return {
    session() {
      let k = 0;
      return {
        left: CTX,
        feed(read) {
          if (read.length === 1 && read[0] === ids[k]) k++; // its own token, read back
          const scores = new Float32Array(tok.size);
          scores[ids[Math.min(k, ids.length - 1)]] = 100;
          return scores;
        },
      };
    },
  };
}

test('small talk ends with its ready answer even when the model slips, and that is what the person sees', { skip: !memory?.talks.size && 'no small talk in memory' }, async () => {
  const ready = "It's 6:20 AM.";
  const base = { tok, memory, level: 'fast', mode: 'chat', name: 'Amboola 1.3', person: 'Alex', now: new Date(2026, 11, 15, 6, 20), messages: [{ role: 'user', text: 'What time is it?' }] };
  const ask = async (words, o = {}) => {
    const pieces = [];
    const r = await writeAnswer({ ...base, model: saying(words), onText: (piece) => pieces.push(piece), ...o });
    return { ...r, pieces, shown: pieces.join('') };
  };
  // Out of habit it says PM: it stops right there, and the rest comes from memory.
  const pm = await ask("It's 6:20 PM.");
  assert.equal(pm.text, ready);
  assert.equal(pm.shown, ready);
  assert.ok(!pm.pieces.some((piece) => /PM/.test(piece)), 'PM is never shown');
  assert.ok(pm.tokens < tok.encode("It's 6:20 PM.").length, `it stopped at the slip (${pm.tokens} tokens)`);
  // Copied right, it's shown word by word as it's written, as before.
  const right = await ask(ready);
  assert.equal(right.text, ready);
  assert.deepEqual(right.pieces, tok.encode(ready).map((id) => tok.decode([id])));
  // It stops too soon, or goes on after the answer: the answer is still the ready one.
  for (const words of ["It's 6", `${ready} Have a lovely morning!`]) {
    const r = await ask(words);
    assert.equal(r.text, ready, words);
    assert.equal(r.shown, ready, words);
  }
  // Anything else is the model's own words.
  const own = await ask('A volcano is a mountain that can erupt.', { messages: [{ role: 'user', text: 'what is a volcano?' }] });
  assert.equal(own.text, 'A volcano is a mountain that can erupt.');
});

test('after Stop, small talk keeps only what was shown', { skip: !memory?.talks.size && 'no small talk in memory' }, async () => {
  const pieces = [];
  const r = await writeAnswer({ model: saying("It's 6:20 PM."), tok, memory, level: 'fast', mode: 'chat', name: 'Amboola 1.3', person: 'Alex', now: new Date(2026, 11, 15, 6, 20),
    messages: [{ role: 'user', text: 'What time is it?' }], onText: (piece) => pieces.push(piece), stopped: () => pieces.length >= 3 });
  assert.equal(r.stopped, true);
  assert.equal(r.text, pieces.join(''));
  assert.ok("It's 6:20 AM.".startsWith(r.text) && r.text.length < "It's 6:20 AM.".length, r.text);
});

test('on Fast, small talk that runs out of time still ends with the whole ready answer, in time', { skip: !memory?.talks.size && 'no small talk in memory' }, async () => {
  // A slow device: each token read takes 5 ms, each written 500 ms, so time runs out
  // after a few words. The rest of the answer is known: it takes no more time.
  let now = 0;
  const model = saying("It's 6:20 PM.");
  const slow = { session() { const s = model.session(); return { feed: (ids) => { now += ids.length > 1 ? 5 * ids.length : 500; return s.feed(ids); }, left: CTX }; } };
  let shown = '';
  const r = await writeAnswer({ model: slow, tok, memory, level: 'fast', mode: 'chat', name: 'Amboola 1.3', person: 'Alex', now: new Date(2026, 11, 15, 6, 20),
    messages: [{ role: 'user', text: 'What time is it?' }], speed: { read: 5, write: 500 }, clock: () => now, onText: (piece) => { shown += piece; } });
  assert.equal(r.late, true, 'time ran out while it wrote');
  assert.ok(r.tokens < tok.encode("It's 6:20 AM.").length, `${r.tokens} tokens`);
  assert.equal(r.text, "It's 6:20 AM.");
  assert.equal(shown, r.text);
  assert.equal(r.cut, false);
  assert.ok(r.ms <= FAST_MS, `${r.ms} ms`);
});

test('the model says its own name when it says who it is', () => {
  assert.equal(fixSelf("Hi! I'm Amboola 1.5, Amboola's own AI.", 'Amboola 1.3'), "Hi! I'm Amboola 1.3, Amboola's own AI.");
  assert.equal(fixSelf('My name is Amboola 4.4.', 'Amboola 1.5'), 'My name is Amboola 1.5.');
  // Talking about the other models is fine.
  const other = 'Amboola 1.5 is bigger, and Amboola 4.4 runs on Claude.';
  assert.equal(fixSelf(other, 'Amboola 1.3'), other);
});

test('the game kit has ten games, and every one builds into a page that parses', () => {
  assert.equal(GAME_IDS.length, 10);
  for (const id of GAME_IDS) {
    for (const safe of [false, true]) {
      const plan = fixPlan({ game: id }, '');
      const html = buildGame(plan, { safe });
      assert.match(html, /^<!DOCTYPE html>/);
      assert.ok(!html.includes('```'), `${id}: no code fences inside`);
      const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
      assert.ok(scripts.length >= 1, id);
      for (const code of scripts) assert.doesNotThrow(() => new Function(code), `${id} script parses`);
      assert.ok(html.length < 120000, `${id} is ${html.length} characters`);
      assert.match(howToPlay(plan), /\*\*P\*\* pauses/);
    }
  }
});

test('every plan the kit gets is made into one it can build', () => {
  const plan = fixPlan({ game: 'racing', color: 'rainbow', theme: 'moon', speed: 'warp', enemies: 999, extras: ['coins', 'lasers'], lives: 50 }, '');
  assert.equal(plan.game, 'racing');
  assert.ok(COLORS.includes(plan.color));
  assert.ok(GAMES.racing.themes.includes(plan.theme));
  assert.equal(plan.speed, 'normal');
  assert.equal(plan.enemies, 30);
  assert.deepEqual(plan.extras.filter((e) => !GAMES.racing.extras.includes(e)), []);
  assert.equal(plan.lives, 9);
  assert.ok(plan.title);
  // The plan block reads back as the same plan.
  assert.deepEqual(fixPlan(readPlan(planBlock(plan)), ''), plan);
});

test('the words people use pick the game', () => {
  assert.equal(gameFromWords('make a snake game'), 'snake');
  assert.equal(gameFromWords('a game where you jump on platforms'), 'platformer');
  assert.equal(gameFromWords('space shooter with aliens'), 'shooter');
  assert.equal(gameFromWords('what is a volcano'), '');
});

test('MEGAcode follows what the person asked, even when the small model got it wrong', () => {
  const model = readPlan('Here!\n\n```plan\ngame: racing\ntitle: Night Rush\nplayer: sports car\ncolor: red\ntheme: night\nspeed: normal\ndifficulty: normal\nenemies: 6\nextras: coins, nitro\n```');
  const a = planFor(model, 'make a blue racing game at night with police');
  assert.equal(a.color, 'blue'); // the person said blue
  assert.ok(a.extras.includes('police'));
  assert.equal(a.title, 'Night Rush');

  const faster = planFor(null, 'make it faster and add a shield', a);
  assert.equal(faster.speed, 'fast');
  assert.ok(faster.extras.includes('shield'));
  assert.equal(faster.title, 'Night Rush');

  assert.equal(planFor(null, 'its too easy', a).difficulty, 'hard');
  const snowy = planFor(null, 'remove the nitro and make it snowy', a);
  assert.equal(snowy.theme, 'snow');
  assert.ok(!snowy.extras.includes('nitro'));

  const snake = planFor(null, 'make it a snake game instead', a);
  assert.equal(snake.game, 'snake');
  assert.equal(snake.color, 'blue');

  // A change keeps what the person didn't talk about, even when the model changed it.
  const wrong = { ...a, color: 'yellow', theme: 'snow', speed: 'fast', extras: ['coins'] };
  const quick = planFor(wrong, 'make it faster', a);
  assert.equal(quick.speed, 'fast');
  assert.equal(quick.color, 'blue');
  assert.equal(quick.theme, 'night');
  assert.deepEqual(quick.extras, a.extras);
  const green = planFor({ ...a, color: 'green', speed: 'slow' }, 'make it green', a);
  assert.equal(green.color, 'green');
  assert.equal(green.speed, a.speed);
  assert.equal(planFor({ ...a, color: 'pink' }, 'change the colour', a).color, 'pink');
  assert.equal(planFor({ ...a, theme: 'desert', color: 'gold' }, 'surprise me, change it', a).theme, 'desert');

  assert.equal(planFor(null, 'call it Turbo Max', a).title, 'Turbo Max');
  assert.ok(planFor(null, 'more enemies please', a).enemies > a.enemies);
  assert.equal(planFor(null, 'make a game where you jump on platforms', null).game, 'platformer');
  assert.match(describePlan(a), /^a racing game with a blue sports car at night/);
});

test('a changed game says exactly what changed', () => {
  const a = fixPlan(readPlan('```plan\ngame: racing\ntitle: Night Rush\nplayer: sports car\ncolor: red\ntheme: night\nspeed: normal\ndifficulty: normal\nenemies: 6\nextras: coins, nitro\n```'), '');
  const say = (words) => changeSentence(a, planFor(null, words, a));
  assert.equal(say('make it faster and add a shield'), 'Done! I made it faster and added a shield.');
  assert.equal(say('its too easy'), 'Done! I made it harder.');
  assert.equal(say('remove the nitro and make it snowy'), 'Done! I set it in the snow and took out the nitro boosts.');
  assert.equal(say('make it blue'), 'Done! I made the sports car blue.');
  assert.equal(say('give me 5 lives'), 'Done! I gave you 5 lives.');
  assert.equal(say('call it Turbo Max'), 'Done! I named it **Turbo Max**.');
  assert.equal(changeSentence(a, a), 'Your game already has that, so here it is again.');
  assert.equal(changeSentence(a, planFor(null, 'make it a snake game instead', a)), '');
});

const modelFile = (id) => new URL(FILES[id], models);
for (const id of Object.keys(FILES)) {
  test(`Amboola ${id} loads and answers`, { skip: !fs.existsSync(modelFile(id)) && `${FILES[id]} is not trained yet` }, () => {
    const buf = fs.readFileSync(modelFile(id));
    const m = new Model(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
    assert.equal(m.info.name, `Amboola ${id}`);
    assert.equal(m.vocab, tok.vocab?.length ?? m.vocab);
    const p = buildPrompt(tok, memory, { level: 'fast', mode: 'chat', model: m.info.name, person: 'Alex', now: new Date(), messages: [{ role: 'user', text: 'hi' }] });
    const s = m.session();
    let logits = s.feed(p.ids);
    const out = [];
    let random = 0.5;
    while (out.length < 40) {
      const next = pick(logits, { temperature: 0.6, topK: 40, topP: 0.9, penalty: 1.1, recent: out, banned: [ID.pad, ID.bos], random: () => (random = (random * 9301 + 49297) % 233280 / 233280) });
      if (next === ID.end) break;
      out.push(next);
      logits = s.feed([next]);
    }
    assert.ok(out.length > 0, 'it says something');
    assert.ok(tok.decode(out).trim().length > 0);
  });
}

// ---------- Fast: an answer in 2 seconds at most ----------
test('Fast keeps time for a sentence of answer and reads what fits in the rest', () => {
  assert.equal(fastReading(undefined), Infinity); // before the speed is known
  // A quick device reads as much as Fast allows; a slow one less, never under MIN_READ.
  assert.equal(fastReading({ read: 1, write: 3 }), Math.floor(FAST_MS * READ_SHARE));
  assert.equal(fastReading({ read: 14, write: 25 }), Math.floor((FAST_MS - ANSWER_TOKENS * 25) / 14));
  assert.equal(fastReading({ read: 100, write: 200 }), MIN_READ);
  assert.ok(FAST_MS < 2000);
  // Each answer's measure counts for half; tiny answers don't count.
  assert.deepEqual(newSpeed({ read: 2, write: 6 }, { promptTokens: 100, readMs: 4, tokens: 20, writeMs: 10 }), { read: 3, write: 8 });
  assert.deepEqual(newSpeed({ read: 2, write: 6 }, { promptTokens: 10, readMs: 4, tokens: 2, writeMs: 10 }), { read: 2, write: 6 });
  assert.deepEqual(newSpeed(undefined, { promptTokens: 100, readMs: 4, tokens: 20, writeMs: 10 }), { read: 4, write: 10 });
});

test('an answer that runs out of time ends at its last full sentence', () => {
  const moon = "The Moon is Earth's only natural satellite. We usually see it in the night";
  assert.deepEqual(endInTime(moon), { text: "The Moon is Earth's only natural satellite.", cut: false });
  assert.deepEqual(endInTime('It was done. '), { text: 'It was done.', cut: false });
  // Not down to a word or two: then it keeps what it has and says it's cut.
  assert.deepEqual(endInTime('Sure! Photosynthesis is how plants and some microorganisms make'), { text: 'Sure! Photosynthesis is how plants and some microorganisms make', cut: true });
  assert.equal(endInTime('No full stop here at all').cut, true);
  // Numbers and code aren't sentence ends; an open code block is closed.
  assert.deepEqual(endInTime('Pi is about 3.14 and'), { text: 'Pi is about 3.14 and', cut: true });
  assert.deepEqual(endInTime('Here:\n```js\nconst a = 1;\nconst b'), { text: 'Here:\n```js\nconst a = 1;\nconst b\n```', cut: true });
  assert.ok(endsSentence('Really?!') && endsSentence('(see below.)') && endsSentence('He said "yes." ') && !endsSentence('3.14'));
});

test('on a slow device Fast reads less: the memory loses sentences, the message keeps its end', { skip: !memory && 'own/models/memory.json.gz is not built yet' }, () => {
  const now = new Date(2026, 11, 14, 9, 30);
  const ask = (text, most) => buildPrompt(tok, memory, { level: 'fast', mode: 'chat', model: 'Amboola 1.5', person: 'Alex', now, messages: [{ role: 'user', text }], most });
  const full = ask('what is a volcano?');
  const less = ask('what is a volcano?', full.ids.length - 15);
  assert.ok(less.ids.length <= full.ids.length - 15);
  assert.match(less.memory, /^Article: Volcano$/m, 'it still has the article');
  assert.ok(less.memory.length < full.memory.length);
  assert.match(less.memory, /[.!?]["')\]]*$/, 'in whole sentences');
  assert.ok(full.memory.startsWith(less.memory));
  // A long message keeps its end, where the question is, and at least 48 tokens.
  const long = ask(`${'I was out in the garden today and the weather was lovely. '.repeat(20)}So, what is a volcano?`, MIN_READ);
  assert.ok(long.ids.length <= MIN_READ + 48, long.ids.length);
  assert.match(tok.decode(long.ids.filter((id) => id >= SPECIAL.length)), /what is a volcano\?$/);
  // Without a limit nothing changes.
  assert.deepEqual(ask('what is a volcano?', Infinity).ids, full.ids);
});

for (const id of Object.keys(FILES)) {
  const name = `Amboola ${id}`;
  const load = (o) => {
    const buf = fs.readFileSync(modelFile(id));
    return new Model(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), o);
  };
  test(`${name}: WebAssembly SIMD gives the same answers as plain JavaScript`, { skip: !fs.existsSync(modelFile(id)) && `${FILES[id]} is not trained yet` }, () => {
    const simd = load();
    const plain = load({ simd: false });
    assert.equal(simd.simd, true, 'Node has WebAssembly SIMD');
    assert.equal(plain.simd, false);
    const p = buildPrompt(tok, memory, { level: 'medium', mode: 'chat', model: name, person: 'Alex', now: new Date(2026, 11, 14, 9, 30), messages: [{ role: 'user', text: 'what is photosynthesis?' }] });
    assert.ok(p.ids.length > CHUNK, 'long enough to be read in pieces');
    const a = simd.session();
    const b = plain.session();
    let x = a.feed(p.ids);
    let y = b.feed(p.ids);
    for (let step = 0; step < 12; step++) {
      let most = 0;
      for (let i = 0; i < x.length; i++) most = Math.max(most, Math.abs(x[i] - y[i]));
      assert.ok(most < 1e-3, `step ${step}: scores differ by ${most}`);
      const next = pick(x, { temperature: 0 });
      assert.equal(next, pick(y, { temperature: 0 }));
      x = a.feed([next]);
      y = b.feed([next]);
    }
  });

  test(`${name} answers within 2 seconds on Fast`, { skip: !fs.existsSync(modelFile(id)) && `${FILES[id]} is not trained yet` }, async () => {
    const model = load();
    let speed = warmUp(model);
    for (const text of ['hi', 'what is a volcano?', 'tell me a story about a dragon', 'how do airplanes fly?']) {
      const t = performance.now();
      const r = await writeAnswer({ model, tok, memory, level: 'fast', mode: 'chat', name, person: 'Alex', now: new Date(), messages: [{ role: 'user', text }], speed });
      const ms = performance.now() - t;
      assert.ok(ms < 2000, `${text}: ${Math.round(ms)} ms`);
      assert.ok(r.text.trim(), text);
      assert.ok(!r.late || endsSentence(r.text) || r.cut, text);
      speed = newSpeed(speed, r);
    }
  });

  test(`${name} keeps to Fast's time on a slow device too`, { skip: !fs.existsSync(modelFile(id)) && `${FILES[id]} is not trained yet` }, async () => {
    const model = load();
    // A device 20 times slower than a computer: each token read takes 30 ms, each written 120 ms.
    let now = 0;
    const slow = { session() { const s = model.session(); return { feed: (ids) => { now += ids.length > 1 ? 30 * ids.length : 120; return s.feed(ids); }, get left() { return s.left; } }; } };
    for (const text of ['what is a volcano?', 'tell me a story about a dragon']) {
      const r = await writeAnswer({ model: slow, tok, memory, level: 'fast', mode: 'chat', name, person: 'Alex', now: new Date(), messages: [{ role: 'user', text }], speed: { read: 30, write: 120 }, clock: () => now });
      assert.ok(r.ms <= FAST_MS, `${text}: ${r.ms} ms`);
      assert.ok(r.promptTokens <= MIN_READ + 48, `it read ${r.promptTokens} tokens`);
      assert.ok(r.text.trim(), text);
      assert.ok(endsSentence(r.text) || r.cut, `${text}: ${r.text}`);
    }
    // Medium has no time limit.
    const r = await writeAnswer({ model: slow, tok, memory, level: 'medium', mode: 'chat', name, person: 'Alex', now: new Date(), messages: [{ role: 'user', text: 'what is a volcano?' }], speed: { read: 30, write: 120 }, clock: () => now });
    assert.equal(r.late, false);
    assert.ok(r.ms > FAST_MS);
  });

  // The models used to say "6:20 PM" at 6:20 AM out of habit, though memory had it right.
  const noTime = !fs.existsSync(modelFile(id)) ? `${FILES[id]} is not trained yet` : !memory?.talks.size && 'no small talk in memory';
  test(`${name} tells the time with the right AM or PM, on Fast and Medium`, { skip: noTime }, async () => {
    const model = load();
    for (const level of ['fast', 'medium']) {
      for (const [h, m, time] of [[6, 20, '6:20 AM'], [0, 15, '12:15 AM'], [11, 59, '11:59 AM'], [18, 20, '6:20 PM']]) {
        let shown = '';
        const r = await writeAnswer({ model, tok, memory, level, mode: 'chat', name, person: 'Alex', now: new Date(2026, 11, 15, h, m),
          messages: [{ role: 'user', text: 'What time is it?' }], onText: (piece) => { shown += piece; } });
        assert.deepEqual(r.text.match(/\b\d{1,2}:\d{2} [AP]M\b/g), [time], `${level} at ${time}: ${r.text}`);
        assert.equal(shown, r.text, `${level} at ${time}: what the person sees as it's written is the answer`);
      }
    }
  });
}
