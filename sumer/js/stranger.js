// Now and then, when you walk around, a woman comes up to you: "Hello! Follow me, my car broke down!"
// She walks you along the streets to her car (bonnet up, smoking). Hold E there to fix it, and she pays
// you for the work. Walk away and she gives up.
import * as THREE from 'three';
import { CAR_TYPES } from './cars.js';

const NAMES = ['Maria', 'Eleni', 'Katerina', 'Despina', 'Androulla', 'Chrystalla', 'Panayiota', 'Sotiroula', 'Anna'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const FIX = 5, PAY = 80;

export class Stranger {
  constructor(o) {
    Object.assign(this, o); // scene, city, router, life, player, driving, police, wallet, sound, ui {flash, toast}, home, canStart()
    this.state = null; this.nextT = 90 + Math.random() * 90;
    this.smoke = new THREE.Group();
    const m = new THREE.MeshBasicMaterial({ color: 0x9a9a9a, transparent: true, opacity: 0.5, depthWrite: false });
    for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 6), m); b.userData.k = i / 6; this.smoke.add(b); }
    this.smoke.visible = false; this.scene.add(this.smoke);
    this.hood = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 1.4), new THREE.MeshStandardMaterial({ color: 0x777777, roughness: 0.5 }));
    this.hood.visible = false; this.scene.add(this.hood);
  }
  say(t) { this.ui.flash(`👩 ${this.name}: ${t}`); }
  // a parked car 40-130 m away
  findCar() {
    const P = this.player.pos; let best = null;
    for (const grp of this.city.details.values()) for (const c of (grp.userData.parked || [])) {
      const d = Math.hypot(c.x - P.x, c.z - P.z);
      if (d > 40 && d < 130 && (!best || Math.abs(d - 80) < Math.abs(best.d - 80))) best = { c, d };
    }
    return best && best.c;
  }
  start() {
    const car = this.findCar(); if (!car) return false;
    const P = this.player.pos, fx = -Math.sin(this.player.yaw), fz = -Math.cos(this.player.yaw);
    let at = null;
    for (const [f, s] of [[3, 1.5], [3, -1.5], [2, 2.5], [2, -2.5], [4, 0]]) { const x = P.x + fx * f - fz * s, z = P.z + fz * f + fx * s, srf = this.city.surfaceAt(x, z); if (srf !== 12 && srf !== 0 && srf !== 8) { at = [x, z]; break; } }
    if (!at) return false;
    const p = this.life.addFriend(at[0], at[1], null, null); if (!p) return false;
    this.name = pick(NAMES); p.name = this.name; p.friend = false; p.hello = 'Please, follow me! My car is just over there. 🙏';
    const fxC = Math.cos(car.ry), fzC = -Math.sin(car.ry), T = CAR_TYPES[car.t];
    this.car = car; this.front = { x: car.x + fxC * (T.L / 2 + 0.9), z: car.z + fzC * (T.L / 2 + 0.9) };
    const r = this.router.route(at[0], at[1], this.front.x, this.front.z, 3) || [[at[0], at[1]], [this.front.x, this.front.z]];
    this.path = r; this.i = 1; this.p = p; this.pos = { x: at[0], z: at[1] };
    this.state = 'lead'; this.fix = 0; this.lostT = 0;
    this.say('Hello! Can you help me? My car broke down. Follow me! 🙏');
    this.sound.ding();
    // the broken car: bonnet up and smoke
    this.hood.position.set(car.x + fxC * (T.L / 2 - T.fo * 0.6), T.bh + 0.35, car.z + fzC * (T.L / 2 - T.fo * 0.6)); this.hood.rotation.set(0, car.ry, 0.5, 'YXZ'); this.hood.visible = true;
    this.smoke.position.set(car.x + fxC * (T.L / 2 - 0.5), T.bh, car.z + fzC * (T.L / 2 - 0.5)); this.smoke.visible = true;
    return true;
  }
  place(x, z, dx, dz) { const p = this.p; const l = Math.hypot(dx, dz) || 1; p.r = { pts: [x, z, x + dx / l * 0.01, z + dz / l * 0.01], len: 0.01 }; p.s = 0; p.dir = 1; }
  end(msg) {
    if (msg) this.say(msg);
    const p = this.p;
    if (p) setTimeout(() => { const i = this.life.people.indexOf(p); if (i >= 0) this.life.people.splice(i, 1); }, 8000);
    this.state = null; this.p = null; this.smoke.visible = false; this.hood.visible = false;
    this.nextT = 180 + Math.random() * 180;
  }
  tap() { this.fix = Math.min(FIX - 0.01, this.fix + 1); this.sound.tone(420, 0.06, 0.05, 'square'); } // a tap on the phone's button
  near() { return this.state === 'wait' && !this.driving.car && Math.hypot(this.player.pos.x - this.front.x, this.player.pos.z - this.front.z) < 3.2; }
  prompt() { return this.state === 'wait' && this.near() ? (this.fix > 0 ? `🔧 Fixing… ${Math.round(this.fix / FIX * 100)}%` : '🔧 Fix her car (hold E)') : null; }
  update(dt, holdE) {
    // smoke
    if (this.smoke.visible) for (const b of this.smoke.children) { b.userData.k = (b.userData.k + dt * 0.35) % 1; const k = b.userData.k; b.position.set(Math.sin(k * 9) * 0.2, k * 2.2, Math.cos(k * 7) * 0.2); b.scale.setScalar(0.6 + k * 1.6); }
    if (!this.state) {
      if ((this.nextT -= dt) <= 0) { this.nextT = 20; if (this.canStart() && !this.driving.car && !this.police.wanted && this.player.mode !== 'drone') this.start(); }
      return;
    }
    const P = this.player.pos, p = this.p;
    if (this.state === 'lead2' || this.state === 'waitBiz') { this.updateBiz(dt); return; }
    if (!p || !this.life.people.includes(p)) { this.end(null); return; }
    const dPl = Math.hypot(P.x - this.pos.x, P.z - this.pos.z);
    if (dPl > 70 || this.police.wanted) { this.end('Oh... never mind. I\'ll call my cousin. 😕'); return; }
    if (this.state === 'lead') {
      // walk ahead, wait when you fall behind
      const t = this.path[this.i];
      if (dPl < 14) {
        const dx = t[0] - this.pos.x, dz = t[1] - this.pos.z, d = Math.hypot(dx, dz), step = 2.0 * dt;
        if (d <= step) { this.pos.x = t[0]; this.pos.z = t[1]; this.i++; }
        else { this.pos.x += dx / d * step; this.pos.z += dz / d * step; }
        this.place(this.pos.x, this.pos.z, dx, dz); p.v = 2.0; this.lostT = 0;
      } else { this.place(this.pos.x, this.pos.z, P.x - this.pos.x, P.z - this.pos.z); p.v = 0; if ((this.lostT += dt) > 0.1 && this.lostT < 0.2) this.say('This way! Follow me! 👋'); }
      if (this.i >= this.path.length) { this.state = 'wait'; p.v = 0; p.hello = 'Can you fix it? It just stopped and started smoking! 😟'; this.say('Here it is! It just stopped and started smoking. Can you fix it? 🔧'); }
    } else if (this.state === 'asks') {
      this.place(this.pos.x, this.pos.z, P.x - this.pos.x, P.z - this.pos.z);
      if ((this.askT += dt) > 90) this.end('I have to go. Bye! 👋');
    } else if (this.state === 'wait') {
      this.place(this.pos.x, this.pos.z, P.x - this.pos.x, P.z - this.pos.z);
      if (this.near() && (holdE || this.fix > 0)) {
        if (holdE) this.fix += dt;
        if ((this.fix % 0.6) < dt) this.sound.tone(300 + Math.random() * 500, 0.06, 0.05, 'square');
        if (this.fix >= FIX - 0.02) {
          this.wallet.add(PAY, 'fixed a car');
          this.ui.toast('🔧', 'CAR FIXED', `${this.name} is happy`, `You fixed her car! She paid you €${PAY}. "Efcharisto! You're a real mechanic!"`);
          this.sound.ding();
          if (this.onFixed) this.onFixed();
          this.thanked();
        }
      }
    }
  }
  // after the repair she asks you for a job: say anything to her (T) and she joins your business,
  // or, if you have none, she tells you where one is for sale
  thanked() {
    const p = this.p;
    p.wantsJob = true; p.hello = 'Thank you! 😊 Say, do you have a job for me? I need work!';
    this.say('Efcharisto! You fixed it! 😊 Do you have a job for me? Talk to me (T)!');
    this.smoke.visible = false; this.hood.visible = false;
    this.state = 'asks'; this.askT = 0;
  }
  answer(p) { // what she says when you talk to her
    p.wantsJob = false;
    const b = this.biz.hireAsked(p, p.name);
    if (b) { this.done(false); this.ui.flash(`💼 ${p.name} works at ${b.n} now and is walking there`); return `You have a business? ${b.n}! I'll start today. I'm going there now! 👋`; }
    const s = this.biz.forSale();
    if (s) return this.leadToBusiness(p, s);
    this.done(true);
    return s ? `You don't have a business? You should get one! ${s.i} ${s.n} is for sale, €${s.price.toLocaleString('en')}. I put it on your GPS. Then call me! 😉` : 'No business? Ah, never mind. Thank you anyway! 😊';
  }
  // no business yet: "Follow me!" She walks you to a business for sale. Don't follow, and she sends you
  // the place on your phone and waits there. Buy it, and she works there with you.
  leadToBusiness(p, s) {
    this.target = s; this.state = 'lead2'; this.lostT = 0; this.waitT = 0;
    const r = this.router.route(this.pos.x, this.pos.z, s.dx, s.dz, 3) || [[s.dx, s.dz]];
    this.path = r.concat([[s.dx, s.dz]]); this.i = 0;
    p.hello = `Follow me! The ${s.n} is for sale. Let's make the business together! 🚶`;
    // she gives you her number
    if (this.phone) { const c = { id: 'w' + Date.now().toString(36), name: p.name, num: this.phone.freeNumber(), where: 'her car', help: 0, angry: 0 }; this.phone.contacts.unshift(c); this.phone.save(); this.contact = c; }
    return `You don't have a business? I know one for sale: ${s.i} ${s.n}! Follow me, let's make the business together! 🚶 (If you can't come now, I'll send you where to come.)`;
  }
  // questions while she takes you to the business (T): where, what, how much, another one…
  talk(p, kind, text) {
    if (p !== this.p || (this.state !== 'lead2' && this.state !== 'waitBiz')) return null;
    const b = this.target, t = (text || '').toLowerCase(), has = (...w) => w.some((x) => t.includes(x));
    const P = this.player.pos, d = Math.hypot(b.dx - P.x, b.dz - P.z), far = d < 1000 ? `${Math.round(d / 10) * 10} m` : `${(d / 1000).toFixed(1)} km`;
    const one = Math.round(200 * b.busy), ten = Math.round(500 * b.busy);
    if (kind === 'other' || has('other', 'another', 'different', 'else')) {
      const list = this.biz.list.filter((q) => !q.owned && q !== b).sort((a, c) => a.price - c.price);
      const nb = list[(list.indexOf(this.lastOther) + 1) % Math.max(1, list.length)] || null;
      if (!nb) return `${b.n} is the only one for sale now. 😊`;
      this.lastOther = nb; this.target = nb;
      const r = this.router.route(this.pos.x, this.pos.z, nb.dx, nb.dz, 3) || [];
      this.path = r.concat([[nb.dx, nb.dz]]); this.i = 0;
      if (this.state === 'waitBiz') { this.state = 'lead2'; this.lostT = 0; }
      if (this.jobs.target && /^Meet /.test(this.jobs.target.label || '')) this.jobs.setTarget({ x: nb.dx, z: nb.dz }, `Meet ${this.name} at ${nb.n}`);
      return `Another one? OK: ${nb.i} ${nb.n}! ${nb.d} It's €${nb.price.toLocaleString('en')}. Follow me! 🚶`;
    }
    if (kind === 'where' || has('where', 'far', 'which street', 'place')) return `${b.i} ${b.n} is ${far} from here${this.state === 'lead2' ? ', I\'m walking there now. Follow me! 🚶' : '. I put it on your GPS. 📍'}`;
    if (kind === 'what' || has('what', 'which', 'kind', 'business', 'sell')) return `${b.i} ${b.n}! ${b.d} We'll make it the best in Limassol! 💪`;
    if (has('how much', 'price', 'cost', 'money', 'expensive')) return `It costs €${b.price.toLocaleString('en')}. It earns €${one} an hour with only you, and up to €${ten} with 10 people. I'll be the first! 😊`;
    if (has('earn', 'hour', 'make money', 'pay')) return `€${one} an hour with only you, €${ten} with 10 people. And more every level!`;
    if (has('when', 'now', 'today')) return 'Right now! Buy it and I start today. 😄';
    if (has('name', 'who')) return `I'm ${this.name}. You fixed my car, remember? 🚗`;
    if (has('why')) return 'I need a job, and you\'re a good person. You fixed my car! 😊';
    if (kind === 'bye') return null;
    return pick([`Let's go and see ${b.n}! Ask me where, what, or how much. 😊`, `${b.n} will be great, trust me! Want another one? Just ask.`]);
  }
  sendPlace() {
    const s = this.target;
    this.pos = { x: s.dx + Math.cos(s.ry) * 2, z: s.dz - Math.sin(s.ry) * 2 };
    if (this.p) { const i = this.life.people.indexOf(this.p); if (i >= 0) this.life.people.splice(i, 1); this.p = null; }
    if (!this.jobs.job) this.jobs.setTarget({ x: s.dx, z: s.dz }, `Meet ${this.name} at ${s.n}`);
    const text = `📍 Come here: ${s.i} ${s.n}. I'm waiting at the door. Buy it (€${s.price.toLocaleString('en')}) and let's make the business! 💼`;
    if (this.phone && this.contact) this.phone.post(this.contact.id, this.name, text); else this.say(text);
    this.state = 'waitBiz';
  }
  joined() {
    const s = this.target;
    s.staff.push(this.name); this.biz.save();
    if (this.biz.onStaff) this.biz.onStaff(1 + s.staff.length);
    this.say(`Yes! You bought it! Let's make the business! 💪 I'm going in to start work.`);
    this.ui.toast(s.i, 'NEW WORKER', `${this.name} works at ${s.n}`, `She's inside now. Press E at the door to see her at work.`);
    if (this.jobs.target && /^Meet /.test(this.jobs.target.label || '')) this.jobs.setTarget(null);
    const p = this.p; if (p) setTimeout(() => { const i = this.life.people.indexOf(p); if (i >= 0) this.life.people.splice(i, 1); }, 2500);
    this.state = null; this.p = null; this.nextT = 180 + Math.random() * 180;
  }
  done(remove) {
    const p = this.p;
    if (remove && p) setTimeout(() => { const i = this.life.people.indexOf(p); if (i >= 0) this.life.people.splice(i, 1); }, 15000);
    this.state = null; this.p = null; this.nextT = 180 + Math.random() * 180;
  }
  updateBiz(dt) {
    const P = this.player.pos, s = this.target, dPl = Math.hypot(P.x - this.pos.x, P.z - this.pos.z);
    if (s.owned) { this.joined(); return; }
    if (this.state === 'lead2') {
      const p = this.p;
      if (!p || !this.life.people.includes(p) || this.driving.car) { this.sendPlace(); return; }
      if (dPl > 30) { if ((this.lostT += dt) > 8) { this.sendPlace(); return; } } else this.lostT = 0;
      const t = this.path[this.i];
      if (t && dPl < 14) {
        const dx = t[0] - this.pos.x, dz = t[1] - this.pos.z, d = Math.hypot(dx, dz), step = 2.0 * dt;
        if (d <= step) { this.pos.x = t[0]; this.pos.z = t[1]; this.i++; } else { this.pos.x += dx / d * step; this.pos.z += dz / d * step; }
        this.place(this.pos.x, this.pos.z, dx, dz); p.v = 2.0;
      } else { this.place(this.pos.x, this.pos.z, P.x - this.pos.x, P.z - this.pos.z); p.v = 0; }
      if (this.i >= this.path.length) { this.state = 'waitBiz'; p.hello = `Here it is! Buy it (E at the door) and I'll work for you! 💼`; this.say(`Here it is: ${s.n}! Buy it (E at the door) and let's make the business! 💼`); }
    } else {
      // waiting at the door; she is there when you come close
      if ((this.waitT += dt) > 900) { if (this.p) { const i = this.life.people.indexOf(this.p); if (i >= 0) this.life.people.splice(i, 1); } this.state = null; this.p = null; return; }
      if ((!this.p || !this.life.people.includes(this.p)) && dPl < 80) {
        const p = this.life.addFriend(this.pos.x, this.pos.z, this.name, null);
        if (p) { p.name = this.name; p.hello = `You came! Buy it (E at the door) and let's make the business! 💼`; this.p = p; }
      }
    }
  }
  markers() { if (this.state === 'lead2' || this.state === 'waitBiz') return [{ x: this.pos.x, z: this.pos.z, i: '🙋' }]; return this.state ? [{ x: this.state === 'wait' ? this.front.x : this.pos.x, z: this.state === 'wait' ? this.front.z : this.pos.z, i: '🙋' }] : []; }
}
