// Amboola Bot (bots/bots.js, open/prompt.js, brain.js): the nine bots, the time a message gives a
// job, what counts as a build, the names of the things an answer lists, the apps it opens, and
// the bot's 10-second clock for answers.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  BOTS, DEFAULT_BOT, isBot, botOf, faceUrl, spriteUrl, botPrompt, timeAsk, withoutTime, onlyTime, spanLabel, leftLabel,
  buildAsk, wants3d, jobTitle, improveAsk, wantsItemPictures, itemNames, appActions, MOST_MS, LEAST_MS,
} from '../bots/bots.js';
import { openLimit, clockOf, openSettings, openAsk } from '../open/prompt.js';
import { buildSystemPrompt } from '../brain.js';

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

test('nine bots, each with its picture, face, eyes, moves and things to ask', () => {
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
