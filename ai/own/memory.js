// Amboola's memory: the articles, coding lessons and app facts Amboola 1.3 and 1.5
// look things up in, and the search that finds them (BM25). This is the same search
// as train/retrieval.py, which made the training data, so keep the two in step:
// the same words, stopwords, endings, weights and threshold.

const STOP = new Set(`
a an the is are was were be been being am to of and or in on at for with about from by as into than then so if but not no yes
what whats who whos whom where wheres when why how which whose do does did done doing can could would should will shall may might must
me my mine i im ive id you your yours youre u ur it its this that these those there here they them their we us our he him his she her
tell explain please pls plz give show know want like need let lets get got say said some any all very really just also more most much many
hi hey hello thanks thank ok okay oh well yeah kind sort thing things something anything stuff one ones way ways
`.split(/\s+/).filter(Boolean));

const WORD = /[\p{L}\p{N}]+/gu;
const TITLE_WEIGHT = 3;
const BODY_WORDS = 120;
const K1 = 1.2;
const B = 0.75;
const COVER_MIN = 0.6;
const LESSON_BOOST = 1.2;
const PLAIN_BOOST = 1.03;

// Length in characters (as Python counts them), not UTF-16 units.
const chars = (w) => (/[\uD800-\uDBFF]/.test(w) ? [...w].length : w.length);

// Words whose many-form isn't the one-form plus an ending.
const IRREGULAR = new Map(Object.entries({
  children: 'child', mice: 'mouse', teeth: 'tooth', feet: 'foot', geese: 'goose', men: 'man', women: 'woman',
  wolves: 'wolf', leaves: 'leaf', knives: 'knife', halves: 'half', shelves: 'shelf', thieves: 'thief', elves: 'elf',
}));

// One form for a word and its plural: volcanoes, beaches, boxes and stories find
// volcano, beach, box and story.
export function stem(w) {
  const n = chars(w);
  const one = IRREGULAR.get(w);
  if (one) return one;
  if (n > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
  if (n > 4 && (w.endsWith('sses') || w.endsWith('xes') || w.endsWith('zzes') || w.endsWith('ches') || w.endsWith('shes'))) return w.slice(0, -2);
  if (n > 5 && w.endsWith('oes')) return w.slice(0, -2);
  if (n > 3 && w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us') && !w.endsWith('is')) return w.slice(0, -1);
  return w;
}

export function terms(text) {
  const out = [];
  for (const m of String(text).toLowerCase().matchAll(WORD)) {
    const w = m[0];
    if (chars(w) < 2 || STOP.has(w)) continue;
    out.push(stem(w));
  }
  return out;
}

export const mainTitle = (title) => title.replace(/\s*\(.*\)\s*$/, '');

// The text a document is found by.
function body(doc) {
  if (doc.k === 'a') return doc.p.map((p) => p.join(' ')).join(' ');
  if (doc.k === 'l' && doc.q?.length) return doc.q.join(' ') + ' ' + doc.x;
  return doc.x;
}

// Small talk ("how are you?", "what time is it?") is found by its words, not by search:
// most of its words are stopwords. The keys to try, best first (the same as
// train/retrieval.py talk_keys): the words as written (lowercase, no apostrophes, no
// please); then the core, without "amboola", greetings and "can you" in front, and
// "today" or "lol" at the end ("hey amboola, how are you doing today?" → "how are you
// doing"); then the core with one word left out ("i am so bored" → "i am bored"),
// except when a "not" could flip what it means.
const POLITE = new Set(['please', 'pls', 'plz']);
const LEAD = new Set(['hey', 'hi', 'hello', 'yo', 'ok', 'okay', 'so', 'well', 'um', 'oh', 'and', 'but', 'also']);
const ASKING = new Set(['can', 'could', 'will', 'would']);
const TRAIL = new Set(['today', 'now', 'tonight', 'lol', 'haha', 'bro', 'buddy', 'dude', 'man', 'friend', 'mate', 'again']);
const NOT = new Set(['not', 'no', 'never', 'dont', 'cant', 'isnt', 'wont', 'didnt', 'doesnt', 'arent', 'wasnt', 'nothing', 'nobody']);
// "i am" and "i'm" are the same key ("im"), like "what is" and "what's".
const JOIN = new Map(Object.entries({ 'i am': 'im', 'you are': 'youre', 'it is': 'its', 'what is': 'whats', 'how is': 'hows', 'that is': 'thats',
  'do not': 'dont', 'does not': 'doesnt', 'is not': 'isnt', 'are not': 'arent', 'can not': 'cant', 'cannot': 'cant', 'i have': 'ive' }));
function joined(words) {
  const out = [];
  for (let i = 0; i < words.length; i++) {
    const two = i + 1 < words.length ? JOIN.get(`${words[i]} ${words[i + 1]}`) : undefined;
    if (two) { out.push(two); i++; } else out.push(JOIN.get(words[i]) || words[i]);
  }
  return out;
}
export function talkKeys(text) {
  const words = joined((String(text).toLowerCase().replace(/['\u2019]/g, '').match(WORD) || []).filter((w) => !POLITE.has(w)));
  const keys = [words.join(' ')];
  let core = words.filter((w) => w !== 'amboola');
  for (;;) {
    if (core.length > 1 && LEAD.has(core[0])) core = core.slice(1);
    else if (core.length > 2 && ASKING.has(core[0]) && core[1] === 'you') core = core.slice(2);
    else break;
  }
  while (core.length > 1 && TRAIL.has(core[core.length - 1])) core = core.slice(0, -1);
  keys.push(core.join(' '));
  if (core.length >= 3 && core.length <= 8 && !core.some((w) => NOT.has(w))) {
    for (let i = 0; i < core.length; i++) keys.push([...core.slice(0, i), ...core.slice(i + 1)].join(' '));
  }
  return [...new Set(keys.filter(Boolean))];
}

// docs: memory.json: [{k: 'a' (article) | 'l' (lesson) | 'm' (Amboola fact) | 't' (small talk),
// t: title, p: paragraphs of sentences (articles), x: text, m: more (lessons),
// q: questions (lessons, small talk), f/m/h: the Fast, Medium and High answers (small talk)}]
export class Memory {
  constructor(all) {
    // Small talk is looked up by its words; everything else is searched.
    this.talks = new Map();
    for (const d of all) if (d.k === 't') for (const q of d.q) { const [key] = talkKeys(q); if (key && !this.talks.has(key)) this.talks.set(key, d); }
    const docs = all.filter((d) => d.k !== 't');
    this.docs = docs;
    const n = docs.length;
    this.len = new Float64Array(n);
    this.titles = new Array(n);
    this.plain = new Uint8Array(n);
    // Each word's list of the documents it is in, and how often (kept in typed
    // arrays, so the memory fits in a phone's memory too).
    const lists = new Map();
    for (let i = 0; i < n; i++) {
      const d = docs[i];
      const counts = new Map();
      for (const t of terms(d.t)) counts.set(t, (counts.get(t) || 0) + TITLE_WEIGHT);
      for (const t of terms(body(d).split(/\s+/).filter(Boolean).slice(0, BODY_WORDS).join(' '))) counts.set(t, (counts.get(t) || 0) + 1);
      let sum = 0;
      for (const [t, c] of counts) {
        sum += c;
        let list = lists.get(t);
        if (!list) lists.set(t, (list = [[], []]));
        list[0].push(i);
        list[1].push(c);
      }
      this.len[i] = sum;
      const title = terms(mainTitle(d.t));
      this.titles[i] = title.length > 1 ? [...new Set(title)] : title;
      this.plain[i] = mainTitle(d.t) === d.t ? 1 : 0;
    }
    let total = 0;
    for (let i = 0; i < n; i++) total += this.len[i];
    this.avg = total / Math.max(1, n);
    this.idf = new Map();
    this.post = new Map();
    for (const [t, [ids, tfs]] of lists) {
      this.idf.set(t, Math.log(1 + (n - ids.length + 0.5) / (ids.length + 0.5)));
      this.post.set(t, { ids: Int32Array.from(ids), tf: Uint16Array.from(tfs) });
    }
  }

  // The small-talk entry for a message, or null: "Hey, how are you?" finds "how are you".
  talk(text) {
    for (const key of talkKeys(text)) {
      const d = this.talks.get(key);
      if (d) return d;
    }
    return null;
  }

  // [{score, doc}], best first, only matches that pass the threshold.
  search(query, k = 1, code = false) {
    const q = [...new Set(terms(query))];
    if (!q.length) return [];
    const scores = new Map();
    for (const t of q) {
      const idf = this.idf.get(t);
      if (idf === undefined) continue;
      const { ids, tf } = this.post.get(t);
      for (let j = 0; j < ids.length; j++) {
        const i = ids[j];
        const norm = (tf[j] * (K1 + 1)) / (tf[j] + K1 * (1 - B + (B * this.len[i]) / this.avg));
        scores.set(i, (scores.get(i) || 0) + idf * norm);
      }
    }
    if (!scores.size) return [];
    const qs = new Set(q);
    for (const [i, s] of scores) {
      const title = this.titles[i];
      let hit = 0;
      for (const t of title) if (qs.has(t)) hit++;
      const cover = title.length ? hit / title.length : 0;
      let v = s * (COVER_MIN + (1 - COVER_MIN) * cover);
      if (code && this.docs[i].k === 'l') v *= LESSON_BOOST;
      if (this.plain[i]) v *= PLAIN_BOOST;
      scores.set(i, v);
    }
    let best = 0;
    for (const t of q) best += this.idf.get(t) || 0;
    best *= K1 + 1;
    const need = Math.max(3.0, 0.45 * best);
    return [...scores].filter(([, s]) => s >= need).sort((a, b) => b[1] - a[1] || b[0] - a[0]).slice(0, k)
      .map(([i, score]) => ({ score, doc: this.docs[i] }));
  }
}

// The words to look up: the last message, plus the one before it when the last is short.
export function queryFor(userMessages) {
  const last = userMessages[userMessages.length - 1] || '';
  if (terms(last).length < 2 && userMessages.length >= 2) return userMessages[userMessages.length - 2] + ' ' + last;
  return last;
}

// Whole sentences, in order, up to about `words` words (at least one). Paragraphs kept.
export function cutSentences(paras, words) {
  const out = [];
  let n = 0;
  for (const p of paras) {
    const cur = [];
    for (const s of p) {
      const w = s.split(/\s+/).filter(Boolean).length;
      if (n && n + w > words) break;
      cur.push(s);
      n += w;
    }
    if (cur.length) out.push(cur.join(' '));
    if (cur.length < p.length || n >= words) break;
  }
  return out.join('\n\n');
}

// "Tell me more": an article the chat already talked about goes on with the sentences
// after the ones Amboola said (at most 5), as in the training data. said: the earlier replies.
export function goOn(doc, said) {
  if (doc.k !== 'a' || !said) return doc;
  const sents = doc.p.flat();
  let used = 0;
  while (used < sents.length && said.includes(sents[used])) used++;
  if (!used) return doc;
  const rest = sents.slice(used);
  return rest.length ? { ...doc, p: [rest.slice(0, 5)] } : doc;
}

// How much of a document the memory shows, by level, in words (as in the training data).
export const MEM_WORDS = { fast: 60, medium: 130, high: 260, mega: 60 };

export function docText(doc, level) {
  if (doc.k === 'a') return `Article: ${doc.t}\n${cutSentences(doc.p, MEM_WORDS[level] || 130)}`;
  if (doc.k === 'l') return `Lesson: ${doc.t}\n${doc.x}${level === 'high' && doc.m ? `\n\n${doc.m}` : ''}`;
  return `Amboola: ${doc.t}\n${doc.x}`;
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// One answer of a small-talk entry for a level, as in training (build_data.py talk_answer),
// with the model's name, the person's name and the time filled in.
// o: { model: 'Amboola 1.3', person: 'Alex', now: Date }
const NO_NAME = ["I don't know your name yet! What should I call you?", "You haven't told me your name yet. What should I call you?"];
export function talkAnswer(doc, level, o = {}, random = Math.random) {
  const any = (xs) => xs[Math.floor(random() * xs.length)];
  let text;
  if (level === 'high' && doc.m.length) text = any(doc.m) + (doc.h.length ? `\n\n${any(doc.h)}` : '');
  else if (level === 'medium' && doc.m.length) text = any(doc.m);
  else text = any(doc.f.length ? doc.f : doc.m);
  const person = o.person || '';
  if (text.includes('{Name}') && !person) return any(NO_NAME);
  const now = o.now || new Date();
  const h = now.getHours() % 12 || 12;
  return text.replaceAll('{name}', person ? ` ${person}` : '').replaceAll('{Name}', person || 'friend').replaceAll('{model}', o.model || 'Amboola')
    .replaceAll('{time}', `${h}:${String(now.getMinutes()).padStart(2, '0')} ${now.getHours() < 12 ? 'AM' : 'PM'}`)
    .replaceAll('{day}', `${DAYS[(now.getDay() + 6) % 7]}, ${MONTHS[now.getMonth()]} ${now.getDate()}, ${now.getFullYear()}`)
    .replaceAll('{year}', String(now.getFullYear()));
}

// "Saturday, December 12, 2026, 6:42 PM"
export function nowText(date) {
  const h = date.getHours() % 12 || 12;
  const day = DAYS[(date.getDay() + 6) % 7];
  return `${day}, ${MONTHS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}, ${h}:${String(date.getMinutes()).padStart(2, '0')} ${date.getHours() < 12 ? 'AM' : 'PM'}`;
}

// A sum in the message ("what is 25 times 4"), worked out, for the memory: "Math: 25 × 4 = 100".
const NUM = '(-?\\d+(?:\\.\\d+)?)';
const OP = '(\\+|-|\\*|x|×|\\/|÷|plus|minus|times|multiplied by|divided by|over)';
const SUM = new RegExp(`(?:^|[^\\w.:/-])${NUM}\\s*${OP}\\s*${NUM}(?![\\w.:/-])`, 'i');
const SYMBOL = { '+': '+', plus: '+', '-': '-', minus: '-', '*': '×', x: '×', '×': '×', times: '×', 'multiplied by': '×', '/': '÷', '÷': '÷', 'divided by': '÷', over: '÷' };

export function formatNumber(x) {
  if (Math.abs(x - Math.round(x)) < 1e-9) return (Math.round(x) || 0).toLocaleString('en-US');
  return x.toLocaleString('en-US', { maximumFractionDigits: 4 });
}

export function mathFact(text) {
  text = String(text);
  const m = text.match(SUM);
  if (!m) return '';
  // Only a plain sum ("what is 12 x 7?"), not numbers inside a longer question.
  const rest = text.slice(0, m.index) + ' ' + text.slice(m.index + m[0].length);
  if (/\d/.test(rest) || rest.split(/\s+/).filter(Boolean).length > 7) return '';
  const a = Number(m[1]);
  const b = Number(m[3]);
  const sym = SYMBOL[m[2].toLowerCase()];
  if (!sym || !Number.isFinite(a) || !Number.isFinite(b)) return '';
  let r;
  if (sym === '+') r = a + b;
  else if (sym === '-') r = a - b;
  else if (sym === '×') r = a * b;
  else { if (b === 0) return `Math: ${m[1]} ÷ 0 can't be worked out: you can't divide by zero.`; r = a / b; }
  return `Math: ${m[1]} ${sym} ${m[3]} = ${formatNumber(r)}`;
}
