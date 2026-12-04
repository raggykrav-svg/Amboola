// The developer's characters from Blender (Valentina, Marcus, Danny, Salvatore, Rosa, Zoe, Erik) as the people of the city:
// pedestrians, drivers and riders. Each one is a skinned mesh in two levels of detail on its own skeleton; there are
// no animation clips, so walking, running, sitting at a wheel, riding, cowering and falling are made here by turning
// bones, with the same pose parameters the built-in figures use (see HumanRenderer.pose).
//
// A bone turn is given in the character's own frame (x = its left, y = up, z = forward) and applied on top of the
// rest pose: local = rest * W^-1 * D * W, where W is the bone's rest rotation in that frame. Children inherit their
// parent's turn, so a knee bends about the thigh's new axis.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

export const USER_PEOPLE = [
  { id: 'valentina', name: 'Valentina', female: true },
  { id: 'marcus', name: 'Marcus', female: false },
  { id: 'danny', name: 'Danny', female: false },
  { id: 'salvatore', name: 'Salvatore', female: false },
  { id: 'rosa', name: 'Rosa', female: true },
  { id: 'zoe', name: 'Zoe', female: true },
  { id: 'erik', name: 'Erik', female: false },
];
const BASE = new URL('../../assets/characters/', import.meta.url).href;
const DRACO = new URL('../../vendor/three/examples/jsm/libs/draco/gltf/', import.meta.url).href;
const BONES = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', 'clavicle_l', 'clavicle_r', 'upperarm_l', 'upperarm_r',
  'lowerarm_l', 'lowerarm_r', 'hand_l', 'hand_r', 'thigh_l', 'thigh_r', 'calf_l', 'calf_r', 'foot_l', 'foot_r'];
const LIB = new Map(); // id -> { template, rest: { bone: { q0, W, Wi } }, pelvisY, height, pelvisLocal }
const LOD_FAR = 38, CULL_FAR = 220;

export async function loadUserHumans() {
  const draco = new DRACOLoader().setDecoderPath(DRACO);
  const loader = new GLTFLoader().setDRACOLoader(draco);
  const files = await Promise.all(USER_PEOPLE.map(p => loader.loadAsync(BASE + p.id + '.glb')));
  draco.dispose();
  USER_PEOPLE.forEach((p, i) => {
    const root = files[i].scene;
    root.updateMatrixWorld(true);
    const rest = {};
    root.traverse(o => {
      if (o.isSkinnedMesh) {
        o.castShadow = true; o.receiveShadow = false;
        o.material.side = THREE.DoubleSide; o.material.alphaTest = 0.5; o.material.transparent = false; o.material.depthWrite = true; // the file says BLEND (hair cards), which turns depth writing off
        o.material.roughness = 0.82; o.material.metalness = 0; o.material.envMapIntensity = 0.6;
      }
      if (o.isBone && BONES.includes(o.name)) {
        const W = o.getWorldQuaternion(new THREE.Quaternion());
        rest[o.name] = { q0: o.quaternion.clone(), W, Wi: W.clone().invert(), p0: o.position.clone() };
      }
    });
    const pelvis = root.getObjectByName('pelvis');
    const pelvisY = pelvis.getWorldPosition(new THREE.Vector3()).y;
    // a model-space offset of the pelvis, expressed in its parent's frame (the Root bone)
    const parentInv = new THREE.Matrix4().copy(pelvis.parent.matrixWorld).invert();
    const box = new THREE.Box3().setFromObject(root);
    LIB.set(p.id, { template: root, rest, pelvisY, parentInv3: new THREE.Matrix3().setFromMatrix4(parentInv), height: box.max.y - box.min.y });
  });
}
export function userHeight(id) { return LIB.get(id)?.height || 1.75; }
// the look of one of these people (what randomLook gives a pedestrian, or the player after the "Who are you?" screen)
export function userLook(id) {
  const who = USER_PEOPLE.find(p => p.id === id) || USER_PEOPLE[0];
  return { user: who.id, name: who.name, female: who.female, build: 1, height: userHeight(who.id) / 1.75 };
}
export const portraitUrl = id => BASE + 'portraits/' + id + '.webp';

const D = new THREE.Quaternion(), T = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'XYZ'), V = new THREE.Vector3();
const lerp = THREE.MathUtils.lerp;

export class UserHumanRenderer {
  constructor(game) {
    this.g = game; this.scene = game.scene;
    this.pool = new Map(USER_PEOPLE.map(p => [p.id, []]));
    this.live = new Set();
  }
  get ready() { return LIB.size > 0; }
  alloc(look) {
    const lib = LIB.get(look.user); if (!lib) return null;
    let h = this.pool.get(look.user).pop();
    if (!h) {
      const obj = cloneSkinned(lib.template);
      const bones = {};
      let lod0 = null, lod1 = null;
      obj.traverse(o => {
        if (o.isBone && lib.rest[o.name]) bones[o.name] = o;
        if (o.isSkinnedMesh) {
          if (o.name.startsWith('lod1')) lod1 = o; else lod0 = o;
          o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.4); // fixed: no per-frame skinned bounds
          o.frustumCulled = true;
        }
      });
      h = { user: true, id: look.user, obj, bones, lod0, lod1, lib };
    }
    h.look = look; h.visible = true; h.released = false;
    this.scene.add(h.obj); h.obj.visible = false;
    this.live.add(h);
    return h;
  }
  release(h) {
    if (!h || h.released) return;
    h.released = true; this.live.delete(h);
    this.scene.remove(h.obj);
    this.pool.get(h.id).push(h);
  }
  hide(h) { if (h) h.obj.visible = false; }
  applyLook() {}
  commit() {}
  // Turn a bone by D (in the character's frame) on top of its rest pose.
  turn(h, name, x, y = 0, z = 0) {
    const b = h.bones[name], r = h.lib.rest[name]; if (!b) return;
    E.set(x, y, z, 'YXZ'); D.setFromEuler(E);
    T.copy(r.Wi).multiply(D).multiply(r.W);
    b.quaternion.copy(r.q0).multiply(T);
  }
  pose(h, p) {
    if (!h) return;
    const cam = this.g.camera.position;
    const dist = Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z);
    if (dist > CULL_FAR) { h.obj.visible = false; return; }
    const o = h.obj;
    o.visible = h.visible !== false;
    o.position.set(p.x, p.y, p.z); o.rotation.set(0, p.yaw || 0, 0);
    const fit = p.fit || 1; o.scale.setScalar(fit);
    const far = dist > LOD_FAR;
    h.lod0.visible = !far; if (h.lod1) h.lod1.visible = far;
    // far away and standing still: keep the last pose (saves the bone work)
    if (far && h.posed && (p.speed || 0) < 0.2 && p.stance === h.lastStance && !p.dead) return;
    h.posed = true; h.lastStance = p.stance;
    const lib = h.lib, k = lib.pelvisY / 0.93; // the built-in figure's hip height is 0.93
    const run = Math.min(1, Math.max(0, ((p.speed || 0) - 2) / 4));
    const moving = Math.min(1, (p.speed || 0) / 1.5);
    const ph = p.phase || 0, st = p.stance || 'stand';
    let hipY = 0.93, seated = false, lean = (p.lean || 0) + run * 0.16 * moving, bodyPitch = 0;
    let legL, legR, kneeL, kneeR, armL, armR, elbL, elbR, sprL = 0.06, sprR = -0.06, headP = 0, twist = 0, legSpread = 0;
    const ampLeg = (0.38 + run * 0.42) * moving, ampArm = (0.28 + run * 0.55) * moving;
    legL = Math.sin(ph) * ampLeg; legR = -legL;
    kneeL = Math.max(0, Math.sin(ph - 1.4)) * (0.55 + run * 0.9) * moving + 0.04; kneeR = Math.max(0, Math.sin(ph + Math.PI - 1.4)) * (0.55 + run * 0.9) * moving + 0.04;
    armL = -Math.sin(ph) * ampArm; armR = -armL;
    elbL = elbR = 0.18 + run * 0.95 * moving;
    hipY += Math.abs(Math.sin(ph)) * 0.03 * moving - run * 0.04 - (Math.abs(legL) * 0.05);
    if (st === 'crouch') {
      hipY = 0.6; lean += 0.35; legL += 0.9; legR += 0.9; kneeL += 1.5; kneeR += 1.5; armL = 0.5; armR = 0.5; elbL = elbR = 0.8;
    } else if (st === 'sit' || st === 'drive' || st === 'passenger') {
      const extra = (p.seatLean ?? -0.12) + 0.12;
      seated = true; hipY = p.seatY ?? 0.5; lean = -0.12 + extra; headP = -extra * 0.6;
      legL = legR = 1.5; kneeL = kneeR = 1.55; legSpread = 0.1;
      armL = armR = (st === 'drive' ? 1.0 : 0.25) - extra; elbL = elbR = st === 'drive' ? 0.75 : 1.25; sprL = st === 'drive' ? 0.18 : 0.1; sprR = -sprL;
    } else if (st === 'ride') {
      // a sport bike: tucked forward over the tank, hands down on the clip-ons, head up to see the road
      seated = true; hipY = p.seatY ?? 0.8; bodyPitch = 0.22; lean = 0.85; headP = -1.0; legL = legR = 1.05; kneeL = kneeR = 1.85; legSpread = 0.2;
      armL = armR = 1.3; elbL = elbR = 0.3; sprL = 0.16; sprR = -0.16;
    } else if (st === 'swim') {
      hipY = 0.2; bodyPitch = 1.35; legL = Math.sin(ph * 2) * 0.35; legR = -legL; kneeL = kneeR = 0.15;
      armL = Math.PI + Math.sin(ph) * 2.2; armR = Math.PI + Math.sin(ph + Math.PI) * 2.2; elbL = elbR = 0.3; headP = -1.0;
    } else if (st === 'handsup') {
      armL = armR = Math.PI - 0.2; elbL = elbR = 0.35; sprL = 0.35; sprR = -0.35;
    } else if (st === 'cower') {
      hipY = 0.5; lean = 0.75; headP = 0.4; legL = legR = 1.1; kneeL = kneeR = 2.0; armL = armR = 2.5; elbL = elbR = 2.1; sprL = 0.45; sprR = -0.45;
    } else if (st === 'down') {
      hipY = 0.2; bodyPitch = -1.25; legL = 0.2; legR = 0.5; kneeL = 0.3; kneeR = 0.9; armL = 0.9; armR = 0.5; elbL = 1.4; elbR = 0.4; headP = 0.8; sprL = 0.6;
    } else if (st === 'dance') {
      const b = Math.sin(ph * 2);
      hipY = 0.9 + b * 0.04; armL = 1.4 + b * 0.8; armR = 1.4 - b * 0.8; elbL = elbR = 1.2; legL = b * 0.25; legR = -b * 0.25; kneeL = kneeR = 0.3; twist = b * 0.3;
    }
    if (p.aim > 0 && st !== 'drive' && st !== 'swim') {
      const a = p.aim, pitch = p.aimPitch || 0, long = p.weapon === 'long';
      armR = lerp(armR, Math.PI / 2 + pitch, a); elbR = lerp(elbR, long ? 0.25 : 0.05, a); sprR = lerp(sprR, long ? -0.1 : 0.12, a);
      armL = lerp(armL, Math.PI / 2 + pitch + (long ? 0.15 : 0.05), a); elbL = lerp(elbL, long ? 0.9 : 0.45, a); sprL = lerp(sprL, long ? 0.55 : 0.6, a);
      twist = lerp(twist, long ? 0.35 : 0.1, a); headP = -pitch * 0.5;
    }
    if (p.swing) { armR = 1.2 + Math.sin(p.swing * Math.PI) * 1.2; elbR = 0.4; twist = Math.sin(p.swing * Math.PI) * -0.6; }
    if (p.dead) {
      const d = Math.min(1, p.dead);
      bodyPitch = lerp(bodyPitch, -Math.PI / 2 + 0.06, d); hipY = lerp(hipY, 0.16, d);
      armL = lerp(armL, 1.9, d); armR = lerp(armR, 0.5, d); sprL = lerp(sprL, 0.9, d); sprR = lerp(sprR, -0.7, d);
      legL = lerp(legL, 0.12, d); legR = lerp(legR, -0.15, d); kneeL = lerp(kneeL, 0.2, d); kneeR = lerp(kneeR, 0.1, d);
      elbL = elbR = lerp(elbL, 0.3, d); lean = lerp(lean, 0, d); headP = lerp(headP, -0.3, d); seated = false;
    }
    // pelvis height: standing stances scale with this body; seats are absolute (world height above the feet)
    const pelvisTarget = seated ? hipY / fit : hipY * k;
    const pel = h.bones.pelvis, r0 = lib.rest.pelvis;
    V.set(0, pelvisTarget - lib.pelvisY, 0).applyMatrix3(lib.parentInv3); // model-space offset into the Root bone's frame
    pel.position.copy(r0.p0).add(V);
    this.turn(h, 'pelvis', bodyPitch, twist * 0.3, 0);
    this.turn(h, 'spine_01', lean * 0.35, twist * 0.25, 0);
    this.turn(h, 'spine_02', lean * 0.35, twist * 0.25, 0);
    this.turn(h, 'spine_03', lean * 0.3, twist * 0.2, 0);
    this.turn(h, 'neck_01', (headP - lean * 0.5) * 0.4, 0, 0);
    this.turn(h, 'head', (headP - lean * 0.5) * 0.6, 0, 0);
    // arms: forward swing about -x, out to the side about z (left +, right -), elbow bend forward
    this.turn(h, 'upperarm_l', -armL, 0, sprL);
    this.turn(h, 'upperarm_r', -armR, 0, sprR);
    this.turn(h, 'lowerarm_l', -elbL, 0, 0);
    this.turn(h, 'lowerarm_r', -elbR, 0, 0);
    // legs: forward swing about -x, knees bend back, feet stay level
    this.turn(h, 'thigh_l', -legL, 0, legSpread);
    this.turn(h, 'thigh_r', -legR, 0, -legSpread);
    this.turn(h, 'calf_l', kneeL, 0, 0);
    this.turn(h, 'calf_r', kneeR, 0, 0);
    this.turn(h, 'foot_l', seated ? 0.1 : (legL - kneeL) * 0.75 * (1 - (p.dead ? 1 : 0)), 0, 0);
    this.turn(h, 'foot_r', seated ? 0.1 : (legR - kneeR) * 0.75 * (1 - (p.dead ? 1 : 0)), 0, 0);
  }
}

// The renderer the game talks to: the developer's characters (look.user) go to the skinned renderer, everyone else
// (the leads, police, story characters) stays on the instanced figures.
export class HumanFacade {
  constructor(inst, user) { this.inst = inst; this.user = user; }
  get meshes() { return this.inst.meshes; }
  // Every person is drawn as one of the developer's characters: a look made for the built-in figure (police, story
  // characters, the leads) is given a Blender person picked from its colors, so the same character always gets the
  // same person. Animals (a dog, a rooster: small looks) keep the built-in figure.
  alloc(look) {
    if (!this.user.ready || !look) return this.inst.alloc(look);
    if (look.user) return this.user.alloc(look);
    if ((look.height ?? 1) < 0.8) return this.inst.alloc(look);
    const key = [look.skin, look.shirt, look.jacket, look.pants, look.hair, look.hairStyle, look.female].join('|');
    let h = 2166136261; for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
    const pool = USER_PEOPLE.filter(p => look.female === undefined || !!p.female === !!look.female);
    const who = (pool.length ? pool : USER_PEOPLE)[(h >>> 0) % (pool.length || USER_PEOPLE.length)];
    return this.user.alloc(userLook(who.id));
  }
  release(h) { if (h?.user) this.user.release(h); else this.inst.release(h); }
  hide(h) { if (h?.user) this.user.hide(h); else this.inst.hide(h); }
  pose(h, p) { if (h?.user) this.user.pose(h, p); else this.inst.pose(h, p); }
  applyLook(h) { if (h && !h.user) this.inst.applyLook(h); }
  commit() { this.inst.commit(); }
}
