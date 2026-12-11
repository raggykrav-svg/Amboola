// Traffic (doc 6.7): a cheap lane follower on the road graph with signals, following distance, turn slowdowns,
// personalities and panic. Cars spawn out of sight around the player and never appear in a bumper.
import { TRAFFIC_MIX, HOUR_TRAFFIC, REGION_DENSITY, DRIVERS } from '../../data/tunables/population.js';
import { Character } from '../actors/character.js';
import { randomLook } from '../actors/human_model.js';
import { clamp, wrapAngle, segClosest } from '../core/math.js';
import { VEH_BY_ID } from './vehicle.js';

const tmp = {}, P = {}, P2 = {};

// Shared lane-following helpers (traffic, police, escorts, races use these).
export function laneTarget(net, e, dir, s, lane, look, out) {
  const lat = (lane + 0.5) * e.laneW;
  if (dir > 0) net.pointOnEdge(e, s + look, lat, out);
  else net.pointOnEdge(e, e.len - (s + look), -lat, out);
  return out;
}
export function projectOnEdge(e, x, z, hint = 1) {
  let best = 1e9, bi = 1, bt = 0;
  const i0 = Math.max(1, hint - 3), i1 = Math.min(e.pts.length - 1, hint + 3);
  for (let i = i0; i <= i1; i++) {
    segClosest(x, z, e.pts[i - 1][0], e.pts[i - 1][1], e.pts[i][0], e.pts[i][1], tmp);
    if (tmp.d < best) { best = tmp.d; bi = i; bt = tmp.t; }
  }
  if (best > 20) for (let i = 1; i < e.pts.length; i++) { // lost: full search
    segClosest(x, z, e.pts[i - 1][0], e.pts[i - 1][1], e.pts[i][0], e.pts[i][1], tmp);
    if (tmp.d < best) { best = tmp.d; bi = i; bt = tmp.t; }
  }
  return { i: bi, s: e.cum[bi - 1] + bt * (e.cum[bi] - e.cum[bi - 1]), d: best };
}
export function chooseNext(net, e, dir, rng, avoidKinds = ['track', 'runway']) {
  const node = dir > 0 ? e.b : e.a;
  const inAng = Math.atan2(...(() => { const p = e.pts, k = dir > 0 ? p.length - 1 : 0, j = dir > 0 ? p.length - 2 : 1; return [p[k][0] - p[j][0], p[k][1] - p[j][1]]; })());
  const opts = [];
  for (const l of node.links) {
    if (l.edge === e || avoidKinds.includes(l.edge.kind)) continue;
    const turn = Math.abs(wrapAngle(l.ang - inAng));
    opts.push([{ edge: l.edge, dir: l.dir, turn, node }, turn < 0.5 ? 3 : 1.4]);
  }
  if (!opts.length) return { edge: e, dir: -dir, turn: Math.PI, node, uturn: true };
  return rng.weighted(opts);
}

export class TrafficSystem {
  constructor(game) {
    this.g = game; this.cars = new Set(); this.parked = new Set(); this.rng = game.rand.stream('director');
    this.spawnT = 0; this.drivers = new Set();
    this.panicUntil = 0; this.panicAt = null;
    game.events.on('noise', n => { if (n.type === 'gunshot' || n.type === 'explosion') for (const v of this.cars) if (Math.hypot(v.pos.x - n.x, v.pos.z - n.z) < n.r * 0.6 && v.ai) { v.ai.panic = 8; v.ai.panicFrom = [n.x, n.z]; } });
    game.events.on('vehicle:entered', ({ c, v }) => { if (c.isPlayer) { this.cars.delete(v); this.parked.delete(v); if (v.ai?.traffic) v.ai = null; } });
  }
  get target() { const q = this.g.quality, h = Math.floor(this.g.time.hours); return Math.round(q.traffic * HOUR_TRAFFIC[h] * this.regionFactor()); }
  regionFactor() {
    const p = this.g.player.char.pos, r = this.g.world.regionAt(p.x, p.z);
    return (REGION_DENSITY[r] || { traffic: 0.4 }).traffic;
  }
  update(dt) {
    const g = this.g, focus = g.trailerFocus || g.player.char.pos, R = g.quality.simRadius; // a trailer moves the focus to its shot
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = 0.35;
      // despawn far cars that are not visible
      for (const v of [...this.cars]) {
        const d = Math.hypot(v.pos.x - focus.x, v.pos.z - focus.z);
        if (d > R + 70 || (v.ai && v.ai.stuck > 25 && d > 60) || v.removed) this.despawn(v);
      }
      for (const v of [...this.parked]) if (Math.hypot(v.pos.x - focus.x, v.pos.z - focus.z) > R + 60 && v.owner !== 'player' && !v.mission) { this.parked.delete(v); if (!v.removed) g.vehicles.remove(v); }
      if (this.cars.size < this.target && !g.cutsceneNoTraffic) this.trySpawn(focus, R);
      if (this.parked.size < g.quality.parked * this.regionFactor()) this.trySpawnParked(focus);
    }
    for (const v of this.cars) if (v.ai && !v.destroyed && v.driver && v.driver.alive && v.driver.vehicle === v) this.drive(v, dt);
    else if (v.ai) { v.ctl.throttle = 0; v.ctl.brake = 0; v.ctl.handbrake = true; v.ctl.steer = 0; } // nobody at the wheel: it rolls to a stop (brake alone would reverse it)
    // after a blowout the driver gets out and runs
    for (const v of this.cars) if (v.blow?.done && v.driver && this.drivers.has(v.driver)) { const d = v.driver; g.player.exitVehicle(d, false); this.releaseDriver(d); v.blow = null; }
    for (const d of this.drivers) d.update(dt);
  }
  pickSpec(x, z) {
    const r = this.g.world.regionAt(x, z);
    const mix = TRAFFIC_MIX[r] || TRAFFIC_MIX.default;
    let id = this.rng.weighted(mix);
    // about one vehicle in six is a motorbike (the developer's MotoGP bike, ridden by one of the city's people)
    if (VEH_BY_ID.get(id)?.kind !== 'moto' && this.rng.next() < 0.17) id = 'veh.motogp';
    const h = this.g.time.hours;
    if (id === 'veh.school.bus' && (h < 6 || h > 18)) id = 'veh.valencia.prairie';
    return id;
  }
  // A spawn point on a lane, 110..R m away, preferring points behind the camera.
  findLaneSpot(focus, R, minD = 110) {
    const net = this.g.world.roads;
    const cam = this.g.camera;
    const fwdX = -Math.sin(this.g.cameraRig.cameraYaw ?? 0), fwdZ = -Math.cos(this.g.cameraRig.cameraYaw ?? 0);
    for (let tries = 0; tries < 12; tries++) {
      const a = this.rng.range(0, Math.PI * 2), d = this.rng.range(minD, R);
      const x = focus.x + Math.cos(a) * d, z = focus.z + Math.sin(a) * d;
      const near = net.nearestEdge(x, z, 150, e => e.kind !== 'track' && e.kind !== 'runway' && e.kind !== 'dirt');
      if (!near) continue;
      const e = near.edge;
      const dir = this.rng.next() < 0.5 ? 1 : -1, lane = this.rng.int(0, e.lanes - 1);
      const sT = dir > 0 ? near.s : e.len - near.s;
      if (sT < 4 || sT > e.len - 4) continue;
      laneTarget(net, e, dir, sT, lane, 0, P);
      const toX = P.x - cam.position.x, toZ = P.z - cam.position.z, dd = Math.hypot(toX, toZ);
      if (dd < 140 && (toX * fwdX + toZ * fwdZ) / dd > 0.5 && tries < 8) continue; // in view and close: try again
      if (this.g.vehicles.nearby(P.x, P.z, 9).length) continue;
      if (this.g.world.waterLevel() > P.y - 0.3) continue;
      return { e, dir, lane, s: sT, x: P.x, z: P.z, y: P.y, yaw: P.ang + (dir > 0 ? 0 : Math.PI) };
    }
    return null;
  }
  trySpawn(focus, R, minD = 110) {
    const spot = this.findLaneSpot(focus, R, minD); if (!spot) return null;
    const spec = this.pickSpec(spot.x, spot.z);
    const sp = VEH_BY_ID.get(spec);
    if (!sp || sp.kind === 'boat' || sp.kind === 'heli' || sp.kind === 'plane') return null;
    const v = this.g.vehicles.spawn(spec, spot.x, spot.z, spot.yaw, { y: spot.y });
    const pers = this.rng.weighted([['commuter', 5], ['timid', 2], ['tourist', 1.5], ['aggressive', 1.5], ['tired', 1]]);
    v.ai = { traffic: true, edge: spot.e, dir: spot.dir, lane: spot.lane, hint: 1, next: null, pers: DRIVERS[pers], persName: pers, stuck: 0, panic: 0, honkT: 0 };
    const speed0 = Math.min(spot.e.speed, 14) * 0.8;
    v.vel.set(Math.sin(spot.yaw) * speed0, 0, Math.cos(spot.yaw) * speed0);
    this.addDriver(v);
    this.cars.add(v);
    return v;
  }
  addDriver(v, look) {
    const c = new Character(this.g, { kind: 'driver', faction: 'civ', look: look || randomLook(this.rng), x: v.pos.x, z: v.pos.z, y: v.pos.y });
    c.vehicle = v; c.seat = 0; v.driver = c;
    this.drivers.add(c);
    return c;
  }
  // A driver who left their car (carjack, crash) becomes a pedestrian.
  releaseDriver(c) { this.drivers.delete(c); this.g.peds?.adopt(c, 'flee'); }
  trySpawnParked(focus) {
    const net = this.g.world.roads;
    const a = this.rng.range(0, Math.PI * 2), d = this.rng.range(40, 150);
    const x = focus.x + Math.cos(a) * d, z = focus.z + Math.sin(a) * d;
    const near = net.nearestEdge(x, z, 120, e => (e.kind === 'street' || e.kind === 'arterial') && !e.elevated);
    if (!near) return;
    const e = near.edge, side = this.rng.next() < 0.5 ? 1 : -1;
    if (near.s < 15 || near.s > e.len - 15) return;
    net.pointOnEdge(e, near.s, side * (e.halfW - 1.15), P);
    if (this.g.vehicles.nearby(P.x, P.z, 6).length) return;
    const cam = this.g.camera.position;
    if (Math.hypot(P.x - cam.x, P.z - cam.z) < 45) return;
    const spec = this.pickSpec(P.x, P.z);
    const sp = VEH_BY_ID.get(spec);
    if (!sp || sp.kind !== 'car' || sp.model === 'bus') return;
    const v = this.g.vehicles.spawn(spec, P.x, P.z, P.ang + (side > 0 ? 0 : Math.PI), { parked: true, y: P.y });
    this.parked.add(v);
  }
  despawn(v) {
    this.cars.delete(v);
    if (v.driver && this.drivers.has(v.driver)) { this.drivers.delete(v.driver); v.driver.dispose(); v.driver = null; }
    for (const p of v.passengers) p.dispose?.();
    if (!v.removed) this.g.vehicles.remove(v);
  }
  // ------------------------------------------------------------------ driving
  drive(v, dt) {
    const g = this.g, net = g.world.roads, ai = v.ai, ctl = v.ctl;
    let e = ai.edge;
    const proj = projectOnEdge(e, v.pos.x, v.pos.z, ai.hint); ai.hint = proj.i;
    let sT = ai.dir > 0 ? proj.s : e.len - proj.s;
    // advance to the next edge once past the node
    if (sT > e.len - 1.2) {
      if (!ai.next) ai.next = chooseNext(net, e, ai.dir, this.rng);
      ai.edge = e = ai.next.edge; ai.dir = ai.next.dir; ai.next = null; ai.hint = ai.dir > 0 ? 1 : e.pts.length - 1;
      ai.lane = Math.min(ai.lane, e.lanes - 1);
      const pr = projectOnEdge(e, v.pos.x, v.pos.z, ai.hint); ai.hint = pr.i; sT = ai.dir > 0 ? pr.s : e.len - pr.s;
    }
    if (proj.d > 25 && !ai.recover) { ai.stuck += dt * 4; }
    const speed = v.speed;
    const look = clamp(5 + speed * 0.85, 6, 24);
    if (sT + look > e.len - 2 && !ai.next) ai.next = chooseNext(net, e, ai.dir, this.rng);
    if (sT + look <= e.len || !ai.next) laneTarget(net, e, ai.dir, Math.min(sT, e.len), ai.lane, Math.min(look, e.len - sT), P);
    else laneTarget(net, ai.next.edge, ai.next.dir, 0, Math.min(ai.lane, ai.next.edge.lanes - 1), sT + look - e.len, P);
    const desired = Math.atan2(P.x - v.pos.x, P.z - v.pos.z);
    const err = wrapAngle(desired - v.yaw);
    ctl.steer = clamp(err * 2.4, -1, 1);
    // target speed
    const pers = ai.pers;
    let vt = e.speed * pers.speed * (ai.panic > 0 ? 1.35 : 1);
    if (e.kind === 'highway') vt = Math.min(vt, v.spec.topSpeed * 0.85);
    vt = Math.min(vt, v.spec.topSpeed * 0.92);
    if (Math.abs(err) > 0.35) vt = Math.min(vt, 6 + 10 * (1 - Math.min(1, Math.abs(err))));
    const toEnd = e.len - sT;
    if (ai.next && toEnd < 35) { const tlim = 5 + 16 * (1 - Math.min(1, ai.next.turn / 1.6)); vt = Math.min(vt, tlim + toEnd * 0.4); }
    // signals: stop at the line on red (and on amber when we can)
    const node = ai.dir > 0 ? e.b : e.a;
    if (node.signal && ai.panic <= 0) {
      const link = node.links.find(l => l.edge === e && (ai.dir > 0 ? l.dir < 0 : l.dir > 0)) || node.links.find(l => l.edge === e);
      const st = net.signalState(node, g.simTime);
      const stopAt = toEnd - node.radius - 2.5;
      if (st && link && st.go !== link.group && stopAt > -1.5 && stopAt < 45) vt = Math.min(vt, Math.sqrt(Math.max(0, 2 * 5 * (stopAt - 0.5))));
      else if (st && link && st.amber && st.go === link.group && stopAt > 12 && stopAt < 30) vt = Math.min(vt, Math.sqrt(Math.max(0, 2 * 4 * stopAt)));
    }
    // following distance and obstacles ahead (vehicles, people, the player)
    const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
    let block = 1e9, blocker = null;
    for (const o of g.vehicles.nearby(v.pos.x, v.pos.z, 32)) {
      if (o === v) continue;
      const dx = o.pos.x - v.pos.x, dz = o.pos.z - v.pos.z;
      const fwd = dx * fx + dz * fz, lat = Math.abs(dx * fz - dz * fx);
      if (fwd <= 0 || lat > 2.4 || Math.abs(o.pos.y - v.pos.y) > 3) continue;
      const gap = fwd - (v.dims.len + o.dims.len) / 2;
      if (gap < block) { block = gap; blocker = o; }
    }
    for (const a of g.actors.near(v.pos.x + fx * 8, v.pos.z + fz * 8, 9)) {
      if (!a.alive || a.vehicle) continue;
      const dx = a.pos.x - v.pos.x, dz = a.pos.z - v.pos.z;
      const fwd = dx * fx + dz * fz, lat = Math.abs(dx * fz - dz * fx);
      if (fwd <= 0 || lat > 1.8) continue;
      const gap = fwd - v.dims.len / 2 - 0.5;
      if (gap < block) { block = gap; blocker = a; }
    }
    if (block < 40 && ai.panic <= 0) {
      const safe = 2.5 + 3.5 * pers.gap;
      const relV = blocker && blocker.vel ? Math.max(0, blocker.vel.x * fx + blocker.vel.z * fz) : 0;
      vt = Math.min(vt, Math.max(0, (block - safe) * 0.9 + relV * 0.8));
      if (block < safe * 0.6) vt = 0;
    }
    // throttle / brake
    const vF = v.speedSigned;
    const errV = vt - vF;
    if (errV > 0.4) { ctl.throttle = clamp(errV * 0.35, 0.15, 1); ctl.brake = 0; }
    else if (errV < -0.6) { ctl.throttle = 0; ctl.brake = clamp(-errV * 0.28, 0.15, 1); }
    else { ctl.throttle = vt > 0.5 ? 0.15 : 0; ctl.brake = vt < 0.3 ? 0.6 : 0; }
    ctl.handbrake = false;
    // stuck behind something: wait, honk, then reverse a little
    if (vt > 3 && speed < 0.6) ai.stuck += dt; else ai.stuck = Math.max(0, ai.stuck - dt * 2);
    if (ai.stuck > pers.patience && ai.honkT <= 0) { ai.honkT = 4; v.hornT = 0.6; g.events.emit('vehicle:horn', v); }
    ai.honkT -= dt;
    if (ai.stuck > 9) { ctl.throttle = 0; ctl.brake = 1; ctl.steer = -ctl.steer; if (ai.stuck > 12) ai.stuck = 4; }
    if (ai.panic > 0) ai.panic -= dt;
  }
}
