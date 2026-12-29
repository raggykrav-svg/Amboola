// Amboola Bot (bots/bots.js, open/prompt.js, brain.js): the nine bot looks, the bots you make
// from them and their names, the time a message gives a job, what counts as a build, the names
// of the things an answer lists, the apps it opens, and the bot's 10-second clock for answers.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  BOTS, DEFAULT_BOT, isBot, botOf, faceUrl, spriteUrl, botPrompt, timeAsk, withoutTime, onlyTime, spanLabel, leftLabel,
  buildAsk, wants3d, jobTitle, improveAsk, wantsItemPictures, itemNames, appActions, MOST_MS, LEAST_MS,
  NAME_MOST, cleanName, nameProblem, cleanMine, startingBots, setMine, isMine, myBots,
} from '../bots/bots.js';
import { openLimit, clockOf, openSettings, openAsk } from '../open/prompt.js';
import { buildSystemPrompt } from '../brain.js';
import { codeProblems, scriptsOf } from '../bots/check.js';

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

test('nine bot looks, each with its picture, face, eyes, moves and things to ask', () => {
  assert.equal(BOTS.length, 9);
  assert.equal(new Set(BOTS.map((b) => b.id)).size, 9);
  for (const b of BOTS) {
    assert.ok(fs.existsSync(new URL(`../${spriteUrl(b)}`, import.meta.url)), `${b.id}: its picture`);
    assert.ok(fs.existsSync(new URL(`../${faceUrl(b)}`, import.meta.url)), `${b.id}: its face`);
    assert.ok(b.sprite.w > 0 && b.sprite.h > 0 && b.sprite.tall > 0, `${b.id}: its size`);
    assert.ok(b.eyes.boxes.length >= 1, `${b.id}: its eyes`);
    assert.ok(b.moves.length >= 3, `${b.id}: its moves`);
    assert.ok(b.starters.length >= 3, `${b.id}: things to ask`);
    assert.ok(b.name && b.role && b.about && b.persona, `${b.id}: who it is`);
  }
  assert.equal(botOf('nobody').id, DEFAULT_BOT);
  assert.ok(isBot('dash') && !isBot('claude') && !isBot(undefined));
});

test('the time a message gives a job', () => {
  const t = timeAsk('i want to make a game, you have 1 day');
  assert.equal(t.ms, DAY);
  assert.equal(t.label, '1 day');
  assert.equal(withoutTime('i want to make a game, you have 1 day', t), 'i want to make a game');
  assert.equal(timeAsk("you've got 2 hours").ms, 2 * HOUR);
  assert.equal(timeAsk('Make a quiz app. You have 2 hours and 30 minutes').ms, 2.5 * HOUR);
  assert.equal(timeAsk('take thirty minutes').ms, 30 * MIN);
  assert.equal(timeAsk('work on it for a week').ms, 7 * DAY);
  assert.equal(timeAsk('you have half an hour').ms, 30 * MIN);
  assert.equal(timeAsk('you have 1.5 hours').ms, 1.5 * HOUR);
  // Clamped: at least a minute, at most a week.
  assert.equal(timeAsk('you have 5 seconds').ms, LEAST_MS);
  const long = timeAsk('you have 3 weeks');
  assert.equal(long.ms, MOST_MS);
  assert.ok(long.capped);
  // Not a time: no unit, or a number that isn't a span.
  assert.equal(timeAsk('make a game in 3D'), null);
  assert.equal(timeAsk('make a 2 player game'), null);
});

test('just a time is more time for the job; anything more is a new message', () => {
  assert.equal(onlyTime('you have 1 day').ms, DAY);
  assert.equal(onlyTime('ok, take 2 hours then').ms, 2 * HOUR);
  assert.equal(onlyTime('Mech-9, you have 1 day to make it better').ms, DAY);
  assert.equal(onlyTime('make a racing game, you have 1 day'), null);
  assert.equal(onlyTime('how do I cook rice in 20 minutes?'), null);
  assert.equal(onlyTime('hello'), null);
});

test('time labels', () => {
  assert.equal(spanLabel(MIN), '1 minute');
  assert.equal(spanLabel(90 * MIN), '1 hour 30 minutes');
  assert.equal(spanLabel(2 * DAY), '2 days');
  assert.equal(spanLabel(DAY + 3 * HOUR), '1 day 3 hours');
  assert.equal(leftLabel(30 * 1000), 'less than a minute');
  assert.equal(leftLabel(4 * MIN), '4 min');
  assert.equal(leftLabel(23 * HOUR + 59 * MIN), '23 h 59 min');
  assert.equal(leftLabel(2 * DAY + 5 * HOUR), '2 days 5 h');
  assert.equal(leftLabel(-5), 'no time');
});

test('what counts as a build (a job), and what is a question about one', () => {
  for (const yes of ['i want to make a game', 'Make a racing game. You have 1 hour', 'can you make me a calculator?', 'build a to-do list app', 'Create a website for my bakery']) {
    assert.ok(buildAsk(yes), yes);
  }
  for (const no of ['How do I make a game in Unity?', 'what is the best game?', 'How do I cook Ghana food?', 'Tell me a joke', 'explain how apps work']) {
    assert.ok(!buildAsk(no), no);
  }
  assert.equal(jobTitle('i want to make a racing game, you have 1 day'), 'Racing game');
  assert.equal(jobTitle('can you build me a calculator'), 'Calculator');
  assert.equal(jobTitle('Make a quiz app. You have 2 hours'), 'Quiz app');
  assert.ok(wants3d('make a realistic 3D racing game') && !wants3d('make a snake game'));
  const ask = improveAsk({ left: '23 h', round: 3 });
  assert.match(ask, /^\[Automatic message from the Amboola app, not typed by the person\] Round 3 of your job: you have 23 h left/);
  assert.match(ask, /```edit block/);
});

test('the names of the things an answer lists, for their pictures', () => {
  const ghana = 'Ghana has lots of tasty food! Here are some to try:\n\n- **Jollof rice**: rice cooked in a spicy tomato sauce.\n- **Fufu**: soft dough eaten with soup.\n- **Waakye**: rice and beans.\n- **Kelewele**: spicy fried plantain.\n- **Banku**: corn and cassava dough.\n\nStart with jollof rice!';
  assert.deepEqual(itemNames(ghana), ['Jollof rice', 'Fufu', 'Waakye', 'Kelewele', 'Banku']);
  // Steps and headings like Ingredients aren't things to see.
  const recipe = '### Ingredients\n- 2 cups rice\n### Steps\n1. **Boil the water**\n2. **Add the rice**\n- **Jollof rice**: the dish';
  assert.deepEqual(itemNames(recipe), ['Jollof rice']);
  assert.deepEqual(itemNames('1. Lion – the king\n2. Tiger – striped\n3. Cheetah – fast'), ['Lion', 'Tiger', 'Cheetah']);
  assert.equal(itemNames(Array.from({ length: 9 }, (_, i) => `- **Dish ${i}**: good`).join('\n')).length, 6);
  // Code isn't read.
  assert.deepEqual(itemNames('```\n- **Not this**: code\n```\n- **Fufu**: dough'), ['Fufu']);
  assert.ok(wantsItemPictures('How do I cook Ghana food?'));
  assert.ok(wantsItemPictures('what are the best dog breeds?'));
  assert.ok(!wantsItemPictures('What is 15% of 80?'));
});

test('apps an answer opens, with it ready', () => {
  const cook = appActions('How do I cook Ghana food?', '- **Jollof rice**: rice');
  assert.deepEqual(cook.map((a) => a.id), ['youtube', 'whatsapp']);
  assert.equal(cook[0].url, 'https://www.youtube.com/results?search_query=How%20do%20I%20cook%20Ghana%20food');
  assert.equal(cook[1].url, 'https://wa.me/?text=-%20Jollof%20rice%3A%20rice');
  assert.equal(appActions('where is the nearest pizza restaurant?')[0].id, 'maps');
  assert.ok(appActions('play me a song for running').some((a) => a.id === 'spotify'));
  assert.ok(appActions('remind me about the meeting tomorrow').some((a) => a.id === 'calendar'));
  assert.ok(appActions('write an email to my teacher', 'Dear teacher').some((a) => a.id === 'email' && a.url.startsWith('mailto:?subject=')));
  assert.deepEqual(appActions('What is 15% of 80?', '12'), []);
  assert.ok(appActions('how do I fix my bike chain and where is a bike shop near me, play music, remind me, news').length <= 4);
});

test("a bot answers on its 10-second clock, as itself; a job's build has no clock", () => {
  assert.equal(clockOf({ model: '4.4', level: 'fast', mode: 'chat', bot: 'dash' }), 'bot');
  assert.equal(openLimit({ model: '2.1', level: 'high', mode: 'chat', bot: 'dash' }), 8500);
  assert.equal(openLimit({ model: '4.4', level: 'fast', mode: 'chat' }), 900);
  assert.equal(openLimit({ model: '4.4', level: 'high', mode: 'coding', bot: 'mech9', job: true }), 0);
  const s = openSettings({ model: '2.1', level: 'medium', mode: 'chat', bot: 'dash', device: 'webgpu' });
  assert.equal(s.limitMs, 8500);
  assert.ok(s.maxTokens > 0 && s.maxTokens <= 800);
  const messages = openAsk({ name: 'Kofi' }, [{ role: 'user', content: 'How do I cook Ghana food?' }], { model: '2.1', level: 'medium', mode: 'chat', bot: 'dash', timed: true, budget: 6000 });
  const system = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n');
  assert.match(system, /You are Dash, an AMBOOLA bot in Amboola Bot/);
  assert.match(system, /start each line with its name in bold/);
  // Claude, as a bot (inside Claude or with the server), gets the long version.
  const claude = buildSystemPrompt({ name: 'Kofi', interests: [], apps: [] }, { model: 'claude', level: 'fast', mode: 'chat', bot: 'dash', webSearch: false }).context;
  assert.match(claude, /## Amboola Bot/);
  assert.match(claude, /Dash/);
  // Not for a job's code: that's the usual coding prompt.
  const coding = buildSystemPrompt({ name: 'Kofi', interests: [], apps: [] }, { model: 'claude', level: 'high', mode: 'coding', bot: 'mech9', webSearch: false }).context;
  assert.doesNotMatch(coding, /## Amboola Bot/);
  assert.equal(botPrompt(botOf('medicv'), { short: true }).includes('Medic-V'), true);
  assert.match(botOf('medicv').persona, /doctor/);
});

// You start with no bots, and make each one from a look, with a name.
test('Add a bot: its pictures are there', () => {
  for (const f of ['add.webp', 'add-face.webp']) assert.ok(fs.statSync(new URL(`../bots/${f}`, import.meta.url)).size > 1000, f);
});

test("a bot's name: letters, numbers, spaces and -, up to 16, not one you already have", () => {
  assert.equal(NAME_MOST, 16);
  assert.equal(cleanName('  Rover   the  Great '), 'Rover the Great');
  for (const good of ['Rover', 'R2', 'Mech-9', 'Ama Kofi', 'Ünal', 'Kwame-2', '9 Lives', 'José']) assert.equal(nameProblem(good), '', good);
  assert.equal(nameProblem(''), 'Give your bot a name');
  assert.equal(nameProblem('   '), 'Give your bot a name');
  assert.equal(nameProblem('A very long name here'), 'A name can have 16 letters at most');
  assert.equal(nameProblem('Sixteen letters!'), 'Use letters, numbers, spaces and - only');
  assert.equal(nameProblem('Exactly sixteen1'), '');
  for (const bad of ['<b>', 'Rover!', 'a"b', "it's", '-Rover', 'a/b', 'x&y']) assert.equal(nameProblem(bad), 'Use letters, numbers, spaces and - only', bad);
  assert.equal(nameProblem('rover', ['Dash', 'Rover']), 'You already have a bot called that');
  assert.equal(nameProblem(' ROVER ', ['Rover']), 'You already have a bot called that');
  assert.equal(nameProblem('Rover 2', ['Rover']), '');
});

test('your bots as saved: known looks only, each once, with a name that works', () => {
  assert.deepEqual(cleanMine(undefined), []);
  assert.deepEqual(cleanMine('nope'), []);
  const mine = cleanMine([{ id: 'scout4x', name: ' Rover ', madeAt: 5 }, { id: 'nobody', name: 'X' }, { id: 'scout4x', name: 'Again' }, { id: 'dash', name: '<script>' }, { id: 'mech9', name: 'rover' }, null]);
  assert.deepEqual(mine, [
    { id: 'scout4x', name: 'Rover', madeAt: 5 },
    { id: 'dash', name: 'Dash', madeAt: 0 }, // a name that doesn't work: the look's own
    { id: 'mech9', name: 'Mech-9', madeAt: 0 }, // a name already used: the look's own
  ]);
});

test('someone who used Amboola Bot before keeps the bots they talked to or gave jobs', () => {
  assert.deepEqual(startingBots([]), []);
  assert.deepEqual(startingBots([{ title: 'An Amboola AI chat' }]), []);
  const kept = startingBots([{ bot: 'mech9', work: { state: 'done' } }, { bot: 'dash' }, { bot: 'dash' }, { bot: 'nobody' }, null]);
  assert.deepEqual(kept.map((b) => [b.id, b.name]), [['mech9', 'Mech-9'], ['dash', 'Dash']]);
});

test("a bot you made goes by its name everywhere, also in the model's instructions", () => {
  try {
    assert.deepEqual(myBots(), []);
    assert.ok(!isMine('scout4x'));
    setMine([{ id: 'scout4x', name: 'Rover', madeAt: 1 }, { id: 'titanr', name: 'Big Tom', madeAt: 2 }, { id: 'dash', name: 'Dash', madeAt: 3 }]);
    assert.deepEqual(myBots().map((b) => b.name), ['Rover', 'Big Tom', 'Dash']);
    assert.ok(isMine('scout4x') && !isMine('core1'));
    const rover = botOf('scout4x');
    assert.equal(rover.name, 'Rover');
    assert.equal(rover.look, 'Scout-4X');
    assert.equal(rover.id, 'scout4x');
    assert.equal(spriteUrl(rover), 'bots/sprites/scout4x.webp');
    // Where its about says its name, it says yours.
    assert.equal(botOf('titanr').about, 'Huge and steady. Give Big Tom a big job and a time.');
    assert.equal(BOTS.find((b) => b.id === 'titanr').name, 'Titan-R'); // the look itself stays as it is
    // The instructions name it: the open models' short version and Claude's long one.
    const messages = openAsk({ name: 'Kofi' }, [{ role: 'user', content: 'Where do penguins live?' }], { model: '2.1', level: 'medium', mode: 'chat', bot: 'scout4x', timed: true, budget: 6000 });
    const system = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n');
    assert.match(system, /You are Rover, an AMBOOLA bot in Amboola Bot/);
    assert.doesNotMatch(system, /Scout-4X/);
    const claude = buildSystemPrompt({ name: 'Kofi', interests: [], apps: [] }, { model: 'claude', level: 'fast', mode: 'chat', bot: 'titanr', webSearch: false }).context;
    assert.match(claude, /Right now you are Big Tom, one of the AMBOOLA bots/);
    assert.doesNotMatch(claude, /Titan-R/);
    // A bot you didn't make keeps the look's name.
    assert.equal(botOf('core1').name, 'Core-1');
  } finally {
    setMine([]);
  }
  assert.equal(botOf('scout4x').name, 'Scout-4X');
});

// With the screen off, a job's games get their code checked without running (bots/check.js).
const page = (body, attrs = '') => `<!DOCTYPE html>\n<html>\n<body>\n<canvas id="c"></canvas>\n<script${attrs}>\n${body}\n</script>\n</body>\n</html>`;

test('with the screen off: a game that reads fine has no mistakes', async () => {
  assert.deepEqual(await codeProblems(page('const c = document.getElementById("c");\nfunction loop() { requestAnimationFrame(loop); }\nloop();')), []);
  // A module, with imports over several lines, exports, import.meta and await at the top.
  const module = "import * as THREE from 'three';\nimport {\n  world,\n  car\n} from 'amboola3d';\nimport './extra.js';\nconst w = await world(import.meta.url);\nexport const speed = 1;\nexport function go() { return car; }\nexport default w;\nexport { w as scene };";
  assert.deepEqual(await codeProblems(page(module, ' type="module"')), []);
  assert.deepEqual(await codeProblems(page("export * from './parts.js';", ' type="module"')), []);
});

test('with the screen off: a mistake is found, with its line', async () => {
  const [p, more] = await codeProblems(page('let x = 1;\nfunction go( {\n  x++;\n}\ngo();'));
  assert.equal(more, undefined);
  assert.equal(p.kind, 'syntax');
  assert.match(p.message, /^SyntaxError: /);
  assert.equal(p.line, 8);
  assert.equal(p.at, 'x++;');
  const [m] = await codeProblems(page("import * as THREE from 'three';\nconst s = new THREE.Scene();\ns.add(;", ' type="module"'));
  assert.equal(m.line, 8);
  assert.equal(m.at, 's.add(;');
  // Two scripts, each checked; the second one's line counts from the top of the page.
  const two = `${page('let a = 1;')}\n<script>\nlet 5x = 1;\n</script>`;
  const found = await codeProblems(two);
  assert.equal(found.length, 1);
  assert.equal(two.split('\n')[found[0].line - 1], 'let 5x = 1;');
});

test("with the screen off: the code is only read, never run", async () => {
  globalThis.ranIt = 0;
  const found = await codeProblems(page('}); globalThis.ranIt = 1; (function () {'));
  assert.equal(found.length, 1);
  assert.equal(globalThis.ranIt, 0);
  assert.deepEqual(await codeProblems(page('globalThis.ranIt = 2;')), []);
  assert.equal(globalThis.ranIt, 0);
  delete globalThis.ranIt;
});

test('with the screen off: only the page\'s own scripts are read', async () => {
  const html = '<script type="importmap">{"imports": {"three": "./three.js"}}</script>\n<script src="game.js"></script>\n' +
    '<script type="x-shader/x-vertex">void main() { gl_Position = vec4(1.0); }</script>\n<script type="application/json">{"a": 1}</script>\n<script type="text/javascript">let ok = 1;</script>';
  assert.deepEqual(scriptsOf(html).map((s) => s.code), ['let ok = 1;']);
  assert.deepEqual(await codeProblems(html), []);
  assert.deepEqual(await codeProblems('no scripts at all'), []);
  // Where code can't be compiled at all (a page's security rules), nothing is reported.
  const real = globalThis.Function;
  globalThis.Function = function () { throw new EvalError('Code generation from strings disallowed for this context'); };
  let checking;
  try { checking = codeProblems(page('let x = 1;')); } finally { globalThis.Function = real; }
  assert.equal(await checking, null);
});
