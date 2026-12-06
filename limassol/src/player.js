// The player: on foot, driving, flying, swimming, robbing shops.
import * as THREE from 'three';
import { G, clamp, lerp, rand, dist2, angleLerp, money } from './state.js';
import { makePerson, makeGunModel } from './models.js';
import { nearestVehicle } from './vehicles.js';
import { nearestPed, kickPed } from './people.js';
import { shoot, addWanted } from './combat.js';

export class Player {
  constructor() {
    this.pos = new THREE.Vector3(40, 0, 731);
    this.yaw = Math.PI;
    this.camYaw = Math.PI;
    this.camPitch = 0.16;
    this.camDist = 5.4;
    this.health = 100;
    this.vehicle = null;
    this.ship = null;
    this.vy = 0;
    this.dead = false;
    this.deadTimer = 0;
    this.target = {};
    this.gun = null;
    this.swim = false;
    this.walkPhase = 0;

    const m = makePerson({ shirt: 0xf4f1e6, pants: 0x2b3a55, skin: 0xd9a97f, hair: 0x231a12 });
    this.model = m.group;
    this.limbs = m.limbs;
    this.model.position.copy(this.pos);
    G.scene.add(this.model);

    this.gunHolder = new THREE.Group();
    this.gunHolder.position.set(0.26, -0.24, -0.58);
    G.camera.add(this.gunHolder);
    this.setWeapon('pistol');
  }

  setWeapon(name) {
    if (this.gun) this.gunHolder.remove(this.gun);
    this.gun = makeGunModel(name);
    this.gunHolder.add(this.gun);
    this.gunHolder.visible = false;
  }

  get inVehicle() { return !!this.vehicle; }

  hurt(n) {
    if (this.dead || G.mode !== 'play') return;
    this.health -= n;
    G.hurt = Math.min(1, G.hurt + n / 45);
    if (this.health <= 0) this.die();
  }

  die() {
    if (this.dead) return;
    this.dead = true;
    this.health = 0;
    this.deadTimer = 0;
    if (this.vehicle) { this.vehicle.isPlayer = false; this.vehicle = null; }
    this.ship = null;
    if (G.interior) G.interior = null;
    this.model.visible = false;
    G.stats.ko++;
    G.flags.deadAt = G.time;
  }

  respawn() {
    this.dead = false;
    this.health = 100;
    this.pos.set(-140, 0, 655);
    this.yaw = 0;
    this.camYaw = 0;
    this.vy = 0;
    this.model.visible = true;
    this.vehicle = null;
    this.ship = null;
    G.interior = null;
    G.wanted = 0;
    G.wantedTimer = 0;
    G.money = Math.max(0, G.money - 500);
    for (const v of G.vehicles) if (v.chase) { v.chase = false; v.speed = 0; }
  }

  boardShip(cargo) {
    this.ship = cargo;
    this.pos.set(cargo.pos.x, cargo.deckY, cargo.pos.z + 12);
    this.vy = 0;
    return true;
  }

  nearestShop() {
    let best = null;
    let bestD = 4.2;
    for (const s of G.world.shops) {
      const d = dist2(this.pos.x, this.pos.z, s.x, s.z);
      if (d < bestD) { bestD = d; best = s; }
    }
    return best;
  }

  update(dt) {
    G.hurt = Math.max(0, G.hurt - dt * 0.7);
    G.flags.shake = Math.max(0, (G.flags.shake || 0) - dt * 2.2);

    if (this.dead) {
      this.deadTimer += dt;
      if (this.deadTimer > 3.2) this.respawn();
      this.updateCamera(dt);
      return;
    }

    // mouse look
    const sens = 0.0022;
    this.camYaw -= G.mouse.dx * sens;
    this.camPitch = clamp(this.camPitch + G.mouse.dy * sens, -0.5, 1.1);
    G.mouse.dx = 0;
    G.mouse.dy = 0;

    if (G.interior) { this.updateInterior(dt); this.updateRob(dt); this.updateCamera(dt); return; }

    if (this.vehicle) this.updateDriving(dt);
    else if (this.ship) this.updateOnShip(dt);
    else this.updateOnFoot(dt);

    this.updateTargets();
    this.updateRob(dt);
    this.updateCamera(dt);

    if (this.gunHolder) this.gunHolder.visible = !this.vehicle;
  }

  updateOnFoot(dt) {
    const k = G.keys;
    const water = G.world.isWater(this.pos.x, this.pos.z);
    this.swim = water;
    const sprint = k.ShiftLeft || k.ShiftRight;
    const speed = water ? 2.3 : sprint ? 7.4 : 4.3;
    let mx = 0;
    let mz = 0;
    if (k.KeyW) { mx += Math.sin(this.camYaw); mz += Math.cos(this.camYaw); }
    if (k.KeyS) { mx -= Math.sin(this.camYaw); mz -= Math.cos(this.camYaw); }
    if (k.KeyA) { mx += Math.cos(this.camYaw); mz -= Math.sin(this.camYaw); }
    if (k.KeyD) { mx -= Math.cos(this.camYaw); mz += Math.sin(this.camYaw); }
    const tm = G.touchMove;
    if (tm && (tm.x || tm.y)) {
      mx += Math.sin(this.camYaw) * -tm.y - Math.cos(this.camYaw) * tm.x;
      mz += Math.cos(this.camYaw) * -tm.y + Math.sin(this.camYaw) * tm.x;
    }
    const len = Math.hypot(mx, mz);
    let moving = false;
    if (len > 0.01) {
      mx /= len; mz /= len;
      const nx = this.pos.x + mx * speed * dt;
      const nz = this.pos.z + mz * speed * dt;
      if (G.world.collide(nx, nz, 0.4) || G.world.collide(nx, this.pos.z, 0.4)) {
        if (!G.world.collide(this.pos.x, nz, 0.4)) this.pos.z = nz;
      } else {
        this.pos.x = nx;
        this.pos.z = nz;
      }
      this.yaw = angleLerp(this.yaw, Math.atan2(mx, mz), 0.25);
      moving = true;
    }

    const ground = G.world.groundY(this.pos.x, this.pos.z);
    if (water) {
      this.pos.y = 0.28 + Math.sin(G.time * 2.2) * 0.05;
      this.vy = 0;
    } else {
      if ((k.Space) && this.pos.y <= ground + 0.02) this.vy = 6.2;
      this.vy -= 19 * dt;
      this.pos.y += this.vy * dt;
      if (this.pos.y <= ground) { this.pos.y = ground; this.vy = 0; }
    }

    this.model.visible = true;
    this.model.position.copy(this.pos);
    this.model.rotation.y = this.yaw;
    if (moving) this.walkPhase += dt * (sprint ? 12 : 7);
    const swing = moving ? Math.sin(this.walkPhase) * 0.6 : 0;
    this.limbs.legL.rotation.x = swing;
    this.limbs.legR.rotation.x = -swing;
    this.limbs.armL.rotation.x = -swing * 0.8;
    this.limbs.armR.rotation.x = swing * 0.8;
    this.model.rotation.x = this.swim ? 0.9 : 0;
  }

  updateOnShip(dt) {
    const ship = this.ship;
    const k = G.keys;
    const speed = 4.0;
    let mx = 0;
    let mz = 0;
    if (k.KeyW) { mx += Math.sin(this.camYaw); mz += Math.cos(this.camYaw); }
    if (k.KeyS) { mx -= Math.sin(this.camYaw); mz -= Math.cos(this.camYaw); }
    if (k.KeyA) { mx += Math.cos(this.camYaw); mz -= Math.sin(this.camYaw); }
    if (k.KeyD) { mx -= Math.cos(this.camYaw); mz += Math.sin(this.camYaw); }
    const tm = G.touchMove;
    if (tm && (tm.x || tm.y)) {
      mx += Math.sin(this.camYaw) * -tm.y - Math.cos(this.camYaw) * tm.x;
      mz += Math.cos(this.camYaw) * -tm.y + Math.sin(this.camYaw) * tm.x;
    }
    const len = Math.hypot(mx, mz);
    if (len > 0.01) {
      mx /= len; mz /= len;
      this.pos.x += mx * speed * dt;
      this.pos.z += mz * speed * dt;
      this.yaw = angleLerp(this.yaw, Math.atan2(mx, mz), 0.25);
    }
    this.pos.y = ship.deckY;
    const r = ship.deckRect;
    const onDeck = this.pos.x > ship.pos.x + r.x0 && this.pos.x < ship.pos.x + r.x1 &&
      this.pos.z > ship.pos.z + r.z0 && this.pos.z < ship.pos.z + r.z1;
    if (!onDeck) {
      // walked off the side: drop into the sea
      this.ship = null;
      this.vy = 0;
    }
    this.model.visible = true;
    this.model.position.copy(this.pos);
    this.model.rotation.y = this.yaw;
    this.model.rotation.x = 0;
  }

  updateDriving(dt) {
    const v = this.vehicle;
    this.pos.copy(v.pos);
    this.pos.y = v.pos.y;
    this.model.visible = false;
    if (v.kind === 'plane') {
      this.camYaw = angleLerp(this.camYaw, v.yaw, 0.06);
    } else {
      this.camYaw = angleLerp(this.camYaw, v.yaw, 0.1);
    }
  }

  updateInterior(dt) {
    const k = G.keys;
    const it = G.world.interior;
    const speed = 3.6;
    let mx = 0;
    let mz = 0;
    if (k.KeyW) { mx += Math.sin(this.camYaw); mz += Math.cos(this.camYaw); }
    if (k.KeyS) { mx -= Math.sin(this.camYaw); mz -= Math.cos(this.camYaw); }
    if (k.KeyA) { mx += Math.cos(this.camYaw); mz -= Math.sin(this.camYaw); }
    if (k.KeyD) { mx -= Math.cos(this.camYaw); mz += Math.sin(this.camYaw); }
    const len = Math.hypot(mx, mz);
    if (len > 0.01) {
      mx /= len; mz /= len;
      this.pos.x = clamp(this.pos.x + mx * speed * dt, it.bounds.x0, it.bounds.x1);
      this.pos.z = clamp(this.pos.z + mz * speed * dt, it.bounds.z0, it.bounds.z1);
      this.yaw = angleLerp(this.yaw, Math.atan2(mx, mz), 0.25);
    }
    this.pos.y = 0;
    this.model.visible = true;
    this.model.position.copy(this.pos);
    this.model.rotation.y = this.yaw;
    if (dist2(this.pos.x, this.pos.z, it.register.x, it.register.z) < 3.0) {
      G.prompt = '<kbd>E</kbd> Rob the till';
    } else if (dist2(this.pos.x, this.pos.z, it.door.x, it.door.z) < 1.9) {
      G.prompt = '<kbd>E</kbd> Leave the shop';
    } else {
      G.prompt = '';
    }
  }

  updateTargets() {
    const t = {};
    if (this.vehicle) {
      t.vehicle = null;
    } else {
      t.vehicle = nearestVehicle(this.pos, 6, (v) => v !== this.vehicle && !v.wrecked);
    }
    // prefer the driver we just pulled out
    let kickTarget = nearestPed(this.pos, 2.8, (p) => p.state === 'grabbed');
    if (!kickTarget) kickTarget = nearestPed(this.pos, 2.6, (p) => p.state !== 'drive' && p.state !== 'air');
    t.ped = kickTarget;
    t.shop = this.nearestShop();
    this.target = t;

    let prompt = '';
    if (this.ship) {
      const plane = nearestVehicle(this.pos, 8, (v) => v.kind === 'plane' && v.onDeck);
      if (plane) { t.plane = plane; prompt = '<kbd>F</kbd> Fly the plane off the ship'; }
      else if (t.ped) prompt = '<kbd>X</kbd> Kick him into the sea';
    } else if (t.vehicle) {
      const occupied = t.vehicle.driver ? ` (driver inside)` : '';
      const label = t.vehicle.kind === 'cargo' ? 'Climb aboard the cargo ship' : `Steal the ${t.vehicle.name.toLowerCase()}${occupied}`;
      prompt = `<kbd>F</kbd> ${label}`;
    } else if (t.ped) {
      prompt = this.vehicle ? '<kbd>X</kbd> Kick the driver onto the road' : '<kbd>X</kbd> Kick';
    } else if (t.shop) {
      prompt = t.shop.kind === 'gun' ? `<kbd>E</kbd> ${t.shop.name} · restock rockets` : `<kbd>E</kbd> Rob ${t.shop.name}`;
    }
    G.prompt = prompt;
  }

  updateRob(dt) {
    const r = G.rob;
    if (!r) return;
    const d = dist2(this.pos.x, this.pos.z, r.shop.x, r.shop.z);
    if (this.vehicle || this.ship) { G.rob = null; return; }
    if (!G.interior && d > 6) { G.rob = null; return; }
    r.t += dt;
    if (r.t >= r.dur) {
      G.rob = null;
      const cash = Math.round(rand(180, 460));
      G.money += cash;
      G.stats.robbed++;
      r.shop.cool = G.time + 60;
      addWanted(2);
      G.flags.toast = { text: `Robbed ${r.shop.name} · +${money(cash)}`, t: G.time };
      G.flags.robbery = { x: r.shop.x, z: r.shop.z, t: G.time };
      for (const p of G.peds) {
        if (dist2(p.pos.x, p.pos.z, this.pos.x, this.pos.z) < 40) { p.state = 'flee'; p.timer = 7; }
      }
    }
  }

  // ---- actions ------------------------------------------------------------
  actionF() {
    if (G.interior) return;
    if (this.vehicle) { this.vehicle.exit(this); return; }
    if (this.ship) {
      const plane = nearestVehicle(this.pos, 9, (v) => v.kind === 'plane' && v.onDeck);
      if (plane) { this.ship = null; plane.enter(this); return; }
      this.ship = null;
      return;
    }
    const v = this.target.vehicle;
    if (v) {
      if (v.kind === 'cargo') { v.enter(this); G.flags.toast = { text: 'Climbed aboard the cargo ship', t: G.time }; return; }
      const hadDriver = !!v.driver;
      if (v.enter(this)) {
        G.stats.stolen++;
        if (hadDriver) {
          addWanted(1);
          G.flags.toast = { text: 'Driver pulled out · press X to kick', t: G.time };
        } else if (v.kind === 'plane') {
          G.flags.toast = { text: 'Plane stolen · W for throttle, ↑/↓ to climb', t: G.time };
        } else if (v.kind === 'boat') {
          G.flags.toast = { text: 'Boat stolen · W to throttle', t: G.time };
        } else {
          G.flags.toast = { text: `${v.name} stolen`, t: G.time };
        }
      }
    }
  }

  actionX() {
    if (G.interior) return;
    let p = this.target.ped;
    if (this.vehicle) {
      // kick the driver you pulled out, even from the driver's seat
      p = nearestPed(this.vehicle.pos, 7, (q) => q.state === 'grabbed') ||
        nearestPed(this.vehicle.pos, 7, (q) => q.state !== 'drive' && q.state !== 'air' && q.state !== 'swim');
    }
    if (!p) return;
    let dir;
    if (this.vehicle) {
      dir = new THREE.Vector3(p.pos.x - this.vehicle.pos.x, 0, p.pos.z - this.vehicle.pos.z).normalize();
    } else {
      dir = new THREE.Vector3(Math.sin(this.camYaw), 0, Math.cos(this.camYaw));
    }
    const inSea = this.ship || G.world.isWater(p.pos.x, p.pos.z) || (this.vehicle && this.vehicle.kind === 'boat');
    kickPed(p, dir);
    G.flags.shake = 0.35;
    addWanted(1);
    G.flags.toast = { text: inSea ? 'Splash! Into the sea he goes' : 'Kicked onto the road', t: G.time };
  }

  actionE() {
    if (G.interior) {
      const it = G.world.interior;
      if (dist2(this.pos.x, this.pos.z, it.register.x, it.register.z) < 3.0) {
        this.startRob(G.interior.shop);
      } else if (dist2(this.pos.x, this.pos.z, it.door.x, it.door.z) < 2.6) {
        this.leaveShop();
      }
      return;
    }
    const shop = this.target.shop;
    if (!shop) return;
    if (shop.kind === 'gun') {
      G.ammo.rocket = 4;
      G.flags.toast = { text: 'Rockets restocked · press 3 to use them', t: G.time };
      return;
    }
    if (G.time < (shop.cool || 0)) {
      G.flags.toast = { text: 'The till is empty — come back later', t: G.time };
      return;
    }
    this.enterShop(shop);
  }

  enterShop(shop) {
    const it = G.world.interior;
    G.interior = { shop, returnPos: this.pos.clone(), returnYaw: this.yaw };
    this.pos.set(it.spawn.x, 0, it.spawn.z);
    this.yaw = Math.PI;
    this.camYaw = Math.PI;
    this.camPitch = 0.05;
    G.flags.toast = { text: `${shop.name} · E at the counter to rob it`, t: G.time };
  }

  leaveShop() {
    const g = G.interior;
    if (!g) return;
    this.pos.copy(g.returnPos);
    this.yaw = g.returnYaw;
    this.camYaw = g.returnYaw;
    G.interior = null;
    G.rob = null;
  }

  startRob(shop) {
    if (G.time < (shop.cool || 0)) {
      G.flags.toast = { text: 'The till is empty — come back later', t: G.time };
      return;
    }
    G.rob = { shop, t: 0, dur: 2.6 };
  }

  // ---- camera -------------------------------------------------------------
  updateCamera(dt) {
    const cam = G.camera;
    let dist = 5.4;
    let height = 2.4;
    let target = new THREE.Vector3(this.pos.x, this.pos.y + 1.5, this.pos.z);
    if (this.vehicle) {
      const v = this.vehicle;
      if (v.kind === 'plane') { dist = 20; height = 7; }
      else if (v.kind === 'tank') { dist = 13; height = 6; }
      else if (v.kind === 'boat') { dist = v.type === 'yacht' ? 22 : 11; height = v.type === 'yacht' ? 9 : 4.5; }
      else { dist = 8.6; height = 3.6; }
      target = new THREE.Vector3(v.pos.x, v.pos.y + (v.kind === 'plane' ? 2 : 1.6), v.pos.z);
    } else if (G.interior) {
      dist = 3.4;
      height = 2.0;
    }
    const cp = Math.cos(this.camPitch);
    const desired = new THREE.Vector3(
      target.x - Math.sin(this.camYaw) * dist * cp,
      target.y + height + Math.sin(this.camPitch) * dist,
      target.z - Math.cos(this.camYaw) * dist * cp,
    );
    if (!this.vehicle && !G.interior) {
      const gy = G.world.groundY(desired.x, desired.z) + 0.6;
      if (desired.y < gy) desired.y = gy;
    }
    const k = 1 - Math.exp(-10 * dt);
    cam.position.lerp(desired, k);
    const shake = G.flags.shake || 0;
    if (shake > 0.01) {
      cam.position.x += rand(-1, 1) * shake * 0.35;
      cam.position.y += rand(-1, 1) * shake * 0.35;
    }
    cam.lookAt(target.x, target.y + 0.2, target.z);

    if (this.vehicle && this.vehicle.kind === 'tank' && this.vehicle.turret) {
      this.vehicle.turret.rotation.y = this.camYaw - this.vehicle.yaw;
    }
    if (this.gunHolder) {
      this.gunHolder.position.set(0.26, -0.24 - this.camPitch * 0.05, -0.58);
    }
  }
}
