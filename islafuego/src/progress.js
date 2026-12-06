// Saved progress: medals, best results, golden eggs, fixed glitches, the Dino Book and what is unlocked.
// Everything lives in localStorage, so it survives closing the browser.
const KEY = 'islafuego.save.1';

function fresh() {
  return {
    v: 1, intro: false,
    medals: {}, best: {}, plays: {},
    eggs: [], glitches: 0, photos: [], snaps: 0,
    hat: 'ranger', paint: 'stock', seen: {},
    stats: { crashes: 0, honks: 0, km: 0, air: 0, pets: 0, hatsBack: 0, sneezed: 0, tackled: 0, dances: 0, towed: 0 },
  };
}

// what you get, and how: hats for the ranger, paint jobs for your car
export const UNLOCKS = {
  hat: {
    ranger: { how: 'Standard issue', ok: () => true },
    party: { how: 'Finish any challenge', ok: p => p.done() >= 1 },
    cowboy: { how: 'Earn 5 medals', ok: p => p.medalCount() >= 5 },
    chef: { how: 'Find 5 golden eggs', ok: p => p.d.eggs.length >= 5 },
    propeller: { how: 'Fix 3 glitches', ok: p => p.d.glitches >= 3 },
    cone: { how: 'Crash 30 times (we noticed)', ok: p => p.d.stats.crashes >= 30 },
    banana: { how: 'Honk 50 times', ok: p => p.d.stats.honks >= 50 },
    dino: { how: 'Photograph all 8 kinds of dinosaur', ok: p => p.d.photos.length >= 8 },
    crown: { how: 'Win 10 gold medals', ok: p => p.golds() >= 10 },
    glitch: { how: 'Fix 15 glitches', ok: p => p.d.glitches >= 15 },
  },
  paint: {
    stock: { how: 'Fresh from the factory', ok: () => true },
    flamingo: { how: 'Earn 3 medals', ok: p => p.medalCount() >= 3 },
    lime: { how: 'Find 10 golden eggs', ok: p => p.d.eggs.length >= 10 },
    ocean: { how: 'Earn 12 medals', ok: p => p.medalCount() >= 12 },
    zebra: { how: 'Photograph 5 kinds of dinosaur', ok: p => p.d.photos.length >= 5 },
    lava: { how: 'Get any medal in Rex\'s Lunch', ok: p => (p.d.medals.feed || 0) >= 1 },
    gold: { how: 'Win 15 gold medals', ok: p => p.golds() >= 15 },
    rainbow: { how: 'Find all 30 golden eggs', ok: p => p.d.eggs.length >= 30 },
  },
};

export class Progress {
  constructor() {
    this.d = fresh();
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (s && s.v === 1) { this.d = { ...fresh(), ...s, stats: { ...fresh().stats, ...(s.stats || {}) } }; }
    } catch (e) { /* a broken save starts fresh */ }
    // things that were already unlocked do not pop up again
    for (const type of ['hat', 'paint']) for (const id of Object.keys(UNLOCKS[type])) if (this.unlocked(type, id)) this.d.seen[type + ':' + id] = 1;
  }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.d)); } catch (e) { /* private mode */ } }
  reset() { this.d = fresh(); this.save(); }

  medal(id) { return this.d.medals[id] || 0; }                     // 0 none, 1 bronze, 2 silver, 3 gold
  medalCount() { return Object.values(this.d.medals).reduce((a, b) => a + b, 0); }   // a gold counts as 3 medals
  golds() { return Object.values(this.d.medals).filter(m => m >= 3).length; }
  done() { return Object.values(this.d.medals).filter(m => m >= 1).length; }
  // a finished challenge: keep the best medal and the best result
  award(id, level, value, lowerIsBetter) {
    const prev = this.medal(id), best = this.d.best[id];
    this.d.plays[id] = (this.d.plays[id] || 0) + 1;
    if (level > prev) this.d.medals[id] = level;
    let newBest = false;
    if (level > 0 && (best === undefined || (lowerIsBetter ? value < best : value > best))) { this.d.best[id] = value; newBest = best !== undefined; }
    this.save();
    return { prev, newBest, best: this.d.best[id] };
  }
  unlocked(type, id) { const u = UNLOCKS[type][id]; return !!u && u.ok(this); }
  // anything new since last time? returns [{ type, id }]
  newUnlocks() {
    const out = [];
    for (const type of ['hat', 'paint']) for (const id of Object.keys(UNLOCKS[type])) {
      const k = type + ':' + id;
      if (!this.d.seen[k] && this.unlocked(type, id)) { this.d.seen[k] = 1; out.push({ type, id }); }
    }
    if (out.length) this.save();
    return out;
  }
  stat(k, add = 1) { this.d.stats[k] = (this.d.stats[k] || 0) + add; }
}
