// Weapons and combat (doc 6.3, 6.4): hitscan small arms with spread and recoil, melee with stealth takedowns,
// thrown items as projectiles, explosions, and gunshot noise that the wanted system and AI can hear.
import * as THREE from 'three';
import { WEAPONS } from '../../data/catalog/weapons.js';
import { clamp, DEG } from '../core/math.js';
import { DynamicGrid } from '../core/spatial.js';

export const WPN = new Map(WEAPONS.map(w => [w.id, w]));
export const SLOTS = ['melee', 'sidearm', 'primary', 'heavy', 'thrown', 'tool'];
export function weaponModel(w) {
  if (!w || w.slot === 'melee' && w.id === 'wpn.unarmed') return null;
  if (w.slot === 'melee') return 'melee';
  if (w.slot === 'sidearm') return 'short';
  if (w.slot === 'primary' || w.slot === 'heavy') return 'long';
  return null;
}

// A character's weapons: one per slot (doc 6.4: two firearms, a melee, throwables, a tool), ammo per weapon.
export class Arsenal {
  constructor() { this.owned = new Map(); this.slot = { melee: 'wpn.unarmed' }; this.current = 'wpn.unarmed'; this.reloadT = 0; this.cool = 0; this.give('wpn.unarmed'); }
  give(id, ammo = null) {
    const w = WPN.get(id); if (!w) return false;
    let e = this.owned.get(id);
    if (!e) { e = { id, mag: w.magazine, ammo: 0, count: 0 }; this.owned.set(id, e); }
    if (w.mode === 'throw') e.count = Math.min((e.count || 0) + (ammo ?? w.carry), w.carry * 3);
    else if (w.magazine) e.ammo = Math.min(e.ammo + (ammo ?? w.magazine * 4), w.magazine * 12);
    // one weapon per slot; bare fists are never lost, and a replaced weapon in hand becomes the new one
    const prev = this.slot[w.slot];
    if (prev && prev !== id) {
      if (prev !== 'wpn.unarmed') this.owned.delete(prev);
      if (this.current === prev) this.current = id;
    }
    this.slot[w.slot] = id;
    return true;
  }
  has(id) { return this.owned.has(id); }
  get weapon() { return WPN.get(this.owned.has(this.current) ? this.current : 'wpn.unarmed'); }
  get entry() { return this.owned.get(this.current) || this.owned.get('wpn.unarmed'); }
  best() { return this.slot.primary || this.slot.sidearm || this.slot.melee || 'wpn.unarmed'; }
  list() { return SLOTS.map(s => this.slot[s]).filter(Boolean); }
  select(id) { if (this.owned.has(id)) { this.current = id; this.reloadT = 0; } }
  cycle(dir) {
    const l = this.list().filter(id => WPN.get(id).slot !== 'tool');
    const i = l.indexOf(this.current);
    this.select(l[(i + dir + l.length) % l.length]);
  }
  canFire() {
    const w = this.weapon, e = this.entry;
    if (this.reloadT > 0 || this.cool > 0) return false;
    if (w.mode === 'melee' || w.mode === 'tool') return true;
    if (w.mode === 'throw') return e.count > 0;
    if (!w.magazine) return true; // sprays and canisters: no magazine to empty
    return e.mag > 0;
  }
  startReload() {
    const w = this.weapon, e = this.entry;
    if (!w.magazine || e.mag >= w.magazine || e.ammo <= 0 || this.reloadT > 0) return false;
    this.reloadT = w.reload; return true;
  }
  update(dt) {
    this.cool = Math.max(0, this.cool - dt);
    if (this.reloadT > 0) {
      this.reloadT -= dt;
      if (this.reloadT <= 0) { const w = this.weapon, e = this.entry; const n = Math.min(w.magazine - e.mag, e.ammo); e.mag += n; e.ammo -= n; this.reloadT = 0; }
    }
  }
  save() { return { cur: this.current, slot: this.slot, owned: [...this.owned.values()] }; }
  load(s) { if (!s) return; this.owned = new Map(s.owned.map(e => [e.id, e])); this.slot = s.slot; this.current = this.owned.has(s.cur) ? s.cur : 'wpn.unarmed'; if (!this.owned.has('wpn.unarmed')) this.owned.set('wpn.unarmed', { id: 'wpn.unarmed', mag: 0, ammo: 0, count: 0 }); }
}

// Registry of everything that can be shot: characters register here every tick.
export class Actors {
  constructor() { this.list = new Set(); this.grid = new DynamicGrid(10); this._q = []; }
  add(a) { this.list.add(a); }
  remove(a) { this.list.delete(a); }
  rebuild() { this.grid.clear(); for (const a of this.list) if (!a.vehicle) this.grid.insert(a, a.pos.x, a.pos.z); }
  near(x, z, r, out = []) { out.length = 0; for (const a of this.grid.query(x, z, r, this._q)) if (Math.hypot(a.pos.x - x, a.pos.z - z) <= r) out.push(a); return out; }
}

const V1 = new THREE.Vector3(), V2 = new THREE.Vector3();

export class Combat {
  constructor(game) {
    this.g = game; this.projectiles = []; this.smokes = [];
    game.events.on('explosion', e => this.explosion(e));
  }
  // Fire the shooter's current weapon from origin `o` toward direction `d` (unit). Returns the first hit.
  fire(shooter, o, d, opts = {}) {
    const ars = shooter.arsenal, w = ars.weapon, e = ars.entry;
    if (!ars.canFire()) { if (w.magazine && e.mag <= 0 && opts.autoReload !== false) ars.startReload(); return null; }
    ars.cool = 60 / w.rpm;
    if (w.mode === 'melee') return this.melee(shooter, w);
    if (w.mode === 'throw') { e.count--; this.throwItem(shooter, w, o, d); if (e.count <= 0) { ars.owned.delete(w.id); delete ars.slot.thrown; ars.select(ars.best()); } return null; }
    if (w.mode === 'tool') return null;
    if (w.magazine) e.mag--;
    const skill = shooter.skill?.(w) ?? 1;
    const moving = Math.min(1, Math.hypot(shooter.vel?.x || 0, shooter.vel?.z || 0) / 5);
    const spread = w.spreadDeg * DEG * (shooter.aiming ? 0.6 : 1.6) * (1 + moving * 0.8) / skill * (opts.spreadMul ?? 1) + (shooter.recoil || 0) * 0.02;
    shooter.recoil = Math.min(3, (shooter.recoil || 0) + w.recoil);
    const range = Math.max(30, (w.range || 40) * 3.2);
    let first = null;
    for (let p = 0; p < (w.pellets || 1); p++) {
      V1.copy(d);
      if (spread > 0) { V1.x += (Math.random() - 0.5) * spread * 2; V1.y += (Math.random() - 0.5) * spread * 2; V1.z += (Math.random() - 0.5) * spread * 2; V1.normalize(); }
      const hit = this.raycast(o, V1, range, shooter);
      const end = hit ? hit.point : V2.copy(o).addScaledVector(V1, range);
      if (p === 0 && this.g.fx) {
        const m = opts.muzzle || o;
        this.g.fx.emit('flash', m.x + d.x * 0.6, m.y + d.y * 0.6, m.z + d.z * 0.6, 1, 0.05);
        if (Math.random() < 0.55) this.g.fx.tracer(m.x + d.x * 0.8, m.y + d.y * 0.8, m.z + d.z * 0.8, end.x, end.y, end.z);
      }
      if (hit) {
        this.applyHit(shooter, w, hit, range);
        if (!first) first = hit;
      }
    }
    // noise: everybody within the radius hears the shot (suppressed weapons are short range)
    const noiseR = [6, 22, 70, 140, 220][w.noise] || 70;
    this.g.events.emit('noise', { x: o.x, z: o.z, r: noiseR, type: 'gunshot', source: shooter, weapon: w });
    this.g.events.emit('weapon:fired', { shooter, w, o, d, hit: first });
    if (ars.entry && ars.entry.mag <= 0 && this.g.config.get('autoReload')) ars.startReload();
    return first;
  }
  // Hitscan against actors, vehicles, buildings and terrain.
  raycast(o, d, range, ignore) {
    let best = null;
    // actors: capsule approximated by a vertical segment (feet to head) with a radius
    const mx = o.x + d.x * range * 0.5, mz = o.z + d.z * range * 0.5;
    for (const a of this.g.actors.near(mx, mz, range * 0.5 + 2)) {
      if (a === ignore || !a.alive || a.vehicle || a === ignore?.ignoreActor) continue;
      const hit = rayCapsule(o, d, a.pos, a.height || 1.75, a.radius || 0.35, range);
      if (hit && (!best || hit.t < best.t)) best = { t: hit.t, actor: a, y: hit.y, part: hit.y - a.pos.y > (a.height || 1.75) * 0.84 ? 'head' : 'body' };
    }
    for (const v of this.g.vehicles.nearby(mx, mz, range * 0.5 + 6)) {
      if (ignore && ignore.vehicle === v) continue;
      const t = rayObb(o, d, v, range);
      if (t !== null && (!best || t < best.t)) best = { t, vehicle: v };
    }
    const wh = this.g.world.colliders.raycast(o.x, o.y, o.z, d.x, d.y, d.z, best ? best.t : range, c => c.tag !== 'tree' || Math.random() < 0.3);
    if (wh && (!best || wh.t < best.t)) best = { t: wh.t, collider: wh.c, nx: wh.nx, nz: wh.nz };
    // terrain: march
    const lim = best ? best.t : range;
    for (let s = 1; s < lim; s += 1.5) {
      const x = o.x + d.x * s, y = o.y + d.y * s, z = o.z + d.z * s;
      if (y < this.g.world.terrain.height(x, z)) { best = { t: s, ground: true }; break; }
    }
    if (best) best.point = new THREE.Vector3().copy(o).addScaledVector(d, best.t);
    return best;
  }
  applyHit(shooter, w, hit, range) {
    const falloff = clamp(1.25 - hit.t / (Math.max(10, w.range) * 2.2), 0.35, 1);
    const p = hit.point, fx = this.g.fx;
    if (hit.actor) {
      let dmg = w.damage * falloff * (hit.part === 'head' ? (hit.actor.named ? 1.6 : 2.5) : 1);
      if (w.damage >= 60 && !hit.actor.named) dmg *= 1.6; // the strongest rifles drop an ordinary person in one shot
      const diff = this.g.config.get('combatDifficulty');
      if (hit.actor.isPlayerSide && shooter && !shooter.isPlayerSide) dmg *= diff === 'story' ? 0.45 : diff === 'hard' ? 1.25 : 0.8;
      if (shooter?.isPlayerSide && hit.actor.isPlayerSide && !this.g.config.get('friendlyFire')) return;
      hit.actor.hurt(dmg, w.lessLethal ? 'lessLethal' : 'bullet', shooter, { part: hit.part, dir: null, weapon: w });
      if (fx) fx.emit(this.g.config.get('reducedGore') ? 'dust' : 'blood', p.x, p.y, p.z, 4, 0.2);
    } else if (hit.vehicle) {
      // a tire: it goes flat (no fire, no explosion); anywhere else: damage, then fire, then the explosion
      const wheel = w.lessLethal ? -1 : hit.vehicle.wheelAt(p);
      if (wheel >= 0) { hit.vehicle.flatten(wheel, shooter); if (fx) fx.emit('dust', p.x, p.y, p.z, 6, 0.3); }
      else hit.vehicle.hurt(w.damage * falloff * 1.2, 'bullet', shooter);
      if (fx) fx.emit('spark', p.x, p.y, p.z, 5, 0.1);
      if (hit.vehicle.driver && Math.random() < 0.08) hit.vehicle.driver.hurt?.(w.damage * 0.5, 'bullet', shooter, {});
    } else if (fx) fx.emit(hit.ground ? 'dust' : 'spark', p.x, p.y, p.z, hit.ground ? 3 : 4, 0.15);
    this.g.events.emit('bullet:impact', { x: p.x, y: p.y, z: p.z, shooter, hit });
  }
  melee(attacker, w) {
    attacker.swingT = 0.35;
    const fx = Math.sin(attacker.yaw), fz = Math.cos(attacker.yaw);
    let best = null, bd = 1e9;
    for (const a of this.g.actors.near(attacker.pos.x, attacker.pos.z, 2.4)) {
      if (a === attacker || !a.alive || a.vehicle) continue;
      const dx = a.pos.x - attacker.pos.x, dz = a.pos.z - attacker.pos.z, d = Math.hypot(dx, dz);
      if (d > 1.9 || (dx * fx + dz * fz) / (d || 1) < 0.45) continue;
      if (d < bd) { bd = d; best = a; }
    }
    if (best) {
      // stealth takedown from behind on an unaware target
      const behind = (Math.sin(best.yaw) * fx + Math.cos(best.yaw) * fz) > 0.4;
      const unaware = !best.alert;
      const lethalTool = w.id !== 'wpn.unarmed';
      let dmg = w.damage * (attacker.meleeMul || 1);
      if (behind && unaware && attacker.stance === 'crouch') { dmg = 999; this.g.events.emit('combat:takedown', { attacker, target: best, lethal: lethalTool }); }
      best.hurt(dmg, lethalTool ? 'melee' : 'fists', attacker, { knock: [fx, fz] });
      this.g.events.emit('noise', { x: attacker.pos.x, z: attacker.pos.z, r: 12, type: 'fight', source: attacker });
    }
    return best;
  }
  throwItem(thrower, w, o, d) {
    const p = { w, thrower, pos: o.clone().addScaledVector(d, 0.6), vel: d.clone().multiplyScalar(17).add(new THREE.Vector3(0, 4.5, 0)), t: 0 };
    p.mesh = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshStandardMaterial({ color: w.id === 'wpn.molotov' ? '#7a4a20' : '#3a4a2a' }));
    this.g.scene.add(p.mesh);
    this.projectiles.push(p);
    this.g.events.emit('noise', { x: o.x, z: o.z, r: 10, type: 'throw', source: thrower });
  }
  update(dt) {
    const W = this.g.world;
    this.projectiles = this.projectiles.filter(p => {
      p.t += dt; p.vel.y -= 9.81 * dt;
      p.pos.addScaledVector(p.vel, dt);
      const gy = W.groundAt(p.pos.x, p.pos.z, p.pos.y + 0.5).y;
      if (p.pos.y < gy + 0.1) { p.pos.y = gy + 0.1; p.vel.y *= -0.35; p.vel.x *= 0.6; p.vel.z *= 0.6; if (p.w.id === 'wpn.molotov') p.t = 99; }
      p.mesh.position.copy(p.pos);
      const fuse = p.w.id === 'wpn.molotov' ? 99 : 2.4;
      if (p.t >= fuse) { this.detonate(p); this.g.scene.remove(p.mesh); return false; }
      return true;
    });
    this.smokes = this.smokes.filter(s => { s.t -= dt; if (this.g.fx && Math.random() < 0.6) this.g.fx.emit('smoke', s.x, s.y + 1, s.z, 1, 6); return s.t > 0; });
  }
  detonate(p) {
    const { x, y, z } = p.pos, id = p.w.id;
    if (id === 'wpn.grenade_smoke') { this.smokes.push({ x, y, z, t: 18, r: 8 }); return; }
    if (id === 'wpn.grenade_flash') {
      for (const a of this.g.actors.near(x, z, 12)) if (a !== this.g.player?.char) a.stun = Math.max(a.stun || 0, 4);
      this.g.fx?.emit('boom', x, y + 1, z, 2, 1);
      this.g.events.emit('noise', { x, z, r: 80, type: 'explosion', source: p.thrower });
      this.g.events.emit('flashbang', { x, y, z });
      return;
    }
    if (id === 'wpn.molotov') { this.g.events.emit('explosion', { x, y, z, radius: 4, damage: 40, fire: true, source: p.thrower }); return; }
    this.g.events.emit('explosion', { x, y, z, radius: 6.5, damage: p.w.damage * 1.5, source: p.thrower });
  }
  explosion(e) {
    const { x, y, z, radius, damage, source } = e;
    this.g.fx?.explosion(x, y, z, radius / 6);
    for (const a of this.g.actors.near(x, z, radius)) {
      const d = Math.hypot(a.pos.x - x, a.pos.z - z);
      a.hurt(damage * (1 - d / radius), e.fire ? 'fire' : 'explosion', source, { knock: [(a.pos.x - x) / (d || 1), (a.pos.z - z) / (d || 1)] });
    }
    for (const v of this.g.vehicles.nearby(x, z, radius)) {
      if (v === e.vehicle) continue;
      const d = Math.hypot(v.pos.x - x, v.pos.z - z);
      v.hurt(damage * 6 * (1 - d / (radius + v.radius)), 'explosion', source);
      v.vel.x += (v.pos.x - x) / (d || 1) * 4; v.vel.z += (v.pos.z - z) / (d || 1) * 4; v.vy += 3;
    }
    this.g.events.emit('noise', { x, z, r: 260, type: 'explosion', source });
    const pd = this.g.camera.position.distanceTo(new THREE.Vector3(x, y, z));
    this.g.cameraRig?.addShake(clamp(1.5 - pd / 60, 0, 1.2));
  }
  smokeBlocks(ax, az, bx, bz) {
    for (const s of this.smokes) {
      const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
      const t = clamp(((s.x - ax) * dx + (s.z - az) * dz) / l2, 0, 1);
      if (Math.hypot(ax + dx * t - s.x, az + dz * t - s.z) < s.r) return true;
    }
    return false;
  }
}

function rayCapsule(o, d, base, h, r, maxT) {
  // closest approach between the ray and the vertical segment [base, base + h]
  const ox = o.x - base.x, oz = o.z - base.z;
  const a = d.x * d.x + d.z * d.z; if (a < 1e-8) return null;
  const b = ox * d.x + oz * d.z, c = ox * ox + oz * oz - r * r;
  const disc = b * b - a * c; if (disc < 0) return null;
  const t = (-b - Math.sqrt(disc)) / a;
  if (t < 0 || t > maxT) return null;
  const y = o.y + d.y * t;
  if (y < base.y - 0.05 || y > base.y + h) return null;
  return { t, y };
}
function rayObb(o, d, v, maxT) {
  const c = Math.cos(v.yaw), s = Math.sin(v.yaw);
  const px = o.x - v.pos.x, pz = o.z - v.pos.z;
  // local: x = right (c, -s), z = forward (s, c)
  const lx = px * c - pz * s, lz = px * s + pz * c, dx = d.x * c - d.z * s, dz = d.x * s + d.z * c;
  const hx = v.dims.wid / 2, hz = v.dims.len / 2;
  let t0 = 0, t1 = maxT;
  for (const [oo, dd, h] of [[lx, dx, hx], [lz, dz, hz]]) {
    if (Math.abs(dd) < 1e-9) { if (oo < -h || oo > h) return null; continue; }
    let ta = (-h - oo) / dd, tb = (h - oo) / dd; if (ta > tb) [ta, tb] = [tb, ta];
    t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) return null;
  }
  const y = o.y + d.y * t0;
  if (y < v.pos.y || y > v.pos.y + v.dims.h + 0.2) return null;
  return t0;
}
