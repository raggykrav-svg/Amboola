// Vehicles: cars, boats, planes, tanks, ships — physics, traffic and stealing.
import * as THREE from 'three';
import { G, clamp, rand, pick, dist2 } from './state.js';
import { makeCar, makeBoat, makePlane, makeTank, makeCargoShip, mat } from './models.js';
import { explode, addWanted } from './combat.js';
import { spawnDriver, spawnPed } from './people.js';

const TYPES = {
  sedan: { kind: 'car', name: 'Sedan', max: 40, accel: 9, turn: 1.8, len: 4.5, wid: 1.82 },
  hatch: { kind: 'car', name: 'Hatchback', max: 37, accel: 9.5, turn: 2.0, len: 4.0, wid: 1.76 },
  supercar: { kind: 'car', name: 'Supercar', max: 66, accel: 17, turn: 1.7, len: 4.6, wid: 2.0 },
  taxi: { kind: 'car', name: 'Taxi', max: 38, accel: 9, turn: 1.8, len: 4.5, wid: 1.82 },
  police: { kind: 'car', name: 'Police', max: 52, accel: 13, turn: 1.9, len: 4.6, wid: 1.86 },
  van: { kind: 'car', name: 'Van', max: 32, accel: 7, turn: 1.5, len: 5.3, wid: 2.02 },
  bus: { kind: 'car', name: 'Bus', max: 24, accel: 4.5, turn: 1.1, len: 10.5, wid: 2.5 },
  speedboat: { kind: 'boat', name: 'Speedboat', max: 26, accel: 9, turn: 1.5, len: 6.4, wid: 2.4 },
  rib: { kind: 'boat', name: 'Fast RIB', max: 32, accel: 12, turn: 1.7, len: 5.4, wid: 2.4 },
  yacht: { kind: 'boat', name: 'Yacht', max: 13, accel: 3.5, turn: 0.7, len: 19, wid: 5.2 },
  prop: { kind: 'plane', name: 'Islander Plane', max: 78, accel: 14, turn: 1.0, len: 11, wid: 12 },
  jet: { kind: 'plane', name: 'Coast Jet', max: 150, accel: 26, turn: 0.85, len: 16, wid: 13 },
  tank: { kind: 'tank', name: 'Tank', max: 15, accel: 4.5, turn: 1.0, len: 6.4, wid: 3.6 },
  cargo: { kind: 'cargo', name: 'Cargo Ship', max: 0, accel: 0, turn: 0, len: 96, wid: 20 },
};

let nextId = 1;

export class Vehicle {
  constructor(type, x, z, yaw = 0, opts = {}) {
    const spec = TYPES[type] || TYPES.sedan;
    this.id = nextId++;
    this.type = type;
    this.kind = spec.kind;
    this.name = spec.name;
    this.maxSpeed = spec.max;
    this.accel = spec.accel;
    this.turn = spec.turn;
    this.length = spec.len;
    this.width = spec.wid;
    this.pos = new THREE.Vector3(x, 0, z);
    this.yaw = yaw;
    this.speed = 0;
    this.health = this.kind === 'cargo' ? 9999 : 100;
    this.wrecked = false;
    this.driver = null;
    this.isPlayer = false;
    this.parked = !!opts.parked;
    this.ai = !!opts.ai;
    this.route = opts.route || null;
    this.routeIdx = 0;
    this.color = opts.color || null;
    this.police = type === 'police';
    this.onDeck = false;
    this.deckY = 0;
    this.steerInput = 0;
    this.pitch = 0;

    if (this.kind === 'cargo') {
      this.group = makeCargoShip();
      this.group.position.copy(this.pos);
      this.group.rotation.y = yaw;
      this.deckRect = { x0: -8.5, x1: 8.5, z0: -40, z1: 40, y: 7.1 };
      this.deckY = 7.1;
      this.group.userData.vehicle = this;
      return;
    }

    let model;
    if (this.kind === 'car') model = makeCar(type, this.color);
    else if (this.kind === 'boat') model = makeBoat(type === 'yacht' ? 'yacht' : type === 'rib' ? 'rib' : 'speed');
    else if (this.kind === 'plane') model = makePlane(type === 'jet' ? 'jet' : 'prop');
    else model = makeTank();

    this.group = model.group;
    this.wheels = model.wheels || [];
    this.prop = model.prop || null;
    this.turret = model.turret || null;
    this.barrel = model.barrel || null;
    if (this.kind === 'plane') {
      this.pos.y = 1.6;
      this.deckY = 1.6;
    }
    this.group.position.copy(this.pos);
    this.group.rotation.y = yaw;
    this.group.userData.vehicle = this;
    this.group.traverse((o) => { if (o.isMesh) o.userData.vehicle = this; });
  }

  get forward() {
    return new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
  }

  get speedKmh() {
    return Math.abs(this.speed) * 3.6;
  }

  place(x, z, yaw = this.yaw, y) {
    this.pos.set(x, y === undefined ? this.pos.y : y, z);
    this.yaw = yaw;
    this.speed = 0;
    this.sync();
  }

  sync() {
    this.group.position.copy(this.pos);
    this.group.rotation.y = this.yaw;
    if (this.kind === 'boat') {
      const t = G.time;
      this.group.position.y = Math.sin(t * 1.6 + this.pos.x * 0.05) * 0.09;
      this.group.rotation.z = Math.sin(t * 1.2 + this.pos.z * 0.04) * 0.03;
    }
  }

  enter(player) {
    if (this.wrecked) return false;
    if (this.kind === 'cargo') return player.boardShip(this);
    if (this.driver) this.ejectDriver();
    this.isPlayer = true;
    this.parked = false;
    player.vehicle = this;
    player.pos.copy(this.pos);
    return true;
  }

  exit(player) {
    this.isPlayer = false;
    player.vehicle = null;
    const side = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).multiplyScalar(this.width / 2 + 0.8);
    player.pos.set(this.pos.x + side.x, this.groundLevel(), this.pos.z + side.z);
  }

  groundLevel() {
    if (this.kind === 'plane') return this.pos.y;
    if (this.kind === 'boat') return 0;
    return 0;
  }

  ejectDriver() {
    const ped = this.driver;
    this.driver = null;
    if (ped) ped.exitVehicle(this);
    return ped;
  }

  damage(amount) {
    if (this.wrecked) return;
    this.health -= amount;
    if (this.health <= 0) this.destroy();
  }

  destroy() {
    if (this.wrecked) return;
    this.wrecked = true;
    this.speed = 0;
    explode(this.pos.clone().setY(this.pos.y + 1), 9, 40, { source: this });
    this.group.traverse((o) => {
      if (o.isMesh && o.material) {
        o.material = mat(0x1a1a1a, { rough: 0.95 });
      }
    });
    if (this.driver) {
      const d = this.driver;
      this.driver = null;
      d.ko();
    }
    if (this.isPlayer && G.player) G.player.hurt(25);
  }

  update(dt) {
    if (this.kind === 'cargo') return;
    if (this.wrecked) {
      this.speed *= 0.92;
      this.pos.x += Math.sin(this.yaw) * this.speed * dt;
      this.pos.z += Math.cos(this.yaw) * this.speed * dt;
      if (this.kind === 'plane' && this.pos.y > 1.7) this.pos.y -= 22 * dt;
      this.sync();
      return;
    }
    const P = G.player;
    const driving = P && P.vehicle === this && G.mode === 'play' && !G.paused;
    let throttle = 0;
    let brake = 0;
    let steer = 0;
    let pitch = 0;

    if (driving) {
      const k = G.keys;
      if (k.KeyW || k.ArrowUp) throttle = 1;
      if (k.KeyS || k.ArrowDown) brake = 1;
      if (k.KeyA || k.ArrowLeft) steer += 1;
      if (k.KeyD || k.ArrowRight) steer -= 1;
      if (k.ArrowUp) pitch += 1;
      if (k.ArrowDown) pitch -= 1;
      if (this.kind === 'car' && k.Space) brake = Math.max(brake, 0.6);
      this.steerInput = steer;
    } else if (this.ai && this.route) {
      const wp = this.route[this.routeIdx % this.route.length];
      const dx = wp.x - this.pos.x;
      const dz = wp.z - this.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < 9) this.routeIdx = (this.routeIdx + 1) % this.route.length;
      const want = Math.atan2(dx, dz);
      let diff = want - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      steer = clamp(diff * 2.2, -1, 1);
      throttle = Math.abs(diff) > 0.9 ? 0.25 : 0.7;
      this.steerInput = steer;
    } else if (this.chase && G.player) {
      const P = G.player;
      const dx = P.pos.x - this.pos.x;
      const dz = P.pos.z - this.pos.z;
      const d = Math.hypot(dx, dz);
      const want = Math.atan2(dx, dz);
      let diff = want - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      steer = clamp(diff * 2.2, -1, 1);
      throttle = d > 16 ? 1 : 0.15;
      this.steerInput = steer;
    } else {
      this.steerInput = 0;
    }

    if (this.kind === 'plane') {
      if (this.air && !driving && G.player) {
        const P = G.player;
        const ang = Math.atan2(this.pos.x - P.pos.x, this.pos.z - P.pos.z) + 0.5;
        this.pos.x = P.pos.x + Math.sin(ang) * 300;
        this.pos.z = P.pos.z + Math.cos(ang) * 300;
        this.pos.y = 82 + Math.sin(G.time * 0.6) * 8;
        this.yaw = ang + Math.PI / 2;
        this.speed = 62;
        this.group.rotation.z = 0.35;
        this.sync();
        return;
      }
      this.updatePlane(dt, throttle, brake, steer, pitch, driving);
      return;
    }

    const maxFwd = this.maxSpeed;
    const maxRev = this.kind === 'car' ? this.maxSpeed * 0.25 : this.maxSpeed * 0.2;
    if (throttle) this.speed += this.accel * dt * (this.kind === 'boat' ? 1 : 1);
    else if (brake) this.speed -= this.accel * (this.speed > 0 ? 1.9 : 1) * dt;
    else this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), this.accel * 0.35 * dt);
    this.speed = clamp(this.speed, -maxRev, maxFwd);

    const grip = clamp(Math.abs(this.speed) / 10, 0, 1);
    if (steer) this.yaw += steer * this.turn * dt * grip * (this.speed < 0 ? -1 : 1);

    const nx = this.pos.x + Math.sin(this.yaw) * this.speed * dt;
    const nz = this.pos.z + Math.cos(this.yaw) * this.speed * dt;
    const r = this.width * 0.45;

    if (this.kind === 'boat') {
      if (!G.world.isWater(nx, nz)) {
        if (Math.abs(this.speed) > 4) this.damage(Math.abs(this.speed) * 0.8);
        this.speed *= -0.25;
      } else {
        this.pos.x = nx;
        this.pos.z = nz;
      }
    } else {
      if (G.world.collide(nx, nz, r)) {
        if (Math.abs(this.speed) > 14) {
          this.damage(Math.abs(this.speed) * 1.1);
          if (driving) G.player.hurt(Math.abs(this.speed) * 0.25);
        }
        this.speed *= -0.22;
      } else {
        this.pos.x = nx;
        this.pos.z = nz;
      }
    }

    if (this.kind !== 'boat' && this.kind !== 'plane') {
      const gy = G.world.groundY(this.pos.x, this.pos.z);
      this.pos.y = gy;
    }
    if (this.kind === 'boat') this.pos.y = 0;

    this.sync();
    this.animateWheels(dt);
  }

  updatePlane(dt, throttle, brake, steer, pitch, driving) {
    this.speed += (throttle ? this.accel : brake ? -this.accel * 0.9 : -this.accel * 0.12) * dt;
    this.speed = clamp(this.speed, 0, this.maxSpeed);
    this.yaw += steer * this.turn * dt * clamp(this.speed / 45, 0.15, 1);
    if (this.onDeck) {
      this.pos.y = this.deckY;
      if (this.speed > 26) {
        this.onDeck = false;
        if (G.player.vehicle === this) addWanted(1);
      }
    } else {
      if (this.speed > 24) this.pos.y += (pitch * 15 + 1.2) * dt;
      else this.pos.y -= 7 * dt;
      if (this.pos.y < 1.7) this.pos.y = 1.7;
    }
    this.pos.x += Math.sin(this.yaw) * this.speed * dt;
    this.pos.z += Math.cos(this.yaw) * this.speed * dt;
    if (this.prop) this.prop.rotation.z += dt * (8 + this.speed * 0.6);
    if (driving) {
      this.pitch = pitch;
      this.group.rotation.z = -this.steerInput * 0.35;
      this.group.rotation.x = -pitch * 0.18;
    } else {
      this.group.rotation.z = 0;
      this.group.rotation.x = 0;
    }
    this.sync();
  }

  animateWheels(dt) {
    if (!this.wheels.length) return;
    const spin = (this.speed / 0.34) * dt;
    for (let i = 0; i < this.wheels.length; i++) {
      const w = this.wheels[i];
      if (w.userData.spin) w.userData.spin.rotation.x += spin;
      if (i < 2) w.rotation.y = this.steerInput * 0.45;
    }
  }
}

export function spawnVehicle(type, x, z, yaw = 0, opts = {}) {
  const v = new Vehicle(type, x, z, yaw, opts);
  G.scene.add(v.group);
  G.vehicles.push(v);
  return v;
}

export function nearestVehicle(pos, maxDist = 5, filter) {
  let best = null;
  let bestD = maxDist;
  for (const v of G.vehicles) {
    if (filter && !filter(v)) continue;
    const d = dist2(pos.x, pos.z, v.pos.x, v.pos.z);
    if (d < bestD) { bestD = d; best = v; }
  }
  return best;
}

export function updateVehicles(dt) {
  for (const v of G.vehicles) v.update(dt);
  // keep traffic spread around the player
  if (G.crowd === 'high') {
    let moving = 0;
    for (const v of G.vehicles) if (v.ai && !v.wrecked) moving++;
    if (moving < 16) spawnTraffic(1);
  }
}

let trafficPalette = [0xc7ced3, 0x3c7f96, 0x8c1f28, 0xe9c53b, 0x2f6f4f, 0x6b6f76, 0xe4e6e2, 0x1b2a44, 0xb0a99a];

export function spawnTraffic(n = 1) {
  const routes = G.world.routes;
  if (!routes || !routes.length) return;
  for (let i = 0; i < n; i++) {
    const route = pick(routes);
    const start = route[0];
    const type = pick(['sedan', 'sedan', 'hatch', 'taxi', 'van', 'supercar', 'bus']);
    const v = spawnVehicle(type, start.x + rand(-2, 2), start.z + rand(-2, 2), rand(0, 6.28), {
      ai: true, route, color: pick(trafficPalette),
    });
    v.routeIdx = 1;
    v.speed = rand(6, 14);
    if (Math.random() < 0.75) spawnDriver(v);
  }
}

export function initVehicles() {
  const W = G.world;
  // traffic
  spawnTraffic(G.crowd === 'high' ? 14 : 7);
  // parked cars along the promenade and the old town
  const parkedSpots = [
    [40, 726, 0], [70, 726, 0], [-90, 726, 0], [210, 726, 0], [260, 726, 0],
    [-260, 700, Math.PI], [520, 724, 0], [560, 724, 0], [-420, 640, 1.57],
    [-120, 470, 0], [180, 470, 0], [420, 300, 0], [-40, 250, 1.57],
    [760, 660, 0], [980, 660, 0], [1240, 660, 0], [1520, 660, 0],
    [1680, 500, 1.57], [2100, 660, 0], [2460, 660, 0], [-760, 460, 0],
    [-1020, 660, 0], [-1420, 620, 0], [300, -120, 0], [900, -60, 0],
  ];
  for (const [x, z, yaw] of parkedSpots) {
    const type = pick(['sedan', 'hatch', 'supercar', 'van', 'taxi']);
    const v = spawnVehicle(type, x, z, yaw, { parked: true, color: pick(trafficPalette) });
    v.speed = 0;
  }
  // police car waiting at the old port
  spawnVehicle('police', -180, 700, 1.57, { parked: true });

  // boats
  spawnVehicle('speedboat', 640, 1045, 0.2, { parked: true });
  spawnVehicle('speedboat', -320, 1110, 0.4, { parked: true });
  spawnVehicle('rib', -1180, 830, 0.1, { parked: true });
  spawnVehicle('yacht', 1560, 1010, 0.6, { parked: true });
  spawnVehicle('yacht', -520, 1120, -0.4, { parked: true });

  // the cargo ship with a plane on its deck (Sky Pirate)
  const cargo = spawnVehicle('cargo', 980, 1150, 0.08, {});
  const plane = spawnVehicle('prop', cargo.pos.x + 2, cargo.pos.z + 26, 0.08, {});
  plane.onDeck = true;
  plane.deckY = 8.6;
  plane.pos.y = 8.6;
  plane.sync();
  plane.homeCargo = cargo;

  // deck crew on the cargo ship (kick them over the side)
  for (let i = 0; i < 2; i++) {
    const crew = spawnPed(cargo.pos.x + (i ? 3 : -3), cargo.pos.z + 18 + i * 3);
    crew.deckY = 7.1;
    crew.pos.y = 7.1;
  }
  // captains on the yachts
  for (const v of G.vehicles) {
    if (v.type === 'yacht') spawnDriver(v);
  }

  // a jet at the container port apron
  spawnVehicle('jet', -1250, 1180, 1.57, { parked: true });

  // two tanks parked in the container yard
  spawnVehicle('tank', -1520, 1080, 0.2, { parked: true });
  spawnVehicle('tank', -1400, 1120, 0.3, { parked: true });
}

export function spawnPolice(x, z) {
  const v = spawnVehicle('police', x, z, 0, { ai: false });
  v.speed = 10;
  return v;
}
