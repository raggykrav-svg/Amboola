// CombatBrain (doc 6.7): cover-lite, relocation, a suppression idea and "do not all rush the same door".
// Used by police on foot, Palladium Ward, street crews and mission hostiles. Discipline differs by faction.
import * as THREE from 'three';
import { clamp, wrapAngle } from '../core/math.js';

const D = new THREE.Vector3(), O = new THREE.Vector3();
const STYLE = {
  police: { accuracy: 0.75, react: 0.7, keep: [10, 24], burst: 3, brave: 0.7 },
  palladium: { accuracy: 0.9, react: 0.5, keep: [12, 28], burst: 4, brave: 0.85 },
  crew: { accuracy: 0.55, react: 0.9, keep: [6, 18], burst: 5, brave: 1.0 },
  hostile: { accuracy: 0.6, react: 0.8, keep: [8, 20], burst: 4, brave: 0.8 },
};

export class CombatBrain {
  constructor(game, c, style = 'hostile') {
    this.g = game; this.c = c; this.s = STYLE[style] || STYLE.hostile;
    this.target = null; this.seeT = 0; this.reactT = 0; this.strafe = Math.random() < 0.5 ? 1 : -1; this.strafeT = 0;
    this.burst = 0; this.lastSeenPos = null; this.offset = Math.random() * Math.PI * 2;
    this.lastHurt = -99;
  }
  canSee(target) {
    const c = this.c, W = this.g.world;
    O.set(c.pos.x, c.pos.y + 1.55, c.pos.z);
    D.set(target.pos.x - O.x, target.pos.y + 1.3 - O.y, target.pos.z - O.z);
    const d = D.length(); if (d > 110) return false;
    if (this.g.world.night > 0.6 && d > 45 && !target.vehicle?.lightsOn) return false;
    D.normalize();
    const hit = W.colliders.raycast(O.x, O.y, O.z, D.x, D.y, D.z, d - 0.5, k => k.tag !== 'tree' && k.tag !== 'pole');
    if (hit) return false;
    if (this.g.combat.smokeBlocks(c.pos.x, c.pos.z, target.pos.x, target.pos.z)) return false;
    return true;
  }
  // Writes c.intent; fires through game.combat. Returns true while engaged.
  update(dt, target, { shoot = true } = {}) {
    const c = this.c, I = c.intent, g = this.g;
    I.mx = I.mz = 0; I.speed = 0; I.aim = false; I.faceYaw = null; I.crouch = false;
    if (!target || !target.alive) return false;
    if (c.stun > 0) { I.cower = true; return true; }
    I.cower = false;
    const tgtPos = target.vehicle ? target.vehicle.pos : target.pos;
    const sees = this.canSee(target);
    if (sees) { this.seeT += dt; this.lastSeenPos = tgtPos.clone(); } else this.seeT = 0;
    const goal = sees ? tgtPos : this.lastSeenPos;
    if (!goal) return false;
    const dx = goal.x - c.pos.x, dz = goal.z - c.pos.z, d = Math.hypot(dx, dz);
    const [near, far] = this.s.keep;
    // move: close in, keep a band, or flank around the target
    let mx = 0, mz = 0;
    if (d > far || !sees) { mx = dx / d; mz = dz / d; }
    else if (d < near * 0.6) { mx = -dx / d; mz = -dz / d; }
    this.strafeT -= dt;
    if (this.strafeT <= 0) { this.strafeT = 1.5 + Math.random() * 2.5; this.strafe = -this.strafe; }
    if (sees) { mx += (-dz / d) * this.strafe * 0.7; mz += (dx / d) * this.strafe * 0.7; }
    // spread out: bias around the target by our offset angle
    mx += Math.cos(this.offset) * 0.25; mz += Math.sin(this.offset) * 0.25;
    if (g.simTime - c.lastHurt < 1.2) { mx += (-dz / d) * this.strafe * 1.2; mz += (dx / d) * this.strafe * 1.2; }
    I.mx = mx; I.mz = mz;
    I.speed = d > far ? 5.6 : 2.6;
    I.sprint = d > far * 1.4;
    if (!sees || !shoot) return true;
    I.aim = true; I.faceYaw = Math.atan2(dx, dz);
    c.aimPitch = Math.atan2((tgtPos.y + 1.1) - (c.pos.y + 1.4), d);
    this.reactT += dt;
    const w = c.arsenal.weapon;
    if (w.mode === 'melee') { if (d < 1.6 && c.arsenal.canFire()) g.combat.fire(c, c.pos, null); else { I.mx = dx; I.mz = dz; I.speed = 5.5; } return true; }
    if (this.reactT < this.s.react || Math.abs(wrapAngle(c.yaw - I.faceYaw)) > 0.3) return true;
    if (c.arsenal.reloadT > 0) return true;
    if (c.arsenal.entry.mag <= 0) { c.arsenal.startReload(); return true; }
    if (!c.arsenal.canFire()) return true;
    if (this.burst <= 0) { if (Math.random() < dt * 1.6) this.burst = 1 + Math.floor(Math.random() * this.s.burst); else return true; }
    this.burst--;
    O.set(c.pos.x + Math.sin(c.yaw) * 0.4, c.pos.y + 1.42, c.pos.z + Math.cos(c.yaw) * 0.4);
    const lead = target.vehicle ? target.vehicle.vel : target.vel;
    D.set(tgtPos.x + (lead?.x || 0) * 0.15 - O.x, tgtPos.y + (target.vehicle ? 0.8 : 1.15) - O.y, tgtPos.z + (lead?.z || 0) * 0.15 - O.z).normalize();
    const diff = g.config.get('combatDifficulty');
    const acc = this.s.accuracy * (diff === 'story' ? 0.55 : diff === 'hard' ? 1.2 : 0.85) * clamp(1.2 - d / 70, 0.35, 1.1);
    const miss = (1 - acc) * 0.18;
    D.x += (Math.random() - 0.5) * miss; D.y += (Math.random() - 0.5) * miss * 0.6; D.z += (Math.random() - 0.5) * miss; D.normalize();
    g.combat.fire(c, O, D, { muzzle: O, spreadMul: 1.2 });
    return true;
  }
}
