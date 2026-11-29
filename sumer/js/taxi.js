// The Taxi app: pick where you want to go, and a taxi comes to the nearest street wherever you are.
// Walk to it and press E: it drives you there along the real streets (skip the ride from the app, or
// press E to get out early). The fare is €4 plus €1.50 a kilometre, paid at the end.
import * as THREE from 'three';
import { CAR_TYPES, buildCar, makeCarMaterial, carCircles } from './cars.js';

const CAR = 1, SPEED = 17;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function signTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 48;
  const g = c.getContext('2d'); g.fillStyle = '#ffd23f'; g.fillRect(0, 0, 128, 48);
  g.fillStyle = '#111'; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TAXI', 64, 26);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function route(router, ax, az, bx, bz) {
  const p = router.route(ax, az, bx, bz, 1) || [[ax, az], [bx, bz]], cum = [0];
  for (let i = 1; i < p.length; i++) cum.push(cum[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  return { path: p, cum, len: cum[cum.length - 1] };
}
function at(r, s) {
  const p = r.path, c = r.cum; let i = 1;
  while (i < p.length - 1 && c[i] < s) i++;
  const a = p[i - 1], b = p[i], L = c[i] - c[i - 1] || 1, k = Math.min(1, Math.max(0, (s - c[i - 1]) / L));
  return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, ry: Math.atan2(-(b[1] - a[1]), b[0] - a[0]) };
}

export class Taxi {
  constructor(o) {
    Object.assign(this, o); // scene, router, jobs, player, wallet, sound, police, ui {flash, toast}, U, places() -> [{ g, n, i, x, z }]
    this.state = null; // null | coming | waiting | ride
    this.geo = buildCar(CAR_TYPES[CAR], false);
    this.look = 0; this.leaving = null;
  }
  fare(d) { return Math.round(4 + d / 1000 * 1.5); }
  makeCar() {
    const T = CAR_TYPES[CAR], g = new THREE.Group();
    const body = new THREE.Mesh(this.geo, makeCarMaterial(this.U, true)); body.material.color.set(0x1d1f22); body.castShadow = true; g.add(body);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.7), [0, 1, 2, 3, 4, 5].map((i) => new THREE.MeshBasicMaterial(i === 0 || i === 1 ? { map: signTex() } : { color: 0xffd23f })));
    sign.position.set(-0.1, T.H + 0.08, 0); g.add(sign);
    this.scene.add(g);
    return g;
  }
  place(r, s) { const q = at(r, s); this.mesh.position.set(q.x, 0, q.z); this.mesh.rotation.set(0, q.ry, 0, 'YXZ'); return q; }
  // order a taxi to go to dest { n, x, z }
  call(dest) {
    if (this.state) return 'A taxi is already on its way to you.';
    if (this.police.wanted) return '🚕 "Sorry, no rides while the police are after you!"';
    const P = this.player.pos;
    const pick = this.jobs.roadPoint(P.x, P.z, 120);
    if (!pick) return 'No street near here. Walk to a road first.';
    const start = this.jobs.randomSpot(pick.x, pick.z, 160, 320) || pick;
    this.dest = dest; this.pick = pick;
    this.r = route(this.router, start.x, start.z, pick.x, pick.z); this.s = 0;
    this.mesh = this.makeCar(); this.place(this.r, 0);
    this.state = 'coming'; this.waitT = 0;
    const d = route(this.router, pick.x, pick.z, dest.x, dest.z).len;
    this.ui.flash(`🚕 A taxi is coming to you · to ${dest.n} about €${this.fare(d)}`);
    return null;
  }
  cancel() { if (this.state === 'coming' || this.state === 'waiting') { this.driveOff(); this.ui.flash('🚕 Taxi cancelled'); } }
  driveOff() { if (this.mesh) this.leaving = { mesh: this.mesh, t: 0 }; this.mesh = null; this.state = null; }
  near() { return this.state === 'waiting' && this.mesh && Math.hypot(this.mesh.position.x - this.player.pos.x, this.mesh.position.z - this.player.pos.z) < 5; }
  board() {
    const d = this.dest, q = this.jobs.roadPoint(d.x, d.z, 150) || d;
    this.r = route(this.router, this.mesh.position.x, this.mesh.position.z, q.x, q.z); this.s = 0;
    this.state = 'ride'; this.look = 0; this.sound.door();
    this.ui.flash(`🚕 "Kalimera! To ${d.n}? Let's go!" · E: get out early`);
  }
  // E during the ride, the app's "Stop here", or the end of the ride
  getOut(skip = false) {
    if (this.state !== 'ride') return;
    if (skip) this.s = this.r.len;
    const q = this.place(this.r, this.s), done = this.s >= this.r.len - 1;
    const pay = Math.min(this.wallet.money, this.fare(this.s));
    if (pay > 0) this.wallet.add(-pay, 'taxi');
    // out on the pavement side
    const sx = Math.sin(q.ry), sz = Math.cos(q.ry);
    this.player.teleport(q.x + sx * 2.6, q.z + sz * 2.6, this.player.yaw);
    this.player.body.visible = this.player.mode === 'third';
    this.sound.door();
    this.ui.flash(done ? `🚕 Here we are: ${this.dest.n}. €${pay}, thank you!` : `🚕 Out here. €${pay}, thank you!`);
    if (this.onRide) this.onRide();
    this.driveOff();
  }
  update(dt, inp, camera) {
    if (this.leaving) { const l = this.leaving; l.t += dt; const f = new THREE.Vector3(Math.cos(l.mesh.rotation.y), 0, -Math.sin(l.mesh.rotation.y)); l.mesh.position.addScaledVector(f, Math.min(1, l.t / 3) * 12 * dt); if (l.t > 14) { this.scene.remove(l.mesh); this.leaving = null; } }
    if (this.state === 'coming') {
      this.s = Math.min(this.r.len, this.s + SPEED * dt);
      this.place(this.r, this.s);
      if (this.s >= this.r.len) { this.state = 'waiting'; this.sound.horn(true); setTimeout(() => this.sound.horn(false), 250); this.ui.flash('🚕 Your taxi is here! Walk to it and press E'); }
    } else if (this.state === 'waiting') {
      if ((this.waitT += dt) > 150) { this.ui.flash('🚕 Your taxi waited and left'); this.driveOff(); }
    } else if (this.state === 'ride') {
      this.s = Math.min(this.r.len, this.s + SPEED * dt);
      const q = this.place(this.r, this.s);
      this.player.pos.set(q.x, 0, q.z); this.player.body.visible = false;
      // camera behind the taxi; look around with the mouse
      this.look = Math.max(-2.5, Math.min(2.5, this.look - inp.lookX));
      const a = q.ry + Math.PI + this.look, fx = Math.cos(a), fz = -Math.sin(a);
      camera.position.set(q.x + fx * 7.5, 3.4, q.z + fz * 7.5);
      camera.lookAt(q.x, 1.2, q.z);
      if (this.s >= this.r.len) this.getOut();
    }
  }
  colliders(x, z, fn) {
    for (const m of [this.mesh, this.leaving && this.leaving.mesh]) {
      if (!m || (this.state === 'ride' && m === this.mesh) || Math.abs(m.position.x - x) > 7 || Math.abs(m.position.z - z) > 7) continue;
      const cc = carCircles(CAR), fx = Math.cos(m.rotation.y), fz = -Math.sin(m.rotation.y);
      for (const k of [-1, 0, 1]) fn(m.position.x + fx * cc.off * k, m.position.z + fz * cc.off * k, CAR_TYPES[CAR].W / 2, 'car');
    }
  }
  markers() { return this.mesh ? [{ x: this.mesh.position.x, z: this.mesh.position.z, i: '🚕' }] : []; }
  // the app
  appHTML() {
    const P = this.player.pos;
    if (this.state === 'coming') return `<div class="pwid">🚕 Your taxi is coming to the street near you.<br><b>${Math.ceil((this.r.len - this.s) / SPEED)} s</b> · going to ${esc(this.dest.n)}</div><div class="prow2"><button class="pmini" data-tx="cancel">✖ Cancel</button></div>`;
    if (this.state === 'waiting') return `<div class="pwid">🚕 Your taxi is waiting on the street (🚕 on the map). Walk to it and press <b>E</b>.</div><div class="prow2"><button class="pmini" data-tx="cancel">✖ Cancel</button></div>`;
    if (this.state === 'ride') return `<div class="pwid">🚕 On the way to <b>${esc(this.dest.n)}</b><br>${((this.r.len - this.s) / 1000).toFixed(1)} km left · €${this.fare(this.s)} so far</div><div class="prow2"><button class="pmini" data-tx="skip">⏩ Skip the ride</button> <button class="pmini" data-tx="stop">🛑 Stop here</button></div>`;
    this.list = this.places();
    let g0 = null, html = '<div class="phint">Where do you want to go? A taxi picks you up wherever you are. €4 + €1.50 a km.</div>';
    this.list.forEach((p, i) => {
      if (p.g !== g0) { g0 = p.g; html += `<div class="phint" style="margin-top:6px">${p.g}</div>`; }
      const d = Math.hypot(p.x - P.x, p.z - P.z);
      html += `<div class="ord"><span class="oi">${p.i}</span><div class="ot"><b>${esc(p.n)}</b><small>${d < 1000 ? Math.round(d) + ' m' : (d / 1000).toFixed(1) + ' km'} · about €${this.fare(d * 1.3)}</small></div><button class="pmini sell" data-tx="go" data-arg="${i}">Go</button></div>`;
    });
    return html;
  }
  action(k, arg) {
    if (k === 'go') { const p = this.list && this.list[+arg]; if (p) { const e = this.call(p); if (e) this.ui.flash(e); } }
    else if (k === 'cancel') this.cancel();
    else if (k === 'skip') this.getOut(true);
    else if (k === 'stop') this.getOut(false);
  }
}
