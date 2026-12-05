// Vehicles: the Ranger Jeep, the Tour Car (with its tour-track autopilot), the Rhino Truck and the Bubble Orb.
// Arcade physics: every wheel samples the ground and pushes the body up through a spring and damper (heave, pitch
// and roll), so the cars bounce over bumps, fly off crests and land again. Tyres grip sideways, the handbrake lets
// the back slide, slopes pull you downhill, walls, trees and other cars push you out, water drowns engines.
import * as THREE from 'three';
import { loadGLB } from './world.js';
import { clamp, lerp, damp, dampAngle, wrapAngle, angleDiff, segDist } from './util.js';

const G0 = 12.5;                    // a little more than real gravity: snappier, less floaty jumps
const UP = new THREE.Vector3(0, 1, 0);

export const KINDS = {
  jeep_ranger: {
    file: 'jeep_ranger', name: 'Ranger Jeep', icon: '🚙', type: 'car',
    accel: 11.5, maxSpeed: 35, reverse: 8.5, brake: 24, grip: 10, steer: 0.62, offroad: 0.94, rough: 0.7,
    freq: 8.2, zeta: 0.5, travelUp: 0.32, mass: 1.6, cgH: 0.75, horn: 'jeep', paint: 'MAT_car_sand',
    seats: ['SEAT_driver', 'SEAT_passenger', 'SEAT_rear_L', 'SEAT_rear_R'], seatDrop: 0.95,
    desc: 'Fast, tough and a bit bouncy. The rangers\' favourite.',
  },
  suv_tour: {
    file: 'suv_tour', name: 'Tour Car', icon: '🚐', type: 'car',
    accel: 9, maxSpeed: 28, reverse: 9, brake: 20, grip: 11, steer: 0.56, offroad: 0.8, rough: 1.4,
    freq: 7.5, zeta: 0.55, travelUp: 0.25, mass: 2, cgH: 0.9, horn: 'tour', paint: 'MAT_car_teal',
    seats: ['SEAT_1L', 'SEAT_1R', 'SEAT_2L', 'SEAT_2R', 'SEAT_3L', 'SEAT_3R'], seatDrop: 0.95, tour: true,
    desc: 'Comfy, slow and full of snacks. Press T to let it drive the tour by itself.',
  },
  truck_armored: {
    file: 'truck_armored', name: 'Rhino Truck', icon: '🚛', type: 'car',
    accel: 7.2, maxSpeed: 30, reverse: 8, brake: 18, grip: 12, steer: 0.5, offroad: 0.97, rough: 0.6,
    freq: 7, zeta: 0.6, travelUp: 0.42, mass: 5, cgH: 1.2, horn: 'truck', paint: 'MAT_car_charcoal',
    seats: ['SEAT_driver', 'SEAT_gunner', 'SEAT_rear_1', 'SEAT_rear_2'], seatDrop: 0.95, turret: true,
    desc: 'Heavy, slow and unstoppable. Pushes almost anything out of the way.',
  },
  orb_ride: {
    file: 'orb_ride', name: 'Bubble Orb', icon: '🔮', type: 'orb',
    accel: 8.5, maxSpeed: 19, reverse: 8, brake: 12, grip: 3, steer: 2.4, offroad: 1, rough: 0,
    radius: 1.45, mass: 0.9, horn: 'orb', paint: 'MAT_car_orange',
    seats: ['SEAT_L', 'SEAT_R'], seatDrop: 1.55,
    desc: 'A rolling glass bubble. Goes anywhere, floats on water, bounces off everything.',
  },
};

export const PAINTS = {
  stock: { name: 'Park Original', color: null },
  flamingo: { name: 'Flamingo Pink', color: '#ff6fb0' },
  lava: { name: 'Lava Orange', color: '#ff5a1a' },
  lime: { name: 'Raptor Lime', color: '#8ee34a' },
  ocean: { name: 'Lagoon Blue', color: '#2b8cff' },
  gold: { name: 'Golden Egg', color: '#ffc933', metal: 0.85 },
  zebra: { name: 'Midnight', color: '#1b1d2a' },
  rainbow: { name: 'Glitch Rainbow', color: '#ff00ff', rainbow: true },
};

// ------------------------------------------------------------------ templates
async function loadTemplate(kind) {
  const S = KINDS[kind];
  const gltf = await loadGLB(`./assets/vehicles/${S.file}.glb`);
  const root = gltf.scene;
  root.updateMatrixWorld(true);
  const info = { root, colBox: null };
  root.traverse(o => {
    if (o.name === 'COL_body') { o.visible = false; info.colBox = new THREE.Box3().setFromObject(o); }
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true;
    const ms = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of ms) {
      const n = (m.name || '').replace(/\.\d+$/, '');
      if (n === 'MAT_car_glass') { m.transparent = true; m.opacity = 0.32; m.depthWrite = false; m.roughness = 0.05; m.metalness = 0.2; }
      if (n === 'MAT_car_chrome' || n === 'MAT_car_steel') { m.metalness = Math.max(m.metalness, 0.7); m.roughness = Math.min(m.roughness, 0.35); }
      if (/decal|emblem/.test(n) && m.map) { m.map.anisotropy = 8; m.transparent = true; m.alphaTest = 0.05; }
    }
  });
  return info;
}

const tmpV = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(0, 0, 0, 'YXZ');

// ------------------------------------------------------------------ a car
export class Vehicle {
  constructor(mgr, kind, template, id) {
    this.mgr = mgr; this.world = mgr.world; this.game = mgr.game;
    this.kind = kind; this.spec = KINDS[kind]; this.id = id;
    const S = this.spec;
    const root = template.root.clone(true);
    root.name = 'vehicle_' + id;
    this.root = root;
    this.p = new THREE.Vector3(); this.v = new THREE.Vector3();
    this.yaw = 0; this.pitch = 0; this.roll = 0; this.pitchV = 0; this.rollV = 0; this.yawRate = 0;
    this.steerAng = 0; this.steerVis = 0;
    this.contacts = 0; this.airT = 0; this.onRoad = false; this.surface = 'terrain';
    this.driver = null; this.lights = false; this.flipT = 0; this.floodT = 0; this.stuckT = 0;
    this.braking = false; this.reversing = false; this.handbrake = false;
    this.auto = null;           // autopilot: { path, i, speed, loop }
    this.ctl = { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false };
    this.sleep = false; this.hitCool = 0; this.jumpAir = 0; this.maxAirH = 0;
    this.speedKmh = 0;
    // per-vehicle materials (lights and paint change per car)
    const matMap = new Map();
    root.traverse(o => {
      if (!o.isMesh) return;
      const swap = m => {
        if (!matMap.has(m)) {
          const c = m.clone();
          matMap.set(m, c);
        }
        return matMap.get(m);
      };
      o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material);
    });
    this.mats = { head: [], tail: [], paint: [] };
    for (const m of matMap.values()) {
      const n = (m.name || '').replace(/\.\d+$/, '');
      if (n === 'MAT_car_headlight') { m.emissive = new THREE.Color('#fff4d0'); m.emissiveIntensity = 0.15; this.mats.head.push(m); }
      if (n === 'MAT_car_taillight') { m.emissive = new THREE.Color('#ff1a0a'); m.emissiveIntensity = 0.25; this.mats.tail.push(m); }
      if (n === S.paint) { this.mats.paint.push(m); m.userData.stock = m.color.clone(); m.userData.stockMetal = m.metalness; m.userData.stockRough = m.roughness; }
    }
    // collision shape: circles along the body
    const cb = template.colBox || new THREE.Box3(new THREE.Vector3(-1, 0, -2), new THREE.Vector3(1, 2, 2));
    this.halfW = (cb.max.x - cb.min.x) / 2; this.halfL = (cb.max.z - cb.min.z) / 2;
    this.bodyY0 = Math.max(0.3, cb.min.y); this.bodyY1 = cb.max.y;
    this.zMid = (cb.max.z + cb.min.z) / 2;
    const nC = Math.max(2, Math.ceil((this.halfL * 2) / (this.halfW * 2)));
    this.circles = [];
    const rr = this.halfW * 0.98;
    for (let i = 0; i < nC; i++) this.circles.push({ z: this.zMid + lerp(-this.halfL + rr, this.halfL - rr, nC === 1 ? 0.5 : i / (nC - 1)), r: rr });
    this.radius = Math.hypot(this.halfW, this.halfL);
    // named parts
    const N = {};
    root.traverse(o => { if (o.name) N[o.name] = o; });
    this.nodes = N;
    this.camOffset = N.CAM_chase ? N.CAM_chase.position.clone() : new THREE.Vector3(0, 3, -8);
    this.seats = S.seats.map(n => N[n]).filter(Boolean);
    this.setupWheels();
    this.setupDoors();
    if (N.steering_wheel) { this.steeringWheel = N.steering_wheel; this.swQ = N.steering_wheel.quaternion.clone(); }
    if (S.turret && N.TURRET_searchlight) { this.turret = N.TURRET_searchlight; this.turretYaw = 0; }
    this.headPts = Object.keys(N).filter(n => n.startsWith('LIGHT_head')).map(n => N[n]);
    this.mgr.game.scene.add(root);
  }

  setupWheels() {
    this.wheels = [];
    const N = this.nodes;
    for (const [name, o] of Object.entries(N)) {
      if (!/^WHEEL_/.test(name)) continue;
      if (o.parent !== this.root) continue;
      const bb = new THREE.Box3().setFromObject(o);
      const r = (bb.max.y - bb.min.y) / 2;
      const steer = new THREE.Group(); steer.position.copy(o.position);
      const spin = new THREE.Group(); steer.add(spin);
      this.root.add(steer);
      spin.add(o); o.position.set(0, 0, 0);
      const front = /F[LR]$/.test(name);
      this.wheels.push({ name, steer, spin, x: steer.position.x, y: steer.position.y, z: steer.position.z, r, front, comp: 0, x0: 0, xdot: 0, contact: false, angle: 0, ground: 'terrain' });
    }
    const n = this.wheels.length;
    const S = this.spec;
    const w = S.freq || 8;                            // natural frequency (rad/s) of the bounce
    this.K = w * w / n; this.C = 2 * (S.zeta || 0.5) * w / n;
    this.droop = G0 / (n * this.K);                     // how far a wheel can hang before it loses all force
    this.Ip = this.wheels.reduce((a, w) => a + w.z * w.z, 0) / n * 1.3;
    this.Ir = this.wheels.reduce((a, w) => a + w.x * w.x, 0) / n * 1.6;
    const fz = this.wheels.filter(w => w.front).map(w => w.z), rz = this.wheels.filter(w => !w.front).map(w => w.z);
    this.wheelbase = fz.length && rz.length ? (fz.reduce((a, b) => a + b, 0) / fz.length) - (rz.reduce((a, b) => a + b, 0) / rz.length) : 2.6;
  }

  setupDoors() {
    this.doors = [];
    for (const [name, o] of Object.entries(this.nodes)) {
      if (!/^(DOOR_|REAR_DOOR_|HATCH$)/.test(name) || o.parent !== this.root) continue;
      const pivot = new THREE.Group(); pivot.position.copy(o.position);
      this.root.add(pivot); pivot.add(o); o.position.set(0, 0, 0);
      const left = /_L$/.test(name);
      const type = /slide/.test(name) ? 'slide' : name === 'HATCH' ? 'hatch' : /REAR/.test(name) ? 'rear' : 'swing';
      this.doors.push({ name, pivot, left, type, open: 0, target: 0, x0: pivot.position.x, z0: pivot.position.z });
    }
  }
  openDoors(side = 'driver', t = 0.9) {
    for (const d of this.doors) {
      if (side === 'all' || (side === 'driver' && (d.left || d.type === 'hatch') && d.type !== 'rear')) { d.target = 1; d.closeAt = this.mgr.game.t + t; }
    }
  }
  updateDoors(dt) {
    const t = this.mgr.game.t;
    for (const d of this.doors) {
      if (d.closeAt && t > d.closeAt) { d.target = 0; d.closeAt = 0; }
      d.open = d.target > d.open ? Math.min(1, d.open + dt * 3.2) : Math.max(0, d.open - dt * 2.6);
      const e = d.open * d.open * (3 - 2 * d.open);
      if (d.type === 'swing') d.pivot.rotation.y = (d.left ? -1 : 1) * e * 1.15;
      else if (d.type === 'rear') d.pivot.rotation.y = (d.left ? -1 : 1) * e * 1.6;
      else if (d.type === 'slide') { d.pivot.position.z = d.z0 - e * 0.85; d.pivot.position.x = d.x0 + (d.left ? 1 : -1) * e * 0.08; }
      else if (d.type === 'hatch') d.pivot.rotation.x = -e * 1.3;
    }
  }

  // ------------------------------------------------------------ placement
  place(x, y, z, yaw) {
    this.p.set(x, y, z); this.v.set(0, 0, 0);
    this.yaw = yaw; this.pitch = 0; this.roll = 0; this.pitchV = this.rollV = this.yawRate = 0;
    const g = this.world.groundAt(x, z, y + 3, 3);
    this.p.y = g.y + 0.05;
    this.resetWheels();
    this.airT = 0; this.flipT = 0; this.floodT = 0; this.sleep = false;
    // settle on the ground
    for (let i = 0; i < 90; i++) this.step(1 / 120, { throttle: 0, brake: 0, steer: 0, handbrake: true });
    this.v.set(0, 0, 0);
    this.syncVisual();
  }
  // tow back to the nearest road, facing along it
  tow() {
    // numbers broke? start again from the last place the wheels were on the ground
    if (!isFinite(this.p.x + this.p.y + this.p.z)) this.p.set(this.safe ? this.safe.x : 0, this.safe ? this.safe.y : 0, this.safe ? this.safe.z : 0);
    if (!isFinite(this.yaw)) this.yaw = 0;
    const r = this.world.nearestRoad(this.p.x, this.p.z, 60);
    if (!r) { this.place(this.p.x, this.p.y + 3, this.p.z, this.yaw); return; }
    const s = r.seg;
    let yaw = Math.atan2(s.bx - s.ax, s.bz - s.az);
    if (Math.abs(angleDiff(this.yaw, yaw)) > Math.PI / 2) yaw = wrapAngle(yaw + Math.PI);
    // step off the centre line a little so we do not land on another car
    this.place(r.x, r.y + 1, r.z, yaw);
  }

  // ------------------------------------------------------------ physics
  step(h, ctl) {
    const S = this.spec, W = this.world, p = this.p, v = this.v;
    const G = G0 * (this.mgr.game.glitch?.grav || 1);   // FUEGO-9000 sometimes forgets which planet this is
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    const fx = sy, fz = cy, lx = cy, lz = -sy;
    const sP = Math.sin(this.pitch), sR = Math.sin(this.roll);
    const cP = Math.cos(this.pitch), cR = Math.cos(this.roll);
    const n = this.wheels.length;
    let ay = 0, aP = 0, aR = 0, contacts = 0, gnx = 0, gny = 0, gnz = 0, road = 0, sand = 0, wet = 0;
    for (const w of this.wheels) {
      const wx = p.x + lx * w.x + fx * w.z, wz = p.z + lz * w.x + fz * w.z;
      const restY = p.y + w.y * cP * cR - sP * w.z + sR * w.x;
      const g = W.groundAt(wx, wz, restY + 0.3, 1.0);
      const x = g.y + w.r - restY;                     // + : wheel pushed up into the body
      // compression speed for the damper; after a teleport (x0 = null) there is no "before" to compare with
      w.xdot = w.x0 === null ? 0 : clamp((x - w.x0) / h, -25, 25); w.x0 = x;
      w.comp = x;
      w.ground = g.kind;
      if (x > -this.droop * 1.5 && cP * cR > 0.2) {
        w.contact = true; contacts++;
        let a = G / n + this.K * x + this.C * w.xdot;          // spring + damper (resists compression speed)
        // bump stop (past its end the hard stop below lifts the body instead of an ever bigger kick)
        if (x > S.travelUp) a += this.K * 30 * Math.min(x - S.travelUp, 0.35) + Math.max(0, w.xdot) * this.C * 2;
        a = Math.max(0, a);
        ay += a; aP -= a * w.z / this.Ip; aR += a * w.x / this.Ir;
        gnx += g.nx; gny += g.ny; gnz += g.nz;
        if (g.kind === 'terrain') { if (W.onRoad(wx, wz)) road++; else if (g.y < 4.5) sand++; }
        else road++;
        // hard stop: never let the body sink into the ground
        if (x > S.travelUp + 0.35) { p.y += (x - S.travelUp - 0.35) / n * 2; if (v.y < 0) v.y *= 0.5; }
      } else w.contact = false;
    }
    this.contacts = contacts;
    const tr = contacts / n;
    const grounded = contacts > 0;
    if (grounded) { const L = Math.hypot(gnx, gny, gnz) || 1; gnx /= L; gny /= L; gnz /= L; } else { gnx = 0; gny = 1; gnz = 0; }
    this.onRoad = road >= n / 2;
    this.surface = this.onRoad ? 'road' : sand > n / 2 ? 'sand' : 'dirt';
    // water
    const water = W.waterAt(p.x, p.z);
    const sub = water - (p.y + 0.4);           // how deep the body is under the water
    this.inWater = sub > 0;
    // ---- horizontal: engine, brakes, grip
    let vF = v.x * fx + v.z * fz, vL = v.x * lx + v.z * lz;
    const offF = this.onRoad ? 1 : this.surface === 'sand' ? S.offroad * 0.85 : S.offroad;
    const top = S.maxSpeed * offF * (ctl.boost ? 1.2 : 1);
    let aF = 0;
    this.braking = false; this.reversing = false;
    if (ctl.throttle > 0.02) {
      if (vF < -1.5) { aF += S.brake * ctl.throttle; this.braking = true; }
      else aF += S.accel * ctl.throttle * Math.pow(clamp(1 - vF / top, 0, 1), 0.7) * (ctl.boost ? 1.35 : 1);
    }
    if (ctl.brake > 0.02) {
      if (vF > 1.5) { aF -= S.brake * ctl.brake; this.braking = true; }
      else { aF -= S.accel * 0.75 * ctl.brake * clamp(1 + vF / S.reverse, 0, 1); this.reversing = vF < -0.3; }
    }
    const rollRes = (this.onRoad ? 0.35 : this.surface === 'sand' ? 1.6 : 0.6 + S.rough * 0.5) + 0.0042 * vF * vF;
    let drag = rollRes + (ctl.throttle < 0.02 ? 1.1 : 0);       // engine braking when you let go
    if (ctl.handbrake) { drag += 7; this.braking = true; }
    if (sub > -0.1) drag += clamp(sub + 0.1, 0, 1.2) * 9;
    const dragDv = Math.min(Math.abs(vF), drag * h) * Math.sign(vF);
    vF = vF + aF * h * (grounded ? 0.3 + 0.7 * tr : 0) - (grounded || sub > 0 ? dragDv : 0);
    // parking: no input, slow, on the ground: hold still on slopes
    const idle = ctl.throttle < 0.02 && ctl.brake < 0.02;
    if (grounded) {
      let grip = S.grip * (this.onRoad ? 1 : this.surface === 'sand' ? 0.65 : 0.85);
      if (ctl.handbrake) grip *= 0.18;
      const k = Math.exp(-grip * tr * h);
      vL = vL * k;
      const fr = Math.min(Math.abs(vL), 3 * tr * h);
      vL -= Math.sign(vL) * fr;
      this.slip = Math.abs(vL);
    } else this.slip = 0;
    v.x = fx * vF + lx * vL; v.z = fz * vF + lz * vL;
    // slopes pull you downhill (unless parked)
    if (grounded) {
      const parked = idle && Math.hypot(v.x, v.z) < 1.2 && gny > 0.78;
      if (parked) { v.x *= Math.exp(-8 * h); v.z *= Math.exp(-8 * h); }
      else { v.x += G * gny * gnx * h * tr; v.z += G * gny * gnz * h * tr; }
    }
    // ---- steering (bicycle model) and yaw
    const spd = Math.hypot(v.x, v.z);
    const steerMax = S.steer / (1 + Math.max(0, Math.abs(vF) - 8) / 16);
    this.steerAng = damp(this.steerAng, -ctl.steer * steerMax, 9, h);
    this.steerVis = damp(this.steerVis, ctl.steer, 10, h);
    let yawT = vF * Math.tan(this.steerAng) / this.wheelbase;
    // tyres can only pull so hard sideways: cap the turn rate by a lateral acceleration (more with the handbrake)
    const aLat = (this.onRoad ? 15 : 12) * (ctl.handbrake ? 1.9 : 1);
    const yMax = aLat / Math.max(3, Math.abs(vF));
    yawT = clamp(yawT, -yMax, yMax);
    if (ctl.handbrake && Math.abs(vF) > 4) yawT *= 1.6;
    if (grounded) this.yawRate = damp(this.yawRate, yawT, 9 * tr + 1, h);
    else this.yawRate *= Math.exp(-0.4 * h);
    if (sub > 0.5) this.yawRate = damp(this.yawRate, yawT * 0.3, 2, h);
    this.yaw = wrapAngle(this.yaw + this.yawRate * h);
    // ---- vertical: suspension, gravity, buoyancy
    v.y += (ay - G) * h;
    if (sub > 0) { v.y += clamp(sub, 0, 1.5) * 14 * h; v.y *= Math.exp(-2.5 * h); }
    // weight transfer: nose dips under braking, body leans out of corners
    const latA = vF * this.yawRate;               // left-positive
    aP += (-aF * (this.braking ? 1 : 0.5)) * S.cgH * 0.35 * tr;
    aR += latA * S.cgH * 0.3 * tr;
    this.pitchV += aP * h; this.rollV += aR * h;
    if (!grounded && this.bodyRest) {
      // lying on its roof or side: it scrapes to a stop and waits for FUEGO-9000 to flip it back
      this.pitchV *= Math.exp(-6 * h); this.rollV *= Math.exp(-6 * h);
      v.x *= Math.exp(-2.5 * h); v.z *= Math.exp(-2.5 * h);
    } else if (!grounded) {
      // in the air: slowly level out so landings mostly end on the wheels
      this.pitchV += (-this.pitch * 2.2 - this.pitchV * 0.6) * h;
      this.rollV += (-this.roll * 2.2 - this.rollV * 0.6) * h;
    }
    this.pitchV *= Math.exp(-1.2 * h); this.rollV *= Math.exp(-1.2 * h);
    this.pitch += this.pitchV * h; this.roll += this.rollV * h;
    this.pitch = clamp(this.pitch, -1.5, 1.5); this.roll = clamp(this.roll, -2.6, 2.6);
    p.x += v.x * h; p.y += v.y * h; p.z += v.z * h;
    // the body itself must stay above the terrain (also when flipped)
    const th = W.groundAt(p.x, p.z, p.y + 1.5, 1.5).y;
    this.bodyRest = p.y < th - 0.2 && cP * cR < 0.5;       // lying on its roof or side
    if (p.y < th - 0.25) { p.y = th - 0.25; if (v.y < 0) v.y = 0; }
    // ---- static colliders
    this.hitCool -= h;
    for (const c of this.circles) {
      const cx = p.x + fx * c.z, cz = p.z + fz * c.z;
      const r = W.collide(cx, cz, c.r, p.y + this.bodyY0, p.y + this.bodyY1, this._col || (this._col = {}));
      if (!r.hit) continue;
      p.x += r.x; p.z += r.z;
      const L = Math.hypot(r.x, r.z); if (L < 1e-6) continue;
      const nx = r.x / L, nz = r.z / L;
      const vn = v.x * nx + v.z * nz;
      if (vn < 0) {
        const e = 0.22;
        v.x -= (1 + e) * vn * nx; v.z -= (1 + e) * vn * nz;
        // spin from off-centre hits
        const tq = (c.z * fz * nx - c.z * fx * nz) * -vn;   // (lever x impulse).y
        this.yawRate += clamp(tq * 0.12, -1.5, 1.5);
        if (-vn > 5 && this.hitCool <= 0) { this.hitCool = 0.6; this.mgr.onCrash(this, -vn, r.what, cx + nx * -c.r, p.y + 1, cz + nz * -c.r); }
      }
    }
    // air time (for jumps)
    if (!grounded) { this.airT += h; this.maxAirH = Math.max(this.maxAirH, p.y - th); }
    else {
      if (this.airT > 0.6) this.mgr.onLand(this, this.airT, this.maxAirH);
      this.airT = 0; this.maxAirH = 0;
    }
  }

  // run every frame: physics in fixed steps, then the visuals
  update(dt, ctl) {
    if (this.sleep) return;
    const h = 1 / 120;
    this.acc = (this.acc || 0) + dt;
    let k = 0;
    while (this.acc >= h && k < 12) { this.step(h, ctl); this.acc -= h; k++; }
    if (k >= 12) this.acc = 0;
    this.checkHealth(dt, ctl);
    this.syncVisual(dt);
    this.updateDoors(dt);
  }

  checkHealth(dt, ctl) {
    const W = this.world, p = this.p;
    // flipped over: wait a moment, then hop back onto the wheels
    const up = Math.cos(this.pitch) * Math.cos(this.roll);
    // (only once it has come to rest on the ground, not while it tumbles through the air)
    if (up < 0.35 && Math.hypot(this.v.x, this.v.z) < 4 && Math.abs(this.v.y) < 3 && p.y - W.groundAt(p.x, p.z, p.y + 2, 3).y < 3.5) {
      this.flipT += dt;
      if (this.flipT > 1.4) { this.flipT = 0; this.unflip(); this.mgr.onFlip(this); }
    } else this.flipT = 0;
    // drowned engine
    const water = W.waterAt(p.x, p.z);
    if (water - p.y > 1.1) {
      this.floodT += dt;
      if (this.floodT > 2.2) { this.floodT = 0; this.mgr.onFlood(this); }
    } else this.floodT = Math.max(0, this.floodT - dt);
    // lava!
    const lava = W.lavaAt ? W.lavaAt(p.x, p.z) : -1e9;
    if (lava > -1e8 && p.y < lava + 0.5) this.mgr.onLava(this);
    // fell out of the world, or numbers broke
    // (and the safety net: nothing on this island should ever fly at 500 km/h or end up 600 m in the sky)
    const th = W.terrainH(p.x, p.z);
    if (!isFinite(p.x + p.y + p.z + this.v.x + this.v.y + this.v.z + this.yaw + this.pitch + this.roll) || p.y < th - 6 || p.y < -30
      || p.y > th + 600 || this.v.lengthSq() > 140 * 140) this.mgr.onVoid(this);
    else if (this.contacts > 0) { const s = this.safe || (this.safe = { x: 0, y: 0, z: 0 }); s.x = p.x; s.y = p.y; s.z = p.z; }
    // stuck: the driver pushes the pedal but nothing moves
    if (this.driver && (ctl.throttle > 0.5 || ctl.brake > 0.5) && Math.hypot(this.v.x, this.v.z) < 0.6) this.stuckT += dt; else this.stuckT = 0;
    this.speedKmh = Math.hypot(this.v.x, this.v.y, this.v.z) * 3.6;
  }

  unflip() {
    this.pitch = 0; this.roll = 0; this.pitchV = this.rollV = 0;
    this.p.y = this.world.groundAt(this.p.x, this.p.z, this.p.y + 3, 3).y + 1.2;
    this.v.set(0, 3, 0);
    this.resetWheels(); this.airT = 0;
  }
  // forget the suspension's last frame (after a teleport), so the dampers do not see a giant jump
  resetWheels() { for (const w of this.wheels) { w.x0 = null; w.xdot = 0; } }

  syncVisual(dt = 0) {
    const r = this.root;
    r.position.copy(this.p);
    tmpE.set(this.pitch, this.yaw, this.roll, 'YXZ');
    r.quaternion.setFromEuler(tmpE);
    let vF = this.v.x * Math.sin(this.yaw) + this.v.z * Math.cos(this.yaw);
    this.vF = vF;
    for (const w of this.wheels) {
      const off = w.contact ? clamp(w.comp, -this.droop * 1.5, this.spec.travelUp) : -0.12;
      w.steer.position.y = damp(w.steer.position.y, w.y + off, 30, dt || 1);
      w.steer.rotation.y = w.front ? this.steerAng : (this.wheels.length > 4 && w.z < -2 ? -this.steerAng * 0.0 : 0);
      w.angle += (w.contact || this.ctl.throttle > 0 ? vF : vF * 0.98) / w.r * dt;
      if (!w.contact && this.driver && this.ctl.throttle > 0.1) w.angle += 18 * dt;
      w.spin.rotation.x = w.angle;
    }
    if (this.steeringWheel) {
      this.steeringWheel.quaternion.copy(this.swQ).multiply(tmpQ.setFromAxisAngle(UP, -this.steerVis * 2.2));
    }
    if (this.turret) {
      const want = this.driver ? angleDiff(this.yaw, this.mgr.game.cam?.yaw ?? this.yaw) : Math.sin(this.mgr.game.t * 0.4) * 0.8;
      this.turretYaw = dampAngle(this.turretYaw, want, 3, dt || 1);
      this.turret.rotation.y = this.turretYaw + Math.PI;
    }
    // lights
    const tail = this.braking ? 2.5 : this.lights ? 0.9 : 0.2;
    for (const m of this.mats.tail) m.emissiveIntensity = tail;
    for (const m of this.mats.head) m.emissiveIntensity = this.lights ? 3 : 0.15;
    if (this.rainbow) for (const m of this.mats.paint) m.color.setHSL((this.mgr.game.t * 0.15) % 1, 0.8, 0.55);
  }

  setPaint(id) {
    const P = PAINTS[id] || PAINTS.stock;
    this.paint = id; this.rainbow = !!P.rainbow;
    for (const m of this.mats.paint) {
      if (P.color) m.color.set(P.color); else m.color.copy(m.userData.stock);
      m.metalness = P.metal ?? m.userData.stockMetal; m.roughness = P.metal ? 0.3 : m.userData.stockRough;
    }
  }

  // ------------------------------------------------------------ autopilot along a path ([[x,y,z], ...])
  autopilot(dt) {
    const A = this.auto, P = A.path, n = P.length;
    const p = this.p;
    // advance the index to the closest point ahead
    for (let k = 0; k < 12; k++) {
      const i1 = (A.i + 1) % n;
      const a = P[A.i], b = P[i1];
      const d0 = Math.hypot(a[0] - p.x, a[2] - p.z), d1 = Math.hypot(b[0] - p.x, b[2] - p.z);
      if (d1 < d0 || d0 < 2) { if (!A.loop && i1 === 0) { A.done = true; break; } A.i = i1; } else break;
    }
    const spd = Math.hypot(this.v.x, this.v.z);
    const look = 6 + spd * 0.7;
    let j = A.i, acc = 0;
    while (acc < look) {
      const j1 = (j + 1) % n;
      if (!A.loop && j1 === 0) break;
      acc += Math.hypot(P[j1][0] - P[j][0], P[j1][2] - P[j][2]); j = j1;
      if (j === A.i) break;
    }
    const t = P[j];
    const dx = t[0] - p.x, dz = t[2] - p.z;
    const ang = angleDiff(this.yaw, Math.atan2(dx, dz));
    // curvature ahead slows us down
    const k2 = (j + 6) % n, tt = P[k2];
    const ang2 = Math.abs(angleDiff(Math.atan2(dx, dz), Math.atan2(tt[0] - t[0], tt[2] - t[2])));
    const want = A.done ? 0 : A.speed * clamp(1.15 - ang2 * 1.6 - Math.abs(ang) * 0.8, 0.35, 1);
    const c = this.ctl;
    c.steer = clamp(-ang * 2.2, -1, 1);
    c.throttle = spd < want ? clamp((want - spd) * 0.5 + 0.2, 0, 1) : 0;
    c.brake = spd > want + 2 ? clamp((spd - want) * 0.2, 0, 1) : 0;
    c.handbrake = A.done && spd < 1;
    c.boost = !!A.boost && !A.done && spd > 8 && Math.abs(ang) < 0.3;
    return c;
  }
}

// ------------------------------------------------------------------ the Bubble Orb: a rolling glass ball
export class Orb extends Vehicle {
  constructor(mgr, kind, template, id) {
    super(mgr, kind, template, id);
    const N = this.nodes;
    this.R = this.spec.radius;
    // the shell spins about its own centre; the pod stays upright and turns to face where we roll
    this.root.updateMatrixWorld(true);
    const shellPivot = new THREE.Group(); shellPivot.position.set(0, this.R, 0);
    this.root.add(shellPivot);
    shellPivot.updateMatrixWorld(true);
    if (N.SHELL_glass) shellPivot.attach(N.SHELL_glass);
    const hatch = this.doors.find(d => d.name === 'HATCH');
    if (hatch) shellPivot.attach(hatch.pivot);
    this.shell = shellPivot;
    const pod = new THREE.Group(); this.root.add(pod);
    pod.updateMatrixWorld(true);
    if (N.POD_gimbal) pod.attach(N.POD_gimbal);
    if (N.DECAL_pod) pod.attach(N.DECAL_pod);
    for (const s of this.seats) pod.attach(s);
    this.pod = pod;
    this.podYaw = 0; this.swing = new THREE.Vector2();
    this.circles = [{ z: 0, r: this.R * 0.96 }];
    this.radius = this.R;
    this.wheels = [];
  }
  setupWheels() { this.wheels = []; this.wheelbase = 1; }
  place(x, y, z, yaw) {
    this.p.set(x, y, z); this.v.set(0, 0, 0); this.yaw = yaw; this.pitch = this.roll = 0;
    const g = this.world.groundAt(x, z, y + 3, 3);
    this.p.y = g.y;
    this.airT = 0; this.sleep = false;
    if (this.shell) this.shell.quaternion.identity();
    this.syncVisual();
  }
  step(h, ctl) {
    const S = this.spec, W = this.world, p = this.p, v = this.v, R = this.R;
    const G = G0 * (this.mgr.game.glitch?.grav || 1);
    // steer turns the heading at any speed; the pedal pushes along it
    this.yawRate = damp(this.yawRate, -ctl.steer * S.steer, 8, h);
    this.yaw = wrapAngle(this.yaw + this.yawRate * h);
    this.steerVis = damp(this.steerVis, ctl.steer, 10, h);
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    const g = W.groundAt(p.x, p.z, p.y + R, R);
    const water = W.waterAt(p.x, p.z);
    const sub = water - p.y;
    const grounded = p.y <= g.y + 0.06;
    this.contacts = grounded ? 1 : 0;
    this.onRoad = grounded && W.onRoad(p.x, p.z);
    this.surface = this.onRoad ? 'road' : 'dirt';
    let vF = v.x * fx + v.z * fz, vL = v.x * fz - v.z * fx;
    let aF = 0;
    this.braking = false;
    const floating = sub > R * 0.55;
    const top = (floating ? 5 : S.maxSpeed) * (ctl.boost ? 1.2 : 1);
    if (ctl.throttle > 0.02) aF += S.accel * ctl.throttle * clamp(1 - vF / top, 0, 1);
    if (ctl.brake > 0.02) { if (vF > 1) { aF -= S.brake * ctl.brake; this.braking = true; } else aF -= S.accel * 0.7 * ctl.brake * clamp(1 + vF / S.reverse, 0, 1); }
    const touching = grounded || floating;
    if (touching) {
      vF += aF * h;
      const drag = (floating ? 1.5 : this.onRoad ? 0.4 : 0.8) + 0.006 * vF * vF + (ctl.handbrake ? 9 : 0);
      vF -= Math.sign(vF) * Math.min(Math.abs(vF), drag * h);
      vL *= Math.exp(-(ctl.handbrake ? 0.5 : S.grip) * h);
      vL -= Math.sign(vL) * Math.min(Math.abs(vL), 1.2 * h);
      v.x = fx * vF + fz * vL; v.z = fz * vF - fx * vL;
    }
    if (grounded && !floating) {
      // a rolling ball accelerates downhill at 5/7 of g
      const idle = ctl.throttle < 0.02 && ctl.brake < 0.02 && Math.hypot(v.x, v.z) < 0.8 && g.ny > 0.85;
      if (!idle) { v.x += G * 0.714 * g.ny * g.nx * h; v.z += G * 0.714 * g.ny * g.nz * h; }
      else { v.x *= Math.exp(-6 * h); v.z *= Math.exp(-6 * h); }
    }
    v.y -= G * h;
    if (sub > 0) { v.y += clamp(sub / R, 0, 1.4) * G * 1.6 * h; v.y *= Math.exp(-2.2 * h); }
    p.x += v.x * h; p.y += v.y * h; p.z += v.z * h;
    const g2 = W.groundAt(p.x, p.z, p.y + R, R);
    if (p.y < g2.y) {
      p.y = g2.y;
      if (v.y < -5) { v.y = -v.y * 0.42; this.mgr.onBounce?.(this, -v.y); }
      else if (v.y < 0) v.y = 0;
      // stay tangent to the ground
      const vn = v.x * g2.nx + v.y * g2.ny + v.z * g2.nz;
      if (vn < 0) { v.x -= vn * g2.nx; v.y -= vn * g2.ny; v.z -= vn * g2.nz; }
    }
    this.hitCool -= h;
    const r = W.collide(p.x, p.z, R * 0.96, p.y + 0.2, p.y + 2 * R, this._col || (this._col = {}));
    if (r.hit) {
      p.x += r.x; p.z += r.z;
      const L = Math.hypot(r.x, r.z);
      if (L > 1e-6) {
        const nx = r.x / L, nz = r.z / L, vn = v.x * nx + v.z * nz;
        if (vn < 0) {
          v.x -= 1.55 * vn * nx; v.z -= 1.55 * vn * nz;
          if (-vn > 4 && this.hitCool <= 0) { this.hitCool = 0.5; this.mgr.onCrash(this, -vn, r.what, p.x - nx * R, p.y + R, p.z - nz * R); }
        }
      }
    }
    const ground = g2.y;
    if (p.y > ground + 0.3) { this.airT += h; this.maxAirH = Math.max(this.maxAirH, p.y - ground); }
    else { if (this.airT > 0.6) this.mgr.onLand(this, this.airT, this.maxAirH); this.airT = 0; this.maxAirH = 0; }
    this.inWater = sub > 0.2;
  }
  checkHealth(dt, ctl) {
    this.flipT = 0; this.floodT = 0;       // orbs cannot flip and they float
    const W = this.world, p = this.p;
    const lava = W.lavaAt ? W.lavaAt(p.x, p.z) : -1e9;
    if (lava > -1e8 && p.y < lava + 0.5) this.mgr.onLava(this);
    if (!isFinite(p.x + p.y + p.z) || p.y < W.terrainH(p.x, p.z) - 6 || p.y < -30) this.mgr.onVoid(this);
    if (this.driver && (ctl.throttle > 0.5 || ctl.brake > 0.5) && Math.hypot(this.v.x, this.v.z) < 0.5) this.stuckT += dt; else this.stuckT = 0;
    this.speedKmh = Math.hypot(this.v.x, this.v.y, this.v.z) * 3.6;
  }
  unflip() {}
  syncVisual(dt = 0) {
    this.root.position.copy(this.p);
    this.root.quaternion.identity();
    const sp = Math.hypot(this.v.x, this.v.z);
    if (this.shell) {
      if (this.parking) {
        // roll back to the hatch-up pose so the rider can get out
        this.shell.quaternion.slerp(tmpQ.identity(), 1 - Math.exp(-6 * dt));
      } else if (sp > 0.01 && dt > 0) {
        tmpV.set(this.v.z, 0, -this.v.x).normalize();
        tmpQ.setFromAxisAngle(tmpV, sp / this.R * dt);
        this.shell.quaternion.premultiply(tmpQ);
      }
    }
    if (this.pod) {
      this.pod.rotation.y = this.yaw;
      // the pod swings a little like a pendulum
      const ax = clamp(-(this.ctl.throttle - this.ctl.brake) * 0.12, -0.15, 0.15), az = clamp(this.yawRate * sp * 0.01, -0.15, 0.15);
      this.swing.x = damp(this.swing.x, ax, 4, dt || 1); this.swing.y = damp(this.swing.y, az, 4, dt || 1);
      this.pod.rotation.x = this.swing.x; this.pod.rotation.z = this.swing.y;
      this.pod.rotation.order = 'YXZ';
    }
    for (const m of this.mats.head) m.emissiveIntensity = this.lights ? 3 : 0.15;
    if (this.rainbow) for (const m of this.mats.paint) m.color.setHSL((this.mgr.game.t * 0.15) % 1, 0.8, 0.55);
  }
}

// ------------------------------------------------------------------ all vehicles
export class Vehicles {
  constructor(game) {
    this.game = game; this.world = game.world;
    this.list = [];
    this.templates = {};
  }
  async load() {
    const kinds = Object.keys(KINDS);
    const tpl = await Promise.all(kinds.map(k => loadTemplate(k)));
    kinds.forEach((k, i) => { this.templates[k] = tpl[i]; });
  }
  spawn(kind, x, y, z, yaw, id) {
    const C = KINDS[kind].type === 'orb' ? Orb : Vehicle;
    const v = new C(this, kind, this.templates[kind], id || `${kind}_${this.list.length}`);
    v.place(x, y, z, yaw);
    v.home = { x: v.p.x, y: v.p.y, z: v.p.z, yaw };
    this.list.push(v);
    return v;
  }
  get(id) { return this.list.find(v => v.id === id); }
  nearest(x, z, maxD = 6) {
    let best = null, bd = maxD;
    for (const v of this.list) {
      // distance to the driver's door, or the body for orbs
      const d = Math.hypot(v.p.x - x, v.p.z - z) - (v.spec.type === 'orb' ? v.R : Math.min(v.halfW, v.halfL) + 0.6);
      if (d < bd) { bd = d; best = v; }
    }
    return best;
  }
  update(dt, input) {
    const game = this.game, P = game.player;
    for (const v of this.list) {
      const near = Math.hypot(v.p.x - game.camera.position.x, v.p.z - game.camera.position.z);
      const moving = Math.hypot(v.v.x, v.v.y, v.v.z) > 0.05 || v.airT > 0;
      v.sleep = !v.driver && !v.auto && !moving && near > 60 && v.contacts > 0;
      let ctl = v.ctl;
      if (v.auto && !(v.driver && v.driverControl)) ctl = v.autopilot(dt);
      else if (v.driver === P && input) {
        ctl.throttle = input.throttle; ctl.brake = input.brake; ctl.steer = input.steer;
        ctl.handbrake = input.down('jump'); ctl.boost = input.down('sprint');
        if (game.glitch?.carMod) game.glitch.carMod(ctl, v);
      } else { ctl.throttle = 0; ctl.brake = 0; ctl.steer = 0; ctl.handbrake = !moving; ctl.boost = false; }
      v.update(dt, ctl);
    }
    this.collidePairs();
  }
  // cars bump into each other
  collidePairs() {
    const L = this.list;
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j];
      if (a.sleep && b.sleep) continue;
      const d = Math.hypot(a.p.x - b.p.x, a.p.z - b.p.z);
      if (d > a.radius + b.radius || Math.abs(a.p.y - b.p.y) > 3) continue;
      const fa = [Math.sin(a.yaw), Math.cos(a.yaw)], fb = [Math.sin(b.yaw), Math.cos(b.yaw)];
      for (const ca of a.circles) for (const cb of b.circles) {
        const ax = a.p.x + fa[0] * ca.z, az = a.p.z + fa[1] * ca.z, bx = b.p.x + fb[0] * cb.z, bz = b.p.z + fb[1] * cb.z;
        const dx = bx - ax, dz = bz - az, dd = Math.hypot(dx, dz), m = ca.r + cb.r;
        if (dd >= m || dd < 1e-5) continue;
        const nx = dx / dd, nz = dz / dd, pen = m - dd;
        const ma = a.spec.mass, mb = b.spec.mass, wa = mb / (ma + mb), wb = ma / (ma + mb);
        a.p.x -= nx * pen * wa; a.p.z -= nz * pen * wa; b.p.x += nx * pen * wb; b.p.z += nz * pen * wb;
        const rv = (b.v.x - a.v.x) * nx + (b.v.z - a.v.z) * nz;
        if (rv < 0) {
          const jn = -(1.3) * rv / (1 / ma + 1 / mb);
          a.v.x -= jn / ma * nx; a.v.z -= jn / ma * nz; b.v.x += jn / mb * nx; b.v.z += jn / mb * nz;
          a.sleep = b.sleep = false;
          if (-rv > 4) this.onCrash(a, -rv, b, (ax + bx) / 2, a.p.y + 1, (az + bz) / 2);
        }
      }
    }
  }
  // events, forwarded to the game (sound, effects, jokes, challenges)
  onCrash(v, speed, what, x, y, z) { this.game.onCrash?.(v, speed, what, x, y, z); }
  onLand(v, air, height) { this.game.onLand?.(v, air, height); }
  onFlip(v) { this.game.onFlip?.(v); }
  onFlood(v) { this.game.onFlood?.(v); }
  onLava(v) { this.game.onLava?.(v); }
  onVoid(v) { this.game.onVoid?.(v); }
  onBounce(v, s) { this.game.onBounce?.(v, s); }
}
