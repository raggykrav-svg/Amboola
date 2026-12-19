// What Amboola 2.1 and 4.4 read before they answer: who they are, who they're
// talking with, the time, and how long and how carefully to answer. They are small
// models (0.8 and 2 billion parameters), so this is much shorter than the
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

const BASES = { '2.1': 'Qwen3.5 0.8B', '4.4': 'Qwen3.5 2B' };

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
// Amboola 4.4 on Fast and Medium writes a program's test steps first (CODING_44).
const CODE_LENGTH_44 = {
  fast: 'Length: its ```test block, then a small, simple program (under 100 lines) that works; or a short answer to a question.',
  medium: 'Length: its ```test block, then a complete program of a sensible size; or a short answer to a question.',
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

// Amboola 4.4 learns what the app's test checks, and writes the program's own test steps
// (program.js: parseTest): the app's test catches errors, but not a program that runs and
// does the wrong thing, so the app plays these steps too and sends back the one that fails.
// A small model follows an answer's shape best when it sees it whole, so the lesson shows it.
const RULES = '- Every button and key does its job, and whenever the data changes, the page shows the change. Show messages on the page, never with alert(), confirm() or prompt(): the app\'s preview can\'t show them.';
const STEP_KINDS = 'One step a line: click "button text", click square 1 (on a board), type "text" in "box name", press Enter, wait 500, see "text on the page", see change.';
const TEST_STEPS = `- After the program, write a \`\`\`test block with 3 to 6 steps that check its main feature really works. The app plays them on a fresh copy of the page and tells you which step failed. ${STEP_KINDS} For example:
  \`\`\`test
  type "Sam" in "Your name"
  click "Say hi"
  see "Hello, Sam"
  \`\`\`
  For a game: click "Start", press ArrowRight, see change.`;
const CODING_44 = `Coding mode:
- For a web page, app or game, answer in this shape: first the test, then the program.
One sentence that says what it is.
\`\`\`test
click "…"
see "…"
\`\`\`
\`\`\`html
the whole program: HTML, CSS and JavaScript in one file, with no outside files or libraries
\`\`\`
Then 2 or 3 short points on how to use it.
- The test is 3 to 6 steps that check its main feature works, and its last step says what the page shows then (see "…"): the app plays them on a fresh copy of the page and tells you which one failed. ${STEP_KINDS} For a page that says hello:
\`\`\`test
type "Sam" in "Your name"
click "Say hi"
see "Hello, Sam"
\`\`\`
For a game: click "Start", press ArrowRight, see change.
- The program passes its test: every button the steps click is there, with that text. <!DOCTYPE html>, <meta name="viewport" content="width=device-width, initial-scale=1">, one <style> in the head, the page's elements, then one <script> at the end of the body. It works on a phone and a computer: touch buttons as well as keys, and a page that fits the screen. A game has a Start button and a way to play again.
${RULES}
- To change a program, or to fix what the app's test found, write the whole new program again in one \`\`\`html block.
- For other languages, use a code block named after the language and say briefly how to run it.`;
// What 4.4 reads last, after the person's message, when it may write a program (not with a
// report from the app, which says itself what to send).
export const CODE_ASK_44 = '(If you write or change a program: first its ```test block, steps like click "…" and see "…", then the whole program in one ```html block.)';
const APP_REPORT = /^\[Automatic (test report|message|review) from the Amboola app/;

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
${RULES}
${TEST_STEPS}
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
export const WRITE_ASK = 'Good plan. Now write the whole program in one ```html block, with every feature in the plan, then its ```test block.';
// After a pro build passes its test: check it against the plan.
export const REVIEW_ASK = `[Automatic review from the Amboola app, not typed by the person] The program passed its test. Now check it against your plan, feature by feature: is each one really in the code, and does it work? Look for missing features, buttons that do nothing, things that can't be reached on a phone, and text that says something the program doesn't do. Fix what you find with \`\`\`edit blocks whose SEARCH text is copied exactly from the program as it is now, and say in a sentence what you changed. If everything in the plan is there and works, reply with only: All done.`;

// Is this a pro build? Amboola 4.4 at High in Coding mode, or at MEGAcode.
export const openPro = (c = {}) => c.model === '4.4' && (c.level === 'megacode' || (c.level === 'high' && c.mode === 'coding'));

const APP = `About the Amboola AI app (only when they ask about it):
- The model button under the message box picks the model: Amboola 2.1 (quick and light) and Amboola 4.4 (smarter) run on the device; Amboola 1.3 and 1.5 are small models the Amboola team trained from zero; Claude, by Anthropic, needs a Claude key; Auto picks 2.1 or 4.4 for each message. Double-click a model for its levels: Fast, Medium, High and MEGAcode (games and apps; it needs GitHub connected).
- The apps button in the bottom-left corner connects apps and finds devices. The settings button next to it shows the models on this device, usage limits (only Claude counts), the voice and the account.`;
// Words that mean the message is about the app itself.
const ABOUT_APP = /\b(amboola|models?|levels?|megacode|auto|settings?|limits?|usage|connect\w*|apps?|github|voice|claude|download\w*|offline|button|1\.[35]|2\.1|4\.4)\b/i;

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
  const model = opts.model === '4.4' ? '4.4' : '2.1';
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
  if (isCodingAsk(opts)) parts.push(openPro(opts) ? CODING_PRO : model === '4.4' ? CODING_44 : CODING);
  if (opts.voice) parts.push(VOICE);
  return parts.join('\n\n');
}

// What the worker keeps: the first part, as it starts the instructions.
export const openPrefix = (profile = {}, opts = {}) => `${openFixed(profile, opts)}\n\n`;

// The instructions. profile: { name }. opts: { model: '2.1'|'4.4', level, mode:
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
  const math = brief && opts.facts?.kind === 'math' && opts.facts.facts?.length;
  const timed = brief && opts.timed && Object.hasOwn(TIMED_LENGTH, level);
  const fits = opts.fits > 0 ? opts.fits : Infinity;
  const codeLength = opts.model === '4.4' && !openPro(opts) && CODE_LENGTH_44[level] ? CODE_LENGTH_44[level] : CODE_LENGTH[level];
  parts.push(coding ? codeLength : math ? MATH_LENGTH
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
  const asked = chat.at(-1);
  if (coding && opts.model === '4.4' && !openPro(opts) && asked?.role === 'user' && !APP_REPORT.test(String(asked.content))) {
    chat[chat.length - 1] = { ...asked, content: `${asked.content}\n\n${CODE_ASK_44}` };
  }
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
};
// On the processor (no graphics chip the browser can use) a model writes only a few
// words a second, so chat answers are kept shorter there. Code keeps its full length.
// In Coding mode there's room for a whole program at every level (Fast's is small).
const CODE_TOKENS = {
  '2.1': { fast: 2000, medium: 3000, high: 4000, megacode: 6000 },
  '4.4': { fast: 2500, medium: 4000, high: 6000, megacode: 6000 },
};
const CPU_TOKENS = {
  '2.1': { fast: 160, medium: 350, high: 700 },
  '4.4': { fast: 200, medium: 450, high: 900 },
};
const THINK = { '2.1': 1200, '4.4': 2000 };
// Close to Qwen's recommended settings. The smaller model wanders less a little cooler.
const ANSWER = {
  '2.1': { temperature: 0.5, top_p: 0.8, top_k: 20, repetition_penalty: 1.08 },
  '4.4': { temperature: 0.6, top_p: 0.8, top_k: 20, repetition_penalty: 1.05 },
};
const THOUGHT = { temperature: 0.6, top_p: 0.95, top_k: 20, repetition_penalty: 1.0 };
const CODE = { temperature: 0.3, top_p: 0.9, top_k: 20, repetition_penalty: 1.0 };
// Questions of fact and sums: the model's single best guess every time (no dice), which
// keeps it closest to the facts it was given.
const FACT = { temperature: 0, repetition_penalty: 1.1 };

// Amboola 4.4 answers on a clock on Fast and Medium: within 1 and 2 seconds of the
// question, once it's ready on the device. These are the model's own ms; the page takes a
// few more to send the question and show the answer. Coding mode isn't on the clock (a
// program can't be written in 2 seconds), and code or a picture in an answer is written
// in full (../timed.js).
export const TIMED_MS = { fast: 900, medium: 1850 };
export function openLimit({ model, level, mode } = {}) {
  return model === '4.4' && mode !== 'coding' && Object.hasOwn(TIMED_MS, level ?? '') ? TIMED_MS[level] : 0;
}
// On the clock, time is kept for at least this many tokens of answer, and the model reads
// what fits in the rest (at most READ_SHARE of the time): on a slow device it reads less of
// a long chat and fewer facts. The question and its best fact are always read.
const TIMED_ANSWER = { fast: 14, medium: 36 };
const READ_SHARE = 0.6;
// Tokens of the instructions' second part and the chat's markers, about.
const READ_OVERHEAD = 30;
// Characters in a token, about (a little fewer than English usually has, to be safe).
export const CHARS_PER_TOKEN = 3.5;
// How many characters of chat and facts Amboola 4.4 can read on the clock, at the speed
// measured on this device (speed: { read, write } in ms a token). Infinity before the speed
// is known, or with no clock.
export function openReading(speed, level) {
  const limit = TIMED_MS[level];
  if (!limit || !(speed?.read > 0)) return Infinity;
  const time = Math.min(limit * READ_SHARE, limit - TIMED_ANSWER[level] * (speed.write > 0 ? speed.write : speed.read * 4));
  return Math.max(0, Math.floor(time / speed.read) - READ_OVERHEAD) * CHARS_PER_TOKEN;
}
// How many tokens of answer Amboola 4.4 can write on the clock at the speed measured on this
// device (Infinity before it's known, or with no clock).
export function openWriting(speed, level) {
  const limit = TIMED_MS[level];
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
export function openSettings({ model = '2.1', level = 'medium', mode = 'chat', device = '', facts = null } = {}) {
  const coding = mode === 'coding' || level === 'megacode';
  const id = model === '4.4' ? '4.4' : '2.1';
  let maxTokens = (coding ? CODE_TOKENS : MAX_TOKENS)[id][level] || MAX_TOKENS[id].medium;
  if (device === 'wasm' && !coding) maxTokens = Math.min(maxTokens, CPU_TOKENS[id][level] || CPU_TOKENS[id].medium);
  return {
    maxTokens,
    // A pro build plans in the open instead of thinking first.
    think: level === 'high' && !openPro({ model: id, level, mode }) ? THINK[id] : 0,
    sampling: coding ? CODE : isFactual(facts) ? FACT : ANSWER[id],
    thinkSampling: THOUGHT,
    limitMs: openLimit({ model: id, level, mode }),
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
export function fixOpenSelf(text, model) {
  return closeTests(String(text || '')
    .replace(/\b(I am|I'm|my name is)\s+(Qwen[\w.-]*|Tongyi Qianwen|a large language model created by Alibaba Cloud)/gi, (all, lead) => `${lead} Amboola ${model}`));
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
