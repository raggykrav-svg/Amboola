// City bus, line 1: three buses go round a loop of real Limassol bus stops (OpenStreetMap), stopping at
// each one. Wait at a stop (🚏), press E when the bus is there to get on (€1.50), ride, and press E to
// get off at the next stop.
import * as THREE from 'three';
import { chunk } from './data.js';

const ANCHORS = [[352, 140, 'Molos'], [60, -230, 'Old town'], [-250, -560, 'Agia Zoni'], [300, -900, 'Kapsalos road'], [1000, -1050, 'Neapoli'], [1900, -1250, 'ONE tower beach'], [1300, -700, 'Potamos Germasogeias road'], [800, -300, 'Agios Antonios']];
const SPEED = 12, DWELL = 7, FARE = 1.5;
const L = 11.5, Wd = 2.55;

function signTex(text) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d'); g.fillStyle = '#111'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#ffb02e'; g.font = 'bold 40px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 34);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Bus {
  constructor(o) {
    Object.assign(this, o); // scene, city, router, jobs, player, wallet, sound, ui {flash, toast}
    const all = []; const g = this.city.data.grid;
    for (let ci = 0; ci < g.nx * g.nz; ci++) { const p = chunk(this.city.data, ci).points; for (let i = 0; i < p.length; i += 3) if (p[i + 2] === 4) all.push([p[i], p[i + 1]]); }
    // the stop nearest each anchor, on a car road
    this.stops = [];
    for (const [ax, az, n] of ANCHORS) {
      let best = null, bd = 400;
      for (const [x, z] of all) { const d = Math.hypot(x - ax, z - az); if (d < bd) { bd = d; best = [x, z]; } }
      const q = best && this.jobs.roadPoint(best[0], best[1], 40);
      if (q) this.stops.push({ x: q.x, z: q.z, ry: q.ry, w: q.w, ux: q.ux, uz: q.uz, n: q.name ? `${n} (${q.name})` : n, sx: best[0], sz: best[1] });
    }
    // one long loop through all the stops
    this.path = []; this.stopAt = [];
    for (let i = 0; i < this.stops.length; i++) {
      const a = this.stops[i], b = this.stops[(i + 1) % this.stops.length];
      const r = this.router.route(a.x, a.z, b.x, b.z, 1) || [[a.x, a.z], [b.x, b.z]];
      if (this.path.length) r.shift();
      this.stopAt.push(this.path.length);
      this.path.push(...r);
    }
    this.cum = [0]; for (let i = 1; i < this.path.length; i++) this.cum.push(this.cum[i - 1] + Math.hypot(this.path[i][0] - this.path[i - 1][0], this.path[i][1] - this.path[i - 1][1]));
    this.len = this.cum[this.cum.length - 1] + Math.hypot(this.path[0][0] - this.path[this.path.length - 1][0], this.path[0][1] - this.path[this.path.length - 1][1]);
    this.stopS = this.stopAt.map((i) => this.cum[i]);
    for (const s of this.stops) this.makeStop(s);
    this.buses = [0, 1, 2].map((k) => ({ s: (k / 3) * this.len, wait: 0, next: 0, mesh: this.makeBus() }));
    for (const b of this.buses) { b.next = this.stopS.findIndex((x) => x > b.s); if (b.next < 0) b.next = 0; }
    this.riding = null; this.look = 0;
  }
  makeStop(s) {
    const g = new THREE.Group(), M = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 });
    // on the pavement beside the road
    const side = (s.w || 7) / 2 + 1.6, x = s.x - s.uz * side, z = s.z + s.ux * side;
    g.position.set(x, 0.12, z); g.rotation.y = s.ry;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 1.4), M(0x2f8fbf)); roof.position.y = 2.5; g.add(roof);
    for (const k of [-1.5, 1.5]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.5, 0.08), M(0xcccccc)); p.position.set(k, 1.25, 0.6); g.add(p); }
    const back = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.8, 0.05), new THREE.MeshStandardMaterial({ color: 0xcfe6ec, transparent: true, opacity: 0.35 })); back.position.set(0, 1.4, 0.65); g.add(back);
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2, 0.08, 0.4), M(0x8a5a36)); bench.position.set(0, 0.45, 0.4); g.add(bench);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.05), [M(0x2f8fbf), M(0x2f8fbf), M(0x2f8fbf), M(0x2f8fbf), new THREE.MeshStandardMaterial({ map: signTex('🚏 1') }), M(0x2f8fbf)]);
    sign.position.set(1.7, 2.6, -0.2); g.add(sign);
    this.scene.add(g); s.px = x; s.pz = z;
  }
  makeBus() {
    const g = new THREE.Group(), M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45, ...o });
    const body = new THREE.Mesh(new THREE.BoxGeometry(L, 2.5, Wd), M(0xf4f4f2)); body.position.y = 1.6; body.castShadow = true; g.add(body);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(L + 0.02, 0.45, Wd + 0.02), M(0xe8892c)); stripe.position.y = 0.75; g.add(stripe);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(L - 0.6, 1.05, Wd + 0.03), M(0x1d2a33, { roughness: 0.1, metalness: 0.3 })); glass.position.set(0.1, 2.15, 0); g.add(glass);
    const front = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.5, Wd - 0.2), M(0x1d2a33, { roughness: 0.1 })); front.position.set(L / 2 + 0.01, 2.0, 0); g.add(front);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.35), new THREE.MeshBasicMaterial({ map: signTex('1 CITY LOOP'), toneMapped: false })); sign.position.set(L / 2 + 0.04, 2.6, 0); sign.rotation.y = Math.PI / 2; g.add(sign);
    for (const x of [-L / 2 + 2.2, L / 2 - 2.4]) for (const z of [-Wd / 2, Wd / 2]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.32, 14), M(0x1b1d20)); w.rotation.x = Math.PI / 2; w.position.set(x, 0.5, z); g.add(w); }
    g.traverse((m) => { if (m.isMesh) m.receiveShadow = true; });
    this.scene.add(g); return g;
  }
  at(s) {
    s = ((s % this.len) + this.len) % this.len;
    const p = this.path, c = this.cum; let lo = 0, hi = p.length - 1;
    if (s >= c[hi]) { const a = p[hi], b = p[0], k = (s - c[hi]) / (this.len - c[hi] || 1); return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, ry: Math.atan2(-(b[1] - a[1]), b[0] - a[0]) }; }
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (c[m] < s) lo = m; else hi = m; }
    const a = p[lo], b = p[hi], k = (s - c[lo]) / ((c[hi] - c[lo]) || 1);
    return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, ry: Math.atan2(-(b[1] - a[1]), b[0] - a[0]) };
  }
  ahead(from, to) { return ((to - from) % this.len + this.len) % this.len; }
  // a bus standing at a stop next to you
  near() {
    if (this.riding) return null;
    const P = this.player.pos;
    return this.buses.find((b) => b.wait > 0 && Math.hypot(b.mesh.position.x - P.x, b.mesh.position.z - P.z) < 9) || null;
  }
  stopNear() { const P = this.player.pos; return this.stops.find((s) => Math.hypot(s.px - P.x, s.pz - P.z) < 6) || null; }
  eta(stop) { // seconds until the next bus at this stop
    const i = this.stops.indexOf(stop), si = this.stopS[i];
    let best = 1e9; for (const b of this.buses) { const d = this.ahead(b.s, si); const t = d / SPEED + (b.wait || 0); if (t < best) best = t; }
    return best;
  }
  board(b) {
    if (this.wallet.money < FARE) { this.ui.flash('🚌 You need €1.50 for the bus'); return; }
    this.wallet.add(-FARE, 'bus ticket');
    this.riding = { b, off: false }; this.look = 0; this.player.body.visible = false;
    this.ui.flash(`🚌 Line 1. Next stop: ${this.stops[b.next].n} · E: get off at the next stop`);
    this.sound.ding();
  }
  update(dt, inp, camera) {
    for (const b of this.buses) {
      if (b.wait > 0) { b.wait -= dt; if (b.wait <= 0) { b.wait = 0; b.next = (b.next + 1) % this.stops.length; if (this.riding && this.riding.b === b) this.ui.flash(`🚌 Next stop: ${this.stops[b.next].n}`); } }
      else {
        const target = this.stopS[b.next], d = this.ahead(b.s, target);
        const step = Math.min(d, SPEED * Math.min(1, 0.3 + d / 25) * dt);
        b.s = (b.s + step) % this.len;
        if (d - step < 0.3) {
          b.wait = DWELL;
          if (this.riding && this.riding.b === b) {
            if (this.riding.off) { this.getOff(); continue; }
            this.ui.flash(`🚌 ${this.stops[b.next].n} · E to get off here`);
          }
        }
      }
      const q = this.at(b.s);
      b.mesh.position.set(q.x, 0, q.z); b.mesh.rotation.set(0, q.ry, 0, 'YXZ');
    }
    const r = this.riding;
    if (r) {
      const m = r.b.mesh, ry = m.rotation.y;
      this.player.pos.set(m.position.x, 0, m.position.z);
      this.look = Math.max(-2.5, Math.min(2.5, this.look - inp.lookX));
      const a = ry + Math.PI + this.look;
      camera.position.set(m.position.x + Math.cos(a) * 14, 6, m.position.z - Math.sin(a) * 14);
      camera.lookAt(m.position.x, 2, m.position.z);
    }
  }
  // E while riding: off now if the bus is at a stop, else at the next one
  pressE() {
    const r = this.riding; if (!r) return;
    if (r.b.wait > 0) this.getOff();
    else { r.off = true; this.ui.flash(`🚌 You'll get off at ${this.stops[r.b.next].n}`); }
  }
  getOff() {
    const b = this.riding.b, s = this.stops[b.next];
    this.riding = null;
    this.player.teleport(s.px, s.pz, this.player.yaw);
    this.player.body.visible = this.player.mode === 'third';
    this.ui.flash(`🚌 ${s.n}. Have a nice day!`);
  }
  colliders(x, z, fn) {
    for (const b of this.buses) {
      const m = b.mesh; if (Math.abs(m.position.x - x) > 10 || Math.abs(m.position.z - z) > 10) continue;
      const fx = Math.cos(m.rotation.y), fz = -Math.sin(m.rotation.y);
      for (let k = -2; k <= 2; k++) fn(m.position.x + fx * k * 2.4, m.position.z + fz * k * 2.4, Wd / 2, 'car');
    }
  }
  markers() {
    const m = this.stops.map((s) => ({ x: s.px, z: s.pz, i: '🚏' }));
    for (const b of this.buses) m.push({ x: b.mesh.position.x, z: b.mesh.position.z, i: '🚌' });
    return m;
  }
}
