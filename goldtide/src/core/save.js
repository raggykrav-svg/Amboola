// SaveService: versioned JSON blobs with a checksum in localStorage (doc 6.12, 7.4).
// Slots: 'auto' plus manual slots 1..10. Systems register a section with save()/load(); adding a field needs a default,
// renaming a key needs a migration in MIGRATIONS.
import { hashString } from './rng.js';

export const SAVE_VERSION = 3;
const PREFIX = 'goldtide.save.';
const MIGRATIONS = {
  // version n -> n+1
  1: blob => { blob.sections.economy = blob.sections.economy || { cash: blob.sections.player?.cash ?? 200, stash: 0 }; return blob; },
  2: blob => { blob.sections.world = blob.sections.world || { discovered: [] }; return blob; },
};

export class SaveService {
  constructor(events) { this.events = events; this.sections = new Map(); }
  register(name, provider) { this.sections.set(name, provider); }
  slotKey(slot) { return PREFIX + slot; }
  write(slot, meta = {}) {
    const sections = {};
    for (const [name, p] of this.sections) {
      try { sections[name] = p.save(); } catch (e) { console.error('[save] section failed', name, e); }
    }
    const body = JSON.stringify(sections);
    const blob = { v: SAVE_VERSION, time: Date.now(), meta, sum: hashString(body), sections };
    try {
      localStorage.setItem(this.slotKey(slot), JSON.stringify(blob));
      this.events.emit('save:written', { slot, meta });
      return true;
    } catch (e) {
      console.error('[save] write failed', e);
      this.events.emit('save:failed', { slot, error: String(e) });
      return false;
    }
  }
  read(slot) {
    let blob;
    try { blob = JSON.parse(localStorage.getItem(this.slotKey(slot)) || 'null'); } catch (e) { return { error: 'corrupt' }; }
    if (!blob) return null;
    if (hashString(JSON.stringify(blob.sections)) !== blob.sum) console.warn('[save] checksum mismatch in slot', slot, '- loading anyway');
    while (blob.v < SAVE_VERSION) {
      const m = MIGRATIONS[blob.v];
      if (m) blob = m(blob);
      blob.v++;
    }
    return blob;
  }
  apply(blob) {
    for (const [name, p] of this.sections) {
      try { p.load(blob.sections[name], blob); } catch (e) { console.error('[save] load failed for section', name, e); }
    }
    this.events.emit('save:loaded', blob);
  }
  list() {
    const out = [];
    for (const slot of ['auto', 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
      try {
        const raw = localStorage.getItem(this.slotKey(slot));
        if (!raw) { out.push({ slot, empty: true }); continue; }
        const b = JSON.parse(raw);
        out.push({ slot, time: b.time, meta: b.meta || {} });
      } catch (e) { out.push({ slot, corrupt: true }); }
    }
    return out;
  }
  remove(slot) { localStorage.removeItem(this.slotKey(slot)); }
  latest() {
    const all = this.list().filter(s => s.time);
    all.sort((a, b) => b.time - a.time);
    return all[0] || null;
  }
}
