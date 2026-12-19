// Pictures from the web. When someone asks to see something real ("show me a picture
// of a tiger", "send me photos of the Eiffel Tower", "what does a narwhal look like?"),
// Amboola finds free pictures of it on Wikipedia and shows them in the reply, each with
// who made it, its license and a link to where it came from. Every model gets them,
// because the app finds them, not the model.
//
// Only the words for what they want to see go to Wikipedia, never the chat or who they
// are. The pictures come from the Wikipedia article that best matches those words: its
// main picture, chosen by Wikipedia's editors, and for "pictures" (more than one) a few
// more from the same article. Only pictures from Wikimedia Commons are used, where
// every picture is free to share. Asking Amboola to draw ("draw a tiger") still draws.

const API = 'https://en.wikipedia.org/w/api.php';
const COMMONS = 'https://commons.wikimedia.org/';
export const MOST = 4; // pictures for "pictures of ...": the main one and up to 3 more

// ---- What they want to see --------------------------------------------------------

const PIC = String.raw`(?:pictures?|photos?|photographs?|images?|pics?|pix|snapshots?|selfies?)`;
const KIND = String.raw`(?:(?:a|an|some|the|few|a few|couple of|a couple of|\d+|two|three|four|five|more|another|other|any)\s+)*` +
  String.raw`(?:(?:real|actual|nice|cool|cute|beautiful|pretty|good|great|awesome|amazing|lovely|funny|hd|high[- ]quality|high[- ]res|color|colour|black and white|recent|new|old)\s+)*`;
const ASKS = [
  // "show me a picture of a tiger", "send photos of the moon", "find me an image of Mars"
  new RegExp(String.raw`\b(?:show|send|give|find|get|fetch|bring|display|share|post|search(?:\s+for)?|look\s+up|google|pull\s+up)\s+(?:me\s+|us\s+)?(?:with\s+)?${KIND}${PIC}\s+(?:of|from|showing|with)\s+(.+)`, 'i'),
  // "can I see a picture of a tiger", "let me see photos of Paris", "may we have an image of..."
  new RegExp(String.raw`\b(?:can|could|may|let|lemme)\s+(?:i|we|me|us)\s+(?:please\s+)?(?:see|have|get|look\s+at|view)\s+${KIND}${PIC}\s+(?:of|from|showing)\s+(.+)`, 'i'),
  // "i want a picture of a horse", "i'd love to see photos of whales"
  new RegExp(String.raw`\b(?:i|we)\s*(?:want|need|would\s+like|'d\s+like|would\s+love|'d\s+love|wanna)\s+(?:to\s+(?:see|have|get)\s+)?${KIND}${PIC}\s+(?:of|from|showing)\s+(.+)`, 'i'),
  // "picture of a tiger", "photos of the eiffel tower please"
  new RegExp(String.raw`^\W*(?:(?:hey|hi|ok|okay|please|pls|amboola)[\s,!]+)*${KIND}${PIC}\s+(?:of|from|showing)\s+(.+)`, 'i'),
  // "what does a narwhal look like?", "how does Saturn look?" (not "what would the world
  // look like without bees")
  /\bwhat\s+(?:does|do|did)\s+(.+?)\s+look\s+like(?:\s+(?:please|pls))?\s*(?:[?!.]+\s*)?$/i,
  /\bhow\s+(?:does|do)\s+(.+?)\s+look(?:\s+(?:please|pls))?\s*(?:[?!.]+\s*)?$/i,
];
// "show me a tiger", "show me the Eiffel Tower": a short thing to look at.
const SHOW = /^\W*(?:(?:hey|hi|ok|okay|please|pls|amboola)[\s,!]+)*(?:can you\s+|could you\s+|please\s+)?(?:show|send)\s+(?:me|us)\s+(.+)$/i;
const NOT_A_THING = /^(?:how|what|why|when|where|who|whom|which|whether|if|that|this|these|those|it|them|me|my|your|our|his|her|their|something|anything|everything|stuff|more|again|around|off|up)\b/i;
const NOT_SHOWN = /\b(?:game|games|story|stories|poem|poems|joke|jokes|song|songs|trick|tricks|example|examples|idea|ideas|way|ways|tip|tips|list|lists|plan|recipe|recipes|code|program|answer|answers|steps|step|magic|message|messages|email|text|link|links|file|files|note|notes|summary|table|chart|quiz|result|results|difference|math|work|rest|skills?)\b/i;
// Asking to draw or make a picture: the model draws it (the app shows drawings).
const DRAW = /\b(?:draw|drew|drawn|drawing|sketch\w*|paint|painting|painted|illustrat\w*|design\w*|create|make|made|generate|render|svg|cartoon|clip\s*art|logo|icon|sticker|avatar|wallpaper|poster|comic|emoji|ascii|code|program|website|html|css|app)\b/i;
// What they want to see, when it's about them or the chat, can't be found on Wikipedia.
const PERSONAL = /^(?:i|me|myself|us|we|you|yourself|my|your|our|this|that|it|them|him|her|his|their|what|how|which)\b/i;
// Not a picture: "a video of a cat", "a graph of sales", "a meme".
const NOT_A_PICTURE = /^(?:videos?|clips?|movies?|films?|gifs?|songs?|audio|recordings?|timelines?|graphs?|charts?|tables?|lists?|memes?|data|stats|statistics|scores?)\b/i;
// Without a picture word, an idea or a saying isn't something to look at: "show me the
// money", "show me some love", "what does the future look like?".
const ABSTRACT = /^(?:future|past|present|life|love|success|happiness|sadness|joy|fear|anger|freedom|peace|hope|death|time|money|truth|respect|mercy|god|heaven|hell|afterlife|perfection|beauty|nothing|everything)$/i;
// Pictures Amboola doesn't look for.
const UNSAFE = /\b(?:nude|nudes|naked|nsfw|porn\w*|sex(?:y|ual\w*|ting)?|erotic\w*|boobs?|breasts?|nipples?|genital\w*|penis\w*|vagina\w*|butt|ass|xxx|hentai|lingerie|(?<!\bal\s)gore|gory|corpses?|dead\s+bod(?:y|ies)|behead\w*|decapitat\w*|mutilat\w*|murder\w*|suicide|self[- ]harm|torture\w*|execution|lynch\w*)\b/i;

// The words to search with: without please, thanks and the like at the end, and
// without "a", "the" and "some" at the start.
function cleanSubject(text) {
  let s = String(text || '')
    .replace(/[\r\n].*$/s, '') // the first line is the ask
    .replace(/\s*[?!.]+\s*(?:please|pls|thanks?|thank you|thx)?\s*$/i, '')
    .replace(/[“”"]/g, '')
    .trim();
  for (let i = 0; i < 3; i++) {
    s = s.replace(/[\s,]+(?:please|pls|plz|thanks|thank you|thx|for me|for us|now|right now|here|real quick|quickly|asap|if you can|if possible|online|from the (?:web|internet)|on the (?:web|internet)|from wikipedia)$/i, '')
      .replace(/[?!.,;:]+$/, '')
      .trim();
  }
  s = s.replace(/^(?:(?:a|an|the|some|any|one|two|three|four|five|\d+)\s+)+/i, '')
    .replace(/^(?:(?:real|actual|nice|cool|cute|beautiful|pretty|good|great|awesome|amazing|lovely|funny)\s+)+/i, '')
    .trim();
  return s;
}

// What a message asks to see: { subject: 'tiger', many: false, asked: 'a tiger' }, or
// null when it doesn't ask to see something real (or asks to draw or make one).
export function pictureAsk(message) {
  const text = String(message || '').trim();
  if (!text || text.length > 200 || /```/.test(text) || UNSAFE.test(text)) return null;
  const line = text.split('\n')[0];
  let found = null;
  for (const re of ASKS) {
    const m = line.match(re);
    if (m) { found = { raw: m[1], at: m.index, all: m[0] }; break; }
  }
  if (!found) {
    const m = line.match(SHOW);
    const thing = m?.[1].trim();
    if (thing && !NOT_A_THING.test(thing) && !NOT_SHOWN.test(thing) && thing.split(/\s+/).length <= 5) found = { raw: m[1], at: m.index, all: m[0] };
  }
  if (!found) return null;
  // The words before what they want to see ("show me a picture of ").
  const before = found.all.slice(0, found.all.endsWith(found.raw) ? found.all.length - found.raw.length : found.all.indexOf(found.raw));
  // "draw me a picture of a tiger" or "make an image of a castle" is a drawing.
  if (DRAW.test(line.slice(0, found.at + before.length))) return null;
  const asked = found.raw.replace(/[\s,]+(?:please|pls|plz|thanks|thank you)\W*$/i, '').replace(/[?!.]+$/, '').trim();
  const subject = cleanSubject(found.raw);
  if (!subject || subject.length > 80 || subject.split(/\s+/).length > 8 || PERSONAL.test(subject) || DRAW.test(subject) || NOT_A_PICTURE.test(subject)) return null;
  if (ABSTRACT.test(subject) && !new RegExp(String.raw`\b${PIC}\b`, 'i').test(before)) return null;
  const many = /\b(?:pictures|photos|photographs|images|pics|pix|snapshots|some|few|couple|more|\d+|two|three|four|five)\b/i.test(before);
  return { subject, many, asked: asked || subject };
}

// ---- Wikipedia --------------------------------------------------------------------

async function getJson(get, params, signal) {
  const res = await get(`${API}?${new URLSearchParams({ format: 'json', formatversion: '2', origin: '*', ...params })}`, { signal });
  if (!res.ok) throw new Error(`Wikipedia answered ${res.status}`);
  return res.json();
}

const plainText = (html) => String(html || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  .replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
const words = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter((w) => w.length > 1)
  .map((w) => (w.length > 3 ? w.replace(/(?:ies)$/, 'y').replace(/(?:es|s)$/, '') : w));

// The article whose main picture to show: the best search result that has a free one.
// An article named with the words they asked for ("Tiger" for "tigers") comes first.
function bestPage(pages, subject) {
  const want = words(subject);
  const usable = pages.filter((p) => p.pageimage && p.thumbnail?.source
    && !/\(disambiguation\)$/i.test(p.title) && !/^Lists? of\b/i.test(p.title)
    && !/may refer to|same term/i.test(p.description || ''));
  if (!usable.length) return null;
  const score = (p) => {
    const title = words(p.title.replace(/\s*\([^)]*\)$/, ''));
    const named = title.length > 0 && title.join(' ') === want.join(' ');
    const shared = want.filter((w) => title.includes(w)).length / (want.length || 1);
    return (named ? 2 : 0) + shared - 0.15 * (p.index ?? 9);
  };
  return usable.map((p) => ({ p, s: score(p) })).sort((a, b) => b.s - a.s)[0].p;
}

// Files in an article that are photos of what it's about, not maps, flags, logos or charts.
const NOT_A_PHOTO = /(?:^|[\s_\-(])(?:map|maps|locator|location|range|distribution|flag|flags|logo|icon|symbol|seal|coat[\s_]of[\s_]arms|emblem|signature|diagram|chart|graph|plot|scheme|schematic|skeleton|anatomy|cladogram|phylogeny|blank|outline|stub|edit|wiki\w*|commons|question|padlock|disambig|portal|audio|speaker|sound)(?=$|[\s_\-.),])/i;
const PHOTO_FILE = /\.(?:jpe?g|png|webp)$/i;
// A file's name without numbers and its ending: the frames of one animation share it.
const stem = (key) => key.toLowerCase().replace(/\.[a-z]+$/, '').replace(/[\d_\s\-().]+/g, ' ').trim();
// A picture's address on Wikimedia's servers (upload. or thumb.wikimedia.org), without the
// tags Wikimedia adds to say where a link was found. '' for any other address.
export function wikimediaUrl(url) {
  try {
    const u = new URL(String(url || ''));
    if (u.protocol !== 'https:' || !/^(?:upload|thumb)\.wikimedia\.org$/.test(u.hostname)) return '';
    for (const k of [...u.searchParams.keys()]) if (/^utm_/i.test(k)) u.searchParams.delete(k);
    return u.href;
  } catch {
    return '';
  }
}

// Free pictures of what they asked to see: [{ title, description, page, thumb, width,
// height, file, filePage, artist, license }], the article's main picture first. [] when
// Wikipedia has none. o: { many (up to MOST pictures, else 1), fetch, timeoutMs, signal }.
export async function findPictures(subject, { many = false, fetch: get = globalThis.fetch, timeoutMs = 6000, signal } = {}) {
  const what = String(subject || '').trim();
  if (!what || /[^\u0000-\u024f\s]/.test(what)) return []; // English Wikipedia only
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), timeoutMs);
  const onAbort = () => stop.abort();
  signal?.addEventListener('abort', onAbort);
  try {
    const found = await getJson(get, {
      action: 'query', redirects: '1', generator: 'search', gsrsearch: what, gsrlimit: '5', gsrnamespace: '0',
      prop: 'pageimages|description|info', piprop: 'thumbnail|name', pithumbsize: '960', pilimit: '5', pilicense: 'free', inprop: 'url',
    }, stop.signal);
    const page = bestPage(found?.query?.pages || [], what);
    if (!page) return [];
    // For "pictures", the article's other pictures, in the order the page shows them.
    const lead = String(page.pageimage).replace(/ /g, '_');
    let more = [];
    if (many) {
      const parsed = await getJson(get, { action: 'parse', page: page.title, prop: 'images', redirects: '1' }, stop.signal).catch(() => null);
      const seen = new Set([stem(lead)]);
      for (const name of parsed?.parse?.images || []) {
        const key = String(name).replace(/ /g, '_');
        if (!PHOTO_FILE.test(key) || NOT_A_PHOTO.test(key.replace(/\.[a-z]+$/i, '')) || seen.has(stem(key))) continue;
        seen.add(stem(key)); // one of "Construction 1.jpg", "Construction 2.jpg"...
        more.push(key);
        if (more.length >= 8) break;
      }
    }
    // Who made each one, its license and a picture of the right size.
    const files = await getJson(get, {
      action: 'query', titles: [lead, ...more].map((k) => `File:${k}`).join('|'),
      prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: '960', iiextmetadatafilter: 'Artist|LicenseShortName',
    }, stop.signal);
    const info = new Map();
    for (const f of files?.query?.pages || []) {
      const ii = f.imageinfo?.[0];
      const name = String(f.title || '').replace(/^File:/, '');
      if (ii && name) info.set(name.replace(/ /g, '_'), { name, ii });
    }
    const out = [];
    for (const key of [lead, ...more]) {
      const f = info.get(key);
      if (!f) continue;
      const { ii } = f;
      // Only Wikimedia Commons, where every picture is free to share, and big enough to see.
      if (!String(ii.descriptionurl || '').startsWith(COMMONS)) continue;
      if (key !== lead && (!/^image\/(?:jpeg|png|webp)$/.test(ii.mime || '') || (ii.width || 0) < 400 || (ii.height || 0) < 300)) continue;
      // Not a long strip (a 360° panorama), which would show as a sliver.
      if (key !== lead && (ii.width / ii.height > 2.6 || ii.height / ii.width > 2.6)) continue;
      const thumb = wikimediaUrl(ii.thumburl || ii.url);
      if (!thumb) continue;
      const meta = ii.extmetadata || {};
      out.push({
        title: page.title,
        description: page.description || '',
        page: page.fullurl || `https://en.wikipedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, '_'))}`,
        thumb,
        width: ii.thumbwidth || ii.width || 0,
        height: ii.thumbheight || ii.height || 0,
        file: f.name.replace(/\.[a-z]+$/i, ''),
        filePage: ii.descriptionurl,
        artist: plainText(meta.Artist?.value).slice(0, 80) || 'Unknown',
        license: plainText(meta.LicenseShortName?.value).slice(0, 40) || 'See its page',
      });
      if (out.length >= (many ? MOST : 1)) break;
    }
    return out;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

// ---- For the models ---------------------------------------------------------------

// A line for a model's instructions about the pictures the reply shows. web: the reply's
// { subject, status: 'found'|'none'|'off'|'offline', pictures }. '' for nothing to say.
export function pictureNote(web) {
  if (!web?.subject) return '';
  const n = web.pictures?.length || 0;
  if (web.status === 'found' && n) {
    const article = web.pictures[0].title;
    return `They asked to see ${web.subject}. The app found ${n === 1 ? 'a real picture' : `${n} real pictures`} of it on Wikipedia (from the article "${article}") and shows ${n === 1 ? 'it' : 'them'} with your answer, so don't say you can't show pictures, don't draw one, and don't write links or image code. You can't see ${n === 1 ? 'it' : 'them'}: in one to three sentences, say what ${web.subject} is or what it looks like.`;
  }
  if (web.status === 'none') return `They asked to see ${web.subject}, but the app found no free picture of it on Wikipedia. Say so in a few words, then say what it is or looks like in a sentence or two, and offer to draw it.`;
  if (web.status === 'off') return `They asked to see ${web.subject}. Pictures from the web are turned off in Settings, so no picture is shown: say in a few words that they can turn on "Pictures from the web" in Settings, then say what it is or looks like in a sentence or two.`;
  if (web.status === 'offline') return `They asked to see ${web.subject}, but this device is offline, so no picture could be found on the web. Say so in a few words, then say what it is or looks like in a sentence or two.`;
  return '';
}
