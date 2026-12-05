// The player: a cartoon park ranger built from simple shapes, animated in code, with a small character controller
// that walks, runs, jumps, swims, rides in vehicles and never falls out of the world.
import * as THREE from 'three';
import { clamp, lerp, damp, dampAngle, wrapAngle, TAU } from './util.js';

const SKIN = '#f2c290', SHIRT = '#13706a', SHORTS = '#e9d7ae', BOOT = '#5a3a22', SCARF = '#f06a1d', HAT = '#d9b46a';

function mat(color, extra = {}) { return new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra }); }
function capsule(r, len, m) { return new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 10), m); }
function sphere(r, m, w = 14, h = 10) { return new THREE.Mesh(new THREE.SphereGeometry(r, w, h), m); }

// hats you can unlock in the Ranger Locker
export const HATS = {
  ranger: { name: 'Ranger Hat', desc: 'The classic. Smells a bit like volcano.' },
  party: { name: 'Party Cone', desc: 'Every day is a party when you have dinosaurs.' },
  crown: { name: 'Dino King Crown', desc: 'For the ruler of Isla Fuego.' },
  propeller: { name: 'Propeller Cap', desc: 'It spins. It does not make you fly. We checked.' },
  chef: { name: 'Chef Hat', desc: 'Today\'s special: NOT you.' },
  cowboy: { name: 'Cowboy Hat', desc: 'Yee-haw, partner. Mind the Rex.' },
  dino: { name: 'Dino Hood', desc: 'Blend in. The Longnecks think you are cute.' },
  cone: { name: 'Traffic Cone', desc: 'Found it on the road. Seemed important.' },
  banana: { name: 'Banana', desc: 'A banana. On your head. Why? Glitch.' },
  glitch: { name: 'Glitch Halo', desc: 'Made of pure FUEGO-9000 bugs. Do not lick.' },
};

export function buildHat(id) {
  const g = new THREE.Group();
  if (id === 'ranger') {
    const m = mat(HAT), band = mat(SCARF);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.03, 24), m); brim.position.y = 0.02;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 0.16, 16), m); crown.position.y = 0.11;
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.183, 0.183, 0.04, 16), band); b.position.y = 0.06;
    const dent = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 6, 0, TAU, 0, 0.5), m); dent.position.y = 0.13; dent.scale.y = 0.5;
    g.add(brim, crown, b, dent);
  } else if (id === 'party') {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.42, 16), mat('#e83f8c'));
    c.position.y = 0.2;
    const pom = sphere(0.06, mat('#ffe04a')); pom.position.y = 0.43;
    for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.TorusGeometry(0.12 - i * 0.035, 0.012, 6, 20), mat('#2ec4ff')); s.rotation.x = Math.PI / 2; s.position.y = 0.06 + i * 0.11; g.add(s); }
    g.add(c, pom);
  } else if (id === 'crown') {
    const gold = mat('#ffcc33', { metalness: 0.8, roughness: 0.3 });
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.1, 20, 1, true), gold); ring.position.y = 0.06; ring.material.side = THREE.DoubleSide;
    g.add(ring);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU, s = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 4), gold);
      s.position.set(Math.cos(a) * 0.16, 0.16, Math.sin(a) * 0.16); g.add(s);
      const gem = sphere(0.025, mat(i % 2 ? '#e8223a' : '#2a7cff', { emissive: i % 2 ? '#550010' : '#001a55' }), 8, 6); gem.position.set(Math.cos(a) * 0.172, 0.06, Math.sin(a) * 0.172); g.add(gem);
    }
  } else if (id === 'propeller') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 8, 0, TAU, 0, Math.PI / 2), mat('#2a7cff')); cap.position.y = -0.02;
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 0.16), mat('#ffcc33')); brim.position.set(0, 0, 0.2);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.1), mat('#333')); stem.position.y = 0.22;
    const prop = new THREE.Group(); prop.position.y = 0.27; prop.name = 'spin';
    for (let i = 0; i < 2; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.012, 0.06), mat(i ? '#e8223a' : '#3cc43c')); b.rotation.y = i * Math.PI / 2; prop.add(b); }
    g.add(cap, brim, stem, prop);
  } else if (id === 'chef') {
    const w = mat('#ffffff');
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 18), w); band.position.y = 0.05;
    const puff = sphere(0.22, w); puff.position.y = 0.24; puff.scale.set(1, 0.75, 1);
    g.add(band, puff);
  } else if (id === 'cowboy') {
    const m = mat('#8a5a2b');
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.03, 24), m); brim.scale.z = 0.8; brim.position.y = 0.02;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.2, 14), m); crown.position.y = 0.13;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.172, 0.172, 0.03, 14), mat('#222')); band.position.y = 0.05;
    g.add(brim, crown, band);
  } else if (id === 'dino') {
    const m = mat('#5cb85c');
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 10, 0, TAU, 0, Math.PI * 0.6), m); hood.position.y = -0.06;
    g.add(hood);
    for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.12, 4), mat('#ff8a1d')); s.position.set(0, 0.17 - i * 0.02, 0.1 - i * 0.08); s.rotation.x = -0.4 - i * 0.25; s.position.y = 0.18 * Math.cos((i - 1) * 0.35) - 0.02; s.position.z = 0.17 * Math.sin((1 - i) * 0.45); g.add(s); }
    for (const x of [-0.1, 0.1]) { const e = sphere(0.045, mat('#fff')); e.position.set(x, 0.12, 0.17); g.add(e); const p = sphere(0.022, mat('#111')); p.position.set(x, 0.12, 0.205); g.add(p); }
  } else if (id === 'cone') {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.45, 16), mat('#ff6a00'));
    c.position.y = 0.2;
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.125, 0.07, 16), mat('#ffffff')); s.position.y = 0.2;
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.03, 0.4), mat('#ff6a00')); base.position.y = 0.0;
    g.add(c, s, base);
  } else if (id === 'banana') {
    const b = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.06, 8, 18, Math.PI * 0.9), mat('#ffe135'));
    b.rotation.set(0, Math.PI / 2, Math.PI * 1.05); b.position.y = 0.24;
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.06), mat('#5a3a22')); tip.position.set(0, 0.06, 0.2);
    g.add(b, tip);
  } else if (id === 'glitch') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 6, 6), new THREE.MeshBasicMaterial({ color: '#ff2bd6' }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.3; ring.name = 'spin';
    g.add(ring);
    for (let i = 0; i < 6; i++) {
      const cube = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), new THREE.MeshBasicMaterial({ color: i % 2 ? '#22f0ff' : '#ff2bd6' }));
      const a = i / 6 * TAU; cube.position.set(Math.cos(a) * 0.22, 0, Math.sin(a) * 0.22); ring.add(cube);
    }
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export class Player {
  constructor(game) {
    this.game = game;
    this.world = game.world;
    this.p = new THREE.Vector3();
    this.v = new THREE.Vector3();
    this.yaw = 0;
    this.state = 'ground';     // ground | air | swim | seated | tumble
    this.radius = 0.38;
    this.height = 1.75;
    this.onGround = false;
    this.coyote = 0; this.jumpBuf = 0;
    this.phase = 0; this.speed = 0;
    this.emote = null; this.emoteT = 0;
    this.safe = new THREE.Vector3(); this.safeT = 0;
    this.airT = 0; this.fallStart = 0;
    this.stars = 0;          // seconds of cartoon dizzy stars
    this.vehicle = null; this.seat = null;
    this.hatId = 'ranger';
    this.lastSurface = 'terrain';
    this.stepT = 0;
    this.build();
  }

  build() {
    const root = new THREE.Group(); root.name = 'player';
    const shirt = mat(SHIRT), skin = mat(SKIN), shorts = mat(SHORTS), boot = mat(BOOT), scarf = mat(SCARF);
    const parts = {};
    const hips = new THREE.Group(); hips.position.y = 0.92; root.add(hips);
    const pelvis = capsule(0.17, 0.06, shorts); pelvis.scale.set(1, 0.8, 0.85); hips.add(pelvis);
    for (const side of [1, -1]) {
      const thigh = new THREE.Group(); thigh.position.set(0.1 * side, -0.04, 0); hips.add(thigh);
      const tm = capsule(0.085, 0.24, shorts); tm.position.y = -0.17; thigh.add(tm);
      const knee = new THREE.Group(); knee.position.y = -0.4; thigh.add(knee);
      const sm = capsule(0.065, 0.24, skin); sm.position.y = -0.16; knee.add(sm);
      const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 10), mat('#ffffff')); sock.position.y = -0.3; knee.add(sock);
      const bt = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.11, 0.26), boot); bt.position.set(0, -0.4, 0.05); knee.add(bt);
      parts[side > 0 ? 'thighL' : 'thighR'] = thigh; parts[side > 0 ? 'kneeL' : 'kneeR'] = knee;
    }
    const spine = new THREE.Group(); spine.position.y = 0.06; hips.add(spine);
    const torso = capsule(0.2, 0.26, shirt); torso.position.y = 0.24; torso.scale.set(1, 1, 0.8); spine.add(torso);
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.05, 16), mat('#4a3020')); belt.position.y = 0.04; belt.scale.z = 0.85; spine.add(belt);
    const badge = new THREE.Mesh(new THREE.CircleGeometry(0.045, 12), mat('#ffd23f', { metalness: 0.6, roughness: 0.3 })); badge.position.set(0.09, 0.33, 0.165); spine.add(badge);
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.34, 0.14), mat('#f06a1d')); pack.position.set(0, 0.28, -0.2); spine.add(pack);
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.08, 0.15), mat('#c4501a')); flap.position.set(0, 0.42, -0.2); spine.add(flap);
    const scarfM = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.04, 8, 16), scarf); scarfM.rotation.x = Math.PI / 2; scarfM.position.y = 0.5; spine.add(scarfM);
    const knot = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 4), scarf); knot.position.set(0, 0.44, 0.12); knot.rotation.x = Math.PI; spine.add(knot);
    for (const side of [1, -1]) {
      const sh = new THREE.Group(); sh.position.set(0.25 * side, 0.45, 0); spine.add(sh);
      const sleeve = capsule(0.075, 0.1, shirt); sleeve.position.y = -0.08; sh.add(sleeve);
      const arm = capsule(0.06, 0.26, skin); arm.position.y = -0.24; sh.add(arm);
      const hand = sphere(0.075, skin, 10, 8); hand.position.y = -0.44; sh.add(hand);
      parts[side > 0 ? 'armL' : 'armR'] = sh;
    }
    const neck = new THREE.Group(); neck.position.y = 0.55; spine.add(neck);
    const head = new THREE.Group(); head.position.y = 0.2; neck.add(head);
    const skull = sphere(0.22, skin, 20, 14); skull.scale.set(1, 1.02, 0.95); head.add(skull);
    const eyes = new THREE.Group(); head.add(eyes);
    for (const side of [1, -1]) {
      const w = sphere(0.062, mat('#ffffff', { roughness: 0.3 }), 12, 8); w.position.set(0.085 * side, 0.03, 0.17); w.scale.z = 0.6; eyes.add(w);
      const p = sphere(0.034, mat('#1b1b1b', { roughness: 0.2 }), 10, 8); p.position.set(0.085 * side, 0.03, 0.21); eyes.add(p);
      const hl = sphere(0.011, new THREE.MeshBasicMaterial({ color: '#ffffff' }), 6, 4); hl.position.set(0.075 * side + 0.012, 0.048, 0.238); eyes.add(hl);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.018, 0.02), mat('#5a3a22')); brow.position.set(0.085 * side, 0.115, 0.19); brow.rotation.z = -0.12 * side; head.add(brow);
      parts[side > 0 ? 'browL' : 'browR'] = brow;
      const ear = sphere(0.05, skin, 8, 6); ear.position.set(0.215 * side, 0, 0); ear.scale.set(0.5, 1, 0.8); head.add(ear);
    }
    const nose = sphere(0.04, mat('#eaa877'), 10, 8); nose.position.set(0, -0.02, 0.215); head.add(nose);
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 6, 14, Math.PI), mat('#7a2b1a')); smile.position.set(0, -0.08, 0.19); smile.rotation.z = Math.PI; head.add(smile);
    const mouthO = sphere(0.035, mat('#5a1a10'), 8, 6); mouthO.position.set(0, -0.09, 0.2); mouthO.scale.set(1, 1.2, 0.5); mouthO.visible = false; head.add(mouthO);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.225, 16, 8, 0, TAU, 0, 1.1), mat('#6b3e1e')); hair.position.y = 0.02; hair.rotation.x = -0.35; head.add(hair);
    const hatSlot = new THREE.Group(); hatSlot.position.y = 0.17; hatSlot.rotation.x = -0.08; head.add(hatSlot);
    // dizzy stars
    const stars = new THREE.Group(); stars.position.y = 0.42; stars.visible = false; head.add(stars);
    const starMat = new THREE.MeshBasicMaterial({ color: '#ffe14a' });
    for (let i = 0; i < 5; i++) {
      const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.05), starMat); const a = i / 5 * TAU; s.position.set(Math.cos(a) * 0.26, 0, Math.sin(a) * 0.26); stars.add(s);
    }
    Object.assign(parts, { root, hips, spine, neck, head, eyes, hatSlot, stars, smile, mouthO });
    this.parts = parts;
    this.root = root;
    root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
    this.setHat(this.hatId);
    this.game.scene.add(root);
  }

  setHat(id) {
    if (!HATS[id]) id = 'ranger';
    this.hatId = id;
    const slot = this.parts.hatSlot;
    while (slot.children.length) slot.remove(slot.children[0]);
    slot.add(buildHat(id));
  }

  // --------------------------------------------------------------- placement
  teleport(x, y, z, yaw = this.yaw) {
    const g = this.world.groundAt(x, z, y + 2);
    this.p.set(x, Math.max(y, g.y), z);
    this.v.set(0, 0, 0);
    this.yaw = yaw;
    this.state = 'ground';
    this.safe.copy(this.p);
    this.root.position.copy(this.p);
    this.root.rotation.set(0, yaw, 0);
  }
  sitIn(vehicle, seatObj) {
    this.vehicle = vehicle; this.seat = seatObj;
    this.state = 'seated';
    seatObj.add(this.root);
    // the seat empties mark the hips and are turned around (like every node in the vehicle files): undo the turn
    // so the ranger faces the way the vehicle drives, and drop the feet below the hips
    const qi = seatObj.quaternion.clone().invert();
    this.root.quaternion.copy(qi);
    this.root.position.set(0, -(vehicle.spec.seatDrop || 0.95), -0.05).applyQuaternion(qi);
    this.v.set(0, 0, 0);
  }
  leave(x, y, z, yaw) {
    this.game.scene.add(this.root);
    this.vehicle = null; this.seat = null;
    this.teleport(x, y, z, yaw);
    this.state = 'air';
  }
  knock(vx, vy, vz, stars = 2.5) {
    if (this.state === 'seated') return;
    this.v.set(vx, vy, vz);
    this.state = 'tumble';
    this.tumble = 0;
    this.stars = stars;
    this.p.y += 0.2;
  }
  doEmote(name, t = 2.5) { if (this.state === 'seated' && name !== 'wave') return; this.emote = name; this.emoteT = t; }

  // --------------------------------------------------------------- simulation
  update(dt, input, camYaw) {
    if (this.state === 'seated') { this.animate(dt); return; }
    const W = this.world;
    const move = input.move;
    // wish direction from the camera
    const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
    let wx = fx * move.y - fz * move.x, wz = fz * move.y + fx * move.x;
    const wl = Math.hypot(wx, wz);
    const sprint = input.down('sprint');
    const swim = this.state === 'swim';
    const tumble = this.state === 'tumble';
    let top = swim ? 3.2 : sprint ? 8.6 : 4.8;
    if (this.emote === 'dance' || this.emote === 'wave') top = 0;
    if (wl > 0.05 && this.emote) { this.emote = null; }
    const target = wl > 0.05 && !tumble ? top * Math.min(1, wl) : 0;
    const accel = this.onGround || swim ? (target > 0 ? 34 : 26) : 7;
    if (!tumble) {
      const dvx = (wl > 0.05 ? wx / wl * target : 0) - this.v.x, dvz = (wl > 0.05 ? wz / wl * target : 0) - this.v.z;
      const dl = Math.hypot(dvx, dvz), mx = accel * dt;
      const k = dl > mx ? mx / dl : 1;
      this.v.x += dvx * k; this.v.z += dvz * k;
      if (wl > 0.1) this.yaw = dampAngle(this.yaw, Math.atan2(wx, wz), swim ? 6 : 14, dt);
    } else {
      this.tumble += dt;
      const fr = this.onGround ? Math.exp(-3.5 * dt) : 1;
      this.v.x *= fr; this.v.z *= fr;
      if (this.tumble > 0.6 && this.onGround && Math.hypot(this.v.x, this.v.z) < 1.5) this.state = 'ground';
    }
    // jumping (with a little forgiveness: coyote time and a jump buffer)
    this.jumpBuf = input.pressed('jump') ? 0.15 : Math.max(0, this.jumpBuf - dt);
    if (this.onGround) this.coyote = 0.12; else this.coyote = Math.max(0, this.coyote - dt);
    if (this.jumpBuf > 0 && this.coyote > 0 && !tumble && !swim) {
      this.v.y = sprint ? 7.6 : 7.0; this.onGround = false; this.coyote = 0; this.jumpBuf = 0; this.state = 'air';
      this.game.audio?.sfx('jump');
      if (this.emote) this.emote = null;
    } else if (this.jumpBuf > 0 && swim) {
      this.v.y = 4.5; this.jumpBuf = 0;
    }
    // integrate in small steps so fast moves never skip through walls
    const sp = Math.hypot(this.v.x, this.v.y, this.v.z);
    const n = Math.min(8, Math.max(1, Math.ceil(sp * dt / 0.25)));
    const h = dt / n;
    for (let i = 0; i < n; i++) this.stepPhysics(h);
    this.speed = Math.hypot(this.v.x, this.v.z);
    // safety: anything odd puts you back where you last stood safely
    if (!isFinite(this.p.x + this.p.y + this.p.z) || this.p.y < -40) this.rescue('void');
    const lava = W.lavaAt ? W.lavaAt(this.p.x, this.p.z) : -1e9;
    if (lava > -1e8 && this.p.y < lava + 0.35) this.rescue('lava');
    if (this.onGround && this.state === 'ground' && this.lastSurface !== 'water') {
      this.safeT += dt;
      if (this.safeT > 0.5) { this.safe.copy(this.p); this.safeT = 0; }
    }
    if (this.stars > 0) this.stars -= dt;
    if (this.emoteT > 0) { this.emoteT -= dt; if (this.emoteT <= 0) this.emote = null; }
    this.root.position.copy(this.p);
    this.root.rotation.set(0, this.yaw, 0);
    this.animate(dt);
  }

  stepPhysics(h) {
    const W = this.world, p = this.p, v = this.v;
    const wasGround = this.onGround;
    if (this.state !== 'swim') v.y -= 22 * h * (this.game.glitch?.grav || 1);
    p.x += v.x * h; p.z += v.z * h; p.y += v.y * h;
    // walls, buildings, fences and tree trunks
    const c = W.collide(p.x, p.z, this.radius, p.y + 0.25, p.y + this.height, this._col || (this._col = {}));
    if (c.hit) {
      p.x += c.x; p.z += c.z;
      const L = Math.hypot(c.x, c.z);
      if (L > 1e-6) {
        const nx = c.x / L, nz = c.z / L, vn = v.x * nx + v.z * nz;
        if (vn < 0) {
          if (this.state === 'tumble') { v.x -= 1.6 * vn * nx; v.z -= 1.6 * vn * nz; }
          else { v.x -= vn * nx; v.z -= vn * nz; }
        }
      }
    }
    // the ground (with a step-up of 0.55 m) and slopes
    const g = W.groundAt(p.x, p.z, p.y + 0.55);
    const water = W.waterAt(p.x, p.z);
    this.lastSurface = g.kind;
    const depth = water - g.y;
    if (depth > 1.15 && p.y < water - 1.0 && this.state !== 'tumble') {
      // swimming: float with the head out of the water
      if (this.state !== 'swim') { this.game.audio?.sfx('splash'); this.game.fx?.splash(p.x, water, p.z, 1); }
      this.state = 'swim'; this.onGround = false;
      const want = water - 1.12;
      p.y = lerp(p.y, want, 1 - Math.exp(-6 * h));
      v.y = Math.max(v.y, 0) * Math.exp(-3 * h);
      this.lastSurface = 'water';
      return;
    }
    if (this.state === 'swim') this.state = depth > 1.15 ? 'swim' : 'ground';
    if (p.y <= g.y + 0.02 || (wasGround && v.y <= 0.5 && p.y < g.y + 0.35 && g.ny > 0.6)) {
      // landed or walking down a slope: stick to the ground
      if (!wasGround && this.state === 'air') {
        const fall = this.fallStart - g.y;
        if (fall > 9) { this.stars = 2; this.game.audio?.sfx('thud'); this.game.cam?.shake(0.4); }
        else this.game.audio?.sfx('land');
      }
      p.y = g.y;
      if (v.y < 0) v.y = 0;
      this.onGround = true;
      if (this.state === 'air') this.state = 'ground';
      // too steep: slide down
      if (g.ny < 0.62) {
        v.x += g.nx * 18 * h; v.z += g.nz * 18 * h;
        this.onGround = g.ny > 0.45;
      }
    } else {
      if (this.onGround) this.fallStart = p.y;
      this.onGround = false;
      if (this.state === 'ground') this.state = 'air';
      if (this.state === 'air') this.fallStart = Math.max(this.fallStart, p.y);
    }
    // never below the terrain
    const th = W.terrainH(p.x, p.z);
    if (p.y < th - 0.3) { p.y = th; if (v.y < 0) v.y = 0; }
  }

  rescue(why) {
    const s = this.safe;
    this.teleport(s.x, s.y + 0.2, s.z, this.yaw);
    this.game.onRescue?.(why);
  }

  // --------------------------------------------------------------- animation
  animate(dt) {
    const P = this.parts, t = this.game.t;
    const st = this.state;
    const sp = this.speed;
    let thL = 0, thR = 0, knL = 0, knR = 0, arL = 0, arR = 0, azL = 0.12, azR = -0.12, lean = 0, bob = 0, headY = 0, headX = 0, hipsRoll = 0, spineYaw = 0;
    if (st === 'seated') {
      thL = thR = -1.45; knL = knR = 1.35;
      arL = arR = -1.05; azL = 0.05; azR = -0.05;
      if (this.vehicle) { const s = this.vehicle.steerVis || 0; arL += s * 0.25; arR -= s * 0.25; lean = -0.05; headY = -s * 0.3; }
      if (this.emote === 'wave') { arR = -2.8 + Math.sin(t * 14) * 0.25; azR = -0.4; }
    } else if (st === 'swim') {
      this.phase += dt * (2.5 + sp * 0.8);
      lean = 0.9 + Math.sin(this.phase * 2) * 0.05;
      arL = -2.6 + Math.sin(this.phase) * 1.3; arR = -2.6 - Math.sin(this.phase) * 1.3;
      thL = Math.sin(this.phase * 2) * 0.4; thR = -thL; headX = -0.7;
      bob = Math.sin(this.phase * 2) * 0.03;
    } else if (st === 'tumble') {
      this.phase += dt * 10;
      lean = this.onGround ? 1.35 : Math.sin(this.phase) * 1.2;
      arL = -2 + Math.sin(this.phase * 1.3); arR = -2 + Math.cos(this.phase * 1.1);
      azL = 1.0; azR = -1.0; thL = -0.6 + Math.sin(this.phase); thR = -0.6 - Math.sin(this.phase); knL = knR = 0.8;
    } else if (st === 'air') {
      const up = this.v.y > 0;
      thL = up ? -0.9 : -0.3; thR = up ? 0.2 : -0.5; knL = up ? 1.2 : 0.4; knR = up ? 0.5 : 0.7;
      arL = -2.4; arR = -2.4; azL = 0.5; azR = -0.5;
      if (this.v.y < -9) { arL = -2.8 + Math.sin(t * 25) * 0.6; arR = -2.8 + Math.cos(t * 23) * 0.6; azL = 0.9; azR = -0.9; }
    } else if (sp > 0.3) {
      const run = clamp((sp - 4.8) / 3.8, 0, 1);
      this.phase += dt * sp * (run > 0.3 ? 1.55 : 1.9);
      const s = Math.sin(this.phase), c2 = Math.cos(this.phase);
      const amp = lerp(0.55, 0.95, run);
      thL = s * amp; thR = -s * amp;
      knL = Math.max(0, -Math.sin(this.phase + 0.9)) * (0.9 + run * 0.6) + 0.1;
      knR = Math.max(0, Math.sin(this.phase + 0.9)) * (0.9 + run * 0.6) + 0.1;
      arL = -s * amp * 0.9; arR = s * amp * 0.9;
      lean = 0.06 + run * 0.22;
      bob = Math.abs(c2) * (0.035 + run * 0.05);
      spineYaw = s * 0.1;
      // footsteps
      const stepPhase = Math.floor(this.phase / Math.PI);
      if (stepPhase !== this.stepT) { this.stepT = stepPhase; this.game.audio?.step(this.lastSurface, run); }
    } else {
      // idle: breathe, look around, blink
      bob = Math.sin(t * 2.2) * 0.008;
      headY = Math.sin(t * 0.35) * 0.4 * (Math.sin(t * 0.13) > 0.3 ? 1 : 0.2);
      arL = Math.sin(t * 2.2) * 0.03; arR = -arL;
      if (this.emote === 'dance') {
        const b = t * 9;
        hipsRoll = Math.sin(b) * 0.25; bob = Math.abs(Math.sin(b)) * 0.08;
        arL = -2.6 + Math.sin(b) * 0.5; arR = -2.6 - Math.sin(b) * 0.5; azL = 0.6; azR = -0.6;
        thL = Math.max(0, Math.sin(b)) * -0.5; thR = Math.max(0, -Math.sin(b)) * -0.5; knL = -thL * 1.6; knR = -thR * 1.6;
        headY = Math.sin(b * 0.5) * 0.4; spineYaw = Math.sin(b * 0.5) * 0.3;
      } else if (this.emote === 'wave') {
        arR = -2.9 + Math.sin(t * 14) * 0.25; azR = -0.5 + Math.sin(t * 14) * 0.25; headY = 0.2;
      } else if (this.emote === 'scared') {
        arL = arR = -2.8; azL = 0.8; azR = -0.8; bob = Math.sin(t * 40) * 0.01; headX = 0.2;
      } else if (this.emote === 'cheer') {
        const j = Math.abs(Math.sin(t * 7));
        bob = j * 0.15; arL = arR = -3.0 + j * 0.3; azL = 0.4; azR = -0.4;
      }
    }
    const k = 1 - Math.exp(-14 * dt);
    const L = (o, prop, v) => { o.rotation[prop] += (v - o.rotation[prop]) * k; };
    L(P.thighL, 'x', thL); L(P.thighR, 'x', thR); L(P.kneeL, 'x', knL); L(P.kneeR, 'x', knR);
    L(P.armL, 'x', arL); L(P.armR, 'x', arR); L(P.armL, 'z', azL); L(P.armR, 'z', azR);
    L(P.spine, 'x', lean); L(P.spine, 'y', spineYaw); L(P.hips, 'z', hipsRoll);
    L(P.head, 'y', headY); L(P.head, 'x', headX);
    P.hips.position.y = 0.92 + bob - (st === 'swim' ? 0.2 : 0);
    // blink now and then
    const bl = (t % 3.7) < 0.12 ? 0.1 : 1;
    P.eyes.scale.y = bl;
    // a big O mouth when falling, scared or dizzy
    const o = (st === 'air' && this.v.y < -9) || this.emote === 'scared' || st === 'tumble';
    P.mouthO.visible = o; P.smile.visible = !o;
    // dizzy stars
    P.stars.visible = this.stars > 0;
    if (P.stars.visible) P.stars.rotation.y += dt * 6;
    const spin = P.hatSlot.getObjectByName('spin');
    if (spin) spin.rotation.y += dt * (this.speed * 3 + 6);
  }
}
