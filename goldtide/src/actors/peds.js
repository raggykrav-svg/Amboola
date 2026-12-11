// Pedestrians (doc 6.7): sidewalk walkers, wanderers on beaches/plazas/parks, idlers. They react to guns, cars and
// crimes, flee or cower, and witnesses report what they saw after a delay (doc 6.6). No children are spawned:
// harm to children is impossible by construction (doc 4.7.8 implementation note).
import { Character } from './character.js';
import { randomLook } from './human_model.js';
import { HOUR_PEDS, REGION_DENSITY, NIGHT_PEDS } from '../../data/tunables/population.js';
import { clamp, wrapAngle } from '../core/math.js';

const P = {};
// Free-wander areas (doc 3.3: beaches busy by day, the Strip and the night market by night).
const WANDER = [
  { id: 'sandalwood_beach', rect: [2650, -300, 2810, 400], hours: [8, 19], weight: 3, sand: true },
  { id: 'north_amber_beach', rect: [2660, -900, 2820, -320], hours: [7, 19], weight: 1.5, sand: true },
  { id: 'hotel_row_beach', rect: [2660, 420, 2820, 990], hours: [8, 20], weight: 2.5, sand: true },
  { id: 'pier', rect: [2790, 1200, 3240, 1220], hours: [8, 24], weight: 1.5 },
  { id: 'plaza_flamboyan', rect: [150, 80, 330, 330], hours: [7, 23], weight: 1.5 },
  { id: 'civic_park', rect: [560, -650, 960, -40], hours: [7, 21], weight: 1.5 },
  { id: 'night_market', rect: [1610, -510, 1710, -450], hours: [18, 2], weight: 3, dance: false },
  { id: 'mirage_club_row', rect: [1880, 200, 2060, 260], hours: [21, 4], weight: 3, dance: true },
  { id: 'campus_quad', rect: [-560, -560, -150, -250], hours: [8, 22], weight: 1.5 },
  { id: 'isla_fuego_party', rect: [520, 5150, 900, 5260], hours: [20, 5], weight: 3, dance: true },
  { id: 'paloma_town', rect: [2700, 4230, 3200, 4400], hours: [7, 22], weight: 1 },
];
const inHours = (h, [a, b]) => (a <= b ? h >= a && h < b : h >= a || h < b);

export class PedSystem {
  constructor(game) {
    this.g = game; this.peds = new Set(); this.rng = game.rand.stream('director'); this.spawnT = 0;
    this.reports = [];
    game.events.on('noise', n => this.onNoise(n));
    game.events.on('crime', c => this.onCrime(c));
    game.events.on('actor:hurt', e => { const a = e.actor; if (a.ped) { a.ped.state = a.ped.brave && e.source?.isPlayerSide && e.type === 'fists' ? 'fight' : 'flee'; a.ped.threat = e.source?.pos?.clone?.() || null; a.ped.t = 8; } });
    game.events.on('char:runOver', ({ c, v }) => { if (c.ped && v.driver?.isPlayer) game.events.emit('crime', { type: 'hit_and_run', x: c.pos.x, z: c.pos.z, victim: c, vehicle: v }); });
  }
  get target() {
    const q = this.g.quality, p = this.g.player.char.pos, h = Math.floor(this.g.time.hours);
    const r = this.g.world.regionAt(p.x, p.z), d = this.g.world.districtAt(p.x, p.z);
    let k = (REGION_DENSITY[r] || { peds: 0.3 }).peds * HOUR_PEDS[h];
    if (this.g.time.nightFactor() > 0.5 && NIGHT_PEDS[d]) k *= NIGHT_PEDS[d];
    return Math.round(q.peds * Math.min(1.3, k) * (this.g.weather.cur.rain > 0.5 ? 0.45 : 1));
  }
  update(dt) {
    const g = this.g, focus = g.trailerFocus || g.player.char.pos;
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = 0.3;
      for (const c of [...this.peds]) {
        const d = Math.hypot(c.pos.x - focus.x, c.pos.z - focus.z);
        if (d > 170 || (!c.alive && c.deadT > 90 && d > 40)) this.remove(c);
      }
      if (this.peds.size < this.target) this.spawn(focus);
    }
    for (const c of this.peds) { if (c.alive && !c.downed && !c.vehicle) this.brain(c, dt); c.update(dt); }
    // witness reports
    this.reports = this.reports.filter(r => {
      r.t -= dt;
      if (!r.witness.alive || r.witness.knockT > 0) return false;
      if (r.t <= 0) { r.crime.witness = r.witness; g.events.emit('crime:reported', r.crime); return false; }
      return true;
    });
  }
  frame(alpha) { for (const c of this.peds) c.pose(alpha); }
  remove(c) { this.peds.delete(c); c.dispose(); }
  adopt(c, state = 'walk') {
    c.kind = 'ped';
    c.ped = c.ped || { state, t: 6, brave: false };
    c.ped.state = state; c.ped.t = 8; c.ped.threat = this.g.player.char.pos.clone();
    this.peds.add(c);
  }
  spawn(focus) {
    const g = this.g, net = g.world.roads, rng = this.rng, h = g.time.hours;
    const cam = g.camera.position;
    // wander areas first when nearby
    const areas = WANDER.filter(a => inHours(h, a.hours) && Math.hypot((a.rect[0] + a.rect[2]) / 2 - focus.x, (a.rect[1] + a.rect[3]) / 2 - focus.z) < 220);
    if (areas.length && rng.next() < 0.55) {
      const a = rng.weighted(areas.map(x => [x, x.weight]));
      const x = rng.range(a.rect[0], a.rect[2]), z = rng.range(a.rect[1], a.rect[3]);
      if (Math.hypot(x - cam.x, z - cam.z) < 25) return;
      const gr = g.world.groundAt(x, z);
      if (gr.y < g.world.waterLevel() + 0.1) return;
      return this.make(x, z, gr.y, { state: a.dance && g.time.nightFactor() > 0.5 ? 'dance' : 'wander', area: a });
    }
    for (let k = 0; k < 6; k++) {
      const an = rng.range(0, Math.PI * 2), d = rng.range(35, 140);
      const x = focus.x + Math.cos(an) * d, z = focus.z + Math.sin(an) * d;
      const near = net.nearestEdge(x, z, 150, e => e.side > 0 && !e.elevated);
      if (!near) continue;
      const e = near.edge, side = rng.next() < 0.5 ? 1 : -1;
      net.pointOnEdge(e, near.s, side * (e.halfW + e.side * 0.55), P);
      if (Math.hypot(P.x - cam.x, P.z - cam.z) < 30) continue;
      return this.make(P.x, P.z, P.y + 0.16, { state: rng.next() < 0.15 ? 'idle' : 'walk', nav: { e, dir: side > 0 ? 1 : -1, side, s: side > 0 ? near.s : e.len - near.s } });
    }
  }
  make(x, z, y, o) {
    const g = this.g, rng = this.rng;
    const region = g.world.regionAt(x, z);
    const look = randomLook(rng, region === 'region.amber_shore' ? { shirts: ['#ffffff', '#f7d9e0', '#cfeee8', '#f2c14e', '#4fc3d0', '#e8604c'], pants: ['#e9e1cf', '#4fc3d0', '#2b3140', '#c9b48e'] }
      : region === 'region.heatridge' ? { shirts: ['#8b3a2b', '#5a6a4a', '#c9b48e', '#2c3e50', '#e9dfc8'], pants: ['#3a4a6a', '#5a4a3a', '#2b3140'] } : {});
    const c = new Character(g, { kind: 'ped', faction: 'civ', look, x, z, y, yaw: rng.range(0, 6.28) });
    c.ped = { state: o.state, t: rng.range(3, 12), nav: o.nav || null, area: o.area || null, goal: null, brave: rng.next() < 0.08, walkSpeed: rng.range(1.15, 1.6), react: 0 };
    this.peds.add(c);
    return c;
  }
  // ------------------------------------------------------------------ behavior
  brain(c, dt) {
    const g = this.g, P2 = c.ped, I = c.intent, player = g.player.char;
    I.mx = I.mz = 0; I.speed = 0; I.faceYaw = null; I.cower = false; I.handsUp = false; I.dance = false; I.crouch = false;
    P2.t -= dt;
    // a gun pointed at you from close range
    if (player.alive && player.intent.aim && !player.vehicle && P2.state !== 'flee' && P2.state !== 'cower') {
      const dx = c.pos.x - player.pos.x, dz = c.pos.z - player.pos.z, d = Math.hypot(dx, dz);
      if (d < 14 && (dx * Math.sin(player.yaw) + dz * Math.cos(player.yaw)) / d > 0.9 && player.arsenal.weapon.slot !== 'melee') {
        P2.state = this.rng.next() < 0.6 ? 'handsup' : 'flee'; P2.t = 6; P2.threat = player.pos.clone();
        if (!P2.reportedAim) { P2.reportedAim = true; this.witness(c, { type: 'brandish', x: player.pos.x, z: player.pos.z, offender: player }); }
      }
    }
    // dodge fast cars coming at you
    for (const v of g.vehicles.nearby(c.pos.x, c.pos.z, 14)) {
      if (v.speed < 6) continue;
      const dx = c.pos.x - v.pos.x, dz = c.pos.z - v.pos.z, d = Math.hypot(dx, dz);
      const ttc = (dx * v.vel.x + dz * v.vel.z) / (v.speed * v.speed);
      if (ttc > 0 && ttc < 1.2 && Math.abs(dx * v.vel.z - dz * v.vel.x) / v.speed < 2.5) {
        const sx = -v.vel.z / v.speed, sz = v.vel.x / v.speed, s = Math.sign(dx * sx + dz * sz) || 1;
        I.mx = sx * s; I.mz = sz * s; I.speed = 5.5; return;
      }
    }
    switch (P2.state) {
      case 'walk': return this.walk(c, dt);
      case 'wander': return this.wander(c, dt);
      case 'idle': if (P2.t <= 0) { P2.state = P2.nav ? 'walk' : 'wander'; P2.t = this.rng.range(5, 15); } return;
      case 'dance': I.dance = true; c.phase += dt * 3; if (P2.t <= 0 && this.rng.next() < 0.2) { P2.state = 'wander'; P2.t = 8; } else if (P2.t <= 0) P2.t = 6; return;
      case 'handsup': I.handsUp = true; if (P2.t <= 0) { P2.state = 'flee'; P2.t = 6; } return;
      case 'cower': I.cower = true; if (P2.t <= 0) { P2.state = 'flee'; P2.t = 5; } return;
      case 'fight': return this.fight(c, dt);
      case 'flee': {
        const th = P2.threat || player.pos;
        let dx = c.pos.x - th.x, dz = c.pos.z - th.z; const d = Math.hypot(dx, dz) || 1;
        dx /= d; dz /= d;
        // steer away from walls
        I.mx = dx + Math.sin(c.uid) * 0.3; I.mz = dz + Math.cos(c.uid) * 0.3; I.speed = 5.8; I.sprint = true;
        if (P2.t <= 0 || d > 60) { P2.state = P2.nav ? 'walk' : 'wander'; P2.threat = null; P2.t = 10; }
        return;
      }
    }
  }
  walk(c, dt) {
    const net = this.g.world.roads, P2 = c.ped, I = c.intent, nav = P2.nav;
    if (!nav) { P2.state = 'wander'; return; }
    const e = nav.e;
    nav.s += P2.walkSpeed * dt;
    if (nav.s >= e.len - 1) {
      // corner: pick the next edge, keep to the sidewalk
      const node = nav.dir > 0 ? e.b : e.a;
      const opts = node.links.filter(l => l.edge !== e && l.edge.side > 0 && !l.edge.elevated);
      if (!opts.length) { nav.dir = -nav.dir; nav.side = -nav.side; nav.s = 0; }
      else { const l = this.rng.pick(opts); nav.e = l.edge; nav.dir = l.dir; nav.side = nav.dir; nav.s = node.radius * 0.5; }
      if (this.rng.next() < 0.12) { P2.state = 'idle'; P2.t = this.rng.range(3, 10); }
      return;
    }
    const sEdge = nav.dir > 0 ? nav.s : nav.e.len - nav.s;
    net.pointOnEdge(nav.e, sEdge, nav.side * (nav.e.halfW + nav.e.side * 0.55), P);
    const dx = P.x - c.pos.x, dz = P.z - c.pos.z, d = Math.hypot(dx, dz);
    if (d > 6) nav.s -= P2.walkSpeed * dt * 0.8; // fell behind (pushed): wait for the body to catch up
    I.mx = dx; I.mz = dz; I.speed = P2.walkSpeed * clamp(d, 0.4, 1.3);
  }
  wander(c, dt) {
    const P2 = c.ped, I = c.intent, a = P2.area;
    if (!P2.goal || P2.t <= 0) {
      if (a) P2.goal = [this.rng.range(a.rect[0], a.rect[2]), this.rng.range(a.rect[1], a.rect[3])];
      else P2.goal = [c.pos.x + this.rng.range(-20, 20), c.pos.z + this.rng.range(-20, 20)];
      P2.t = this.rng.range(6, 16);
      if (this.rng.next() < 0.35) { P2.state = 'idle'; P2.t = this.rng.range(4, 12); return; }
    }
    const dx = P2.goal[0] - c.pos.x, dz = P2.goal[1] - c.pos.z, d = Math.hypot(dx, dz);
    if (d < 1) { P2.state = 'idle'; P2.t = this.rng.range(3, 9); return; }
    I.mx = dx; I.mz = dz; I.speed = P2.walkSpeed;
  }
  fight(c, dt) {
    const g = this.g, P2 = c.ped, I = c.intent, target = g.player.char;
    const dx = target.pos.x - c.pos.x, dz = target.pos.z - c.pos.z, d = Math.hypot(dx, dz);
    I.faceYaw = Math.atan2(dx, dz);
    if (d > 1.4) { I.mx = dx; I.mz = dz; I.speed = 4.5; }
    else if (c.arsenal.canFire()) g.combat.fire(c, c.pos, null);
    if (P2.t <= 0 || d > 25 || c.health < c.maxHealth * 0.4) { P2.state = 'flee'; P2.t = 8; }
  }
  // ------------------------------------------------------------------ reactions
  onNoise(n) {
    if (n.type !== 'gunshot' && n.type !== 'explosion' && n.type !== 'fight') return;
    const player = this.g.player.char;
    // one crime per noise event, shared by every witness so the wanted system counts it once
    const crime = (n.source === player || n.source?.isPlayerSide) ? { type: n.type === 'fight' ? 'assault' : n.type === 'explosion' ? 'explosion' : 'shots_fired', x: n.x, z: n.z, offender: n.source } : null;
    for (const c of this.peds) {
      if (!c.alive || c.vehicle) continue;
      const d = Math.hypot(c.pos.x - n.x, c.pos.z - n.z);
      if (d > n.r) continue;
      if (c.ped.state === 'fight') continue;
      c.ped.state = d < 12 && this.rng.next() < 0.4 ? 'cower' : 'flee'; c.ped.t = this.rng.range(5, 12);
      c.ped.threat = { x: n.x, z: n.z };
      if (crime) this.witness(c, crime);
    }
  }
  onCrime(crime) {
    for (const c of this.peds) {
      if (!c.alive || c === crime.victim) continue;
      const d = Math.hypot(c.pos.x - crime.x, c.pos.z - crime.z);
      if (d < 30 && this.canSee(c, crime.x, crime.z)) { this.witness(c, crime); if (d < 20) { c.ped.state = 'flee'; c.ped.t = 7; c.ped.threat = { x: crime.x, z: crime.z }; } }
    }
    if (crime.victim?.ped && crime.victim.alive) this.witness(crime.victim, crime);
  }
  canSee(c, x, z) {
    const dx = x - c.pos.x, dz = z - c.pos.z, d = Math.hypot(dx, dz) || 1;
    const hit = this.g.world.colliders.raycast(c.pos.x, c.pos.y + 1.6, c.pos.z, dx / d, 0, dz / d, d, k => k.tag === 'building');
    return !hit;
  }
  witness(c, crime) {
    if (this.reports.some(r => r.witness === c)) return;
    this.reports.push({ witness: c, crime, t: this.rng.range(3, 7) });
    this.g.events.emit('crime:witnessed', { witness: c, crime });
  }
}
