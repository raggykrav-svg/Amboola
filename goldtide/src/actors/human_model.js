// Instanced human puppets: every person (leads, partner, pedestrians, police, crews) is 18 instanced parts,
// so a crowd costs ~18 draw calls. Poses are computed procedurally from a small state (gait, stance, aim, death).
import * as THREE from 'three';
import { USER_PEOPLE, userHeight } from './user_humans.js';

const PARTS = {
  pelvis: { geo: () => new THREE.CapsuleGeometry(0.15, 0.08, 2, 8).rotateZ(Math.PI / 2).scale(1.15, 1, 0.75), color: 'pants' },
  torso: { geo: () => new THREE.CapsuleGeometry(0.17, 0.32, 3, 8).translate(0, 0.3, 0).scale(1.15, 1, 0.68), color: 'shirt' },
  head: { geo: () => new THREE.SphereGeometry(0.115, 10, 8).scale(0.92, 1.1, 1).translate(0, 0.14, 0), color: 'skin' },
  neck: { geo: () => new THREE.CylinderGeometry(0.05, 0.055, 0.1, 6).translate(0, 0.04, 0), color: 'skin' },
  hair: { geo: () => new THREE.SphereGeometry(0.122, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55).scale(0.95, 1.05, 1.04).translate(0, 0.16, -0.01), color: 'hair' },
  hairBack: { geo: () => new THREE.CapsuleGeometry(0.045, 0.16, 2, 6).translate(0, 0.02, -0.12), color: 'hair' },
  hat: { geo: () => new THREE.CylinderGeometry(0.125, 0.13, 0.08, 10).translate(0, 0.25, 0), color: 'hat' },
  brim: { geo: () => new THREE.BoxGeometry(0.2, 0.018, 0.12).translate(0, 0.215, 0.13), color: 'hat' },
  armUL: { geo: () => new THREE.CapsuleGeometry(0.052, 0.2, 2, 6).translate(0, -0.14, 0), color: 'sleeve' },
  armUR: { geo: () => new THREE.CapsuleGeometry(0.052, 0.2, 2, 6).translate(0, -0.14, 0), color: 'sleeve' },
  armLL: { geo: () => new THREE.CapsuleGeometry(0.042, 0.22, 2, 6).translate(0, -0.15, 0), color: 'forearm' },
  armLR: { geo: () => new THREE.CapsuleGeometry(0.042, 0.22, 2, 6).translate(0, -0.15, 0), color: 'forearm' },
  legUL: { geo: () => new THREE.CapsuleGeometry(0.075, 0.3, 2, 6).translate(0, -0.22, 0), color: 'pants' },
  legUR: { geo: () => new THREE.CapsuleGeometry(0.075, 0.3, 2, 6).translate(0, -0.22, 0), color: 'pants' },
  legLL: { geo: () => new THREE.CapsuleGeometry(0.058, 0.32, 2, 6).translate(0, -0.22, 0), color: 'pants' },
  legLR: { geo: () => new THREE.CapsuleGeometry(0.058, 0.32, 2, 6).translate(0, -0.22, 0), color: 'pants' },
  footL: { geo: () => new THREE.BoxGeometry(0.1, 0.07, 0.25).translate(0, -0.035, 0.05), color: 'shoes' },
  footR: { geo: () => new THREE.BoxGeometry(0.1, 0.07, 0.25).translate(0, -0.035, 0.05), color: 'shoes' },
  gunShort: { geo: () => new THREE.BoxGeometry(0.04, 0.12, 0.2).translate(0, -0.02, 0.06), color: 'gun' },
  gunLong: { geo: () => new THREE.BoxGeometry(0.05, 0.1, 0.78).translate(0, -0.02, 0.22), color: 'gun' },
  melee: { geo: () => new THREE.CylinderGeometry(0.03, 0.045, 0.82, 6).rotateX(Math.PI / 2).translate(0, 0, 0.36), color: 'melee' },
};
const PART_NAMES = Object.keys(PARTS);

const M = new THREE.Matrix4(), T = new THREE.Matrix4(), R = new THREE.Matrix4(), S = new THREE.Matrix4();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const tmpC = new THREE.Color();

function mul(a, b, out) { return out.multiplyMatrices(a, b); }
function tr(x, y, z) { return T.makeTranslation(x, y, z); }
function rx(a) { return R.makeRotationX(a); }
function ry(a) { return R.makeRotationY(a); }
function rz(a) { return R.makeRotationZ(a); }

export const SKIN_TONES = ['#f1c9a5', '#e0ac85', '#c68863', '#b07a52', '#8d5a3b', '#6b4229', '#4a2d1c', '#d9a98a'];
export const HAIR_COLORS = ['#1c1410', '#2e2018', '#4a3020', '#6b4a32', '#8a6a40', '#b89060', '#d8c8a8', '#7a7a7a', '#141414'];

export class HumanRenderer {
  constructor(scene, max = 220) {
    this.max = max;
    this.meshes = {};
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0 });
    const gunMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4, metalness: 0.6 });
    for (const name of PART_NAMES) {
      const im = new THREE.InstancedMesh(PARTS[name].geo(), name.startsWith('gun') ? gunMat : mat, max);
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3);
      im.count = 0; im.castShadow = true; im.receiveShadow = false; im.frustumCulled = false;
      scene.add(im); this.meshes[name] = im;
    }
    this.slots = new Array(max).fill(null);
    this.free = []; for (let i = max - 1; i >= 0; i--) this.free.push(i);
    this.mats = {}; for (const n of PART_NAMES) this.mats[n] = new THREE.Matrix4();
  }
  // look: { skin, shirt, jacket, pants, shoes, hair, hairStyle: short|long|ponytail|bald|cap|bun, hat, build, height }
  alloc(look) {
    const id = this.free.pop();
    if (id === undefined) return null;
    const h = { id, look, visible: true };
    this.slots[id] = h;
    this.applyLook(h);
    return h;
  }
  release(h) { if (!h || this.slots[h.id] !== h) return; this.slots[h.id] = null; this.free.push(h.id); for (const n of PART_NAMES) this.meshes[n].setMatrixAt(h.id, ZERO); }
  applyLook(h) {
    const L = h.look;
    const cols = {
      skin: L.skin, shirt: L.jacket || L.shirt, sleeve: L.jacket || L.shirt, forearm: L.jacket ? L.jacket : (L.longSleeve ? L.shirt : L.skin),
      pants: L.pants, shoes: L.shoes, hair: L.hair, hat: L.hat || L.hair, gun: '#2a2a2a', melee: L.meleeColor || '#a07a4a',
    };
    for (const n of PART_NAMES) this.meshes[n].setColorAt(h.id, tmpC.set(cols[PARTS[n].color] || '#ffffff'));
    for (const n of PART_NAMES) this.meshes[n].instanceColor.needsUpdate = true;
  }
  // pose: { x, y, z, yaw, phase, speed, stance, aim, aimPitch, lean, dead, handsUp, weapon: null|'short'|'long'|'melee', swing }
  pose(h, p) {
    const L = h.look, mats = this.mats;
    const hs = (L.height || 1) * (p.fit || 1), bs = (L.build || 1) * (p.fit || 1); // fit: smaller when seated in a low car
    const run = Math.min(1, Math.max(0, (p.speed - 2) / 4));
    const moving = Math.min(1, p.speed / 1.5);
    const ph = p.phase || 0;
    const st = p.stance || 'stand';
    // root
    const root = new THREE.Matrix4().makeTranslation(p.x, p.y, p.z);
    mul(root, ry(p.yaw || 0), root);
    mul(root, S.makeScale(bs, hs, bs), root);
    let hipY = 0.93, lean = (p.lean || 0) + run * 0.18 * moving, pelvisRot = 0;
    let legL = 0, legR = 0, kneeL = 0, kneeR = 0, armL = 0, armR = 0, elbL = 0.2, elbR = 0.2, sprL = 0.08, sprR = -0.08, headP = 0, twist = 0;
    const ampLeg = (0.35 + run * 0.45) * moving, ampArm = (0.3 + run * 0.6) * moving;
    legL = Math.sin(ph) * ampLeg; legR = -legL;
    kneeL = Math.max(0, Math.sin(ph - 1.4)) * (0.5 + run * 0.9) * moving + 0.05; kneeR = Math.max(0, Math.sin(ph + Math.PI - 1.4)) * (0.5 + run * 0.9) * moving + 0.05;
    armL = -Math.sin(ph) * ampArm; armR = -armL;
    elbL = elbR = 0.25 + run * 0.9;
    hipY += Math.abs(Math.sin(ph)) * 0.035 * moving - run * 0.03;
    if (st === 'crouch') {
      hipY = 0.58; lean += 0.35; legL += 0.9; legR += 0.9; kneeL += 1.5; kneeR += 1.5;
      armL = 0.5; armR = 0.5; elbL = elbR = 0.8;
    } else if (st === 'sit' || st === 'drive' || st === 'passenger') {
      // seatLean reclines the back (a low car); the head and arms turn back by the same amount to face the wheel
      const extra = (p.seatLean ?? -0.12) + 0.12;
      hipY = p.seatY ?? 0.5; lean = -0.12 + extra; headP = -extra * 0.5; legL = legR = 1.45; kneeL = kneeR = 1.45;
      armL = armR = (st === 'drive' ? 1.05 : 0.25) - extra; elbL = elbR = st === 'drive' ? 0.65 : 1.2; sprL = 0.12; sprR = -0.12;
    } else if (st === 'ride') {
      hipY = p.seatY ?? 0.8; lean = 0.38; legL = legR = 1.0; kneeL = kneeR = 1.5; sprL = 0.18; sprR = -0.18;
      armL = armR = 1.15; elbL = elbR = 0.5;
    } else if (st === 'swim') {
      hipY = 0.2; pelvisRot = -1.35; legL = Math.sin(ph * 2) * 0.35; legR = -legL; kneeL = kneeR = 0.15;
      armL = Math.PI + Math.sin(ph) * 2.2; armR = Math.PI + Math.sin(ph + Math.PI) * 2.2; elbL = elbR = 0.3; headP = -1.0;
    } else if (st === 'handsup') {
      armL = armR = Math.PI - 0.15; elbL = elbR = 0.35; sprL = 0.35; sprR = -0.35;
    } else if (st === 'cower') {
      hipY = 0.55; lean = 0.7; legL = legR = 1.0; kneeL = kneeR = 1.8; armL = armR = 2.6; elbL = elbR = 2.0; sprL = 0.4; sprR = -0.4;
    } else if (st === 'down') { // wounded on the ground, propped on an arm
      hipY = 0.18; pelvisRot = 1.25; legL = 0.2; legR = 0.5; kneeL = 0.3; kneeR = 0.9; armL = 2.4; armR = 0.6; elbL = 1.2; elbR = 0.4; headP = -0.9;
    } else if (st === 'dance') {
      const b = Math.sin(ph * 2);
      hipY = 0.9 + b * 0.04; armL = 1.4 + b * 0.8; armR = 1.4 - b * 0.8; elbL = elbR = 1.2; legL = b * 0.25; legR = -b * 0.25; kneeL = kneeR = 0.3; twist = b * 0.3;
    }
    if (p.aim > 0 && st !== 'drive' && st !== 'swim') {
      const a = p.aim, pitch = p.aimPitch || 0;
      const long = p.weapon === 'long';
      armR = THREE.MathUtils.lerp(armR, Math.PI / 2 + pitch, a); elbR = THREE.MathUtils.lerp(elbR, long ? 0.25 : 0.05, a); sprR = THREE.MathUtils.lerp(sprR, long ? -0.1 : 0.15, a);
      armL = THREE.MathUtils.lerp(armL, Math.PI / 2 + pitch + (long ? 0.15 : 0.05), a); elbL = THREE.MathUtils.lerp(elbL, long ? 0.9 : 0.45, a); sprL = THREE.MathUtils.lerp(sprL, long ? 0.55 : 0.6, a);
      twist = THREE.MathUtils.lerp(twist, long ? 0.35 : 0.1, a); headP = -pitch * 0.5;
    }
    if (p.swing) { armR = 1.2 + Math.sin(p.swing * Math.PI) * 1.2; elbR = 0.4; twist = Math.sin(p.swing * Math.PI) * -0.6; }
    let deadRot = 0;
    if (p.dead) { deadRot = Math.min(1, p.dead) * (Math.PI / 2 - 0.05); hipY = THREE.MathUtils.lerp(hipY, 0.14, Math.min(1, p.dead)); armL = 2.4; armR = 0.4; sprL = 0.9; sprR = -0.6; legL = 0.15; legR = -0.2; kneeL = kneeR = 0.15; elbL = elbR = 0.3; lean = 0; }
    // pelvis
    const pelvis = mats.pelvis.copy(root);
    mul(pelvis, tr(0, hipY, 0), pelvis);
    if (deadRot) mul(pelvis, rx(-deadRot), pelvis);
    if (pelvisRot) mul(pelvis, rx(pelvisRot), pelvis);
    const torso = mats.torso.copy(pelvis);
    mul(torso, tr(0, 0.06, 0), torso); mul(torso, rx(lean), torso); mul(torso, ry(twist), torso);
    const neck = mats.neck.copy(torso); mul(neck, tr(0, 0.58, 0), neck);
    const head = mats.head.copy(neck); mul(head, tr(0, 0.06, 0), head); mul(head, rx(headP - lean * 0.5), head);
    mats.hair.copy(head); mats.hairBack.copy(head); mats.hat.copy(head); mats.brim.copy(head);
    const arm = (u, l, side, sw, sp, el) => {
      const U = mats[u].copy(torso);
      mul(U, tr(side * 0.215, 0.5, 0), U); mul(U, rx(-sw), U); mul(U, rz(sp), U);
      const Lm = mats[l].copy(U); mul(Lm, tr(0, -0.29, 0), Lm); mul(Lm, rx(-el), Lm);
      return Lm;
    };
    arm('armUL', 'armLL', -1, armL, sprL, elbL);
    const handR = arm('armUR', 'armLR', 1, armR, sprR, elbR);
    const leg = (u, l, f, side, sw, kn) => {
      const U = mats[u].copy(pelvis);
      mul(U, tr(side * 0.1, -0.04, 0), U); mul(U, rx(-sw), U);
      const Lm = mats[l].copy(U); mul(Lm, tr(0, -0.44, 0), Lm); mul(Lm, rx(kn), Lm);
      const F = mats[f].copy(Lm); mul(F, tr(0, -0.44, 0), F); mul(F, rx(-kn * 0.6 + sw * 0.4), F);
    };
    leg('legUL', 'legLL', 'footL', -1, legL, kneeL);
    leg('legUR', 'legLR', 'footR', 1, legR, kneeR);
    // weapon in the right hand
    const gun = new THREE.Matrix4().copy(handR); mul(gun, tr(0, -0.3, 0.02), gun); mul(gun, rx(Math.PI / 2), gun);
    const id = h.id, show = h.visible !== false;
    const style = L.hairStyle || 'short';
    for (const n of PART_NAMES) {
      let m = mats[n];
      let visible = show;
      if (n === 'hair') visible = show && style !== 'bald';
      else if (n === 'hairBack') visible = show && (style === 'ponytail' || style === 'long' || style === 'bun');
      else if (n === 'hat' || n === 'brim') visible = show && (style === 'cap' || !!L.hatAlways);
      else if (n === 'gunShort') { visible = show && p.weapon === 'short'; m = gun; }
      else if (n === 'gunLong') { visible = show && p.weapon === 'long'; m = gun; }
      else if (n === 'melee') { visible = show && p.weapon === 'melee'; m = gun; }
      this.meshes[n].setMatrixAt(id, visible ? m : ZERO);
    }
    if (style === 'long') { const m2 = mats.hairBack; mul(m2, S.makeScale(2.2, 1.3, 1), m2); this.meshes.hairBack.setMatrixAt(id, show ? m2 : ZERO); }
  }
  hide(h) { for (const n of PART_NAMES) this.meshes[n].setMatrixAt(h.id, ZERO); }
  commit() {
    let top = 0;
    for (let i = this.max - 1; i >= 0; i--) if (this.slots[i]) { top = i + 1; break; }
    for (const n of PART_NAMES) { const im = this.meshes[n]; im.count = top; im.instanceMatrix.needsUpdate = true; }
  }
}

// Random civilian look, seeded per pedestrian. Region tweaks are applied by the spawner.
export function randomLook(rng, opts = {}) {
  const shirts = opts.shirts || ['#e9dfc8', '#c0392b', '#2c3e50', '#1d8a8a', '#f2c14e', '#ffffff', '#8e44ad', '#e8604c', '#5b8a3c', '#3d5a6c', '#f7d9e0', '#cfeee8', '#d35400', '#7f8c8d'];
  const pants = opts.pants || ['#2b3140', '#3a3f4a', '#5a4a3a', '#c9b48e', '#1b1a17', '#4a5a6a', '#e9e1cf', '#6b5b4b'];
  // the city's people are the developer's five characters (src/actors/user_humans.js); the colors below are only a
  // fallback for the built-in figure
  const who = USER_PEOPLE[Math.floor(rng.next() * USER_PEOPLE.length)];
  const female = who.female;
  return {
    user: who.id, name: who.name,
    skin: rng.pick(SKIN_TONES), shirt: rng.pick(shirts), pants: rng.pick(pants), shoes: rng.pick(['#2a2622', '#e9e6df', '#5a3f2e', '#1b1a17', '#8a6a4a']),
    hair: rng.pick(HAIR_COLORS), hairStyle: rng.pick(female ? ['long', 'ponytail', 'bun', 'short'] : ['short', 'short', 'bald', 'cap']), hat: rng.pick(['#2a3a5a', '#c0392b', '#e9e1cf', '#1b1a17']),
    build: 1, height: userHeight(who.id) / 1.75, longSleeve: rng.next() < 0.3, jacket: rng.next() < 0.12 ? rng.pick(['#2c3e50', '#5a4a3a', '#1b1a17']) : null,
    female,
  };
}
