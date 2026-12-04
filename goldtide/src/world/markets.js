// Outdoor street markets: a row of stalls beside the road under striped awnings. Two stalls sell fruit (it heals),
// one sells dates and spices (the same fruit menu), and the last one sells guns and ammunition at street prices.
// Each market is one merged mesh; the vendors are ordinary people who stand behind their stalls while the player
// is near (shoot the gun seller and that stall is closed until you come back later).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Character } from '../actors/character.js';
import { randomLook } from '../actors/human_model.js';
import { Rng } from '../core/rng.js';
import { t } from '../core/i18n.js';

const STALL_X = [-5.1, -1.7, 1.7, 5.1];         // along the road (local x)
const KIND = ['fruit', 'fruit', 'dates', 'guns'];
const AWNING = [['#c0392b', '#f4efe6'], ['#1d8a8a', '#f4efe6'], ['#e8a33a', '#5a3a1a'], ['#2b3140', '#8a7a62']];
const FRUIT = { fruit: ['#f29a3f', '#e5533d', '#f2d43a', '#7cc142', '#d6427e'], dates: ['#5a3a1a', '#7a4a20', '#b8432f', '#c9a227', '#3a2a14'] };
const C = new THREE.Color();

function piece(geo, color, x, y, z, ry = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  C.set(color);
  const n = g.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = C.r; col[i * 3 + 1] = C.g; col[i * 3 + 2] = C.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.deleteAttribute('uv');
  return g;
}
const box = (w, h, d, color, x, y, z, ry) => piece(new THREE.BoxGeometry(w, h, d), color, x, y + h / 2, z, ry);

function buildStall(parts, kind, sx, colors, rng) {
  const wood = '#8a5a32', dark = '#5a3a1a';
  // posts, table, awning in stripes sloping toward the road, a sign board
  for (const [px, pz] of [[-1.35, -1.5], [1.35, -1.5], [-1.35, 0.85], [1.35, 0.85]]) parts.push(box(0.09, pz < 0 ? 2.7 : 2.12, 0.09, dark, sx + px, 0, pz));
  parts.push(box(2.7, 0.08, 1.1, wood, sx, 0.86, 0));
  parts.push(box(2.6, 0.82, 0.06, dark, sx, 0.04, 0.5));
  const stripes = 8, w = 2.9 / stripes;
  for (let i = 0; i < stripes; i++) {
    const g = new THREE.BoxGeometry(w, 0.05, 2.8); g.rotateX(0.2); // sloping down toward the road
    parts.push(piece(g, colors[i % 2], sx - 1.45 + w * (i + 0.5), 2.44, -0.3));
  }
  parts.push(box(1.6, 0.3, 0.05, kind === 'guns' ? '#1b1a17' : colors[0], sx, 1.72, 0.95));
  if (kind === 'guns') {
    // a pegboard of rifles and pistols, more pistols and ammunition boxes on the table
    parts.push(box(2.5, 1.35, 0.06, '#b89a6a', sx, 1.0, -1.42));
    for (let i = 0; i < 4; i++) {
      const y = 1.25 + i * 0.28;
      parts.push(box(1.05, 0.09, 0.06, '#1b1a17', sx - 0.55, y, -1.36));
      parts.push(box(0.32, 0.12, 0.06, '#4a3a2a', sx - 1.0, y - 0.06, -1.36));
      parts.push(box(0.9, 0.08, 0.06, '#22201c', sx + 0.6, y, -1.36));
    }
    for (let i = 0; i < 5; i++) {
      parts.push(box(0.24, 0.05, 0.12, '#1b1a17', sx - 1.0 + i * 0.5, 0.94, 0.12));
      parts.push(box(0.06, 0.12, 0.05, '#1b1a17', sx - 1.1 + i * 0.5, 0.9, 0.16));
    }
    for (let i = 0; i < 3; i++) parts.push(box(0.36, 0.22, 0.24, '#4a5a2a', sx - 0.8 + i * 0.8, 0.94, -0.3));
    parts.push(box(0.8, 0.5, 0.5, '#4a5a2a', sx + 0.7, 0, -1.0));
    return;
  }
  // heaps of fruit in crates on the table, and more crates on the ground in front
  const fr = FRUIT[kind];
  const ball = new THREE.IcosahedronGeometry(kind === 'dates' ? 0.05 : 0.085, 0);
  for (let c = 0; c < 4; c++) {
    const cx = sx - 1.0 + c * 0.66, color = fr[c % fr.length];
    parts.push(box(0.58, 0.12, 0.8, '#b08850', cx, 0.94, 0));
    for (let k = 0; k < 14; k++) parts.push(piece(ball.clone(), color, cx + rng.range(-0.22, 0.22), 1.1 + rng.range(0, 0.12), rng.range(-0.3, 0.3)));
  }
  for (let c = 0; c < 2; c++) {
    const cx = sx - 0.7 + c * 1.4, color = fr[(c + 2) % fr.length];
    parts.push(box(0.6, 0.36, 0.45, '#b08850', cx, 0, 1.15));
    for (let k = 0; k < 9; k++) parts.push(piece(ball.clone(), color, cx + rng.range(-0.22, 0.22), 0.42 + rng.range(0, 0.08), 1.15 + rng.range(-0.15, 0.15)));
  }
}

export class Markets {
  constructor(game) {
    this.g = game;
    this.list = game.world.pois.filter(p => p.type === 'market');
    const W = game.world, mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 });
    for (const m of this.list) {
      const rng = new Rng(m.id.length * 977 + Math.round(m.x));
      const parts = [];
      STALL_X.forEach((sx, i) => buildStall(parts, KIND[i], sx, AWNING[i], rng));
      const geo = mergeGeometries(parts); parts.forEach(p => p.dispose());
      const y = W.standAt(m.x, m.z).y;
      const mesh = new THREE.Mesh(geo, mat); mesh.position.set(m.x, y, m.z); mesh.rotation.y = m.yaw;
      mesh.castShadow = true; mesh.receiveShadow = true;
      game.scene.add(mesh);
      Object.assign(m, { y, mesh, vendors: null, gunVendor: null });
      // the stalls are solid: two posts' worth of collider per table
      for (const sx of STALL_X) for (const dx of [-0.7, 0.7]) { const p = this.at(m, sx + dx, -0.2); W.colliders.addCyl(p.x, p.z, 0.75, y, y + 2.6, 'stall'); }
      // what you can buy
      const fruitAt = this.at(m, -3.4, 1.9), gunsAt = this.at(m, 5.1, 1.9);
      game.interact.add({ x: fruitAt.x, z: fruitAt.z, r: 3.4, priority: 2, label: () => this.fruitVendorOk(m) ? t('prompt.fruit', { name: m.name }) : t('prompt.stallEmpty'), action: () => this.fruitVendorOk(m) ? game.places.food({ id: m.id, name: m.name, menu: 'fruit' }) : game.hud.toast(t('prompt.stallEmpty')) });
      game.interact.add({ x: gunsAt.x, z: gunsAt.z, r: 3.4, priority: 2, label: () => this.gunVendorOk(m) ? t('prompt.gunStall', { name: m.name }) : t('prompt.stallEmpty'), action: () => this.gunVendorOk(m) ? game.places.guns({ id: m.id, name: m.name, stock: 'market', priceMul: 0.5 }) : game.hud.toast(t('prompt.stallEmpty')) });
    }
    this.t = 0;
  }
  // a point in the market's frame: x along the road, z toward it
  at(m, lx, lz) {
    const fx = Math.sin(m.yaw), fz = Math.cos(m.yaw), rx = Math.cos(m.yaw), rz = -Math.sin(m.yaw);
    return { x: m.x + rx * lx + fx * lz, z: m.z + rz * lx + fz * lz };
  }
  fruitVendorOk(m) { return !m.vendors || m.vendors[0].alive; }
  gunVendorOk(m) { return !m.vendors || m.vendors[1].alive; }
  update(dt) {
    this.t -= dt; if (this.t > 0) return; this.t = 1;
    const g = this.g, p = g.player.char.pos;
    for (const m of this.list) {
      const d = Math.hypot(p.x - m.x, p.z - m.z);
      if (d < 170 && !m.vendors) {
        const rng = new Rng(Math.floor(g.simTime) + m.x);
        m.vendors = [[-3.4, -0.95], [5.1, -0.95]].map(([lx, lz], i) => {
          const q = this.at(m, lx, lz);
          const n = new Character(g, { kind: 'npc', faction: 'civ', look: { ...randomLook(rng), ...(i ? { shirt: '#2b3140', jacket: '#3a3226' } : { shirt: '#f4efe6' }) }, x: q.x, z: q.z, y: m.y, yaw: m.yaw });
          n.behavior = 'idle'; n.vendor = m.id;
          return g.characters.add(n);
        });
      } else if (d > 240 && m.vendors) {
        for (const n of m.vendors) g.characters.remove(n);
        m.vendors = null;
      }
    }
  }
}
