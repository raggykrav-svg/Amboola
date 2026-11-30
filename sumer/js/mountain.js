// Agia Napa mountain: a hill rising out of the sea off the Agia Napa seafront (by the Molos), joined
// to the promenade by a causeway. Pine trees on the slopes, rocks near the top, and a dirt downhill
// trail that winds around it. Walk up; at the top mountain bikes stand ready (E): ride down the trail
// (W pedal, S brake, A/D steer, E get off). Other riders ride down all the time.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const C = { x: 700, z: 450 }, R = 220, HT = 105, SHORE = { x: 400, z: 205 };

export class Mountain {
  constructor(o) {
    Object.assign(this, o); // scene, player, sound, ui {flash, toast}, store
    this.makeTrail();
    this.buildMesh();
    this.bikes = [];
    this.top = this.trail[0];
    for (const k of [0, 1]) this.addBike(this.top.x + 3 + k * 1.2, this.top.z + 3, -0.6);
    this.riding = null; this.look = 0; this.bikeT = 0;
    this.riders = [0, 0.27, 0.55, 0.8].map((f, i) => this.makeRider(i, f));
    this.best = this.store.get('downhill', 0);
  }
  // ---------------------------------------------------------------- the shape
  has(x, z) {
    if (Math.hypot(x - C.x, z - C.z) < R) return true;
    const ax = C.x - SHORE.x, az = C.z - SHORE.z, L2 = ax * ax + az * az, t = Math.max(0, Math.min(1, ((x - SHORE.x) * ax + (z - SHORE.z) * az) / L2));
    return Math.hypot(x - SHORE.x - ax * t, z - SHORE.z - az * t) < 6;
  }
  base(x, z) { // the hill without the trail
    const dx = x - C.x, dz = z - C.z, r = Math.hypot(dx, dz), t = r / R;
    if (t >= 1) return 0.4;
    const a = Math.atan2(dz, dx);
    const core = Math.pow(0.5 + 0.5 * Math.cos(Math.min(1, t) * Math.PI), 1.25);
    const ridge = (Math.sin(a * 5 + r * 0.025) * 0.06 + Math.sin(a * 3 - r * 0.04) * 0.05) * Math.sin(t * Math.PI);
    return Math.max(0.4, HT * (core + ridge) * (t < 0.05 ? 1 : 1));
  }
  height(x, z) {
    if (!this.has(x, z)) return null;
    if (Math.hypot(x - C.x, z - C.z) >= R) return 0.4; // the causeway
    return this.base(x, z);
  }
  makeTrail() {
    // a spiral from the top to the bottom, 2.4 turns, with wiggles
    const pts = [];
    const turns = 1.6, n = 700;
    for (let i = 0; i <= n; i++) {
      const u = i / n, a = -2.2 + u * turns * Math.PI * 2, r = 8 + u * (R * 0.93 - 8) + Math.sin(u * 40) * 4;
      const x = C.x + Math.cos(a) * r, z = C.z + Math.sin(a) * r;
      pts.push({ x, z, y: 0 });
    }
    let len = 0; pts[0].s = 0;
    for (let i = 1; i < pts.length; i++) { len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z); pts[i].s = len; }
    for (const p of pts) p.y = this.base(p.x, p.z);
    this.trail = pts; this.trailLen = len;
  }
  nearTrail(x, z) { let b = 1e9; for (let i = 0; i < this.trail.length; i += 3) { const p = this.trail[i]; const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < b) b = d; } return Math.sqrt(b); }
  buildMesh() {
    const rings = 70, segs = 120, P = [], Col = [], I = [];
    const col = new THREE.Color();
    for (let i = 0; i <= rings; i++) for (let j = 0; j <= segs; j++) {
      const t = Math.pow(i / rings, 0.9) * 1.03, a = (j / segs) * Math.PI * 2;
      const x = C.x + Math.cos(a) * t * R, z = C.z + Math.sin(a) * t * R;
      const y = t >= 1 ? -1.5 : this.base(x, z);
      P.push(x, y, z);
      const tr = this.nearTrail(x, z);
      if (t > 0.94) col.setRGB(0.86, 0.78, 0.6);                         // the beach
      else if (tr < 3.2) col.setRGB(0.58, 0.42, 0.28);                   // the dirt trail
      else if (y > HT * 0.78) col.setRGB(0.55, 0.53, 0.5);               // rocks at the top
      else { const k = 0.85 + 0.15 * Math.sin(x * 0.11) * Math.cos(z * 0.13); col.setRGB(0.36 * k, 0.5 * k, 0.24 * k); } // grass and scrub
      Col.push(col.r, col.g, col.b);
    }
    for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) { const a = i * (segs + 1) + j, b = a + segs + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Col, 3));
    g.setIndex(I); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
    m.receiveShadow = true; m.castShadow = true; this.scene.add(m);
    // the causeway
    const ax = C.x - SHORE.x, az = C.z - SHORE.z, L = Math.hypot(ax, az);
    const cw = new THREE.Mesh(new THREE.BoxGeometry(L, 1.9, 10), new THREE.MeshStandardMaterial({ color: 0xcfc4ae, roughness: 0.9 }));
    cw.position.set((C.x + SHORE.x) / 2, -0.55, (C.z + SHORE.z) / 2); cw.rotation.y = -Math.atan2(az, ax); cw.receiveShadow = true; this.scene.add(cw);
    // pines
    const tree = mergeGeometries([new THREE.CylinderGeometry(0.15, 0.22, 2, 6).translate(0, 1, 0), new THREE.ConeGeometry(1.6, 4.5, 7).translate(0, 4, 0)].map((q) => q.toNonIndexed()));
    const cols = []; for (let i = 0; i < tree.attributes.position.count; i++) { const top = tree.attributes.position.getY(i) > 2; cols.push(top ? 0.2 : 0.35, top ? 0.36 : 0.24, top ? 0.17 : 0.14); }
    tree.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const spots = [];
    for (let k = 0; k < 900 && spots.length < 320; k++) {
      const a = Math.random() * Math.PI * 2, t = 0.2 + Math.random() * 0.68, x = C.x + Math.cos(a) * t * R, z = C.z + Math.sin(a) * t * R;
      if (this.nearTrail(x, z) < 6) continue;
      spots.push([x, this.base(x, z) - 0.2, z, 0.7 + Math.random() * 0.6]);
    }
    const im = new THREE.InstancedMesh(tree, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), spots.length);
    const mm = new THREE.Matrix4(), q = new THREE.Quaternion();
    spots.forEach(([x, y, z, s], i) => { mm.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s, s)); im.setMatrixAt(i, mm); });
    im.castShadow = true; this.scene.add(im);
    // the start at the top: a flag and a sign
    const t0 = this.trail[0];
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 5, 6), new THREE.MeshStandardMaterial({ color: 0xdddddd })); pole.position.set(t0.x - 3, t0.y + 2.5, t0.z - 2); this.scene.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1), new THREE.MeshStandardMaterial({ color: 0xe0533d, side: THREE.DoubleSide })); flag.position.set(t0.x - 2.2, t0.y + 4.4, t0.z - 2); this.scene.add(flag);
  }
  // ---------------------------------------------------------------- bikes and riders
  bikeMesh(frameCol) {
    const g = new THREE.Group(), M = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.3 });
    const frame = M(frameCol), black = M(0x1b1d20);
    for (const x of [-0.55, 0.55]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.05, 6, 18), black); w.position.set(x, 0.36, 0); g.add(w); }
    const bar = (x0, y0, x1, y1) => { const l = Math.hypot(x1 - x0, y1 - y0), b = new THREE.Mesh(new THREE.BoxGeometry(l, 0.05, 0.05), frame); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0); b.rotation.z = Math.atan2(y1 - y0, x1 - x0); g.add(b); };
    bar(-0.55, 0.36, -0.05, 0.8); bar(-0.05, 0.8, 0.45, 0.85); bar(-0.55, 0.36, 0, 0.36); bar(0, 0.36, -0.05, 0.8); bar(0, 0.36, 0.45, 0.85); bar(0.45, 0.85, 0.55, 0.36); bar(0.45, 0.85, 0.42, 1.05);
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.62), black); h.position.set(0.42, 1.06, 0); g.add(h);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.12), black); seat.position.set(-0.1, 0.86, 0); g.add(seat);
    return g;
  }
  riderMesh(shirt, helmet) {
    const g = new THREE.Group(), M = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 });
    const box = (w, h, d, x, y, z, m, rz = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.rotation.z = rz; g.add(b); };
    const sh = M(shirt), pants = M(0x2a2f3a), skin = M(0xd9a27c);
    box(0.4, 0.55, 0.28, -0.02, 1.25, 0, sh, -0.5); box(0.12, 0.5, 0.12, -0.05, 0.75, 0.12, pants, 0.5); box(0.12, 0.5, 0.12, -0.05, 0.75, -0.12, pants, 0.5);
    box(0.5, 0.1, 0.1, 0.2, 1.25, 0.18, sh, -0.6); box(0.5, 0.1, 0.1, 0.2, 1.25, -0.18, sh, -0.6);
    box(0.22, 0.22, 0.22, 0.16, 1.62, 0, skin); box(0.3, 0.14, 0.27, 0.16, 1.76, 0, M(helmet));
    return g;
  }
  addBike(x, z, ry) {
    const m = this.bikeMesh([0x2aa6a0, 0xe07a3f, 0xb45cc4, 0x3a8fd9][this.bikes.length % 4]);
    const y = this.height(x, z) ?? 0;
    m.position.set(x, y, z); m.rotation.y = ry; this.scene.add(m);
    const b = { x, z, ry, mesh: m }; this.bikes.push(b); return b;
  }
  makeRider(i, f) {
    const g = new THREE.Group();
    g.add(this.bikeMesh([0xd33c3c, 0xf2c94c, 0x3aa36b, 0xffffff][i]));
    g.add(this.riderMesh([0x1b1d20, 0x2f8fbf, 0xe0533d, 0x7b5cc4][i], [0xf2c94c, 0xffffff, 0x1b1d20, 0xe07a3f][i]));
    this.scene.add(g);
    return { g, s: f * this.trailLen, v: 8 + i * 1.3 };
  }
  at(s) {
    const T = this.trail; let lo = 0, hi = T.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m].s < s) lo = m; else hi = m; }
    const a = T[lo], b = T[hi], k = (s - a.s) / ((b.s - a.s) || 1);
    return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, dx: b.x - a.x, dz: b.z - a.z };
  }
  near() {
    if (this.riding) return null;
    const P = this.player.pos;
    let best = null, bd = 2.2; for (const b of this.bikes) { const d = Math.hypot(b.x - P.x, b.z - P.z); if (d < bd) { bd = d; best = b; } }
    return best;
  }
  // ---------------------------------------------------------------- riding
  getOn(b) {
    this.bikes.splice(this.bikes.indexOf(b), 1);
    const rider = this.riderMesh(0x2f8fb8, 0xf2c94c); b.mesh.add(rider);
    this.riding = { ...b, v: 0, rider, t: 0, timing: Math.hypot(b.x - this.top.x, b.z - this.top.z) < 25, minR: 1e9 };
    this.look = 0; this.player.body.visible = false;
    this.ui.flash('🚵 W pedal · S brake · A/D steer · E get off. Ride down the dirt trail!');
  }
  getOff() {
    const r = this.riding; if (!r) return;
    r.mesh.remove(r.rider); this.bikes.push({ x: r.x, z: r.z, ry: r.ry, mesh: r.mesh });
    this.riding = null;
    this.player.teleport(r.x + Math.sin(r.ry) * 1.2, r.z + Math.cos(r.ry) * 1.2, this.player.yaw);
    this.player.body.visible = this.player.mode === 'third';
  }
  ride(dt, inp, camera) {
    const r = this.riding;
    // steering, pedals, brakes, and the hill pulling you down
    r.ry -= inp.x * dt * (1.4 + Math.min(1, r.v / 8)) * 0.9;
    const fx = Math.cos(r.ry), fz = -Math.sin(r.ry);
    const h0 = this.height(r.x, r.z) ?? this.player.ground(r.x, r.z) ?? 0, h1 = this.height(r.x + fx, r.z + fz) ?? h0;
    const slope = h1 - h0;
    let a = -9.8 * slope - 0.005 * r.v * r.v - (r.v > 0.3 ? 0.15 : 0);
    if (inp.y > 0) a += r.v < 7 ? 3 : 0.6; if (inp.y < 0) a -= 7;
    r.v = Math.max(0, Math.min(24, r.v + a * dt));
    const nx = r.x + fx * r.v * dt, nz = r.z + fz * r.v * dt;
    const nh = this.height(nx, nz) ?? this.player.ground(nx, nz);
    if (nh === null || (!this.has(nx, nz) && this.player.blocked(nx, nz))) { r.v = 0; }
    else { r.x = nx; r.z = nz; }
    const y = this.height(r.x, r.z) ?? this.player.ground(r.x, r.z) ?? 0;
    r.mesh.position.set(r.x, y, r.z); r.mesh.rotation.set(0, r.ry, Math.atan2(slope, 1) * 0.9, 'YXZ');
    for (const w of r.mesh.children) if (w.geometry && w.geometry.type === 'TorusGeometry') w.rotation.z -= r.v * dt / 0.33;
    this.player.pos.set(r.x, 0, r.z);
    // camera behind the bike
    this.look = Math.max(-2.5, Math.min(2.5, this.look - inp.lookX));
    const ca = r.ry + Math.PI + this.look;
    camera.position.set(r.x + Math.cos(ca) * 4.8, y + 2.4, r.z - Math.sin(ca) * 4.8);
    camera.lookAt(r.x, y + 1.1, r.z);
    if (r.v > 1 && Math.random() < dt * 4) this.sound.step(4, r.v > 10);
    // the downhill time, from the top to the beach
    if (r.timing) {
      r.t += dt;
      if (Math.hypot(r.x - C.x, r.z - C.z) > R * 0.9) {
        r.timing = false;
        const t = Math.round(r.t * 10) / 10, rec = !this.best || t < this.best;
        if (rec) { this.best = t; this.store.set('downhill', t); }
        this.ui.toast('🚵', 'DOWNHILL', `${t.toFixed(1)} seconds${rec ? ' · new record!' : ''}`, `From the top of Agia Napa mountain to the beach. Best: ${this.best.toFixed(1)} s`);
        this.sound.ding();
        if (this.onDownhill) this.onDownhill(t);
      }
    }
  }
  update(dt) {
    // other riders on the trail
    for (const q of this.riders) {
      q.s += q.v * dt * (0.8 + 0.4 * Math.sin(q.s * 0.01));
      if (q.s >= this.trailLen - 40) q.s = 0;
      const p = this.at(q.s), y = this.base(p.x, p.z);
      q.g.position.set(p.x, y, p.z); q.g.rotation.set(0, Math.atan2(-p.dz, p.dx), 0, 'YXZ');
    }
    // a new bike at the top when the rack is empty
    if ((this.bikeT -= dt) <= 0) {
      this.bikeT = 5;
      const atTop = this.bikes.filter((b) => Math.hypot(b.x - this.top.x, b.z - this.top.z) < 15).length;
      if (atTop < 2) this.addBike(this.top.x + 3 + atTop * 1.2, this.top.z + 3, -0.6);
      while (this.bikes.length > 8) { const old = this.bikes.shift(); this.scene.remove(old.mesh); }
    }
  }
  markers() { return [{ x: this.top.x, z: this.top.z, i: '⛰️' }]; }
}
