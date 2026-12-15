// Amboola's fact book and fact checks, for the models that run on the device
// (Amboola 2.1 and 4.4, open/). A small model knows a lot, but it mixes facts up
// (it once called Ho Chi Minh City the capital of Vietnam), and it knows nothing that
// happened after it was made. So before it answers a question of fact, the app:
//   1. looks the question up in Amboola's fact book (general.txt and world.txt),
//   2. works out any sum with a real calculator,
//   3. when the book has nothing good and the person allows it, reads the start of the
//      best-matching Wikipedia article (only the question's key words are sent),
// and the model answers from those facts (open/prompt.js puts them in its instructions).
// findFacts() does all three and says where each fact came from, so the reply can show it.

const FILES = ['general.txt', 'world.txt'];

// ---- Words ----------------------------------------------------------------------

// Words that say nothing about what a question is about.
const STOP = new Set(`a an the of in on at to for from by with and or but not no yes is are was were be been being am
do does did done what whats which who whom whose when where why how many much it its this that these those there here
me my mine you your yours i we our they their he she his her him them us can could would should will shall may might
must please tell know about some any than then so very really just also into onto over under up down out off as if
let lets want like get got give show find say said each every all one ones thing things kind sort way ever even still
called call name named does tell explain describe define meaning mean means fact facts question answer have has had
use used uses using make made makes go goes went come comes came put more again else another other others too ok okay
sure thanks thank something anything everything nothing stuff maybe actually basically example instead happen happens
happened happening hi hello hey yo um uh thx wow oh well`.split(/\s+/));

// Different words for the same thing, so "biggest" finds "largest".
const SAME = {
  biggest: 'large', largest: 'large', bigger: 'large', larger: 'large', big: 'large', huge: 'large',
  tallest: 'tall', taller: 'tall', highest: 'tall', higher: 'tall', high: 'tall', height: 'tall',
  smallest: 'small', smaller: 'small', tiniest: 'small', tiny: 'small',
  fastest: 'fast', faster: 'fast', quickest: 'fast', quick: 'fast', speediest: 'fast',
  longest: 'long', longer: 'long', length: 'long',
  deepest: 'deep', deeper: 'deep', depth: 'deep',
  oldest: 'old', older: 'old',
  hottest: 'hot', hotter: 'hot', warmest: 'hot',
  coldest: 'cold', colder: 'cold',
  closest: 'near', nearest: 'near', closer: 'near', close: 'near', nearer: 'near',
  farthest: 'far', furthest: 'far', farther: 'far', further: 'far', distance: 'far',
  heaviest: 'heavy', heavier: 'heavy',
  invented: 'invent', inventor: 'invent', inventors: 'invent', invention: 'invent', inventions: 'invent',
  wrote: 'write', written: 'write', writer: 'write', author: 'write', authors: 'write',
  painted: 'paint', painter: 'paint', painting: 'paint',
  discovered: 'discover', discoverer: 'discover', discovery: 'discover',
  composed: 'write', composer: 'write', composers: 'write', compose: 'write', composing: 'write', // music is written too
  founded: 'found', founder: 'found', founders: 'found',
  built: 'build', builder: 'build',
  population: 'people', populous: 'people', inhabitants: 'people', residents: 'people', persons: 'people',
  currency: 'money', currencies: 'money',
  languages: 'language', speak: 'language', spoken: 'language', speaks: 'language',
  kids: 'baby', babies: 'baby', offspring: 'baby',
  soccer: 'football',
  // Words that would end up the same as another one: France and the franc, Maine and
  // "main", a building and "who built it".
  franc: 'frank', francs: 'frank', maine: 'mainestate', building: 'edifice', buildings: 'edifice',
  sang: 'sing', sung: 'sing', singer: 'sing', sings: 'sing', singing: 'sing',
  // Verbs that don't end the usual way.
  fell: 'fall', fallen: 'fall', sank: 'sink', sunk: 'sink', began: 'begin', begun: 'begin', won: 'win',
  died: 'die', dies: 'die', death: 'die', dead: 'die', ate: 'eat', eaten: 'eat', flew: 'fly', flown: 'fly',
  ran: 'run', swam: 'swim', swum: 'swim', grew: 'grow', grown: 'grow', drew: 'draw', drawn: 'draw', spoke: 'language',
  led: 'lead', took: 'take', taken: 'take', chose: 'choose', chosen: 'choose', froze: 'freeze', frozen: 'freeze',
};
// Words that say what kind of answer is wanted (a year, a number of people), not what it's about.
const WEAK = new Set(['year', 'date', 'time', 'number', 'people', 'amount', 'total'].map((w) => stem(w)));

const unaccent = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');

// Turns "the U.S." into "usa", "World War II" into "ww2" and so on, before words are split.
function phrases(text) {
  return unaccent(String(text || ''))
    .replace(/\bU\.?S\.?A?\.?(?=[\s,?!]|$)/g, ' usa ')
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/\bunited states( of america)?\b/g, ' usa ')
    .replace(/\b(the|in the|of the) us\b/g, ' usa ')
    .replace(/\b(united kingdom|great britain|u\.k\.)/g, ' uk ')
    .replace(/\b(world war (ii|2|two)|second world war|ww ?(ii|2))\b/g, ' ww2 ')
    .replace(/\b(world war (i|1|one)|first world war|ww ?(i|1))\b/g, ' ww1 ')
    .replace(/\bh2o\b/g, ' water ')
    .replace(/\b(people|persons) (live|living)\b/g, ' people ') // "how many people live in Japan": its population
    .replace(/\bcapital punishment\b/g, ' deathpenalty ') // not a capital city
    .replace(/\bstands? for\b/g, ' '); // "what does NASA stand for" is about NASA
}

function stem(w) {
  if (w.length <= 3 || /\d/.test(w)) return w; // 1066 stays 1066
  w = w.replace(/'s$/, '');
  if (/ies$/.test(w) && w.length > 4) w = `${w.slice(0, -3)}y`;
  else if (/(s|x|z|ch|sh)es$/.test(w)) w = w.slice(0, -2);
  else if (/[^su]s$/.test(w) && !/is$/.test(w)) w = w.slice(0, -1);
  if (/ing$/.test(w) && w.length >= 6) w = w.slice(0, -3);
  else if (/ed$/.test(w) && w.length >= 5) w = w.slice(0, -2);
  if (/([^aeiouls])\1$/.test(w)) w = w.slice(0, -1); // running → run, stopped → stop
  if (/e$/.test(w) && w.length >= 4) w = w.slice(0, -1);
  return w;
}

// The words of a text that say what it's about, in order.
export function terms(text) {
  const out = [];
  for (const raw of phrases(text).split(/[^a-z0-9']+/)) {
    const w = raw.replace(/^'+|'+$/g, '');
    if (!w || STOP.has(w) || STOP.has(w.replace(/'s$/, ''))) continue;
    out.push(stem(SAME[w] || w));
  }
  return out;
}
const pairsOf = (ws) => ws.slice(1).map((w, i) => `${ws[i]} ${w}`);

// ---- The fact book ----------------------------------------------------------------

// Reads the book's files (read(file) gives a file's text) and indexes them.
export async function loadBook(read = (file) => fetch(new URL(file, import.meta.url)).then((r) => {
  if (!r.ok) throw new Error(`Couldn't read the fact book (${file}).`);
  return r.text();
})) {
  return makeBook((await Promise.all(FILES.map(read))).join('\n'));
}

// One fact a line; "#" starts a comment (and a new section); words after "||" only
// help find the line.
export function makeBook(text) {
  const entries = [];
  let section = 0;
  for (const raw of String(text).split('\n')) {
    const line = raw.trim();
    if (line.startsWith('#')) section++;
    if (!line || line.startsWith('#')) continue;
    const cut = line.indexOf('||');
    const fact = (cut >= 0 ? line.slice(0, cut) : line).trim();
    const keys = cut >= 0 ? line.slice(cut + 2) : '';
    const words = new Set([...terms(fact), ...terms(keys)]);
    // lead: the line's first few words, which say what it's about.
    entries.push({ text: fact, section, words, lead: terms(fact).slice(0, 3), pairs: new Set([...pairsOf(terms(fact)), ...pairsOf(terms(keys))]) });
  }
  // How rare a word is. A long section of lines made the same way (the countries, the
  // states, the elements) counts once, so "language", in every country's line, still
  // means something in "the most spoken language".
  const size = new Map();
  for (const e of entries) size.set(e.section, (size.get(e.section) || 0) + 1);
  const seen = new Map();
  for (const e of entries) {
    const doc = size.get(e.section) > 40 ? `s${e.section}` : e;
    for (const w of e.words) {
      if (!seen.has(w)) seen.set(w, new Set());
      seen.get(w).add(doc);
    }
  }
  const df = new Map([...seen].map(([w, docs]) => [w, docs.size]));
  const docs = new Set(entries.map((e) => (size.get(e.section) > 40 ? `s${e.section}` : e))).size;
  const avg = entries.reduce((n, e) => n + e.words.size, 0) / Math.max(1, entries.length);
  return { entries, df, docs, avg };
}

const idf = (book, w) => {
  const d = book.df.get(w) || 0;
  return Math.log(1 + (book.docs - d + 0.5) / (d + 0.5));
};

// The book's lines about a question, best first: [{ text, cover }] where cover (0 to 1)
// is how much of what the question asks about the line covers. Words the book doesn't
// know count most, so a question about something it doesn't have finds little.
// need: words a line must have one of (for a follow-up, one of its own words).
export function searchBook(book, question, max = 3, { need = [] } = {}) {
  const q = [...new Set(terms(question))];
  // Only "how many people?" or small numbers: too little to look up (a year is enough).
  if (!book || !q.some((w) => !WEAK.has(w) && (/[a-z]/.test(w) || /^\d{3,4}$/.test(w)))) return [];
  const qPairs = new Set(pairsOf(terms(question)));
  const weight = new Map(q.map((w) => [w, idf(book, w) * (WEAK.has(w) ? 0.3 : 1)]));
  const total = [...weight.values()].reduce((a, b) => a + b, 0);
  // The question's most telling word ("uk" in "the longest river in the uk"): a line
  // without it answers some other question.
  const key = q.reduce((a, w) => (weight.get(w) > weight.get(a) ? w : a), q[0]);
  const k1 = 1.2;
  const b = 0.3; // long lines (a country's) aren't much worse than short ones
  // A question about one thing ("what is a volcano", "what does NASA stand for") is answered
  // by a line about it, not one that mentions it in passing ("...NASA's Apollo missions").
  const strong = q.filter((w) => !WEAK.has(w));
  const one = strong.length === 1 ? strong[0] : null;
  const found = [];
  for (const e of book.entries) {
    let hit = 0;
    for (const w of q) if (e.words.has(w)) hit += weight.get(w);
    if (!hit || (!e.words.has(key) && hit < 0.85 * total)) continue;
    if (need.length && !need.some((w) => e.words.has(w))) continue;
    let score = hit;
    for (const p of qPairs) if (e.pairs.has(p)) score += 0.5 * p.split(' ').reduce((n, w) => n + weight.get(w), 0) / 2;
    score *= (k1 + 1) / (1 + k1 * (1 - b + (b * e.words.size) / book.avg));
    let cover = hit / total;
    if (one && !e.lead.includes(one)) cover *= 0.75;
    found.push({ text: e.text, score: score * cover * cover, cover }); // a line that covers all of it comes first
  }
  found.sort((x, y) => y.score - x.score);
  const top = found[0];
  if (!top || top.cover < 0.7) return [];
  return found.filter((f) => f.cover >= 0.7 && f.score >= 0.75 * top.score).slice(0, max);
}

// ---- Sums -------------------------------------------------------------------------

const NUM_WORDS = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, twenty: 20, hundred: 100, thousand: 1000, million: 1e6 };

// The sum in a message, worked out: { shown: '17 × 23', result: '391' }, or null.
// Knows + − × ÷, powers, square roots, "15% of 200" and "3/4 of 60".
export function calculate(message) {
  let s = ` ${String(message || '').toLowerCase()} `
    .replace(/(\d),(?=\d{3}\b)/g, '$1')
    .replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty)\b(?=\s*(times|plus|minus|divided|multiplied|x\b|\*|\+|-|\/|squared|cubed))/g, (w) => NUM_WORDS[w])
    .replace(/(?<=\b(?:times|plus|minus|by|of|x)\s+)\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty)\b/g, (w) => NUM_WORDS[w])
    .replace(/(\d)\s*x\s*(?=[\d(])/g, '$1*')
    .replace(/×|\btimes\b|\bmultiplied by\b/g, '*')
    .replace(/÷|\bdivided by\b|\bover\b(?=\s*\d)/g, '/')
    .replace(/\bplus\b|\badded to\b/g, '+')
    .replace(/\bminus\b|\btake away\b|−/g, '-')
    .replace(/\bto the power of\b|\braised to\b|\*\*/g, '^')
    .replace(/\bsquared\b/g, '^2').replace(/\bcubed\b/g, '^3')
    .replace(/\b(the )?(square root of|sqrt)\s*/g, '√').replace(/\b(the )?(cube root of|cbrt)\s*/g, '∛')
    .replace(/(\d+(?:\.\d+)?)\s*(%|percent)\s*of\s*/g, '($1/100)*')
    .replace(/(\d+)\s*\/\s*(\d+)\s+of\s+/g, '($1/$2)*')
    .replace(/\bhalf of\s*/g, '(1/2)*').replace(/\b(a )?third of\s*/g, '(1/3)*').replace(/\b(a )?quarter of\s*/g, '(1/4)*');
  // The longest run that looks like a sum.
  const runs = s.match(/[√∛(]*\s*-?\d+(?:\.\d+)?(?:\s*[-+*/^)√∛(]+\s*-?\d*(?:\.\d+)?)*\s*\)*/g) || [];
  const run = runs.map((r) => r.trim()).filter((r) => /[-+*/^√∛]/.test(r.replace(/^-/, '')) && /\d/.test(r)).sort((a, b) => b.length - a.length)[0];
  if (!run || /^\d{1,2}\/\d{1,2}(\/\d{2,4})?$/.test(run)) return null; // a date, not a sum
  // A sum, or a phone number or a span of years? Sums are asked as sums, or are most of the message.
  const cue = /\b(what('?s| is)|how much|calculate|compute|solve|work out|equals?|times|plus|minus|divided|multiplied|percent|square root|cube root|sqrt|power|squared|cubed|sum|product|total|half|third|quarter)\b|[=×÷%^√+*]/i;
  if (!cue.test(String(message)) && run.replace(/\s+/g, '').length < 0.6 * String(message).replace(/\s+/g, '').length) return null;
  let i = 0;
  const src = run.replace(/\s+/g, '');
  const peek = () => src[i];
  const number = () => {
    const m = src.slice(i).match(/^\d+(?:\.\d+)?/);
    if (!m) throw new Error('number');
    i += m[0].length;
    return Number(m[0]);
  };
  const atom = () => {
    if (peek() === '-') { i++; return -atom(); }
    if (peek() === '√') { i++; return Math.sqrt(atom()); }
    if (peek() === '∛') { i++; return Math.cbrt(atom()); }
    if (peek() === '(') { i++; const v = sum(); if (peek() === ')') i++; return v; }
    return number();
  };
  const power = () => { const base = atom(); if (peek() === '^') { i++; return base ** power(); } return base; };
  const product = () => {
    let v = power();
    while (peek() === '*' || peek() === '/') { const op = src[i++]; const r = power(); v = op === '*' ? v * r : v / r; }
    return v;
  };
  const sum = () => {
    let v = product();
    while (peek() === '+' || peek() === '-') { const op = src[i++]; const r = product(); v = op === '+' ? v + r : v - r; }
    return v;
  };
  let value;
  try {
    value = sum();
  } catch {
    return null;
  }
  if (i < src.length) return null;
  const shown = src.replace(/\*/g, ' × ').replace(/\//g, ' ÷ ').replace(/\+/g, ' + ').replace(/(?<=\S)-/g, ' − ')
    .replace(/\((\d+(?:\.\d+)?) ÷ 100\) × /g, '$1% of ').replace(/\((\d+) ÷ (\d+)\) × /g, '$1/$2 of ');
  if (!Number.isFinite(value)) return /\/\(?0(?!\.\d*[1-9])/.test(src) ? { shown, result: "not defined: you can't divide by zero" } : null;
  const result = Math.abs(value) >= 1e15
    ? `about ${value.toExponential(6).replace(/\.?0+e/, 'e').replace(/e\+?(-?\d+)/, ' × 10^$1')}`
    : Number(value.toPrecision(12)).toLocaleString('en-US', { maximumFractionDigits: 10 });
  return { shown, result };
}

// ---- What kind of message --------------------------------------------------------

const HELLO = /^\s*(hi|hello|hey|yo|sup|thanks|thank you|thx|ok|okay|cool|nice|great|lol|haha|bye|good (morning|night|afternoon|evening))\b/i;
const MAKE = /^\s*(please\s+|can you\s+|could you\s+|would you\s+)*(write|make|create|draw|build|code|program|design|generate|compose|translate|summari[sz]e|rewrite|fix|edit|improve|play|pretend|imagine|tell me (a|an|another|some)( \w+){0,3}? (jokes?|stor(y|ies)|riddles?|poems?|fun facts?))\b/i;
const ADVICE = /\b(how (do|can|should|could) i|should i|what should i|i feel|i'?m (feeling|sad|bored|scared|lonely|angry|worried|upset)|help me)\b/i;
const SELF = /\b(who|what) are you\b|\bare you\b|\byour name\b|\bwho (made|created|built|trained) you\b|\bwhat can you do\b|\bhow are you\b|\bmy name\b|\babout me\b|\bamboola\b/i;
const NOW = /\b(what time|what day|what('s| is) the date|today|tonight|tomorrow|yesterday|right now|this (week|month|year)|current(ly)?|latest|news|weather)\b/i;
const ASKS = /^\s*((in|on|at|from|of|to|for|by|during|since|until|and|so|but|ok|okay|hey|um|also)\s+)*(who|what|whats|what's|when|where|which|why|how|is|are|was|were|do|does|did|can|could|has|have|had|name|tell me|list|define|explain|describe|give me)\b|\?\s*$/i;
// "capital of florida", "population of japan": a few words asking for a fact.
const SHORT_ASK = /^\s*(the\s+)?(capital|population|currency|money|language|languages|president|prime minister|king|queen|leader|author|inventor|height|size|area|distance|speed|age|meaning|definition|symbol|formula|founder|creator|year|date|birthday|age|biggest|largest|smallest|tallest|longest|fastest|highest|deepest|oldest|first|most)\b.{0,60}$/i;

// A hello or an "ok" before the message.
const withoutHello = (m) => m.replace(/^\s*((hi|hello|hey|yo|ok|okay|so|um|uh|well|thanks|thank you|thx|oh)\b[\s,!.]*)+/i, '');

// 'math' (a sum), 'fact' (a question about the world) or 'chat' (anything else: hello,
// stories, advice, code, questions about Amboola or about the time).
export function kindOf(message) {
  const m = String(message || '');
  if (calculate(m)) return 'math';
  if (m.length > 300 || /```/.test(m)) return 'chat';
  const rest = withoutHello(m); // "hi, who invented the telephone?" is a question of fact
  if (!rest.trim() || HELLO.test(rest) || MAKE.test(rest) || ADVICE.test(rest) || SELF.test(rest) || NOW.test(rest)) return 'chat';
  return ASKS.test(rest) || SHORT_ASK.test(rest) ? 'fact' : 'chat';
}

// ---- Wikipedia --------------------------------------------------------------------

// The words to search Wikipedia with: the question without its question words.
export function wikiSearchWords(question) {
  return unaccent(String(question || ''))
    .replace(/\bstands? for\b/gi, ' ')
    // Wikipedia's search takes "uk" for the start of "Ukraine": the names in full.
    .replace(/\b(the )?(uk|u\.k\.)(?=[\s?!.,]|$)/gi, ' United Kingdom ')
    .replace(/\b(the )?(usa|u\.s\.a?\.?)(?=[\s?!.,]|$)/gi, ' United States ')
    .replace(/[?!.,;:"“”()]/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !STOP.has(w.toLowerCase().replace(/[’']s$/, '').replace(/[’']/g, '')))
    .slice(0, 8)
    .join(' ');
}

// What a question is about, without what it asks ("nasa" in "what does nasa stand for").
const ASKING = new Set(['stand', 'invent', 'write', 'paint', 'discover', 'compose', 'found', 'build', 'sing', 'live', 'die',
  'win', 'begin', 'start', 'end', 'happen', 'large', 'small', 'tall', 'long', 'fast', 'old', 'far', 'near', 'hot', 'cold',
  'deep', 'heavy', 'first', 'last', 'most', 'least', 'main', 'best', 'famous', 'world', 'year', 'people', 'country'].map((w) => stem(w)));
export function wikiSubject(question) {
  const words = wikiSearchWords(question).split(' ').filter((w) => w && !ASKING.has(terms(w)[0] ?? ''));
  return words.join(' ');
}

const API = 'https://en.wikipedia.org/w/api.php';
// A film, song or TV series, when the question isn't about one: by its title, or by its
// first sentence ("The Biggest Loser is a reality television format").
const WORK = /\((?:\d{4} )?(?:[\w-]+ )?(film|tv series|miniseries|album|song|band|video game|novel|play|musical|ep|single|soundtrack|comics|manga|anime|character)\)$/i;
const WORK_START = /^[^.]{0,160}?\b(is|was|are) (an?|the) (\d{4} )?([\w-]+ ){0,4}?(film|movie|television|tv|reality|series|show|sitcom|album|song|single|band|video game|novel|comic|manga|anime|musical|podcast|magazine|newspaper|franchise)\b/i;
const NUMBERS = /\b(how (many|much|tall|high|long|far|old|big|heavy|fast|deep|hot|cold)|when|what year|population)\b/i;
// How to say a name ("(UK: mee-KONG, US: may-KAWNG)", "( JOR-jə)"): nothing to do with the
// question, and "UK" in one made the Mekong look like a river in the UK.
const SAYING = /\s*\((?:\s*|[^()]*(?:\b(?:UK|US):|[əɪʊʃʒθðŋæɒʌɔɜˈˌː])[^()]*)\)/g;
// An article about a person starts with their dates: "Karl Drais (29 April 1785 – 10 December 1851) was".
const PERSON = /^[^.()]{2,100}\((?:[^()]*\bborn\b[^()]*|[^()]*\b\d{3,4}\s*[–-]\s*[^()]*\b\d{3,4}\b[^()]*)\)\s*(?:was|is)\b/;

// "-est" words (and "most", "first"): the article must have the same one.
const SUPERLATIVE = /\b(\w+est|most|least|first|last)\b/i;
const MEASURE = new Set(['large', 'small', 'tall', 'long', 'fast', 'old', 'far', 'near', 'hot', 'cold', 'deep', 'heavy',
  'first', 'last', 'most', 'least'].map((w) => stem(w)));
// Words before a full stop that doesn't end a sentence: "No. 14", "U.S. Navy", "St. Louis".
const ABBREVIATION = /(?:^|[\s(])(?:No|Nos|Op|St|Mt|Ft|Mr|Mrs|Ms|Dr|Jr|Sr|Prof|Gen|Col|Lt|Capt|Sgt|Rev|Inc|Ltd|Co|Corp|vs|etc|approx|ca|c|[A-Z])\.$/;

// A text's sentences.
function sentencesOf(text) {
  const out = [];
  const ends = /[.!?]+(?=\s+["“(]?[A-Z])/g;
  let start = 0;
  for (let m; (m = ends.exec(text));) {
    const end = m.index + m[0].length;
    if (m[0] === '.' && ABBREVIATION.test(text.slice(start, end))) continue;
    out.push(text.slice(start, end).trim());
    start = end;
  }
  out.push(text.slice(start).trim());
  return out.filter(Boolean);
}

async function searchPages(get, words, signal) {
  const params = new URLSearchParams({
    action: 'query', format: 'json', formatversion: '2', origin: '*', redirects: '1',
    generator: 'search', gsrsearch: words, gsrlimit: '4', gsrnamespace: '0',
    prop: 'extracts|info', exintro: '1', explaintext: '1', exchars: '1500', exlimit: '4', inprop: 'url',
  });
  const res = await get(`${API}?${params}`, { signal });
  if (!res.ok) return [];
  return (await res.json())?.query?.pages || [];
}

// The start of the Wikipedia article that best fits a question: its first sentence and
// up to two more that fit the question best. { title, url, text } or null. It searches
// three ways (the whole question, its key words, and what it's about), then picks the
// article whose opening covers most of the question, so a question about the fastest
// snake doesn't get the Rubik's Snake.
export async function lookUpWikipedia(question, { fetch: get = globalThis.fetch, timeoutMs = 4000, signal } = {}) {
  const words = wikiSearchWords(question);
  if (!words || /[^\u0000-\u024f\s]/.test(words)) return null; // English Wikipedia only
  const searches = [...new Set([String(question).replace(/[?!.]+$/, '').trim(), words, wikiSubject(question)].filter(Boolean))];
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), timeoutMs);
  const onAbort = () => stop.abort();
  signal?.addEventListener('abort', onAbort);
  const pages = new Map();
  try {
    const lists = await Promise.all(searches.map((w) => searchPages(get, w, stop.signal).catch(() => [])));
    for (const list of lists) {
      for (const p of list) {
        if (!p.extract || /may refer to|may also refer to/i.test(p.extract)) continue;
        const was = pages.get(p.title);
        if (!was || (p.index ?? 9) < was.index) pages.set(p.title, { ...p, raw: p.extract, extract: p.extract.replace(SAYING, ''), index: p.index ?? 9 });
      }
    }
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
  if (!pages.size) return null;
  const q = [...new Set(terms(question))];
  const weight = (w) => (WEAK.has(w) ? 0.3 : 1);
  const total = q.reduce((n, w) => n + weight(w), 0) || 1;
  // What an article must cover: the question's last word about its subject (the river
  // in "the longest river in the UK" must be in the UK), and its "-est" word, if it has one
  // (a river in the UK that isn't the longest doesn't answer it).
  const subject = terms(wikiSubject(question));
  const must = new Set([subject.at(-1), ...(SUPERLATIVE.test(String(question)) ? q.filter((w) => MEASURE.has(w)) : [])].filter(Boolean));
  // Questions about who wrote, sang or made something are about a work (a book, a song).
  const wantsWork = /\b(film|movie|tv|series|show|album|song|band|game|novel|book|story|poem|play|musical|sing|sang|sung|singer|wrote|written|author|directed)\b/i.test(String(question));
  // "Who invented the bicycle?" is answered by an article about a person.
  const wantsPerson = /^\s*(who|whom)\b/i.test(String(question));
  let best = null;
  for (const p of pages.values()) {
    const title = new Set(terms(p.title));
    const body = new Set(terms(p.extract));
    if ([...must].some((w) => !title.has(w) && !body.has(w))) continue;
    const covered = q.reduce((n, w) => n + (title.has(w) || body.has(w) ? weight(w) : 0), 0) / total;
    // An article named only with the question's words ("Guacamole", "Moons of Saturn") is about it.
    const named = terms(p.title.replace(/\s*\([^)]*\)$/, ''));
    const about = named.length > 0 && named.every((w) => q.includes(w));
    let score = covered + (about ? 0.15 : 0) - 0.03 * p.index;
    if ((WORK.test(p.title) || WORK_START.test(p.extract)) && !wantsWork) score -= 0.3;
    if (/^Lists? of\b/.test(p.title)) score -= 0.2;
    if (/^Fictional\b/.test(p.title)) score -= 0.4;
    if (wantsPerson && PERSON.test(p.raw)) score += 0.25;
    if (!best || score > best.score) best = { p, score, covered };
  }
  if (!best || best.covered < 0.7) return null;
  const sentences = sentencesOf(best.p.extract.replace(/\s+/g, ' ').replace(/\s*\([^()]*\)/g, (m) => (m.length > 60 ? '' : m)))
    .filter((x) => x.length > 15);
  if (!sentences.length) return null;
  const qs = new Set(q);
  const numbers = NUMBERS.test(question);
  const fit = (x) => terms(x).filter((w) => qs.has(w)).length + (numbers && /\d/.test(x) ? 0.5 : 0);
  const [first, ...rest] = sentences;
  const picked = [first, ...rest.map((x, i) => ({ x, i, f: fit(x) })).filter((x) => x.f >= 1).sort((a, b) => b.f - a.f || a.i - b.i).slice(0, 2).sort((a, b) => a.i - b.i).map((x) => x.x)];
  let text = picked.join(' ');
  if (text.length > 700) text = `${text.slice(0, 700).replace(/\s+\S*$/, '')}…`;
  return { title: best.p.title, url: best.p.fullurl || `https://en.wikipedia.org/wiki/${encodeURIComponent(best.p.title.replace(/ /g, '_'))}`, text };
}

// ---- All together -----------------------------------------------------------------

// Words that point back to something asked before: "and its population?", "who wrote it?".
const REFERS = /\b(it|its|it's|they|them|their|there|that|this|those|these|he|him|his|she|her)\b/i;

// The facts for a message: { kind, facts: [{ text, source: 'book'|'calculator'|'wikipedia', title?, url? }] }.
// previous: the person's message before this one, for follow-ups. online: whether
// Wikipedia may be asked (only when the book has nothing good).
export async function findFacts(message, { book, previous = '', online = false, fetch, timeoutMs, signal } = {}) {
  const kind = kindOf(message);
  const facts = [];
  if (kind === 'math') {
    const sum = calculate(message);
    facts.push({ source: 'calculator', text: `Calculator: ${sum.shown} = ${sum.result}` });
    return { kind, facts };
  }
  if (kind !== 'fact') return { kind, facts };
  // A follow-up ("and its population?", "tell me more") is looked up together with the
  // question before it, as long as what that finds has one of the follow-up's own words.
  let asked = message;
  let found = searchBook(book, message);
  const own = [...new Set(terms(message))];
  const refers = REFERS.test(message);
  if (previous && (refers || !found.length)) {
    const both = `${String(previous).slice(0, 300)} ${message}`;
    const withBefore = searchBook(book, both, 3, { need: own });
    // "What about France?" after a question about Germany is about France: the
    // question before only counts when this one points back to it or finds nothing.
    if (withBefore.length || (refers && own.length <= 1)) {
      asked = both;
      found = withBefore;
    }
  }
  for (const f of found) facts.push({ source: 'book', text: f.text });
  if (online && !(found[0]?.cover >= 0.8)) {
    const wiki = await lookUpWikipedia(asked, { fetch, timeoutMs, signal });
    if (wiki) facts.push({ source: 'wikipedia', title: wiki.title, url: wiki.url, text: `Wikipedia, "${wiki.title}": ${wiki.text}` });
  }
  return { kind, facts };
}
