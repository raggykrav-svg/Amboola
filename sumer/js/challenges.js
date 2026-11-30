// Challenges: missions with euro rewards, saved in the browser.
export const CHALLENGES = [
  { id: 'wheels', i: '🚗', n: 'Get some wheels', d: 'Drive any car.', pay: 50 },
  { id: 'taxi', i: '🚕', n: 'Taxi driver', d: 'Finish a 5-fare taxi shift.', pay: 150 },
  { id: 'food', i: '🥙', n: 'Hot and fast', d: 'Finish 4 souvlaki deliveries.', pay: 150 },
  { id: 'race', i: '🏁', n: 'Seafront champion', d: 'Win the seafront race (beat the par time).', pay: 250 },
  { id: 'chat', i: '💬', n: 'Local friend', d: 'Talk to 5 people (press T next to someone).', pay: 100 },
  { id: 'friends', i: '📱', n: 'Popular', d: 'Get 3 phone numbers (ask people while you talk to them).', pay: 100 },
  { id: 'meet', i: '☕', n: 'Coffee with a friend', d: 'Call a friend (P) and meet them.', pay: 150 },
  { id: 'places', i: '🗺️', n: 'Tourist', d: 'Find 10 famous places.', pay: 300 },
  { id: 'speed', i: '💨', n: 'Speed demon', d: 'Drive at 150 km/h.', pay: 150 },
  { id: 'drift', i: '🌀', n: 'Drift king', d: 'Drift sideways for 3 seconds without stopping (Space).', pay: 200 },
  { id: 'theft', i: '🔑', n: 'Borrowed wheels', d: 'Take a car from the street and lose the police.', pay: 200 },
  { id: 'escape3', i: '😎', n: 'Escape artist', d: 'Lose the police with 3 or more stars.', pay: 400 },
  { id: 'bank', i: '💰', n: 'The bank job', d: 'Rob a bank and get away with the money.', pay: 300 },
  { id: 'bigbank', i: '🏦', n: 'The big score', d: 'Get away with €3,000 or more from one bank.', pay: 600 },
  { id: 'stars5', i: '⭐', n: 'Most wanted', d: 'Reach 5 wanted stars.', pay: 300 },
  { id: 'home', i: '🏡', n: 'Home sweet home', d: 'Buy a house (🏠 on the map).', pay: 250 },
  { id: 'estate', i: '🏘️', n: 'Property tycoon', d: 'Own 4 houses.', pay: 2000 },
  { id: 'boss', i: '💼', n: 'The boss', d: 'Buy a business (💼 on the map).', pay: 300 },
  { id: 'team', i: '👥', n: 'Big team', d: 'Have 10 people in one business.', pay: 1000 },
  { id: 'delivery', i: '🚚', n: 'Special delivery', d: 'Buy something in a shop and get it delivered to your house.', pay: 100 },
  { id: 'newcar', i: '🔑', n: 'Brand new', d: 'Buy a new car at a car dealer (🚘 on the map).', pay: 200 },
  { id: 'downhill', i: '🚵', n: 'Downhill', d: 'Ride a mountain bike from the top of Agia Napa mountain to the beach.', pay: 200 },
  { id: 'rich', i: '🤑', n: 'Rich in Limassol', d: 'Have €10,000.', pay: 1000 },
];

export class Challenges {
  constructor(o) { Object.assign(this, o); this.done = new Set(this.store.get('challenges', [])); this.driftT = 0; }
  complete(id) {
    if (this.done.has(id)) return;
    const c = CHALLENGES.find((q) => q.id === id); if (!c) return;
    this.done.add(id); this.store.set('challenges', [...this.done]);
    this.ui.toast(c.i, 'CHALLENGE COMPLETE', c.n, `${c.d} Reward: €${c.pay}`);
    setTimeout(() => this.wallet.add(c.pay, 'challenge'), 1200);
  }
  // checked a few times a second
  update(dt, s) {
    if (s.inCar) this.complete('wheels');
    if (s.kmh >= 150) this.complete('speed');
    if (s.inCar && s.slip > 5 && s.kmh > 20) { this.driftT += dt; if (this.driftT >= 3) this.complete('drift'); } else this.driftT = 0;
    if (s.stars >= 5) this.complete('stars5');
    if (s.money >= 10000) this.complete('rich');
    if (s.found >= 10) this.complete('places');
  }
  render(el) {
    el.innerHTML = `<div class="chsum">Done ${this.done.size} of ${CHALLENGES.length}</div>` + CHALLENGES.map((c) => `<div class="ch${this.done.has(c.id) ? ' ok' : ''}"><span class="i">${c.i}</span><span class="t"><b>${c.n}</b><small>${c.d}</small></span><span class="p">${this.done.has(c.id) ? '✔' : '€' + c.pay}</span></div>`).join('');
  }
}
