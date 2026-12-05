// Building interiors: a door on the street face of every building (src/world/dubai_city.js makeDoors) leads into a
// hotel lobby, a restaurant full of people eating, or someone's home. Rooms are built when you walk in and thrown
// away when you leave; the same door always opens onto the same room (seeded by the door). Rooms stand far out over
// the Gulf (SITE), out of sight of the city.
//
// The Burj Khalifa is different: its floors are built inside the real tower, at their real heights: the lobby with a
// pool of brass cymbals, the At.mosphere restaurant on level 122 (442 m), At the Top on level 124 (452 m) and At the
// Top SKY on level 148 (555 m). While you are on an upper floor the tower's shell is not drawn at that floor (CUT in
// dubai_city.js), so the floor-to-ceiling glass looks out over the real city below.
import * as THREE from 'three';
import { Character } from '../actors/character.js';
import { randomLook } from '../actors/human_model.js';
import { userLook, USER_PEOPLE } from '../actors/user_humans.js';
import { Rng } from '../core/rng.js';
import { GROUND_Y } from '../../data/world/layout.js';
import { HOTEL_NAMES, RESTAURANTS, HOME_OWNERS, HOME_LINES, BURJ, BURJ_FLOORS } from '../../data/world/interiors_data.js';
import { CUT } from './dubai_city.js';

const SITE = { x: -12350, z: -5050, y: 320 };
const AREA = 100, DOOR_DRAW = 250, DOOR_MAX = 3000;
const HOTEL_PRICE = 120;
const hash = n => { let h = (n + 0x9e3779b9) >>> 0; h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; };

// ------------------------------------------------------------------ textures (drawn once on canvases)
let TEX = null;
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}
function textures() {
  if (TEX) return TEX;
  const rnd = new Rng(7);
  TEX = {
    marble: canvasTex(256, 256, (x, w, h) => { // 2 x 2 cream tiles with grey veins
      x.fillStyle = '#ece6da'; x.fillRect(0, 0, w, h);
      x.strokeStyle = 'rgba(120,115,105,0.25)'; x.lineWidth = 1.2;
      for (let i = 0; i < 14; i++) { x.beginPath(); let px = rnd.next() * w, py = rnd.next() * h; x.moveTo(px, py); for (let k = 0; k < 6; k++) { px += rnd.range(-30, 30); py += rnd.range(-30, 30); x.lineTo(px, py); } x.stroke(); }
      x.strokeStyle = 'rgba(90,80,70,0.35)'; x.lineWidth = 2; x.strokeRect(0, 0, w / 2, h / 2); x.strokeRect(w / 2, h / 2, w / 2, h / 2); x.strokeRect(0, 0, w, h);
    }),
    wood: canvasTex(256, 256, (x, w, h) => { // planks
      for (let i = 0; i < 8; i++) { const l = 0.85 + rnd.next() * 0.3; x.fillStyle = `rgb(${Math.round(150 * l)},${Math.round(104 * l)},${Math.round(66 * l)})`; x.fillRect(0, i * 32, w, 32);
        x.fillStyle = 'rgba(40,25,15,0.5)'; x.fillRect(0, i * 32, w, 2); x.fillRect(Math.round(rnd.next() * w), i * 32, 2, 32);
        x.strokeStyle = 'rgba(60,35,20,0.15)'; for (let k = 0; k < 5; k++) { x.beginPath(); x.moveTo(0, i * 32 + 6 + k * 5); x.bezierCurveTo(w / 3, i * 32 + rnd.range(0, 30), w * 2 / 3, i * 32 + rnd.range(0, 30), w, i * 32 + 6 + k * 5); x.stroke(); } }
    }),
    tile: canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#d9d4ca'; x.fillRect(0, 0, w, h); x.fillStyle = '#c4bdb0'; x.fillRect(0, 0, w / 2, h / 2); x.fillRect(w / 2, h / 2, w / 2, h / 2); x.strokeStyle = '#9b958a'; x.strokeRect(0, 0, w, h); }),
    // the Burj lobby: pale stone with a dark diamond inlay
    inlay: canvasTex(512, 512, (x, w, h) => {
      x.fillStyle = '#e6ded0'; x.fillRect(0, 0, w, h);
      x.strokeStyle = 'rgba(140,130,115,0.18)'; for (let i = 0; i < 30; i++) { x.beginPath(); x.moveTo(rnd.next() * w, rnd.next() * h); x.lineTo(rnd.next() * w, rnd.next() * h); x.stroke(); }
      x.fillStyle = '#3b3530'; x.beginPath(); x.moveTo(w / 2, h * 0.3); x.lineTo(w * 0.7, h / 2); x.lineTo(w / 2, h * 0.7); x.lineTo(w * 0.3, h / 2); x.closePath(); x.fill();
      x.fillStyle = '#b8964f'; x.beginPath(); x.moveTo(w / 2, h * 0.4); x.lineTo(w * 0.6, h / 2); x.lineTo(w / 2, h * 0.6); x.lineTo(w * 0.4, h / 2); x.closePath(); x.fill();
      x.strokeStyle = '#8f8676'; x.lineWidth = 3; x.strokeRect(0, 0, w, h);
    }),
    darkStone: canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#26282c'; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(200,200,210,0.035)'; for (let i = 0; i < 18; i++) { x.beginPath(); x.moveTo(rnd.next() * w, rnd.next() * h); x.lineTo(rnd.next() * w, rnd.next() * h); x.stroke(); } x.strokeStyle = 'rgba(0,0,0,0.5)'; x.lineWidth = 2; x.strokeRect(0, 0, w, h); }),
    carpet: canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#7a2e2a'; x.fillRect(0, 0, w, h); x.strokeStyle = '#c49a4a'; x.lineWidth = 3; x.strokeRect(10, 10, w - 20, h - 20); x.beginPath(); x.arc(w / 2, h / 2, 26, 0, 7); x.stroke(); }),
  };
  return TEX;
}
function textTex(lines, o = {}) {
  const w = o.w || 1024, h = o.h || 256;
  return canvasTex(w, h, (x) => {
    x.fillStyle = o.bg || '#1b1a17'; x.fillRect(0, 0, w, h);
    if (o.border) { x.strokeStyle = o.border; x.lineWidth = 8; x.strokeRect(10, 10, w - 20, h - 20); }
    x.fillStyle = o.fg || '#f2c14e'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const L = Array.isArray(lines) ? lines : [lines], size = o.size || Math.min(110, (h * 0.7) / L.length);
    L.forEach((s, i) => { x.font = `${i === 0 ? 'bold ' : ''}${i === 0 ? size : size * 0.6}px ${o.font || 'Georgia, serif'}`; x.fillText(s, w / 2, h / 2 + (i - (L.length - 1) / 2) * size * 1.05, w - 40); });
  });
}
// the Burj Khalifa as a gold line drawing on dark stone (the lobby's feature wall)
function burjArtTex() {
  return canvasTex(512, 1024, (x, w, h) => {
    x.fillStyle = '#1e1d1b'; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#c9a44f'; x.lineWidth = 3;
    const base = h - 60, top = 40, cx = w / 2;
    const tiers = 12;
    x.beginPath(); x.moveTo(cx, top); x.lineTo(cx, top + 120);
    for (let i = 0; i <= tiers; i++) { const y = top + 120 + (base - top - 120) * (i / tiers), half = 14 + 150 * Math.pow(i / tiers, 1.3); x.lineTo(cx + half, y); if (i < tiers) x.lineTo(cx + half * 0.85, y); }
    x.lineTo(cx - 164, base);
    for (let i = tiers; i >= 0; i--) { const y = top + 120 + (base - top - 120) * (i / tiers), half = 14 + 150 * Math.pow(i / tiers, 1.3); x.lineTo(cx - half * 0.85, y); x.lineTo(cx - half, y); }
    x.closePath(); x.stroke();
    x.globalAlpha = 0.35; for (let i = 0; i < 60; i++) { const y = top + 130 + i * ((base - top - 130) / 60); x.beginPath(); x.moveTo(cx - 3, y); x.lineTo(cx + 3, y); x.stroke(); } x.globalAlpha = 1;
    x.fillStyle = '#c9a44f'; x.font = 'bold 34px Georgia, serif'; x.textAlign = 'center'; x.fillText('BURJ KHALIFA', cx, base + 38);
    x.font = '20px Georgia, serif'; x.fillText('828 m · 163 floors', cx, base - 14);
  });
}

// ------------------------------------------------------------------ a room under construction
class Kit {
  constructor(ix, o) {
    this.ix = ix; this.g = ix.g; this.o = o; this.group = new THREE.Group(); this.group.position.set(o.x, o.y, o.z);
    this.cols = []; this.npcs = []; this.geos = []; this.texs = []; this.mats = []; this.items = []; this.updates = []; this.spawn = null;
    ix.g.scene.add(this.group);
  }
  mat(color, o = {}) { return this.ix.mat(color, o); }
  own(m) { this.mats.push(m); return m; }
  tex(t) { this.texs.push(t); return t; }
  mesh(geo, mat, x, y, z, ry = 0, parent = this.group) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = true; parent.add(m); this.geos.push(geo); return m; }
  sub(x, z, ry) { const s = new THREE.Group(); s.position.set(x, 0, z); s.rotation.y = ry; this.group.add(s); return s; }
  // world <- local (a sub-group at x, z turned by ry; a, b in the sub-group's frame)
  at(x, z, ry, a, b) { const c = Math.cos(ry), s = Math.sin(ry); return { x: x + a * c + b * s, z: z - a * s + b * c }; }
  col(x, z, hx, hz, ang, y0, y1, walk) {
    const c = this.g.world.colliders.addBox(this.o.x + x, this.o.z + z, hx, hz, ang, this.o.y + y0, this.o.y + y1, 'wall', walk ? { walkableTop: true } : undefined);
    this.cols.push(c); return c;
  }
  // y is the bottom of the box; ry turns it (the collider follows)
  box(x, y, z, w, h, d, mat, o = {}) {
    const m = this.mesh(new THREE.BoxGeometry(w, h, d), mat, x, y + h / 2, z, o.ry || 0, o.parent);
    if (o.col) this.col(x, z, w / 2, d / 2, -(o.ry || 0), y, y + h);
    return m;
  }
  cyl(x, y, z, r, h, mat, o = {}) {
    const m = this.mesh(new THREE.CylinderGeometry(o.r2 ?? r, r, h, o.seg || 16), mat, x, y + h / 2, z, 0, o.parent);
    if (o.col) this.cols.push(this.g.world.colliders.addCyl(this.o.x + x, this.o.z + z, r, this.o.y + y, this.o.y + y + h, 'wall'));
    return m;
  }
  plane(x, y, z, w, h, mat, ry = 0, rx = 0) { const m = this.mesh(new THREE.PlaneGeometry(w, h), mat, x, y, z, ry); m.rotation.x = rx; return m; }
  floor(x0, z0, x1, z1, mat, tile = 2) {
    const w = x1 - x0, d = z1 - z0, geo = new THREE.PlaneGeometry(w, d), uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / tile, uv.getY(i) * d / tile);
    const m = this.mesh(geo, mat, (x0 + x1) / 2, 0.01, (z0 + z1) / 2); m.rotation.x = -Math.PI / 2;
    return m;
  }
  ground(x0, z0, x1, z1) { this.col((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, 0, -1, 0, true); }
  // the ceiling throws a shadow, so a room is lit by its own lamps rather than the sun
  ceiling(x0, z0, x1, z1, h, mat) { const m = this.mesh(new THREE.BoxGeometry(x1 - x0, 0.2, z1 - z0), mat, (x0 + x1) / 2, h + 0.1, (z0 + z1) / 2); m.castShadow = true; return m; }
  // a straight wall from (x0, z0) to (x1, z1); gaps: [[from, to]] along it (doorways, with a lintel above)
  wall(x0, z0, x1, z1, h, mat, gaps = [], t = 0.2, gapH = 2.4) {
    const len = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / len, uz = (z1 - z0) / len, ry = -Math.atan2(uz, ux);
    const parts = []; let s = 0;
    for (const [a, b] of [...gaps].sort((p, q) => p[0] - q[0])) { if (a > s) parts.push([s, a, 0, h]); if (h > gapH) parts.push([a, b, gapH, h, true]); s = b; }
    if (s < len) parts.push([s, len, 0, h]);
    for (const [a, b, y0, y1, lintel] of parts) {
      const m = (a + b) / 2, cx = x0 + ux * m, cz = z0 + uz * m;
      this.mesh(new THREE.BoxGeometry(b - a, y1 - y0, t), mat, cx, (y0 + y1) / 2, cz, ry);
      if (!lintel) this.col(cx, cz, (b - a) / 2, t / 2 + 0.05, -ry, y0, y1);
    }
  }
  sign(lines, x, y, z, w, h, ry = 0, o = {}) {
    const t = this.tex(textTex(lines, { w: 1024, h: Math.round(1024 * h / w), ...o }));
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    const m = this.own(new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: o.glow ?? 0.35, roughness: 0.6 }));
    return this.plane(x, y, z, w, h, m, ry);
  }
  npc(x, z, yaw, o = {}) {
    const g = this.g, look = o.look || randomLook(o.rng || new Rng(hash(Math.round(x * 13 + z * 7))));
    const n = new Character(g, { kind: 'npc', faction: 'civ', look, x: this.o.x + x, z: this.o.z + z, y: this.o.y + (o.y || 0) });
    n.name = o.name || look.name || 'Guest'; n.behavior = 'idle'; n.protected = true; n.yaw = n.prevYaw = yaw;
    if (o.sit) { n.sitY = o.sit; n.frozen = true; }
    if (o.still) n.frozen = true;
    g.characters.add(n); this.npcs.push(n);
    return n;
  }
  item(x, z, label, action, o = {}) { const it = this.g.interact.add({ x: this.o.x + x, z: this.o.z + z, y: this.o.y + (o.y || 0), r: o.r || 2.4, label, action, priority: o.priority ?? 3, hold: o.hold || 0 }); this.items.push(it); return it; }
  light(x, y, z, k = 1) { this.ix.light(this.o.x + x, this.o.y + y, this.o.z + z, k); }
  dispose() {
    const g = this.g;
    g.scene.remove(this.group);
    for (const geo of this.geos) geo.dispose();
    for (const t of this.texs) t.dispose();
    for (const m of this.mats) m.dispose();
    for (const c of this.cols) g.world.colliders.erase(c);
    for (const n of this.npcs) if (!n.disposed) g.characters.remove(n);
    for (const it of this.items) g.interact.remove(it);
    this.ix.light(0, -1000, 0, 0);
  }
}

// furniture (local frames: a piece faces +z before it is turned by ry)
function sofa(k, x, z, ry, mat, len = 2.4) {
  const s = k.sub(x, z, ry);
  k.box(0, 0.12, 0.05, len, 0.32, 0.85, mat, { parent: s }); k.box(0, 0.12, -0.36, len, 0.85, 0.2, mat, { parent: s });
  k.box(-len / 2, 0.12, 0.02, 0.18, 0.55, 0.9, mat, { parent: s }); k.box(len / 2, 0.12, 0.02, 0.18, 0.55, 0.9, mat, { parent: s });
  k.box(0, 0, 0.02, len, 0.12, 0.85, k.mat('#2a2522'), { parent: s });
  k.col(x, z, len / 2 + 0.1, 0.46, -ry, 0, 0.9);
  return [-len / 3, 0, len / 3].map(a => ({ ...k.at(x, z, ry, a, 0.12), yaw: ry }));
}
function chair(k, x, z, ry, mat) {
  const s = k.sub(x, z, ry);
  k.box(0, 0.42, 0, 0.46, 0.06, 0.46, mat, { parent: s }); k.box(0, 0.45, -0.21, 0.46, 0.5, 0.05, mat, { parent: s });
  for (const [a, b] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) k.box(a, 0, b, 0.04, 0.42, 0.04, k.mat('#2a2522'), { parent: s });
}
function roundTable(k, x, z, r, cloth, legMat) {
  k.cyl(x, 0, z, 0.06, 0.72, legMat); k.cyl(x, 0, z, 0.3, 0.03, legMat, { r2: 0.3 });
  k.cyl(x, 0.72, z, r, 0.04, cloth, { col: false, seg: 24 });
  k.cols.push(k.g.world.colliders.addCyl(k.o.x + x, k.o.z + z, r * 0.9, k.o.y, k.o.y + 0.76, 'wall'));
}
function plant(k, x, z, s = 1) {
  k.cyl(x, 0, z, 0.32 * s, 0.55 * s, k.mat('#8a6f4e'), { r2: 0.38 * s, col: true });
  const leaf = k.mat('#3f7a3a');
  for (let i = 0; i < 5; i++) { const m = k.mesh(new THREE.ConeGeometry(0.22 * s, 1.1 * s, 6), leaf, x + Math.sin(i * 1.3) * 0.15 * s, 0.55 * s + 0.5 * s, z + Math.cos(i * 1.3) * 0.15 * s); m.rotation.z = Math.sin(i * 2.1) * 0.35; m.rotation.x = Math.cos(i * 2.1) * 0.35; }
}
function chandelier(k, x, y, z, r = 1.2) {
  const glow = k.mat('#fff3d6', { e: 1.6 }), gold = k.mat('#caa24c', { metal: 0.9, rough: 0.3 });
  k.cyl(x, y, z, 0.03, 1.2, gold);
  const ring = k.mesh(new THREE.TorusGeometry(r, 0.05, 6, 32), gold, x, y, z); ring.rotation.x = Math.PI / 2;
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; k.mesh(new THREE.SphereGeometry(0.11, 8, 6), glow, x + Math.cos(a) * r, y - 0.12, z + Math.sin(a) * r); }
  k.mesh(new THREE.SphereGeometry(0.25, 10, 8), glow, x, y - 0.3, z);
}
function exitDoor(k, x, z, w, h, ry = 0) {
  const glass = k.mat('#7fa6bd', { glass: 0.45 }), frame = k.mat('#2b2f36', { metal: 0.6 });
  const s = k.sub(x, z, ry);
  k.box(0, 0, 0.12, w + 0.3, h + 0.15, 0.12, frame, { parent: s });
  k.box(-w / 4, 0, 0.05, w / 2 - 0.06, h, 0.06, glass, { parent: s }); k.box(w / 4, 0, 0.05, w / 2 - 0.06, h, 0.06, glass, { parent: s });
  k.col(x, z, w / 2 + 0.1, 0.15, -ry, 0, h); // closed: you leave with the prompt, and the camera stays inside
  k.sign('EXIT', 0, h + 0.4, 0, 0.9, 0.28, ry, { bg: '#0d4d2a', fg: '#e8ffe8', font: 'Arial, sans-serif', glow: 0.9 }).position.set(x - Math.sin(ry) * 0.2, h + 0.4, z - Math.cos(ry) * 0.2);
}

// ------------------------------------------------------------------ the system
export class Interiors {
  constructor(game) {
    const g = this.g = game, W = g.world;
    this.inside = null; this._mats = new Map(); this.tickets = {};
    // every building gets a door: buildings are bucketed in 100 m areas and an area's doors are worked out the first
    // time you come near it
    this.info = new Map(); this.areas = new Map(); this.burjDoorList = [];
    (W.city?.boxes || []).forEach((b, i) => { if (Math.hypot(b.x - BURJ.x, b.z - BURJ.z) > 75) this.area(Math.floor(b.x / AREA), Math.floor(b.z / AREA), true).boxes.push(i); });
    // the Burj Khalifa's own entrance on the plaza
    // (on the south face of the tower's podium: found with a ray, so it sits flush whatever the model's exact size)
    const hit = W.colliders.raycast(BURJ.door.x, GROUND_Y + 3, BURJ.door.z + 60, 0, 0, -1, 120, c => c.tag === 'building' && !c.data?.plaza);
    const dz = hit ? BURJ.door.z + 60 - hit.t + 1.6 : BURJ.door.z;
    this.burjDoor = { x: BURJ.door.x, z: dz, y: W.groundAt(BURJ.door.x, dz, GROUND_Y + 6).y, nx: 0, nz: 1, burj: true };
    // the tower and its podium stop colliding while you are inside (the floors are built within them)
    this.burjBoxes = W.colliders.query(BURJ.x, BURJ.z, 4, []).filter(c => !c.data?.plaza && c.y1 > 15 && Math.hypot(c.x - BURJ.x, c.z - BURJ.z) < 30);
    // two lights that follow you inside (always in the scene, so no shader rebuilds)
    this.lights = [new THREE.PointLight('#ffe7c4', 0, 26, 1.2), new THREE.PointLight('#ffe7c4', 0, 26, 1.2)];
    for (const l of this.lights) { l.position.set(0, -1000, 0); g.scene.add(l); }
    this._li = 0;
    this.initDoorMeshes(g.scene);
    this.buildBurjEntrance();
    // the nearest door becomes a prompt
    this._door = { x: 0, z: 0, r: 2.6, priority: 1, label: '', action: null };
    g.interact.provider(char => {
      if (this.inside || char.vehicle || char !== g.player.char) return null;
      const d = this.nearestDoor(char.pos.x, char.pos.z, 2.6); if (!d) return null;
      const it = this._door; it.x = d.x; it.z = d.z; it.label = d.burj ? 'Enter the Burj Khalifa' : this.prompt(this.doorInfo(d)); it.action = () => this.enter(d);
      return [it];
    });
    // the HUD shows the room's name; weapons stay holstered indoors; saves put you back on the street
    const placeName = W.placeName.bind(W);
    W.placeName = (x, z) => this.inside && Math.hypot(x - this.inside.ox, z - this.inside.oz) < 250 ? this.inside.name : placeName(x, z);
    const safe = g.safeZone;
    g.safeZone = (x, z) => !!this.inside || (safe ? safe(x, z) : false);
  }
  area(i, j, make) { const k = i + ',' + j; let a = this.areas.get(k); if (!a && make) this.areas.set(k, (a = { i, j, boxes: [], doors: null })); return a; }
  // the doors of one 100 m area: one per building, on the face that looks at the nearest road (or, away from
  // roads, its longest face), skipping faces wedged against a neighbor
  doorsIn(i, j) {
    const a = this.area(i, j); if (!a) return [];
    if (a.doors) return a.doors;
    const W = this.g.world, boxes = W.city.boxes; a.doors = [];
    for (const bi of a.boxes) {
      const b = boxes[bi], c = Math.cos(b.ang), sn = Math.sin(b.ang);
      const faces = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      const n = W.roads.nearestEdge(b.x, b.z, 140);
      const score = ([fx, fz]) => {
        if (n) { const dx = n.x - b.x, dz = n.z - b.z, lx = dx * c + dz * sn, lz = -dx * sn + dz * c; return fx * lx / b.hx + fz * lz / b.hz; }
        return fx ? b.hz : b.hx; // the longer face first
      };
      faces.sort((p, q) => score(q) - score(p));
      for (const [fx, fz] of faces) {
        const ox = fx * (b.hx + 1.2), oz = fz * (b.hz + 1.2);
        const x = b.x + ox * c - oz * sn, z = b.z + ox * sn + oz * c, nx = fx * c - fz * sn, nz = fx * sn + fz * c;
        const y = W.groundAt(x, z, GROUND_Y + 4).y;
        if (y > GROUND_Y + 3 || W.colliders.resolveCircle({ x, y, z }, 0.5, 1.7)) continue;
        a.doors.push({ x, z, y, nx, nz, h: b.h, id: bi });
        break;
      }
    }
    return a.doors;
  }
  nearestDoor(x, z, r) {
    let best = null, bd = r;
    if (Math.hypot(this.burjDoor.x - x, this.burjDoor.z - z) < bd) { bd = Math.hypot(this.burjDoor.x - x, this.burjDoor.z - z); best = this.burjDoor; }
    const i0 = Math.floor(x / AREA), j0 = Math.floor(z / AREA);
    for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) for (const d of this.doorsIn(i, j)) {
      if (d.burj) continue;
      const dd = Math.hypot(d.x - x, d.z - z); if (dd < bd) { bd = dd; best = d; }
    }
    return best;
  }
  doorInfo(d) {
    const id = d.id;
    if (this.info.has(id)) return this.info.get(id);
    const rng = new Rng(hash(id * 7919 + 17)), r = rng.next(), tall = (d.h || 10) > 60;
    const type = tall ? (r < 0.45 ? 'hotel' : r < 0.7 ? 'restaurant' : 'house') : (r < 0.2 ? 'hotel' : r < 0.5 ? 'restaurant' : 'house');
    const info = { type, seed: hash(id * 31 + 5), tall };
    if (type === 'hotel') info.name = rng.pick(HOTEL_NAMES);
    else if (type === 'restaurant') { info.rest = rng.pick(RESTAURANTS); info.name = info.rest.name; }
    else { info.owner = rng.pick(HOME_OWNERS); info.name = tall ? `${info.owner}'s apartment` : `${info.owner}'s house`; }
    this.info.set(id, info);
    return info;
  }
  prompt(info) { return info.type === 'hotel' ? `Enter ${info.name} (hotel)` : info.type === 'restaurant' ? `Enter ${info.name} (restaurant)` : `Enter ${info.name}`; }
  mat(color, o = {}) {
    const key = [color, o.e || 0, o.metal || 0, o.rough ?? 0.8, o.glass || 0, o.map || '', o.side || 0].join('|');
    let m = this._mats.get(key);
    if (!m) {
      const map = o.map ? textures()[o.map] : null;
      m = new THREE.MeshStandardMaterial({ color, map, metalness: o.metal || 0, roughness: o.rough ?? 0.8, side: o.side ? THREE.DoubleSide : THREE.FrontSide });
      if (o.glass) { m.transparent = true; m.opacity = o.glass; m.depthWrite = false; m.roughness = 0.05; m.metalness = 0.2; m.side = THREE.DoubleSide; }
      // a little self-light so rooms read at night; emissive things (lamps, screens) glow
      m.emissive = new THREE.Color(color); m.emissiveIntensity = o.e ?? 0.18; if (map) m.emissiveMap = map;
      this._mats.set(key, m);
    }
    return m;
  }
  light(x, y, z, k) {
    const l = this.lights[this._li++ % 2]; l.position.set(x, y, z); l.intensity = k * 60;
    if (!k) { for (const q of this.lights) { q.intensity = 0; q.position.set(0, -1000, 0); } this._li = 0; }
  }
  // ------------------------------------------------------------------ doors on the street
  // door meshes: only the doors within about 250 m are drawn, refreshed as you move
  initDoorMeshes(scene) {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mk = (mat) => { const im = new THREE.InstancedMesh(geo, mat, DOOR_MAX); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(DOOR_MAX * 3), 3); im.receiveShadow = true; im.count = 0; im.frustumCulled = false; scene.add(im); return im; };
    this.doorMeshes = [
      mk(new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: 0.5, roughness: 0.45 })),
      mk(new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: 0.3, roughness: 0.25, emissive: '#3a2c18', emissiveIntensity: 0.4 })),
      mk(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5, emissive: '#ffffff', emissiveIntensity: 0.25 })),
    ];
    this.doorAt = null;
  }
  refreshDoors(x, z) {
    if (this.doorAt && Math.hypot(x - this.doorAt.x, z - this.doorAt.z) < 40) return;
    this.doorAt = { x, z };
    const [frame, panel, sign] = this.doorMeshes;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
    const set = (im, i, d, out, up, w, h, t, color) => {
      e.set(0, Math.atan2(d.nx, d.nz), 0); q.setFromEuler(e);
      p.set(d.x - d.nx * (1.2 - out), d.y + up, d.z - d.nz * (1.2 - out)); s.set(w, h, t); m4.compose(p, q, s); im.setMatrixAt(i, m4); im.setColorAt(i, col.set(color));
    };
    let n = 0;
    const i0 = Math.floor(x / AREA), j0 = Math.floor(z / AREA), R = Math.ceil(DOOR_DRAW / AREA);
    for (let i = i0 - R; i <= i0 + R; i++) for (let j = j0 - R; j <= j0 + R; j++) for (const d of this.doorsIn(i, j)) {
      if (d.burj || n >= DOOR_MAX || Math.hypot(d.x - x, d.z - z) > DOOR_DRAW) continue;
      const f = this.doorInfo(d);
      const W = f.type === 'hotel' ? 3 : f.type === 'restaurant' ? 2.2 : 1.15, H = f.type === 'hotel' ? 3.1 : f.type === 'restaurant' ? 2.6 : 2.2;
      set(frame, n, d, 0.12, H / 2 + 0.05, W + 0.3, H + 0.1, 0.24, f.type === 'house' ? '#e9e1cf' : '#2b2f36');
      set(panel, n, d, 0.15, H / 2, W, H, 0.24, f.type === 'hotel' ? '#3c6a86' : f.type === 'restaurant' ? '#5a3a26' : '#6b4a32');
      if (f.type === 'house') set(sign, n, d, 0.16, H + 0.35, 0.4, 0.26, 0.05, '#caa24c');
      else set(sign, n, d, 0.2, H + 0.45, W + (f.type === 'hotel' ? 1.4 : 0.8), 0.6, 0.12, f.type === 'hotel' ? '#caa24c' : ['#f4efe6', '#e9dfc8', '#e8e2d0'].includes(f.rest.accent) ? '#c0392b' : f.rest.accent);
      n++;
    }
    for (const im of this.doorMeshes) { im.count = n; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
  }
  buildBurjEntrance() {
    const g = this.g, d = this.burjDoor, grp = new THREE.Group(); grp.position.set(d.x, d.y, d.z);
    const steel = new THREE.MeshStandardMaterial({ color: '#b9bec4', metalness: 0.85, roughness: 0.3 });
    const glass = new THREE.MeshStandardMaterial({ color: '#8fb3c9', metalness: 0.3, roughness: 0.05, transparent: true, opacity: 0.45 });
    const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; grp.add(m); return m; };
    for (const x of [-4.2, 4.2]) { add(new THREE.CylinderGeometry(0.18, 0.18, 4.6, 12), steel, x, 2.3, 3.6); g.world.colliders.addCyl(d.x + x, d.z + 3.6, 0.2, d.y, d.y + 4.6, 'pole'); }
    add(new THREE.BoxGeometry(9.2, 0.12, 5.2), glass, 0, 4.6, 1.4);
    add(new THREE.BoxGeometry(9.4, 0.5, 0.3), new THREE.MeshStandardMaterial({ color: '#1e1d1b', roughness: 0.6 }), 0, 4.85, 4.05);
    const t = textTex(['BURJ KHALIFA', 'AT THE TOP · LEVEL 124 · 148'], { w: 1024, h: 120, bg: '#1e1d1b', fg: '#d4b062' }); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 1.08), new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0.5 }));
    sm.position.set(0, 5.6, 4.06); grp.add(sm);
    add(new THREE.BoxGeometry(4.4, 3.3, 0.3), steel, 0, 1.65, -1.62);
    add(new THREE.BoxGeometry(3.8, 3.0, 0.32), glass, 0, 1.5, -1.6);
    g.scene.add(grp);
    this.burjEntrance = grp;
  }
  // ------------------------------------------------------------------ in and out
  flash() { const f = typeof document !== 'undefined' && document.getElementById('fade'); if (!f) return; f.classList.add('on'); setTimeout(() => f.classList.remove('on'), 450); }
  enter(d) {
    const g = this.g, c = g.player.char;
    if (this.inside || c.vehicle || !c.alive) return;
    if (g.wanted.level > 0) { g.hud.toast('Lose the police before you go inside.'); return; }
    const back = { x: d.x + d.nx * 0.8, z: d.z + d.nz * 0.8, yaw: Math.atan2(d.nx, d.nz) };
    this.flash();
    if (d.burj) { this.inside = { burj: true, name: BURJ_FLOORS.lobby.name, back, who: c, ox: BURJ.x, oz: BURJ.z }; for (const b of this.burjBoxes) b.dead = true; this.goFloor('lobby'); g.events.emit('interior:enter', { burj: true }); return; }
    const info = this.doorInfo(d), rng = new Rng(info.seed);
    const k = new Kit(this, SITE);
    if (info.type === 'hotel') this.hotel(k, info, rng); else if (info.type === 'restaurant') this.restaurant(k, info, rng); else this.house(k, info, rng);
    this.inside = { kit: k, name: info.name, type: info.type, back, who: c, ox: SITE.x, oz: SITE.z, info };
    this.put(c, k.spawn);
    g.hud.placeToast(info.type === 'hotel' ? 'Hotel' : info.type === 'restaurant' ? 'Restaurant' : 'Home', info.name);
    if (info.type === 'house') { const who = k.npcs[0]; if (who) g.hud.toast(`${info.owner}: "${rng.pick(HOME_LINES)}"`, 4500); }
    g.events.emit('interior:enter', { type: info.type, name: info.name });
  }
  put(c, s) {
    c.pos.set(s.x, s.y, s.z); c.prevPos.copy(c.pos); c.vel.set(0, 0, 0); c.vy = 0; c.yaw = c.prevYaw = s.yaw; c.onGround = true; c.fallStartY = s.y;
    if (this.g.cameraRig) { this.g.cameraRig.yaw = s.yaw + Math.PI; this.g.cameraRig.boomD = undefined; }
  }
  leave(silent) {
    const I = this.inside; if (!I) return;
    const g = this.g;
    I.kit?.dispose();
    if (I.burj) { for (const b of this.burjBoxes) b.dead = false; CUT.value.set(0, 0, 1, 0); }
    this.inside = null;
    if (silent === 'nomove') return;
    this.flash();
    const c = I.who, y = g.world.groundAt(I.back.x, I.back.z, GROUND_Y + 6).y;
    this.put(c, { x: I.back.x, y, z: I.back.z, yaw: I.back.yaw });
    g.events.emit('interior:leave', {});
  }
  // where a save should put this person: back on the street
  savePos(c) { const I = this.inside; return I && c === I.who ? { x: I.back.x, y: this.g.world.groundAt(I.back.x, I.back.z, GROUND_Y + 6).y, z: I.back.z } : null; }
  update(dt) {
    const I = this.inside;
    if (!I) { const c = this.g.player.char; if (c) this.refreshDoors(c.pos.x, c.pos.z); return; }
    const g = this.g, c = I.who;
    // switched lead, died, or a mission moved you away: put things back
    if (g.player.char !== c) { this.leave(); return; }
    if (!c.alive || Math.hypot(c.pos.x - I.ox, c.pos.z - I.oz) > 400) { this.leave('nomove'); return; }
    if (c.vehicle) { this.leave('nomove'); return; }
    for (const u of I.kit?.updates || []) u(dt);
  }
  // ------------------------------------------------------------------ a hotel lobby
  hotel(k, info, rng) {
    const H = 6, hw = 8, hd = 10, g = this.g;
    const wallC = rng.pick(['#e8dcc6', '#ded3c0', '#e9e1cf', '#d8cbb3']), accent = rng.pick(['#caa24c', '#b8964f', '#a87a3a']);
    k.ground(-hw, -hd, hw, hd); k.floor(-hw, -hd, hw, hd, this.mat('#ffffff', { map: 'marble', rough: 0.25, e: 0.12 }), 2.5);
    k.ceiling(-hw, -hd, hw, hd, H, this.mat('#f4efe6'));
    const wall = this.mat(wallC), wood = this.mat('#5a3a26', { map: 'wood', rough: 0.5, e: 0.12 }), gold = this.mat(accent, { metal: 0.9, rough: 0.3, e: 0.25 });
    k.wall(-hw, -hd, hw, -hd, H, wall); k.wall(hw, -hd, hw, hd, H, wall); k.wall(-hw, hd, -hw, -hd, H, wall);
    k.wall(hw, hd, -hw, hd, H, wall, [[hw - 1.7, hw + 1.7]], 0.2, 3.2);
    for (const [x0, z0, x1, z1] of [[-hw + 0.12, -hd + 0.12, hw - 0.12, -hd + 0.12], [hw - 0.12, -hd + 0.12, hw - 0.12, hd - 0.12], [-hw + 0.12, hd - 0.12, -hw + 0.12, -hd + 0.12]]) {
      const len = Math.hypot(x1 - x0, z1 - z0); k.box((x0 + x1) / 2, 0, (z0 + z1) / 2, len, 1.1, 0.06, wood, { ry: -Math.atan2(z1 - z0, x1 - x0) });
    }
    exitDoor(k, 0, hd - 0.12, 3.2, 3.1, Math.PI);
    k.item(0, hd - 1.6, 'Go outside', () => this.leave(), { r: 2.2 });
    // reception
    k.box(0, 0, -7.2, 6, 1.1, 1.1, wood, { col: true }); k.box(0, 1.1, -7.2, 6.1, 0.06, 1.2, gold);
    k.box(0, 0, -hd + 0.15, 8, 4.2, 0.1, this.mat('#2a2522', { map: 'darkStone', e: 0.1 })).position.y = 0.9 + 2.1;
    k.sign([info.name.toUpperCase()], 0, 3.9, -hd + 0.22, 6.4, 0.9, 0, { bg: '#2a2522', fg: '#d4b062' });
    k.npc(0, -8.3, 0, { rng, still: true, name: 'Receptionist' });
    k.item(0, -6.1, `Book a room at ${info.name} — $${HOTEL_PRICE} (sleep and heal)`, () => this.bookRoom(info), { r: 2.2 });
    // columns, lounge, elevators, plants, chandelier
    const stone = this.mat('#efe8dc', { rough: 0.4 });
    for (const [x, z] of [[-4.5, -3], [4.5, -3], [-4.5, 4], [4.5, 4]]) { k.cyl(x, 0, z, 0.42, H, stone, { col: true }); k.cyl(x, 0, z, 0.55, 0.3, gold); k.cyl(x, H - 0.3, z, 0.55, 0.3, gold); }
    k.floor(-7.4, -2, -3, 4.5, this.mat('#ffffff', { map: 'carpet', e: 0.12 }), 4.4).position.y = 0.02;
    const fabric = this.mat(rng.pick(['#3d5a6c', '#6b2e2e', '#2f4f3f', '#c9b48e']), { rough: 0.95 });
    const seatsA = sofa(k, -5.2, -1, 0, fabric), seatsB = sofa(k, -5.2, 3.5, Math.PI, fabric);
    k.box(-5.2, 0, 1.25, 1.6, 0.42, 0.8, wood, { col: true });
    for (const z of [-4.5, -1]) { k.box(hw - 0.2, 0, z, 0.1, 3, 1.6, this.mat('#a9aeb4', { metal: 0.9, rough: 0.25 }), { ry: Math.PI / 2 }); k.box(hw - 0.15, 3, z, 0.1, 0.2, 1.8, gold, { ry: Math.PI / 2 }); }
    k.sign(['ELEVATORS', 'guests only'], hw - 0.22, 3.7, -2.75, 2.2, 0.55, -Math.PI / 2, { bg: '#2a2522', fg: '#d4b062', font: 'Arial, sans-serif' });
    for (const [x, z] of [[-7, -9], [7, -9], [-7, 9], [7, 9], [3, 4.5]]) plant(k, x, z, 1.2);
    chandelier(k, 0, 5.2, 0.5, 1.5);
    k.light(0, 4.5, 0, 1); k.light(-4, 3, -6, 0.6);
    // guests and staff
    const sit = [...seatsA, ...seatsB].filter(() => rng.next() < 0.45);
    for (const s of sit) k.npc(s.x, s.z, s.yaw, { rng, sit: 0.45 });
    for (let i = 0, n = 2 + Math.floor(rng.next() * 3); i < n; i++) k.npc(rng.range(-1, 6), rng.range(-4, 6), rng.range(-3, 3), { rng, still: true });
    k.npc(2.4, hd - 1.4, Math.PI, { rng, still: true, name: 'Doorman' });
    k.spawn = { x: SITE.x, y: SITE.y, z: SITE.z + hd - 2.4, yaw: Math.PI };
  }
  bookRoom(info) {
    const g = this.g;
    if (!g.economy.spend(HOTEL_PRICE, info.name)) { g.hud.toast('Not enough cash for a room.'); return; }
    const go = hour => { g.flow.fadeThen(() => { g.time.skipTo(hour); for (const l of Object.values(g.player.leads)) if (l.alive) l.health = l.maxHealth; g.hud.toast(`You slept at ${info.name}.`); g.events.emit('player:sleep', { id: 'hotel', name: info.name }); }, 600); };
    g.dialogue.choose(`${info.name}: wake up when?`, [{ text: 'Morning (7:00)' }, { text: 'Noon' }, { text: 'Evening (18:00)' }, { text: 'Night (22:00)' }]).then(i => go([7, 12, 18, 22][i] ?? 7));
  }
  // ------------------------------------------------------------------ a restaurant
  restaurant(k, info, rng) {
    const H = 4.2, hw = 8, hd = 7, R = info.rest;
    k.ground(-hw, -hd, hw, hd); k.floor(-hw, -hd, hw, hd, this.mat('#ffffff', { map: 'wood', rough: 0.55, e: 0.12 }), 3);
    k.ceiling(-hw, -hd, hw, hd, H, this.mat('#2a2522'));
    const wall = this.mat(R.wall), dark = this.mat('#2a2522'), steel = this.mat('#a9aeb4', { metal: 0.9, rough: 0.3 });
    k.wall(-hw, -hd, hw, -hd, H, wall); k.wall(hw, -hd, hw, hd, H, wall); k.wall(-hw, hd, -hw, -hd, H, wall);
    k.wall(hw, hd, -hw, hd, H, wall, [[hw - 1.2, hw + 1.2]], 0.2, 2.7);
    exitDoor(k, 0, hd - 0.12, 2.2, 2.6, Math.PI);
    k.item(0, hd - 1.4, 'Go outside', () => this.leave(), { r: 2 });
    // kitchen pass and the till
    k.box(-2, 0, -5.2, 8, 1.1, 0.9, this.mat('#3a2a20', { map: 'wood', e: 0.12 }), { col: true }); k.box(-2, 1.1, -5.2, 8.1, 0.05, 1, steel);
    k.box(-2, 0, -hd + 0.45, 10, 0.9, 0.7, steel, { col: true }); k.box(-4, 0.9, -hd + 0.45, 1.6, 0.06, 0.6, dark);
    k.box(-2, 2.2, -hd + 0.25, 10, 0.06, 0.4, steel);
    for (let i = 0; i < 6; i++) { k.cyl(-6 + i * 1.6, 1.15, -5.2, 0.14, 0.02, this.mat('#f4f1ea')); k.mesh(new THREE.SphereGeometry(0.07, 8, 6), this.mat(rng.pick(['#c0392b', '#e67e22', '#6b8e23', '#d4a373'])), -6 + i * 1.6, 1.2, -5.2); }
    k.npc(-3, -6.2, 0, { rng, still: true, name: 'Chef' }); k.npc(0.5, -6.2, 0, { rng, still: true, name: 'Cook' });
    k.box(5.5, 0, -5.2, 3, 1.1, 0.9, this.mat(R.accent, { e: 0.2 }), { col: true });
    k.npc(5.5, -6.1, 0, { rng, still: true, name: 'Cashier' });
    k.item(5.5, -4.2, `Order at ${info.name}`, () => this.g.places.food({ id: 'rest.' + R.menu, name: info.name, menu: R.menu }), { r: 2 });
    k.sign([info.name, 'Open every day'], -2, 3.2, -hd + 0.12, 5.5, 1.1, 0, { bg: '#1b1a17', fg: R.accent === '#2c3e50' ? '#f2c14e' : R.accent });
    // tables with diners
    const cloth = this.mat(rng.pick(['#f4f1ea', '#e9dfc8', '#c0392b']), { rough: 0.9 }), leg = this.mat('#2a2522', { metal: 0.4 });
    const chairMat = this.mat(rng.pick(['#5a3a26', '#2b2f36', '#7a4a35']), { map: 'wood', e: 0.1 });
    const tables = [];
    for (const x of [-5.5, -1.8, 1.9, 5.6]) for (const z of [-2, 2.2]) tables.push([x, z]);
    tables.push([-5.5, 5.2], [5.6, 5.2]);
    const food = ['#c0392b', '#e67e22', '#f2c14e', '#6b8e23', '#d4a373', '#8e44ad'];
    this.waiterStops = [];
    for (const [x, z] of tables) {
      roundTable(k, x, z, 0.62, cloth, leg);
      k.mesh(new THREE.SphereGeometry(0.4, 10, 8), this.mat('#fff1cc', { e: 1.4 }), x, 3.2, z).scale.set(0.4, 0.4, 0.4);
      k.cyl(x, 3.3, z, 0.01, H - 3.3, leg);
      for (let s = 0; s < 4; s++) {
        const a = s * Math.PI / 2 + Math.PI / 4, cx = x + Math.sin(a) * 1.0, cz = z + Math.cos(a) * 1.0, face = a + Math.PI;
        chair(k, cx, cz, face, chairMat);
        if (rng.next() < 0.62) {
          k.npc(cx, cz, face, { rng, sit: 0.45 });
          const px = x + Math.sin(a) * 0.36, pz = z + Math.cos(a) * 0.36;
          k.cyl(px, 0.76, pz, 0.16, 0.02, this.mat('#f4f1ea'));
          const f = k.mesh(new THREE.SphereGeometry(0.09, 8, 6), this.mat(rng.pick(food)), px, 0.8, pz); f.scale.y = 0.5;
          k.cyl(x + Math.sin(a + 0.5) * 0.4, 0.76, z + Math.cos(a + 0.5) * 0.4, 0.035, 0.13, this.mat('#cfe8f0', { glass: 0.6 }));
        }
      }
      this.waiterStops.push({ x: x + 1.15, z });
    }
    for (const [x, z] of [[-7.2, 6.2], [7.2, 6.2], [7.2, -1.2]]) plant(k, x, z, 1);
    k.light(-3, 3.3, 0, 0.9); k.light(3.5, 3.3, 2, 0.7);
    // a waiter going between the pass and the tables
    const w = k.npc(-1, -4.2, Math.PI, { rng, name: 'Waiter' });
    const stops = this.waiterStops; let leg2 = 0, wait = 1;
    k.updates.push(dt => {
      if (!w.alive || w.downed || w.knockT > 0) return;
      const I = w.intent; I.faceYaw = null;
      if (wait > 0) { wait -= dt; I.mx = I.mz = 0; I.speed = 0; return; }
      const T = leg2 % 2 ? stops[(leg2 >> 1) % stops.length] : { x: -1, z: -4.2 };
      const dx = SITE.x + T.x - w.pos.x, dz = SITE.z + T.z - w.pos.z, d = Math.hypot(dx, dz);
      if (d < 0.5) { leg2++; wait = 1.5 + Math.random() * 2; I.mx = I.mz = 0; I.speed = 0; return; }
      I.mx = dx; I.mz = dz; I.speed = 1.5;
    });
    k.spawn = { x: SITE.x, y: SITE.y, z: SITE.z + hd - 2.2, yaw: Math.PI };
  }
  // ------------------------------------------------------------------ someone's home
  house(k, info, rng) {
    const H = 3.1, hw = 6, hd = 5;
    k.ground(-hw, -hd, hw, hd);
    k.floor(-hw, -hd, hw, hd, this.mat('#ffffff', { map: 'wood', rough: 0.6, e: 0.12 }), 2.5);
    k.floor(-0.5, -hd, hw, -1, this.mat('#ffffff', { map: 'tile', rough: 0.5, e: 0.12 }), 1).position.y = 0.02;
    k.ceiling(-hw, -hd, hw, hd, H, this.mat('#f4f1ea'));
    const wall = this.mat(rng.pick(['#d9c7a8', '#b9c9cf', '#d8b9a0', '#c3cfae', '#c9b8d0']), { e: 0.08 }), inner = this.mat('#e2d8c6', { e: 0.08 });
    k.wall(-hw, -hd, hw, -hd, H, wall); k.wall(hw, -hd, hw, hd, H, wall); k.wall(-hw, hd, -hw, -hd, H, wall);
    k.wall(hw, hd, -hw, hd, H, wall, [[hw - 0.6, hw + 0.6]], 0.2, 2.2);
    k.wall(-hw, -1, -0.5, -1, H, inner, [[2.4, 3.4]], 0.14, 2.2); k.wall(-0.5, -1, -0.5, -hd, H, inner, [], 0.14);
    exitDoor(k, 0, hd - 0.12, 1.15, 2.2, Math.PI);
    k.item(0, hd - 1.2, 'Go outside', () => this.leave(), { r: 1.6 });
    const wood = this.mat('#7a5232', { map: 'wood', e: 0.12 });
    // bedroom
    const blanket = this.mat(rng.pick(['#3d5a6c', '#a8452f', '#6b7d4f', '#c9b48e']), { rough: 0.95 });
    k.box(-4.6, 0, -3.3, 1.8, 0.45, 2.1, wood, { col: true }); k.box(-4.6, 0.45, -3.1, 1.75, 0.12, 1.7, blanket); k.box(-4.6, 0.45, -4.1, 1.5, 0.15, 0.4, this.mat('#f4f1ea'));
    k.box(-4.6, 0, -4.45, 1.9, 1.0, 0.1, wood);
    k.box(-1.3, 0, -4.6, 1.2, 2.0, 0.6, wood, { col: true });
    k.box(-3.3, 0, -4.4, 0.5, 0.5, 0.45, wood); k.cyl(-3.3, 0.5, -4.4, 0.12, 0.35, this.mat('#fff1cc', { e: 1.2 }));
    // kitchen
    const counter = this.mat(rng.pick(['#f4f1ea', '#2b2f36', '#6b7d4f']), { rough: 0.4 });
    k.box(2.6, 0, -4.6, 4.4, 0.92, 0.7, counter, { col: true }); k.box(2.6, 0.92, -4.6, 4.5, 0.05, 0.75, this.mat('#3a3a3c', { rough: 0.3 }));
    k.box(2.6, 1.6, -4.8, 4.4, 0.7, 0.35, counter);
    k.box(5.4, 0, -4.55, 0.8, 1.9, 0.75, this.mat('#d9dde1', { metal: 0.6, rough: 0.3 }), { col: true });
    k.box(3, 0, -2.4, 1.6, 0.88, 0.9, wood, { col: true });
    for (const x of [2.5, 3.5]) k.cyl(x, 0, -1.6, 0.18, 0.65, this.mat('#2b2f36', { metal: 0.5 }));
    for (let i = 0; i < 3; i++) k.cyl(2.6 + i * 0.35, 0.88, -2.4, 0.06, 0.15, this.mat(rng.pick(['#c0392b', '#f2c14e', '#e67e22'])));
    // living room: sofa facing the TV on the east wall
    k.floor(-4.5, 0.4, -1.2, 3.8, this.mat('#ffffff', { map: 'carpet', e: 0.12 }), 3.3).position.y = 0.02;
    const seats = sofa(k, -4.9, 2.1, Math.PI / 2, this.mat(rng.pick(['#3d5a6c', '#6b2e2e', '#c9b48e', '#5b6b7a']), { rough: 0.95 }), 2.2);
    k.box(-2.8, 0, 2.1, 0.8, 0.42, 1.3, wood, { col: true });
    k.box(hw - 0.35, 0, 2.1, 0.45, 0.55, 1.8, wood, { col: true });
    k.box(hw - 0.12, 1.0, 2.1, 0.08, 0.8, 1.4, this.mat('#111215', { rough: 0.2 }));
    const screen = k.own(new THREE.MeshStandardMaterial({ color: '#1b2a3a', emissive: '#4a7ab0', emissiveIntensity: 1.2 }));
    k.plane(hw - 0.17, 1.4, 2.1, 1.3, 0.7, screen, -Math.PI / 2);
    let tv = 0; const tvCols = ['#4a7ab0', '#3f8a4a', '#b0864a', '#7a4ab0', '#4ab0a8'];
    k.updates.push(dt => { tv -= dt; if (tv < 0) { tv = 0.3 + Math.random() * 0.8; screen.emissive.set(tvCols[Math.floor(Math.random() * tvCols.length)]); } });
    k.cyl(-5.6, 0, 4.4, 0.04, 1.6, this.mat('#2b2f36')); k.cyl(-5.6, 1.6, 4.4, 0.25, 0.3, this.mat('#fff1cc', { e: 1.1 }), { r2: 0.12 });
    plant(k, 5.4, 4.4, 0.9);
    for (let i = 0; i < 3; i++) k.box(-2 + i * 0.8, 1.5, hd - 0.14, 0.5, 0.4, 0.04, this.mat(rng.pick(['#caa24c', '#2b2f36', '#7a5232'])));
    k.light(-1.5, 2.7, 2, 0.22); k.light(2.5, 2.7, -3, 0.16);
    // the people who live here
    const owner = USER_LOOK(info.owner, rng);
    k.npc(seats[1].x, seats[1].z, seats[1].yaw, { rng, sit: 0.45, look: owner, name: info.owner });
    if (rng.next() < 0.7) k.npc(3, -3.3, 0, { rng, still: true, name: 'Family' });
    if (rng.next() < 0.4) k.npc(seats[0].x, seats[0].z, seats[0].yaw, { rng, sit: 0.45, name: 'Family' });
    k.spawn = { x: SITE.x, y: SITE.y, z: SITE.z + hd - 1.9, yaw: Math.PI };
  }
  // ------------------------------------------------------------------ the Burj Khalifa
  goFloor(id) {
    const g = this.g, I = this.inside; if (!I?.burj) return;
    I.kit?.dispose();
    const F = BURJ_FLOORS[id], floorY = id === 'lobby' ? this.burjDoor.y : GROUND_Y + F.h;
    const k = new Kit(this, { x: BURJ.x, y: floorY, z: BURJ.z });
    I.kit = k; I.floor = id; I.name = F.name;
    if (id === 'lobby') { CUT.value.set(0, 0, 1, 0); this.burjLobby(k); }
    else { CUT.value.set(BURJ.x, BURJ.z, floorY + 0.03, floorY + F.ceil - 0.03); this.burjDeck(k, id, F); }
    this.put(I.who, k.spawn);
    g.hud.placeToast('Burj Khalifa', F.name);
  }
  elevator() {
    const g = this.g, I = this.inside, here = I.floor;
    const ids = Object.keys(BURJ_FLOORS).filter(id => id !== here);
    const text = id => { const F = BURJ_FLOORS[id], need = F.ticket && !this.tickets[id]; return F.label + (need ? ` — ticket $${F.ticket}` : ''); };
    g.dialogue.choose('Elevator: which floor?', ids.map(id => ({ text: text(id) }))).then(i => { if (ids[i]) this.ride(ids[i]); });
  }
  ride(id) {
    const g = this.g, F = BURJ_FLOORS[id];
    if (F.ticket && !this.tickets[id]) {
      if (!g.economy.spend(F.ticket, `Burj Khalifa ticket: ${F.name}`)) { g.hud.toast('Not enough cash for the ticket.'); return; }
      this.tickets[id] = true;
    }
    const from = BURJ_FLOORS[this.inside.floor].h, secs = Math.round(Math.abs(F.h - from) / 10);
    g.hud.toast(F.h > from ? `Going up at 10 m/s: ${secs} seconds to ${F.h} m.` : `Going down: ${secs} seconds.`, 2600);
    this.flash();
    this.goFloor(id);
  }
  burjLobby(k) {
    const H = 12, x0 = -9, x1 = 9, z0 = -8, z1 = 22, g = this.g;
    k.ground(x0, z0, x1, z1);
    k.floor(x0, z0, x1, z1, this.mat('#ffffff', { map: 'inlay', rough: 0.2, e: 0.12 }), 4);
    k.ceiling(x0, z0, x1, z1, H, this.mat('#e9e1cf'));
    const stone = this.mat('#ddd2bd', { rough: 0.5 }), wood = this.mat('#6b4a2e', { map: 'wood', rough: 0.45, e: 0.14 }), gold = this.mat('#c9a44f', { metal: 0.9, rough: 0.28, e: 0.25 });
    const steel = this.mat('#b9bec4', { metal: 0.9, rough: 0.22 }), dark = this.mat('#ffffff', { map: 'darkStone', rough: 0.3, e: 0.1 });
    k.wall(x0, z0, x1, z0, H, stone); k.wall(x1, z0, x1, z1, H, stone); k.wall(x0, z1, x0, z0, H, stone);
    k.wall(x1, z1, x0, z1, H, stone, [[7.3, 10.7]], 0.2, 3.4);
    // warm wood panels to 4 m round the hall
    for (const [a, b, c, d] of [[x0 + 0.12, z0 + 0.12, x1 - 0.12, z0 + 0.12], [x1 - 0.12, z0 + 0.12, x1 - 0.12, z1 - 0.12], [x0 + 0.12, z1 - 0.12, x0 + 0.12, z0 + 0.12]]) {
      const len = Math.hypot(c - a, d - b); k.box((a + c) / 2, 0, (b + d) / 2, len, 4, 0.06, wood, { ry: -Math.atan2(d - b, c - a) });
      k.box((a + c) / 2, 4, (b + d) / 2, len, 0.06, 0.1, gold, { ry: -Math.atan2(d - b, c - a) });
    }
    exitDoor(k, 0, z1 - 0.12, 3.4, 3.3, Math.PI);
    k.item(0, z1 - 1.6, 'Go outside', () => this.leave(), { r: 2.4 });
    // the elevator bank to At the Top (north wall)
    for (const x of [-4.2, 0, 4.2]) {
      k.box(x, 0, z0 + 0.18, 2.4, 3.4, 0.12, gold); k.box(x, 0, z0 + 0.22, 2.0, 3.1, 0.1, steel);
      k.box(x, 3.15, z0 + 0.25, 0.04, 0.02, 0.02, steel);
    }
    k.sign(['AT THE TOP', 'Levels 122 · 124 · 125 · 148'], 0, 5.2, z0 + 0.26, 8, 1.4, 0, { bg: '#1e1d1b', fg: '#d4b062' });
    k.item(0, z0 + 1.8, 'Elevator — At the Top, At.mosphere, SKY', () => this.elevator(), { r: 3.2 });
    // the feature wall: the tower in gold lines on dark stone (east)
    const art = k.tex(burjArtTex()); art.wrapS = art.wrapT = THREE.ClampToEdgeWrapping;
    const artM = k.own(new THREE.MeshStandardMaterial({ map: art, emissiveMap: art, emissive: '#ffffff', emissiveIntensity: 0.45, roughness: 0.4 }));
    k.plane(x1 - 0.2, 6.2, 7, 5, 10, artM, -Math.PI / 2);
    // reception (west)
    k.box(x0 + 1.4, 0, 9, 1.1, 1.15, 6, wood, { col: true }); k.box(x0 + 1.4, 1.15, 9, 1.2, 0.06, 6.1, gold);
    k.box(x0 + 0.16, 4.6, 9, 0.06, 1.2, 6, dark);
    k.sign(['BURJ KHALIFA', 'Welcome · مرحبا'], x0 + 0.22, 5.2, 9, 5.6, 1.1, Math.PI / 2, { bg: '#1e1d1b', fg: '#d4b062' });
    k.npc(x0 + 0.6, 8, Math.PI / 2, { still: true, name: 'Concierge' }); k.npc(x0 + 0.6, 10.5, Math.PI / 2, { still: true, name: 'Concierge' });
    // brass cymbals on thin stems over a still pool (after the lobby's sculpture)
    const px0 = -5, px1 = 5, pz0 = 3, pz1 = 14;
    for (const [a, b, c, d] of [[px0, pz0, px1, pz0], [px1, pz0, px1, pz1], [px1, pz1, px0, pz1], [px0, pz1, px0, pz0]]) {
      const len = Math.hypot(c - a, d - b), ry = -Math.atan2(d - b, c - a); k.box((a + c) / 2, 0, (b + d) / 2, len + 0.4, 0.45, 0.4, dark, { ry, col: true });
    }
    const water = k.own(new THREE.MeshStandardMaterial({ color: '#0e1a22', metalness: 0.6, roughness: 0.04, emissive: '#0a1720', emissiveIntensity: 0.4 }));
    k.plane(0, 0.32, (pz0 + pz1) / 2, px1 - px0, pz1 - pz0, water, 0, -Math.PI / 2);
    k.col(0, (pz0 + pz1) / 2, (px1 - px0) / 2, (pz1 - pz0) / 2, 0, 0, 0.45);
    const n = 196, rng = new Rng(196);
    const stemGeo = new THREE.CylinderGeometry(0.012, 0.012, 1, 5), discGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.02, 20);
    k.geos.push(stemGeo, discGeo);
    const stems = new THREE.InstancedMesh(stemGeo, steel, n), discs = new THREE.InstancedMesh(discGeo, this.mat('#c9a14a', { metal: 1, rough: 0.22, e: 0.3 }), n);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const x = rng.range(px0 + 0.4, px1 - 0.4), z = rng.range(pz0 + 0.4, pz1 - 0.4), h = 0.7 + Math.pow(rng.next(), 0.7) * 2.6;
      m4.compose(p.set(x, 0.3 + h / 2, z), q.identity(), s.set(1, h, 1)); stems.setMatrixAt(i, m4);
      e.set(rng.range(-0.25, 0.25), 0, rng.range(-0.25, 0.25)); q.setFromEuler(e); const sc = 0.7 + rng.next() * 0.8;
      m4.compose(p.set(x, 0.3 + h, z), q, s.set(sc, 1, sc)); discs.setMatrixAt(i, m4);
    }
    k.group.add(stems, discs);
    k.sign(['196 brass cymbals over still water', 'after the sculpture in the residence lobby'], 0, 0.9, pz1 + 0.6, 2.8, 0.5, 0, { bg: '#1e1d1b', fg: '#d4b062', font: 'Arial, sans-serif' }).rotation.x = -0.5;
    // pillars, plants, light
    for (const [x, z] of [[-7, -5], [7, -5], [-7, 19], [7, 19]]) { k.cyl(x, 0, z, 0.55, H, stone, { col: true }); k.cyl(x, 0, z, 0.62, 0.25, gold); }
    for (const [x, z] of [[-7.6, 1], [7.6, 1], [-7.6, 15], [6.8, 15]]) plant(k, x, z, 1.4);
    const dl = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 12), this.mat('#fff6e0', { e: 2 }), 40);
    for (let i = 0; i < 40; i++) { m4.compose(p.set(x0 + 1.5 + (i % 8) * 2.15, H - 0.03, z0 + 2 + Math.floor(i / 8) * 6), q.identity(), s.set(1, 1, 1)); dl.setMatrixAt(i, m4); }
    k.geos.push(dl.geometry); k.group.add(dl);
    k.light(0, 8, 8, 1.4); k.light(0, 6, -3, 1);
    // visitors
    const vr = new Rng(828);
    for (const [x, z, yaw] of [[-6, 6, Math.PI / 2], [6, 8, -Math.PI / 2], [-2, 16, Math.PI], [3, 16.5, Math.PI], [-3.5, 1.5, Math.PI], [4.5, 0.5, Math.PI + 0.4], [7.6, 7, Math.PI / 2]]) k.npc(x, z, yaw + vr.range(-0.3, 0.3), { rng: vr, still: true, name: 'Visitor' });
    k.npc(2.4, z1 - 1.2, Math.PI, { still: true, name: 'Security' });
    k.spawn = { x: BURJ.x, y: this.burjDoor.y, z: BURJ.z + z1 - 2.6, yaw: Math.PI };
  }
  // an upper floor: the tower's own outline (measured on the city model), floor-to-ceiling glass all round
  burjDeck(k, id, F) {
    const H = F.ceil, P = F.profile, n = P.length;
    const pts = P.map((r, i) => { const a = i / n * Math.PI * 2, rr = r - 0.7; return [Math.sin(a) * rr, Math.cos(a) * rr]; });
    const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
    const shapeC = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, z)));
    const floorMat = id === 'l122' ? this.mat('#ffffff', { map: 'wood', rough: 0.4, e: 0.12 }) : this.mat('#ffffff', { map: 'darkStone', rough: 0.25, e: 0.14 });
    const fg = new THREE.ShapeGeometry(shape); { const uv = fg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3, uv.getY(i) / 3); }
    const fl = k.mesh(fg, floorMat, 0, 0.01, 0); fl.rotation.x = -Math.PI / 2;
    const cl = k.mesh(new THREE.ShapeGeometry(shapeC), this.mat(id === 'l122' ? '#1e1b18' : '#2a2c30'), 0, H, 0); cl.rotation.x = Math.PI / 2;
    k.ground(-35, -35, 35, 35);
    // glass, mullions, sill and header
    const glass = this.mat('#a9c8d8', { glass: 0.12 }), mull = this.mat('#5b6168', { metal: 0.8, rough: 0.3 }), sill = this.mat('#1e1d1b');
    const pos = [];
    for (let i = 0; i < n; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % n];
      pos.push(ax, 0.25, az, bx, 0.25, bz, bx, H - 0.3, bz, ax, 0.25, az, bx, H - 0.3, bz, ax, H - 0.3, az);
      const len = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bz - az, bx - ax), mx = (ax + bx) / 2, mz = (az + bz) / 2;
      k.box(mx, 0, mz, len + 0.05, 0.25, 0.3, sill, { ry: -ang }); k.box(mx, H - 0.3, mz, len + 0.05, 0.3, 0.3, sill, { ry: -ang });
      k.box(ax, 0, az, 0.09, H, 0.09, mull);
      if (len > 3) k.box(mx, 0, mz, 0.07, H, 0.07, mull);
      k.col(mx, mz, len / 2 + 0.15, 0.2, ang, 0, H);
    }
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gg.computeVertexNormals();
    k.mesh(gg, glass, 0, 0, 0);
    // the elevator core (its doors face south)
    const core = this.mat('#ffffff', { map: 'darkStone', rough: 0.35, e: 0.12 }), gold = this.mat('#c9a44f', { metal: 0.9, rough: 0.28, e: 0.25 }), steel = this.mat('#b9bec4', { metal: 0.9, rough: 0.22 });
    k.box(0, 0, 4, 5, H, 4, core, { col: true });
    for (const x of [-1.2, 1.2]) { k.box(x, 0, 6.02, 1.3, 2.6, 0.06, gold); k.box(x, 0, 6.05, 1.1, 2.45, 0.06, steel); }
    const lines = id === 'l124' ? ['AT THE TOP', 'Level 124 · 452 m above Dubai'] : id === 'l148' ? ['AT THE TOP SKY', 'Level 148 · 555 m · the highest deck'] : ['AT.MOSPHERE', 'Level 122 · 442 m · restaurant and lounge'];
    k.sign(lines, 0, 3.15, 6.08, 4.6, 0.95, 0, { bg: '#1e1d1b', fg: '#d4b062' });
    k.item(0, 7.2, 'Elevator', () => this.elevator(), { r: 2.6 });
    const rng = new Rng(F.h);
    // spots along the glass where the floor is deep enough (the wings)
    const spots = []; for (let i = 0; i < n; i++) if (P[i] > 12) { const a = i / n * Math.PI * 2; spots.push({ i, a, r: P[i] }); }
    const along = (s, back) => ({ x: Math.sin(s.a) * (s.r - 0.7 - back), z: Math.cos(s.a) * (s.r - 0.7 - back) });
    // downlights
    const glow = this.mat('#fff3d6', { e: 2 });
    for (let i = 0; i < spots.length; i += 2) { const p = along(spots[i], 3); k.cyl(p.x, H - 0.03, p.z, 0.16, 0.03, glow); }
    if (id === 'l124') {
      // digital telescopes at the glass, benches, visitors looking out
      const post = this.mat('#2b2f36', { metal: 0.6 });
      spots.filter((_, j) => j % 3 === 0).forEach(s => {
        const p = along(s, 1.1); k.cyl(p.x, 0, p.z, 0.07, 1.15, post, { col: true });
        const head = k.box(p.x, 1.15, p.z, 0.32, 0.36, 0.55, this.mat('#1b1a17', { metal: 0.4 }), { ry: s.a }); head.rotation.x = -0.25;
        k.plane(p.x - Math.sin(s.a) * 0.28, 1.36, p.z - Math.cos(s.a) * 0.28, 0.24, 0.16, this.mat('#4a7ab0', { e: 1.4 }), s.a + Math.PI);
      });
      spots.filter((_, j) => j % 4 === 2).forEach(s => { const p = along(s, 3.2); k.box(p.x, 0, p.z, 1.8, 0.45, 0.5, this.mat('#c9b48e', { map: 'wood' }), { ry: s.a + Math.PI / 2, col: true }); });
      spots.filter((_, j) => j % 3 === 1).forEach(s => { const p = along(s, 0.7); k.npc(p.x, p.z, s.a + rng.range(-0.4, 0.4), { rng, still: true, name: 'Visitor' }); });
      k.npc(-3.4, 7.4, Math.PI, { rng, still: true, name: 'At the Top guide' });
    } else if (id === 'l122') {
      // At.mosphere: tables by the glass, a bar on the core's west side
      const cloth = this.mat('#f4f1ea', { rough: 0.9 }), leg = this.mat('#2a2522', { metal: 0.4 }), chairMat = this.mat('#4a3426', { map: 'wood', e: 0.1 });
      spots.filter((_, j) => j % 2 === 0).forEach(s => {
        const p = along(s, 2.1); roundTable(k, p.x, p.z, 0.55, cloth, leg);
        k.cyl(p.x, 0.76, p.z, 0.03, 0.18, this.mat('#fff1cc', { e: 1.6 }));
        for (const side of [-1, 1]) {
          const a = s.a + side * Math.PI / 2, cx = p.x + Math.sin(a) * 0.95, cz = p.z + Math.cos(a) * 0.95, face = a + Math.PI;
          chair(k, cx, cz, face, chairMat);
          if (rng.next() < 0.7) { k.npc(cx, cz, face, { rng, sit: 0.45 }); k.cyl(p.x + Math.sin(a) * 0.32, 0.76, p.z + Math.cos(a) * 0.32, 0.15, 0.02, this.mat('#f4f1ea')); }
        }
      });
      k.box(-3.3, 0, 4, 0.9, 1.1, 3.6, this.mat('#2a2522', { map: 'wood', e: 0.12 }), { col: true }); k.box(-3.3, 1.1, 4, 1, 0.05, 3.7, gold);
      for (let i = 0; i < 8; i++) k.cyl(-2.62, 1.6 + (i % 2) * 0.5, 2.6 + (i >> 1) * 0.9, 0.05, 0.3, this.mat(rng.pick(['#7a2e2a', '#c9a44f', '#2f4f3f', '#cfe8f0']), { glass: 0.85 }));
      k.npc(-2.9, 4, -Math.PI / 2, { rng, still: true, name: 'Bartender' });
      k.item(-3.9, 4, 'At.mosphere menu', () => this.g.places.food({ id: 'rest.atmosphere', name: 'At.mosphere, level 122', menu: 'atmosphere' }), { r: 1.8 });
      k.npc(2.8, 7.4, Math.PI, { rng, still: true, name: 'Maitre d\'' });
    } else {
      // SKY: a lounge with armchairs at the glass and a refreshment counter
      const fabric = this.mat('#e9e1cf', { rough: 0.95 });
      spots.filter((_, j) => j % 2 === 0).forEach(s => {
        const p = along(s, 1.6), seats = sofa(k, p.x, p.z, s.a + Math.PI, fabric, 1.2);
        if (rng.next() < 0.6) k.npc(seats[1].x, seats[1].z, seats[1].yaw, { rng, sit: 0.45 });
      });
      k.box(-3.1, 0, 4, 0.8, 1.05, 3, this.mat('#c9b48e', { map: 'wood', e: 0.12 }), { col: true });
      for (let i = 0; i < 4; i++) k.cyl(-3.1, 1.05, 2.9 + i * 0.7, 0.12, 0.08, gold);
      k.npc(-2.4, 4, -Math.PI / 2, { rng, still: true, name: 'Host' });
      k.item(-3.7, 4, 'Refreshments', () => this.g.places.food({ id: 'rest.sky', name: 'At the Top SKY lounge', menu: 'sky' }), { r: 1.8 });
      spots.filter((_, j) => j % 3 === 1).forEach(s => { const p = along(s, 0.7); k.npc(p.x, p.z, s.a, { rng, still: true, name: 'Visitor' }); });
    }
    k.light(0, H - 0.6, 10, 0.8); k.light(0, H - 0.6, -2, 0.5);
    k.spawn = { x: BURJ.x, y: GROUND_Y + F.h, z: BURJ.z + 7.4, yaw: 0 };
  }
}
// the owner wears the look of the matching Blender character when there is one
function USER_LOOK(name, rng) {
  const id = name.toLowerCase();
  return USER_PEOPLE.some(p => p.id === id) ? { ...userLook(id), name } : randomLook(rng);
}
