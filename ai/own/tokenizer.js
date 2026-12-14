// Amboola's tokenizer in the browser: byte-level BPE, the same as train/tokenizer.py
// (Hugging Face tokenizers, ByteLevel). It splits text into the pieces the model
// reads and turns the model's pieces back into text. Works in browsers, workers and Node.

// GPT-2's split: contractions, words, numbers, punctuation, spaces.
const SPLIT = /'s|'t|'re|'ve|'m|'ll|'d| ?\p{L}+| ?\p{N}+| ?[^\s\p{L}\p{N}]+|\s+(?!\S)|\s+/gu;

// Bytes as printable characters (the ByteLevel alphabet).
function byteChars() {
  const keep = [];
  for (let b = 33; b <= 126; b++) keep.push(b);
  for (let b = 161; b <= 172; b++) keep.push(b);
  for (let b = 174; b <= 255; b++) keep.push(b);
  const toChar = new Array(256);
  for (const b of keep) toChar[b] = String.fromCharCode(b);
  let n = 0;
  for (let b = 0; b < 256; b++) if (toChar[b] === undefined) toChar[b] = String.fromCharCode(256 + n++);
  const toByte = new Map(toChar.map((c, b) => [c, b]));
  return { toChar, toByte };
}
const { toChar: BYTE_CHAR, toByte: CHAR_BYTE } = byteChars();
const utf8 = new TextEncoder();

export const SPECIAL = ['<|pad|>', '<|bos|>', '<|end|>', '<|user|>', '<|bot|>', '<|mem|>',
  '<|fast|>', '<|medium|>', '<|high|>', '<|mega|>', '<|chat|>', '<|code|>'];
// Special token ids by name: ID.bos, ID.end, ID.fast...
export const ID = Object.fromEntries(SPECIAL.map((s, i) => [s.slice(2, -2), i]));

export class Tokenizer {
  // vocab: { special, tokens: [string per id], merges: ["a b", ...] } (vocab.json)
  constructor(vocab) {
    this.tokens = vocab.tokens;
    this.ids = new Map(this.tokens.map((t, i) => [t, i]));
    this.ranks = new Map(vocab.merges.map((m, i) => [m, i]));
    this.cache = new Map();
    this.bytes = this.tokens.map((t, i) => (i < SPECIAL.length ? new Uint8Array(0) : Uint8Array.from([...t].map((c) => CHAR_BYTE.get(c)))));
  }

  get size() { return this.tokens.length; }

  // The BPE merges for one piece of text (already in byte characters).
  bpe(word) {
    const hit = this.cache.get(word);
    if (hit) return hit;
    let parts = [...word];
    while (parts.length > 1) {
      let best = -1;
      let rank = Infinity;
      for (let i = 0; i < parts.length - 1; i++) {
        const r = this.ranks.get(parts[i] + ' ' + parts[i + 1]);
        if (r !== undefined && r < rank) { rank = r; best = i; }
      }
      if (best < 0) break;
      const merged = parts[best] + parts[best + 1];
      const next = [];
      for (let i = 0; i < parts.length; i++) {
        if (i < parts.length - 1 && parts[i] + ' ' + parts[i + 1] === parts[best] + ' ' + parts[best + 1]) {
          next.push(merged);
          i++;
        } else next.push(parts[i]);
      }
      parts = next;
    }
    const ids = parts.map((p) => this.ids.get(p));
    if (this.cache.size > 20000) this.cache.clear();
    this.cache.set(word, ids);
    return ids;
  }

  encode(text) {
    const out = [];
    for (const m of String(text).matchAll(SPLIT)) {
      let word = '';
      for (const b of utf8.encode(m[0])) word += BYTE_CHAR[b];
      for (const id of this.bpe(word)) out.push(id);
    }
    return out;
  }

  decode(ids) {
    return new TextDecoder().decode(this.joinBytes(ids));
  }

  joinBytes(ids) {
    let n = 0;
    for (const id of ids) n += this.bytes[id]?.length || 0;
    const out = new Uint8Array(n);
    let at = 0;
    for (const id of ids) {
      const b = this.bytes[id];
      if (b) { out.set(b, at); at += b.length; }
    }
    return out;
  }

  // Turns tokens into text as they arrive, holding back half a character until
  // the rest of its bytes come.
  streamer() {
    const dec = new TextDecoder();
    return {
      push: (id) => dec.decode(this.bytes[id] || new Uint8Array(0), { stream: true }),
      end: () => dec.decode(),
    };
  }
}
