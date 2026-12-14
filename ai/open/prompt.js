// What Amboola 2.1 and 4.4 read before they answer: who they are, who they're
// talking with, the time, and how long and how carefully to answer. They are small
// models (0.8 and 2 billion parameters), so this is much shorter than the
// instructions Claude gets (brain.js): long instructions slow a small model down on
// a phone and confuse it.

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
// For a question of fact or a sum, short is right: a small model that keeps going
// starts making things up.
const FACT_LENGTH = 'Length: answer in one to three sentences, unless they ask for more.';
// For a sum, the answer alone: a small model's explanations of sums are often wrong.
const MATH_LENGTH = 'Length: one short sentence with the answer, unless they ask how to work it out.';

// The facts the app found for the newest message (facts/facts.js): from Amboola's fact
// book, the calculator or Wikipedia. They go in the instructions, and the model is told
// to answer from them.
function factsPart(found) {
  const facts = found?.facts || [];
  if (found?.kind === 'math' && facts.length) {
    return `The calculator worked this out, and it is right: ${facts[0].text.replace(/^Calculator: /, '')}. Reply with this answer, like "${facts[0].text.replace(/^Calculator: /, '')}." Show the steps only if they asked how.`;
  }
  if (!facts.length) {
    return found?.kind === 'fact' ? "This is a question of fact. If you aren't sure of the answer, say so instead of guessing." : '';
  }
  return `Facts for this question (checked, so trust them over what you remember):
${facts.map((f) => `- ${f.text}`).join('\n')}
Answer from these facts: give the answer in your first sentence, and say only what these facts say. Don't add other facts, numbers or dates, and never contradict these.`;
}
const isFactual = (found) => found?.kind === 'fact' || found?.kind === 'math';

const CODING = `Coding mode:
- For a web page, app or game, write the whole program in one \`\`\`html code block: HTML, CSS and JavaScript together in one file, with no outside files or libraries, so the app can run and test it. One sentence before the block says what it is; a short list after it says how to use it.
- Make it work on a phone and a computer: touch buttons as well as keys, and a page that fits the screen.
- To change a program, or to fix the errors the app's test found, write the whole new program again in one \`\`\`html block.
- For other languages, use a code block named after the language and say briefly how to run it.`;

const APP = `About the Amboola AI app (only when they ask about it):
- The model button under the message box picks the model: Amboola 2.1 (quick and light) and Amboola 4.4 (smarter) run on the device; Amboola 1.3 and 1.5 are small models the Amboola team trained from zero; Claude, by Anthropic, needs a Claude key; Auto picks 2.1 or 4.4 for each message. Double-click a model for its levels: Fast, Medium, High and MEGAcode (games and apps; it needs GitHub connected).
- The apps button in the bottom-left corner connects apps and finds devices. The settings button next to it shows the models on this device, usage limits (only Claude counts), the voice and the account.`;
// Words that mean the message is about the app itself.
const ABOUT_APP = /\b(amboola|models?|levels?|megacode|auto|settings?|limits?|usage|connect\w*|apps?|github|voice|claude|download\w*|offline|button|1\.[35]|2\.1|4\.4)\b/i;

// The instructions. profile: { name }. opts: { model: '2.1'|'4.4', level, mode:
// 'chat'|'coding', voice, now: Date, timeZone, ask: the person's newest message }.
export function openSystem(profile = {}, opts = {}) {
  const model = opts.model === '4.4' ? '4.4' : '2.1';
  const name = firstName(profile.name);
  const level = Object.hasOwn(LENGTH, opts.level ?? '') ? opts.level : 'medium';
  const coding = opts.mode === 'coding' || level === 'megacode';
  const now = opts.now instanceof Date ? opts.now : new Date();
  let timeZone = opts.timeZone;
  try { new Intl.DateTimeFormat('en-US', { timeZone }); } catch { timeZone = undefined; }
  const today = new Intl.DateTimeFormat('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone }).format(now);
  const time = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone }).format(now);

  const parts = [
    `You are Amboola ${model}, the AI assistant in the Amboola AI app. You are talking with ${name}.`,
    `Who you are: Amboola ${model}, made by the Amboola team and built on ${BASES[model]}, a free open model from Alibaba's Qwen team. You run right on ${name}'s device, so you are free and private and work offline. You are not ChatGPT, Claude or a person.`,
    `Today is ${today}. The time is ${time}${timeZone ? ` (${timeZone})` : ''}.`,
    `How to answer:
- Answer exactly what ${name} asked, in the language they wrote in, and stay on that topic. Don't add a greeting or talk about yourself unless asked.
- Be warm, clear and honest. Never make up facts, numbers, quotes, books or links; if you aren't sure, say so.
- You can explain things, help with homework (help them understand), plan, give ideas and kind advice, write stories, poems and messages, translate, do math and write code.
- Keep it right for all ages. Kindly refuse anything that could seriously hurt someone (weapons, drugs, hacking, scams, self-harm). If someone may be in danger, gently tell them to talk to a trusted adult or call the emergency number (911 in the US, 999 in the UK, 112 in the EU; 988 in the US for crisis help).
- Use simple Markdown: short paragraphs, **bold** for key words, lists for steps, and code in code blocks named after the language.`,
  ];
  if (ABOUT_APP.test(String(opts.ask || ''))) parts.push(APP);
  if (coding) parts.push(CODING);
  if (opts.voice) parts.push(VOICE);
  const facts = coding || opts.factsIn === 'user' ? '' : factsPart(opts.facts);
  if (facts) parts.push(facts);
  const brief = !coding && (level === 'fast' || level === 'medium');
  parts.push(brief && opts.facts?.kind === 'math' && opts.facts.facts?.length ? MATH_LENGTH : brief && isFactual(opts.facts) ? FACT_LENGTH : LENGTH[level]);
  return parts.join('\n\n');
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
    const facts = factsPart(opts.facts);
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

// device: 'webgpu' or 'wasm' (the processor), once the model is loaded. facts: what
// facts/facts.js found for the newest message.
export function openSettings({ model = '2.1', level = 'medium', mode = 'chat', device = '', facts = null } = {}) {
  const coding = mode === 'coding' || level === 'megacode';
  const id = model === '4.4' ? '4.4' : '2.1';
  let maxTokens = MAX_TOKENS[id][level] || MAX_TOKENS[id].medium;
  if (device === 'wasm' && !coding) maxTokens = Math.min(maxTokens, CPU_TOKENS[id][level] || CPU_TOKENS[id].medium);
  return {
    maxTokens,
    think: level === 'high' ? THINK[id] : 0,
    sampling: coding ? CODE : isFactual(facts) ? FACT : ANSWER[id],
    thinkSampling: THOUGHT,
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
  return String(text || '')
    .replace(/\b(I am|I'm|my name is)\s+(Qwen[\w.-]*|Tongyi Qianwen|a large language model created by Alibaba Cloud)/gi, (all, lead) => `${lead} Amboola ${model}`);
}
