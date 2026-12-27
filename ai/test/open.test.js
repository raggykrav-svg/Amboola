// Amboola 2.1, 4.4 and 4.5 (open/): free open models that run on the device. What they read
// before they answer (their teaching), how long they may write, how the chat is fitted
// in, and the model list that puts them on the device and Claude as the extra.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { openSystem, openSettings, openHistory, openAsk, fixOpenSelf, closeTests, closeProgram, fencePage, openFixed, openPrefix, openLimit, openReading, openWriting, openShare, openPro, TIMED_MS, CHARS_PER_TOKEN, WRITE_ASK } from '../open/prompt.js';
import { parseTest } from '../program.js';
import { sentenceEnds, endTimed, onClock, EXTRA } from '../timed.js';
import CONFIG from '../config.js';
import { threadsFor } from '../open/threads.js';
import { programHistory } from '../program.js';

const parseProgramOf = (text) => programHistory([{ role: 'assistant', text }]).current;

const now = new Date('2026-12-13T18:42:00Z');

test('the models: 2.1, 4.4 and 4.5 are open models on the device, 1.3 and 1.5 are trained from zero, Claude is the extra', () => {
  const byId = Object.fromEntries(CONFIG.models.map((m) => [m.id, m]));
  assert.equal(CONFIG.defaultModel, '2.1');
  assert.equal(byId['2.1'].open.repo, 'onnx-community/Qwen3.5-0.8B-Text-ONNX');
  assert.equal(byId['4.4'].open.repo, 'onnx-community/Qwen3.5-2B-ONNX');
  // 4.5, the strongest, first in the list: it runs only on a graphics chip, and says so.
  assert.equal(CONFIG.models[0].id, '4.5');
  assert.equal(byId['4.5'].open.repo, 'onnx-community/Qwen3.5-4B-ONNX');
  assert.equal(byId['4.5'].open.gpu, true);
  assert.ok(!byId['4.4'].open.gpu && !byId['2.1'].open.gpu);
  assert.match(byId['4.5'].blurb, /graphics chip/);
  assert.ok(byId['4.5'].size > byId['4.4'].size);
  assert.match(byId['2.1'].open.base, /^Qwen3\.5/);
  assert.ok(byId['1.3'].own && byId['1.5'].own);
  assert.ok(byId.claude.cloud && !byId.claude.open && !byId.claude.own);
  for (const id of ['2.1', '4.4', '4.5', '1.3', '1.5']) assert.ok(!byId[id].cloud, `${id} runs on the device`);
});

test('the teaching says who it is honestly: Amboola, built on Qwen3.5 by Alibaba\'s Qwen team', () => {
  const s21 = openSystem({ name: 'Alex Smith' }, { model: '2.1', level: 'fast', now, timeZone: 'UTC' });
  assert.match(s21, /^You are Amboola 2\.1, the AI assistant in the Amboola AI app\. You are talking with Alex\./);
  assert.match(s21, /built on Qwen3\.5 0\.8B, a free open model from Alibaba's Qwen team/);
  assert.match(s21, /You are not ChatGPT, Claude or a person/);
  assert.match(s21, /Today is Sunday, December 13, 2026\./);
  assert.doesNotMatch(s21, /The time is/, 'the time only when they ask about it');
  assert.match(openSystem({}, { now, timeZone: 'UTC', ask: 'what time is it?' }), /The time is 6:42 PM \(UTC\)\.\n\nLength:/);
  assert.match(openSystem({ name: 'Alex' }, { model: '4.4', now }), /Amboola 4\.4, made by the Amboola team and built on Qwen3\.5 2B/);
  assert.doesNotMatch(s21, /trained from zero/, '2.1 is not trained from zero');
});

test('the teaching keeps people safe and ends with the length for the level', () => {
  const s = openSystem({ name: 'Sam' }, { model: '2.1', level: 'fast', now });
  assert.match(s, /Kindly refuse anything that could seriously hurt someone/);
  assert.match(s, /988 in the US/);
  assert.match(s, /Length: reply in at most three short sentences[^\n]*$/);
  assert.match(openSystem({}, { level: 'high', now }), /Length: give a complete, well-organized answer[^\n]*$/);
  assert.match(openSystem({}, { level: 'nonsense', now }), /Length: reply in at most two short paragraphs/, 'an unknown level is Medium');
});

test('the app section only comes when the message is about the app; coding and voice only when needed', () => {
  const plain = openSystem({ name: 'Sam' }, { ask: 'why is the sky blue?', now });
  assert.doesNotMatch(plain, /About the Amboola AI app/);
  assert.doesNotMatch(plain, /Coding mode:/);
  const about = openSystem({ name: 'Sam' }, { ask: 'what is the difference between amboola 2.1 and 4.4?', now });
  assert.match(about, /About the Amboola AI app/);
  assert.match(about, /Claude, by Anthropic, needs a Claude key/);
  assert.match(openSystem({}, { mode: 'coding', now }), /Coding mode:[\s\S]*one ```html code block/);
  assert.match(openSystem({}, { level: 'megacode', now }), /Coding mode:/, 'MEGAcode is coding');
  assert.ok(openSystem({}, { voice: true, now }).length > openSystem({}, { now }).length, 'a spoken message adds the voice lesson');
  assert.ok(plain.length < 2600, `the teaching stays short for a small model (${plain.length})`);
});

test('in Coding mode 4.4 has the short lesson on Fast and Medium, like 2.1, and is not asked for test steps', () => {
  // 4.4 wrote fewer working programs when it was asked to write its test steps first, so it
  // writes only the program (prompt.js, under CODING), with nothing added to the message.
  for (const level of ['fast', 'medium']) {
    const s44 = openSystem({}, { model: '4.4', level, mode: 'coding', now });
    const s21 = openSystem({}, { model: '2.1', level, mode: 'coding', now });
    assert.match(s44, /write the whole program in one ```html code block/);
    assert.doesNotMatch(s44, /```test/);
    assert.equal(s44.slice(s44.indexOf('Coding mode:')), s21.slice(s21.indexOf('Coding mode:')), `the same lesson and length on ${level}`);
  }
  const c44 = { model: '4.4', level: 'medium', mode: 'coding', now };
  assert.equal(openAsk({}, [{ role: 'user', content: 'make a calculator' }], c44).at(-1).content, 'make a calculator');
  const pro = openSystem({}, { model: '4.4', level: 'high', mode: 'coding', now });
  assert.match(pro, /Coding mode \(pro build\)/);
  assert.doesNotMatch(pro, /```test/);
  assert.equal(WRITE_ASK, 'Good plan. Now write the whole program in one ```html block, with every feature in the plan.');
});

test('4.5 is built on Qwen3.5 4B, and in Coding mode it also learns Amboola\'s 3D kit, for realistic 3D games', () => {
  const s45 = openSystem({ name: 'Sam' }, { model: '4.5', level: 'medium', mode: 'coding', now });
  assert.match(s45, /^You are Amboola 4\.5, the AI assistant/);
  assert.match(s45, /built on Qwen3\.5 4B, a free open model from Alibaba's Qwen team/);
  assert.match(s45, /Realistic 3D games: .*use Amboola's 3D kit/);
  assert.match(s45, /import \{ Game, THREE \} from 'amboola3d';/);
  assert.match(s45, /with no outside files or libraries \(only Amboola's 3D kit, below\)/);
  // The rest of its lesson is 4.4's.
  const s44 = openSystem({ name: 'Sam' }, { model: '4.4', level: 'medium', mode: 'coding', now });
  assert.doesNotMatch(s44, /amboola3d|3D kit/);
  assert.ok(s45.includes('- To change a program, or to fix the errors the app\'s test found, write the whole new program again'));
  // Its pro build (High in Coding mode, and MEGAcode) has the kit too.
  assert.ok(openPro({ model: '4.5', level: 'high', mode: 'coding' }) && openPro({ model: '4.5', level: 'megacode' }));
  assert.ok(!openPro({ model: '4.5', level: 'medium', mode: 'coding' }));
  const pro = openSystem({}, { model: '4.5', level: 'high', mode: 'coding', now });
  assert.match(pro, /Coding mode \(pro build\)/);
  assert.match(pro, /- A 2D game draws on one <canvas>/);
  assert.match(pro, /Realistic 3D games:/);
  // Chats don't have it, and aren't on a clock: 4.5 takes the time a good answer needs.
  assert.doesNotMatch(openSystem({}, { model: '4.5', level: 'medium', mode: 'chat', now }), /3D kit/);
  assert.equal(openLimit({ model: '4.5', level: 'fast', mode: 'chat' }), 0);
  assert.equal(openSettings({ model: '4.5', level: 'medium' }).limitMs, 0);
  // It may write longer programs than 4.4, and thinks longer at High.
  assert.ok(openSettings({ model: '4.5', level: 'medium', mode: 'coding' }).maxTokens > openSettings({ model: '4.4', level: 'medium', mode: 'coding' }).maxTokens);
  assert.ok(openSettings({ model: '4.5', level: 'high' }).think > openSettings({ model: '4.4', level: 'high' }).think);
  assert.match(openSystem({}, { model: '4.5', level: 'medium', ask: 'what does amboola 4.5 need?', now }), /Amboola 4\.5 \(the strongest, for realistic 3D games; it needs a graphics chip\)/);
});

test('the first part of the teaching stays the same from question to question, so the worker reads it once', () => {
  const p = { name: 'Alex Kim' };
  const base = { model: '4.4', now, timeZone: 'UTC' };
  const kept = openPrefix(p, { ...base, level: 'medium' });
  assert.equal(kept, `${openFixed(p, base)}\n\n`);
  assert.match(kept, /^You are Amboola 4\.4[\s\S]*Today is Sunday, December 13, 2026\.[\s\S]*How to answer:[\s\S]*\n\n$/);
  const found = { kind: 'fact', facts: [{ source: 'book', text: 'Australia: capital Canberra.' }] };
  // Every level, a question about the time or the app, facts, a sum: all start with it.
  for (const o of [
    { level: 'fast' }, { level: 'medium' }, { level: 'high' }, { level: 'fast', timed: true },
    { ask: 'what time is it?' }, { ask: 'how do I change the voice in settings?' },
    { facts: found }, { facts: { kind: 'math', facts: [{ source: 'calculator', text: 'Calculator: 7 × 8 = 56' }] } },
  ]) {
    const s = openSystem(p, { ...base, ...o });
    assert.ok(s.startsWith(kept), `starts with the kept part: ${JSON.stringify(o)}`);
    assert.equal(openPrefix(p, { ...base, ...o }), kept, `the same kept part: ${JSON.stringify(o)}`);
  }
  // Coding mode and the voice assistant start differently; so does the next day.
  assert.notEqual(openPrefix(p, { ...base, mode: 'coding' }), kept);
  assert.notEqual(openPrefix(p, { ...base, level: 'megacode' }), kept);
  assert.notEqual(openPrefix(p, { ...base, voice: true }), kept);
  assert.notEqual(openPrefix(p, { ...base, now: new Date('2026-12-14T09:00:00Z') }), kept);
  assert.ok(openSystem(p, { ...base, mode: 'coding' }).startsWith(openPrefix(p, { ...base, mode: 'coding' })));
});

test('4.4 answers on a clock on Fast and Medium (not 2.1, not High, not Coding mode), and reads what fits in it', () => {
  assert.equal(openLimit({ model: '4.4', level: 'fast', mode: 'chat' }), TIMED_MS.fast);
  assert.equal(openLimit({ model: '4.4', level: 'medium', mode: 'chat' }), TIMED_MS.medium);
  assert.ok(TIMED_MS.fast < 1000 && TIMED_MS.medium < 2000, 'its own time, within 1 and 2 seconds');
  for (const c of [{ model: '4.4', level: 'high' }, { model: '4.4', level: 'megacode' }, { model: '4.4', level: 'fast', mode: 'coding' }, { model: '2.1', level: 'fast' }]) {
    assert.equal(openLimit(c), 0, JSON.stringify(c));
  }
  assert.equal(openSettings({ model: '4.4', level: 'fast' }).limitMs, TIMED_MS.fast);
  assert.equal(openSettings({ model: '2.1', level: 'fast' }).limitMs, 0);
  // Its length on the clock: an answer that fits.
  assert.match(openSystem({}, { model: '4.4', level: 'fast', timed: true, now }), /Length: one or two short sentences\.$/);
  assert.match(openSystem({}, { model: '4.4', level: 'medium', timed: true, now }), /Length: a short paragraph of at most four sentences, or a short list\.$/);
  // On a slow device fewer words fit: one short sentence (no list it can't finish), and at
  // Medium, Fast's length when only a little more fits.
  assert.equal(openWriting({ read: 12, write: 130 }, 'medium'), 14);
  assert.equal(openWriting(null, 'fast'), Infinity);
  assert.equal(openWriting({ read: 5, write: 20 }, 'high'), Infinity);
  assert.match(openSystem({}, { model: '4.4', level: 'medium', timed: true, fits: 14, now }), /Length: one short sentence, with no heading and no list/);
  assert.match(openSystem({}, { model: '4.4', level: 'medium', timed: true, fits: 40, now }), /Length: one or two short sentences\.$/);
  assert.match(openSystem({}, { model: '4.4', level: 'medium', timed: true, fits: 90, now }), /a short paragraph/);
  // Reading: none known yet means no limit; a fast device reads more than a slow one; a
  // slow device still reads the question and its best fact.
  assert.equal(openReading(null, 'fast'), Infinity);
  assert.equal(openReading({ read: 5, write: 20 }, 'high'), Infinity);
  const quick = openReading({ read: 2, write: 15 }, 'medium');
  const slow = openReading({ read: 20, write: 80 }, 'medium');
  assert.ok(quick > slow && slow >= 0, `${quick} > ${slow}`);
  assert.ok(openReading({ read: 2, write: 15 }, 'fast') < quick, 'Fast reads less than Medium');
  assert.equal(quick % CHARS_PER_TOKEN, 0);
  const facts = { kind: 'fact', facts: [{ source: 'book', text: 'A'.repeat(300) }, { source: 'wikipedia', text: 'B'.repeat(600) }] };
  const tight = openShare(0, { facts, question: 'what is the tallest mountain in the world?' });
  assert.equal(tight.factsMost, 200, 'the best fact, cut short');
  assert.ok(tight.budget >= 'what is the tallest mountain in the world?'.length, 'and the whole question');
  assert.deepEqual(openShare(Infinity, { facts }), { budget: undefined, factsMost: Infinity });
  const roomy = openShare(4000, { facts, question: 'hi' });
  assert.equal(roomy.factsMost, 900);
  assert.equal(roomy.budget, 3100);
  // The facts part keeps the first fact, cut to its first sentences, when room is short.
  const long = { kind: 'fact', facts: [{ source: 'wikipedia', text: 'Wikipedia, "Mount Everest": Mount Everest is Earth\'s highest mountain above sea level. It is in the Himalayas. It is 8,849 metres tall and was first climbed in 1953 by Edmund Hillary and Tenzing Norgay.' }, { source: 'book', text: 'More.' }] };
  const fitted = openSystem({}, { now, facts: long, factsMost: 120 });
  assert.match(fitted, /- Wikipedia, "Mount Everest": Mount Everest is Earth's highest mountain above sea level\. It is in the Himalayas\.\n/);
  assert.doesNotMatch(fitted, /8,849|More\./);
});

test('the clock: where an answer may end, and when it stops', () => {
  assert.deepEqual(sentenceEnds('Hi Alex! How are you? Good'), [8, 21]);
  assert.deepEqual(sentenceEnds('It is about 5.'), [], 'a number may go on (5.5)');
  assert.deepEqual(sentenceEnds('Tips:\n\n1.'), [], "a list's number");
  assert.deepEqual(sentenceEnds('Tips:\n- Keep a regular bedtime\n- Avoid'), [30], 'a list item with a few words');
  assert.deepEqual(sentenceEnds('Look:\n```js\nlet a = 1. ;\n```'), [], 'not inside code');
  assert.deepEqual(endTimed('Sure! Here it is: one. Two'), { text: 'Sure! Here it is: one.', cut: false });
  assert.deepEqual(endTimed('Tips:\n- Keep a regular bedtime\n- Avoid'), { text: 'Tips:\n- Keep a regular bedtime', cut: false });
  assert.deepEqual(endTimed('Here are three tips:\n\n*   **Keep your bedroom cool**\n'), { text: 'Here are three tips:\n\n*   **Keep your bedroom cool**', cut: false }, 'a list item that ended at its line break');
  assert.deepEqual(endTimed('Here:\n```svg\n<svg/>\n```\n\nIt shows'), { text: 'Here:\n```svg\n<svg/>\n```', cut: false });
  assert.deepEqual(endTimed('Here:\n```js\nlet a'), { text: 'Here:\n```js\nlet a\n```', cut: true });
  assert.deepEqual(endTimed('The tallest animal is'), { text: 'The tallest animal is', cut: true });
  // Time left: a finished sentence stops only when a new one wouldn't fit.
  assert.equal(onClock({ now: 100, end: 900, firstAt: 0, steps: 11, text: 'Paris is the capital of France.' }), 'go');
  assert.equal(onClock({ now: 800, end: 900, firstAt: 0, steps: 81, text: 'Paris is the capital of France.' }), 'stop');
  assert.equal(onClock({ now: 800, end: 900, firstAt: 0, steps: 81, text: 'Paris is the capital' }), 'go');
  // Time up: stop where a sentence ended; with none yet, finish the first one, at most EXTRA more.
  assert.equal(onClock({ now: 950, end: 900, firstAt: 0, steps: 20, text: 'Paris is the capital of France. It is' }), 'stop');
  assert.equal(onClock({ now: 950, end: 900, firstAt: 0, steps: 20, text: 'Paris is the', over: 3 }), 'go');
  assert.equal(onClock({ now: 950, end: 900, firstAt: 0, steps: 20, text: 'Paris is the', over: EXTRA }), 'stop');
  assert.equal(onClock({ now: 950, end: 900, firstAt: 0, steps: 20, text: 'It is about 5.', over: 1 }), 'go', 'not on half a number');
  // Code and pictures are written in full.
  assert.equal(onClock({ now: 5000, end: 900, firstAt: 0, steps: 200, text: 'Here:\n```svg\n<svg>', over: 100 }), 'go');
  assert.equal(onClock({ now: 5000, end: 900, firstAt: 0, steps: 200, text: 'Here:\n```svg\n<svg/>\n```' }), 'stop');
});

test('how long each model may write, thinking only at High, cooler sampling for code', () => {
  assert.deepEqual([openSettings({ model: '2.1', level: 'fast' }).maxTokens, openSettings({ model: '4.4', level: 'fast' }).maxTokens], [220, 300]);
  assert.equal(openSettings({ model: '2.1', level: 'megacode' }).maxTokens, 6000);
  assert.equal(openSettings({ model: '2.1', level: 'medium' }).think, 0);
  assert.ok(openSettings({ model: '4.4', level: 'high' }).think > openSettings({ model: '2.1', level: 'high' }).think);
  assert.ok(openSettings({ mode: 'coding' }).sampling.temperature < openSettings({ mode: 'chat' }).sampling.temperature);
  assert.equal(openSettings({ model: 'claude' }).maxTokens, 700, 'anything else is read as 2.1');
  // On the processor, chat answers are shorter; code isn't.
  assert.equal(openSettings({ model: '2.1', level: 'medium', device: 'wasm' }).maxTokens, 350);
  assert.equal(openSettings({ model: '4.4', level: 'high', device: 'wasm' }).maxTokens, 900);
  assert.equal(openSettings({ model: '2.1', level: 'medium', device: 'webgpu' }).maxTokens, 700);
  // Coding mode has room for a whole program at every level, on any device.
  assert.equal(openSettings({ model: '2.1', level: 'medium', mode: 'coding', device: 'wasm' }).maxTokens, 3000);
  assert.ok(openSettings({ model: '4.4', level: 'fast', mode: 'coding' }).maxTokens >= 2500);
  assert.equal(openSettings({ model: '2.1', level: 'megacode', device: 'wasm' }).maxTokens, 6000);
});

test('questions of fact: the facts it found go in the teaching, and it answers from them, briefly and without dice', () => {
  const found = { kind: 'fact', facts: [{ source: 'book', text: 'Australia: capital Canberra.' }] };
  const asked = [{ role: 'user', content: 'what is the capital of australia' }];
  const msgs = openAsk({ name: 'Sam' }, asked, { model: '2.1', level: 'medium', now, facts: found });
  assert.equal(msgs[0].role, 'system');
  assert.match(msgs[0].content, /Facts for this question[^\n]*\n- Australia: capital Canberra\.\nAnswer from these facts/);
  assert.match(msgs[0].content, /never contradict these/);
  assert.match(msgs[0].content, /Length: answer in one to three sentences[^\n]*$/);
  assert.deepEqual(msgs.slice(1), asked);
  assert.equal(openSettings({ model: '2.1', level: 'medium', facts: found }).sampling.temperature, 0, 'its single best guess');
  // Or after the question instead (the eval compares the two).
  const after = openAsk({}, asked, { now, facts: found, factsIn: 'user' });
  assert.doesNotMatch(after[0].content, /Facts for this question/);
  assert.match(after.at(-1).content, /^what is the capital of australia\n\n\(Facts for this question/);
  // A sum: the calculator's answer.
  const sum = { kind: 'math', facts: [{ source: 'calculator', text: 'Calculator: 7 × 8 = 56' }] };
  assert.match(openSystem({}, { now, facts: sum }), /The calculator worked this out, and it is right: 7 × 8 = 56\./);
  assert.equal(openSettings({ facts: sum }).sampling.temperature, 0);
  // Nothing found: say so rather than guess.
  assert.match(openSystem({}, { now, facts: { kind: 'fact', facts: [] } }), /If you aren't sure of the answer, say so instead of guessing/);
  // Chat and coding get no facts part, and their own length and sampling; High keeps its length.
  assert.doesNotMatch(openSystem({}, { now, facts: { kind: 'chat', facts: [] } }), /Facts for this question|question of fact/);
  assert.doesNotMatch(openSystem({}, { now, mode: 'coding', facts: found }), /Facts for this question/);
  assert.match(openSystem({}, { now, level: 'high', facts: found }), /Length: give a complete/);
  assert.ok(openSettings({ mode: 'coding', facts: found }).sampling.temperature > 0);
  assert.ok(openSettings({ facts: { kind: 'chat', facts: [] } }).sampling.temperature > 0);
});

test('the chat is fitted in: old long programs become a note, the newest stays whole, the oldest messages drop', () => {
  const game = (n) => `Here it is.\n\`\`\`html\n<!doctype html>\n${'<p>line</p>\n'.repeat(n)}\`\`\``;
  const h = openHistory([
    { role: 'user', content: 'make a game' },
    { role: 'assistant', content: game(200) },
    { role: 'user', content: 'make it red' },
    { role: 'assistant', content: game(150) },
    { role: 'user', content: 'thanks' },
  ]);
  assert.equal(h.length, 5);
  assert.match(h[1].content, /\(a html block of \d+ lines\)/);
  assert.match(h[3].content, /<!doctype html>/, 'the newest program stays whole');
  const long = openHistory(Array.from({ length: 40 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: `message ${i} ${'x'.repeat(600)}` })), 6000);
  assert.ok(long.reduce((n, m) => n + m.content.length, 0) <= 6000);
  assert.equal(long[0].role, 'user', 'it starts with a person\'s message');
  assert.match(long.at(-1).content, /message 39/);
  const huge = openHistory([{ role: 'user', content: `${'a'.repeat(20000)} QUESTION?` }], 1000);
  assert.match(huge[0].content, /QUESTION\?$/, 'one huge message keeps its end');
});

test('a reply that calls itself Qwen is Amboola here', () => {
  assert.equal(fixOpenSelf("Hi! I'm Qwen3.5, how can I help?", '2.1'), "Hi! I'm Amboola 2.1, how can I help?");
  assert.equal(fixOpenSelf('I am Tongyi Qianwen.', '4.4'), 'I am Amboola 4.4.');
  assert.equal(fixOpenSelf('Amboola 2.1 is built on Qwen3.5.', '2.1'), 'Amboola 2.1 is built on Qwen3.5.', 'saying what it is built on stays');
});

test('both engine builds and their licenses are in the repository, and the offline list has the open files', () => {
  const vendor = new URL('../vendor/transformers/', import.meta.url);
  for (const f of ['ort-wasm-simd-threaded.asyncify.mjs', 'ort-wasm-simd-threaded.asyncify.wasm', 'LICENSE-transformers.txt', 'LICENSE-onnxruntime.txt']) {
    assert.ok(fs.existsSync(new URL(f, vendor)), `vendor/transformers/${f}`);
  }
  for (const f of ['ort.wasm.min.mjs', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm', 'LICENSE.txt']) {
    assert.ok(fs.existsSync(new URL(`../vendor/onnxruntime/${f}`, import.meta.url)), `vendor/onnxruntime/${f}`);
  }
  // The worker loads them by these names: the WebGPU build, and the processor build.
  const worker = fs.readFileSync(new URL('../open/worker.js', import.meta.url), 'utf8');
  for (const f of ['transformers/ort-wasm-simd-threaded.asyncify.mjs', 'onnxruntime/ort.wasm.min.mjs', 'onnxruntime/ort-wasm-simd-threaded.wasm']) {
    assert.ok(worker.includes(`'${f}'`), `the worker loads ${f}`);
  }
  // Transformers.js comes from jsDelivr at a pinned version, and sw.js keeps that same file.
  const pinned = worker.match(/TRANSFORMERS_URL = '([^']+)'/)?.[1];
  assert.match(pinned, /^https:\/\/cdn\.jsdelivr\.net\/npm\/@huggingface\/transformers@\d+\.\d+\.\d+\/dist\/transformers\.min\.js$/);
  const sw = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  for (const f of ['open/open.js', 'open/worker.js', 'open/prompt.js']) assert.ok(sw.includes(`'${f}'`), `sw.js keeps ${f}`);
  assert.ok(sw.includes(`'${pinned}'`), 'sw.js keeps the same Transformers.js for offline use');
});

test('on the processor, 2.1 and 4.4 use 4 threads with 4 cores or more, one fewer than the cores below that, and 1 when not isolated', () => {
  assert.equal(threadsFor(8, false), 1, 'a page that is not cross-origin isolated can use only one');
  assert.deepEqual([1, 2, 3, 4, 5, 6, 8, 16, 64].map((n) => threadsFor(n, true)), [1, 1, 2, 4, 4, 4, 4, 4, 4]);
  assert.equal(threadsFor(undefined, true), 1, 'a browser that doesn\'t say how many cores');
  assert.equal(threadsFor(0, true), 1);
  // The worker sets the engine to it, and sw.js keeps the file for offline use.
  const worker = fs.readFileSync(new URL('../open/worker.js', import.meta.url), 'utf8');
  assert.match(worker, /ort\.env\.wasm\.numThreads = threadsFor\(navigator\.hardwareConcurrency, self\.crossOriginIsolated === true\)/);
  assert.ok(fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8').includes("'open/threads.js'"), 'sw.js keeps open/threads.js');
});

test('a test block the model didn\'t close before its program is closed there, so the program counts', () => {
  const unclosed = 'A clock.\n\n```test\nclick "Start"\nsee "12"\n\n```html\n<!DOCTYPE html>\n<p>12:00</p>\n```\nPress Start.';
  const fixed = 'A clock.\n\n```test\nclick "Start"\nsee "12"\n\n```\n```html\n<!DOCTYPE html>\n<p>12:00</p>\n```\nPress Start.';
  assert.equal(closeTests(unclosed), fixed);
  assert.equal(closeTests(fixed), fixed, 'once is enough');
  assert.equal(fixOpenSelf(unclosed, '4.4'), fixed);
  const fine = '```md\n```html\n<p>an example in a note</p>\n```\n```\n';
  assert.equal(closeTests(fine), fine, 'other blocks are left as they are');
  assert.equal(closeTests('```test\nclick "Go"\n```h'), '```test\nclick "Go"\n```\n```h', 'while it is written too');
  assert.equal(parseTest(fixed.match(/```test\n([\s\S]*?)```/)[1]).length, 2);
});

test('a finished answer whose program block never closed is closed after </html>, when words follow', () => {
  // 4.5 once went from </html> straight to its explanation, so the app found no program.
  const said = 'Here is the fixed program:\n\n```html\n<!DOCTYPE html>\n<html><body><p>Hi</p></body></html>\n**What was wrong:** the car hit nothing.';
  const fixed = closeProgram(said);
  assert.equal(fixed, 'Here is the fixed program:\n\n```html\n<!DOCTYPE html>\n<html><body><p>Hi</p></body></html>\n```\n\n**What was wrong:** the car hit nothing.');
  assert.equal(parseProgramOf(fixed), '<!DOCTYPE html>\n<html><body><p>Hi</p></body></html>');
  assert.equal(closeProgram('```html\n<html></html>**Why:** it broke.'), '```html\n<html></html>\n```\n\n**Why:** it broke.');
  // Not when the block is closed, nothing follows, or what follows is more of the program.
  for (const same of [
    '```html\n<html></html>\n```\nDone.',
    '```html\n<html><body></body></html>\n',
    '```html\n<html><body>\n<script>w.write("</html>");</script>\n',
    '```html\n<script>w.write("</html>");\nlet a = 1;\n',
    '```js\nconst s = "</html>";\nSome words.',
  ]) assert.equal(closeProgram(same), same);
  // Only a finished answer: while it's still being written, a "</html>" may be in a string.
  assert.equal(fixOpenSelf(said, '4.5'), said);
  assert.equal(fixOpenSelf(said, '4.5', true), fixed);
});

test('a finished answer that wrote a whole page with no code block gets its block', () => {
  // 4.5 once began its answer with <!DOCTYPE html>, so the app found no program.
  const said = '<!DOCTYPE html>\n<html><body><script>let a = 1;</script></body></html>\n\n**How to use it:**\n1. Press Start.';
  const fixed = fencePage(said);
  assert.equal(fixed, '```html\n<!DOCTYPE html>\n<html><body><script>let a = 1;</script></body></html>\n```\n\n**How to use it:**\n1. Press Start.');
  assert.equal(parseProgramOf(fixed), '<!DOCTYPE html>\n<html><body><script>let a = 1;</script></body></html>');
  assert.equal(fencePage('A game:\n<html>\n<head></head><body></body>\n</html>'), 'A game:\n\n```html\n<html>\n<head></head><body></body>\n</html>\n```');
  // Not words about HTML, an answer with code blocks, or a page that never ends.
  for (const same of [
    'The <html> tag wraps the page, and </html> ends it.',
    'Here:\n```html\n<!DOCTYPE html>\n<html></html>\n```',
    '<!DOCTYPE html>\n<html><body>cut off',
  ]) assert.equal(fencePage(same), same);
  assert.equal(fixOpenSelf(said, '4.5'), said, 'only a finished answer');
  assert.equal(fixOpenSelf(said, '4.5', true), fixed);
});
