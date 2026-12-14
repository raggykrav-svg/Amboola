// Vehicles (doc 6.5): one Vehicle class driven by a handling asset (data/catalog/vehicles.js), never a script per car.
// Cars: grip-limited arcade model (lateral slip, handbrake drifts, ramps). Bikes lean. Boats float and plane.
// Helicopters hover. Damage is visual and functional; a fender tap never explodes a car (fire comes first, with time to leave).
import * as THREE from 'three';
import { VEHICLES } from '../../data/catalog/vehicles.js';
import { buildVehicleMesh, PAINTS, lightMats } from './vehicle_models.js';
import { USER_SPECS, userSpecId, buildUserVehicle } from './user_vehicles.js';
import { clamp, lerp, damp, wrapAngle, DEG, approach } from '../core/math.js';
import { pushCircle } from '../core/spatial.js';
import { DynamicGrid } from '../core/spatial.js';

export const VEH_BY_ID = new Map([...VEHICLES, ...USER_SPECS].map(v => [v.id, v]));
const G = 9.81;
const tmp = {}, tmpG = {};
let VID = 1;

export class Vehicle {
  constructor(game, specId, o = {}) {
    this.g = game; this.id = VID++;
    // every car is the hypercar, every police car the police car, every bike the MotoGP (src/vehicles/user_vehicles.js)
    this.baseSpec = VEH_BY_ID.get(specId) || VEH_BY_ID.get('veh.hypercar');
    this.spec = VEH_BY_ID.get(userSpecId(this.baseSpec)) || this.baseSpec;
    this.kind = this.spec.kind;
    this.paint = o.paint || game.rand.stream('world').pick(PAINTS);
    const built = this.spec.userModel ? buildUserVehicle(this.spec, this.paint) : buildVehicleMesh(this.spec, this.paint);
    this.mesh = built.group; this.wheels = built.wheels; this.dims = built.dims; this.liv = built.liv; this.paintFn = built.setPaint;
    this.rotor = this.mesh.getObjectByName('rotor'); this.tailrotor = this.mesh.getObjectByName('tailrotor');
    game.scene.add(this.mesh);
    this.pos = new THREE.Vector3(o.x || 0, o.y ?? 0, o.z || 0);
    this.prevPos = this.pos.clone();
    this.yaw = o.yaw || 0; this.prevYaw = this.yaw;
    this.vel = new THREE.Vector3(); this.vy = 0; this.angVel = 0;
    this.pitch = 0; this.roll = 0; this.pitchVis = 0; this.rollVis = 0;
    this.steerAngle = 0; this.wheelSpin = 0;
    this.ctl = { throttle: 0, brake: 0, steer: 0, handbrake: false, up: 0, down: 0 };
    this.maxHealth = this.spec.health; this.health = this.maxHealth;
    this.fire = 0; this.destroyed = false; this.sunk = 0; this.inWater = false;
    this.driver = null; this.passengers = [];
    this.owner = o.owner || null;       // 'player' for owned vehicles
    this.mission = o.mission || null;   // mission-critical vehicles are never despawned
    this.parked = !!o.parked; this.locked = o.locked ?? (this.parked && Math.random() < 0.5);
    this.engine = !this.parked; this.rotorSpin = 0;
    this.siren = false; this.horn = false; this.lightsOn = false;
    this.speedSigned = 0; this.grounded = true; this.airTime = 0;
    this.tires = 1; this.spikes = 0; this.flats = [false, false, false, false]; this.blow = null;
    this.lastHitT = 0; this.impact = 0;
    this.ai = null;
    this.radioStation = o.radio ?? null;
    this.stolenFrom = null;
    if (this.kind === 'boat') this.pos.y = game.world.waterLevel() - this.dims.draft * 0.5;
    else if (o.y === undefined) this.pos.y = game.world.groundAt(this.pos.x, this.pos.z, 50).y;
    this.prevPos.copy(this.pos);
    this.sync(1);
  }
  // a new body color (respray): the Blender models recolor their paint; the built-in ones tint their glossy parts
  setPaint(color) {
    this.paint = color;
    if (this.paintFn) { this.paintFn(color); return; }
    if (this.spec.userModel) return; // a model without paint to change (the police car's livery)
    this.mesh.traverse(o => { if (o.isMesh && o.material?.color && o.material.metalness > 0.3 && o.material.roughness < 0.4 && !o.material.transparent && !o.material.userData?.shared) { o.material = o.material.clone(); o.material.color.set(color); } });
  }
  get speed() { return Math.hypot(this.vel.x, this.vel.z); }
  get radius() { return Math.max(this.dims.len, this.dims.wid) / 2; }
  get mph() { return Math.abs(this.speedSigned) * 2.23694; }
  fwd() { return [Math.sin(this.yaw), Math.cos(this.yaw)]; }
  seatWorld(seat = 0, out = new THREE.Vector3()) {
    const D = this.dims, sp = D.seatPos?.[seat]; // measured seats (the Blender models), else the old rule
    const sideOff = sp ? sp[0] : this.kind === 'moto' || this.kind === 'bicycle' ? 0 : (seat % 2 === 0 ? -0.38 : 0.38) * (D.wid / 1.8);
    const back = sp ? sp[1] : seat >= 2 ? -0.9 : (this.kind === 'moto' ? -0.25 : -0.15);
    const [fx, fz] = this.fwd(), rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
    out.set(this.pos.x + fx * back + rx * sideOff, this.pos.y + D.seatY - 0.5 + (sp?.[2] || 0), this.pos.z + fz * back + rz * sideOff);
    return out;
  }
  doorPoint(side = -1, out = new THREE.Vector3()) {
    const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw), [fx, fz] = this.fwd();
    const off = this.dims.wid / 2 + 0.6;
    out.set(this.pos.x + rx * off * side + fx * 0.2, this.pos.y, this.pos.z + rz * off * side + fz * 0.2);
    return out;
  }
  // ------------------------------------------------------------------ physics
  update(dt) {
    this.prevPos.copy(this.pos); this.prevYaw = this.yaw;
    if (this.kinematic) return; // moved by a script (police helicopter, cutscenes)
    if (this.destroyed) { this.burnOut(dt); return; }
    if (this.kind === 'boat') this.boatStep(dt);
    else if (this.kind === 'heli') this.heliStep(dt);
    else if (this.kind === 'plane') this.planeStep(dt);
    else if (this.kind !== 'none') { if (this.blow) this.blowoutStep(dt); this.carStep(dt); }
    this.damageStep(dt);
  }
  carStep(dt) {
    const W = this.g.world, sp = this.spec, c = this.ctl;
    const [fx, fz] = this.fwd(), rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
    let vF = this.vel.x * fx + this.vel.z * fz, vR = this.vel.x * rx + this.vel.z * rz;
    const bike = this.kind === 'moto' || this.kind === 'bicycle';
    // ground under the four wheels (or two for bikes)
    const hw = bike ? 0 : this.dims.wid * 0.42, hl = this.dims.wb / 2;
    // wheels stand on terrain and on road, bridge and pier decks only, and climb at most a curb-sized step:
    // building tops, walls and medians are obstacles, not ground (cars used to hop onto them)
    const yRef = this.pos.y + 0.3;
    const gy = []; let onRamp = false;
    for (const [ox, oz] of bike ? [[0, hl], [0, -hl]] : [[-hw, hl], [hw, hl], [-hw, -hl], [hw, -hl]]) {
      W.vehicleGroundAt(this.pos.x + fx * oz + rx * ox, this.pos.z + fz * oz + rz * ox, yRef, 0.45, tmpG);
      gy.push(tmpG.y); if (tmpG.ramp) onRamp = true;
    }
    if (onRamp) this.rampT = 0.6; else this.rampT = Math.max(0, (this.rampT || 0) - dt);
    const front = bike ? gy[0] : (gy[0] + gy[1]) / 2, rear = bike ? gy[1] : (gy[2] + gy[3]) / 2;
    const groundY = bike ? (gy[0] + gy[1]) / 2 : (gy[0] + gy[1] + gy[2] + gy[3]) / 4;
    const slope = (front - rear) / Math.max(1, this.dims.wb);
    // water: cars stall and fill in deep water
    const water = W.waterLevel();
    this.inWater = water - groundY > 0.85;
    // vertical
    this.vy -= G * dt;
    this.pos.y += this.vy * dt;
    const wasGrounded = this.grounded;
    // a car on the ground stays on it over crests and dips like an arcade racer; it leaves the ground only where the
    // ground falls away by more than half a metre (a ramp's lip, a ledge), so roads never launch it
    // (stunt ramps keep the free-flying rule so their lip launches the car)
    const ramp = this.rampT > 0;
    if (this.pos.y <= groundY + 0.02 || (wasGrounded && (ramp ? this.pos.y - groundY < 0.12 && this.vy <= 0.5 : this.pos.y - groundY < 0.5))) {
      if (!wasGrounded && this.vy < -7) { this.hurt((-this.vy - 7) * 22 * (this.spec.mass / 1500), 'land'); this.g.events.emit('vehicle:land', { v: this, force: -this.vy }); }
      this.pos.y = groundY;
      this.vy = Math.max(-1, vF * slope * 0.92);
      this.grounded = true; this.airTime = 0;
    } else { this.grounded = false; this.airTime += dt; }
    const surface = tmpG.type;
    const nFlat = this.flatCount();
    let grip = sp.grip * this.g.weather.grip * (this.tires < 1 ? lerp(0.45, 1, this.tires) : 1) * (nFlat ? Math.max(0.5, 1 - nFlat * 0.17) : 1);
    const offRoad = surface === 'terrain' && !this.onRoadish();
    if (offRoad) grip *= this.spec.model === 'offroad' || this.spec.model === 'buggy' || this.spec.model === 'dirtbike' ? 0.95 : 0.78;
    if (this.inWater) { this.engine = false; }
    const engineOK = this.engine && this.health > 0 && !this.inWater;
    if (this.grounded) {
      // engine and brakes
      const top = sp.topSpeed * (offRoad ? 0.8 : 1) * (this.health < this.maxHealth * 0.25 ? 0.6 : 1) * (nFlat ? 0.55 : 1), topRev = Math.min(10, top * 0.3);
      let a = 0;
      if (engineOK && c.throttle > 0) a += sp.accel * c.throttle * Math.max(0, 1 - (Math.max(0, vF) / top) ** 2) * (vF < 0 ? 2.2 : 1);
      if (c.brake > 0) {
        if (vF > 0.8) a -= sp.brake * c.brake;
        else if (engineOK && vF > -topRev) a -= sp.accel * 0.7 * c.brake * (vF > 0 ? 3 : 1);
      }
      if (c.handbrake) a -= Math.sign(vF) * Math.min(Math.abs(vF) / dt, 3.5);
      a -= Math.sign(vF) * (0.32 + 0.0006 * vF * vF + (c.throttle === 0 && c.brake === 0 ? 0.6 : 0));
      if (Math.abs(vF) < 0.15 && c.throttle === 0 && !(c.brake > 0 && engineOK)) { vF = 0; a = 0; }
      a -= G * slope * 0.9;
      vF += a * dt;
      if (this.inWater) vF *= Math.exp(-dt * 1.5);
      // steering (bicycle model) with speed-sensitive lock
      const lock = sp.steerDeg * DEG * lerp(1, bike ? 0.35 : 0.24, clamp(Math.abs(vF) / (sp.topSpeed * 0.85), 0, 1));
      this.steerAngle = approach(this.steerAngle, c.steer * lock, dt * (bike ? 3.2 : 2.6));
      let yawRate = (vF * Math.tan(this.steerAngle)) / Math.max(1, this.dims.wb);
      const maxLat = grip * G;
      const rearGrip = c.handbrake ? 0.38 : 1;
      if (Math.abs(yawRate * vF) > maxLat * 1.05) yawRate = Math.sign(yawRate) * (maxLat * 1.05) / Math.max(0.5, Math.abs(vF));
      if (c.handbrake && Math.abs(vF) > 6) yawRate *= 1.45;
      const resp = (bike ? 9 : 7) * grip * (c.handbrake ? 0.6 : 1);
      this.angVel += (yawRate - this.angVel) * Math.min(1, dt * resp);
      // a flat tire drags the car toward its side (the driver has to fight the wheel) and the rim throws sparks
      if (nFlat) {
        const f = this.flats, side = bike ? 0 : (f[1] + f[3]) - (f[0] + f[2]);
        const sv = clamp(Math.abs(vF) / 18, 0, 1);
        this.angVel -= side * sv * 0.55 * dt * 4 * Math.sign(vF || 1);
        if (bike) this.angVel += Math.sin(this.g.simTime * 13) * sv * 0.9 * dt * 4;
        if (this.g.fx && Math.abs(vF) > 4 && Math.random() < dt * 25) {
          const i = f.findIndex(Boolean), ox = bike ? 0 : (i % 2 ? 1 : -1) * hw, oz = bike ? (i === 0 ? hl : -hl) : (i < 2 ? hl : -hl);
          this.g.fx.emit('spark', this.pos.x + fx * oz + rx * ox, this.pos.y + 0.1, this.pos.z + fz * oz + rz * ox, 2, 0.15);
        }
      }
      // lateral friction: slip when the demand exceeds the tires
      const latF = maxLat * rearGrip * (this.inWater ? 0.4 : 1) * 1.15;
      vR -= clamp(vR, -latF * dt, latF * dt);
      if (Math.abs(vR) > 3 && this.g.fx && Math.random() < 0.3) this.g.fx.emit(offRoad ? 'dust' : 'smoke', this.pos.x - fx * 1.6, this.pos.y + 0.2, this.pos.z - fz * 1.6, 1, 0.6);
      this.skid = Math.abs(vR) > 2.6 || (c.brake > 0.8 && vF > 12);
    } else {
      this.angVel *= Math.exp(-dt * 0.4);
      this.skid = false;
    }
    this.yaw = wrapAngle(this.yaw + this.angVel * dt);
    const [nfx, nfz] = this.fwd(), nrx = Math.cos(this.yaw), nrz = -Math.sin(this.yaw);
    this.vel.x = nfx * vF + nrx * vR; this.vel.z = nfz * vF + nrz * vR;
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
    this.speedSigned = vF;
    // attitude: follow the ground, plus weight transfer
    const tPitch = this.grounded ? Math.atan(slope) - ((this.flats[0] + this.flats[1]) - (this.flats[2] + this.flats[3])) * 0.025 : this.pitch + (-0.15 * dt);
    this.pitch = damp(this.pitch, tPitch, this.grounded ? 12 : 2, dt);
    const fl = this.flats, sagRoll = bike ? 0 : ((fl[1] + fl[3]) - (fl[0] + fl[2])) * 0.035;
    const tRoll = sagRoll + (bike ? clamp(-this.angVel * Math.abs(vF) * 0.09, -0.75, 0.75) : (bike ? 0 : clamp(Math.atan((gy[0] - gy[1] + gy[2] - gy[3]) / 2 / Math.max(1, this.dims.wid)), -0.5, 0.5)));
    this.roll = damp(this.roll, tRoll, 10, dt);
    const accelVis = this.grounded ? clamp(-((c.throttle - c.brake) * 0.025), -0.05, 0.05) : 0;
    this.pitchVis = damp(this.pitchVis, accelVis, 6, dt);
    this.rollVis = damp(this.rollVis, bike ? 0 : clamp(this.angVel * vF * 0.004, -0.06, 0.06), 6, dt);
    this.wheelSpin += vF * dt / Math.max(0.2, this.dims.wr);
    // sinking
    if (this.inWater) {
      this.sunk += dt;
      if (water - this.pos.y > 1.6 && this.sunk > 6) this.wreck('drowned');
    } else this.sunk = Math.max(0, this.sunk - dt);
  }
  onRoadish() { return this.g.world.roads.deckAt(this.pos.x, this.pos.z, this.pos.y + 1, 1.5) > -1e8; }
  boatStep(dt) {
    const W = this.g.world, sp = this.spec, c = this.ctl;
    const [fx, fz] = this.fwd(), rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
    let vF = this.vel.x * fx + this.vel.z * fz, vR = this.vel.x * rx + this.vel.z * rz;
    const ground = W.terrain.height(this.pos.x, this.pos.z);
    const surf = W.water.surfaceAt(this.pos.x, this.pos.z, this.g.simTime, this.g.weather.cur.storm);
    const depth = surf - ground;
    const draft = this.dims.draft || 0.4;
    const airboat = this.spec.model === 'airboat';
    const afloat = depth > draft * 0.7 || (airboat && depth > -0.35);
    const engineOK = this.engine && this.health > 0;
    if (afloat) {
      const top = sp.topSpeed, acc = Math.max(2.5, sp.accel);
      let a = 0;
      if (engineOK && c.throttle > 0) a += acc * c.throttle * Math.max(0, 1 - (Math.max(0, vF) / top) ** 2);
      if (engineOK && c.brake > 0) a -= acc * 0.6 * c.brake * (vF > 0 ? 1.4 : 1);
      a -= Math.sign(vF) * (0.15 + 0.012 * vF * vF * (sp.mass > 5000 ? 1.5 : 1));
      vF += a * dt;
      vR *= Math.exp(-dt * (airboat ? 1.4 : 2.6));
      const turn = c.steer * (sp.steerDeg * DEG) * 1.6 * clamp(Math.abs(vF) / 5, 0.25, 1) * (vF < -0.5 ? -1 : 1);
      this.angVel += (turn - this.angVel) * Math.min(1, dt * 2.5);
      const targetY = surf - draft * 0.45 + (vF > top * 0.4 ? 0.15 : 0);
      this.vy += (targetY - this.pos.y) * 30 * dt - this.vy * 6 * dt;
      this.pos.y += this.vy * dt;
      this.pitch = damp(this.pitch, -clamp(vF / top, 0, 1) * 0.07 + Math.sin(this.g.simTime * 1.3 + this.id) * 0.02 * (1 + this.g.weather.cur.storm * 3), 3, dt);
      this.roll = damp(this.roll, clamp(-this.angVel * vF * 0.02, -0.25, 0.25) + Math.sin(this.g.simTime * 0.9 + this.id) * 0.03 * (1 + this.g.weather.cur.storm * 3), 3, dt);
      if (Math.abs(vF) > 6 && this.g.fx && Math.random() < 0.5) this.g.fx.emit('spray', this.pos.x - fx * this.dims.len * 0.45, surf + 0.2, this.pos.z - fz * this.dims.len * 0.45, 1, 0.8, [-fx * 2, 1.5, -fz * 2]);
    } else {
      // beached: hard stop on sand or rocks
      vF *= Math.exp(-dt * 4); vR *= Math.exp(-dt * 4); this.angVel *= Math.exp(-dt * 4);
      const gy = W.groundAt(this.pos.x, this.pos.z, this.pos.y + 2).y;
      this.pos.y = damp(this.pos.y, Math.max(gy, surf - draft), 6, dt);
    }
    this.yaw = wrapAngle(this.yaw + this.angVel * dt);
    const [nfx, nfz] = this.fwd(), nrx = Math.cos(this.yaw), nrz = -Math.sin(this.yaw);
    this.vel.x = nfx * vF + nrx * vR; this.vel.z = nfz * vF + nrz * vR;
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
    this.speedSigned = vF; this.grounded = true;
    if (this.rotor) this.rotor.rotation.z += (engineOK ? 30 + Math.abs(vF) * 3 : 0) * dt;
  }
  heliStep(dt) {
    const W = this.g.world, c = this.ctl, sp = this.spec;
    const grounded = W.groundAt(this.pos.x, this.pos.z, this.pos.y + 0.5).y;
    const canFly = !this.g.weather.airGrounded || this.ai;
    const want = this.engine && this.health > 0 && (this.driver || this.ai) ? 1 : 0;
    this.rotorSpin = approach(this.rotorSpin, want, dt / 2.5);
    const lift = this.rotorSpin >= 0.95 && canFly;
    const [fx, fz] = this.fwd(), rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
    let vF = this.vel.x * fx + this.vel.z * fz, vR = this.vel.x * rx + this.vel.z * rz;
    const top = sp.topSpeed * 0.75;
    if (lift) {
      const targetVy = (c.up - c.down) * 9;
      this.vy = damp(this.vy, targetVy, 2.2, dt);
      vF = damp(vF, (c.throttle - c.brake) * top, 0.8, dt);
      vR = damp(vR, 0, 1.2, dt);
      this.angVel = damp(this.angVel, -c.steer * 1.25, 3, dt);
    } else {
      this.vy -= G * dt * (this.rotorSpin > 0.5 ? 0.4 : 1);
      vF *= Math.exp(-dt * 0.8); vR *= Math.exp(-dt * 0.8); this.angVel *= Math.exp(-dt * 2);
    }
    this.yaw = wrapAngle(this.yaw + this.angVel * dt);
    const [nfx, nfz] = this.fwd(), nrx = Math.cos(this.yaw), nrz = -Math.sin(this.yaw);
    this.vel.x = nfx * vF + nrx * vR; this.vel.z = nfz * vF + nrz * vR;
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt; this.pos.y += this.vy * dt;
    this.pos.y = Math.min(this.pos.y, 900);
    const g = Math.max(grounded, W.waterLevel() - (this.spec.id.includes('coast') ? 0 : 1.5));
    if (this.pos.y <= g) {
      if (this.vy < -7) this.hurt((-this.vy - 7) * 60, 'land');
      this.pos.y = g; this.vy = Math.max(0, this.vy);
      vF *= Math.exp(-dt * 3); this.vel.x *= Math.exp(-dt * 3); this.vel.z *= Math.exp(-dt * 3);
      this.grounded = true;
    } else this.grounded = false;
    this.pitch = damp(this.pitch, -clamp((c.throttle - c.brake), -1, 1) * 0.22 * (lift ? 1 : 0), 3, dt);
    this.roll = damp(this.roll, clamp(this.angVel * 0.18, -0.35, 0.35), 3, dt);
    this.speedSigned = vF;
    if (this.rotor) this.rotor.rotation.y += this.rotorSpin * 26 * dt;
    if (this.tailrotor) this.tailrotor.rotation.x += this.rotorSpin * 40 * dt;
    if (this.rotorSpin > 0.5 && this.pos.y - grounded < 12 && this.g.fx && Math.random() < 0.4) this.g.fx.emit(W.waterLevel() > grounded ? 'spray' : 'dust', this.pos.x, Math.max(grounded, W.waterLevel()) + 0.3, this.pos.z, 2, 6);
  }
  planeStep(dt) {
    const W = this.g.world, c = this.ctl, sp = this.spec;
    const ground = W.groundAt(this.pos.x, this.pos.z, this.pos.y + 1).y;
    this.thrust = approach(this.thrust || 0, this.engine && this.health > 0 ? (c.throttle > 0 ? 1 : c.brake > 0 ? 0 : this.thrust || 0) : 0, dt * 0.5);
    const top = sp.topSpeed * 0.6;
    let v = this.speedPlane || 0;
    v += (this.thrust * (sp.model === 'jet' ? 22 : 14) - 0.02 * v * v * 0.15 - (this.grounded && c.brake > 0 ? 6 : 0)) * dt;
    v = clamp(v, 0, top);
    const stall = 24;
    const pitchIn = (c.up - c.down);
    this.pitch = clamp(this.pitch + pitchIn * dt * (v > stall ? 0.8 : 0), -0.6, 0.6);
    this.roll = damp(this.roll, -c.steer * 0.7 * (this.grounded ? 0 : 1), 2, dt);
    this.angVel = this.grounded ? c.steer * -0.6 * clamp(v / 10, 0, 1) : -this.roll * 0.6;
    this.yaw = wrapAngle(this.yaw + this.angVel * dt);
    const [fx, fz] = this.fwd();
    const climb = v > stall ? Math.sin(-this.pitch) * v : -Math.max(0, stall - v) * 0.5 - (this.grounded ? 0 : 3);
    this.vel.set(fx * v * Math.cos(this.pitch), 0, fz * v * Math.cos(this.pitch));
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
    this.pos.y += (this.grounded && v < stall ? 0 : climb) * dt;
    if (this.pos.y <= ground) {
      if (!this.grounded && climb < -8) this.hurt(400, 'land'); // a hard landing, not a plane parked on the ground
      this.pos.y = ground; this.grounded = true; if (this.pitch > 0) this.pitch = damp(this.pitch, 0, 3, dt);
    } else this.grounded = false;
    this.speedPlane = v; this.speedSigned = v;
    if (this.rotor) this.rotor.rotation.z += this.thrust * 40 * dt;
  }
  // ------------------------------------------------------------------ damage
  hurt(amount, type = 'impact', source = null) {
    if (this.destroyed || amount <= 0) return;
    const mul = type === 'bullet' ? 1.5 : type === 'explosion' ? 2.2 : 1;
    if (type === 'bullet' && this.fire > 0) this.fire += 0.5; // more shots into a burning car: it blows sooner
    this.health = Math.max(0, this.health - amount * mul);
    this.lastAttacker = source || this.lastAttacker;
    if (this.health <= 0 && !this.fire) this.fire = 0.01;
  }
  damageStep(dt) {
    const fx = this.g.fx;
    const frac = this.health / this.maxHealth;
    if (fx && frac < 0.35 && Math.random() < dt * (frac < 0.15 ? 12 : 4)) fx.emit(frac < 0.15 ? 'blacksmoke' : 'smoke', this.pos.x + Math.sin(this.yaw) * this.dims.len * 0.35, this.pos.y + this.dims.h * 0.8, this.pos.z + Math.cos(this.yaw) * this.dims.len * 0.35, 1, 0.4);
    if (this.fire > 0) {
      this.fire += dt;
      if (fx && Math.random() < dt * 30) fx.emit('fire', this.pos.x + Math.sin(this.yaw) * this.dims.len * 0.3, this.pos.y + this.dims.h * 0.6, this.pos.z + Math.cos(this.yaw) * this.dims.len * 0.3, 1, 0.8);
      if (this.fire > 5) this.explode();
    }
  }
  flatCount() { return this.flats[0] + this.flats[1] + this.flats[2] + this.flats[3]; }
  // Which wheel a bullet at world point p hit, or -1. Wheels: 0 front left, 1 front right, 2 rear left, 3 rear right
  // (a bike: 0 front, 1 rear).
  wheelAt(p) {
    if (this.kind !== 'car' && this.kind !== 'moto') return -1;
    const [fx, fz] = this.fwd(), rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
    const dx = p.x - this.pos.x, dz = p.z - this.pos.z, lx = dx * rx + dz * rz, lz = dx * fx + dz * fz, ly = p.y - this.pos.y;
    const wr = this.dims.wr || 0.34, hl = this.dims.wb / 2, bike = this.kind === 'moto';
    if (ly > wr * 2 + 0.08) return -1;
    const hw = bike ? 0 : this.dims.wid * 0.42;
    const list = bike ? [[0, hl], [0, -hl]] : [[-hw, hl], [hw, hl], [-hw, -hl], [hw, -hl]];
    let best = -1, bd = 1e9;
    list.forEach(([wx, wz], i) => { const ez = Math.abs(lz - wz), ex = Math.abs(lx - wx); if (ez < wr + 0.2 && ex < (bike ? 0.4 : 0.5)) { const d = ez + ex; if (d < bd) { bd = d; best = i; } } });
    return best;
  }
  // A shot tire goes flat: no fire, no explosion. Someone else at the wheel loses control and crashes.
  flatten(i, source = null) {
    if (i < 0 || this.flats[i] || this.destroyed) return false;
    this.flats[i] = true;
    this.tires = Math.min(this.tires, Math.max(0.25, 1 - this.flatCount() * 0.25));
    this.lastAttacker = source || this.lastAttacker;
    const player = this.g.player?.char;
    if (this.driver && this.driver !== player && !this.blow && this.speed > 3) {
      const f = this.flats, side = this.kind === 'moto' ? (Math.random() < 0.5 ? -1 : 1) : ((f[1] + f[3]) - (f[0] + f[2])) || (Math.random() < 0.5 ? -1 : 1);
      this.blow = { t: 0, side, done: false };
    }
    this.g.events.emit('vehicle:flat', { v: this, wheel: i, source });
    if (this.kind === 'moto' && this.speed > 14) setTimeout(() => { if (!this.destroyed && this.driver) this.g.events.emit('vehicle:eject', { v: this, speed: this.speed }); }, 700);
    return true;
  }
  // The driver of a car with a blown tire: a jerk of the wheel toward the flat side, throttle held in panic, then
  // braking hard; the car usually ends up off the road or in something. Then they get out.
  blowoutStep(dt) {
    const b = this.blow, c = this.ctl;
    if (this.driver === this.g.player?.char || !this.driver) { this.blow = null; return; }
    b.t += dt;
    if (b.t < 1.8) { c.throttle = 0.7; c.brake = 0; c.steer = clamp(b.side * 0.85 + Math.sin(b.t * 9) * 0.35, -1, 1); c.handbrake = false; }
    else if (b.t < 5) { c.throttle = 0; c.brake = 0.5; c.steer = b.side * 0.6; c.handbrake = this.speed > 12 && b.t < 2.6; }
    else { c.throttle = 0; c.brake = 1; c.steer = 0; c.handbrake = false; if (this.speed < 0.6) b.done = true; }
  }
  explode() {
    if (this.destroyed) return;
    this.wreck('explosion');
    this.g.events.emit('explosion', { x: this.pos.x, y: this.pos.y + 0.5, z: this.pos.z, radius: 7, damage: 120, source: this.lastAttacker, vehicle: this });
  }
  wreck(reason) {
    if (this.destroyed) return;
    this.destroyed = true; this.engine = false; this.health = 0; this.burnT = 0;
    this.mesh.traverse(o => { if (o.isMesh && o.material && o.material.color && !o.material.userData?.shared) { o.material = o.material.clone(); o.material.color.multiplyScalar(0.18); o.material.metalness = 0.2; } });
    this.g.events.emit('vehicle:destroyed', { v: this, reason });
  }
  burnOut(dt) {
    this.burnT += dt;
    this.vy -= G * dt; this.pos.y += this.vy * dt;
    const gy = this.kind === 'boat' ? this.g.world.terrain.height(this.pos.x, this.pos.z) : this.g.world.groundAt(this.pos.x, this.pos.z, this.pos.y + 1).y;
    if (this.pos.y < gy) { this.pos.y = gy; this.vy = 0; }
    this.vel.multiplyScalar(Math.exp(-dt * 2)); this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
    if (this.g.fx && this.burnT < 25 && Math.random() < dt * 10) this.g.fx.emit(this.burnT < 12 ? 'fire' : 'blacksmoke', this.pos.x, this.pos.y + 1, this.pos.z, 1, 1.2);
  }
  // ------------------------------------------------------------------ visuals
  sync(alpha = 1, interp = false) {
    const m = this.mesh;
    if (interp) {
      m.position.lerpVectors(this.prevPos, this.pos, alpha);
      m.rotation.set(0, this.prevYaw + wrapAngle(this.yaw - this.prevYaw) * alpha, 0);
    } else { m.position.copy(this.pos); m.rotation.set(0, this.yaw, 0); }
    m.rotation.order = 'YXZ';
    m.rotation.x = -(this.pitch + this.pitchVis);
    m.rotation.z = this.roll + this.rollVis;
    for (const w of this.wheels) {
      w.mesh.rotation.order = 'YXZ';
      w.mesh.rotation.x = this.wheelSpin;
      if (w.front) w.mesh.rotation.y = this.steerAngle;
    }
  }
  dispose() {
    this.g.scene.remove(this.mesh);
    this.mesh.traverse(o => { if (o.isMesh) { /* geometries are shared or cached; materials shared */ } });
  }
}

// ---------------------------------------------------------------------------------------------- manager
export class VehicleManager {
  constructor(game) {
    this.g = game; this.list = []; this.grid = new DynamicGrid(16);
    this._near = [];
  }
  spawn(specId, x, z, yaw = 0, o = {}) {
    const v = new Vehicle(this.g, specId, { x, z, yaw, ...o });
    this.list.push(v);
    return v;
  }
  remove(v) {
    const i = this.list.indexOf(v); if (i >= 0) this.list.splice(i, 1);
    v.dispose(); v.removed = true;
    this.g.events.emit('vehicle:removed', v);
  }
  nearby(x, z, r, out = []) {
    out.length = 0;
    for (const v of this.grid.query(x, z, r + 8, this._near)) if (Math.hypot(v.pos.x - x, v.pos.z - z) < r + v.radius) out.push(v);
    return out;
  }
  update(dt) {
    const L = this.list;
    for (const v of L) v.update(dt);
    this.grid.clear();
    for (const v of L) this.grid.insert(v, v.pos.x, v.pos.z);
    // static collisions: three circles along the body
    const cols = this.g.world.colliders;
    const cand = [];
    for (const v of L) {
      if (v.kind === 'plane' && !v.grounded) continue;
      const r = v.kind === 'moto' || v.kind === 'bicycle' ? 0.45 : v.dims.wid / 2;
      const n = v.kind === 'heli' ? 1 : 3;
      const [fx, fz] = v.fwd();
      for (let k = 0; k < n; k++) {
        const off = n === 1 ? 0 : (k - 1) * (v.dims.len / 2 - r * 0.8);
        const cx = v.pos.x + fx * off, cz = v.pos.z + fz * off;
        const rr = v.kind === 'heli' ? 4.5 : r;
        cols.query(cx, cz, rr + 0.5, cand);
        for (const c of cand) {
          if (v.pos.y + v.dims.h < c.y0 + 0.05 || v.pos.y + 0.4 > c.y1 || c.data?.plaza) continue;
          const p = pushCircle(c, cx, cz, rr);
          if (!p) continue;
          const vn = v.vel.x * p.nx + v.vel.z * p.nz;
          if (c.data?.breakable && -vn > 4.5 && v.spec.mass > 500) { this.g.world.breakPole?.(c, v); v.vel.multiplyScalar(0.82); continue; }
          v.pos.x += p.x; v.pos.z += p.z;
          if (vn < 0) {
            v.vel.x -= 1.3 * vn * p.nx; v.vel.z -= 1.3 * vn * p.nz;
            v.vel.multiplyScalar(0.9);
            // torque from an off-center hit
            v.angVel += clamp(off * (p.nx * fz - p.nz * fx) * -vn * 0.06, -2, 2);
            const impact = -vn;
            if (impact > 3.5) this.impact(v, impact, c);
          }
        }
      }
    }
    // vehicle vs vehicle
    for (const a of L) {
      for (const b of this.grid.query(a.pos.x, a.pos.z, 12, this._near)) {
        if (b.id <= a.id || a.kind === 'heli' || b.kind === 'heli') continue;
        if (Math.abs(a.pos.y - b.pos.y) > 2.2) continue;
        const d0 = Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z);
        if (d0 > a.radius + b.radius) continue;
        this.collidePair(a, b);
      }
    }
    for (const v of L) if (v.hornT > 0) v.hornT -= dt;
  }
  circles(v) {
    const r = v.kind === 'moto' || v.kind === 'bicycle' ? 0.45 : v.dims.wid / 2;
    const [fx, fz] = v.fwd(), out = [];
    const n = v.dims.len > 6 ? 4 : 3;
    for (let k = 0; k < n; k++) { const off = ((k / (n - 1)) - 0.5) * (v.dims.len - 2 * r); out.push([v.pos.x + fx * off, v.pos.z + fz * off, r, off]); }
    return out;
  }
  collidePair(a, b) {
    const ca = this.circles(a), cb = this.circles(b);
    for (const [ax, az, ar, ao] of ca) for (const [bx, bz, br, bo] of cb) {
      const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz), m = ar + br;
      if (d >= m || d < 1e-4) continue;
      const nx = dx / d, nz = dz / d, pen = m - d;
      const ma = a.spec.mass, mb = b.spec.mass, ta = mb / (ma + mb), tb = ma / (ma + mb);
      a.pos.x -= nx * pen * ta; a.pos.z -= nz * pen * ta; b.pos.x += nx * pen * tb; b.pos.z += nz * pen * tb;
      const rv = (b.vel.x - a.vel.x) * nx + (b.vel.z - a.vel.z) * nz;
      if (rv < 0) {
        const j = (-(1.25) * rv) / (1 / ma + 1 / mb);
        a.vel.x -= (j / ma) * nx; a.vel.z -= (j / ma) * nz; b.vel.x += (j / mb) * nx; b.vel.z += (j / mb) * nz;
        const [afx, afz] = a.fwd(), [bfx, bfz] = b.fwd();
        a.angVel += clamp(ao * (nx * afz - nz * afx) * (j / ma) * 0.08, -2, 2);
        b.angVel -= clamp(bo * (nx * bfz - nz * bfx) * (j / mb) * 0.08, -2, 2);
        const impact = -rv;
        if (impact > 2.5) { this.impact(a, impact * ta * 1.6, null, b); this.impact(b, impact * tb * 1.6, null, a); }
      }
      return;
    }
  }
  impact(v, speed, collider, other = null) {
    const now = this.g.simTime;
    const dmg = (speed - 3) * (speed - 3) * 2.4 * (v.kind === 'moto' || v.kind === 'bicycle' ? 0.6 : 1);
    v.hurt(dmg, 'impact', other?.driver || null);
    if (now - v.lastHitT > 0.25) {
      v.lastHitT = now;
      this.g.events.emit('vehicle:impact', { v, speed, other, collider });
      if (this.g.fx && speed > 6) this.g.fx.emit('spark', v.pos.x, v.pos.y + 0.6, v.pos.z, 6, 0.5);
    }
    if ((v.kind === 'moto' || v.kind === 'bicycle') && speed > 8.5) this.g.events.emit('vehicle:eject', { v, speed });
  }
  frame(alpha) {
    const playerV = this.g.player?.char?.vehicle;
    const LM = lightMats(), night = this.g.world.night || 0;
    LM.head.emissiveIntensity = 0.2 + night * 2.6; LM.tail.emissiveIntensity = 0.25 + night * 1.2;
    const flash = Math.sin(this.g.simTime * 14) > 0;
    const sirensOn = this.list.some(v => v.siren);
    LM.red.emissiveIntensity = sirensOn ? (flash ? 4 : 0.2) : 0.2; LM.blue.emissiveIntensity = sirensOn ? (flash ? 0.2 : 4) : 0.2;
    for (const v of this.list) v.sync(alpha, v === playerV);
  }
}
