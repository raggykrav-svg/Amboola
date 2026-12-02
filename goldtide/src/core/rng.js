// RandomService: seeded random streams so bugs can be replayed (doc 1.4).
// Streams are named ('gameplay', 'atmosphere', 'director', 'world'); each derives from the base seed.
export function hashString(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export class Rng {
  constructor(seed = 1) { this.s = seed >>> 0 || 1; }
  next() {
    let t = (this.s = (this.s + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a, b) { return a + (b - a) * this.next(); }
  int(a, b) { return Math.floor(this.range(a, b + 1)); }
  chance(p) { return this.next() < p; }
  pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
  weighted(entries) { // [[item, weight], ...]
    let total = 0; for (const e of entries) total += e[1];
    let r = this.next() * total;
    for (const e of entries) { if ((r -= e[1]) <= 0) return e[0]; }
    return entries[entries.length - 1][0];
  }
  gauss() { return (this.next() + this.next() + this.next() + this.next() - 2) / 2; }
}

export class RandomService {
  constructor(seed) { this.seed = seed >>> 0; this.streams = new Map(); }
  stream(name) {
    let r = this.streams.get(name);
    if (!r) { r = new Rng(hashString(name) ^ this.seed); this.streams.set(name, r); }
    return r;
  }
  // A throwaway generator for deterministic layout work (world building) keyed by a string.
  keyed(key) { return new Rng(hashString(key) ^ 0x9e3779b9); }
}
