// Guns, explosions, the wanted level and the police.
import * as THREE from 'three';
import { G, clamp, rand, dist2, pick } from './state.js';
import { mat } from './models.js';

export const WEAPONS = {
  pistol: { name: 'Pistol', dmg: 32, rate: 0.3, range: 130, spread: 0.012 },
  rifle: { name: 'Rifle', dmg: 22, rate: 0.11, range: 200, spread: 0.02 },
  rocket: { name: 'Rockets', dmg: 0, rate: 0.85, range: 320, spread: 0.004 },
};

let lastShot = 0;
let lastCopShot = 0;
let lastPoliceSpawn = 0;

export function addWanted(n) {
  G.wanted = clamp(G.wanted + n, 0, 5);
  G.wantedTimer = 0;
  G.flags.wantedFlash = G.time;
}

export function addFx(obj, life, update, onDone) {
  G.fx.push({ obj, life, maxLife: life, update, onDone });
  return obj;
}

function tracer(a, b, color = 0xffe6a8, life = 0.08) {
  const geo = new THREE.BufferGeometry().setFromPoints([a, b]);
  const m = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9 });
  const line = new THREE.Line(geo, m);
  G.scene.add(line);
  addFx(line, life, (fx, dt) => {
    m.opacity = 0.9 * (fx.life / fx.maxLife);
  }, () => {
    G.scene.remove(line);
    geo.dispose();
    m.dispose();
  });
}

function flash(pos, color = 0xffd27a, size = 0.35, life = 0.08) {
  const m = mat(color, { emissive: color, ei: 3, transparent: true, opacity: 0.9 });
  const s = new THREE.Mesh(new THREE.SphereGeometry(size, 8, 6), m);
  s.position.copy(pos);
  G.scene.add(s);
  addFx(s, life, (fx) => {
    s.scale.setScalar(1 + (1 - fx.life / fx.maxLife) * 2.5);
  }, () => G.scene.remove(s));
}

function raySphere(o, d, c, r) {
  const ox = c.x - o.x, oy = c.y - o.y, oz = c.z - o.z;
  const t = ox * d.x + oy * d.y + oz * d.z;
  if (t < 0) return -1;
  const d2 = ox * ox + oy * oy + oz * oz - t * t;
  if (d2 > r * r) return -1;
  return t - Math.sqrt(r * r - d2);
}

export function shoot() {
  const P = G.player;
  if (!P || G.mode !== 'play' || G.paused) return;
  if (P.vehicle && P.vehicle.kind !== 'tank') return;
  const w = WEAPONS[G.weapon];
  if (G.time - lastShot < w.rate) return;
  if (G.weapon === 'rocket' && G.ammo.rocket <= 0) {
    G.flags.noAmmo = G.time;
    return;
  }
  lastShot = G.time;
  G.flags.shotTime = G.time;

  const origin = new THREE.Vector3();
  const dir = new THREE.Vector3();
  G.camera.getWorldPosition(origin);
  G.camera.getWorldDirection(dir);
  dir.x += rand(-w.spread, w.spread);
  dir.y += rand(-w.spread, w.spread);
  dir.normalize();

  if (G.weapon === 'rocket') G.ammo.rocket--;
  if (P.vehicle && P.vehicle.kind === 'tank') {
    const barrel = P.vehicle.pos.clone().add(new THREE.Vector3(Math.sin(P.vehicle.yaw), 0, Math.cos(P.vehicle.yaw)).multiplyScalar(3.4));
    barrel.y += 1.8;
    flash(barrel, 0xffd27a, 0.7, 0.12);
    const hit = castRay(origin, dir, 260);
    const at = hit.point;
    setTimeout(() => explode(at, 11, 70), 120);
    G.flags.shake = Math.max(G.flags.shake || 0, 0.7);
    return;
  }

  const hit = castRay(origin, dir, w.range);
  const muzzle = origin.clone().add(dir.clone().multiplyScalar(0.6));
  flash(muzzle, 0xffe0a0, 0.16, 0.05);
  tracer(muzzle, hit.point, G.weapon === 'rocket' ? 0xffa04a : 0xffe6a8, G.weapon === 'rocket' ? 0.18 : 0.06);

  if (G.weapon === 'rocket') {
    explode(hit.point, 12, 80);
    return;
  }

  if (hit.ped) {
    hit.ped.hit(w.dmg, dir);
    addWanted(1);
    G.flags.hitMarker = G.time;
  } else if (hit.vehicle) {
    hit.vehicle.damage(w.dmg);
    addWanted(1);
    flash(hit.point, 0xffb060, 0.22, 0.12);
  } else if (hit.building) {
    flash(hit.point, 0xd8cbb0, 0.14, 0.1);
  }
}

function castRay(origin, dir, maxDist) {
  let best = maxDist;
  let ped = null;
  let vehicle = null;
  let building = false;

  for (const p of G.peds) {
    if (p.state === 'ko' || p.state === 'drive') continue;
    const c = new THREE.Vector3(p.pos.x, p.pos.y + 1.0, p.pos.z);
    const t = raySphere(origin, dir, c, 0.62);
    if (t > 0 && t < best) { best = t; ped = p; vehicle = null; building = false; }
  }
  for (const v of G.vehicles) {
    if (v === G.player.vehicle) continue;
    const r = Math.max(v.width, v.length) * 0.42;
    const c = new THREE.Vector3(v.pos.x, v.pos.y + 0.9, v.pos.z);
    const t = raySphere(origin, dir, c, r);
    if (t > 0 && t < best) { best = t; vehicle = v; ped = null; building = false; }
  }
  const bd = G.world.rayHit(origin, dir, best);
  if (bd < best) { best = bd; ped = null; vehicle = null; building = true; }

  return {
    point: origin.clone().add(dir.clone().multiplyScalar(best)),
    ped, vehicle, building, dist: best,
  };
}

export function copShoot(ped) {
  const P = G.player;
  if (!P || G.mode !== 'play') return;
  const a = new THREE.Vector3(ped.pos.x, ped.pos.y + 1.4, ped.pos.z);
  const b = new THREE.Vector3(P.pos.x, P.pos.y + (P.vehicle ? 1.2 : 1.5), P.pos.z);
  tracer(a, b, 0xff6b4a, 0.07);
  flash(a, 0xffc06a, 0.14, 0.05);
  P.hurt(rand(4, 9));
  if (P.vehicle) P.vehicle.damage(rand(2, 5));
}

export function explode(pos, radius = 10, dmg = 70, opts = {}) {
  const m = mat(0xffa040, { emissive: 0xff7a1a, ei: 3.2, transparent: true, opacity: 0.95 });
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), m);
  sphere.position.copy(pos);
  G.scene.add(sphere);
  const light = new THREE.PointLight(0xffa040, 40, radius * 5, 2);
  light.position.copy(pos);
  light.position.y += 2;
  G.scene.add(light);
  const smokeM = mat(0x3a3a3a, { transparent: true, opacity: 0.55, rough: 1 });
  const smoke = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), smokeM);
  smoke.position.copy(pos);
  smoke.position.y += 2.5;
  G.scene.add(smoke);
  addFx(sphere, 0.55, (fx) => {
    const k = 1 - fx.life / fx.maxLife;
    sphere.scale.setScalar(1 + k * radius * 0.85);
    m.opacity = 0.95 * (1 - k);
    light.intensity = 40 * (1 - k);
    smoke.scale.setScalar(1 + k * radius * 1.1);
    smoke.position.y += 0.08;
    smokeM.opacity = 0.5 * (1 - k);
  }, () => {
    G.scene.remove(sphere); G.scene.remove(smoke); G.scene.remove(light);
  });

  G.flags.shake = Math.max(G.flags.shake || 0, 0.9);

  const P = G.player;
  if (P) {
    const d = dist2(pos.x, pos.z, P.pos.x, P.pos.z);
    if (d < radius) P.hurt(dmg * (1 - d / radius));
  }
  for (const v of G.vehicles) {
    if (v === opts.source) continue;
    const d = dist2(pos.x, pos.z, v.pos.x, v.pos.z);
    if (d < radius && v.kind !== 'cargo') {
      v.damage(dmg * (1 - d / radius));
      v.speed += 4 * (1 - d / radius);
    }
  }
  for (const p of G.peds) {
    const d = dist2(pos.x, pos.z, p.pos.x, p.pos.z);
    if (d < radius && p.state !== 'drive') {
      const dir = new THREE.Vector3(p.pos.x - pos.x, 0, p.pos.z - pos.z).normalize();
      p.hit(dmg * (1 - d / radius) * 2, dir);
    }
  }
}

export function updateFx(dt) {
  for (let i = G.fx.length - 1; i >= 0; i--) {
    const fx = G.fx[i];
    fx.life -= dt;
    if (fx.update) fx.update(fx, dt);
    if (fx.life <= 0) {
      if (fx.onDone) fx.onDone();
      G.fx.splice(i, 1);
    }
  }
}

export function updateCombat(dt) {
  const P = G.player;
  if (!P) return;

  // wanted level cools down
  G.wantedTimer += dt;
  if (G.wanted > 0 && G.wantedTimer > 30) {
    G.wanted = Math.max(0, G.wanted - 1);
    G.wantedTimer = 0;
  }

  // police cars
  const cops = G.vehicles.filter((v) => v.chase && !v.wrecked);
  if (G.wanted > 0 && cops.length < Math.min(G.wanted, 3) && G.time - lastPoliceSpawn > 2.5) {
    lastPoliceSpawn = G.time;
    for (let i = 0; i < 10; i++) {
      const a = rand(0, Math.PI * 2);
      const r = rand(130, 190);
      const x = P.pos.x + Math.cos(a) * r;
      const z = P.pos.z + Math.sin(a) * r;
      if (G.world.isWater(x, z) || G.world.collide(x, z, 2.5)) continue;
      if (!spawnPoliceCar) break;
      const v = spawnPoliceCar(x, z);
      v.chase = true;
      break;
    }
  }
  for (const v of cops) {
    const d = dist2(v.pos.x, v.pos.z, P.pos.x, P.pos.z);
    if (G.wanted === 0 && d > 120) {
      v.chase = false;
      v.ai = false;
      v.speed *= 0.5;
    }
    if (d < 65 && G.time - lastCopShot > 0.75) {
      lastCopShot = G.time;
      const a = new THREE.Vector3(v.pos.x, v.pos.y + 1.3, v.pos.z);
      const b = new THREE.Vector3(P.pos.x, P.pos.y + (P.vehicle ? 1.1 : 1.4), P.pos.z);
      tracer(a, b, 0x9ecbff, 0.06);
      P.hurt(rand(3, 7));
    }
  }
  // drop the wreckage of police cars after a while
  for (const v of G.vehicles) {
    if (v.wrecked && v.police && !v.removed) {
      v.deadFor = (v.deadFor || 0) + dt;
      if (v.deadFor > 18) {
        v.removed = true;
        G.scene.remove(v.group);
      }
    }
  }
}

let spawnPoliceCar = null;
export function registerPoliceSpawner(fn) { spawnPoliceCar = fn; }

export function resetCombat() {
  G.wanted = 0;
  G.wantedTimer = 0;
  for (const v of G.vehicles) if (v.chase) { v.chase = false; v.speed = 0; }
}
