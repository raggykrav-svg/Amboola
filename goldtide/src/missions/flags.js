// Story flags (doc 4.6): explicit named flags, not a hidden karma number. Bool, int or string values with defaults.
// Partnership trust is an int band; people have status strings (alive, angry, allied, arrested, dead).
export const FLAG_DEFAULTS = {
  partner_unlocked: false, act: 1, trust: 50, debt_rooker: 4000, federal_introduced: false, identity_exposed: false,
  inez_contact: false, evidence_board: false, listener_feed: false, metro_unlocked: true, keys_open: false,
  'status.inez': 'unknown', 'status.mateo': 'alive', 'status.samir': 'unknown', 'status.lourdes': 'unknown', 'status.whitcomb': 'unknown',
  'status.paige': 'unknown', 'status.voss': 'unknown', 'status.july': 'unknown', 'status.rooker': 'alive', 'status.nets': 'unknown', 'status.dolly': 'unknown',
};

export class Flags {
  constructor(game) { this.g = game; this.v = { ...FLAG_DEFAULTS }; this.evidence = []; this.contacts = new Set(['Tía Rivas', 'Mateo']); }
  get(k) { return this.v[k]; }
  set(k, val) { if (this.v[k] === val) return; const old = this.v[k]; this.v[k] = val; this.g.events.emit('flag:changed', { key: k, value: val, old }); }
  add(k, n) { this.set(k, (this.v[k] || 0) + n); }
  trust() { const t = this.v.trust; return t < 35 ? 'low' : t > 70 ? 'high' : 'mid'; }
  pin(id, title, text) { if (this.evidence.some(e => e.id === id)) return; this.evidence.push({ id, title, text, t: this.g.time.totalHours }); this.g.events.emit('evidence:pinned', { id, title }); this.g.hud?.toast('📌 ' + title); }
  addContact(name) { if (!this.contacts.has(name)) { this.contacts.add(name); this.g.events.emit('contact:added', name); } }
  save() { return { v: this.v, evidence: this.evidence, contacts: [...this.contacts] }; }
  load(s) { if (!s) return; this.v = { ...FLAG_DEFAULTS, ...s.v }; this.evidence = s.evidence || []; this.contacts = new Set(s.contacts || []); }
}
