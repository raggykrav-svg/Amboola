// Businesses you can buy (💼 on the map): a kiosk, a café, a car wash, a bakery, a beach bar and a hotel,
// in real buildings of Limassol. They earn money every hour of the game (one minute of play): €200 an
// hour with only you, €500 with 10 people, more in busy places, and a little more every level (a new
// level for every €3,000 a business has earned). Ask people to work for you while you talk to them (T).
import * as THREE from 'three';

export const BUSINESSES = [
  { id: 'kiosk', n: 'Old town kiosk', i: '🗞️', x: 67, z: -183, price: 4000, busy: 1.0, d: 'A periptero in the old town: newspapers, cold drinks, ice cream and lottery tickets.' },
  { id: 'carwash', n: 'Zakaki car wash', i: '🧽', x: -1305, z: 742, price: 6000, busy: 1.05, d: 'Wash and polish for the cars of the west side.' },
  { id: 'bakery', n: 'Neapoli bakery', i: '🥐', x: 1707, z: -1495, price: 7000, busy: 1.1, d: 'Fresh bread, koulouri and halloumi pies every morning.' },
  { id: 'cafe', n: 'Molos café', i: '☕', x: 271, z: 113, price: 8000, busy: 1.15, d: 'Frappé and Cyprus coffee one street from the sea.' },
  { id: 'beachbar', n: 'Dasoudi beach bar', i: '🍹', x: 3992, z: -1969, price: 12000, busy: 1.3, d: 'Cold drinks and music on the sand under the pine trees.' },
  { id: 'hotel', n: 'Seafront hotel', i: '🏨', x: 2479, z: -1690, price: 20000, busy: 1.6, d: 'Seven floors of rooms by the beach, full of tourists all summer.' },
];
export const MAX_STAFF = 10;   // people, you included
export const HOUR = 60;        // seconds of play for one hour of the game
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export function level(b) { return Math.min(10, 1 + Math.floor(b.earned / 3000)); }
// €200 an hour with 1 person (you), €500 with 10, times the busy place, +10 % a level
export function rate(b) { const n = 1 + b.staff.length; return Math.round((200 + (n - 1) * (300 / 9)) * b.busy * (1 + 0.1 * (level(b) - 1))); }

function signTex(top, bottom, bg, fg) {
  const c = document.createElement('canvas'); c.width = 320; c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 320, 160); g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(6, 6, 308, 148);
  g.fillStyle = fg; g.textAlign = 'center'; g.font = 'bold 34px sans-serif'; g.fillText(top, 160, 66); g.font = 'bold 28px sans-serif'; g.fillText(bottom, 160, 118);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Business {
  constructor(o) {
    Object.assign(this, o); // scene, city, jobs, houses, store, wallet, sound, ui {flash, toast}, life, player, driving, police, msg(th, name, text)
    const saved = this.store.get('biz', {});
    this.list = BUSINESSES.map((b) => ({ ...b, ...this.houses.door(b.x, b.z), owned: !!saved[b.id], staff: (saved[b.id] && saved[b.id].staff) || [], earned: (saved[b.id] && saved[b.id].earned) || 0, people: [] }));
    for (const b of this.list) { b.beam = this.jobs.beam(b.dx, b.dz, 0xb45cc4, 1.3, 14); b.sign = this.makeSign(b); this.paint(b); }
    this.payT = 0; this.hours = 0; this.sum = 0;
  }
  save() { const o = {}; for (const b of this.list) if (b.owned) o[b.id] = { staff: b.staff, earned: b.earned }; this.store.set('biz', o); }
  owned() { return this.list.filter((b) => b.owned); }
  totalRate() { return this.owned().reduce((a, b) => a + rate(b), 0); }
  makeSign(b) {
    const g = new THREE.Group();
    const pm = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.5 });
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.3, 0.08), pm); p.position.set(s * 0.8, 1.15, 0); g.add(p); }
    const board = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.9), new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide }));
    board.position.y = 1.95; g.add(board);
    const fx = -Math.sin(b.ry), fz = -Math.cos(b.ry);
    let at = [b.dx - fz * 2, b.dz + fx * 2];
    for (const [bk, sd] of [[-0.8, 2], [-0.8, -2], [-1.5, 2], [-1.5, -2], [0, 2.4], [0, -2.4]]) {
      const x = b.dx + fx * bk - fz * sd, z = b.dz + fz * bk + fx * sd, srf = this.city.surfaceAt(x, z);
      if (srf !== 12 && srf !== 0 && srf !== 8) { at = [x, z]; break; }
    }
    g.position.set(at[0], this.city.surfaceAt(at[0], at[1]) === 7 ? 0.12 : 0, at[1]); g.rotation.y = b.ry;
    g.userData.board = board; this.scene.add(g);
    return g;
  }
  paint(b) {
    const m = b.sign.userData.board.material; if (m.map) m.map.dispose();
    m.map = b.owned ? signTex(`${b.i} OPEN`, b.n, '#7b5cc4', '#ffffff') : signTex('BUSINESS FOR SALE', `€${b.price.toLocaleString('en')}`, '#ffffff', '#7b5cc4');
    m.needsUpdate = true;
  }
  near() {
    if (this.driving.car) return null;
    const p = this.player.pos;
    return this.list.find((b) => Math.hypot(b.dx - p.x, b.dz - p.z) < 3) || null;
  }
  buy(b) {
    if (b.owned) return true;
    if (this.wallet.money < b.price) return false;
    this.wallet.add(-b.price, b.n);
    b.owned = true; b.staff = []; b.earned = 0; this.save(); this.paint(b);
    this.ui.toast(b.i, 'NEW BUSINESS', b.n, `It's yours! It earns €${rate(b)} every hour of the game (1 minute). Ask people to work for you (T, then 💼) to earn more.`);
    this.msg('biz', 'My Business', `${b.i} Welcome to your new business: ${b.n}! Now it's only you, €${rate(b)} an hour. Hire people to earn up to €${Math.round(500 * b.busy)} an hour.`);
    if (this.onBuy) this.onBuy(this.owned().length);
    return true;
  }
  sell(id) {
    const b = this.list.find((q) => q.id === id); if (!b || !b.owned) return 0;
    const money = Math.round(b.price * 0.7 / 10) * 10;
    for (const p of b.people) { const i = this.life.people.indexOf(p); if (i >= 0) this.life.people.splice(i, 1); }
    b.owned = false; b.staff = []; b.earned = 0; b.people = []; this.save(); this.paint(b);
    this.wallet.add(money, `sold ${b.n}`);
    return money;
  }
  // "Will you work for me?" while talking to someone: returns their answer
  invite(p, name = p && p.name) {
    const mine = this.owned();
    if (!mine.length) return 'Work for you? You don\'t have a business! 😄';
    if (p && p.staffOf) { const b = this.list.find((q) => q.id === p.staffOf); return `I already work for you at ${b ? b.n : 'your business'}, boss! 😄`; }
    if (mine.some((b) => b.staff.includes(name))) return `I already work for you, boss! 😄`;
    if (p && p.noJob) return 'I told you, I have a job already. Sorry!';
    if (this.police.wanted) { if (p) p.noJob = true; return 'Work for someone the police are chasing? No way! 😬'; }
    if (Math.random() < 0.3) { if (p) p.noJob = true; return pick(['Thanks, but I already have a job. 😊', 'Hmm, no thank you. I like my job at the port.', 'Sorry, I\'m a student. Maybe next summer!']); }
    const free = mine.filter((b) => b.staff.length < MAX_STAFF - 1).sort((a, b2) => a.staff.length - b2.staff.length);
    if (!free.length) return 'Your businesses are all full (10 people each)! But thank you. 😊';
    const b = free[0];
    b.staff.push(name); this.save();
    if (p) { p.staffOf = b.id; this.later && this.later(3, () => this.walkTo(p, b)); }
    this.later && this.later(0.8, () => this.ui.flash(`💼 ${name} works at ${b.n} now: ${1 + b.staff.length} people, €${rate(b)} an hour`));
    this.msg('biz', 'My Business', `${b.i} ${name} joined ${b.n}. ${1 + b.staff.length} people now: €${rate(b)} an hour.`);
    if (this.onStaff) this.onStaff(1 + b.staff.length);
    return pick([`Really? Yes! I'd love to work at ${b.n}! When do I start? 😄`, `A job at ${b.n}? Of course! Thank you, boss! 🙌`, `Yes! I'll be there tomorrow morning at ${b.n}. 💪`]);
  }
  // someone who just got the job walks there along the streets and pavements
  walkTo(p, b) {
    if (!p || p.x === undefined || p.down !== undefined) return;
    const r = this.router && this.router.route(p.x, p.z, b.dx, b.dz, 3); if (!r) return;
    const pts = [p.x, p.z]; for (const q of r) pts.push(q[0], q[1]); pts.push(b.dx, b.dz);
    let len = 0; for (let i = 2; i < pts.length; i += 2) len += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
    p.r = { pts, len }; p.s = 0; p.dir = 1; p.v = 1.6; p.friend = false; p.talk = false; p.goingTo = b.id;
    p.hello = `I'm going to ${b.n} to start work! See you there, boss! 👋`;
  }
  // the cheapest business still for sale (for people who'd like a job, when you have none)
  forSale() { return this.list.filter((q) => !q.owned).sort((a, c) => a.price - c.price)[0] || null; }
  // somebody asks you for a job (the woman whose car you fixed): yes if you have a business with room
  hireAsked(p, name) {
    const mine = this.owned().filter((b) => b.staff.length < MAX_STAFF - 1).sort((a, c) => a.staff.length - c.staff.length);
    if (!mine.length) return null;
    const b = mine[0]; b.staff.push(name); this.save();
    p.staffOf = b.id; this.walkTo(p, b);
    this.msg('biz', 'My Business', `${b.i} ${name} joined ${b.n}. ${1 + b.staff.length} people now: €${rate(b)} an hour.`);
    if (this.onStaff) this.onStaff(1 + b.staff.length);
    return b;
  }
  update(dt) {
    const tt = performance.now() / 1000;
    for (const b of this.list) b.beam.children[0].material.opacity = 0.16 + 0.08 * Math.sin(tt * 2 + b.x);
    // money every hour of the game
    const mine = this.owned();
    if (mine.length) {
      this.payT += dt;
      if (this.payT >= HOUR) {
        this.payT -= HOUR;
        let total = 0;
        for (const b of mine) { const r = rate(b), lv = level(b); b.earned += r; total += r; if (level(b) > lv) this.msg('biz', 'My Business', `⭐ ${b.n} is level ${level(b)} now! It earns 10 % more.`); }
        this.save(); this.hours++; this.sum += total;
        this.wallet.add(total, mine.length > 1 ? 'your businesses' : mine[0].n);
        if (this.hours % 5 === 0) { this.msg('biz', 'My Business', `💰 Your businesses earned €${this.sum.toLocaleString('en')} in the last 5 hours.`); this.sum = 0; }
      }
    }
    // the people who work there stand outside when you are close
    const P = this.player.pos;
    for (const b of mine) {
      const d = Math.hypot(b.dx - P.x, b.dz - P.z);
      b.people = b.people.filter((p) => this.life.people.includes(p));
      if (d < 80 && b.people.length < Math.min(4, b.staff.length)) {
        const i = b.people.length, rx = Math.cos(b.ry), rz = -Math.sin(b.ry); // to the side of the door
        let side = (i % 2 ? 1 : -1) * (1.2 + Math.floor(i / 2) * 0.9);
        if (this.city.surfaceAt(b.dx + rx * side, b.dz + rz * side) === 12) side = -side;
        const p = this.life.addFriend(b.dx + rx * side, b.dz + rz * side, b.staff[i], null);
        if (p) { p.staffOf = b.id; p.hello = `Hi boss! 😄 Work is going great at ${b.n}.`; b.people.push(p); }
      }
    }
  }
  markers() { return this.list.map((b) => ({ x: b.dx, z: b.dz, i: b.owned ? '🏪' : '💼' })); }
  appHTML() {
    const mine = this.owned();
    if (!mine.length) return `<div class="pempty">No business yet.<br>Look for 💼 on the map:<br>${BUSINESSES.map((b) => `${b.i} ${b.n} · €${b.price.toLocaleString('en')}`).join('<br>')}</div>`;
    const top = `<div class="pwid"><b>€${this.totalRate().toLocaleString('en')}</b> every hour of the game (1 minute)<br><small>Next payment in ${Math.ceil(HOUR - this.payT)} s</small></div>`;
    return top + mine.map((b) => {
      const n = 1 + b.staff.length, lv = level(b);
      return `<div class="pbiz"><div class="pbh"><span class="oi">${b.i}</span><span><b>${b.n}</b><small>Level ${lv} · earned €${b.earned.toLocaleString('en')}</small></span><span class="pr">€${rate(b)}/h</span></div>`
        + `<div class="bar"><i style="width:${n * 10}%"></i></div><small>${n} of ${MAX_STAFF} people: you${b.staff.length ? ', ' + b.staff.join(', ') : ''}</small>`
        + (n < MAX_STAFF ? `<small class="hint">Talk to people (T) and ask “💼 Work for me?”</small>` : '<small class="hint">Full team! 🎉</small>') + '</div>';
    }).join('');
  }
}
