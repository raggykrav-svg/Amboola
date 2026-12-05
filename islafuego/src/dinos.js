// The dinosaurs of Isla Fuego: where they live, how they move, what they think and how they react to you.
// Nobody gets hurt on this island: when a dinosaur "attacks" you get cartoon stars and a funny message.
import * as THREE from 'three';
import { SPECIES, buildSpecies, dinoMaterial, makeInstance } from './dinobuild.js';
import { clamp, lerp, damp, dampAngle, wrapAngle, angleDiff, rng, segDist } from './util.js';

const R = rng(7031);
const V = new THREE.Vector3();

// who lives where: [marker, species, count, spread (m), options]
const POPULATION = [
  ['SPAWN_DINO_RAPTOR_1', 'raptor', 1, 2, { fence: 'raptor' }], ['SPAWN_DINO_RAPTOR_2', 'raptor', 1, 2, { fence: 'raptor' }],
  ['SPAWN_DINO_RAPTOR_3', 'raptor', 1, 2, { fence: 'raptor' }], ['SPAWN_DINO_RAPTOR_4', 'raptor', 1, 2, { fence: 'raptor' }],
  ['SPAWN_DINO_PREDATOR_1', 'rex', 1, 2, { fence: 'predator', name: 'Big Rex' }],
  ['SPAWN_DINO_PREDATOR_2', 'rex', 1, 2, { fence: 'predator', scale: 0.38, name: 'Rex Jr.', baby: true }],
  ['SPAWN_DINO_PREDATOR_3', 'rex', 1, 2, { fence: 'predator', scale: 0.33, name: 'Rex Jr. Jr.', baby: true }],
  ['SPAWN_DINO_HERBIVORE_1', 'longneck', 1, 3, { fence: 'herbivore', herd: 'valley' }], ['SPAWN_DINO_HERBIVORE_2', 'trike', 2, 8, { fence: 'herbivore', herd: 'valley' }],
  ['SPAWN_DINO_HERBIVORE_3', 'longneck', 1, 3, { fence: 'herbivore', herd: 'valley' }], ['SPAWN_DINO_HERBIVORE_4', 'stego', 2, 8, { fence: 'herbivore', herd: 'valley' }],
  ['SPAWN_DINO_HERBIVORE_5', 'trike', 2, 8, { fence: 'herbivore', herd: 'valley' }], ['SPAWN_DINO_HERBIVORE_6', 'longneck', 1, 3, { fence: 'herbivore', herd: 'valley' }],
  ['SPAWN_DINO_WILD_JUNGLE_S', 'stego', 2, 25], ['SPAWN_DINO_WILD_JUNGLE_S', 'compy', 5, 12],
  ['SPAWN_DINO_WILD_BEACH_W', 'compy', 6, 15], ['SPAWN_DINO_WILD_BEACH_W', 'trike', 1, 20],
  ['SPAWN_DINO_WILD_CLIFFTOP', 'ptero', 3, 30], ['SPAWN_DINO_WILD_JUNGLE_W', 'ankylo', 2, 30],
  ['SPAWN_DINO_WILD_LAGOON', 'longneck', 2, 30], ['SPAWN_DINO_WILD_NORTH', 'trike', 3, 25],
  ['SPAWN_DINO_WILD_PLAINS_E', 'trike', 2, 30], ['SPAWN_DINO_WILD_PLAINS_E', 'compy', 5, 12],
  ['SPAWN_DINO_WILD_PLAINS_E2', 'ankylo', 1, 20], ['SPAWN_DINO_WILD_PLAINS_E2', 'stego', 1, 20],
  ['SPAWN_DINO_WILD_SOMBRA', 'ptero', 2, 60], ['SPAWN_DINO_WILD_VIEJO', 'longneck', 2, 30], ['SPAWN_DINO_WILD_VIEJO', 'compy', 4, 12],
  ['VOLCANO_MonteFuego', 'ptero', 3, 120], ['SITE_visitor_centre', 'compy', 3, 20, { radius: 60 }],
];

export class Dino {
  constructor(mgr, key, proto, mat, x, z, o = {}) {
    this.mgr = mgr; this.world = mgr.world; this.game = mgr.game;
    this.key = key; this.sp = SPECIES[key];
    const inst = makeInstance(proto, mat);
    this.mesh = inst.mesh; this.b = inst.by;
    this.scale = o.scale || (1 + (R() - 0.5) * 0.16);
    this.mesh.scale.setScalar(this.scale);
    this.mesh.castShadow = true;
    this.mesh.userData.dino = this;
    this.name = o.name || this.sp.name;
    this.baby = !!o.baby;
    this.radius = this.sp.radius * this.scale; this.height = this.sp.height * this.scale;
    this.mass = this.sp.mass * this.scale ** 3;
    this.walkV = this.sp.walk * (this.baby ? 1.3 : 1); this.runV = this.sp.run * (this.baby ? 0.8 : 1);
    this.stride = this.sp.stride * this.scale;
    this.p = new THREE.Vector3(x, 0, z);
    this.p.y = this.world.groundAt(x, z).y;
    this.yaw = R() * Math.PI * 2; this.wantYaw = this.yaw;
    this.speed = 0; this.want = 0;
    this.vel = new THREE.Vector3();
    this.state = 'idle'; this.stateT = 0; this.timer = R() * 3;
    this.home = { x, z, r: o.radius || (o.fence ? 0 : 140), fence: o.fence || null, herd: o.herd || null };
    this.target = null;
    this.phase = R() * 10; this.t = R() * 10;
    this.jaw = 0; this.blinkT = R() * 4; this.lookY = 0; this.lookP = 0;
    this.graze = 0; this.sleep = 0; this.dance = 0; this.roar = 0; this.knock = 0; this.sneeze = 0; this.hearts = 0;
    this.stuckT = 0; this.lastP = this.p.clone();
    this.thinkT = R() * 0.5;
    this.vy = 0; this.air = false; this.spin = 0;
    this.hat = null;
    this.alt = 0;  // flyers
    if (this.sp.fly) { this.alt = 60 + R() * 60; this.orbitA = R() * Math.PI * 2; this.orbitR = 40 + R() * 80; this.p.y += this.alt; }
    mgr.game.scene.add(this.mesh);
    this.sync();
  }

  get pos() { return this.p; }

  // ------------------------------------------------------------ decisions (a few times a second)
  think() {
    const g = this.game, P = g.player, M = this.mgr;
    const pp = P.vehicle ? P.vehicle.p : P.p;
    const dx = pp.x - this.p.x, dz = pp.z - this.p.z, d = Math.hypot(dx, dz);
    this.playerD = d;
    const onFoot = !P.vehicle && g.state === 'play';
    const T = this.sp.temper;
    if (this.state === 'knocked' || this.state === 'flying' || this.sneeze > 0) return;
    if (this.sp.fly) return this.thinkFly(d);
    // a challenge can take over this dinosaur's brain
    if (this.ctl && this.ctl(this, d, pp)) return;
    // disco night (the Dino Disco challenge): everyone in earshot comes over to dance with you
    if (M.discoPull && M.danceAt && T !== 'grumpy' && (!this.home.fence || M.inFence(this.home.fence, M.danceAt.x, M.danceAt.z))) {
      const ex = M.danceAt.x - this.p.x, ez = M.danceAt.z - this.p.z, ed = Math.hypot(ex, ez), near = 9 + this.radius * 1.5;
      if (ed > near + 4 && ed < M.discoPull) {
        const k = (ed - near) / ed;
        this.target = { x: this.p.x + ex * k, z: this.p.z + ez * k }; this.setState('walk', 2); this.want = Math.min(this.runV * 0.75, this.walkV * 2.2);
        return;
      }
    }
    // the player is dancing nearby (or FUEGO-9000 started a disco): everybody dances!
    if ((M.discoAll || (M.danceAt && Math.hypot(M.danceAt.x - this.p.x, M.danceAt.z - this.p.z) < M.danceR)) && T !== 'grumpy') { this.setState('dance', 2); return; }
    if (this.state === 'dance' && !M.danceAt && !M.discoAll) this.setState('idle', 1);
    if (this.hat) { // got your hat: run away, but not too far
      if (d < 18) this.flee(pp, 2.5, 1); else if (this.state !== 'flee') this.setState('idle', 1.5);
      return;
    }
    if (this.state === 'charge' || this.state === 'chase' || this.state === 'flee' || this.state === 'escape') {
      if (this.stateT > 0) return;
    }
    const inTerritory = !this.home.fence || this.mgr.inFence(this.home.fence, pp.x, pp.z) || d < 25;
    switch (T) {
      case 'grumpy':
        if (this.baby) { if (d < 25 && R() < 0.3) this.setState('curious', 4); break; }
        if (g.state === 'play' && d < 70 && inTerritory && (this.mgr.rexAngry || this.mgr.inFence(this.home.fence, pp.x, pp.z))) { this.setState('chase', 6); this.roarNow(); return; }
        if (d < 45 && R() < 0.25) { this.setState('stomp', 3); this.wantYaw = Math.atan2(dx, dz); this.roarNow(); return; }
        break;
      case 'cheeky':
        if (onFoot && d < 40) { this.setState(R() < 0.25 ? 'pounce' : 'curious', 4); return; }
        if (!onFoot && d < 30 && P.vehicle && P.vehicle.speedKmh > 15) { this.setState('chase', 3); return; }
        break;
      case 'thief':
        if (P.vehicle && d < 14 && P.vehicle.speedKmh > 8) { this.flee(pp, 2.5); return; }
        if (onFoot && d < 30) { this.setState('follow', 5); return; }
        break;
      case 'proud':
        if (onFoot && d < 6 && this.state !== 'pet') { this.setState('charge', 2.5); return; }
        break;
      case 'sleepy':
        if (this.state === 'idle' && R() < 0.08) { this.setState('sleep', 15 + R() * 20); return; }
        break;
      case 'gentle':
        if (onFoot && d < 18 && R() < 0.03 && this.state !== 'sneeze') { this.startSneeze(); return; }
        break;
    }
    // ordinary life: wander, graze, idle
    if (this.stateT <= 0 || this.state === 'curious' && d > 45 || this.state === 'follow' && d > 40) {
      const r = R();
      if (r < 0.5) this.wander();
      else if (r < 0.78 && T !== 'grumpy') this.setState('graze', 4 + R() * 6);
      else this.setState('idle', 2 + R() * 4);
    }
  }
  thinkFly(d) {
    if (this.stateT <= 0) {
      if (d < 120 && R() < 0.35) this.setState('swoop', 6);
      else this.setState('circle', 8 + R() * 10);
    }
  }
  setState(s, t) {
    if (this.state !== s) { this.state = s; this.onState?.(s); }
    this.stateT = t;
    if (s === 'idle' || s === 'graze' || s === 'sleep' || s === 'dance' || s === 'stomp') this.want = 0;
  }
  wander() {
    for (let k = 0; k < 8; k++) {
      let x, z;
      const h = this.home;
      if (h.herd) {
        const c = this.mgr.herdCenter(h.herd);
        x = c.x + (R() - 0.5) * 90; z = c.z + (R() - 0.5) * 90;
      } else if (h.fence) {
        const f = this.mgr.fenceBox[h.fence];
        x = lerp(f.x0, f.x1, R()); z = lerp(f.z0, f.z1, R());
      } else {
        const a = R() * Math.PI * 2, r = Math.sqrt(R()) * h.r;
        x = h.x + Math.cos(a) * r; z = h.z + Math.sin(a) * r;
      }
      if (!this.mgr.okGround(x, z)) continue;
      if (h.fence && !this.mgr.inFence(h.fence, x, z)) continue;
      this.target = { x, z }; this.setState('walk', 25); this.want = this.walkV * (0.75 + R() * 0.3);
      return;
    }
    this.setState('idle', 2);
  }
  flee(from, t = 3, mul = 1) {
    // run away, but stay inside the paddock (or the challenge area) when there is one
    const a = Math.atan2(this.p.x - from.x, this.p.z - from.z) + (R() - 0.5) * 0.8;
    const L = this.home.fence ? 24 : 40, W = this.world, col = this._fc || (this._fc = {});
    // not into a building, and not straight at one: a dinosaur pinned against a wall is no chase at all
    const open = (x, z) => { const y = W.groundAt(x, z, this.p.y + 4).y; return !W.collide(x, z, this.radius + 0.3, y + 0.4, y + this.height, col).hit; };
    let tx = this.p.x + Math.sin(a) * L, tz = this.p.z + Math.cos(a) * L;
    for (let k = 0; k < 9; k++) {
      const aa = a + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.45;
      const x = this.p.x + Math.sin(aa) * L, z = this.p.z + Math.cos(aa) * L;
      if (this.home.fence && !this.escaped && !this.mgr.inFence(this.home.fence, x, z)) continue;
      if (this.leash && Math.hypot(x - this.leash.x, z - this.leash.z) > this.leash.r) continue;
      if (!this.mgr.okGround(x, z)) continue;
      if (!open(x, z) || !open((this.p.x + x) / 2, (this.p.z + z) / 2)) continue;
      tx = x; tz = z; break;
    }
    this.target = { x: tx, z: tz };
    this.setState('flee', t); this.want = this.runV * mul;
  }
  // glitches can shrink or grow a dinosaur for a while
  setSize(k) {
    this.gs = k;
    this.mesh.scale.setScalar(this.scale * k);
    this.radius = this.sp.radius * this.scale * k; this.height = this.sp.height * this.scale * k;
    this.stride = this.sp.stride * this.scale * k;
  }
  // FUEGO-9000's teleporter: put a dinosaur back somewhere safe at home
  beamHome() {
    const h = this.home, M = this.mgr;
    let x = h.x, z = h.z;
    for (let k = 0; k < 20; k++) {
      let tx, tz;
      if (h.fence) { const f = M.fenceBox[h.fence]; tx = lerp(f.x0, f.x1, R()); tz = lerp(f.z0, f.z1, R()); }
      else { const a = R() * Math.PI * 2, r = Math.sqrt(R()) * Math.min(40, h.r || 40); tx = h.x + Math.cos(a) * r; tz = h.z + Math.sin(a) * r; }
      if (!M.okGround(tx, tz) || (h.fence && !M.inFence(h.fence, tx, tz))) continue;
      x = tx; z = tz; break;
    }
    this.game.fx?.glitch(this.p.x, this.p.y + this.height * 0.5, this.p.z);
    this.p.set(x, this.world.groundAt(x, z).y, z);
    this.vel.set(0, 0, 0); this.vy = 0; this.spin = 0; this.speed = 0;
    this.target = null; this.setState('idle', 2);
    this.escaped = false; this.outT = 0;
    this.game.fx?.glitch(this.p.x, this.p.y + this.height * 0.5, this.p.z);
  }
  roarNow() {
    this.roar = 1.6;
    this.game.audio?.dino(this.key, this.baby ? 'squeak' : 'roar', this.p, this.scale);
    this.game.emit('roar', this);
  }
  startSneeze() {
    this.setState('sneeze', 2.6); this.sneeze = 2.6; this.want = 0;
    this.game.audio?.dino(this.key, 'sneeze_in', this.p);
  }

  // ------------------------------------------------------------ moving
  update(dt, near) {
    this.t += dt;
    this.stateT -= dt;
    this.thinkT -= dt;
    if (this.thinkT <= 0) { this.thinkT = 0.25 + R() * 0.2; this.think(); }
    if (this.sp.fly) this.moveFly(dt); else this.move(dt);
    this.adt = (this.adt || 0) + dt;
    if (near) { this.animate(Math.min(0.2, this.adt)); this.adt = 0; }
    this.sync();
  }

  move(dt) {
    const W = this.world, P = this.game.player, g = this.game;
    const pp = P.vehicle ? P.vehicle.p : P.p;
    let want = this.want;
    // special states
    if (this.state === 'flying') {
      // launched by a car: a cartoon arc
      this.vy -= 18 * dt;
      this.p.x += this.vel.x * dt; this.p.z += this.vel.z * dt; this.p.y += this.vy * dt;
      this.spin += dt * 12;
      const gy = W.groundAt(this.p.x, this.p.z, this.p.y + 2).y;
      if (this.p.y <= gy) { this.p.y = gy; this.vy = 0; this.spin = 0; this.setState('knocked', 2); this.game.audio?.sfx('thud'); this.game.fx?.dust(this.p.x, gy, this.p.z, 1); }
      return;
    }
    if (this.state === 'knocked') { want = 0; this.speed = damp(this.speed, 0, 6, dt); if (this.stateT <= 0) this.flee(pp, 3); }
    else if (this.state === 'walk' || this.state === 'flee' || this.state === 'escape') {
      if (this.target) {
        const dx = this.target.x - this.p.x, dz = this.target.z - this.p.z, d = Math.hypot(dx, dz);
        this.wantYaw = Math.atan2(dx, dz);
        if (d < 2 + this.radius) { this.target = null; this.setState(R() < 0.5 ? 'graze' : 'idle', 3 + R() * 5); want = 0; }
      }
    } else if (this.state === 'chase' || this.state === 'charge' || this.state === 'pounce') {
      const dx = pp.x - this.p.x, dz = pp.z - this.p.z, d = Math.hypot(dx, dz);
      this.wantYaw = Math.atan2(dx, dz);
      want = this.state === 'pounce' ? this.runV * 0.9 : this.runV;
      if (this.home.fence && !this.mgr.rexAngry && !this.escaped && !this.mgr.inFence(this.home.fence, this.p.x + Math.sin(this.wantYaw) * 4, this.p.z + Math.cos(this.wantYaw) * 4)) want = 0;
      if (this.state === 'charge' && this.stateT < 0.6) want = 0;
    } else if (this.state === 'curious' || this.state === 'follow') {
      const dx = pp.x - this.p.x, dz = pp.z - this.p.z, d = Math.hypot(dx, dz);
      this.wantYaw = Math.atan2(dx, dz);
      const keep = this.state === 'follow' ? 2.5 + this.mgr.followSlot(this) * 1.2 : 6 + this.radius;
      want = d > keep + 2 ? Math.min(this.runV * 0.6, (d - keep) * 0.8) : d < keep - 1 ? -this.walkV * 0.4 : 0;
      if (this.home.fence && !this.escaped && !this.mgr.inFence(this.home.fence, this.p.x + Math.sin(this.wantYaw) * 3, this.p.z + Math.cos(this.wantYaw) * 3)) want = Math.min(want, 0);
    } else if (this.state === 'stomp') {
      const dx = pp.x - this.p.x, dz = pp.z - this.p.z;
      this.wantYaw = Math.atan2(dx, dz); want = 0;
    } else want = 0;
    if (this.sleep > 0.5 || this.sneeze > 0) want = 0;
    // turn, then go
    const turn = clamp(6 / (1 + this.radius), 0.7, 5);
    const da = angleDiff(this.yaw, this.wantYaw);
    this.yaw = wrapAngle(this.yaw + clamp(da, -turn * dt, turn * dt));
    const align = Math.abs(da) > 1.2 && want > 0 ? 0.3 : 1;
    this.speed = damp(this.speed, want * align, want > this.speed ? 2.5 : 4, dt);
    const sx = Math.sin(this.yaw) * this.speed * dt, sz = Math.cos(this.yaw) * this.speed * dt;
    let nx = this.p.x + sx, nz = this.p.z + sz;
    // stay out of deep water and off cliffs
    if (this.speed > 0.1 && !this.mgr.okGround(nx + Math.sin(this.yaw) * this.radius, nz + Math.cos(this.yaw) * this.radius)) {
      nx = this.p.x; nz = this.p.z; this.speed *= 0.5;
      if (this.state === 'walk' || this.state === 'flee') { this.target = null; this.setState('idle', 1); }
    }
    this.p.x = nx; this.p.z = nz;
    // fences, buildings and trees push us back
    const c = W.collide(this.p.x, this.p.z, this.radius * 0.8, this.p.y + 0.4, this.p.y + this.height, this._c || (this._c = {}));
    if (c.hit) { this.p.x += c.x; this.p.z += c.z; }
    const gr = W.groundAt(this.p.x, this.p.z, this.p.y + 1.5);
    this.p.y = damp(this.p.y, gr.y, 12, dt);
    this.slope = gr;
    // stuck? pick something else to do
    this.stuckT += dt;
    if (this.stuckT > 2) {
      const moved = Math.hypot(this.p.x - this.lastP.x, this.p.z - this.lastP.z);
      if (want > 0.5 && moved < 0.8 && this.state !== 'chase' && this.state !== 'curious' && this.state !== 'follow') { this.wantYaw = this.yaw + Math.PI * (0.5 + R()); this.target = null; this.wander(); }
      this.stuckT = 0; this.lastP.copy(this.p);
    }
  }

  moveFly(dt) {
    const W = this.world, P = this.game.player;
    const pp = P.vehicle ? P.vehicle.p : P.p;
    const h = this.home;
    let tx, tz, ty;
    if (this.state === 'swoop') {
      tx = pp.x; tz = pp.z; ty = Math.max(W.terrainH(pp.x, pp.z), W.waterAt(pp.x, pp.z)) + 14;
      if (Math.hypot(pp.x - this.p.x, pp.z - this.p.z) < 12) { this.setState('circle', 10); this.mgr.fishDrop?.(this); }
    } else {
      this.orbitA += dt * (16 / this.orbitR);
      tx = h.x + Math.cos(this.orbitA) * this.orbitR; tz = h.z + Math.sin(this.orbitA) * this.orbitR;
      ty = Math.max(W.terrainH(tx, tz), 0) + this.alt;
    }
    this.wantYaw = Math.atan2(tx - this.p.x, tz - this.p.z);
    const da = angleDiff(this.yaw, this.wantYaw);
    this.bank = damp(this.bank || 0, clamp(-da * 1.2, -0.7, 0.7), 2, dt);
    this.yaw = wrapAngle(this.yaw + clamp(da, -1.2 * dt, 1.2 * dt));
    this.speed = damp(this.speed, this.state === 'swoop' ? 20 : 15, 1, dt);
    this.p.x += Math.sin(this.yaw) * this.speed * dt; this.p.z += Math.cos(this.yaw) * this.speed * dt;
    this.climb = clamp((ty - this.p.y) * 0.5, -6, 5);
    this.p.y += this.climb * dt;
    const floor = Math.max(W.terrainH(this.p.x, this.p.z), 0) + 6;
    if (this.p.y < floor) this.p.y = floor;
  }

  // ------------------------------------------------------------ looks
  animate(dt) {
    const b = this.b, t = this.t, s = this.speed;
    const sp = this.sp;
    // timers for expressions
    this.roar = Math.max(0, this.roar - dt);
    this.knock = this.state === 'knocked' ? 1 : Math.max(0, this.knock - dt);
    if (this.sneeze > 0) {
      this.sneeze -= dt;
      if (this.sneeze <= 0.6 && !this.sneezed) { this.sneezed = true; this.mgr.onSneeze(this); }
      if (this.sneeze <= 0) { this.sneezed = false; this.setState('idle', 2); }
    }
    const sleeping = this.state === 'sleep';
    this.sleep = damp(this.sleep, sleeping ? 1 : 0, 2, dt);
    this.graze = damp(this.graze, this.state === 'graze' ? 1 : 0, 2.5, dt);
    this.dance = damp(this.dance, this.state === 'dance' ? 1 : 0, 4, dt);
    this.blinkT -= dt;
    let blink = this.blinkT < 0.12 ? 0.12 : 1;
    if (this.blinkT < 0) this.blinkT = 2 + R() * 4;
    if (sleeping || this.knock > 0.5) blink = 0.08;
    if (b.eyeL) { b.eyeL.scale.set(1, blink, 1); b.eyeR.scale.set(1, blink, 1); }
    if (sp.fly) return this.animateFly(dt);
    // walk cycle
    const run = clamp((s - this.walkV) / (this.runV - this.walkV), 0, 1);
    this.phase += dt * s / Math.max(0.3, this.stride) * Math.PI;
    const ph = this.phase;
    const amp = clamp(s / this.walkV, 0, 1) * (0.42 + run * 0.35);
    const rest = n => b[n].userData.rest;
    let bob = 0, lean = 0;
    if (sp.biped) {
      const sL = Math.sin(ph), cL = Math.cos(ph);
      const legs = [['L', 1], ['R', -1]];
      for (const [S, k] of legs) {
        const sw = sL * k, cw = cL * k;
        b['thigh' + S].rotation.x = -sw * amp - this.sleep * 1.1;
        b['shin' + S].rotation.x = Math.max(0, cw) * amp * 1.5 + this.sleep * 1.6;
        b['foot' + S].rotation.x = -(b['thigh' + S].rotation.x + b['shin' + S].rotation.x) * 0.85;
        b['arm' + S].rotation.x = sw * amp * 0.4 + (this.roar > 0 && this.key === 'rex' ? Math.sin(t * 28 + k) * 0.7 : 0) + this.dance * Math.sin(t * 9 + k) * 0.8;
        b['arm' + S].rotation.z = k * this.dance * 0.5;
      }
      bob = Math.abs(cL) * amp * 0.05 * this.scale * sp.size;
      lean = run * 0.12;
    } else {
      const offs = { HL: 0, FL: 0.5 * Math.PI, HR: Math.PI, FR: 1.5 * Math.PI };
      const trot = run > 0.4;
      for (const F of ['H', 'F']) for (const S of ['L', 'R']) {
        const o = trot ? (F + S === 'HL' || F + S === 'FR' ? 0 : Math.PI) : offs[F + S];
        const sw = Math.sin(ph + o), cw = Math.cos(ph + o);
        b['leg' + F + S].rotation.x = -sw * amp * 0.8 + this.sleep * (F === 'F' ? -1.2 : 1.2) * 0;
        b['knee' + F + S].rotation.x = Math.max(0, cw) * amp * 1.2 + this.sleep * 1.4;
        b['paw' + F + S].rotation.x = -(b['leg' + F + S].rotation.x + b['knee' + F + S].rotation.x) * 0.8;
      }
      bob = Math.abs(Math.cos(ph * 2)) * amp * 0.03 * sp.size * this.scale;
    }
    // body: breathing, bob, dance, lying down when asleep
    const root = b.root;
    const danceBob = this.dance * Math.abs(Math.sin(t * 9)) * 0.12 * sp.size;
    root.position.y = rest('root').y + bob + danceBob - this.sleep * rest('root').y * 0.45 + Math.sin(t * 1.6) * 0.008 * sp.size;
    root.rotation.z = this.dance * Math.sin(t * 4.5) * 0.15 + (this.state === 'knocked' ? Math.sin(t * 20) * 0.1 : 0);
    root.rotation.x = -lean;
    // neck and head: look at the player, graze, roar, sneeze
    const P = this.game.player;
    const pp = P.vehicle ? P.vehicle.p : P.p;
    const dxw = pp.x - this.p.x, dzw = pp.z - this.p.z, dist = Math.hypot(dxw, dzw);
    let ly = 0, lp = 0;
    if (dist < 40 && !sleeping && this.state !== 'walk' && this.state !== 'flee') {
      ly = clamp(angleDiff(this.yaw, Math.atan2(dxw, dzw)), -1.1, 1.1);
      lp = clamp(-Math.atan2((pp.y + 1.5) - (this.p.y + this.height * 0.8), dist) * 0.6, -0.5, 0.5);
    } else ly = Math.sin(t * 0.3) * 0.35;
    if (this.state === 'curious') ly += Math.sin(t * 2) * 0.1;
    this.lookY = damp(this.lookY, ly, 3, dt); this.lookP = damp(this.lookP, lp, 3, dt);
    const necks = this.necks || (this.necks = Object.keys(b).filter(n => /^neck\d$/.test(n)).map(n => b[n]));
    const nn = necks.length + 1;
    let neckPitch = this.lookP / nn + this.graze * (this.key === 'longneck' ? 0.05 : 0.45) + this.sleep * 0.35;
    if (this.roar > 0) neckPitch -= 0.25 * Math.min(1, this.roar);
    if (this.sneeze > 0) neckPitch += this.sneeze > 0.6 ? -0.18 * (2.6 - this.sneeze) / 2 : 0.35;
    if (this.dance > 0.1) neckPitch += Math.sin(t * 9) * 0.12 * this.dance;
    for (let i = 0; i < necks.length; i++) {
      const n = necks[i];
      n.rotation.y = this.lookY / nn + (this.key === 'longneck' ? Math.sin(t * 0.5 + i * 0.5) * 0.04 : 0);
      n.rotation.x = neckPitch + (this.key === 'longneck' ? Math.sin(t * 0.7 + i * 0.4) * 0.03 : 0);
    }
    b.head.rotation.y = this.lookY / nn + (this.state === 'curious' ? 0 : 0);
    b.head.rotation.z = this.state === 'curious' ? Math.sin(t * 1.3) * 0.25 : 0;
    b.head.rotation.x = neckPitch * 0.5 + this.graze * 0.3;
    // jaw: chew when grazing, wide open for roars and sneezes
    let jaw = this.graze * (0.08 + Math.max(0, Math.sin(t * 7)) * 0.12);
    if (this.roar > 0) jaw = 0.75 * Math.min(1, this.roar * 2);
    if (this.sneeze > 0 && this.sneeze < 0.9) jaw = 0.6;
    if (this.state === 'dance') jaw = 0.25 + Math.sin(t * 9) * 0.15;
    if (this.state === 'chase' || this.state === 'pounce') jaw = 0.3 + Math.sin(t * 10) * 0.1;
    this.jaw = damp(this.jaw, jaw, 12, dt);
    b.jaw.rotation.x = this.jaw;
    // tail: wag, faster when happy or running
    const tails = this.tails || (this.tails = Object.keys(b).filter(n => /^tail\d$/.test(n)).map(n => b[n]));
    const wag = 0.05 + run * 0.04 + this.dance * 0.2 + (this.hearts > 0 ? 0.18 : 0);
    const wf = 1.4 + run * 2 + this.dance * 6 + (this.hearts > 0 ? 8 : 0);
    for (let i = 0; i < tails.length; i++) {
      tails[i].rotation.y = Math.sin(t * wf - i * 0.7) * wag;
      tails[i].rotation.x = Math.sin(t * 1.1 - i * 0.5) * 0.02 - (this.sleep * 0.05);
    }
    this.hearts = Math.max(0, this.hearts - dt);
  }
  animateFly(dt) {
    const b = this.b, t = this.t;
    const flap = (this.climb || 0) > 0.5 || this.state === 'swoop' ? 1 : 0.35;
    const f = Math.sin(t * 5.5) * 0.55 * flap + 0.05;
    b.wingL.rotation.z = f; b.wingR.rotation.z = -f;
    b.wtipL.rotation.z = f * 0.5; b.wtipR.rotation.z = -f * 0.5;
    b.head.rotation.y = Math.sin(t * 0.7) * 0.3;
    b.jaw.rotation.x = Math.max(0, Math.sin(t * 0.9)) * 0.2;
  }

  sync() {
    const m = this.mesh;
    m.position.copy(this.p);
    if (this.mgr.bouncy && !this.sp.fly) m.position.y += Math.abs(Math.sin(this.t * 5 + this.phase)) * this.height * 0.18;
    if (this.sp.fly) m.rotation.set(-(this.climb || 0) * 0.05, this.yaw, this.bank || 0, 'YXZ');
    else {
      // pitch the body along the slope under it
      let pitch = 0;
      const g = this.slope;
      if (g) pitch = clamp(-(g.nx * Math.sin(this.yaw) + g.nz * Math.cos(this.yaw)) / Math.max(0.3, g.ny), -0.4, 0.4) * 0.8;
      this.pitch = damp(this.pitch || 0, pitch, 4, 1 / 60);
      m.rotation.set(this.pitch, this.yaw + this.spin, 0, 'YXZ');
    }
  }
}

// ------------------------------------------------------------------ all the dinosaurs
export class Dinos {
  constructor(game) {
    this.game = game; this.world = game.world;
    this.list = [];
    this.protos = {};
    this.fences = {}; this.fenceBox = {};
    this.herds = {};
    this.danceAt = null; this.danceR = 32; this.discoAll = false; this.discoPull = 0;
    this.noSteal = false;
    this.frame = 0;
    this.photoBook = new Set();
  }
  async load() {
    const W = this.world;
    // fence loops (from the wall colliders) so dinos can pick places inside their paddock
    for (const w of W.walls) {
      const m = w.name.match(/^COL_fence_(raptor|predator|herbivore)/);
      if (!m) continue;
      (this.fences[m[1]] = this.fences[m[1]] || []).push(w);
    }
    for (const [k, segs] of Object.entries(this.fences)) {
      const xs = segs.flatMap(s => [s.ax, s.bx]), zs = segs.flatMap(s => [s.az, s.bz]);
      this.fenceBox[k] = { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
    }
    this.mat = dinoMaterial();
    for (const key of Object.keys(SPECIES)) {
      this.protos[key] = buildSpecies(key);
      await new Promise(r => setTimeout(r, 0));
    }
    const M = W.markers, q = this.game.ctx.quality;
    for (const [mk, key, n, spread, o = {}] of POPULATION) {
      const m = M[mk]; if (!m) continue;
      for (let i = 0; i < n; i++) {
        let x = m.p[0], z = m.p[2];
        for (let k = 0; k < 12; k++) {
          const a = R() * Math.PI * 2, r = Math.sqrt(R()) * spread;
          const tx = m.p[0] + Math.cos(a) * r, tz = m.p[2] + Math.sin(a) * r;
          if ((SPECIES[key].fly || this.okGround(tx, tz)) && (!o.fence || this.inFence(o.fence, tx, tz))) { x = tx; z = tz; break; }
        }
        const d = new Dino(this, key, this.protos[key], this.mat, x, z, { ...o, radius: o.radius || (SPECIES[key].fly ? 0 : 120) });
        if (SPECIES[key].fly) { d.home.x = m.p[0]; d.home.z = m.p[2]; }
        this.list.push(d);
      }
    }
    // herds share a moving centre
    for (const d of this.list) if (d.home.herd) { const h = this.herds[d.home.herd] = this.herds[d.home.herd] || { x: 0, z: 0, n: 0, tx: 0, tz: 0, t: 0 }; h.x += d.p.x; h.z += d.p.z; h.n++; }
    for (const h of Object.values(this.herds)) { h.x /= h.n; h.z /= h.n; h.tx = h.x; h.tz = h.z; }
    this.maxActive = q.maxDinos || 60;
  }

  inFence(name, x, z) {
    const segs = this.fences[name];
    if (!segs) return true;
    const bx = this.fenceBox[name];
    if (x < bx.x0 || x > bx.x1 || z < bx.z0 || z > bx.z1) return false;
    let inside = false;
    for (const s of segs) {
      if ((s.az > z) !== (s.bz > z)) {
        const xi = s.ax + (z - s.az) / (s.bz - s.az) * (s.bx - s.ax);
        if (x < xi) inside = !inside;
      }
    }
    return inside;
  }
  okGround(x, z) {
    const W = this.world;
    const g = W.groundAt(x, z);
    if (g.ny < 0.7) return false;
    if (W.waterAt(x, z) > g.y + 0.6) return false;
    if (W.lavaAt(x, z) > -1e8) return false;
    return true;
  }
  herdCenter(name) {
    const h = this.herds[name];
    return h ? { x: h.tx, z: h.tz } : { x: 0, z: 0 };
  }
  followSlot(d) {
    const f = this.list.filter(o => o.state === 'follow');
    return Math.max(0, f.indexOf(d));
  }

  update(dt) {
    const g = this.game, cam = g.camera.position, P = g.player;
    this.frame++;
    // the herd centre drifts slowly so herds roam their valley together
    for (const [name, h] of Object.entries(this.herds)) {
      h.t -= dt;
      if (h.t <= 0) {
        h.t = 30 + R() * 30;
        for (let k = 0; k < 10; k++) {
          const x = h.x + (R() - 0.5) * 260, z = h.z + (R() - 0.5) * 260;
          if (this.okGround(x, z) && this.inFence('herbivore', x, z)) { h.tx = x; h.tz = z; break; }
        }
      }
    }
    // the player dancing?
    this.danceAt = P.emote === 'dance' && !P.vehicle ? P.p : null;
    // escaped from a paddock (pushed out, or slipped through a gate)? after a while FUEGO-9000 beams it home
    if (this.frame % 30 === 0) {
      for (const d of this.list) {
        if (!d.home.fence || d.ctl || d.state === 'flying') continue;
        if (this.inFence(d.home.fence, d.p.x, d.p.z)) { d.outT = 0; d.escaped = false; continue; }
        d.outT = (d.outT || 0) + 0.5;
        if (d.outT > 2) d.escaped = true;          // let it walk back in through an open gate first
        if (d.outT > 20) {
          const seen = d.camD < 120;
          d.beamHome();
          if (seen && g.state === 'play') g.ui.toast(`FUEGO-9000 beamed an escaped ${d.name} back home. Bzzzt!`, 'glitch', 3, 'beam', 8);
        }
      }
    }
    const q = this.game.ctx.quality;
    const vis = 380 + (q.vegRange || 0.8) * 400;
    // nearest first
    for (const d of this.list) d.camD = Math.hypot(d.p.x - cam.x, d.p.z - cam.z);
    const sorted = this.sortBuf || (this.sortBuf = this.list.slice());
    sorted.sort((a, b) => a.camD - b.camD);
    for (let i = 0; i < sorted.length; i++) {
      const d = sorted[i];
      const active = i < this.maxActive && d.camD < vis;
      d.mesh.visible = active;
      if (!active) continue;
      // far ones think and animate less often
      const near = d.camD < 160 || (this.frame + i) % 3 === 0;
      d.update(near ? dt : dt, near);
      d.mesh.castShadow = d.camD < 120;
    }
    this.interact(dt);
  }

  // dinosaurs and the player, dinosaurs and cars, dinosaurs and each other
  interact(dt) {
    const g = this.game, P = g.player, V2 = g.vehicles;
    const near = this.list.filter(d => d.mesh.visible && d.camD < 200 && !d.sp.fly);
    // each other
    for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) {
      const a = near[i], b = near[j];
      const dx = b.p.x - a.p.x, dz = b.p.z - a.p.z, d = Math.hypot(dx, dz), m = (a.radius + b.radius) * 0.85;
      if (d >= m || d < 1e-4) continue;
      const nx = dx / d, nz = dz / d, pen = m - d, wa = b.mass / (a.mass + b.mass);
      a.p.x -= nx * pen * wa; a.p.z -= nz * pen * wa; b.p.x += nx * pen * (1 - wa); b.p.z += nz * pen * (1 - wa);
    }
    // the ranger on foot
    if (!P.vehicle && g.state === 'play') {
      for (const d of near) {
        const dx = P.p.x - d.p.x, dz = P.p.z - d.p.z, dd = Math.hypot(dx, dz), m = d.radius + P.radius;
        if (dd >= m || Math.abs(P.p.y - d.p.y) > d.height) continue;
        const nx = dx / (dd || 1), nz = dz / (dd || 1);
        P.p.x += nx * (m - dd); P.p.z += nz * (m - dd);
        const fast = d.speed > d.walkV * 1.2 || d.state === 'charge' || d.state === 'pounce' || d.state === 'chase';
        if (fast && P.state !== 'tumble') {
          const k = clamp(d.mass, 1, 8);
          P.knock(nx * (5 + k), 4 + k * 0.4, nz * (5 + k), 2.2);
          g.audio?.sfx('boing');
          g.emit('tackled', d);
          this.tackleJoke(d);
          d.setState(d.sp.temper === 'grumpy' ? 'stomp' : 'idle', 2); d.want = 0;
          if (d.sp.temper === 'grumpy') d.roarNow();
        }
        // cheeky dinos steal hats
        if (!this.noSteal && !d.ctl && (d.sp.temper === 'cheeky' || d.sp.temper === 'thief') && !d.hat && P.hatId && !P.hatGone && (d.state === 'curious' || d.state === 'follow' || d.state === 'pounce') && Math.random() < dt * 1.5) this.stealHat(d);
      }
    }
    // cars
    for (const v of V2.list) {
      if (v.sleep) continue;
      for (const d of near) {
        const dx = d.p.x - v.p.x, dz = d.p.z - v.p.z;
        if (Math.hypot(dx, dz) > d.radius + v.radius + 1 || Math.abs(d.p.y - v.p.y) > d.height + 2) continue;
        const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
        for (const c of v.circles) {
          const cx = v.p.x + fx * c.z, cz = v.p.z + fz * c.z;
          const ex = d.p.x - cx, ez = d.p.z - cz, e = Math.hypot(ex, ez), m = c.r + d.radius * 0.85;
          if (e >= m || e < 1e-4) continue;
          const nx = ex / e, nz = ez / e, pen = m - e;
          const mv = v.spec.mass, md = d.mass, wv = md / (mv + md);
          v.p.x -= nx * pen * wv; v.p.z -= nz * pen * wv;
          d.p.x += nx * pen * (1 - wv); d.p.z += nz * pen * (1 - wv);
          const rv = (v.v.x * nx + v.v.z * nz);    // car speed toward the dino
          if (rv > 0) {
            const j = rv * (1 + 0.3) / (1 / mv + 1 / md);
            v.v.x -= j / mv * nx; v.v.z -= j / mv * nz;
            v.sleep = false;
            if (rv > 3) this.hitByCar(d, v, rv, nx, nz);
          }
        }
      }
    }
  }

  hitByCar(d, v, speed, nx, nz) {
    const g = this.game;
    if (d.state === 'flying' || (d.hitT && g.t - d.hitT < 1)) return;
    d.hitT = g.t;
    g.onCrash(v, speed, { dino: d }, d.p.x, d.p.y + 1, d.p.z);
    if (d.hat) this.returnHat(d, 'bump');
    if (d.mass < 2) {
      // small ones go flying (and land fine)
      d.vel.set(nx * speed * 0.8 + v.v.x * 0.3, 0, nz * speed * 0.8 + v.v.z * 0.3);
      d.vy = 5 + speed * 0.35; d.setState('flying', 3);
      g.audio?.dino(d.key, 'squeak', d.p);
    } else if (d.sp.temper === 'bonker' && speed > 4) {
      // Tanky swings the club: the car goes flying instead
      d.setState('stomp', 2); d.roarNow();
      v.v.x = -nx * (speed + 8); v.v.z = -nz * (speed + 8); v.v.y = 7;
      v.pitchV += 2; v.rollV += 1.5;
      g.ui.toast('BONK! Tanky says no. 🔨', 'bad', 2.4, 'tanky', 3);
      g.emit('tanky', d);
    } else if (d.sp.temper === 'proud' || d.sp.temper === 'grumpy') {
      d.setState('charge', 3); d.roarNow();
    } else {
      d.setState('knocked', 1.2);
      g.audio?.dino(d.key, 'hurt', d.p);
    }
    g.emit('hitdino', d);
  }

  tackleJoke(d) {
    const J = {
      raptor: ['Tag, you\'re it! 🦖', 'The raptor wants to play!', 'Raptor tackle! Ten points.'],
      rex: ['ROAR! Big Rex sends you flying!', 'Rex: 1, Ranger: 0', 'Big Rex tried to hug you. Tiny arms, big shove.'],
      trike: ['BOING! Trike headbutt!', 'The Trike says: personal space!'],
      compy: ['Knocked over by a tiny dino. Embarrassing!'],
      longneck: ['Stepped on by a Longneck. Gently.'],
      stego: ['Stego bump!'], ankylo: ['BONK! Tanky bonk!'],
    };
    const list = J[d.key] || ['Oof!'];
    this.game.ui.toast(list[Math.floor(Math.random() * list.length)], 'bad', 2.4, 'tackle', 3);
  }

  onSneeze(d) {
    const g = this.game, P = g.player;
    g.audio?.dino(d.key, 'sneeze', d.p);
    const hx = d.b.head.getWorldPosition(V);
    g.fx?.sneeze(hx.x, hx.y, hx.z, d.yaw);
    const dx = P.p.x - hx.x, dz = P.p.z - hx.z, dd = Math.hypot(dx, dz);
    const front = Math.cos(angleDiff(d.yaw, Math.atan2(dx, dz)));
    if (!P.vehicle && dd < 14 && front > 0.3) {
      P.knock(Math.sin(d.yaw) * 9, 6, Math.cos(d.yaw) * 9, 2);
      g.ui.toast('AH-CHOO! 🤧 You got sneezed on by a Longneck!', 'bad', 3);
      g.emit('sneezed', d);
    } else g.ui.toast('AH-CHOO! 🤧', '', 1.6, 'sneeze', 8);
  }

  stealHat(d) {
    const g = this.game, P = g.player;
    const hat = P.parts.hatSlot.children[0];
    if (!hat) return;
    P.hatGone = true;
    d.hat = hat;
    const host = d.b.head;
    host.add(hat);
    const compy = d.key === 'compy';
    hat.scale.setScalar(compy ? 0.75 : 0.95);
    hat.position.set(0, compy ? 0.16 : 0.26, 0.02);
    hat.rotation.set(0, 0, 0);
    d.flee(P.p, 3);
    g.audio?.dino(d.key, 'laugh', d.p);
    g.ui.toast(`A ${d.sp.name} stole your hat! 🎩 Catch it!`, 'bad', 3.2);
    g.emit('hatstolen', d);
  }
  returnHat(d, how = 'grab') {
    const g = this.game, P = g.player;
    if (!d.hat) return;
    const hat = d.hat; d.hat = null;
    hat.scale.setScalar(1); hat.position.set(0, 0, 0); hat.rotation.set(0, 0, 0);
    P.parts.hatSlot.add(hat);
    P.hatGone = false;
    g.ui.toast(how === 'bump' ? 'Your hat flew back onto your head! 🎩' : 'Got your hat back! 🎩', 'good', 2.4);
    g.audio?.sfx('pop');
    g.emit('hatback', d);
  }

  // things you can do with a dinosaur when standing next to it
  interactable() {
    const P = this.game.player, ui = this.game.ui;
    if (P.vehicle) return null;
    let best = null, bd = 1e9;
    for (const d of this.list) {
      if (!d.mesh.visible || d.sp.fly || d.state === 'flying') continue;
      const dd = Math.hypot(d.p.x - P.p.x, d.p.z - P.p.z) - d.radius;
      if (dd < (d.onTag ? 2.8 : 2.2) && dd < bd) { bd = dd; best = d; }
    }
    if (!best) return null;
    const d = best;
    if (d.onTag) return { prompt: `${ui.key('use')} ${d.tagPrompt || 'Tag the <b>' + d.name + '</b>!'}`, act: () => d.onTag(d) };
    if (d.hat) return { prompt: `${ui.key('use')} Grab your hat back from the <b>${d.name}</b>!`, act: () => this.returnHat(d) };
    if (d.sp.temper === 'grumpy' && !d.baby) return { prompt: `${ui.key('use')} Pet <b>${d.name}</b>?! (are you sure?)`, act: () => this.pet(d) };
    return { prompt: `${ui.key('use')} Pet the <b>${d.name}</b> 💚`, act: () => this.pet(d) };
  }
  pet(d) {
    const g = this.game, P = g.player;
    if (d.sp.temper === 'grumpy' && !d.baby) {
      d.roarNow(); d.setState('stomp', 2);
      P.knock(Math.sin(d.yaw) * 10, 7, Math.cos(d.yaw) * 10, 3);
      g.ui.toast('Big Rex does NOT want to be petted. 😤', 'bad', 3);
      g.emit('petrex', d);
      return;
    }
    d.hearts = 3; d.setState('pet', 3); d.want = 0;
    g.fx?.hearts(d.p.x, d.p.y + d.height * 0.9, d.p.z);
    g.audio?.dino(d.key, 'happy', d.p);
    P.doEmote('wave', 1.5);
    g.emit('pet', d);
  }

  // honks, dances and waves
  onEvent(type, data) {
    const g = this.game;
    if (type === 'horn') {
      const v = data;
      for (const d of this.list) {
        if (!d.mesh.visible || d.sp.fly) continue;
        const dd = Math.hypot(d.p.x - v.p.x, d.p.z - v.p.z);
        if (dd > 45) continue;
        const T = d.sp.temper;
        if (T === 'gentle') { if (R() < 0.5) setTimeout(() => g.audio?.dino(d.key, 'call', d.p), 400 + R() * 600); d.hearts = 1; }
        else if (T === 'proud' && dd < 35) { d.setState('charge', 3); d.roarNow(); }
        else if (T === 'grumpy' && !d.baby) { d.roarNow(); d.setState('stomp', 2); }
        else if (T === 'cheeky') d.setState('chase', 3);
        else if (T === 'thief' || T === 'sleepy' || d.baby) d.flee(v.p, 3);
      }
    } else if (type === 'crash' && data && data.kind === 'dino') {
      // handled in hitByCar
    }
  }

  // the dinosaurs a camera at 'cam' can see (for photos): [{ d, dist, size, off, score }], the one you point at first
  inView(cam, maxD = 160) {
    const out = [];
    this._ndc = this._ndc || new THREE.Vector3();
    const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const sph = new THREE.Sphere();
    for (const d of this.list) {
      if (!d.mesh.visible) continue;
      const dist = d.p.distanceTo(cam.position);
      if (dist > maxD) continue;
      sph.center.set(d.p.x, d.p.y + d.height * 0.5, d.p.z); sph.radius = d.height * 0.3;
      if (!frustum.intersectsSphere(sph)) continue;
      // something in the way? sample the terrain between
      let hidden = false;
      for (let k = 1; k < 8; k++) {
        const f = k / 8, x = lerp(cam.position.x, sph.center.x, f), y = lerp(cam.position.y, sph.center.y, f), z = lerp(cam.position.z, sph.center.z, f);
        if (this.world.terrainH(x, z) > y + 0.5) { hidden = true; break; }
      }
      if (hidden) continue;
      const size = d.height / dist / Math.tan(cam.fov * Math.PI / 360);
      // the photo is "of" the dinosaur you point at: close to the middle of the picture beats big at the edge
      const c = this._ndc.copy(sph.center).project(cam), off = Math.hypot(c.x, c.y);
      out.push({ d, dist, size, off, score: size / ((0.12 + off) * (0.12 + off)) });
    }
    out.sort((a, b) => b.score - a.score);
    return out;
  }
  // extra dinosaurs for challenges
  spawn(key, x, z, o = {}) {
    const d = new Dino(this, key, this.protos[key], this.mat, x, z, o);
    this.list.push(d); this.sortBuf = null;
    return d;
  }
  remove(d) {
    const i = this.list.indexOf(d);
    if (i >= 0) this.list.splice(i, 1);
    this.sortBuf = null;
    this.game.scene.remove(d.mesh);
    if (d.hat) this.returnHat(d, 'bump');
  }
  byName(name) { return this.list.find(d => d.name === name); }
  nearest(x, z, filter = () => true) {
    let best = null, bd = 1e9;
    for (const d of this.list) { if (!filter(d)) continue; const dd = Math.hypot(d.p.x - x, d.p.z - z); if (dd < bd) { bd = dd; best = d; } }
    return best;
  }
}
