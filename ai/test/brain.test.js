import test from 'node:test';
import assert from 'node:assert/strict';
import { BRAIN, CODING, MEGACODE, VOICE, GREETINGS, INTERESTS, cleanName, firstName, buildContext, buildSystemPrompt } from '../brain.js';
import { APPS, APP_NAMES } from '../apps.js';

test('new chats greet the person by name', () => {
  assert.deepEqual(GREETINGS, ["What's going on, NAME?", "What's up, NAME?"]);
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
  }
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
  assert.match(ctx, /Model: they use Auto, which picked Amboola 2\.1, level Fast, for this message/);
  assert.match(BRAIN, /Auto, the third choice/);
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
