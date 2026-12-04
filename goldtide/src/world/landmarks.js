// Hero landmarks (doc 3.5: "skyline pieces are LOD heroes ... readable at range") and the hand-made areas that the
// grid generator does not fill: estates, the Solara Club, the speedway, prison, airport, the Reach, stilt town, keys, fort.
import * as THREE from 'three';
import { LANDMARK_POS, SPEEDWAY, RUNWAY, AIRSTRIP, POIS } from '../../data/world/layout.js';
import { LANDMARKS } from '../../data/catalog/landmarks.js';
import { Rng } from '../core/rng.js';
import { textTexture, billboardAtlas } from './textures.js';

const C = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), E = new THREE.Euler();
const mtx = (x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) => { E.set(rx, ry, rz); Q.setFromEuler(E); return M.compose(P.set(x, y, z), Q, S.set(sx, sy, sz)).clone(); };
const G = {
  cyl: (rt, rb, h, seg = 12) => new THREE.CylinderGeometry(rt, rb, h, seg).translate(0, h / 2, 0),
  box: (w, h, d) => new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0),
  sphere: (r, w = 16, h = 10, a0 = 0, a1 = Math.PI) => new THREE.SphereGeometry(r, w, h, 0, Math.PI * 2, a0, a1),
  cone: (r, h, seg = 12) => new THREE.ConeGeometry(r, h, seg).translate(0, h / 2, 0),
  torus: (R, r, s = 10, t = 48) => new THREE.TorusGeometry(R, r, s, t),
};

export class LandmarkBuilder {
  constructor(world, city) {
    this.w = world; this.city = city; this.B = city.B; this.T = world.terrain; this.col = world.colliders; this.props = world.props;
    const m = city.mats;
    m.lm = m.lm || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });
    m.lm_metal = m.lm_metal || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.6 });
    m.lm_glass = m.lm_glass || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.4 });
    m.lm_glow = m.lm_glow || new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    this.glowMat = m.lm_glow;
    this.animated = world.animated;
    this.markers = [];   // discoverable landmark points for the map, postcards and photos
  }
  g(key, geo, matrix, color) { this.B.geom(this.B.buf(key, matrix.elements[12], matrix.elements[14]), geo, matrix, C.set(color)); }
  box(key, x, z, y0, y1, hx, hz, ang, color, collide = true) {
    this.B.box(this.B.buf(key, x, z), x, z, y0, y1, hx, hz, ang, C.set(color), { faces: 'nsewt' });
    if (collide) this.col.addBox(x, z, hx, hz, ang, y0, y1, 'landmark', { walkableTop: true });
  }
  h(x, z) { return this.T.height(x, z); }
  reserveAround(x, z, r) { this.city.reserve(x - r, z - r, x + r, z + r); }

  // Reserve land for landmarks before the grid generator runs.
  reserveAll() {
    const R = { clock_tower: 16, spire: 30, band_shell: 30, cathedral: 34, metro_station: 22, auction_house: 40, stadium: 150, prison: 0, obs_tower: 10,
      night_market: 30, fountain: 14, dome: 30, brutal_block: 36, mural: 0, gates: 14, water_tower: 12, tire_mountain: 30, domino_park: 16, shrine: 6,
      court: 18, arch_market: 34, cemetery: 40, lifeguard: 8, mall: 0, airport: 0, helipad: 12, impound: 45, drive_in: 0, golf: 0, tennis: 0, volleyball: 0 };
    for (const [id, [x, z, model]] of Object.entries(LANDMARK_POS)) if (R[model]) this.reserveAround(x, z, R[model]);
    for (const p of POIS) if (p.interior) this.reserveAround(p.x, p.z, 14);
  }
  buildAll() {
    const byId = new Map(LANDMARKS.map(l => [l.id, l]));
    for (const [id, [x, z, model]] of Object.entries(LANDMARK_POS)) {
      const info = byId.get(id);
      this.markers.push({ id, x, z, y: this.h(x, z), name: info ? info.name.replace(/^Landmark:\s*/, '') : id, district: info?.district, model });
      const fn = this['m_' + model];
      if (fn) { try { fn.call(this, x, z, id); } catch (e) { console.error('[landmarks] failed', id, e); } }
    }
    this.areas();
  }

  // ------------------------------------------------------------------ hero models
  m_marker(x, z) { // a plaque on a post: discoverable and photographable
    const y = this.h(x, z);
    this.g('lm_metal', G.cyl(0.05, 0.05, 1.2, 6), mtx(x, y, z), '#4a4f55');
    this.g('lm', G.box(0.7, 0.45, 0.06), mtx(x, y + 1.05, z, 0, 1, 1, 1, -0.4), '#c9a227');
  }
  m_clock_tower(x, z) {
    const y = this.h(x, z);
    this.box('lm', x, z, y - 1, y + 58, 9, 9, 0, '#e2d5bb');
    this.box('lm', x, z, y + 58, y + 72, 7, 7, 0, '#d8c9ac');
    this.box('lm', x, z, y + 72, y + 80, 5, 5, 0, '#cbb894');
    this.g('lm_metal', G.cone(4.2, 12, 4), mtx(x, y + 80, z, Math.PI / 4), '#4f6f5f');
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2, cx = x + Math.sin(a) * 7.05, cz = z + Math.cos(a) * 7.05;
      this.g('lm_glow', new THREE.CircleGeometry(3.6, 24), mtx(cx, y + 65, cz, a), '#fff3d0');
      this.g('lm', G.box(0.4, 3.2, 0.1), mtx(cx + Math.sin(a) * 0.1, y + 63.4, cz + Math.cos(a) * 0.1, a, 1, 1, 1, 0, 0.5), '#222');
      this.g('lm', G.box(0.3, 2.2, 0.1), mtx(cx + Math.sin(a) * 0.12, y + 64, cz + Math.cos(a) * 0.12, a, 1, 1, 1, 0, -1.8), '#222');
    }
    for (let k = 1; k < 12; k++) this.g('lm', G.box(18.6, 0.4, 18.6), mtx(x, y + k * 5, z), '#cdbf9f');
  }
  m_spire(x, z) {
    const y = this.h(x, z);
    this.box('lm', x, z, y - 1, y + 14, 26, 26, 0, '#d9d4c8');
    const tiers = [[18, 120], [15, 190], [11, 240]];
    let base = y + 14;
    for (const [r, top] of tiers) { this.box('lm_glass', x, z, base, y + top, r, r, Math.PI / 4, '#8fb3c4'); base = y + top; }
    this.g('lm_metal', G.cone(8, 26, 4), mtx(x, y + 240, z, 0), '#b8c4c8');
    this.g('lm_glow', G.torus(9, 0.6, 6, 40), mtx(x, y + 236, z, 0, 1, 1, 1, Math.PI / 2), '#f2c14e');
    this.g('lm_glow', new THREE.PlaneGeometry(14, 3.2), mtx(x, y + 226, z + 11.2), '#f2c14e');
    this.g('lm_metal', G.cyl(0.4, 0.6, 22, 6), mtx(x, y + 262, z), '#c9d0d3');
  }
  m_band_shell(x, z) {
    const y = this.h(x, z);
    this.box('lm', x, z + 4, y - 0.5, y + 1.2, 14, 9, 0, '#e8e1cf');
    for (let i = 0; i < 6; i++) {
      const r = 15 - i * 2.2;
      this.g('lm', new THREE.SphereGeometry(r, 24, 8, 0, Math.PI, 0, Math.PI / 2).rotateY(Math.PI), mtx(x, y + 1.2, z + 2 - i * 0.9, 0, 1, 1.05, 1), i % 2 ? '#f4efe6' : '#efe2c4');
    }
    this.col.addBox(x, z - 2, 15, 3, 0, y, y + 14, 'landmark');
    for (let k = 0; k < 8; k++) for (let r = 0; r < 6; r++) this.props.add('bench', x - 14 + k * 4, y, z + 22 + r * 3, Math.PI, 1);
  }
  m_wheel(x, z) {
    const y = 3.2, R = 28, hub = y + R + 6;
    const group = new THREE.Group(); group.position.set(x, hub, z);
    const rimMat = new THREE.MeshStandardMaterial({ color: '#f4efe6', roughness: 0.5, metalness: 0.3, emissive: '#ff6fae', emissiveIntensity: 0 });
    const wheel = new THREE.Group(); group.add(wheel);
    for (const off of [-1.6, 1.6]) {
      const rim = new THREE.Mesh(G.torus(R, 0.35, 6, 64), rimMat); rim.position.z = off; wheel.add(rim);
      for (let i = 0; i < 16; i++) {
        const s = new THREE.Mesh(new THREE.BoxGeometry(0.18, R, 0.18).translate(0, R / 2, 0), rimMat);
        s.rotation.z = (i / 16) * Math.PI * 2; s.position.z = off; wheel.add(s);
      }
    }
    const cabs = [];
    const cabMat = new THREE.MeshStandardMaterial({ color: '#2fb3c4', roughness: 0.6 });
    for (let i = 0; i < 16; i++) {
      const cab = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.6, 2.4), cabMat);
      cab.userData.a = (i / 16) * Math.PI * 2; group.add(cab); cabs.push(cab);
    }
    const legMat = new THREE.MeshStandardMaterial({ color: '#d9d4c8', roughness: 0.6, metalness: 0.3 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, R + 7, 8), legMat);
      leg.position.set(sx * 7, -(R + 6) / 2, sz * 3.2); leg.rotation.z = -sx * 0.24; group.add(leg);
    }
    group.traverse(o => { o.castShadow = true; });
    this.w.scene.add(group);
    this.animated.push({ update: (dt, t, night) => {
      wheel.rotation.z = t * 0.05;
      for (const c of cabs) { const a = c.userData.a + t * 0.05; c.position.set(Math.cos(a) * R, Math.sin(a) * R - 1.6, 0); }
      rimMat.emissiveIntensity = night * 1.6;
    } });
    this.col.addBox(x, z, 9, 4, 0, y, y + 10, 'landmark');
  }
  m_lifeguard(x, z) {
    const y = this.h(x, z);
    for (const [dx, dz] of [[-2, -2], [2, -2], [2, 2], [-2, 2]]) this.g('lm', G.box(0.3, 3, 0.3), mtx(x + dx, y, z + dz), '#e9e1cf');
    this.box('lm', x, z, y + 3, y + 6, 3.2, 3.2, 0, '#ff8fa3');
    this.g('lm', G.cone(4.6, 2.2, 4), mtx(x, y + 6, z, Math.PI / 4), '#4fc3d0');
    this.g('lm', new THREE.BoxGeometry(6.6, 0.5, 0.1), mtx(x, y + 5.2, z + 3.25), '#f4efe6');
  }
  m_cranes(x, z) {
    for (let i = 0; i < 4; i++) {
      const cx = x + (i - 1.5) * 150, cz = z - 18, y = this.h(cx, cz);
      const red = i % 2 ? '#c0392b' : '#d9532b';
      for (const sx of [-6, 6]) for (const sz of [-9, 9]) { this.g('lm_metal', G.box(1.4, 46, 1.4), mtx(cx + sx, y, cz + sz), red); this.col.addBox(cx + sx, cz + sz, 0.8, 0.8, 0, y, y + 46, 'crane'); }
      this.g('lm_metal', G.box(14, 4, 20), mtx(cx, y + 44, cz), '#f4efe6');
      this.g('lm_metal', G.box(3, 3, 90), mtx(cx, y + 48, cz + 25), red);
      this.g('lm_metal', G.box(4, 4, 5), mtx(cx, y + 51, cz - 10), '#f4efe6');
      this.g('lm_glow', G.box(0.8, 0.8, 0.8), mtx(cx, y + 50, cz + 70), '#ff3b3b');
    }
  }
  m_hull(x, z) {
    const y = -2.5;
    const shape = new THREE.Shape();
    shape.moveTo(-12, 22); shape.lineTo(12, 22); shape.lineTo(13, 8); shape.quadraticCurveTo(12, -2, 0, -6); shape.quadraticCurveTo(-12, -2, -13, 8); shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 210, bevelEnabled: false }).translate(0, 0, -105);
    // taper the bow
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) { const zz = pos.getZ(i); if (zz > 60) { const t = (zz - 60) / 45; pos.setX(i, pos.getX(i) * (1 - t * 0.85)); } }
    geo.computeVertexNormals();
    this.g('lm_metal', geo, mtx(x, y, z, 0.03), '#7e8a8e');
    this.g('lm_metal', G.box(25, 0.6, 150), mtx(x, y + 22, z - 20), '#5b6468');
    for (let k = -90; k < 90; k += 10) for (const sx of [-15, 15]) this.g('lm_metal', G.box(0.4, 30, 0.4), mtx(x + sx, y, z + k), '#c9a227');
    for (let lvl = 4; lvl < 30; lvl += 6) for (const sx of [-15, 15]) this.g('lm_metal', G.box(0.4, 0.3, 190), mtx(x + sx, y + lvl, z), '#c9a227');
    this.col.addBox(x, z, 14, 100, 0.03, y, y + 22.6, 'hull', { walkableTop: true });
  }
  m_mural(x, z) {
    const y = this.h(x, z);
    const tex = this._muralTex || (this._muralTex = muralTexture());
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(26, 11), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
    mesh.position.set(x, y + 5.5, z); mesh.rotation.y = 0;
    this.w.scene.add(mesh);
    this.box('lm', x, z - 0.6, y - 1, y + 12, 14, 0.5, 0, '#e9e1cf');
  }
  m_gates(x, z) {
    const y = this.h(x, z);
    for (const sx of [-9, 9]) { this.box('lm', x + sx, z, y, y + 6.5, 1.1, 1.1, 0, '#efe6d2'); this.g('lm', G.sphere(1.1, 12, 8, 0, Math.PI / 2), mtx(x + sx, y + 6.5, z), '#c9a227'); }
    this.g('lm_metal', G.torus(9, 0.18, 6, 32, Math.PI), mtx(x, y + 6, z, 0), '#c9a227');
    this.g('lm_metal', new THREE.TorusGeometry(9, 0.2, 6, 32, Math.PI), mtx(x, y + 6, z), '#2a2a2a');
  }
  m_overlook(x, z) {
    const y = this.h(x, z);
    this.box('lm', x, z, y - 0.5, y + 0.3, 10, 6, 0.3, '#d8d0bf', false);
    for (let i = -10; i <= 10; i += 2) this.g('lm_metal', G.box(0.1, 1.1, 0.1), mtx(x + i, y + 0.3, z + 6), '#333');
    this.g('lm_metal', G.box(20, 0.08, 0.08), mtx(x, y + 1.35, z + 6), '#333');
    this.props.add('bench', x - 4, y + 0.3, z + 3, Math.PI, 1); this.props.add('bench', x + 4, y + 0.3, z + 3, Math.PI, 1);
  }
  m_water_tower(x, z) {
    const y = this.h(x, z);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; this.g('lm_metal', G.box(0.5, 32, 0.5), mtx(x + Math.cos(a) * 5, y, z + Math.sin(a) * 5, -a, 1, 1, 1, 0, 0), '#9aa3a8'); this.col.addBox(x + Math.cos(a) * 5, z + Math.sin(a) * 5, 0.3, 0.3, 0, y, y + 32, 'pole'); }
    this.g('lm_metal', G.sphere(8, 20, 14), mtx(x, y + 38, z), '#c9d3d8');
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(13, 2.6), new THREE.MeshStandardMaterial({ map: textTexture('HEATRIDGE', { bg: '#c9d3d8', fg: '#2a4a6a', font: '800 70px Georgia, serif' }), roughness: 0.6 }));
    sign.position.set(x, y + 38, z + 8.05); this.w.scene.add(sign);
  }
  m_speedway(x, z) {
    const S2 = SPEEDWAY, y = this.h(S2.cx, S2.cz);
    // grandstand along the south straight, light towers around the oval
    for (let k = 0; k < 14; k++) this.g('lm', G.box(240, 1, 3), mtx(S2.cx, y + k * 1.0, S2.cz + S2.rz + 16 + k * 2.4), k % 2 ? '#8a8f96' : '#9da3aa');
    this.col.addBox(S2.cx, S2.cz + S2.rz + 32, 120, 18, 0, y, y + 14, 'stand', { walkableTop: true });
    this.g('lm', G.box(60, 7, 14), mtx(S2.cx, y, S2.cz - S2.rz - 26), '#e9e1cf');
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2, lx = S2.cx + Math.cos(a) * (S2.rx + 26), lz = S2.cz + Math.sin(a) * (S2.rz + 26);
      this.g('lm_metal', G.cyl(0.4, 0.6, 30, 6), mtx(lx, y, lz), '#8a8f96');
      this.g('lm_glow', G.box(5, 2, 1), mtx(lx, y + 30, lz, -a + Math.PI / 2), '#fff7e0');
      this.col.addCyl(lx, lz, 0.6, y, y + 30, 'pole');
      this.w.stadiumLights.push([lx, y + 31, lz]);
    }
    // outer wall and inner fence follow the oval
    const n = 96;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
      for (const [rx, rz, hgt, color] of [[S2.rx + S2.width / 2 + 1.2, S2.rz + S2.width / 2 + 1.2, 1.4, '#e9e6df'], [S2.rx - S2.width / 2 - 1.2, S2.rz - S2.width / 2 - 1.2, 0.9, '#d0cdc5']]) {
        const xa = S2.cx + Math.cos(a0) * rx, za = S2.cz + Math.sin(a0) * rz, xb = S2.cx + Math.cos(a1) * rx, zb = S2.cz + Math.sin(a1) * rz;
        const cx = (xa + xb) / 2, cz = (za + zb) / 2, len = Math.hypot(xb - xa, zb - za), ang = Math.atan2(-(zb - za), xb - xa);
        const gy = this.h(cx, cz);
        this.B.box(this.B.buf('lm', cx, cz), cx, cz, gy - 0.3, gy + hgt, len / 2 + 0.1, 0.25, ang, C.set(color), { faces: 'nsewt' });
        this.col.addBox(cx, cz, len / 2 + 0.1, 0.25, ang, gy - 0.3, gy + hgt, 'wall');
      }
    }
  }
  m_span_arch(x, z) {
    const net = this.w.roads, near = net.nearestEdge(x, z, 200, e => e.name === 'Saffron Span');
    if (!near) return;
    const best = { y: -1 };
    for (let s = 0; s < near.edge.len; s += 10) { const p = net.pointOnEdge(near.edge, s); if (p.y > best.y) Object.assign(best, p); }
    for (const off of [-12, 12]) {
      const px = best.x - best.dz * off, pz = best.z + best.dx * off;
      this.g('lm', G.box(2.2, 46, 2.2), mtx(px, -6, pz, best.ang), '#efe9dc');
      this.col.addBox(px, pz, 1.1, 1.1, best.ang, -6, 40, 'pylon');
      for (let k = 1; k <= 6; k++) for (const dir of [-1, 1]) {
        const ax = px, ay = 38, az = pz, bx = best.x + best.dx * dir * k * 18 - best.dz * off * 0.9, bz = best.z + best.dz * dir * k * 18 + best.dx * off * 0.9;
        const by = best.y + 0.5, len = Math.hypot(bx - ax, by - ay, bz - az);
        const cable = new THREE.CylinderGeometry(0.08, 0.08, len, 4);
        const dirV = new THREE.Vector3(bx - ax, by - ay, bz - az).normalize();
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirV);
        this.B.geom(this.B.buf('lm_metal', ax, az), cable, new THREE.Matrix4().compose(new THREE.Vector3((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2), q, new THREE.Vector3(1, 1, 1)), C.set('#e9e6df'));
      }
    }
  }
  m_flare_stack(x, z, id) {
    const y = this.h(x, z);
    this.g('lm_metal', G.cyl(1.4, 2.4, 92, 10), mtx(x, y, z), '#b8b4a8');
    for (let k = 10; k < 90; k += 18) this.g('lm_metal', G.torus(2.2, 0.18, 4, 16), mtx(x, y + k, z, 0, 1, 1, 1, Math.PI / 2), '#c0392b');
    this.col.addCyl(x, z, 2.4, y, y + 92, 'stack');
    const flameMat = new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    const flame = new THREE.Mesh(new THREE.ConeGeometry(2.4, 9, 8, 1, true).translate(0, 4.5, 0), flameMat);
    flame.position.set(x, y + 92, z); this.w.scene.add(flame);
    const light = new THREE.PointLight('#ff8a3a', 0, 260, 1.5); light.position.set(x, y + 98, z); this.w.scene.add(light);
    this.animated.push({ update: (dt, t, night) => {
      const f = 0.85 + Math.sin(t * 11) * 0.1 + Math.sin(t * 23.7) * 0.06;
      flame.scale.set(f, f * (1 + Math.sin(t * 7) * 0.15), f);
      light.intensity = (0.4 + night * 2.6) * f * 600;
    } });
  }
  m_dome(x, z) {
    const y = this.h(x, z);
    this.box('lm', x, z, y - 1, y + 8, 22, 22, 0, '#e8e2d2');
    this.g('lm_metal', G.sphere(19, 28, 14, 0, Math.PI / 2), mtx(x, y + 8, z), '#c4c9cc');
    this.col.addCyl(x, z, 19, y + 8, y + 27, 'dome');
  }
  m_brutal_block(x, z) {
    const y = this.h(x, z);
    this.box('lm', x, z, y - 1, y + 7, 18, 14, 0, '#b9b3a6');
    this.box('lm', x, z, y + 7, y + 24, 30, 22, 0, '#c9c4b8');
    for (let k = 0; k < 6; k++) this.g('lm_glass', G.box(60.4, 1.2, 44.4), mtx(x, y + 9 + k * 2.6, z), '#3a4a54');
  }
  m_cathedral(x, z) {
    const y = this.h(x, z);
    this.box('lm', x, z, y - 1, y + 18, 11, 24, 0, '#e7cfa8');
    const roof = new THREE.CylinderGeometry(0.01, 12.5, 8, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 3.1).translate(0, 4, 0);
    this.g('lm', roof, mtx(x, y + 18, z), '#b0563a');
    this.box('lm', x, z + 27, y - 1, y + 40, 6, 6, 0, '#e2c79c');
    this.g('lm', G.cone(5, 9, 4), mtx(x, y + 40, z + 27, Math.PI / 4), '#b0563a');
    this.g('lm_glow', new THREE.CircleGeometry(3.4, 24), mtx(x, y + 14, z - 24.05, Math.PI), '#ffcf7a');
    this.g('lm', G.box(4, 6, 0.4), mtx(x, y, z - 24.1), '#5a3f2e');
  }
  m_metro_station(x, z) {
    const y = this.h(x, z);
    this.box('lm', x, z, y - 1, y + 5, 12, 6, 0, '#d8d4cb');
    this.g('lm_glass', G.box(26, 0.6, 14), mtx(x, y + 5, z), '#7fb3c4');
    this.g('lm_glow', G.box(2.4, 2.4, 0.3), mtx(x, y + 7.2, z + 7.2), '#ffffff');
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), new THREE.MeshBasicMaterial({ map: textTexture('M', { w: 128, h: 128, bg: '#1d8a8a', fg: '#fff', font: '800 96px Georgia, serif' }) }));
    sign.position.set(x, y + 7.2, z + 7.36); this.w.scene.add(sign);
  }
  m_auction_house(x, z) {
    const y = this.h(x, z);
    this.box('lm', x, z, y - 1, y + 7, 30, 12, 0, '#9fb7bd');
    for (let i = -27; i <= 27; i += 6) this.g('lm_metal', G.box(6, 2.2, 24.4).rotateX(0.0), mtx(x + i, y + 7, z, 0, 1, 1, 1, 0, 0.3), '#d8d6cc');
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(16, 2.4), new THREE.MeshStandardMaterial({ map: textTexture('DAWN AUCTION HOUSE', { bg: '#1b1a17', fg: '#e8a33a', font: '700 44px Georgia, serif' }) }));
    sign.position.set(x, y + 8.4, z + 12.05); this.w.scene.add(sign);
  }
  m_stadium(x, z) {
    const y = this.h(x, z);
    for (let k = 0; k < 16; k++) {
      const rx = 70 + k * 3.2, rz = 46 + k * 3.2;
      const ring = new THREE.CylinderGeometry(1, 1, 1.4, 48, 1, true);
      this.g('lm', ring, mtx(x, y + 1 + k * 1.6, z, 0, rx, 1, rz), k % 2 ? '#8f9ba3' : '#b4bcc2');
    }
    this.g('lm', new THREE.CylinderGeometry(1, 1, 0.3, 48), mtx(x, y + 0.2, z, 0, 68, 1, 44), '#4f8a3a');
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4, lx = x + Math.cos(a) * 128, lz = z + Math.sin(a) * 100;
      this.g('lm_metal', G.cyl(0.6, 0.9, 42, 6), mtx(lx, y, lz), '#9aa3a8');
      this.g('lm_glow', G.box(8, 4, 1), mtx(lx, y + 42, lz, -a + Math.PI / 2), '#fff7e0');
      this.w.stadiumLights.push([lx, y + 44, lz]);
      this.col.addCyl(lx, lz, 0.9, y, y + 42, 'pole');
    }
    // the bowl walls as a ring of colliders
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      this.col.addBox(x + Math.cos(a) * 104, z + Math.sin(a) * 80, 10, 3, -a + Math.PI / 2, y, y + 26, 'stand');
    }
  }
  m_prison(x, z) {
    const y = this.h(x, z), W = 220, D = 160;
    for (const [cx, cz, hx, hz] of [[x, z - D, W, 1], [x, z + D, W, 1], [x - W, z, 1, D], [x + W, z, 1, D]]) this.box('lm', cx, cz, y - 1, y + 7, hx, hz, 0, '#c9c4b8');
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const tx = x + sx * W, tz = z + sz * D;
      this.box('lm', tx, tz, y - 1, y + 14, 3, 3, 0, '#bab4a6');
      this.g('lm_glow', G.box(2.4, 1.2, 2.4), mtx(tx, y + 14, tz), '#fff2c8');
      this.w.stadiumLights.push([tx, y + 16, tz]);
    }
    for (let i = 0; i < 4; i++) this.box('lm', x - 120 + i * 80, z - 30, y - 1, y + 12, 22, 50, 0, '#d4cfc3');
    this.box('lm', x, z + 110, y - 1, y + 9, 40, 16, 0, '#cfc9bb');
  }
  m_obs_tower(x, z) {
    const y = this.h(x, z);
    for (const [dx, dz] of [[-3, -3], [3, -3], [3, 3], [-3, 3]]) { this.g('lm', G.box(0.6, 30, 0.6), mtx(x + dx, y - 2, z + dz), '#7a5a3c'); this.col.addBox(x + dx, z + dz, 0.4, 0.4, 0, y - 2, y + 28, 'pole'); }
    for (let k = 4; k < 28; k += 6) this.g('lm', G.box(7, 0.3, 7), mtx(x, y + k, z), '#8a6a4c');
    this.g('lm', G.box(9, 0.4, 9), mtx(x, y + 28, z), '#8a6a4c');
    this.g('lm', G.cone(7, 4, 4), mtx(x, y + 31, z, Math.PI / 4), '#5a4636');
  }
  m_night_market(x, z) {
    const y = this.h(x, z), rng = new Rng(77);
    for (let i = 0; i < 16; i++) {
      const sx = x + (i % 8) * 6 - 21, sz = z + (i < 8 ? -9 : 9);
      this.box('lm', sx, sz, y, y + 2.2, 2.4, 2, 0, rng.pick(['#c0392b', '#1d8a8a', '#e8a33a', '#8e44ad']), true);
      this.g('lm', G.box(5.4, 0.15, 4.6), mtx(sx, y + 2.6, sz), '#f4efe6');
    }
    for (let k = 0; k < 40; k++) this.g('lm_glow', G.sphere(0.3, 8, 6), mtx(x - 24 + k * 1.2, y + 5 + Math.sin(k * 0.6) * 0.4, z + Math.sin(k) * 2), k % 3 ? '#ff4f4f' : '#ffd84f');
  }
  m_fountain(x, z) {
    const y = this.h(x, z);
    this.g('lm', new THREE.CylinderGeometry(9, 9.4, 0.9, 28), mtx(x, y + 0.45, z), '#d9d2c2');
    this.g('lm_glass', new THREE.CylinderGeometry(8.4, 8.4, 0.2, 28), mtx(x, y + 0.85, z), '#6fc1d6');
    this.g('lm', G.cyl(1, 1.4, 4, 10), mtx(x, y, z), '#e9e1cf');
    this.col.addCyl(x, z, 9.2, y, y + 0.9, 'fountain', { walkableTop: true });
  }
  m_billboard_horse(x, z) { this.city.billboard(x, this.h(x, z) + 9, z, 0, 15, 30, 12); }
  m_lattice_tower(x, z) {
    const y = this.h(x, z);
    for (const [dx, dz] of [[-2, -2], [2, -2], [2, 2], [-2, 2]]) this.g('lm_metal', G.box(0.3, 34, 0.3), mtx(x + dx * (1 - 0), y, z + dz, 0, 1, 1, 1, dz * -0.04, dx * 0.04), '#9aa3a8');
    for (let k = 3; k < 34; k += 4) this.g('lm_metal', G.box(4.4, 0.15, 4.4), mtx(x, y + k, z), '#9aa3a8');
    this.box('lm', x, z, y + 34, y + 37, 2.6, 2.6, 0, '#c0392b', false);
    this.g('lm_glow', G.sphere(0.4, 8, 6), mtx(x, y + 38, z), '#ff3b3b');
    this.col.addBox(x, z, 2.2, 2.2, 0, y, y + 37, 'tower');
  }
  m_sub_pen(x, z) { const y = this.h(x, z); this.box('lm', x, z, y - 4, y + 9, 40, 22, 0, '#8e8a82'); }
  m_tire_mountain(x, z) {
    const y = this.h(x, z), rng = new Rng(3);
    for (let i = 0; i < 900; i++) {
      const r = Math.sqrt(rng.next()) * 26, a = rng.range(0, 6.28), hh = (1 - r / 26) * 12;
      this.props.add('tires', x + Math.cos(a) * r, y + rng.range(0, hh), z + Math.sin(a) * r, rng.range(0, 3), 1, null, rng.range(-0.6, 0.6));
    }
    this.col.addCyl(x, z, 20, y, y + 9, 'tires');
  }
  m_domino_park(x, z) {
    const y = this.h(x, z);
    for (let i = 0; i < 6; i++) { const tx = x + (i % 3) * 5 - 5, tz = z + Math.floor(i / 3) * 5 - 2.5; this.g('lm', G.box(1.2, 0.8, 1.2), mtx(tx, y, tz), '#1d8a8a'); this.props.add('bench', tx, y, tz + 1.2, Math.PI, 0.6); }
    this.props.add('oak', x + 8, y, z, 0, 1.3);
  }
  m_shrine(x, z) {
    const y = this.h(x, z);
    this.box('lm', x, z, y, y + 2.8, 1.4, 0.8, 0, '#f4efe6');
    this.g('lm_glow', G.box(0.6, 1.2, 0.1), mtx(x, y + 1.2, z + 0.82), '#7ab8ff');
    for (let i = 0; i < 12; i++) this.g('lm_glow', G.cyl(0.05, 0.05, 0.25, 5), mtx(x - 1.2 + i * 0.22, y, z + 1.2), '#ffcf7a');
  }
  m_court(x, z) {
    const y = this.h(x, z) + 0.03;
    this.g('lm', new THREE.BoxGeometry(28, 0.06, 15), mtx(x, y, z), '#c86a2a');
    for (const sx of [-13, 13]) { this.g('lm_metal', G.box(0.2, 3.4, 0.2), mtx(x + sx, y, z), '#333'); this.g('lm', G.box(0.1, 1.1, 1.8), mtx(x + sx * 0.96, y + 3, z), '#f4efe6'); }
  }
  m_arch_market(x, z) {
    const y = this.h(x, z);
    for (let i = 0; i < 8; i++) {
      const ax = x - 35 + i * 10;
      this.g('lm', new THREE.TorusGeometry(4.5, 0.9, 6, 16, Math.PI), mtx(ax, y + 5, z, Math.PI / 2), '#a5583f');
      for (const sz of [-4.5, 4.5]) { this.g('lm', G.box(1.6, 5, 1.6), mtx(ax, y, z + sz), '#a5583f'); this.col.addBox(ax, z + sz, 0.8, 0.8, 0, y, y + 5, 'pillar'); }
    }
  }
  m_cemetery(x, z) {
    const y = this.h(x, z), rng = new Rng(13);
    for (let i = 0; i < 160; i++) this.g('lm', G.box(0.7, rng.range(0.7, 1.4), 0.25), mtx(x + (i % 16) * 4 - 32, y, z + Math.floor(i / 16) * 4 - 20, rng.range(-0.08, 0.08)), rng.pick(['#d8d4cb', '#b9b4aa', '#e9e6df']));
    this.props.add('oak', x - 30, y, z - 26, 0, 1.4); this.props.add('oak', x + 28, y, z + 24, 2, 1.2);
  }
  m_volleyball(x, z) {
    const y = this.h(x, z);
    for (let k = 0; k < 3; k++) {
      const cz = z + k * 22 - 22;
      for (const sx of [-5, 5]) this.g('lm_metal', G.box(0.12, 2.6, 0.12), mtx(x, y, cz + sx), '#ddd');
      this.g('lm', G.box(0.04, 1, 10), mtx(x, y + 1.6, cz), '#f4efe6');
    }
    for (let i = 0; i < 18; i++) this.props.add('umbrella', x + 30 + (i % 3) * 9, y, z - 60 + Math.floor(i / 3) * 22, 0, 1, new THREE.Color(['#e8604c', '#1d8a8a', '#f2c14e', '#d6427e'][i % 4]));
  }
  m_golf(x, z) {
    const rng = new Rng(21);
    for (let i = 0; i < 9; i++) {
      const gx = x + Math.cos(i * 0.7) * 260 - 50, gz = z + Math.sin(i * 1.3) * 140, y = this.h(gx, gz) + 0.04;
      this.g('lm', new THREE.CylinderGeometry(14, 14, 0.06, 20), mtx(gx, y, gz, 0, 1, 1, 0.7), '#8cc65a');
      this.g('lm_metal', G.box(0.05, 2.2, 0.05), mtx(gx, y, gz), '#eee');
      this.g('lm', G.box(0.8, 0.5, 0.02), mtx(gx + 0.4, y + 1.9, gz), '#d63a3a');
      void rng;
    }
  }
  m_tennis(x, z) {
    const y = this.h(x, z) + 0.03;
    for (let k = 0; k < 4; k++) {
      const cx = x + (k % 2) * 22 - 11, cz = z + Math.floor(k / 2) * 40 - 20;
      this.g('lm', new THREE.BoxGeometry(17, 0.05, 34), mtx(cx, y, cz), '#3f7f9a');
      this.g('lm', G.box(11, 1, 0.05), mtx(cx, y, cz), '#f4efe6');
    }
  }
  m_airport(x, z) {
    const y = this.h(x, z);
    this.box('lm', x, z, y - 1, y + 16, 90, 24, 0, '#e9e6df');
    this.g('lm_glass', G.box(180.4, 9, 48.4), mtx(x, y + 3, z), '#6f93a8');
    this.g('lm', new THREE.CylinderGeometry(60, 60, 4, 32, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), mtx(x, y + 16, z, 0, 1.5, 0.6, 0.45), '#d8d4cb');
    this.box('lm', x + 140, z + 40, y - 1, y + 34, 4, 4, 0, '#d8d4cb');
    this.g('lm_glass', G.cyl(7, 5, 6, 8), mtx(x + 140, y + 34, z + 40), '#4f7f9a');
    for (let i = 0; i < 3; i++) {
      const hx = x - 260 + i * 70, hz = z + 20;
      this.box('lm', hx, hz, y - 1, y + 14, 28, 22, 0, '#b8bec2');
      this.g('lm_metal', new THREE.CylinderGeometry(28, 28, 44, 20, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(0), mtx(hx, y + 14, hz, 0, 1, 0.3, 1), '#c9cfd2');
    }
    // runway edge lights
    for (let rx = RUNWAY.x0; rx <= RUNWAY.x1; rx += 60) for (const sz of [-24, 24]) this.g('lm_glow', G.box(0.4, 0.3, 0.4), mtx(rx, this.h(rx, RUNWAY.z + sz) + 0.1, RUNWAY.z + sz), '#ffe6a8');
    this.city.flatSign(x, y + 13, z + 24.3, 0, 1, new Rng(1), 'HOTEL', 0.1, 0.1);
  }
  m_helipad(x, z) {
    const y = this.h(x, z) + 0.04;
    this.g('lm', new THREE.CylinderGeometry(10, 10, 0.08, 24), mtx(x, y, z), '#5b6468');
    this.g('lm', G.box(1, 0.02, 7), mtx(x - 2.5, y + 0.05, z), '#f4efe6'); this.g('lm', G.box(1, 0.02, 7), mtx(x + 2.5, y + 0.05, z), '#f4efe6'); this.g('lm', G.box(4, 0.02, 1), mtx(x, y + 0.05, z), '#f4efe6');
  }
  m_impound(x, z) {
    const y = this.h(x, z);
    for (const [cx, cz, hx, hz] of [[x, z - 40, 40, 0.1], [x, z + 40, 40, 0.1], [x - 40, z, 0.1, 40], [x + 40, z - 22, 0.1, 18], [x + 40, z + 30, 0.1, 10]]) {
      this.B.box(this.B.buf('lm_metal', cx, cz), cx, cz, y, y + 3, hx, Math.max(hz, 0.06), 0, C.set('#9aa3a8'), { faces: 'nsew' });
      this.col.addBox(cx, cz, hx || 0.1, hz || 0.1, 0, y, y + 3, 'fence');
    }
    this.box('lm', x - 30, z - 30, y - 1, y + 4, 6, 4, 0, '#d8d0bf');
  }
  m_drive_in(x, z) {
    const y = this.h(x, z);
    this.box('lm', x, z - 60, y - 1, y + 2, 22, 2, 0, '#7a6a5a');
    this.g('lm', G.box(44, 18, 1), mtx(x, y + 2, z - 60), '#e9e6df');
    for (let r = 0; r < 6; r++) for (let k = 0; k < 10; k++) this.g('lm_metal', G.box(0.1, 1.2, 0.1), mtx(x - 27 + k * 6, y, z - 30 + r * 10), '#555');
  }
  m_mall(x, z) {
    const y = this.h(x, z);
    this.g('lm_glass', G.sphere(22, 24, 12, 0, Math.PI / 2), mtx(x, y + 17, z), '#9fc6d4');
  }
  m_lighthouse(x, z) {
    const y = this.h(x, z);
    for (let k = 0; k < 6; k++) this.g('lm', G.cyl(3.6 - k * 0.3, 3.9 - k * 0.3, 4.5, 16), mtx(x, y + k * 4.5, z), k % 2 ? '#c0392b' : '#f4efe6');
    this.g('lm_glass', G.cyl(2.2, 2.2, 3, 12), mtx(x, y + 27, z), '#e8f4f8');
    this.g('lm', G.cone(2.8, 2.4, 12), mtx(x, y + 30, z), '#2a2a2a');
    this.col.addCyl(x, z, 3.9, y, y + 30, 'tower');
    const beamMat = new THREE.MeshBasicMaterial({ color: '#fff3c0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const beam = new THREE.Mesh(new THREE.ConeGeometry(14, 220, 16, 1, true).translate(0, -110, 0).rotateZ(Math.PI / 2), beamMat);
    const pivot = new THREE.Group(); pivot.position.set(x, y + 28.5, z); pivot.add(beam); this.w.scene.add(pivot);
    this.animated.push({ update: (dt, t, night) => { pivot.rotation.y = t * 0.9; beamMat.opacity = night * 0.16; } });
  }

  // ------------------------------------------------------------------ hand-made areas
  areas() {
    const rng = new Rng(99), c = this.city;
    const kitEstate = { colors: ['#f6f1e6', '#efe3cf', '#f3ece2', '#e9efe9'], facade: 'villa', roof: 'hip', fill: 'scatter', h: [7, 12] };
    // Palisades estates along Palisades Drive and the Solara Club grounds
    const pd = this.w.roads.edges.filter(e => e.name === 'Palisades Drive' || e.name === "Widow's Overlook Road");
    for (const e of pd) for (let s = 40; s < e.len - 30; s += rng.range(70, 110)) {
      const p = this.w.roads.pointOnEdge(e, s);
      for (const side of [-1, 1]) {
        if (rng.next() < 0.25) continue;
        const off = e.halfW + rng.range(28, 44), x = p.x - p.dz * off * side, z = p.z + p.dx * off * side;
        const rec = c.addBuilding(x, z, rng.range(11, 17), rng.range(9, 13), p.ang, rng.range(7, 11), kitEstate, rng, { id: 'dist.palisades_drive', kit: 'estate', rect: [0, 0, 1, 1] }, { store: false, margin: 4 });
        if (rec) {
          c.pool(x - p.dz * side * 20, z + p.dx * side * 20, 6, 3, rng);
          c.hedge(x + p.dz * side * 22, z - p.dx * side * 22, 14);
          c.tree('royal_palm', x + p.dx * 16, z + p.dz * 16, rng); c.tree('royal_palm', x - p.dx * 16, z - p.dz * 16, rng);
          c.doors.push({ x: x + p.dz * side * 14, z: z - p.dx * side * 14, y: rec.base, nx: 0, nz: 1, zone: 'dist.palisades_drive' });
        }
      }
    }
    // The Solara Club clubhouse
    const club = POIS.find(p => p.id === 'story.solara_club');
    if (club) {
      const y = this.h(club.x, club.z);
      this.box('lm', club.x, club.z + 26, y - 1, y + 9, 34, 14, 0, '#f6f1e6');
      this.g('lm', G.box(72, 0.5, 32), mtx(club.x, y + 9, club.z + 26), '#c9b48e');
      for (let i = -30; i <= 30; i += 6) this.g('lm', G.cyl(0.5, 0.5, 9, 10), mtx(club.x + i, y, club.z + 11), '#ffffff');
    }
    // Heron Private Cay villas
    for (const [x, z] of [[3480, -1860], [3620, -1760], [3560, -1930]]) c.addBuilding(x, z, 16, 11, 0.3, 9, kitEstate, rng, { id: 'dist.private_cay', kit: 'estate', rect: [0, 0, 1, 1] }, { store: false, margin: 1 });
    // Cattail Stilt Town: houses on piles over the lagoon
    for (let i = 0; i < 26; i++) {
      const x = -4120 + (i % 7) * 70 + rng.range(-10, 10), z = -260 + Math.floor(i / 7) * 95 + rng.range(-10, 10);
      const y = 1.6;
      for (const [dx, dz] of [[-3, -3], [3, -3], [3, 3], [-3, 3]]) this.g('lm', G.cyl(0.18, 0.2, y + 3, 6), mtx(x + dx, -2, z + dz), '#5a4636');
      this.box('lm', x, z, y, y + 3.2, 4, 4, 0, rng.pick(['#9fb7bd', '#d6c4a0', '#b9cfc0', '#c9a27a']));
      this.g('lm', G.cone(6, 2.2, 4), mtx(x, y + 3.2, z, Math.PI / 4), '#8a8f86');
    }
    // Reach visitor center
    const vx = -2760, vz = -880, vy = this.h(vx, vz);
    this.box('lm', vx, vz, vy - 1, vy + 6, 18, 10, 0, '#8a6a4c');
    this.g('lm', G.cone(24, 5, 4), mtx(vx, vy + 6, vz, Math.PI / 4, 1, 1, 0.62), '#4f6b35');
    // Old Hammock Camp and a research shack
    for (let i = 0; i < 6; i++) this.g('lm', G.cone(2.2, 2.4, 4), mtx(-2960 + i * 9, this.h(-2960 + i * 9, 600), 600 + (i % 2) * 7, Math.PI / 4), rng.pick(['#6b8a45', '#a5583f', '#e8a33a']));
    // Saffron Keys: Paloma Key town, Conch Cottages, Isla Fuego bars, Fort Saffron
    const kitKey = { colors: ['#fdf0cf', '#cfeee8', '#f7d9e0', '#ffffff', '#e2f0d8', '#f9e3cf'], facade: 'house', roof: 'hip', h: [4, 7] };
    const placeOnIsland = (cx, cz, rx, rz, n, kit, sizeR, zoneId) => {
      for (let i = 0; i < n; i++) {
        const a = rng.range(0, 6.28), r = Math.sqrt(rng.next()), x = cx + Math.cos(a) * rx * r, z = cz + Math.sin(a) * rz * r;
        c.addBuilding(x, z, rng.range(sizeR[0], sizeR[1]), rng.range(sizeR[0], sizeR[1]) * 0.8, rng.range(0, 3), rng.range(kit.h[0], kit.h[1]), kit, rng, { id: zoneId, kit: 'cottage', rect: [0, 0, 1, 1] }, { store: false, margin: 2 });
      }
    };
    placeOnIsland(2950, 4300, 520, 160, 46, kitKey, [4, 8], 'dist.paloma_key');
    placeOnIsland(1780, 4930, 300, 150, 34, kitKey, [3.5, 6], 'dist.conch_cottages');
    placeOnIsland(700, 5330, 330, 170, 16, { ...kitKey, colors: ['#ff8fa3', '#4fc3d0', '#f2c14e', '#7dff6a'] }, [5, 10], 'dist.isla_fuego');
    for (let i = 0; i < 14; i++) { const x = 560 + i * 22, z = 5160 + Math.sin(i) * 20; this.g('lm', G.cone(3, 3, 6), mtx(x, this.h(x, z) + 2.4, z), '#c8a46a'); this.g('lm', G.cyl(0.15, 0.15, 2.4, 5), mtx(x, this.h(x, z), z), '#7a5a3c'); }
    // Fort Saffron walls
    const fx = -480, fz = 5700, fy = this.h(fx, fz);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2, b = ((i + 1) / 5) * Math.PI * 2; const ax = fx + Math.cos(a) * 140, az = fz + Math.sin(a) * 110, bx = fx + Math.cos(b) * 140, bz = fz + Math.sin(b) * 110; const cx = (ax + bx) / 2, cz = (az + bz) / 2; this.box('lm', cx, cz, fy - 2, fy + 7, Math.hypot(bx - ax, bz - az) / 2, 2, Math.atan2(-(bz - az), bx - ax), '#b3a58a'); }
    // Outer Reef moored boats
    for (let i = 0; i < 14; i++) this.props.add('boat_moored', 3900 + rng.range(-200, 260), 0, 5200 + rng.range(-200, 300), rng.range(0, 6.28), 1, new THREE.Color(rng.pick(['#f4f1ea', '#e8e1cf', '#ffffff', '#cfe6ee'])));
    // Drydock sheds
    for (let i = 0; i < 3; i++) this.box('lm', -2300 + i * 60, 1700, 1.2, 14, 22, 16, 0, '#8c949a');
    // Chapel Cross: chapel and BBQ
    const ch = [2150, -3650], chy = this.h(ch[0], ch[1]);
    this.box('lm', ch[0] - 30, ch[1], chy - 1, chy + 7, 6, 11, 0, '#f4efe6');
    this.g('lm', G.cone(1.6, 7, 4), mtx(ch[0] - 30, chy + 7, ch[1] - 9, Math.PI / 4), '#f4efe6');
    this.box('lm', ch[0] + 10, ch[1], chy - 1, chy + 5, 10, 7, 0, '#8b3a2b');
    // Billboards along the Loop and the Expressway (invented ads)
    let bi = 0;
    for (const e of this.w.roads.edges) {
      if (e.kind !== 'highway' || e.elevated) continue;
      for (let s = 150; s < e.len - 100; s += 650) {
        const p = this.w.roads.pointOnEdge(e, s), off = e.halfW + 14;
        const x = p.x - p.dz * off, z = p.z + p.dx * off;
        if (!this.T.isLandCell(x, z) || c.roadClearance(x, z, 3) < 0) continue;
        c.billboard(x, this.h(x, z) + 7, z, p.ang + Math.PI / 2, bi++);
      }
    }
  }
}

function muralTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 432;
  const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, 432); sky.addColorStop(0, '#2b2d5a'); sky.addColorStop(0.55, '#d6427e'); sky.addColorStop(1, '#f29a3f');
  g.fillStyle = sky; g.fillRect(0, 0, 1024, 432);
  g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 10;
  for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(520, 230, 60 + k * 38, Math.PI * 0.1 + k * 0.4, Math.PI * 1.6 + k * 0.4); g.stroke(); }
  g.fillStyle = '#1d8a8a';
  for (let x = 0; x < 1024; x += 8) g.fillRect(x, 330 + Math.sin(x / 40) * 14, 8, 120);
  g.fillStyle = '#1b1a17';
  for (let i = 0; i < 9; i++) { const x = 60 + i * 110; g.fillRect(x, 260 - (i % 3) * 30, 50, 110 + (i % 3) * 30); }
  g.fillStyle = '#f4efe6'; g.font = '700 64px Georgia, serif'; g.textAlign = 'center';
  g.fillText('WE STAYED', 512, 90);
  g.font = 'italic 30px Georgia, serif'; g.fillText('River Street · three storms · two rezonings', 512, 136);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
