// Al Qudra Airport (data/world/layout.js AIRPORT): the desert runway gets a terminal, a control tower, three hangars,
// an apron with taxi lines, runway edge lights and planes parked on the apron and in the hangars. Every plane can be
// stolen: walk up, get in (F) and take off down the runway. Taking one sets off the airport alarm (an aircraft theft,
// two stars, and the radar keeps the police search on the plane for 40 seconds). A taken or wrecked plane is replaced once you are away from its stand, so the airport always has planes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AIRPORT, RUNWAY } from '../../data/world/layout.js';
import { textTexture } from './textures.js';

const C = new THREE.Color();
function part(list, geo, color, x, y, z, rx = 0, ry = 0, rz = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
  g.translate(x, y, z);
  C.set(color);
  const n = g.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = C.r; col[i * 3 + 1] = C.g; col[i * 3 + 2] = C.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.deleteAttribute('uv');
  list.push(g);
}
// a box standing on y (x, z its center)
const box = (list, w, h, d, color, x, y, z, ry = 0) => part(list, new THREE.BoxGeometry(w, h, d), color, x, y + h / 2, z, 0, ry);

export class Airport {
  constructor(game) {
    this.g = game;
    const W = game.world, A = AIRPORT, col = W.colliders;
    const solid = [], glass = [], glow = [];
    const gy = (x, z) => W.terrain.height(x, z);
    const wall = (x, z, hx, hz, y0, y1, tag = 'building') => col.addBox(x, z, hx, hz, 0, y0, y1, tag, { walkableTop: true });

    // apron: concrete with yellow taxi lines to the runway and a stand mark under each parked plane
    const [ax0, az0, ax1, az1] = A.apron, ay = gy((ax0 + ax1) / 2, (az0 + az1) / 2);
    box(solid, ax1 - ax0, 0.12, az1 - az0, '#8f8d87', (ax0 + ax1) / 2, ay - 0.04, (az0 + az1) / 2);
    box(solid, ax1 - ax0 - 20, 0.02, 0.5, '#e8b730', (ax0 + ax1) / 2, ay + 0.09, az1 - 14);
    for (const p of A.planes) if (p.z > az0 + 20) {
      box(solid, 0.5, 0.02, az1 - 14 - p.z, '#e8b730', p.x, ay + 0.09, (p.z + az1 - 14) / 2);
      box(solid, 9, 0.02, 0.5, '#f4efe6', p.x, ay + 0.09, p.z - 6);
    }
    // the terminal: a long low hall with a glass front to the runway, a flat roof with a deep canopy and a sign
    const T = A.terminal, ty = gy(T.x, T.z);
    box(solid, T.w, T.h, T.d, '#e9e6df', T.x, ty - 1, T.z);
    box(glass, T.w - 8, T.h - 5, 0.4, '#5f86a0', T.x, ty + 1, T.z + T.d / 2 + 0.1);
    box(solid, T.w + 6, 0.9, T.d + 14, '#d8d4cb', T.x, ty + T.h - 1.2, T.z + 5);
    for (let x = T.x - T.w / 2 + 6; x <= T.x + T.w / 2 - 6; x += 12) box(solid, 0.6, T.h - 1.4, 0.6, '#c9c4b8', x, ty, T.z + T.d / 2 + 6.4);
    box(glow, T.w - 10, 0.25, 0.25, '#ffe6a8', T.x, ty + T.h - 1.45, T.z + T.d / 2 + 10);
    box(solid, 40, 3, 22, '#cfcac0', T.x + 40, ty + T.h - 1, T.z - 4); // rooftop plant room
    wall(T.x, T.z, T.w / 2, T.d / 2, ty - 1, ty + T.h);
    // the control tower: a shaft, a wider cab with glass all round and a roof with an antenna
    const R = A.tower, ry = gy(R.x, R.z);
    part(solid, new THREE.CylinderGeometry(2.6, 3.4, 30, 12), '#e9e6df', R.x, ry + 15, R.z);
    part(solid, new THREE.CylinderGeometry(6.2, 4.4, 2, 12), '#d8d4cb', R.x, ry + 31, R.z);
    part(glass, new THREE.CylinderGeometry(6.4, 5.6, 4, 12), '#4f7f9a', R.x, ry + 34, R.z);
    part(solid, new THREE.CylinderGeometry(7, 7, 0.8, 12), '#d8d4cb', R.x, ry + 36.4, R.z);
    part(solid, new THREE.CylinderGeometry(0.12, 0.12, 8, 6), '#4a4f55', R.x, ry + 40.8, R.z);
    part(glow, new THREE.SphereGeometry(0.35, 8, 6), '#ff4a3a', R.x, ry + 45, R.z);
    col.addCyl(R.x, R.z, 3.4, ry, ry + 37, 'building');
    // hangars: back and side walls, an arched roof, open to the apron (the planes inside can taxi straight out)
    for (const H of A.hangars) {
      const hy = gy(H.x, H.z), hw = H.w / 2, hd = H.d / 2, wallH = 9, rise = 9, back = H.z - hd;
      box(solid, H.w, wallH, 0.6, '#b8bec2', H.x, hy - 0.5, back);
      for (const sx of [-1, 1]) box(solid, 0.6, wallH, H.d, '#b8bec2', H.x + sx * hw, hy - 0.5, H.z);
      const segs = 10;
      for (let i = 0; i < segs; i++) {
        const a0 = Math.PI * i / segs, a1 = Math.PI * (i + 1) / segs;
        const x0 = H.x + Math.cos(a0) * hw, y0 = hy + wallH - 0.5 + Math.sin(a0) * rise, x1 = H.x + Math.cos(a1) * hw, y1 = hy + wallH - 0.5 + Math.sin(a1) * rise;
        const len = Math.hypot(x1 - x0, y1 - y0);
        part(solid, new THREE.BoxGeometry(len + 0.1, 0.35, H.d + 1), i % 2 ? '#c9cfd2' : '#bfc5c8', (x0 + x1) / 2, (y0 + y1) / 2, H.z, 0, 0, Math.atan2(y1 - y0, x1 - x0));
      }
      // the gable over the door and a number
      box(solid, H.w, 1.2, 0.5, '#8a9196', H.x, hy + wallH - 1.1, H.z + hd);
      box(glow, H.w - 6, 0.2, 0.2, '#fff3d0', H.x, hy + wallH - 1.5, H.z + hd - 1);
      wall(H.x, back, hw, 0.4, hy - 0.5, hy + wallH + rise);
      for (const sx of [-1, 1]) wall(H.x + sx * hw, H.z, 0.4, hd, hy - 0.5, hy + wallH + rise);
    }
    // runway edge lights, threshold bars and apron flood lights
    for (let x = RUNWAY.x0; x <= RUNWAY.x1; x += 50) for (const s of [-1, 1]) box(glow, 0.5, 0.3, 0.5, '#ffe6a8', x, gy(x, RUNWAY.z + s * 25) + 0.05, RUNWAY.z + s * 25);
    for (const [x, c] of [[RUNWAY.x0 - 4, '#7cf28a'], [RUNWAY.x1 + 4, '#ff4a3a']]) for (let z = -20; z <= 20; z += 4) box(glow, 0.5, 0.3, 0.5, c, x, gy(x, RUNWAY.z + z) + 0.05, RUNWAY.z + z);
    for (let x = ax0 + 40; x < ax1; x += 140) {
      const py = gy(x, az0 + 6);
      part(solid, new THREE.CylinderGeometry(0.25, 0.35, 18, 8), '#7a8085', x, py + 9, az0 + 6);
      box(solid, 3.2, 0.6, 1.2, '#4a4f55', x, py + 18, az0 + 6.6);
      box(glow, 2.8, 0.15, 0.9, '#fff3d0', x, py + 17.9, az0 + 6.8);
      col.addCyl(x, az0 + 6, 0.4, py, py + 18, 'pole');
    }
    const mats = [
      [solid, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })],
      [glass, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.1, metalness: 0.5 })],
      [glow, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })],
    ];
    this.meshes = [];
    for (const [list, mat] of mats) {
      const mesh = new THREE.Mesh(mergeGeometries(list), mat); list.forEach(p => p.dispose());
      mesh.castShadow = mat.type !== 'MeshBasicMaterial'; mesh.receiveShadow = true;
      game.scene.add(mesh); this.meshes.push(mesh);
    }
    // the name over the canopy, both sides
    const tex = textTexture('AL QUDRA AIRPORT', { w: 1024, h: 128, bg: '#1b2a3a', fg: '#f4efe6', font: '700 70px Georgia, serif' });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(56, 7), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    sign.position.set(T.x, ty + T.h + 3.2, T.z + T.d / 2 + 2); game.scene.add(sign);
    box(this.signPost = [], 58, 7.6, 0.6, '#1b2a3a', T.x, ty + T.h - 0.6, T.z + T.d / 2 + 1.6);
    const back = new THREE.Mesh(mergeGeometries(this.signPost), mats[0][1]); game.scene.add(back);

    this.slots = A.planes.map(p => ({ ...p, v: null }));
    this.strays = new Set(); // stolen planes left somewhere: cleaned up once far away
    this.t = 0;
    game.events.on('vehicle:entered', ({ c, v, seat }) => {
      if (!c.isPlayer || seat !== 0 || !v.airportSlot) return;
      const s = v.airportSlot; v.airportSlot = null; s.v = null; this.strays.add(v); this.radar = { v, t: 40 };
      game.hud.toast(`You stole the ${v.spec.name}. The alarm is ringing and radar tracks you for 40 s. Shift: throttle · W/S: climb/dive · A/D: bank · Ctrl: brake`, 6500);
    });
  }
  near(x, z, r) { return Math.hypot(x - AIRPORT.x, z - AIRPORT.z) < r; }
  update(dt) {
    const g = this.g, W = g.wanted;
    // airport radar follows the stolen plane for 40 s: the police search zone stays on you while it does
    if (this.radar) {
      const R = this.radar; R.t -= dt;
      if (R.t <= 0 || R.v.removed || g.player.char.vehicle !== R.v || !W.level) this.radar = null;
      else if (W.zone) { W.zone.x = R.v.pos.x; W.zone.z = R.v.pos.z; W.evadeT = 0; }
    }
    this.t -= dt; if (this.t > 0) return; this.t = 1;
    const p = g.player.char.pos, d = Math.hypot(p.x - AIRPORT.x, p.z - AIRPORT.z);
    for (const s of this.slots) {
      const v = s.v;
      if (v && (v.removed || v.destroyed || Math.hypot(v.pos.x - s.x, v.pos.z - s.z) > 30)) { s.v = null; if (!v.removed) { v.airportSlot = null; this.strays.add(v); } }
      if (d < 1100 && !s.v && (!s.seen || Math.hypot(p.x - s.x, p.z - s.z) > 160)) {
        s.seen = true;
        s.v = g.vehicles.spawn(s.spec, s.x, s.z, 0, { parked: true, locked: false, paint: s.paint });
        s.v.airportSlot = s;
      } else if (d > 1600 && s.v && !s.v.driver) { g.vehicles.remove(s.v); s.v = null; s.seen = false; }
    }
    for (const v of this.strays) {
      if (v.removed) { this.strays.delete(v); continue; }
      if (v.driver || v.passengers.length || v.owner === 'player' || v.mission) continue;
      if (Math.hypot(p.x - v.pos.x, p.z - v.pos.z) > 1500) { g.vehicles.remove(v); this.strays.delete(v); }
    }
  }
}
