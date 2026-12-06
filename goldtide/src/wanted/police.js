// Police units (doc 6.6): fewer, better drivers; agencies by place; a chase that can be escaped; helicopters that
// storms ground; roadblocks and a spike strip on a straight, not a clown stack of ten cars into a pole.
import * as THREE from 'three';
import { RESPONSE, POLICE_WEAPONS } from '../../data/tunables/wanted.js';
import { AGENCIES } from '../../data/world/layout.js';
import { Character } from '../actors/character.js';
import { CombatBrain } from '../actors/combat_ai.js';
import { laneTarget, projectOnEdge, chooseNext } from '../vehicles/traffic.js';
import { findRoute } from '../world/pathfind.js';
import { clamp, wrapAngle } from '../core/math.js';
import { t } from '../core/i18n.js';
import { policeLimitKmh, limitEdgeFor } from '../world/speed_signs.js';

const P = {}, V = new THREE.Vector3(), D = new THREE.Vector3();
const UNIFORM = {
  cbpd: { shirt: '#1f2f4f', pants: '#1b2333' }, sheriff: { shirt: '#c9b48e', pants: '#5a4a2a' }, trooper: { shirt: '#3a3f46', pants: '#2b2f36' },
  port: { shirt: '#1f5f6a', pants: '#1b2333' }, coast: { shirt: '#e9e6df', pants: '#1f2f4f' }, ranger: { shirt: '#8a8a5a', pants: '#4f5a35' },
  campus: { shirt: '#e8a33a', pants: '#2b2f36' }, plant: { shirt: '#e9e1cf', pants: '#3a3f46' }, palladium: { shirt: '#2b2f36', pants: '#1b1a17' }, airport: { shirt: '#2f3f6f', pants: '#1b2333' },
};

export class PoliceSystem {
  constructor(game) {
    this.g = game; this.units = new Set(); this.officers = new Set(); this.rng = game.rand.stream('director');
    this.playerSeen = false; this.seeT = 0; this.spawnT = 0; this.arrestT = 0; this.boxT = 0;
    this.heli = null; this.strips = []; this.roadblocks = [];
    this.lastFireT = -99;
    game.events.on('weapon:fired', e => { if (e.shooter === game.player.char) this.lastFireT = game.simTime; });
    // officers hear gunfire and explosions nearby (doc 6.6: a distant report the wanted system can hear)
    game.events.on('noise', n => {
      if (!(n.source === game.player.char || n.source?.isPlayerSide) || (n.type !== 'gunshot' && n.type !== 'explosion')) return;
      let heard = false;
      for (const o of this.officers) if (o.alive && Math.hypot(o.pos.x - n.x, o.pos.z - n.z) < n.r * 0.8) { heard = true; break; }
      if (!heard) for (const u of this.units) if (u.vehicle && Math.hypot(u.vehicle.pos.x - n.x, u.vehicle.pos.z - n.z) < n.r * 0.7) { heard = true; break; }
      if (heard) game.wanted.add(n.type === 'explosion' ? 8 : 2.6, n.x, n.z, 'heard_' + n.type);
    });
    game.events.on('wanted:changed', e => { if (e.level === 0) this.standDown(); });
    game.events.on('vehicle:impact', e => this.onImpact(e));
  }
  // ------------------------------------------------------------------ queries
  canSeePoint(x, z) {
    for (const o of this.officers) if (o.alive && Math.hypot(o.pos.x - x, o.pos.z - z) < 60 && this.los(o.pos, x, z)) return true;
    for (const u of this.units) if (u.vehicle && !u.vehicle.destroyed && Math.hypot(u.vehicle.pos.x - x, u.vehicle.pos.z - z) < 70 && this.los(u.vehicle.pos, x, z)) return true;
    return false;
  }
  los(from, x, z) {
    const dx = x - from.x, dz = z - from.z, d = Math.hypot(dx, dz) || 1;
    return !this.g.world.colliders.raycast(from.x, from.y + 1.6, from.z, dx / d, 0, dz / d, d - 1, c => c.tag === 'building' || c.tag === 'container' || c.tag === 'wall');
  }
  // ------------------------------------------------------------------ per tick
  update(dt) {
    const g = this.g, W = g.wanted, p = g.player.char;
    const lvl = W.level;
    // who can see the player right now (checked a few times a second)
    this.seeT -= dt;
    if (this.seeT <= 0) {
      this.seeT = 0.25;
      const pos = p.vehicle ? p.vehicle.pos : p.pos;
      let seen = false;
      for (const o of this.officers) if (o.alive && !o.downed && Math.hypot(o.pos.x - pos.x, o.pos.z - pos.z) < (g.world.night > 0.6 ? 45 : 70) && this.los(o.pos, pos.x, pos.z)) { seen = true; break; }
      if (!seen) for (const u of this.units) if (u.vehicle && !u.vehicle.destroyed && Math.hypot(u.vehicle.pos.x - pos.x, u.vehicle.pos.z - pos.z) < (g.world.night > 0.6 ? 60 : 85) && this.los(u.vehicle.pos, pos.x, pos.z)) { seen = true; break; }
      if (!seen && this.heli && !this.heli.v.destroyed) {
        const hv = this.heli.v; const covered = g.world.colliders.topAt(pos.x, pos.z, pos.y + 40, 0.3, 40) > pos.y + 2.5;
        if (!covered && Math.hypot(hv.pos.x - pos.x, hv.pos.z - pos.z) < 130) seen = true;
      }
      this.playerSeen = seen && !g.player.hiddenInGarage;
    }
    this.spawnT -= dt;
    if (this.spawnT <= 0) { this.spawnT = 1.0; this.maintain(lvl); }
    for (const u of [...this.units]) this.unitStep(u, dt, lvl);
    for (const o of this.officers) { if (o.alive && !o.vehicle) this.officerStep(o, dt, lvl); o.update(dt); }
    if (this.heli) this.heliStep(dt, lvl);
    this.stripStep(dt);
    this.bustCheck(dt, lvl);
    // traffic stop: speeding past a patrol at zero stars
    if (lvl === 0 && !W.stop && p.vehicle && p.vehicle.driver === p) {
      const v = p.vehicle, e = limitEdgeFor(g.world.roads, v);
      if (e && v.speed * 3.6 > policeLimitKmh(e)) for (const u of this.units) if (u.patrol && u.vehicle && Math.hypot(u.vehicle.pos.x - v.pos.x, u.vehicle.pos.z - v.pos.z) < 45 && this.los(u.vehicle.pos, v.pos.x, v.pos.z)) { W.trafficStop(u.vehicle); u.state = 'stop'; break; }
    }
  }
  frame(alpha) { for (const o of this.officers) o.pose(alpha); }
  onImpact({ v, other, speed }) {
    const p = this.g.player.char;
    if (!p.vehicle || v !== p.vehicle || speed < 5) return;
    if (other && other.ai?.police) this.g.events.emit('crime', { type: 'assault_cop', x: v.pos.x, z: v.pos.z, offender: p });
    else if (other && this.canSeePoint(v.pos.x, v.pos.z)) this.g.events.emit('crime', { type: 'traffic', x: v.pos.x, z: v.pos.z, offender: p });
  }
  // ------------------------------------------------------------------ population
  maintain(lvl) {
    const g = this.g, p = g.player.char, pos = p.vehicle ? p.vehicle.pos : p.pos;
    for (const u of [...this.units]) {
      const v = u.vehicle;
      const d = v ? Math.hypot(v.pos.x - pos.x, v.pos.z - pos.z) : 0;
      if (v && (v.removed || d > 420 || (u.patrol && d > g.quality.simRadius + 120))) this.removeUnit(u);
    }
    for (const o of [...this.officers]) if (!o.vehicle && (Math.hypot(o.pos.x - pos.x, o.pos.z - pos.z) > 260 || (!o.alive && o.deadT > 60))) { this.officers.delete(o); o.dispose(); }
    const R = RESPONSE[lvl];
    const pursuit = [...this.units].filter(u => !u.patrol && u.kind === 'car').length;
    const onWater = p.vehicle?.kind === 'boat' || p.swimming;
    if (lvl > 0) {
      if (onWater) { if ([...this.units].filter(u => u.kind === 'boat').length < Math.min(3, lvl)) this.spawnBoat(); }
      else if (pursuit < R.cars) this.spawnCar(false);
      if (R.heli && !this.heli && !g.weather.airGrounded) this.spawnHeli();
      if (this.heli && g.weather.airGrounded) { this.heliLeave = true; if (!this._groundToast) { this._groundToast = true; g.hud?.toast(t('toast.grounded')); g.events.emit('radio:interrupt', { kind: 'grounded' }); } }
      if (R.roadblock && this.roadblocks.length < 1 && p.vehicle && this.rng.next() < 0.25) this.placeRoadblock();
      if (R.spikes && this.strips.length < 1 && p.vehicle && g.world.roads.isHighwayAt(pos.x, pos.z) && this.rng.next() < 0.3) this.placeStrip();
    } else {
      const patrols = [...this.units].filter(u => u.patrol).length;
      const want = g.world.regionAt(pos.x, pos.z) === 'region.mangrove' ? 0 : g.missions?.active ? 1 : 2;
      if (patrols < want && this.rng.next() < 0.3) this.spawnCar(true);
    }
  }
  agencyFor(x, z) { return this.g.wanted.level > 0 ? this.g.wanted.agency : this.g.wanted.agencyAt(x, z); }
  // at: put the car on a road near this point instead (a Sandline police report coming true as you drive up)
  spawnCar(patrol, at = null) {
    const g = this.g, p = g.player.char, pos = p.vehicle ? p.vehicle.pos : p.pos;
    const spot = at ? g.traffic.findLaneSpot(at, 60, 0) : g.traffic.findLaneSpot(pos, patrol ? g.quality.simRadius : 220, patrol ? 120 : 150);
    if (!spot) return null;
    let agency = this.agencyFor(spot.x, spot.z);
    if (agency === 'coast') agency = 'trooper';
    const A = AGENCIES[agency] || AGENCIES.cbpd;
    const spec = this.g.wanted.level >= 5 && !patrol && this.rng.next() < 0.3 ? 'veh.swat.box' : this.rng.pick(A.vehicles);
    const v = g.vehicles.spawn(spec, spot.x, spot.z, spot.yaw, { y: spot.y });
    v.ai = { police: true, edge: spot.e, dir: spot.dir, lane: spot.lane, hint: 1, next: null, route: null, routeT: 0, stuck: 0, pers: { speed: 1.05, gap: 1.0, patience: 4 }, panic: 0, honkT: 0 };
    v.siren = !patrol;
    const u = { kind: 'car', vehicle: v, agency, patrol, officers: [], state: patrol ? 'patrol' : 'respond' };
    for (let k = 0; k < (patrol ? 1 : 2); k++) u.officers.push(this.makeOfficer(agency, v.pos.x, v.pos.z, v, k));
    v.driver = u.officers[0];
    this.units.add(u);
    return u;
  }
  makeOfficer(agency, x, z, vehicle = null, seat = 0) {
    const g = this.g, U = UNIFORM[agency] || UNIFORM.cbpd;
    const look = { skin: this.rng.pick(['#f1c9a5', '#c68863', '#8d5a3b', '#e0ac85', '#6b4229']), shirt: U.shirt, pants: U.pants, shoes: '#1b1a17', hair: '#1c1410', hairStyle: this.rng.pick(['short', 'cap', 'bald']), hat: U.pants, build: this.rng.range(0.95, 1.12), height: this.rng.range(0.97, 1.05), longSleeve: agency === 'palladium' };
    const c = new Character(g, { kind: 'cop', faction: 'police', look, x, z, health: agency === 'palladium' ? 130 : 110, armor: this.g.wanted.level >= 3 ? 50 : 20 });
    c.agency = agency;
    c.arsenal.give(POLICE_WEAPONS[Math.min(5, this.g.wanted.level)] || 'wpn.pistol_c');
    c.arsenal.select(c.arsenal.slot.primary || c.arsenal.slot.sidearm || 'wpn.unarmed');
    c.brain = new CombatBrain(g, c, agency === 'palladium' ? 'palladium' : 'police');
    if (vehicle) { c.vehicle = vehicle; c.seat = seat; if (seat > 0) vehicle.passengers.push(c); }
    this.officers.add(c);
    return c;
  }
  removeUnit(u) {
    this.units.delete(u);
    for (const o of u.officers) if (o.vehicle === u.vehicle) { this.officers.delete(o); o.dispose(); }
    if (u.vehicle && !u.vehicle.removed) this.g.vehicles.remove(u.vehicle);
  }
  standDown() {
    // pursuit units go back to patrolling; officers on foot walk back to their cars or leave
    for (const u of this.units) { if (!u.patrol) { u.patrol = true; u.state = 'patrol'; if (u.vehicle) u.vehicle.siren = false; } }
    if (this.heli) this.heliLeave = true;
    for (const s of this.strips) s.t = 0;
    this._groundToast = false;
  }
  // ------------------------------------------------------------------ cars
  unitStep(u, dt, lvl) {
    const g = this.g, v = u.vehicle;
    if (u.kind === 'boat') return this.boatStep(u, dt, lvl);
    if (!v || v.destroyed || !v.driver || !v.driver.alive || v.driver.vehicle !== v) { if (v) { v.ctl.throttle = 0; v.ctl.brake = 1; } return; }
    const p = g.player.char, ppos = p.vehicle ? p.vehicle.pos : p.pos;
    const dist = Math.hypot(ppos.x - v.pos.x, ppos.z - v.pos.z);
    if (u.patrol || lvl === 0) {
      if (u.state === 'stop' && g.wanted.stop) return this.followTo(v, dt, ppos, 10, 12);
      return g.traffic.drive(v, dt);
    }
    // on foot target close: park and get out
    if (!p.vehicle && dist < 26 && v.speed < 6) {
      v.ctl.throttle = 0; v.ctl.brake = 1;
      for (const o of u.officers) if (o.vehicle === v) g.player.exitVehicle(o, true);
      return;
    }
    if (dist < 70 && g.police.playerSeen) return this.pursue(v, dt, p, lvl);
    // drive the road graph toward the search zone or the player
    const goal = g.wanted.zone ? (g.wanted.state === 'chase' ? ppos : g.wanted.zone) : ppos;
    this.routeDrive(v, dt, goal.x, goal.z);
  }
  routeDrive(v, dt, gx, gz) {
    const g = this.g, net = g.world.roads, ai = v.ai;
    ai.routeT -= dt;
    if (!ai.route || ai.routeT <= 0) { ai.route = findRoute(net, v.pos.x, v.pos.z, gx, gz); ai.routeT = 3; ai.ri = 0; }
    if (!ai.route || !ai.route.length) return this.followTo(v, dt, { x: gx, z: gz }, 0, 30);
    // follow the route: current step = the route entry whose edge we are on
    let step = ai.route[Math.min(ai.ri, ai.route.length - 1)];
    let pr = projectOnEdge(step.edge, v.pos.x, v.pos.z, ai.hint);
    if (pr.d > 18 && ai.ri + 1 < ai.route.length) { const n = ai.route[ai.ri + 1]; const pr2 = projectOnEdge(n.edge, v.pos.x, v.pos.z, 1); if (pr2.d < pr.d) { ai.ri++; step = n; pr = pr2; } }
    ai.hint = pr.i;
    const e = step.edge, sT = step.dir > 0 ? pr.s : e.len - pr.s;
    if (sT > e.len - 2 && ai.ri + 1 < ai.route.length) { ai.ri++; ai.hint = 1; }
    const look = clamp(6 + v.speed * 0.9, 7, 26);
    const nx = ai.route[ai.ri + 1];
    if (sT + look <= e.len || !nx) laneTarget(net, e, step.dir, Math.min(sT, e.len), 0, Math.min(look, e.len - sT), P);
    else laneTarget(net, nx.edge, nx.dir, 0, 0, sT + look - e.len, P);
    this.steerTo(v, P.x, P.z, e.kind === 'highway' ? 38 : 26, dt);
  }
  steerTo(v, x, z, vmax, dt, ram = false) {
    const ctl = v.ctl, err = wrapAngle(Math.atan2(x - v.pos.x, z - v.pos.z) - v.yaw);
    ctl.steer = clamp(err * 2.6, -1, 1);
    let vt = Math.min(vmax, v.spec.topSpeed * 0.95);
    if (Math.abs(err) > 0.5 && !ram) vt = Math.min(vt, 9 + 14 * (1 - Math.min(1, Math.abs(err) / 1.4)));
    if (Math.abs(err) > 2.2 && v.speed < 6) { ctl.throttle = 0; ctl.brake = 1; ctl.steer = -ctl.steer; ctl.handbrake = false; return; } // three-point turn
    const errV = vt - v.speedSigned;
    ctl.throttle = errV > 0 ? clamp(errV * 0.4, 0.2, 1) : 0; ctl.brake = errV < -2 ? clamp(-errV * 0.25, 0.2, 1) : 0;
    ctl.handbrake = Math.abs(err) > 0.9 && v.speed > 14;
    v.ai.stuck = v.speed < 1 && ctl.throttle > 0.3 ? v.ai.stuck + dt : Math.max(0, v.ai.stuck - dt);
    if (v.ai.stuck > 2.5) { ctl.throttle = 0; ctl.brake = 1; ctl.steer = -ctl.steer; if (v.ai.stuck > 4.5) v.ai.stuck = 0; }
  }
  followTo(v, dt, pos, stopAt, vmax) {
    const d = Math.hypot(pos.x - v.pos.x, pos.z - v.pos.z);
    if (d < stopAt) { v.ctl.throttle = 0; v.ctl.brake = 1; return; }
    this.steerTo(v, pos.x, pos.z, Math.min(vmax, d * 0.6), dt);
  }
  pursue(v, dt, p, lvl) {
    const tgt = p.vehicle || p;
    const lead = clamp(Math.hypot(tgt.pos.x - v.pos.x, tgt.pos.z - v.pos.z) / 30, 0.2, 1.2);
    let x = tgt.pos.x + (tgt.vel?.x || 0) * lead, z = tgt.pos.z + (tgt.vel?.z || 0) * lead;
    // level 3+: aim for the rear quarter (a PIT), lower levels hold a following gap
    if (p.vehicle && lvl < 3) {
      const ty = p.vehicle.yaw; x -= Math.sin(ty) * 9; z -= Math.cos(ty) * 9;
    } else if (p.vehicle) { const ty = p.vehicle.yaw; x += Math.cos(ty) * 1.2 * (v.id % 2 ? 1 : -1); z -= Math.sin(ty) * 1.2 * (v.id % 2 ? 1 : -1); }
    this.steerTo(v, x, z, 48, dt, lvl >= 3);
    v.siren = true;
  }
  // ------------------------------------------------------------------ on foot
  officerStep(o, dt, lvl) {
    const g = this.g, p = g.player.char, I = o.intent;
    if (o.downed || !o.alive) return;
    if (lvl === 0) { // stand down: walk away and despawn out of sight
      I.aim = false; I.faceYaw = null; I.mx = o.pos.x - p.pos.x; I.mz = o.pos.z - p.pos.z; I.speed = 1.5; return;
    }
    const armed = p.arsenal.weapon.slot !== 'melee' && (p.intent.aim || g.simTime - this.lastFireT < 6);
    const shoot = RESPONSE[lvl].shootOnSight || armed || (o.lastAttacker && o.lastAttacker.isPlayerSide);
    const target = p.downed ? null : p;
    if (!shoot && target && !target.vehicle) {
      // move in to make the arrest
      const dx = p.pos.x - o.pos.x, dz = p.pos.z - o.pos.z, d = Math.hypot(dx, dz);
      I.faceYaw = Math.atan2(dx, dz); I.aim = o.arsenal.weapon.slot !== 'melee'; o.aimPitch = 0;
      if (d > 1.6) { I.mx = dx; I.mz = dz; I.speed = d > 8 ? 5.4 : 2.2; } else { I.mx = I.mz = 0; I.speed = 0; }
      return;
    }
    o.brain.update(dt, target, { shoot });
  }
  bustCheck(dt, lvl) {
    const g = this.g, p = g.player.char;
    if (lvl === 0 || lvl > 2 || !p.alive) { this.arrestT = 0; this.boxT = 0; return; }
    if (!p.vehicle) {
      let close = false;
      for (const o of this.officers) if (o.alive && !o.vehicle && Math.hypot(o.pos.x - p.pos.x, o.pos.z - p.pos.z) < 2.2) close = true;
      const resisting = Math.hypot(p.vel.x, p.vel.z) > 3 || p.intent.aim;
      this.arrestT = close && !resisting ? this.arrestT + dt * (p.intent.handsUp ? 2 : 1) : Math.max(0, this.arrestT - dt);
      if (this.arrestT > 2.2) { this.arrestT = 0; g.events.emit('player:busted', { agency: g.wanted.agency }); }
    } else {
      const v = p.vehicle;
      let boxed = 0;
      for (const u of this.units) if (u.vehicle && !u.vehicle.destroyed && Math.hypot(u.vehicle.pos.x - v.pos.x, u.vehicle.pos.z - v.pos.z) < 8) boxed++;
      this.boxT = v.speed < 1.2 && boxed >= 1 ? this.boxT + dt : 0;
      if (this.boxT > 4) { this.boxT = 0; g.events.emit('player:busted', { agency: g.wanted.agency }); }
    }
  }
  // ------------------------------------------------------------------ air, water, roadblocks, spikes
  spawnHeli() {
    const g = this.g, p = g.player.char.pos;
    const A = AGENCIES[g.wanted.agency] || AGENCIES.cbpd;
    const v = g.vehicles.spawn(A.heli || 'veh.heli.palladium', p.x + 300, p.z + 300, 0, { y: 120 });
    v.ai = { heli: true }; v.engine = true; v.rotorSpin = 1; v.kinematic = true;
    const light = new THREE.SpotLight('#e8f0ff', 0, 140, 0.18, 0.5, 1);
    light.position.set(0, -1, 0); v.mesh.add(light); v.mesh.add(light.target);
    this.heli = { v, light, a: 0 }; this.heliLeave = false;
  }
  heliStep(dt, lvl) {
    const g = this.g, h = this.heli, v = h.v, p = g.player.char, pos = p.vehicle ? p.vehicle.pos : p.pos;
    if (v.destroyed) { if (v.grounded) this.heli = null; return; }
    h.a += dt * 0.25;
    const leave = this.heliLeave || lvl === 0;
    const tx = leave ? v.pos.x + 400 : pos.x + Math.cos(h.a) * 45, tz = leave ? v.pos.z + 400 : pos.z + Math.sin(h.a) * 45;
    const ty = g.world.groundAt(tx, tz).y + 48;
    const dx = tx - v.pos.x, dz = tz - v.pos.z, d = Math.hypot(dx, dz), sp = Math.min(34, d * 0.8);
    v.vel.set(dx / (d || 1) * sp, 0, dz / (d || 1) * sp);
    v.ctl.throttle = 0; v.ctl.up = 0; v.ctl.down = 0;
    v.pos.x += v.vel.x * dt; v.pos.z += v.vel.z * dt; v.pos.y += (ty - v.pos.y) * dt * 0.8;
    v.yaw = Math.atan2(pos.x - v.pos.x, pos.z - v.pos.z);
    v.pitch = -clamp(sp / 34, 0, 1) * 0.15;
    if (v.rotor) v.rotor.rotation.y += 26 * dt;
    v.prevPos.copy(v.pos); v.grounded = false;
    h.light.intensity = g.world.night * 900;
    h.light.target.position.set(0, -60, 0);
    h.light.target.updateMatrixWorld(); h.light.target.position.copy(v.mesh.worldToLocal(new THREE.Vector3(pos.x, pos.y, pos.z)));
    if (leave && d > 380) { g.vehicles.remove(v); this.heli = null; }
  }
  spawnBoat() {
    const g = this.g, p = g.player.char.pos;
    for (let k = 0; k < 10; k++) {
      const a = this.rng.range(0, 6.28), d = this.rng.range(140, 220), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
      if (g.world.terrain.height(x, z) > -1.5) continue;
      const agency = g.wanted.agencyAt(p.x, p.z);
      const A = AGENCIES[agency] || AGENCIES.coast;
      const v = g.vehicles.spawn(A.boat || 'veh.boat.patrol', x, z, a + Math.PI);
      v.ai = { police: true, boat: true, stuck: 0 }; v.siren = true;
      const u = { kind: 'boat', vehicle: v, agency, officers: [] };
      u.officers.push(this.makeOfficer(agency, x, z, v, 0)); v.driver = u.officers[0];
      this.units.add(u); return;
    }
  }
  boatStep(u, dt, lvl) {
    const g = this.g, v = u.vehicle, p = g.player.char, pos = p.vehicle ? p.vehicle.pos : p.pos;
    if (!v || v.destroyed) return;
    const d = Math.hypot(pos.x - v.pos.x, pos.z - v.pos.z);
    const err = wrapAngle(Math.atan2(pos.x - v.pos.x, pos.z - v.pos.z) - v.yaw);
    v.ctl.steer = clamp(err * 2, -1, 1); v.ctl.throttle = d > 14 ? 1 : 0.2; v.ctl.brake = d < 8 ? 0.6 : 0;
    // officers on board shoot from the deck at level 3+
    const o = u.officers[0];
    if (o && lvl >= 3 && d < 60 && Math.random() < dt * 1.2 && o.arsenal.canFire()) {
      V.set(v.pos.x, v.pos.y + 1.5, v.pos.z); D.set(pos.x - V.x, pos.y + 1 - V.y, pos.z - V.z).normalize();
      D.x += (Math.random() - 0.5) * 0.1; D.z += (Math.random() - 0.5) * 0.1; D.normalize();
      g.combat.fire(o, V, D, { muzzle: V });
    }
  }
  placeRoadblock() {
    const g = this.g, net = g.world.roads, pv = g.player.char.vehicle;
    const near = net.nearestEdge(pv.pos.x, pv.pos.z, 15); if (!near) return;
    const e = near.edge, fx = Math.sin(pv.yaw), fz = Math.cos(pv.yaw);
    const ahead = 170;
    const dir = (e.pts[e.pts.length - 1][0] - e.pts[0][0]) * fx + (e.pts[e.pts.length - 1][1] - e.pts[0][1]) * fz > 0 ? 1 : -1;
    const s = dir > 0 ? near.s + ahead : near.s - ahead;
    if (s < 10 || s > e.len - 10) return;
    net.pointOnEdge(e, s, 0, P);
    const cars = [];
    for (const side of [-1, 1]) {
      const x = P.x - P.dz * side * 2.6, z = P.z + P.dx * side * 2.6;
      const v = g.vehicles.spawn(this.rng.pick((AGENCIES[g.wanted.agency] || AGENCIES.cbpd).vehicles), x, z, P.ang + Math.PI / 2, { y: P.y });
      v.siren = true; v.parked = true; cars.push(v);
      const u = { kind: 'block', vehicle: v, agency: g.wanted.agency, officers: [], patrol: false, state: 'block' };
      this.units.add(u);
      const o = this.makeOfficer(g.wanted.agency, x - P.dx * 4 * dir, z - P.dz * 4 * dir); o.brain.offset = side;
    }
    this.roadblocks.push({ cars, t: 60 });
  }
  placeStrip() {
    const g = this.g, net = g.world.roads, pv = g.player.char.vehicle;
    const near = net.nearestEdge(pv.pos.x, pv.pos.z, 15); if (!near) return;
    const e = near.edge, fx = Math.sin(pv.yaw), fz = Math.cos(pv.yaw);
    const dir = (e.pts[e.pts.length - 1][0] - e.pts[0][0]) * fx + (e.pts[e.pts.length - 1][1] - e.pts[0][1]) * fz > 0 ? 1 : -1;
    const s = dir > 0 ? near.s + 220 : near.s - 220;
    if (s < 5 || s > e.len - 5) return;
    net.pointOnEdge(e, s, 0, P);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(e.halfW * 2, 0.08, 0.7), new THREE.MeshStandardMaterial({ color: '#2a2a2a', roughness: 0.6, metalness: 0.5 }));
    mesh.position.set(P.x, P.y + 0.05, P.z); mesh.rotation.y = P.ang; g.scene.add(mesh);
    this.strips.push({ x: P.x, z: P.z, ang: P.ang, hw: e.halfW, mesh, t: 45 });
  }
  stripStep(dt) {
    this.strips = this.strips.filter(s => {
      s.t -= dt;
      for (const v of this.g.vehicles.nearby(s.x, s.z, s.hw + 2)) {
        if (v.ai?.police || v.tires < 0.5) continue;
        const dx = v.pos.x - s.x, dz = v.pos.z - s.z;
        const along = Math.abs(dx * Math.sin(s.ang) + dz * Math.cos(s.ang));
        if (along < 1.2) { v.tires = 0.3; this.g.events.emit('vehicle:spiked', v); this.g.fx?.emit('dust', v.pos.x, v.pos.y + 0.3, v.pos.z, 6, 1); }
      }
      if (s.t <= 0) { this.g.scene.remove(s.mesh); return false; }
      return true;
    });
    this.roadblocks = this.roadblocks.filter(r => { r.t -= dt; if (r.t <= 0) { for (const v of r.cars) { for (const u of [...this.units]) if (u.vehicle === v) this.removeUnit(u); } return false; } return true; });
  }
}
