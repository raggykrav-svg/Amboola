// Economy (doc 6.8): integer dollars. Cash on hand plus a stash at safehouses, so a death or a mugging does not wipe
// a fortune. The ledger is a history for the phone Wallet, not a bank sim.
export class Economy {
  constructor(game) { this.g = game; this.cash = 240; this.stash = 0; this.ledger = []; this.owned = { vehicles: [], properties: ['safe.cami', 'safe.wade'] }; }
  log(amount, why) { this.ledger.unshift({ amount, why, t: this.g.time.totalHours }); if (this.ledger.length > 60) this.ledger.pop(); }
  earn(amount, why = '') { amount = Math.round(amount); if (amount <= 0) return; this.cash += amount; this.log(amount, why); this.g.events.emit('cash:changed', { delta: amount, why }); }
  canAfford(amount) { return this.cash >= amount; }
  spend(amount, why = '') { amount = Math.round(amount); if (this.cash < amount) return false; this.cash -= amount; this.log(-amount, why); this.g.events.emit('cash:changed', { delta: -amount, why }); return true; }
  // A bill that must be paid: takes cash first, then the stash; never below zero (doc 2.13: a tunable loss, not everything).
  charge(amount, why = '') {
    amount = Math.round(amount);
    const fromCash = Math.min(this.cash, amount); this.cash -= fromCash;
    const fromStash = Math.min(this.stash, amount - fromCash); this.stash -= fromStash;
    this.log(-(fromCash + fromStash), why);
    this.g.events.emit('cash:changed', { delta: -(fromCash + fromStash), why });
    return fromCash + fromStash;
  }
  deposit(amount) { amount = Math.min(this.cash, Math.round(amount)); this.cash -= amount; this.stash += amount; this.log(0, `Stashed $${amount}`); this.g.events.emit('cash:changed', { delta: -amount, why: 'stash' }); return amount; }
  withdraw(amount) { amount = Math.min(this.stash, Math.round(amount)); this.stash -= amount; this.cash += amount; this.g.events.emit('cash:changed', { delta: amount, why: 'withdraw' }); return amount; }
  save() { return { cash: this.cash, stash: this.stash, ledger: this.ledger.slice(0, 30), owned: this.owned }; }
  load(s) { if (!s) return; this.cash = s.cash ?? 240; this.stash = s.stash ?? 0; this.ledger = s.ledger || []; this.owned = { vehicles: [], properties: ['safe.cami', 'safe.wade'], ...(s.owned || {}) }; }
}
