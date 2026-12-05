// Character (doc 6.1): one human controller shared by Camila, Wade, the partner, pedestrians, police and crews.
// A controller (player input or an AI brain) writes `intent`; update() does human-scale physics: walk, jog, sprint,
// crouch, jump, vault, mantle, swim, dive, fall damage, seats in vehicles, damage and death.
import * as THREE from 'three';
import { PLAYER } from '../../data/tunables/player.js';
import { clamp, lerp, damp, dampAngle, approach, wrapAngle } from '../core/math.js';
import { Arsenal, weaponModel } from '../combat/weapons.js';
import { pushCircle } from '../core/spatial.js';

let CID = 1;
const tmpG = {}, tmpPush = { nx: 0, nz: 0, hit: null }, cand = [];

export class Character {
  constructor(game, o) {
    this.g = game; this.uid = CID++;
    this.id = o.id || 'npc' + this.uid; this.kind = o.kind || 'ped'; this.name = o.name || '';
    this.faction = o.faction || 'civ'; this.isPlayerSide = o.faction === 'player';
    this.named = !!o.named; this.mission = o.mission || null;
    this.lead = o.lead || null;
    this.look = o.look;
    this.model = game.humans.alloc(this.look);
    this.pos = new THREE.Vector3(o.x || 0, o.y ?? 0, o.z || 0);
    if (o.y === undefined) this.pos.y = game.world.groundAt(this.pos.x, this.pos.z, 1e9).y;
    this.prevPos = this.pos.clone(); this.vel = new THREE.Vector3(); this.vy = 0;
    this.yaw = o.yaw || 0; this.prevYaw = this.yaw;
    this.radius = PLAYER.radius; this.height = PLAYER.height * (this.look.height || 1);
    this.maxHealth = o.health || PLAYER.health; this.health = this.maxHealth; this.armor = o.armor || 0;
    this.alive = true; this.downed = false; this.deadT = 0; this.stun = 0; this.knockT = 0;
    this.stance = 'stand'; this.onGround = true; this.swimming = false; this.diving = false; this.breath = PLAYER.breath;
    this.stamina = 1;
    this.arsenal = new Arsenal();
    this.intent = { mx: 0, mz: 0, speed: 0, crouch: false, jump: false, aim: false, faceYaw: null, sprint: false };
    this.phase = Math.random() * 6; this.animSpeed = 0; this.aimBlend = 0; this.aimPitch = 0; this.swingT = 0; this.recoil = 0;
    this.vehicle = null; this.seat = -1;
    this.noise = 0; this.alert = false;
    this.lastHurt = -99; this.lastAttacker = null;
    this.mantle = null; this.fallStartY = this.pos.y;
    this.meleeMul = this.lead?.meleeMul || 1;
    this.speedMul = o.speedMul || 1;
    game.actors.add(this);
  }
  skill(w) { if (!this.lead) return this.kind === 'cop' ? 0.85 : 0.8; return w.slot === 'sidearm' ? this.lead.pistolSkill : w.class === 'Shotgun' ? this.lead.shotgunSkill : 1; }
  // ------------------------------------------------------------------ damage
  hurt(amount, type = 'bullet', source = null, info = {}) {
    if (!this.alive || amount <= 0) return;
    if (this.invuln) return;
    if (type === 'lessLethal') { this.stun = Math.max(this.stun, 3.5); amount *= 0.4; }
    if (this.armor > 0 && (type === 'bullet' || type === 'explosion')) {
      const absorb = Math.min(this.armor, amount * 0.7);
      this.armor -= absorb; amount -= absorb;
    }
    this.health -= amount;
    this.lastHurt = this.g.simTime; this.lastAttacker = source || this.lastAttacker;
    if (info.knock && (type === 'explosion' || type === 'melee' || type === 'fists' || type === 'vehicle')) {
      const k = type === 'explosion' ? 6 : type === 'vehicle' ? Math.min(12, amount * 0.15) : 1.8;
      this.vel.x += info.knock[0] * k; this.vel.z += info.knock[1] * k; if (type !== 'fists') this.vy = Math.max(this.vy, k * 0.35);
      if (type === 'vehicle' || type === 'explosion' || (type === 'fists' && amount > 20)) this.knockT = 1.4;
    }
    this.g.events.emit('actor:hurt', { actor: this, amount, type, source, info });
    if (this.health <= 0) {
      this.health = 0;
      if (this.kind === 'lead' && !this.isPlayer && !this.mission?.mustSurvive) { this.down(source); return; }
      this.die(source, type);
    }
  }
  down(source) {
    if (this.downed) return;
    this.downed = true; this.health = 1; this.downT = 0; this.stance = 'down';
    if (this.vehicle) this.g.events.emit('char:forceExit', this);
    this.g.events.emit('actor:downed', { actor: this, source });
  }
  revive() { if (!this.downed) return; this.downed = false; this.health = this.maxHealth * 0.4; this.stance = 'stand'; this.g.events.emit('actor:revived', { actor: this }); }
  die(source, type) {
    if (!this.alive) return;
    this.alive = false; this.deadT = 0; this.downed = false;
    if (this.vehicle) this.g.events.emit('char:forceExit', this);
    this.g.events.emit('actor:died', { actor: this, source, type });
  }
  // ------------------------------------------------------------------ physics
  update(dt) {
    this.prevPos.copy(this.pos); this.prevYaw = this.yaw;
    // people placed in a room (sitting at a table, behind a desk) stay put until something knocks them over
    if (this.frozen && this.alive && !this.downed && !(this.knockT > 0) && !this.vehicle) return;
    this.arsenal.update(dt);
    this.recoil = Math.max(0, this.recoil - dt * 4);
    this.swingT = Math.max(0, this.swingT - dt);
    if (this.vehicle) { this.rideStep(dt); return; }
    if (!this.alive) { this.deadT += dt; this.fallStep(dt, true); return; }
    if (this.downed) { this.downT += dt; this.fallStep(dt, true); return; }
    if (this.stun > 0) this.stun -= dt;
    if (this.knockT > 0) { this.knockT -= dt; this.fallStep(dt, false); return; }
    if (this.mantle) { this.mantleStep(dt); return; }
    const P = PLAYER, I = this.intent, W = this.g.world;
    const water = W.waterLevel();
    W.groundAt(this.pos.x, this.pos.z, this.pos.y + P.stepUp, P.stepUp + 0.1, tmpG);
    const ground = tmpG.y;
    const depth = water - ground;
    // swimming state
    const wasSwim = this.swimming;
    this.swimming = depth > P.swimDepth && this.pos.y < water - P.swimDepth + 0.6;
    if (this.swimming && !wasSwim) { this.g.events.emit('char:splash', this); this.vy = 0; }
    // target speed
    const stunned = this.stun > 0;
    let base = I.speed;
    if (this.swimming) base = Math.min(base, I.sprint ? P.swimSprint : P.swim);
    else if (I.crouch) base = Math.min(base, P.crouch);
    else if (I.aim) base = Math.min(base, P.aimWalk);
    if (stunned) base *= 0.25;
    // stamina: soft slowdown after a long sprint (doc 6.1)
    const stMode = this.g.config.get('stamina');
    if (I.sprint && base > P.jog + 0.1 && this.isPlayer && stMode !== 'off') {
      this.stamina = Math.max(0, this.stamina - dt / (stMode === 'harder' && this.g.weather.preset === 'weather.heat_advisory' ? 12 : P.sprintStamina));
      if (this.stamina < 0.2) base = lerp(P.jog, base, this.stamina / 0.2);
    } else this.stamina = Math.min(1, this.stamina + dt / P.staminaRegen);
    const speed = base * this.speedMul * (this.lead && base > P.jog ? this.lead.sprintMul : 1);
    const mlen = Math.hypot(I.mx, I.mz);
    const tx = mlen > 0.01 ? (I.mx / Math.max(1, mlen)) * speed : 0, tz = mlen > 0.01 ? (I.mz / Math.max(1, mlen)) * speed : 0;
    const acc = this.onGround || this.swimming ? P.accelGround : P.accelAir;
    this.vel.x = approach(this.vel.x, tx, acc * dt); this.vel.z = approach(this.vel.z, tz, acc * dt);
    // facing
    if (I.faceYaw !== null && I.faceYaw !== undefined) this.yaw = dampAngle(this.yaw, I.faceYaw, 18, dt);
    else if (mlen > 0.05) this.yaw = dampAngle(this.yaw, Math.atan2(I.mx, I.mz), this.swimming ? 4 : 11, dt);
    // stance
    this.stance = this.swimming ? 'swim' : I.crouch ? 'crouch' : I.handsUp ? 'handsup' : I.cower ? 'cower' : I.dance ? 'dance' : 'stand';
    // vertical
    if (this.swimming) {
      this.diving = !!I.crouch && this.isPlayer;
      const targetY = this.diving ? Math.max(ground + 0.3, water - 3.5) : water - P.swimDepth + 0.15;
      this.pos.y = damp(this.pos.y, targetY, this.diving ? 1.2 : 6, dt); this.vy = 0;
      this.breath = this.diving ? Math.max(0, this.breath - dt) : Math.min(P.breath, this.breath + dt * 6);
      if (this.breath <= 0) this.hurt(dt * 25, 'drown');
      this.onGround = false;
    } else {
      if (I.jump && this.onGround && !I.crouch) {
        if (!this.tryMantle()) { this.vy = P.jump; this.onGround = false; this.g.events.emit('char:jump', this); }
      }
      this.vy = Math.max(-P.maxFall, this.vy - P.gravity * dt);
      this.pos.y += this.vy * dt;
    }
    // horizontal move with collisions
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
    this.collide(dt);
    // ground
    if (!this.swimming) {
      W.groundAt(this.pos.x, this.pos.z, this.pos.y + P.stepUp, P.stepUp + 0.1, tmpG);
      const gy = tmpG.y;
      this.groundType = tmpG.type;
      if (this.pos.y <= gy + 0.02 || (this.onGround && this.vy <= 0 && this.pos.y - gy < 0.45)) {
        if (!this.onGround) this.land(this.fallStartY - gy, -this.vy);
        this.pos.y = gy; this.vy = 0; this.onGround = true; this.fallStartY = gy;
      } else {
        if (this.onGround) this.fallStartY = this.pos.y;
        this.onGround = false;
        this.fallStartY = Math.max(this.fallStartY, this.pos.y);
      }
    }
    // animation
    const hs = Math.hypot(this.vel.x, this.vel.z);
    this.animSpeed = damp(this.animSpeed, hs, 10, dt);
    this.phase += dt * hs * (hs > 4.5 ? 2.2 : 2.9);
    this.aimBlend = damp(this.aimBlend, I.aim ? 1 : 0, 14, dt);
    // stealth noise radius: sprinting is loud, crouching is quiet
    const nm = this.lead?.noiseMul || 1;
    this.noise = (hs < 0.3 ? 0 : I.crouch ? 2.5 : hs > 5 ? 16 : hs > 2.5 ? 8 : 4) * nm * (this.groundType === 'deck' ? 1.3 : 1);
  }
  land(fallH, speed) {
    const P = PLAYER;
    if (speed > P.fallDamageSpeed) {
      const dmg = (speed - P.fallDamageSpeed) * 9 * (this.lead?.landHeavy || 1);
      if (speed > P.fallDeathSpeed) this.hurt(999, 'fall'); else this.hurt(dmg, 'fall');
      this.g.cameraRig?.addShake(0.3);
    }
    this.g.events.emit('char:land', { c: this, speed });
  }
  collide(dt) {
    const W = this.g.world;
    W.colliders.resolveCircle(this.pos, this.radius, this.height - 0.3, tmpPush);
    if (tmpPush.hit) {
      const vn = this.vel.x * tmpPush.nx + this.vel.z * tmpPush.nz;
      if (vn < 0) { this.vel.x -= vn * tmpPush.nx; this.vel.z -= vn * tmpPush.nz; }
    }
    // vehicles are solid
    for (const v of this.g.vehicles.nearby(this.pos.x, this.pos.z, 6, cand)) {
      if (v.kind === 'heli' && !v.grounded) continue;
      if (this.pos.y > v.pos.y + v.dims.h + 1.2 || this.pos.y + this.height < v.pos.y) continue; // (even mid-jump over a roof)
      const c = Math.cos(v.yaw), s = Math.sin(v.yaw);
      const box = { type: 0, x: v.pos.x, z: v.pos.z, hx: v.dims.wid / 2, hz: v.dims.len / 2, c, s };
      const p = pushCircle(box, this.pos.x, this.pos.z, this.radius);
      if (p) {
        this.pos.x += p.x; this.pos.z += p.z;
        const rel = (v.vel.x - this.vel.x) * -p.nx + (v.vel.z - this.vel.z) * -p.nz;
        if (rel > 4.5 && v.driver !== this) this.hitByVehicle(v, rel, p);
        // cars and bikes are never something to stand on: walking or jumping into one just bumps you off it
      }
    }
  }
  hitByVehicle(v, rel, p) {
    const dmg = (rel - 4) * 9;
    this.hurt(dmg, 'vehicle', v.driver, { knock: [-p.nx * 0.6 + v.vel.x / (v.speed || 1) * 0.6, -p.nz * 0.6 + v.vel.z / (v.speed || 1) * 0.6] });
    this.g.events.emit('char:runOver', { c: this, v, speed: rel });
  }
  // Vault a low obstacle or mantle onto a ledge in front (fences, crates, low walls, container stacks).
  tryMantle() {
    const W = this.g.world, P = PLAYER;
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    const hit = W.colliders.raycast(this.pos.x, this.pos.y + 0.5, this.pos.z, fx, 0, fz, 1.1, c => c.tag !== 'tree');
    if (!hit) return false;
    const top = hit.c.y1, rel = top - this.pos.y;
    if (rel < 0.45 || rel > P.climbHeight) return false;
    const thin = hit.c.type === 0 && Math.min(hit.c.hx, hit.c.hz) < 0.6;
    if (thin && rel <= P.vaultHeight) {
      // vault over
      const tx = this.pos.x + fx * (hit.t + Math.min(hit.c.hx, hit.c.hz) * 2 + 0.9), tz = this.pos.z + fz * (hit.t + Math.min(hit.c.hx, hit.c.hz) * 2 + 0.9);
      const gy = W.groundAt(tx, tz, top + 0.5).y;
      this.mantle = { t: 0, dur: 0.42 * (this.lead?.vaultMul || 1), from: this.pos.clone(), to: new THREE.Vector3(tx, gy, tz), peak: top + 0.35 };
    } else if (hit.c.walkable || rel <= P.vaultHeight) {
      const tx = this.pos.x + fx * (hit.t + 0.7), tz = this.pos.z + fz * (hit.t + 0.7);
      this.mantle = { t: 0, dur: 0.6 * (this.lead?.vaultMul || 1), from: this.pos.clone(), to: new THREE.Vector3(tx, top, tz), peak: top + 0.15 };
    } else return false;
    this.g.events.emit('char:vault', this);
    return true;
  }
  mantleStep(dt) {
    const m = this.mantle; m.t += dt;
    const k = Math.min(1, m.t / m.dur);
    this.pos.x = lerp(m.from.x, m.to.x, k); this.pos.z = lerp(m.from.z, m.to.z, k);
    this.pos.y = k < 0.5 ? lerp(m.from.y, m.peak, k * 2) : lerp(m.peak, m.to.y, (k - 0.5) * 2);
    this.vel.set(0, 0, 0); this.vy = 0; this.stance = 'crouch';
    if (k >= 1) { this.mantle = null; this.onGround = true; this.fallStartY = this.pos.y; this.stance = 'stand'; }
  }
  fallStep(dt, lying) {
    const W = this.g.world;
    this.vy -= PLAYER.gravity * dt;
    this.pos.y += this.vy * dt;
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
    this.vel.multiplyScalar(Math.exp(-dt * 3));
    W.colliders.resolveCircle(this.pos, this.radius, 1.2, tmpPush);
    const gy = W.groundAt(this.pos.x, this.pos.z, this.pos.y + 0.6).y;
    const water = W.waterLevel();
    if (this.pos.y < gy) { this.pos.y = gy; this.vy = 0; }
    if (!lying && this.pos.y < water - 0.8) this.pos.y = water - 0.8;
    if (lying && water - gy > 1.0) this.pos.y = Math.max(this.pos.y, water - 0.35); // bodies float
  }
  rideStep(dt) {
    const v = this.vehicle;
    v.seatWorld(this.seat, this.pos);
    this.yaw = v.yaw; this.vel.copy(v.vel);
    const bike = v.kind === 'moto' || v.kind === 'bicycle';
    this.stance = bike ? 'ride' : this.seat === 0 ? 'drive' : 'passenger';
    this.phase += dt * (v.kind === 'bicycle' ? Math.abs(v.speedSigned) * 1.4 : 0);
    this.onGround = true; this.swimming = false; this.noise = 0;
  }
  // ------------------------------------------------------------------ visuals
  pose(alpha = 1, interp = false) {
    const h = this.model; if (!h) return;
    const x = interp ? lerp(this.prevPos.x, this.pos.x, alpha) : this.pos.x;
    const y = interp ? lerp(this.prevPos.y, this.pos.y, alpha) : this.pos.y;
    const z = interp ? lerp(this.prevPos.z, this.pos.z, alpha) : this.pos.z;
    const yaw = interp ? this.prevYaw + wrapAngle(this.yaw - this.prevYaw) * alpha : this.yaw;
    const v = this.vehicle;
    if (v && ((v.kind === 'car' || v.kind === 'heli' || v.kind === 'plane') && this.hiddenInVehicle || this.seat >= (v.dims.seatsShown ?? 99))) { this.g.humans.hide(h); return; }
    const w = this.arsenal.weapon;
    const showWeapon = (this.aimBlend > 0.05 || this.holster === false || this.swingT > 0) && !v ? weaponModel(w) : null;
    let stance = this.stance;
    if (this.knockT > 0) stance = 'down';
    // seated in a car with a measured cabin: recline, and shrink a little if needed so the head stays under the roof
    let fit = 1, seatLean, yAdj = 0;
    if (v && v.kind === 'car' && v.dims.seatTop) {
      const hs = this.look.height || 1, hip = v.dims.seatY - 0.08;
      seatLean = v.dims.seatLean ?? -0.12;
      fit = Math.min(1, (v.dims.seatTop - hip) / (hs * (0.35 + 0.64 * Math.cos(seatLean)))); // hip to the top of the head
      yAdj = h.user ? 0 : 0.42 * (1 - hs * fit); // keep the hips on the seat (the Blender characters place theirs)
    }
    const deadK = !this.alive ? Math.min(1, this.deadT * 2.2) : 0;
    this.g.humans.pose(h, {
      x, y: y + yAdj, z, yaw: v ? yaw : yaw, phase: this.phase, fit, seatLean, speed: v ? (v.kind === 'bicycle' ? Math.abs(v.speedSigned) : 0) : this.animSpeed,
      stance: v ? (v.kind === 'moto' || v.kind === 'bicycle' ? 'ride' : this.seat === 0 ? 'drive' : 'passenger') : this.sitY != null && this.alive && !this.downed && !(this.knockT > 0) ? 'sit' : stance,
      seatY: v ? (v.kind === 'moto' || v.kind === 'bicycle' ? 0.55 : 0.42) : this.sitY ?? undefined,
      aim: this.aimBlend, aimPitch: this.aimPitch, weapon: showWeapon, dead: deadK, swing: this.swingT > 0 ? 1 - this.swingT / 0.35 : 0,
      lean: v && (v.kind === 'moto' || v.kind === 'bicycle') ? 0 : 0,
    });
    if (v && (v.kind === 'moto' || v.kind === 'bicycle')) {
      // tilt the rider with the bike: rebuild with the bike's roll by offsetting position
      void 0;
    }
  }
  // Put this person in a different body (the player's chosen character); the old model goes back to its pool.
  setLook(look) {
    if (this.model) this.g.humans.release(this.model);
    this.look = look;
    this.model = this.g.humans.alloc(look);
    this.height = PLAYER.height * (look.height || 1);
  }
  dispose() {
    this.g.actors.remove(this);
    if (this.model) { this.g.humans.release(this.model); this.model = null; }
    this.disposed = true;
  }
}
