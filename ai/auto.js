// Amboola AI: Auto, the third choice on the model button. For each message it
// picks the model (Amboola 2.1, 4.4 or 4.5) and how hard it thinks (Fast, Medium or High).
//
// A hello, a thank-you or asking to see a real picture is picked here at once
// (quickPick), and so is a realistic 3D game in Coding mode, or a change to one: Amboola
// 4.5 makes those, with Amboola's 3D kit (the app picks 4.4 while 4.5 isn't on the device). For everything else a quick AI reads the message and picks (pickPrompt,
// then readPick on its answer): the server asks Amboola 2.1's model, and inside Claude
// the app asks Claude's quick model. When that can't answer, guessPick picks from the
// words of the message.
//
// Auto never picks MEGAcode: it counts as 5 messages and can take about 10 minutes,
// so people pick it themselves. A message spoken with the voice assistant leans toward
// Fast, because a quick answer matters more in a conversation. The app and the server
// both use this file.

import { pictureAsk } from './pictures.js';

export const AUTO = 'auto';
export const AUTO_MODELS = ['2.1', '4.4'];
export const AUTO_LEVELS = ['fast', 'medium', 'high'];

// The JSON the quick AI answers with (the server asks for exactly this shape).
export const PICK_SCHEMA = {
  type: 'object',
  properties: {
    model: { type: 'string', enum: AUTO_MODELS },
    level: { type: 'string', enum: AUTO_LEVELS },
    why: { type: 'string' },
  },
  required: ['model', 'level', 'why'],
  additionalProperties: false,
};

// Replaces each code block with a short note, so the picker reads the words, not the code.
function squeeze(text) {
  const out = [];
  let fence = null;
  let lines = 0;
  for (const line of String(text || '').split('\n')) {
    const mark = line.match(/^ {0,3}(`{3,}|~{3,})/);
    if (!fence) {
      if (mark) { fence = mark[1]; lines = 0; } else out.push(line);
    } else if (mark && mark[1][0] === fence[0] && mark[1].length >= fence.length && !line.trim().slice(mark[1].length).trim()) {
      out.push(`[a code block of ${lines} lines]`);
      fence = null;
    } else {
      lines += 1;
    }
  }
  if (fence) out.push(`[a code block of ${lines} lines]`);
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
const head = (text, max) => (text.length > max ? `${text.slice(0, max).trimEnd()}… [${(text.length - max).toLocaleString('en-US')} more characters]` : text);
const tail = (text, max) => (text.length > max ? `…${text.slice(-max).trimStart()}` : text);
const PROGRAM_RE = /^ {0,3}(`{3,}|~{3,})[ \t]*(html?|edit)\b|<!doctype html/im;
const KIT3D_RE = /\bfrom\s*['"]amboola3d['"]/;

// What the picker reads from a chat: messages are { role, content } (the newest one
// is the person's), mode is 'chat' or 'coding', and voice is true when they spoke the
// message with the voice assistant (then a quick answer matters more).
export function pickInput(messages, mode, { voice = false } = {}) {
  const list = Array.isArray(messages) ? messages.filter((m) => m && typeof m.content === 'string') : [];
  const last = list[list.length - 1];
  const raw = last?.role === 'user' ? last.content : '';
  let before = null;
  let reply = null;
  for (let i = list.length - 2; i >= 0 && !(before && reply); i--) {
    if (list[i].role === 'assistant' && reply === null && before === null) reply = list[i].content;
    else if (list[i].role === 'user' && before === null) before = list[i].content;
  }
  return {
    mode: mode === 'coding' ? 'coding' : 'chat',
    text: head(squeeze(raw), 2000),
    chars: raw.length,
    before: before === null ? '' : head(squeeze(before), 300),
    reply: reply === null ? '' : tail(squeeze(reply), 400),
    program: list.some((m) => PROGRAM_RE.test(m.content)),
    // The chat's program is a 3D game made with Amboola's 3D kit.
    kit3d: list.some((m) => m.role === 'assistant' && KIT3D_RE.test(m.content)),
    voice: voice === true,
  };
}

const plain = (text) => String(text || '').toLowerCase()
  .replace(/[’'`]/g, '')
  .replace(/[^\p{L}\p{N}\s]/gu, ' ')
  .replace(/\s+/g, ' ')
  .trim();
const pick = (model, level, why) => ({ model, level, why });

const WHO = '(?: (?:amboola|there|friend|buddy|bro|dude|man|mate|guys|everyone|all))?';
const HOW = '(?: (?:how are (?:you|u|ya)(?: doing| today)*|hows it going|how is it going|whats up|how r u))?';
const QUICK = [
  [new RegExp(`^(?:hi+|hello+|hey+|heya|hiya|yo|sup|wh?ass?up|whats up|howdy|hola|bonjour|hallo|ciao|salut|namaste|good (?:morning|afternoon|evening|day)|morning|gm)${WHO}${HOW}$`), 'a quick hello'],
  [new RegExp(`^(?:how are (?:you|u|ya)(?: doing| today)*|hows it going|how is it going|how r u)${WHO}$`), 'a quick hello'],
  [new RegExp(`^(?:(?:ok|okay|cool|great|nice|awesome|perfect|amazing|wow) )?(?:thanks|thank (?:you|u)|thanx|thx|ty|tysm|many thanks|cheers)(?: so much| a lot| very much)?${WHO}$`), 'a quick thank-you'],
  [new RegExp(`^(?:bye+|goodbye|good bye|see (?:you|ya|u)(?: later| soon| tomorrow)?|cya|good night|gn|night|ttyl)${WHO}$`), 'a quick goodbye'],
  [/^(?:lo+l|ha(?:ha)+h?|lmao+|rofl|wo+w|omg)$/, 'a quick reaction'],
];

// A hello, a thank-you, a goodbye or a laugh: Amboola 2.1 answers it right away.
// So does asking to see something real ("show me a picture of a tiger"): the app finds
// the pictures on the web (pictures.js), and the answer is a sentence or two about it.
// Anything else returns null (the quick AI picks).
export function quickPick(input) {
  if (input?.mode !== 'coding' && pictureAsk(input?.text)) return pick('2.1', 'fast', 'a picture from the web');
  const words = plain(input?.text);
  if (input?.mode === 'coding' && GAME3D_RE.test(words)) return pick('4.5', 'medium', 'a realistic 3D game');
  if (input?.mode === 'coding' && input.kit3d) return pick('4.5', 'medium', 'a change to the 3D game');
  if (!words || words.split(' ').length > 8) return null;
  for (const [re, why] of QUICK) if (re.test(words)) return pick('2.1', 'fast', why);
  return null;
}

// A 3D or realistic game: "a realistic racing game", "3d flying game", "a game in 3D".
const GAME3D_RE = /\b(3d|3 d|three d|realistic|real looking|lifelike|open world|first person|third person)\b.{0,60}\b(game|games|racer|racing|driving|drive|flying|flight|plane|car|simulator|sim|parkour|platformer|shooter|world|city)\b|\b(game|racing|driving|flying|flight|simulator|parkour|platformer)\b.{0,40}\b(in 3d|in 3 d|3d|realistic)\b/;
const BUILD_RE = /\b(build|make|create|write|code|program|develop|design|generate)\b[\s\S]{0,80}\b(game|app|apps|website|site|page|program|tool|simulator|platformer|shooter|racer|racing|dashboard|calculator|quiz|editor|player|clone)\b/;
const HARD_RE = /\b(prove|proof|derive|derivation|step by step|in detail|detailed|in depth|deep dive|analy[sz]e|analysis|compare|comparison|essay|research|strategy|business plan|calculate|solve|equation|integral|derivative|theorem|algorithm|optimi[sz]e|complexity|debug|pros and cons|trade ?offs?)\b/;
const PICTURE_RE = /\b(draw|drawing|picture|image|logo|poster|wallpaper|sticker|illustrat\w*|paint|sketch|icon)\b/;
const SIMPLE_RE = /^(what is|whats|what are|who is|whos|who was|when is|when was|when did|where is|wheres|how do you say|how do i say|translate|define|definition of|meaning of|spell|synonym|antonym|how many|how old|is it|is there|capital of)\b/;

// The picker's best guess from the words of the message, for when the quick AI can't answer.
export function guessPick(input = {}) {
  const quick = quickPick(input);
  if (quick) return quick;
  const words = plain(input.text);
  const count = words ? words.split(' ').length : 0;
  if (input.mode === 'coding') {
    if (BUILD_RE.test(words) || (input.chars || 0) > 600) return pick('4.4', 'high', 'a whole new program');
    const question = /\?\s*$/.test(input.text || '') || /^(what|why|how|when|which|who|can|does|do|is|are|should|explain)\b/.test(words);
    if (input.program && !question) return pick('4.4', 'medium', 'a change to the program');
    return pick('4.4', 'medium', 'a coding question');
  }
  if ((input.chars || 0) > 1500) return pick('4.4', 'high', 'a long text');
  if (HARD_RE.test(words) || /[∫∑√]/.test(input.text || '')) return pick('4.4', 'high', 'a hard question');
  if (PICTURE_RE.test(words)) return pick('4.4', 'medium', 'a picture');
  if (count <= 12 && SIMPLE_RE.test(words)) return pick('2.1', 'fast', 'a quick question');
  // Spoken with the voice assistant: a quick answer matters more, so Fast.
  if (input.voice) return pick('4.4', 'fast', 'a spoken question');
  return pick('4.4', 'medium', 'an everyday question');
}

// What the quick AI reads to pick.
export function pickPrompt(input = {}) {
  const earlier = input.before || input.reply
    ? [
      'Earlier in this chat:',
      input.before ? `- The person's previous message: "${input.before}"` : null,
      input.reply ? `- The end of Amboola's last reply: "${input.reply}"` : null,
      input.program ? '- Amboola has already written a program in this chat.' : null,
    ].filter(Boolean).join('\n')
    : 'Earlier in this chat: nothing. This is the first message.';
  return `You are Auto, the part of the Amboola AI chat app that decides who answers each message. Read the person's newest message, and the end of the chat before it, then pick the model and the level that will answer it.

The models:
- "2.1": quick and light. Fine for greetings, small talk, thanks, short simple facts and definitions, spelling and grammar, translating a few sentences, quick rewrites, and easy everyday questions.
- "4.4": the smartest. For anything that needs real knowledge, judgment or care: explanations, advice, homework, plans, stories and other longer writing, analysis, math, science, coding, pictures (drawings, logos, posters), and anything long or tricky.

The levels, for how hard the model thinks before it answers:
- "fast": answers right away. For easy things.
- "medium": the normal level. Good for most things.
- "high": thinks the longest. For hard problems: tricky math or logic, deep analysis, long texts, careful step-by-step work, and building a whole app or game.

How to pick:
- Pick the lightest choice that will still give an excellent answer. When you're unsure between two, pick the stronger one.
- In Coding mode, writing a whole new app, game or website is "4.4" with "high"; changing or fixing a program that is already in the chat is usually "4.4" with "medium" ("high" for a big change); a quick question about code can be "medium".
- A short message like "yes", "go on" or "do it" continues the chat: pick for what it asks Amboola to do next.
- If the person asks for a model or a level, pick that one.${input.voice ? `
- They are talking with the voice assistant, and the answer is read aloud, so a quick answer matters more than usual: pick "fast" whenever it will still give a good answer.` : ''}

Answer with only JSON, like {"model": "4.4", "level": "medium", "why": "a question about history"}. "why" is a few lowercase words that say what the message is.

Mode: ${input.mode === 'coding' ? 'Coding' : 'Chat'}${input.voice ? '\nSpoken: yes, with the voice assistant' : ''}
${earlier}

The person's newest message:
<message>
${input.text || '(empty)'}
</message>`;
}

// The quick AI's answer (JSON text or an object) as a pick, or null when it isn't one.
export function readPick(answer) {
  let value = answer;
  if (typeof value === 'string') {
    const text = value.trim();
    const json = text.startsWith('{') ? text : text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);
    try { value = JSON.parse(json); } catch { return null; }
  }
  if (!value || typeof value !== 'object') return null;
  const model = String(value.model ?? '').trim();
  const level = String(value.level ?? '').trim().toLowerCase();
  if (!AUTO_MODELS.includes(model) || !AUTO_LEVELS.includes(level)) return null;
  const why = String(value.why ?? '').replace(/[\u0000-\u001f<>`]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60).replace(/[.!]+$/, '');
  return pick(model, level, why);
}
