// People: pedestrians, drivers, cops, and the kick.
import * as THREE from 'three';
import { G, clamp, rand, pick, dist2 } from './state.js';
import { makePerson, mat, ARCHETYPE_KEYS } from './models.js';

let nextId = 1;
const MAX_PEDS = () => (G.crowd === 'high' ? 26 : 12);

export class Ped {
  constructor(x, z, opts = {}) {
    this.id = nextId++;
    this.pos = new THREE.Vector3(x, 0, z);
    this.yaw = rand(0, Math.PI * 2);
    this.state = opts.state || 'walk';
    this.cop = !!opts.cop;
    this.health = 100;
    this.speed = rand(1.1, 2.0);
    this.timer = rand(1, 5);
    this.walkPhase = rand(0, 6.28);
    this.vehicle = opts.vehicle || null;
    this.vel = new THREE.Vector3();
    this.spin = 0;
    this.deadTimer = 0;
    this.kickCooldown = 0;
    const look = opts.look || (this.cop ? { cop: true } : { archetype: ARCHETYPE_KEYS[Math.floor(Math.random() * ARCHETYPE_KEYS.length)] });
    const m = makePerson(look);
    this.group = m.group;
    this.limbs = m.limbs;
    this.group.position.copy(this.pos);
    this.group.rotation.y = this.yaw;
    this.group.userData.ped = this;
    G.scene.add(this.group);
    G.peds.push(this);
    if (this.state === 'drive') this.group.visible = false;
  }

  get alive() {
    return this.state !== 'ko';
  }

  exitVehicle(v) {
    this.vehicle = null;
    this.state = 'grabbed';
    this.timer = 9;
    this.group.visible = true;
    const side = new THREE.Vector3(Math.cos(v.yaw), 0, -Math.sin(v.yaw)).multiplyScalar(v.width / 2 + 0.7);
    this.pos.set(v.pos.x + side.x, v.pos.y, v.pos.z + side.z);
    this.group.position.copy(this.pos);
    this.group.rotation.set(0, v.yaw + Math.PI, 0);
    this.yaw = v.yaw + Math.PI;
    if (G.world.isWater(this.pos.x, this.pos.z)) {
      this.state = 'swim';
      this.timer = 14;
      this.pos.y = 0.2;
    }
  }

  hit(dmg, dir) {
    if (this.state === 'ko') return;
    this.health -= dmg;
    if (this.health <= 0) this.ko(dir);
    else {
      this.state = 'flee';
      this.timer = 8;
      if (dir) this.vel.copy(dir).multiplyScalar(2);
    }
  }

  ko(dir) {
    if (this.state === 'ko') return;
    this.state = 'ko';
    this.deadTimer = 0;
    this.group.rotation.z = Math.PI / 2 * (Math.random() < 0.5 ? 1 : -1);
    this.group.rotation.x = 0.1;
    this.group.position.y = 0.25;
    if (dir) this.group.position.x += dir.x * 0.6;
    this.stars = this.makeStars();
  }

  makeStars() {
    const g = new THREE.Group();
    const m = mat(0xffd34d, { emissive: 0xffb300, ei: 1.4 });
    for (let i = 0; i < 4; i++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), m);
      s.position.set(Math.cos(i * 1.57) * 0.28, 1.9, Math.sin(i * 1.57) * 0.28);
      g.add(s);
    }
    this.group.add(g);
    return g;
  }

  kick(dir) {
    if (this.state === 'ko' || this.state === 'drive') return;
    this.state = 'air';
    this.vel.copy(dir).multiplyScalar(11);
    this.vel.y = 5.2;
    this.spin = rand(-7, 7);
    this.group.rotation.z = 0;
  }

  land() {
    const water = G.world.isWater(this.pos.x, this.pos.z);
    this.pos.y = water ? 0.25 : G.world.groundY(this.pos.x, this.pos.z);
    this.group.position.y = this.pos.y;
    if (water) {
      this.state = 'swim';
      this.timer = 14;
      G.flags.splashAt = { x: this.pos.x, z: this.pos.z, t: G.time };
    } else {
      this.state = 'ko';
      this.deadTimer = 0;
      this.group.rotation.z = Math.PI / 2;
      this.stars = this.makeStars();
    }
    this.vel.set(0, 0, 0);
    this.spin = 0;
  }

  update(dt) {
    this.kickCooldown = Math.max(0, this.kickCooldown - dt);
    if (this.state === 'drive') {
      if (this.vehicle) {
        this.pos.copy(this.vehicle.pos);
        this.group.position.copy(this.pos);
      }
      return;
    }

    if (this.state === 'air') {
      this.deckY = undefined;
      this.vel.y -= 20 * dt;
      this.pos.x += this.vel.x * dt;
      this.pos.y += this.vel.y * dt;
      this.pos.z += this.vel.z * dt;
      this.group.rotation.z += this.spin * dt;
      this.group.position.copy(this.pos);
      const ground = G.world.isWater(this.pos.x, this.pos.z) ? 0 : G.world.groundY(this.pos.x, this.pos.z);
      if (this.pos.y <= ground + 0.3 && this.vel.y < 0) this.land();
      return;
    }

    if (this.state === 'ko') {
      this.deadTimer += dt;
      if (this.stars) this.stars.rotation.y += dt * 2.4;
      if (this.deadTimer > 14) this.remove();
      return;
    }

    if (this.state === 'swim') {
      this.timer -= dt;
      this.pos.x += Math.sin(this.yaw) * 1.1 * dt;
      this.pos.z += Math.cos(this.yaw) * 1.1 * dt;
      this.pos.y = 0.1 + Math.sin(G.time * 2 + this.id) * 0.06;
      this.group.position.copy(this.pos);
      this.group.rotation.z = 0.1;
      if (this.timer < 0) this.remove();
      return;
    }

    if (this.state === 'grabbed') {
      this.timer -= dt;
      const P = G.player;
      if (P) {
        const want = Math.atan2(P.pos.x - this.pos.x, P.pos.z - this.pos.z);
        this.yaw = want;
        this.group.rotation.y = want;
      }
      if (this.timer < 0) { this.state = 'flee'; this.timer = 6; }
      return;
    }

    // walking / fleeing / cop
    const P = G.player;
    let moving = false;
    if (this.cop && P && G.wanted > 0) {
      const d = dist2(this.pos.x, this.pos.z, P.pos.x, P.pos.z);
      const want = Math.atan2(P.pos.x - this.pos.x, P.pos.z - this.pos.z);
      this.yaw = want;
      if (d > 22) { this.pos.x += Math.sin(this.yaw) * 5.2 * dt; this.pos.z += Math.cos(this.yaw) * 5.2 * dt; moving = true; }
      else if (d < 12) { this.pos.x -= Math.sin(this.yaw) * 2.4 * dt; this.pos.z -= Math.cos(this.yaw) * 2.4 * dt; moving = true; }
      if (G.time - (this.lastShot || 0) > 1.0 && d < 42) {
        this.lastShot = G.time;
        import('./combat.js').then(({ copShoot }) => copShoot(this));
      }
    } else if (this.state === 'flee' && P) {
      this.timer -= dt;
      const away = Math.atan2(this.pos.x - P.pos.x, this.pos.z - P.pos.z);
      this.yaw = away;
      this.pos.x += Math.sin(away) * 4.6 * dt;
      this.pos.z += Math.cos(away) * 4.6 * dt;
      moving = true;
      if (this.timer < 0) this.state = 'walk';
    } else {
      this.timer -= dt;
      if (this.timer < 0) {
        this.timer = rand(2, 6);
        this.state = Math.random() < 0.35 ? 'idle' : 'walk';
        this.yaw = rand(0, Math.PI * 2);
      }
      if (this.state === 'walk') {
        const step = this.speed * dt;
        const nx = this.pos.x + Math.sin(this.yaw) * step;
        const nz = this.pos.z + Math.cos(this.yaw) * step;
        if (!G.world.collide(nx, nz, 0.3) && !G.world.isWater(nx, nz)) {
          this.pos.x = nx;
          this.pos.z = nz;
          moving = true;
        } else {
          this.yaw += Math.PI * rand(0.4, 0.9);
        }
      }
    }

    const gy = this.deckY !== undefined ? this.deckY : G.world.groundY(this.pos.x, this.pos.z);
    this.pos.y = gy;
    this.group.position.copy(this.pos);
    this.group.rotation.y = this.yaw;
    if (moving) this.walkPhase += dt * (this.state === 'flee' ? 14 : 8);
    const swing = moving ? Math.sin(this.walkPhase) * 0.65 : 0;
    this.limbs.legL.rotation.x = swing;
    this.limbs.legR.rotation.x = -swing;
    this.limbs.armL.rotation.x = -swing * 0.8;
    this.limbs.armR.rotation.x = swing * 0.8;
    if (this.state === 'idle') {
      this.limbs.armL.rotation.x *= 0.9;
      this.limbs.armR.rotation.x *= 0.9;
    }
  }

  remove() {
    G.scene.remove(this.group);
    const i = G.peds.indexOf(this);
    if (i >= 0) G.peds.splice(i, 1);
    if (this.vehicle) {
      this.vehicle.driver = null;
      this.vehicle = null;
    }
  }
}

export function spawnPed(x, z, opts = {}) {
  return new Ped(x, z, opts);
}

export function spawnDriver(v) {
  if (v.driver) return v.driver;
  const p = new Ped(v.pos.x, v.pos.z, { state: 'drive', vehicle: v, cop: v.police });
  v.driver = p;
  return p;
}

export function nearestPed(pos, maxDist = 3, filter) {
  let best = null;
  let bestD = maxDist;
  for (const p of G.peds) {
    if (filter && !filter(p)) continue;
    const d = dist2(pos.x, pos.z, p.pos.x, p.pos.z);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

export function updatePeds(dt) {
  for (let i = G.peds.length - 1; i >= 0; i--) G.peds[i].update(dt);

  // scare people with gunfire
  if (G.flags.shotTime && G.time - G.flags.shotTime < 1.6 && G.player) {
    for (const p of G.peds) {
      if (p.state === 'walk' || p.state === 'idle') {
        if (dist2(p.pos.x, p.pos.z, G.player.pos.x, G.player.pos.z) < 45) {
          p.state = 'flee';
          p.timer = 6;
        }
      }
    }
  }

  // keep the street populated around the player
  const P = G.player;
  if (!P || G.mode !== 'play') return;
  let locals = 0;
  for (const p of G.peds) {
    if (p.state === 'drive' || p.state === 'grabbed') { locals++; continue; }
    const d = dist2(p.pos.x, p.pos.z, P.pos.x, P.pos.z);
    if (d < 150) locals++;
    else if (d > 220 && p.state !== 'air' && p.deckY === undefined) p.remove();
  }
  if (locals < MAX_PEDS() && Math.random() < dt * 1.5) {
    for (let tries = 0; tries < 8; tries++) {
      const a = rand(0, Math.PI * 2);
      const r = rand(45, 95);
      const x = P.pos.x + Math.cos(a) * r;
      const z = P.pos.z + Math.sin(a) * r;
      if (G.world.collide(x, z, 0.5) || G.world.isWater(x, z)) continue;
      spawnPed(x, z);
      break;
    }
  }
}

export function kickPed(ped, dir) {
  if (!ped) return false;
  ped.kick(dir);
  G.stats.kicked++;
  return true;
}
