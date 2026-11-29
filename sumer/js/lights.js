// Traffic lights at the real traffic signals of Limassol (OpenStreetMap, point type 3). Signals close
// together make one junction; its two directions take turns: 8 s green, 2 s yellow, then red while the
// other way has green. Drive through a red light and the police come after you (one star).
// Poles stand on the pavement beside the signal, with a light for each direction; drawn near you only.
import * as THREE from 'three';
import { chunk } from './data.js';

const CYCLE = 20, NEAR = 170;

export class Lights {
  constructor(o) {
    Object.assign(this, o); // scene, city, jobs, player, driving, police, ui {flash}
    const pts = [];
    const g = this.city.data.grid;
    for (let ci = 0; ci < g.nx * g.nz; ci++) { const p = chunk(this.city.data, ci).points; for (let i = 0; i < p.length; i += 3) if (p[i + 2] === 3) pts.push([p[i], p[i + 1]]); }
    // group signals within 30 m into junctions
    this.junctions = [];
    for (const [x, z] of pts) {
      let j = this.junctions.find((q) => Math.hypot(q.x - x, q.z - z) < 30);
      if (!j) { j = { x, z, nodes: [], off: Math.random() * CYCLE }; this.junctions.push(j); }
      j.nodes.push([x, z]);
      j.x = j.nodes.reduce((a, n) => a + n[0], 0) / j.nodes.length; j.z = j.nodes.reduce((a, n) => a + n[1], 0) / j.nodes.length;
    }
    for (const j of this.junctions) { const r = this.jobs.roadPoint(j.x, j.z, 30); j.ref = r ? r.ry : 0; }
    this.t = 0; this.shown = new Map(); this.scanT = 0; this.cur = null;
    const B = (c) => new THREE.MeshBasicMaterial({ color: c });
    this.on = [B(0xff2a1a), B(0xffc21a), B(0x2aff6a)]; this.off = [B(0x3a1512), B(0x3a3012), B(0x123a1e)];
    this.poleGeo = new THREE.CylinderGeometry(0.06, 0.07, 3.3, 8).translate(0, 1.65, 0);
    this.headGeo = new THREE.BoxGeometry(0.34, 0.95, 0.2);
    this.lampGeo = new THREE.SphereGeometry(0.115, 10, 8);
    this.poleMat = new THREE.MeshStandardMaterial({ color: 0x6d7378, roughness: 0.5, metalness: 0.4 });
    this.headMat = new THREE.MeshStandardMaterial({ color: 0x17191b, roughness: 0.6 });
  }
  // 'g', 'y' or 'r' for one of the two directions of a junction
  state(j, axis) { const u = ((this.t + j.off - (axis ? CYCLE / 2 : 0)) % CYCLE + CYCLE) % CYCLE; return u < 8 ? 'g' : u < 10 ? 'y' : 'r'; }
  axisOf(j, ry) { return Math.abs(Math.cos(ry - j.ref)) > 0.7071 ? 0 : 1; }
  makePole(j, n) {
    const grp = new THREE.Group();
    // stand beside the road, not in it
    const ux = Math.cos(j.ref), uz = -Math.sin(j.ref);
    let px = n[0], pz = n[1];
    for (const d of [5, -5, 7, -7, 4, -4, 9, -9]) { const x = n[0] - uz * d, z = n[1] + ux * d, s = this.city.surfaceAt(x, z); if (s === 7 || s === 5) { px = x; pz = z; break; } }
    grp.position.set(px, this.city.surfaceAt(px, pz) === 7 ? 0.12 : 0, pz);
    grp.add(new THREE.Mesh(this.poleGeo, this.poleMat));
    grp.userData.heads = [0, 1].map((axis) => {
      const h = new THREE.Group(); const a = j.ref + (axis ? Math.PI / 2 : 0);
      h.rotation.y = Math.atan2(Math.cos(a), -Math.sin(a)); h.position.y = 2.75;
      const box = new THREE.Mesh(this.headGeo, this.headMat); box.position.x = axis ? 0.2 : -0.2; h.add(box);
      const lamps = [0.3, 0, -0.3].map((y) => { const m = new THREE.Mesh(this.lampGeo, this.off[0]); m.position.set(box.position.x, y, 0); h.add(m); return m; });
      grp.add(h);
      return { axis, lamps };
    });
    this.scene.add(grp);
    return grp;
  }
  update(dt) {
    this.t += dt;
    const P = this.player.pos;
    // poles near you
    if ((this.scanT -= dt) <= 0) {
      this.scanT = 0.5;
      const want = new Set();
      for (const j of this.junctions) {
        if (Math.abs(j.x - P.x) > NEAR || Math.abs(j.z - P.z) > NEAR) continue;
        j.nodes.slice(0, 3).forEach((n, i) => { const k = `${Math.round(n[0])},${Math.round(n[1])},${i}`; want.add(k); if (!this.shown.has(k)) this.shown.set(k, { j, m: this.makePole(j, n) }); });
      }
      for (const [k, v] of this.shown) if (!want.has(k)) { this.scene.remove(v.m); this.shown.delete(k); }
    }
    for (const { j, m } of this.shown.values()) for (const h of m.userData.heads) {
      const st = this.state(j, h.axis);
      h.lamps[0].material = st === 'r' ? this.on[0] : this.off[0];
      h.lamps[1].material = st === 'y' ? this.on[1] : this.off[1];
      h.lamps[2].material = st === 'g' ? this.on[2] : this.off[2];
    }
    // driving through a red light
    const car = this.driving.car;
    if (!car) { this.cur = null; return; }
    if (this.cur) { if (Math.hypot(this.cur.x - car.x, this.cur.z - car.z) > 16) this.cur = null; return; }
    for (const j of this.junctions) {
      if (Math.abs(j.x - car.x) > 12 || Math.abs(j.z - car.z) > 12 || Math.hypot(j.x - car.x, j.z - car.z) > 9) continue;
      this.cur = j;
      const ry = Math.atan2(-car.vz, car.vx), sp = Math.hypot(car.vx, car.vz);
      if (sp > 4 && this.state(j, this.axisOf(j, ry)) === 'r') {
        this.police.addWanted(1, '🚦 You drove through a red light!', 'redlight');
        if (this.onRed) this.onRed();
      }
      break;
    }
  }
}
