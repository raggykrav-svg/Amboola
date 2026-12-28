// What Amboola 2.1, 4.4 and 4.5 read before they answer: who they are, who they're
// talking with, the time, and how long and how carefully to answer. They are small
// models (0.8, 2 and 4 billion parameters), so this is much shorter than the
// instructions Claude gets (brain.js): long instructions slow a small model down on
// a phone and confuse it.
//
// The instructions come in two parts. The first stays the same from question to question
// (for one person, model, mode and day): who they are and how to answer. The worker reads
// it once and keeps what it read (open/worker.js), because reading is the slow part on
// every device. The second changes with each question: the time when it's asked about,
// the app when it's asked about, the facts found, and how long to answer. It comes last,
// where a small model follows it best.

import { firstName, VOICE } from '../brain.js';
import { botOf, botPrompt, isBot } from '../bots/bots.js';

const BASES = { '2.1': 'Qwen3.5 0.8B', '4.4': 'Qwen3.5 2B', '4.5': 'Qwen3.5 4B' };

// The last line of the instructions: how long to answer. Small models follow what
// they read last best.
const LENGTH = {
  fast: 'Length: reply in at most three short sentences, unless they ask for something longer.',
  medium: 'Length: reply in at most two short paragraphs or a short list, unless they ask for something longer.',
  high: 'Length: give a complete, well-organized answer, and write long texts in full when asked.',
  megacode: 'Length: build the whole thing, complete.',
};
// In Coding mode: how big a program to write.
const CODE_LENGTH = {
  fast: 'Length: a small, simple program (under 100 lines) that works, or a short answer to a question.',
  medium: 'Length: a complete program of a sensible size, or a short answer to a question.',
  high: 'Length: build the whole thing, complete and polished.',
  megacode: 'Length: build the whole thing, complete and polished.',
};
// Amboola 4.4 answers on a clock on Fast (1 second) and Medium (2 seconds): an answer
// that fits in the time.
const TIMED_LENGTH = {
  fast: 'Length: one or two short sentences.',
  medium: 'Length: a short paragraph of at most four sentences, or a short list.',
};
// On a slow device (the processor) fewer words fit in the time: there it's asked for one
// short sentence, so it doesn't start a list it can't finish ("Here are three tips…").
const TIMED_SHORT = 'Length: one short sentence, with no heading and no list, even when they ask for several things: put the most useful point in it.';
const SHORT_FITS = 24; // tokens of answer that fit in the time: under this, one short sentence
const FEW_FITS = 48; // under this, one or two (Fast's length) at Medium too
// For a question of fact or a sum, short is right: a small model that keeps going
// starts making things up.
const FACT_LENGTH = 'Length: answer in one to three sentences, unless they ask for more.';
// For a sum, the answer alone: a small model's explanations of sums are often wrong.
const MATH_LENGTH = 'Length: one short sentence with the answer, unless they ask how to work it out.';
// Amboola Bot's answers (../bots/): short, for easy everyday questions, in about 10 seconds.
const BOT_LENGTH = 'Length: a short answer: a few short paragraphs, or a short list of at most six items, about 150 words in all.';
const BOT_FITS = 110; // tokens of answer that fit in the time: under this, Medium's length

// The facts the app found for the newest message (facts/facts.js): from Amboola's fact
// book, the calculator or Wikipedia. They go in the instructions, and the model is told
// to answer from them. most: at most this many characters of facts (on the clock): the
// first fact always stays, cut to its first sentences when it's long.
function factsPart(found, most = Infinity) {
  const facts = fitFacts(found?.facts || [], most);
  if (found?.kind === 'math' && facts.length) {
    return `The calculator worked this out, and it is right: ${facts[0].text.replace(/^Calculator: /, '')}. Reply with this answer, like "${facts[0].text.replace(/^Calculator: /, '')}." Show the steps only if they asked how.`;
  }
  if (!facts.length) {
    return found?.kind === 'fact' ? "This is a question of fact, and no checked facts were found for it. Answer in one short sentence with only what you are sure of, and don't add numbers or dates they didn't ask for. If you aren't sure of the answer, say so instead of guessing." : '';
  }
  return `Facts for this question (checked, so trust them over what you remember):
${facts.map((f) => `- ${f.text}`).join('\n')}
Answer from these facts: give the answer in your first sentence, and say only what these facts say. Don't add other facts, numbers or dates, and never contradict these.`;
}

// The facts that fit in `most` characters, in their order (the best first).
function fitFacts(facts, most) {
  if (!(most < Infinity)) return facts;
  const out = [];
  let left = most;
  for (const f of facts) {
    if (f.text.length <= left) {
      out.push(f);
      left -= f.text.length;
    } else {
      if (!out.length) out.push({ ...f, text: sentencesUpTo(f.text, Math.max(left, 200)) });
      break;
    }
  }
  return out;
}

// The first sentences of a text that fit in `most` characters (at least the first one, cut short).
function sentencesUpTo(text, most) {
  let out = '';
  for (const s of String(text).split(/(?<=[.!?])\s+/)) {
    if ((out ? out.length + 1 : 0) + s.length > most) break;
    out = out ? `${out} ${s}` : s;
  }
  return out || `${String(text).slice(0, most).replace(/\s+\S*$/, '')}…`;
}
const isFactual = (found) => found?.kind === 'fact' || found?.kind === 'math';

const CODING = `Coding mode:
- For a web page, app or game, write the whole program in one \`\`\`html code block: HTML, CSS and JavaScript together in one file, with no outside files or libraries, so the app can run and test it. One sentence before the block says what it is; a short list after it says how to use it.
- Make it work on a phone and a computer: touch buttons as well as keys, and a page that fits the screen.
- To change a program, or to fix the errors the app's test found, write the whole new program again in one \`\`\`html block.
- For other languages, use a code block named after the language and say briefly how to run it.`;
// (In December 2026 4.4 was also taught to write its program's test steps first, a ```test
// block the app plays (program.js: parseTest), but on held-out tasks at Medium it wrote fewer
// working programs that way (the numbers are in the README), so it has this lesson too.)

// Amboola 4.5 makes realistic 3D games with Amboola's 3D kit (../kit3d/amboola3d.js), which
// the app gives every program that imports it (../kit3d/imports.js). The example is a whole
// game, because a small model copies a whole example best. Keep it in step with the kit.
const KIT3D = `Realistic 3D games: for a 3D game, or a game that should look real (driving, racing, flying, walking or running around a world or a city), use Amboola's 3D kit. It makes the sky and sun, light and shadows, ground, roads, trees, rocks, buildings, cars, people and planes look real, and it has the start screen, score, timer, game over, sound and touch buttons. The app gives programs the kit (and Three.js), so it is the one outside file allowed. Write the whole game in one \`\`\`html block, like this:
<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Sunset Racer</title></head>
<body><script type="module">
import { Game, THREE } from 'amboola3d';
const game = new Game({ title: 'Sunset Racer', help: 'Arrows or WASD to drive, Space to drift. Get 20 coins in 60 seconds!', sky: 'sunset', ground: 'grass' });
game.road({ shape: 'loop', size: 600 });
game.trees({ count: 200 });
const car = game.car({ color: 'red' });
game.drive(car, { top: 240 });
const coins = game.coins({ count: 20 });
game.collect(car, coins, () => { game.addScore(1); if (game.score === 20) game.win('You got them all!'); });
game.timer(60, () => game.over('Time is up!'));
</script></body></html>
The kit (sizes in metres, times in seconds, and forward is -z):
- new Game({ title, help, sky: 'day'|'sunset'|'night'|'cloudy', ground: 'grass'|'sand'|'snow'|'dirt'|'rock'|'city' }) makes the world, with a Start button that starts the game.
- game.road({ shape: 'straight'|'loop', length, size, width }), game.trees({ count, area, kind: 'leafy'|'pine' }), game.rocks({ count, area }), game.buildings({ count, area, height: [min, max] }), game.mountains({ hills }) (big mountains far away all round; planes crash into them).
- game.box({ size: [w, h, d], at: [x, y, z], color, metal, rough, glow }) for walls, crates, steps and platforms (people stand on them, cars bump into them); game.ball({ radius, at, color }).
- game.car({ color, kind: 'sports'|'suv'|'police', at }), then game.drive(car, { top }) to drive it with the arrows or WASD (Space drifts); top is in km/h.
- game.player({ color, at }) makes a person, then game.walk(person, { speed, jump }): the arrows or WASD walk, Space jumps, Shift runs.
- game.plane({ color, at }), then game.fly(plane, { speed }): up and down climb and dive, left and right turn; speed is in km/h.
- The player moves only with game.drive, game.walk or game.fly, which also give the controls and the camera: always use one, and don't move the player yourself.
- game.coins({ count, area, height }), game.rings({ count, gap }) (to fly through) and game.checkpoints({ count }) (gates along the road) give lists of things to collect; game.collect(who, things, (thing) => { ... }) runs when who touches one, and it disappears.
- game.hits(a, b, () => { ... }) runs when a starts touching b; b may be a list, or what game.trees(), game.rocks() or game.buildings() made. In onUpdate, game.hits(a, b) is true while they touch. game.onUpdate((dt) => { ... }) runs your rules every frame while the game is played. game.key('left'|'right'|'up'|'down'|'jump'|'boost') is true while that key or touch button is held.
- game.addScore(n), game.score, game.timer(seconds, () => { ... }), game.message(text), game.setText('tr', text), game.over(text), game.win(text).
- Every thing has .position (x, y, z) and .rotation.y. For anything more, game.scene, game.camera and THREE are plain Three.js.`;
// 4.5's lessons: 4.4's, where "no outside files" leaves room for the kit, and the kit's.
const withKit = (lesson) => `${lesson.replace('with no outside files or libraries,', "with no outside files or libraries (only Amboola's 3D kit, below),").replace('- A game draws on one <canvas>', '- A 2D game draws on one <canvas>')}\n\n${KIT3D}`;

// Amboola 4.4's pro builds (High in Coding mode, and MEGAcode): it plans, writes, tests,
// fixes and reviews, so it gets a fuller lesson in writing programs that work. It's in the
// first part of the instructions, so it's read once, not with every step.
const CODING_PRO = `Coding mode (pro build): you plan a program, write it, and fix and improve it after the app tests it.
- For a web page, app or game, write the whole program in one \`\`\`html code block: HTML, CSS and JavaScript together in one file, with no outside files or libraries, so the app can run and test it. One sentence before the block says what it is; a short list after it says how to use it.
- Build every feature in the plan, completely: no "TODO", no empty functions, no placeholders.
- Shape: <!DOCTYPE html>, <meta name="viewport" content="width=device-width, initial-scale=1">, one <style> in the head, the page's elements, then one <script> at the end of the body. Use const and let, and clear names.
- Make it work on a phone and a computer: a page that fits the screen, touch and click as well as keys, and buttons big enough for a finger.
- A game draws on one <canvas> that fills the window, with one loop:
  const canvas = document.querySelector('canvas'), ctx = canvas.getContext('2d');
  function resize() { canvas.width = innerWidth; canvas.height = innerHeight; }
  addEventListener('resize', resize); resize();
  const keys = {}; addEventListener('keydown', (e) => { keys[e.key] = true; }); addEventListener('keyup', (e) => { keys[e.key] = false; });
  let state = 'start', last = 0;
  function loop(t) { const dt = Math.min(0.05, (t - last) / 1000); last = t; if (state === 'playing') update(dt); draw(); requestAnimationFrame(loop); }
  requestAnimationFrame(loop);
  It has a start screen, a score on the screen, a game over screen and a way to play again.
- An app keeps what the person types or saves in localStorage, checks input before using it, and says kindly when something is empty or wrong.
- Before you finish: every function you call is defined, every element you look up is in the HTML, and every ( [ { is closed.
- To change a program or fix it, send only the changes, in an \`\`\`edit block (several pairs can go in one):
  <<<<<<< SEARCH
  lines copied exactly from the program as it is now
  =======
  the new lines
  >>>>>>> REPLACE
  Write the whole program again in one \`\`\`html block only when most of it changes.
- For other languages, use a code block named after the language and say briefly how to run it.`;

// The first step of a pro build: the plan, which the next steps follow and check.
export const PLAN_ASK = `Before writing any code, plan the program. Reply with only the plan, no code, in this shape:
**Name:** a short name
**Features:**
- each thing it will do: everything that was asked for, and what makes it complete (a start, a score, a way to restart, saving)
**Controls:** keys, mouse and touch
**Look:** colors and layout
**Parts:** the main functions the code will have
Keep it under 16 lines.`;
export const WRITE_ASK = 'Good plan. Now write the whole program in one ```html block, with every feature in the plan.';
// After a pro build passes its test: check it against the plan.
export const REVIEW_ASK = `[Automatic review from the Amboola app, not typed by the person] The program passed its test. Now check it against your plan, feature by feature: is each one really in the code, and does it work? Look for missing features, buttons that do nothing, things that can't be reached on a phone, and text that says something the program doesn't do. Fix what you find with \`\`\`edit blocks whose SEARCH text is copied exactly from the program as it is now, and say in a sentence what you changed. If everything in the plan is there and works, reply with only: All done.`;

// Is this a pro build? Amboola 4.4 or 4.5 at High in Coding mode, or at MEGAcode.
export const openPro = (c = {}) => (c.model === '4.4' || c.model === '4.5') && (c.level === 'megacode' || (c.level === 'high' && c.mode === 'coding'));

const APP = `About the Amboola AI app (only when they ask about it):
- The model button under the message box picks the model: Amboola 2.1 (quick and light), Amboola 4.4 (smarter) and Amboola 4.5 (the strongest, for realistic 3D games; it needs a graphics chip) run on the device; Amboola 1.3 and 1.5 are small models the Amboola team trained from zero; Claude, by Anthropic, needs a Claude key; Auto picks the model for each message. Double-click a model for its levels: Fast, Medium, High and MEGAcode (games and apps; it needs GitHub connected).
- The apps button in the bottom-left corner connects apps and finds devices. The settings button next to it shows the models on this device, usage limits (only Claude counts), the voice and the account.`;
// Words that mean the message is about the app itself.
const ABOUT_APP = /\b(amboola|models?|levels?|megacode|auto|settings?|limits?|usage|connect\w*|apps?|github|voice|claude|download\w*|offline|button|1\.[35]|2\.1|4\.[45])\b/i;

// Words that mean the message asks about the time of day (the date is always there).
const ABOUT_TIME = /\b(time|clock|hours?|o'?clock|minutes?|morning|afternoon|evening|tonight|noon|midnight|[ap]\.?m\.?)\b/i;

function when(opts) {
  const now = opts.now instanceof Date ? opts.now : new Date();
  let timeZone = opts.timeZone;
  try { new Intl.DateTimeFormat('en-US', { timeZone }); } catch { timeZone = undefined; }
  return {
    timeZone,
    today: new Intl.DateTimeFormat('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone }).format(now),
    time: new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone }).format(now),
  };
}
const isCodingAsk = (opts) => opts.mode === 'coding' || opts.level === 'megacode';

// The first part of the instructions, the same from question to question: who it is, the
// date, how to answer, and how to code (Coding mode) or talk (voice). opts as for openSystem.
export function openFixed(profile = {}, opts = {}) {
  const model = Object.hasOwn(BASES, opts.model ?? '') ? opts.model : '2.1';
  const name = firstName(profile.name);
  const parts = [
    `You are Amboola ${model}, the AI assistant in the Amboola AI app. You are talking with ${name}.`,
    `Who you are: Amboola ${model}, made by the Amboola team and built on ${BASES[model]}, a free open model from Alibaba's Qwen team. You run right on ${name}'s device, so you are free and private and work offline. You are not ChatGPT, Claude or a person.`,
    `Today is ${when(opts).today}.`,
    `How to answer:
- Answer exactly what ${name} asked, in the language they wrote in, and stay on that topic. Don't add a greeting or talk about yourself unless asked.
- Be warm, clear and honest. Never make up facts, numbers, quotes, books or links; if you aren't sure, say so.
- You can explain things, help with homework (help them understand), plan, give ideas and kind advice, write stories, poems and messages, translate, do math and write code.
- Keep it right for all ages. Kindly refuse anything that could seriously hurt someone (weapons, drugs, hacking, scams, self-harm). If someone may be in danger, gently tell them to talk to a trusted adult or call the emergency number (911 in the US, 999 in the UK, 112 in the EU; 988 in the US for crisis help).
- Use simple Markdown: short paragraphs, **bold** for key words, lists for steps, and code in code blocks named after the language.`,
  ];
  if (isCodingAsk(opts)) {
    const lesson = openPro(opts) ? CODING_PRO : CODING;
    parts.push(model === '4.5' ? withKit(lesson) : lesson);
  }
  if (opts.voice) parts.push(VOICE);
  return parts.join('\n\n');
}

// What the worker keeps: the first part, as it starts the instructions.
export const openPrefix = (profile = {}, opts = {}) => `${openFixed(profile, opts)}\n\n`;

// The instructions. profile: { name }. opts: { model: '2.1'|'4.4'|'4.5', level, mode:
// 'chat'|'coding', voice, now: Date, timeZone, ask: the person's newest message, facts,
// factsIn, timed: true when it answers on a clock (4.4 on Fast and Medium), fits: how many
// tokens of answer fit in that time on this device (openWriting), factsMost: at most this
// many characters of facts, pictures: what the app says about the pictures from the web
// it shows with the answer (pictureNote in ../pictures.js) }.
export function openSystem(profile = {}, opts = {}) {
  const level = Object.hasOwn(LENGTH, opts.level ?? '') ? opts.level : 'medium';
  const coding = isCodingAsk(opts);
  const ask = String(opts.ask || '');
  const { time, timeZone } = when(opts);
  const parts = [];
  if (ABOUT_TIME.test(ask)) parts.push(`The time is ${time}${timeZone ? ` (${timeZone})` : ''}.`);
  if (ABOUT_APP.test(ask)) parts.push(APP);
  const facts = coding || opts.factsIn === 'user' ? '' : factsPart(opts.facts, opts.factsMost);
  if (facts) parts.push(facts);
  if (opts.pictures && !coding) parts.push(opts.pictures);
  const brief = !coding && (level === 'fast' || level === 'medium');
  const fits = opts.fits > 0 ? opts.fits : Infinity;
  // One of Amboola Bot's bots (../bots/): who it is, and its short answers on its own clock.
  const bot = !coding && isBot(opts.bot) ? botOf(opts.bot) : null;
  if (bot) {
    parts.unshift(botPrompt(bot, { short: true }));
    const sum = opts.facts?.kind === 'math' && opts.facts.facts?.length;
    parts.push(sum ? MATH_LENGTH : fits < SHORT_FITS ? TIMED_SHORT : fits < FEW_FITS ? TIMED_LENGTH.fast : fits < BOT_FITS ? TIMED_LENGTH.medium : BOT_LENGTH);
    return `${openFixed(profile, opts)}\n\n${parts.join('\n\n')}`;
  }
  const math = brief && opts.facts?.kind === 'math' && opts.facts.facts?.length;
  const timed = brief && opts.timed && Object.hasOwn(TIMED_LENGTH, level);
  parts.push(coding ? CODE_LENGTH[level] : math ? MATH_LENGTH
    : timed ? (fits < SHORT_FITS ? TIMED_SHORT : isFactual(opts.facts) || fits < FEW_FITS ? TIMED_LENGTH.fast : TIMED_LENGTH[level])
      : brief && isFactual(opts.facts) ? FACT_LENGTH : LENGTH[level]);
  return `${openFixed(profile, opts)}\n\n${parts.join('\n\n')}`;
}

// Everything the model reads for its next reply: the instructions, then the chat
// (openHistory). opts as for openSystem, plus history: the chat's messages
// ([{ role, content }], newest last), budget (characters of chat to keep) and factsIn:
// 'system' (the facts go in the instructions) or 'user' (they go after the newest message).
export function openAsk(profile = {}, history = [], opts = {}) {
  const chat = openHistory(history, opts.budget);
  const ask = [...history].reverse().find((m) => m.role === 'user')?.content;
  const system = openSystem(profile, { ...opts, ask: opts.ask ?? ask });
  const coding = opts.mode === 'coding' || opts.level === 'megacode';
  if (opts.factsIn === 'user' && !coding) {
    const facts = factsPart(opts.facts, opts.factsMost);
    const last = chat.at(-1);
    if (facts && last?.role === 'user') last.content = `${last.content}\n\n(${facts})`;
  }
  return [{ role: 'system', content: system }, ...chat];
}

// How long each level may write (tokens), and how long Amboola thinks first at High
// (Qwen3.5's thinking mode). Thinking makes answers better but slower, so the worker
// uses it only on a graphics chip.
const MAX_TOKENS = {
  '2.1': { fast: 220, medium: 700, high: 2000, megacode: 6000 },
  '4.4': { fast: 300, medium: 1000, high: 3000, megacode: 6000 },
  '4.5': { fast: 300, medium: 1200, high: 3500, megacode: 8000 },
};
// On the processor (no graphics chip the browser can use) a model writes only a few
// words a second, so chat answers are kept shorter there. Code keeps its full length.
// In Coding mode there's room for a whole program at every level (Fast's is small).
const CODE_TOKENS = {
  '2.1': { fast: 2000, medium: 3000, high: 4000, megacode: 6000 },
  '4.4': { fast: 2500, medium: 4000, high: 6000, megacode: 6000 },
  '4.5': { fast: 3000, medium: 5000, high: 8000, megacode: 8000 },
};
// (4.5 runs only on a graphics chip; it has a row so a mistake never breaks an answer.)
const CPU_TOKENS = {
  '2.1': { fast: 160, medium: 350, high: 700 },
  '4.4': { fast: 200, medium: 450, high: 900 },
  '4.5': { fast: 200, medium: 450, high: 900 },
};
const THINK = { '2.1': 1200, '4.4': 2000, '4.5': 2500 };
// Close to Qwen's recommended settings. The smaller model wanders less a little cooler.
const ANSWER = {
  '2.1': { temperature: 0.5, top_p: 0.8, top_k: 20, repetition_penalty: 1.08 },
  '4.4': { temperature: 0.6, top_p: 0.8, top_k: 20, repetition_penalty: 1.05 },
  '4.5': { temperature: 0.6, top_p: 0.8, top_k: 20, repetition_penalty: 1.05 },
};
const THOUGHT = { temperature: 0.6, top_p: 0.95, top_k: 20, repetition_penalty: 1.0 };
const CODE = { temperature: 0.3, top_p: 0.9, top_k: 20, repetition_penalty: 1.0 };
// Questions of fact and sums: the model's single best guess every time (no dice), which
// keeps it closest to the facts it was given.
const FACT = { temperature: 0, repetition_penalty: 1.1 };

// Amboola 4.4 answers on a clock on Fast and Medium: within 1 and 2 seconds of the
// question, once it's ready on the device. (Not 4.5: it's the strong one, and takes the time
// a good answer needs.) These are the model's own ms; the page takes a
// few more to send the question and show the answer. Coding mode isn't on the clock (a
// program can't be written in 2 seconds), and code or a picture in an answer is written
// in full (../timed.js).
// Amboola Bot (../bots/) answers easy everyday questions in about 10 seconds, whichever model
// Auto picked: this is the model's own time, and finding the facts and the page take the rest.
export const BOT_MS = 8500;
export const TIMED_MS = { fast: 900, medium: 1850, bot: BOT_MS };
export function openLimit({ model, level, mode, bot } = {}) {
  if (mode === 'coding' || level === 'megacode') return 0;
  if (isBot(bot)) return TIMED_MS.bot;
  return model === '4.4' && (level === 'fast' || level === 'medium') ? TIMED_MS[level] : 0;
}
// The clock an answer is on, as TIMED_MS names it: 'bot', 'fast' or 'medium' ('' for none).
export const clockOf = (c = {}) => (!openLimit(c) ? '' : isBot(c.bot) ? 'bot' : c.level);
// On the clock, time is kept for at least this many tokens of answer, and the model reads
// what fits in the rest (at most READ_SHARE of the time): on a slow device it reads less of
// a long chat and fewer facts. The question and its best fact are always read.
const TIMED_ANSWER = { fast: 14, medium: 36, bot: 110 };
const READ_SHARE = 0.6;
// Tokens of the instructions' second part and the chat's markers, about (a bot's are more).
const READ_OVERHEAD = 30;
const BOT_OVERHEAD = 110;
// Characters in a token, about (a little fewer than English usually has, to be safe).
export const CHARS_PER_TOKEN = 3.5;
// How many characters of chat and facts Amboola 4.4 can read on the clock, at the speed
// measured on this device (speed: { read, write } in ms a token). Infinity before the speed
// is known, or with no clock. clock: 'fast', 'medium' or 'bot' (clockOf).
export function openReading(speed, clock) {
  const limit = TIMED_MS[clock];
  if (!limit || !(speed?.read > 0)) return Infinity;
  const time = Math.min(limit * READ_SHARE, limit - TIMED_ANSWER[clock] * (speed.write > 0 ? speed.write : speed.read * 4));
  return Math.max(0, Math.floor(time / speed.read) - (clock === 'bot' ? BOT_OVERHEAD : READ_OVERHEAD)) * CHARS_PER_TOKEN;
}
// How many tokens of answer Amboola 4.4 can write on the clock at the speed measured on this
// device (Infinity before it's known, or with no clock).
export function openWriting(speed, clock) {
  const limit = TIMED_MS[clock];
  return limit && speed?.write > 0 ? Math.floor(limit / speed.write) : Infinity;
}
// What the reading on the clock is shared out as: { budget, factsMost }. Facts first (up
// to half, and the best one always), then the chat (the newest message always).
export function openShare(chars, { facts = null, question = '' } = {}) {
  if (!(chars < Infinity)) return { budget: undefined, factsMost: Infinity };
  const have = (facts?.facts || []).reduce((n, f) => n + f.text.length, 0);
  const factsMost = Math.min(have, Math.max(200, Math.floor(chars / 2)));
  return { budget: Math.max(String(question).length, Math.floor(chars - factsMost), 200), factsMost };
}

// device: 'webgpu' or 'wasm' (the processor), once the model is loaded. facts: what
// facts/facts.js found for the newest message. limitMs: the clock (0 for none).
export function openSettings({ model = '2.1', level = 'medium', mode = 'chat', device = '', facts = null, bot = '' } = {}) {
  const coding = mode === 'coding' || level === 'megacode';
  const id = Object.hasOwn(MAX_TOKENS, model) ? model : '2.1';
  let maxTokens = (coding ? CODE_TOKENS : MAX_TOKENS)[id][level] || MAX_TOKENS[id].medium;
  if (device === 'wasm' && !coding) maxTokens = Math.min(maxTokens, CPU_TOKENS[id][level] || CPU_TOKENS[id].medium);
  // A bot's answer has room for a short list whatever Auto picked; its clock ends it in time.
  if (!coding && isBot(bot)) maxTokens = device === 'wasm' ? 450 : 800;
  return {
    maxTokens,
    // A pro build plans in the open instead of thinking first.
    think: level === 'high' && !openPro({ model: id, level, mode }) ? THINK[id] : 0,
    sampling: coding ? CODE : isFactual(facts) ? FACT : ANSWER[id],
    thinkSampling: THOUGHT,
    limitMs: openLimit({ model: id, level, mode, bot }),
  };
}

// The chat as a small model reads it: the newest messages that fit in `budget`
// characters (about four characters a token), with long code in older replies
// replaced by a note, so the newest program is the one it sees in full.
export function openHistory(history, budget = 12000) {
  const list = history.map((m) => ({ role: m.role === 'user' ? 'user' : 'assistant', content: String(m.content || '') }));
  // Programs: all but the newest one shrink to a note.
  let newest = -1;
  for (let i = list.length - 1; i >= 0 && newest < 0; i--) if (/```(?:html?|edit)\b|<!doctype html/i.test(list[i].content)) newest = i;
  for (let i = 0; i < list.length; i++) {
    if (i === newest) continue;
    list[i].content = list[i].content.replace(/```([\w-]*)[^\n]*\n[\s\S]*?(?:```|$)/g, (all, lang) => (all.length > 1200 ? `(a ${lang || 'code'} block of ${all.split('\n').length - 2} lines)` : all));
  }
  let total = list.reduce((n, m) => n + m.content.length, 0);
  while (total > budget && list.length > 1) {
    total -= list.shift().content.length;
    while (list.length > 1 && list[0].role !== 'user') total -= list.shift().content.length;
  }
  // Still too long (one huge message): keep its end, where the question is.
  if (total > budget && list.length) {
    const m = list[list.length - 1];
    m.content = `…${m.content.slice(-budget)}`;
  }
  return list;
}

// Small models sometimes call themselves by their base model's name: Amboola is who they are here.
// done: the answer is finished, so a program block it never closed is closed after </html>.
export function fixOpenSelf(text, model, done = false) {
  const fixed = closeTests(String(text || '')
    .replace(/\b(I am|I'm|my name is)\s+(Qwen[\w.-]*|Tongyi Qianwen|a large language model created by Alibaba Cloud)/gi, (all, lead) => `${lead} Amboola ${model}`));
  return done ? closeProgram(fencePage(fixed)) : fixed;
}

// A finished answer that wrote a whole web page with no code block around it (4.5 once
// began its answer with <!DOCTYPE html>): the page gets its ```html block, so it counts as a
// program, and the words after it show as words.
export function fencePage(text) {
  if (/^ {0,3}(```|~~~)/m.test(text)) return text;
  const lines = String(text).split('\n');
  const from = lines.findIndex((l, i) => /^\s*<!doctype html/i.test(l) || (/^\s*<html[\s>]/i.test(l) && /<(head|body|script)[\s>]/i.test(lines.slice(i).join('\n'))));
  if (from < 0) return text;
  let to = -1;
  for (let i = lines.length - 1; i >= from; i--) if (/<\/html\s*>/i.test(lines[i])) { to = i; break; }
  if (to < 0) return text;
  const at = lines[to].search(/<\/html\s*>/i);
  const end = at + lines[to].slice(at).indexOf('>') + 1;
  const before = lines.slice(0, from).join('\n').trimEnd();
  const page = [...lines.slice(from, to), lines[to].slice(0, end)].join('\n');
  const after = [lines[to].slice(end), ...lines.slice(to + 1)].join('\n').trim();
  return [before && `${before}\n`, '```html', page, '```', after && `\n${after}`].filter(Boolean).join('\n');
}

// A finished answer whose ```html block never closed, with words after the program's
// </html>: the block is closed there, so the program counts and the words show as words
// (4.5 once went from </html> straight to "**What was wrong:**").
export function closeProgram(text) {
  const lines = String(text).split('\n');
  let open = null;
  let from = -1;
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^ {0,3}```[ \t]*([\w+#.-]*)[^`]*$/);
    if (!m) continue;
    if (open === null) { open = m[1].toLowerCase(); from = i; } else if (!m[1]) open = null;
  }
  if (open !== 'html' && open !== 'htm') return text;
  for (let i = lines.length - 1; i > from; i--) {
    const at = lines[i].search(/<\/html\s*>/i);
    if (at < 0) continue;
    const end = at + lines[i].slice(at).indexOf('>') + 1;
    const rest = [lines[i].slice(end), ...lines.slice(i + 1)].join('\n').trim();
    // Only words after it: not more of the program (a "</html>" in a string of the program).
    if (!rest || !/^[\p{L}*#_>(-]/u.test(rest) || /<\/?(script|body|style|div|html)\b|[;{}]\s*$/im.test(rest)) return text;
    return [...lines.slice(0, i), lines[i].slice(0, end), '```', '', rest].join('\n');
  }
  return text;
}

// A ```test block that the model didn't close before its program gets closed there, so the
// program counts as a program (4.4 sometimes went from its test steps straight to ```html,
// which would make the whole program part of the steps).
export function closeTests(text) {
  const lines = String(text).split('\n');
  let open = null; // the open block's language, '' for none, or null outside blocks
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^ {0,3}```[ \t]*([\w+#.-]*)[^`]*$/);
    if (!m) continue;
    const lang = m[1].toLowerCase();
    if (open === null) open = lang;
    else if (!lang) open = null;
    else if (open === 'test') {
      lines.splice(i, 0, '```');
      i += 1;
      open = lang;
    }
  }
  return lines.join('\n');
}
