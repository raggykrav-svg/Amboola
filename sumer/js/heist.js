// Bank jobs: walk up to a bank's door (green € marker) and press E. Stand in the marker while the
// alarm rings to grab cash; the longer you stay, the more you get and the more wanted stars. Police
// cars wait outside when you come out. Lose the police and the money is yours; get busted and it's gone.
// Banks are at real bank locations in Limassol but have made-up names.
import * as THREE from 'three';

const BANKS = [
  { n: 'Old Town Savings', x: 106, z: -645 },
  { n: 'Molos Trust', x: 188, z: 114 },
  { n: 'Aphrodite Bank', x: 1019, z: -1207 },
  { n: 'Neapoli Credit', x: 2138, z: -2139 },
  { n: 'Germasogeia Gold Bank', x: 4000, z: -3435 },
  { n: 'Zakaki Mutual', x: -1548, z: 841 },
  { n: 'Kapsalos Bank', x: -1126, z: -2918 },
  { n: 'Polemidia Credit Union', x: -2869, z: -1481 },
  { n: 'Agios Athanasios Bank', x: 2677, z: -2563 },
];
const GRAB_MAX = 12;   // seconds of grabbing for the biggest haul

export class Heist {
  constructor(o) {
    Object.assign(this, o); // scene, city, player, police, jobs, wallet, sound, ui, driving
    this.banks = BANKS.map((b) => ({ ...b, ...this.door(b.x, b.z), closed: 0 }));
    this.beams = this.banks.map((b) => this.jobs.beam(b.dx, b.dz, 0x3ddc84, 1.6, 22));
    this.state = null; // null | 'grab' | 'run'
    this.cash = 0; this.bank = null; this.t = 0;
  }
  // a free spot outside the bank, on the pavement or the street
  door(x, z) {
    for (let r = 2; r < 40; r += 1.5) for (let a = 0; a < Math.PI * 2; a += Math.max(0.15, 1.2 / r)) {
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, s = this.city.surfaceAt(px, pz);
      if (s === 7 || s === 6 || s === 5) return { dx: px, dz: pz };
    }
    return { dx: x + 5, dz: z };
  }
  near() {
    if (this.state || this.driving.car) return null;
    const p = this.player.pos;
    return this.banks.find((b) => Math.hypot(b.dx - p.x, b.dz - p.z) < 4) || null;
  }
  start(b) {
    if (this.police.busting > 0 || this.police.afterBust > 0) return;
    if (b.closed > this.t) { this.ui.flash(`🔒 ${b.n} is closed after the robbery. Try another bank later.`); return; }
    if (this.jobs.job) this.jobs.stop('Job stopped');
    this.state = 'grab'; this.bank = b; this.cash = 0; this.grabT = 0;
    this.ui.flash(`💰 Grab the cash! Stay in the green circle. The alarm is ringing!`);
    this.sound.alarm(true);
    this.police.addWanted(1, `Bank alarm at ${b.n}!`, null);
  }
  update(dt) {
    this.t += dt;
    const p = this.player.pos;
    const tt = performance.now() / 1000;
    this.beams.forEach((bm, i) => { const b = this.banks[i]; bm.visible = b.closed <= this.t && this.state !== 'run'; bm.children[0].material.opacity = 0.2 + 0.1 * Math.sin(tt * 3 + i); });
    // no stars left while running with the money (nobody is after you any more): it's yours
    if (this.state === 'run' && !this.police.wanted && !(this.police.busting > 0)) { if (this.police.onEscape) this.police.onEscape(0); else this.escaped(); }
    if (this.state === 'grab') {
      const b = this.bank;
      const inside = Math.hypot(b.dx - p.x, b.dz - p.z) < 5 && !this.driving.car;
      if (inside) {
        this.grabT += dt;
        const before = this.cash;
        this.cash += Math.round((260 + 120 * Math.random()) * dt * 10) / 10;
        // more money, more stars: one more star at €1,200, €2,400, €3,600 and €4,400
        for (const [lim, st] of [[1200, 2], [2400, 3], [3600, 4], [4400, 5]]) if (before < lim && this.cash >= lim && this.police.wanted < st) this.police.addWanted(st - this.police.wanted, `€${lim.toLocaleString('en')} stolen: more police!`, null);
      }
      if (!inside || this.grabT >= GRAB_MAX) this.run();
    }
  }
  // out of the bank: police cars are waiting outside
  run() {
    const b = this.bank;
    this.state = 'run'; this.cash = Math.round(this.cash);
    b.closed = this.t + 300;
    this.sound.alarm(false);
    // two or three police cars stop on the street outside, facing the door, and wait a moment
    const n = Math.min(3, 2 + Math.floor(this.cash / 2500));
    const spots = [];
    for (let k = 0; k < 24 && spots.length < n; k++) {
      const a = (k / 24) * Math.PI * 2 * 5 + Math.random() * 0.3, r = 18 + (k % 3) * 8;
      const q = this.jobs.roadPoint(b.dx + Math.cos(a) * r, b.dz + Math.sin(a) * r, 30);
      if (!q) continue;
      const d = Math.hypot(q.x - b.dx, q.z - b.dz);
      if (d < 10 || d > 45 || spots.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < 9)) continue;
      spots.push(q);
    }
    spots.forEach((q, i) => {
      const toward = (b.dx - q.x) * Math.cos(q.ry) - (b.dz - q.z) * Math.sin(q.ry) > 0;
      this.police.spawnAt(q.x, q.z, toward ? q.ry : q.ry + Math.PI, 2.5 + i);
    });
    this.police.track = 8; this.police.last = { x: this.player.pos.x, z: this.player.pos.z };
    this.ui.flash(`🚔 The police are waiting outside! Lose them to keep €${this.cash.toLocaleString('en')}`);
  }
  escaped() { // called when you lose the police
    if (this.state !== 'run') return 0;
    const cash = this.cash;
    this.wallet.add(cash, `${this.bank.n} job`);
    this.ui.toast('💰', 'BANK JOB DONE', `€${cash.toLocaleString('en')} is yours`, `You got away from ${this.bank.n} and the police lost you.`);
    this.state = null; this.cash = 0;
    return cash;
  }
  busted() { if (this.state) { this.ui.flash('💸 The police took the stolen money back'); this.state = null; this.cash = 0; this.sound.alarm(false); } }
  status() {
    if (this.state === 'grab') return { title: `💰 Robbing ${this.bank.n}`, text: `Stay in the circle · ${Math.max(0, GRAB_MAX - this.grabT).toFixed(0)} s to grab more`, right: `€${Math.round(this.cash).toLocaleString('en')}` };
    if (this.state === 'run') return { title: '🚔 Get away!', text: 'Lose the police to keep the money', right: `€${this.cash.toLocaleString('en')}` };
    return null;
  }
  markers() { return this.banks.filter((b) => b.closed <= this.t).map((b) => ({ x: b.dx, z: b.dz, i: '💰' })); }
}
