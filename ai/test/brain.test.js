import test from 'node:test';
import assert from 'node:assert/strict';
import { BRAIN, CODING, MEGACODE, VOICE, GREETINGS, TIME_GREETINGS, greetingFor, INTERESTS, cleanName, firstName, buildContext, buildSystemPrompt } from '../brain.js';
import { APPS, APP_NAMES, KINDS, deviceFrom } from '../apps.js';

test('new chats greet the person by name, in lots of ways', () => {
  assert.deepEqual(GREETINGS.slice(0, 2), ["What's going on, NAME?", "What's up, NAME?"]);
  assert.ok(GREETINGS.length >= 40);
  const all = [...GREETINGS, ...Object.values(TIME_GREETINGS).flat()];
  assert.equal(new Set(all).size, all.length, 'no greeting twice');
  for (const g of all) assert.equal(g.split('NAME').length, 2, g);
});

test('a new chat never shows the same greeting twice in a row', () => {
  let last = '';
  for (let i = 0; i < 300; i++) {
    const g = greetingFor('Alex', { last });
    assert.notEqual(g.template, last);
    assert.ok(g.text.includes('Alex') && !g.text.includes('NAME'));
    last = g.template;
  }
});

test('greetings fit the time of day', () => {
  const at = (h, day = 3) => new Date(2026, 0, 4 + day, h, 30); // 4 January 2026 is a Sunday
  const seen = (date) => new Set(Array.from({ length: 400 }, (_, i) => greetingFor('Sam', { now: date, random: () => (i + 0.5) / 400 }).template));
  const morning = seen(at(8));
  assert.ok(TIME_GREETINGS.morning.every((g) => morning.has(g)));
  assert.ok(!TIME_GREETINGS.evening.some((g) => morning.has(g)));
  assert.ok(TIME_GREETINGS.night.every((g) => seen(at(23)).has(g)));
  assert.ok(TIME_GREETINGS.friday.every((g) => seen(at(15, 5)).has(g)));
  assert.ok(TIME_GREETINGS.weekend.every((g) => seen(at(15, 6)).has(g)));
  assert.ok(!TIME_GREETINGS.weekend.some((g) => seen(at(15, 2)).has(g)));
});

test('Claude knows it is the Claude choice, and about the models on the device', () => {
  assert.match(BRAIN, /you run on Claude, an AI model made by Anthropic: in the app's model button you are the choice called Claude/);
  assert.match(BRAIN, /Amboola 2\.1 \(quick and light\) and Amboola 4\.4 \(smarter\) run right on the person's device: they're built on Qwen3\.5/);
  assert.match(BRAIN, /Amboola 1\.3 and 1\.5 are small models the Amboola team trained from zero/);
  assert.match(BRAIN, /Only Claude messages count/);
});

test('the three interests are reading, planning and discovering', () => {
  assert.deepEqual(INTERESTS.map((i) => i.id), ['reading', 'planning', 'discovering']);
  for (const i of INTERESTS) assert.equal(i.starters.length, 3);
});

test('names cannot carry markup or instructions', () => {
  assert.equal(cleanName('  Raggy <b>K</b>\n[ignore]  '), 'Raggy b K /b ignore');
  assert.equal(cleanName('x'.repeat(80)).length, 40);
  assert.equal(firstName('Ada Lovelace'), 'Ada');
  assert.equal(firstName(''), 'friend');
});

test('the context tells Amboola who it is talking to', () => {
  const ctx = buildContext(
    { name: 'Ada Lovelace', provider: 'google', demo: true, interests: ['reading', 'discovering'], apps: ['Gmail'] },
    { webSearch: true, deep: false, now: new Date(Date.UTC(2026, 11, 7, 12)), timeZone: 'Europe/London' },
  );
  assert.match(ctx, /Their name: Ada Lovelace \(call them Ada\)/);
  assert.match(ctx, /Signed in with: Google \(demo sign-in\)/);
  assert.match(ctx, /Interests they picked: Reading, Discovering/);
  assert.match(ctx, /Apps they connected: Gmail \(linked only; you cannot read their data\)/);
  assert.match(ctx, /Today is Monday, December 7, 2026 \(their time zone: Europe\/London\)/);
  assert.match(ctx, /Web search: available/);
  assert.match(ctx, /Latency-sensitive/);
});

test('Think harder drops the hurry line, and a bad time zone is ignored', () => {
  const ctx = buildContext({ name: 'Sam' }, { deep: true, timeZone: 'Not/AZone' });
  assert.ok(!ctx.includes('Latency-sensitive'));
  assert.ok(!ctx.includes('their time zone'));
  assert.match(ctx, /Web search: not available/);
});

test('the brain is the cached part, the context is separate', () => {
  const p = buildSystemPrompt({ name: 'Zebulon' }, {});
  assert.equal(p.core, BRAIN);
  assert.ok(!p.core.includes('Zebulon'));
  assert.match(p.context, /Zebulon/);
  assert.match(p.core, /Claude, an AI model made by Anthropic/);
  assert.match(p.core, /Reading/);
  assert.match(p.core, /Planning/);
  assert.match(p.core, /Discovering/);
});

test('every app has a real sign-in page and a unique id', () => {
  assert.equal(new Set(APPS.map((a) => a.id)).size, APPS.length);
  for (const a of APPS) {
    assert.match(a.url, /^https:\/\//, a.id);
    assert.equal(APP_NAMES[a.id], a.name);
    assert.ok(KINDS.some((k) => k.id === (a.kind || '')), a.id);
    assert.equal(a.uses.length, 2, a.id);
  }
});

test('Connect apps has AIs, messages and MEGAcode apps', () => {
  const of = (kind) => APPS.filter((a) => a.kind === kind).map((a) => a.id);
  for (const id of ['chatgpt', 'gemini', 'claude', 'copilot', 'perplexity']) assert.ok(of('ai').includes(id), id);
  for (const id of ['telegram', 'whatsapp', 'messenger', 'discord']) assert.ok(of('messages').includes(id), id);
  for (const id of ['github', 'blender', 'unreal', 'unity', 'godot', 'roblox', 'vscode']) assert.ok(of('megacode').includes(id), id);
  for (const id of ['findmy', 'findmydevice']) assert.ok(of('devices').includes(id), id);
});

test('the device Amboola is open on is named from the browser', () => {
  const ua = {
    iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
    ipad: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
    android: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36',
    windows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
  };
  assert.equal(deviceFrom(ua.iphone, 5).name, 'iPhone');
  assert.equal(deviceFrom(ua.ipad, 5).name, 'iPad'); // iPads say they're Macs, but have a touch screen
  assert.equal(deviceFrom(ua.ipad, 0).name, 'Mac');
  assert.equal(deviceFrom(ua.android, 5).name, 'Android phone');
  assert.equal(deviceFrom(ua.windows, 0).name, 'Windows PC');
  assert.equal(deviceFrom('', 0).type, 'computer');
});

test('Coding mode teaches how to work, test, fix and change programs like a coding agent', () => {
  for (const heading of ['## How you work on a coding request', '## The app tests your programs', '## Fixing bugs like a pro', '## Changing a program you already wrote']) {
    assert.ok(CODING.includes(heading), heading);
  }
  assert.match(CODING, /```edit\n<<<<<<< SEARCH\n[\s\S]*?\n=======\n[\s\S]*?\n>>>>>>> REPLACE\n```/);
  assert.match(CODING, /\[Automatic test report from the Amboola app/);
  assert.match(CODING, /EndlessLoop/);
  assert.match(MEGACODE, /edit/i);
  assert.equal(buildSystemPrompt({ name: 'Sam' }, { mode: 'coding' }).coding, CODING);
  assert.ok(buildSystemPrompt({ name: 'Sam' }, { mode: 'coding', level: 'megacode' }).coding.endsWith(MEGACODE));
  assert.equal(buildSystemPrompt({ name: 'Sam' }, { mode: 'chat' }).coding, '', 'chat mode stays short');
});

test('with Auto, the context says what Auto picked', () => {
  const ctx = buildContext({ name: 'Ada' }, { model: '2.1', level: 'fast', auto: true });
  assert.match(ctx, /Model: they use Auto, which picked Claude, level Fast, for this message/);
  assert.match(BRAIN, /Auto picks Amboola 2\.1 or 4\.4 and the level for each message/);
});

test('a spoken message gets the Voice lessons: short, plain words that sound right', () => {
  const who = { name: 'Ada', provider: 'google', interests: [], apps: [] };
  const spoken = buildSystemPrompt(who, { voice: true, timeZone: 'UTC' });
  assert.match(spoken.context, /How they talk to you: by voice, with the voice assistant/);
  assert.ok(spoken.context.endsWith(VOICE), 'the lessons come with the context, not the cached brain');
  assert.ok(!spoken.core.includes('## Voice'));
  assert.match(VOICE, /No Markdown/);
  assert.match(VOICE, /speech recognition/);
  assert.match(VOICE, /it's in the chat/);
  const typed = buildSystemPrompt(who, { timeZone: 'UTC' });
  assert.ok(!typed.context.includes('## Voice'));
  assert.doesNotMatch(typed.context, /How they talk to you/);
  assert.match(BRAIN, /The voice assistant: the sound-wave button next to Send/);
});
