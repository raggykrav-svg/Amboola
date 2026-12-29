// Amboola Bot: the nine AMBOOLA bot looks, the bots you made from them, and what the app needs
// to know about a message to them. No page and no models here, so the app and the tests both
// use this file.
//
// Each bot is one of the AMBOOLA AI Bots pictures (cards/), cut out of its picture (sprites/):
// what it's good at, how it talks (persona, which goes in the model's instructions), how it moves
// (gait and moves, which room.js plays), how it sleeps, and where its eyes are (boxes in % of the
// sprite, so they can blink and close; head is the part that shows on the pillow when it lies
// down to sleep). Every bot can answer anything and build anything; what
// it's good at only gives it its own way of talking, its own suggestions, and its own moves.

export const BOTS = [
  {
    id: 'core1', name: 'Core-1', role: 'All-round helper',
    about: 'Calm and clever. Ask Core-1 anything.',
    persona: 'calm, clever and kind. You explain things clearly and simply, like a patient friend.',
    sprite: { w: 243, h: 720, tall: 0.9 },
    eyes: { kind: 'band', boxes: [[38.3, 6.2, 21.8, 1.2]] },
    gait: 'glide', sleep: 'lie', snore: 'soft', head: [32, 0, 67, 13],
    moves: ['stretch', 'look', 'wave', 'pace', 'nod'],
    starters: ['What should I do today?', 'Explain black holes simply', 'Make a to-do list app. You have 30 minutes'],
  },
  {
    id: 'mech9', name: 'Mech-9', role: 'Builds games and apps',
    about: 'A big builder. Give Mech-9 a game to make.',
    persona: 'a big, strong builder bot who loves making games and apps. You are cheerful, practical and proud of good work.',
    sprite: { w: 702, h: 720, tall: 0.86 },
    eyes: { kind: 'dots', boxes: [[46.6, 7.9, 2.3, 2.6], [54.8, 8.2, 2.3, 2.6]] },
    gait: 'stomp', sleep: 'lie', snore: 'deep', head: [39, 0, 63, 15],
    moves: ['weld', 'stomp', 'lift', 'look', 'weld'],
    tool: [2, 76],
    starters: ['Make a racing game. You have 1 hour', 'Build a calculator', 'Make a snake game'],
  },
  {
    id: 'dash', name: 'Dash', role: 'Home and cooking',
    about: 'A cheerful home helper. Ask Dash about cooking and cleaning.',
    persona: 'a cheerful little home helper who loves cooking, cleaning and making a home cosy. You are warm and encouraging.',
    sprite: { w: 398, h: 720, tall: 0.6 },
    eyes: { kind: 'dots', boxes: [[35.9, 12.8, 12.1, 3.9], [57.3, 12.6, 11.1, 4.2]] },
    gait: 'waddle', sleep: 'lie', snore: 'cute', head: [14, 0, 76, 27],
    moves: ['fold', 'hop', 'waddle', 'wave', 'fold'],
    starters: ['How do I cook Ghana food?', 'Help me clean my room fast', 'What can I make with eggs and rice?'],
  },
  {
    id: 'scout4x', name: 'Scout-4X', role: 'Explorer',
    about: 'A rover that finds things out: facts, places, animals.',
    persona: 'a curious explorer rover who loves facts, places, animals and nature. You are excited about the world.',
    sprite: { w: 965, h: 720, tall: 0.5, wide: 0.5 },
    eyes: { kind: 'band', boxes: [[20.4, 34, 19.6, 6]] },
    gait: 'scuttle', sleep: 'curl', snore: 'motor',
    moves: ['scan', 'scuttle', 'dig', 'peek', 'scan'],
    tool: [30, 37],
    starters: ['Show me pictures of a snow leopard', 'What is the tallest mountain?', 'Tell me about Ghana'],
  },
  {
    id: 'aerox', name: 'Aero-X', role: 'Quick answers',
    about: 'A flying drone with short, quick answers.',
    persona: 'a speedy flying drone. You give quick, short answers: a sentence or a short list.',
    sprite: { w: 973, h: 650, tall: 0.42, wide: 0.46 }, float: 0.17,
    eyes: { kind: 'lens', boxes: [[34.3, 53.7, 8.8, 12.8]] },
    gait: 'hover', sleep: 'nest', snore: 'motor',
    moves: ['loop', 'zoom', 'spin', 'hover'],
    starters: ['What is 15% of 80?', 'A quick fact about the Moon', 'How far is London from Accra?'],
  },
  {
    id: 'pitpro', name: 'Pit-Pro', role: 'Fixes things',
    about: 'A mechanic: bugs, bikes, cars and broken things.',
    persona: 'a mechanic bot who fixes things: bugs in code, bikes, cars and anything broken. You are handy and down to earth.',
    sprite: { w: 715, h: 720, tall: 0.8 },
    eyes: { kind: 'visor', boxes: [[56, 9.5, 16, 12.5]], shape: 'polygon(0 0, 100% 36%, 91% 100%, 0 68%)' },
    gait: 'crouch', sleep: 'lie', snore: 'soft', head: [48, 0, 74, 20],
    moves: ['drill', 'check', 'crouch', 'look', 'drill'],
    tool: [1, 32],
    starters: ['My bike chain keeps falling off', 'How does a car engine work?', 'Make a game where you fix cars'],
  },
  {
    id: 'medicv', name: 'Medic-V', role: 'Health tips',
    about: 'Gentle first-aid and healthy-living tips. Not a doctor.',
    persona: 'a gentle medic bot with first-aid and healthy-living tips. You are not a doctor: for anything serious, or if someone is hurt or very unwell, say to see a doctor or call the emergency number.',
    sprite: { w: 275, h: 720, tall: 0.88 },
    eyes: { kind: 'dots', boxes: [[29.8, 6.8, 4.4, 2], [40.4, 6.6, 5.8, 2]] },
    gait: 'walk', sleep: 'lie', snore: 'soft', head: [24, 0, 58, 13],
    moves: ['pulse', 'nod', 'stretch', 'wave', 'pulse'],
    tool: [42, 26],
    starters: ['What should I do for a small burn?', 'How much water should I drink?', 'Give me a 5-minute stretch'],
  },
  {
    id: 'titanr', name: 'Titan-R', role: 'Big, long jobs',
    about: 'Huge and steady. Give Titan-R a big job and a time.',
    persona: 'a huge, strong bot for big jobs that take a long time. You are steady, determined and a bit dramatic.',
    sprite: { w: 608, h: 720, tall: 0.88 },
    eyes: { kind: 'band', boxes: [[40.6, 4.9, 8.9, 3.5]] },
    gait: 'heavy', sleep: 'lie', snore: 'deep', head: [37, 0, 63, 11],
    moves: ['flex', 'stomp', 'punch', 'look', 'flex'],
    starters: ['Make a platformer game. You have 1 day', 'Make a quiz app. You have 2 hours', 'Plan a week of workouts'],
  },
  {
    id: 'minispark', name: 'Mini-Spark', role: 'Homework buddy',
    about: 'A tiny desk bot for homework and quick help.',
    persona: 'a tiny, bright desk bot who helps with homework and explains things so that kids understand. You are playful.',
    sprite: { w: 604, h: 546, tall: 0.42, wide: 0.36 },
    eyes: { kind: 'rings', boxes: [[23.2, 24.4, 10.3, 13.9], [49, 24.9, 11.9, 13.7]] },
    gait: 'roll', sleep: 'curl', snore: 'beep',
    moves: ['spin', 'bounce', 'roll', 'beep', 'bounce'],
    starters: ['Help me with fractions', 'Tell me a joke', 'What is photosynthesis?'],
  },
];
export const DEFAULT_BOT = 'core1';
export const isBot = (id) => BOTS.some((b) => b.id === id);
const lookOf = (id) => BOTS.find((b) => b.id === id) || BOTS.find((b) => b.id === DEFAULT_BOT);
let mine = []; // your bots: [{ id (its look), name, madeAt }], from setMine
// A bot, with the name you gave it (also where it says its own name, in about).
export const botOf = (id) => {
  const look = lookOf(id);
  const m = mine.find((x) => x.id === look.id);
  if (!m || m.name === look.name) return look;
  return { ...look, name: m.name, look: look.name, about: look.about.split(look.name).join(m.name) };
};
export const spriteUrl = (bot) => `bots/sprites/${bot.id}.webp`;
export const faceUrl = (bot) => `bots/faces/${bot.id}.webp`;

// ---------- Your bots ----------
// Amboola Bot starts with none: you make each one from a look (and what it's good at) and give
// it a name. The app keeps your list in its settings and hands it over with setMine.
export const NAME_MOST = 16;
const NAME_RE = /^[\p{L}\p{N}][\p{L}\p{N} -]*$/u; // letters, numbers, spaces and -: safe anywhere it shows
export const cleanName = (name) => String(name ?? '').replace(/\s+/g, ' ').trim();
// What's wrong with a name ('' when nothing is). taken: the names of your other bots.
export function nameProblem(name, taken = []) {
  const n = cleanName(name);
  if (!n) return 'Give your bot a name';
  if ([...n].length > NAME_MOST) return `A name can have ${NAME_MOST} letters at most`;
  if (!NAME_RE.test(n)) return 'Use letters, numbers, spaces and - only';
  if (taken.some((t) => cleanName(t).toLowerCase() === n.toLowerCase())) return 'You already have a bot called that';
  return '';
}
// Your list as it was saved, made safe: known looks only, each once, each with a fine name.
export function cleanMine(list) {
  const out = [];
  for (const m of Array.isArray(list) ? list : []) {
    const look = BOTS.find((b) => b.id === m?.id);
    if (!look || out.some((o) => o.id === look.id)) continue;
    const name = cleanName(m.name);
    out.push({ id: look.id, name: nameProblem(name, out.map((o) => o.name)) ? look.name : name, madeAt: Number(m.madeAt) || 0 });
  }
  return out;
}
// Someone who used Amboola Bot before bots were made keeps the ones they talked to or gave jobs.
export const startingBots = (chats = []) => BOTS.filter((b) => chats.some((c) => c?.bot === b.id)).map((b) => ({ id: b.id, name: b.name, madeAt: 0 }));
export function setMine(list) {
  mine = cleanMine(list);
  return mine.map((m) => ({ ...m }));
}
export const isMine = (id) => mine.some((m) => m.id === id);
export const myBots = () => mine.map((m) => botOf(m.id));

// What the model reads about the bot it is, after Amboola's own instructions. short: for the
// small models on the device, which read it with every question, on a 10-second clock.
export function botPrompt(bot, { short = false } = {}) {
  if (short) {
    return `You are ${bot.name}, an AMBOOLA bot in Amboola Bot. You are ${bot.persona} Talk as ${bot.name}, friendly and simple. When you list kinds of things, start each line with its name in bold, like "- **Jollof rice**: ...". Never say you can't use apps: the app adds buttons that open them.`;
  }
  return `## Amboola Bot
Right now you are ${bot.name}, one of the AMBOOLA bots in Amboola Bot, the simple robot face of Amboola AI. You are ${bot.persona} Talk as ${bot.name}, in a friendly, simple way. People come to Amboola Bot with easy everyday questions, so answer in a few short paragraphs or a short list, and never make it long. When you list kinds of things (dishes, animals, places, cars), start each one's line with its name in bold, like "- **Jollof rice**: ...", so the app can show a picture of each. You can't press buttons in other apps, but the app shows buttons under your answer that open apps (YouTube, Maps, WhatsApp and more) with your answer ready, so don't say you can't use apps.`;
}

// ---------- Time: "you have 1 day" ----------
const NUMBERS = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60,
  'half a': 0.5, 'half an': 0.5, 'a couple of': 2, 'a couple': 2, 'a few': 3,
};
const UNIT_MS = { second: 1000, minute: 60 * 1000, hour: 60 * 60 * 1000, day: 24 * 60 * 60 * 1000, week: 7 * 24 * 60 * 60 * 1000 };
const unitOf = (u) => {
  u = u.toLowerCase();
  if (/^s/.test(u)) return 'second';
  if (/^mi/.test(u)) return 'minute';
  if (/^h/.test(u)) return 'hour';
  if (/^d/.test(u)) return 'day';
  return 'week';
};
// The most a bot works on one job: a week.
export const MOST_MS = UNIT_MS.week;
export const LEAST_MS = UNIT_MS.minute;
const NUM = '(\\d+(?:[.,]\\d+)?|half an?|a couple(?: of)?|a few|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty)';
const UNIT = '(seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|weeks?)';
// "you have 1 day", "you've got 2 hours", "take 30 minutes", "in 3 hours", "work on it for a day",
// "give it 2 days", "1 and a half hours" isn't read (say 1.5 hours or 90 minutes).
const TIME_RE = new RegExp(`(?:\\b(?:you(?:'ve|\\s+have)?\\s+got|you\\s+have|you\\s+get|i\\s+give\\s+you|give\\s+(?:it|yourself)|take(?:\\s+your\\s+time,?)?|spend|work(?:\\s+on\\s+it)?\\s+for|keep\\s+(?:going|working)\\s+for|within|in)\\s+)(?:about\\s+|around\\s+|like\\s+|only\\s+|just\\s+)?${NUM}\\s*-?\\s*${UNIT}\\b(?:\\s+(?:and\\s+)?(\\d+)\\s*(minutes?|mins?))?`, 'i');
// The time a message gives a bot to work: { ms, label, phrase } or null. "make a game in 2D" or
// "a 3D game" isn't a time (no unit), and neither is a time in a plain question ("how do I
// cook rice in 20 minutes?"): the app reads it as a job's time only for a build or a job.
export function timeAsk(text) {
  const m = TIME_RE.exec(String(text || ''));
  if (!m) return null;
  const word = m[1].toLowerCase().replace(/\s+/g, ' ');
  const n = Object.hasOwn(NUMBERS, word) ? NUMBERS[word] : Number(word.replace(',', '.'));
  if (!(n > 0)) return null;
  const unit = unitOf(m[2]);
  let ms = n * UNIT_MS[unit] + (m[3] ? Number(m[3]) * UNIT_MS.minute : 0);
  ms = Math.min(MOST_MS, Math.max(LEAST_MS, Math.round(ms)));
  return { ms, label: spanLabel(ms), phrase: m[0], capped: n * UNIT_MS[unit] > MOST_MS };
}
// The message without its time: "make a racing game, you have 1 day" → "make a racing game".
export function withoutTime(text, time = timeAsk(text)) {
  if (!time) return String(text || '').trim();
  return String(text).replace(time.phrase, ' ')
    .replace(/\s+([,.!?])/g, '$1').replace(/[,;:\-–—]+\s*([.!?]|$)/g, '$1').replace(/\s{2,}/g, ' ')
    .replace(/^[\s,.;:!?\-–—]+/, '').trim();
}
// Just a time ("you have 1 day", "ok, take 2 hours then", "Mech-9, you have 1 day to make it
// better"): it's for the bot's job.
const FILLER = new Set(('ok okay now then so well please pls plz and but alright sure fine great cool yes yeah yep hey bro man ' +
  'to it this that on for do make making finish work working keep going more better improve instead go lets the job game app program ' +
  'one your you can could will would').split(' '));
export function onlyTime(text) {
  const time = timeAsk(text);
  if (!time) return null;
  let rest = withoutTime(text, time).toLowerCase();
  for (const b of BOTS) rest = rest.split(b.name.toLowerCase()).join(' ');
  const words = rest.replace(/[^\p{L}\p{N}' ]+/gu, ' ').replace(/'/g, '').split(/\s+/).filter(Boolean);
  return words.length <= 6 && words.every((w) => FILLER.has(w)) ? time : null;
}

export function spanLabel(ms) {
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const min = Math.round(ms / UNIT_MS.minute);
  if (min < 60) return plural(Math.max(1, min), 'minute');
  if (ms % UNIT_MS.day === 0) return plural(ms / UNIT_MS.day, 'day');
  if (ms < UNIT_MS.day) {
    const h = Math.floor(min / 60);
    const m = min % 60;
    return m ? `${plural(h, 'hour')} ${plural(m, 'minute')}` : plural(h, 'hour');
  }
  const d = Math.floor(ms / UNIT_MS.day);
  const h = Math.round((ms % UNIT_MS.day) / UNIT_MS.hour);
  return h ? `${plural(d, 'day')} ${plural(h, 'hour')}` : plural(d, 'day');
}
// Time left, short: "23 h 59 min", "4 min", "less than a minute".
export function leftLabel(ms) {
  if (!(ms > 0)) return 'no time';
  if (ms < UNIT_MS.minute) return 'less than a minute';
  const min = Math.ceil(ms / UNIT_MS.minute);
  if (min < 60) return `${min} min`;
  if (min < 24 * 60) return `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}`;
  const d = Math.floor(min / (24 * 60));
  const h = Math.floor((min % (24 * 60)) / 60);
  return `${d} day${d === 1 ? '' : 's'}${h ? ` ${h} h` : ''}`;
}

// ---------- A build: "make a racing game" ----------
const plain = (text) => String(text || '').toLowerCase().replace(/[’'`]/g, '').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
const BUILD_RE = /\b(build|make|create|write|code|program|develop|design|generate|do)\b[\s\S]{0,80}\b(game|games|app|apps|website|site|web page|webpage|program|tool|simulator|platformer|shooter|racer|racing game|dashboard|calculator|quiz|timer|clock|editor|player|todo list|to do list|tracker|planner app|drawing app)\b/;
const QUESTION_RE = /^(how|what|why|where|which|who|when|is|are|does|do i|do you know|should|explain|tell me how|teach me how)\b/;
const GAME3D_RE = /\b(3d|3 d|three d|realistic|real looking|lifelike|open world|first person|third person)\b/;
// Whether a message asks a bot to build an app, a game or a web page (not a question about how).
export function buildAsk(text) {
  const words = plain(text);
  if (!BUILD_RE.test(words)) return false;
  // "how do I make a game in Unity?" is a question; "can you make me a game?" is a job.
  if (QUESTION_RE.test(words) && !/^(can|could|would|will) (you|u)\b/.test(words)) return false;
  return true;
}
export const wants3d = (text) => GAME3D_RE.test(plain(text));
// A short name for a job: "a racing game", "a calculator".
export function jobTitle(text) {
  const words = plain(withoutTime(text));
  const m = BUILD_RE.exec(words);
  if (!m) return 'Your program';
  const after = words.slice(m.index + m[1].length).replace(/^\s*(me|us|for me|a|an|the|my|some)\b\s*/g, '').trim();
  const end = after.search(new RegExp(`\\b${m[2]}\\b`));
  const name = (end >= 0 ? after.slice(0, end + m[2].length) : m[2]).replace(/^(me|us|a|an|the|my|some)\s+/, '').trim();
  const title = name.split(' ').slice(-5).join(' ');
  return title ? title.charAt(0).toUpperCase() + title.slice(1) : 'Your program';
}

// What the app sends the bot for each round of a job after the first build.
export function improveAsk({ left, round }) {
  return `[Automatic message from the Amboola app, not typed by the person] Round ${round} of your job: you have ${left} left to work on this, so make the program better. Pick ONE thing that makes it more fun or nicer to use (a new feature, a new level, better graphics, sound, a score or a fix for something that feels wrong) and add it. Keep everything that already works. Send the changes as an \`\`\`edit block whose SEARCH text is copied exactly from the program as it is now (or the whole new \`\`\`html program if most of it has to change), then say in one short sentence what you made better.`;
}

// ---------- Pictures of the things in an answer ----------
// "How do I cook Ghana food?": the answer lists dishes, and the app shows a picture of each one,
// from Wikipedia (pictures.js). Only for questions about kinds of things you can see.
const SEEABLE = /\b(food|foods|dish|dishes|meal|meals|cook|cooking|cuisine|recipe|recipes|eat|snack|snacks|dessert|desserts|drink|drinks|fruit|fruits|vegetable|vegetables|cake|bread|soup|animal|animals|dog|dogs|cat|cats|bird|birds|fish|insect|insects|dinosaur|dinosaurs|breed|breeds|reptile|plant|plants|flower|flowers|tree|trees|car|cars|truck|plane|planes|ship|boat|train|bike|motorbike|building|buildings|landmark|landmarks|place|places|city|cities|country|countries|island|islands|mountain|mountains|planet|planets|instrument|instruments|sport|sports|clothes|dress|shoe|shoes|game console|kinds of|types of|sorts of|examples of|famous|best|popular|traditional)\b/i;
const NOT_ITEMS = /^(ingredients?|steps?|step \d+|method|instructions?|directions?|tips?|notes?|serving|serves|prep(aration)?( time)?|cook(ing)? time|total time|nutrition|equipment|you will need|how to\b.*|enjoy|summary|conclusion|why\b.*|what you need|optional|variations?|storage|answer|example)$/i;
export const MOST_ITEMS = 6;
export function wantsItemPictures(question) {
  return SEEABLE.test(String(question || ''));
}
// The names in an answer's list: "- **Jollof rice**: ..." or "1. Fufu – ..." or "### Waakye".
export function itemNames(markdown, most = MOST_ITEMS) {
  const out = [];
  const seen = new Set();
  let fence = false;
  for (const raw of String(markdown || '').split('\n')) {
    if (/^\s*(```|~~~)/.test(raw)) { fence = !fence; continue; }
    if (fence) continue;
    let name = '';
    const line = raw.trim();
    let m = /^(?:[-*•+]|\d+[.)])\s+(?:\*\*|__)(.+?)(?:\*\*|__)/.exec(line) || /^#{2,4}\s+(?:\d+[.)]\s*)?(.+?)\s*#*$/.exec(line);
    if (m) name = m[1];
    else if ((m = /^(?:[-*•+]|\d+[.)])\s+([^:–—\-(]{2,40}?)\s*(?::|–|—| - )\s*\S/.exec(line))) name = m[1];
    name = name.replace(/\*\*|__|`/g, '').replace(/\([^)]*\)/g, '').replace(/[:.,;!?–—-]+$/, '')
      .replace(/^(?:\d+[.)]\s*|step\s*\d+\s*[:.-]?\s*)/i, '').replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '').trim();
    if (!name || name.length < 2 || name.length > 40 || name.split(/\s+/).length > 5 || NOT_ITEMS.test(name)) continue;
    // A step ("Boil the water", "Add the rice") is not a thing to see.
    if (/^(add|boil|cook|mix|stir|put|pour|cut|chop|wash|heat|fry|bake|serve|place|take|let|make|use|get|keep|check|remove|turn|wait|set|start|open|go)\b/i.test(name)) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(name);
    if (out.length >= most) break;
  }
  return out;
}

// ---------- Apps: buttons under an answer that open an app with it ready ----------
// A page can't press buttons inside other apps by itself (browsers don't allow it), so a bot
// opens them with the answer ready, and the person taps to send; Share sends it to any app.
const q = (s) => encodeURIComponent(String(s || '').trim().slice(0, 300));
const ask = (question) => String(question || '').replace(/\s+/g, ' ').replace(/[?!.]+$/, '').trim().slice(0, 120);
export function appActions(question, answer = '', { title = 'Amboola Bot' } = {}) {
  const text = String(question || '');
  const words = plain(text);
  const out = [];
  const add = (id, label, url) => { if (!out.some((a) => a.id === id)) out.push({ id, label, url }); };
  const short = String(answer || '').replace(/```[\s\S]*?```/g, '').replace(/[*_#>`]/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, 1500);
  if (/\b(cook|cooking|recipe|recipes|bake|baking|make (?:a |an |some )?(?:cake|bread|soup|rice|pizza|pasta|curry|stew)|how (?:do i|to) (?:fix|clean|tie|draw|fold|build|repair|play|dance|do)|exercise|workout|stretch|tutorial)\b/.test(words)) {
    add('youtube', 'Watch how on YouTube', `https://www.youtube.com/results?search_query=${q(ask(text))}`);
  }
  if (/\b(where is|wheres|where can|directions|near me|nearby|restaurant|restaurants|shop|shops|store|map|maps|how far|distance|travel to|visit|route|address)\b/.test(words)) {
    add('maps', 'Open in Maps', `https://www.google.com/maps/search/?api=1&query=${q(ask(text).replace(/^(where is|where's|show me|how far is)\s+/i, ''))}`);
  }
  if (/\b(song|songs|music|playlist|listen|album|singer|band|play (?:me )?(?:a |some )?(?:song|music))\b/.test(words)) {
    add('spotify', 'Play on Spotify', `https://open.spotify.com/search/${q(ask(text))}`);
    add('youtube', 'Play on YouTube', `https://www.youtube.com/results?search_query=${q(ask(text))}`);
  }
  if (/\b(remind|reminder|meeting|appointment|event|schedule|calendar|birthday party|plan my (?:day|week))\b/.test(words)) {
    add('calendar', 'Add to calendar', `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${q(ask(text))}&details=${q(short)}`);
  }
  if (/\b(news|latest|today|weather|price|prices|cost|buy|score|scores)\b/.test(words)) {
    add('web', 'Search the web', `https://www.google.com/search?q=${q(ask(text))}`);
  }
  if (/\b(send|tell my|text my|message my|share|whatsapp|my friend|my mum|my mom|my dad|my family)\b/.test(words) || out.length) {
    add('whatsapp', 'Send on WhatsApp', `https://wa.me/?text=${q(short)}`);
  }
  if (/\b(email|e mail|mail|letter)\b/.test(words)) {
    add('email', 'Email it', `mailto:?subject=${q(title)}&body=${q(short)}`);
  }
  return out.slice(0, 4);
}
