// CameraRig (doc 6.2): over-the-shoulder on foot with a collision-aware boom, polite recentering, aim zoom and
// shoulder swap; a chase camera for vehicles with hood, bumper and cabin options and a look-back; cutscene shots.
import * as THREE from 'three';
import { clamp, lerp, damp, dampAngle, wrapAngle } from '../core/math.js';

const V = new THREE.Vector3(), V2 = new THREE.Vector3();

export class CameraRig {
  constructor(game) {
    this.g = game; this.cam = game.camera;
    this.yaw = 0; this.pitch = -0.12;
    this.dist = 3.7; this.shoulder = 1; this.shoulderBlend = 1;
    this.aimBlend = 0;
    this.lastLook = 0;
    this.vehicleMode = 0; // 0 chase, 1 far chase, 2 hood, 3 bumper, 4 cabin
    this.vYawOff = 0; this.vPitchOff = 0;
    this.shake = 0; this.shot = null;
    this.pos = new THREE.Vector3(); this.look = new THREE.Vector3();
    this.fov = game.config.get('fovFoot');
    this.chaseYaw = 0;
  }
  addShake(a) { this.shake = Math.min(1.5, this.shake + a * this.g.config.get('cameraShake')); }
  // A scripted shot: { pos: [x,y,z], at: [x,y,z], dur, fov } — cancellable by missions; look control returns after.
  setShot(s) { this.shot = s ? { ...s, t: 0 } : null; }

  update(dt, target) {
    const I = this.g.input;
    if (Math.abs(I.look.x) + Math.abs(I.look.y) > 0.0001) this.lastLook = this.g.simTime;
    if (this.shot) {
      this.shot.t += dt;
      const s = this.shot;
      const k = s.move ? clamp(s.t / s.dur, 0, 1) : 1;
      const from = s.from || s.pos;
      this.pos.set(lerp(from[0], s.pos[0], k), lerp(from[1], s.pos[1], k), lerp(from[2], s.pos[2], k));
      this.look.set(...s.at);
      this.fov = damp(this.fov, s.fov || 50, 4, dt);
      if (s.dur && s.t > s.dur && !s.hold) this.shot = null;
      return this.apply(dt);
    }
    if (target.vehicle) this.updateVehicle(dt, target);
    else this.updateFoot(dt, target);
    return this.apply(dt);
  }
  updateFoot(dt, t) {
    const I = this.g.input, cfg = this.g.config;
    const aiming = t.aiming;
    this.aimBlend = damp(this.aimBlend, aiming ? 1 : 0, 12, dt);
    const sens = aiming ? 0.55 / Math.max(1, t.zoom || 1) : 1;
    this.yaw -= I.look.x * sens; this.pitch = clamp(this.pitch - I.look.y * sens, -1.2, 0.95);
    if (I.pressed('shoulder')) this.shoulder = -this.shoulder;
    this.shoulderBlend = damp(this.shoulderBlend, this.shoulder, 10, dt);
    // polite recenter: behind the character when moving and the stick/mouse has been idle a while
    if (!aiming && t.moving && this.g.simTime - this.lastLook > 2.2) {
      this.yaw = dampAngle(this.yaw, t.yaw + Math.PI, 0.9, dt);
      this.pitch = damp(this.pitch, -0.1, 0.8, dt);
    }
    const baseDist = t.swimming ? 4.5 : t.crouch ? 3.0 : 3.7;
    const dist = lerp(baseDist, 1.55 / Math.sqrt(t.zoom || 1), this.aimBlend);
    const side = lerp(0.42, 0.58, this.aimBlend) * this.shoulderBlend;
    const headY = t.crouch ? 1.15 : t.swimming ? 0.5 : 1.58;
    const pivot = V.set(t.x, t.y + headY, t.z);
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    // camera looks along -dir; boom goes backwards along dir
    const dir = V2.set(sy * cp, -sp, cy * cp); // from pivot to camera
    const rightX = cy, rightZ = -sy;
    pivot.x += rightX * side; pivot.z += rightZ * side; pivot.y += lerp(0.12, 0.08, this.aimBlend);
    const want = this.boom(pivot, dir, dist, dt);
    this.pos.copy(pivot).addScaledVector(dir, want);
    this.look.copy(pivot).addScaledVector(dir, -10);
    this.fov = damp(this.fov, lerp(cfg.get('fovFoot'), cfg.get('fovFoot') / (t.zoom || 1.3), this.aimBlend), 10, dt);
    this.cameraYaw = this.yaw;
  }
  // Shorten the boom so the camera does not enter walls or the ground.
  boom(pivot, dir, dist, dt) {
    const W = this.g.world;
    let d = dist;
    const hit = W.colliders.raycast(pivot.x, pivot.y, pivot.z, dir.x, dir.y, dir.z, dist + 0.3, c => c.tag !== 'tree' && c.tag !== 'pole');
    if (hit) d = Math.min(d, Math.max(0.35, hit.t - 0.3));
    for (let k = 1; k <= 6; k++) {
      const s = (d * k) / 6, x = pivot.x + dir.x * s, z = pivot.z + dir.z * s, y = pivot.y + dir.y * s;
      const g = W.groundAt(x, z, y + 2).y;
      if (y < g + 0.35) { d = Math.max(0.4, s - d / 6); break; }
    }
    this.boomD = this.boomD === undefined ? d : (d < this.boomD ? d : damp(this.boomD, d, 4, Math.min(dt ?? 1 / 60, 0.25)));
    return this.boomD;
  }
  updateVehicle(dt, t) {
    const I = this.g.input, cfg = this.g.config, v = t.vehicle;
    if (I.pressed('camera')) this.vehicleMode = (this.vehicleMode + 1) % 5;
    const spec = v.spec;
    const len = v.dims.len, h = v.dims.h;
    const kind = spec.kind;
    // free look with decay back to the chase angle
    this.vYawOff -= I.look.x; this.vPitchOff = clamp(this.vPitchOff - I.look.y, -0.6, 0.9);
    if (this.g.simTime - this.lastLook > 1.4) { this.vYawOff = dampAngle(this.vYawOff, 0, 2.2, dt); this.vPitchOff = damp(this.vPitchOff, 0, 2.2, dt); }
    const lookBack = I.down('lookBack');
    // the chase heading follows the velocity when moving forward, the nose otherwise
    const vel = v.vel, sp = Math.hypot(vel.x, vel.z);
    const velYaw = sp > 3 && v.speedSigned > 0 ? Math.atan2(vel.x, vel.z) : v.yaw;
    this.chaseYaw = dampAngle(this.chaseYaw, velYaw, kind === 'heli' ? 1.5 : 3.2, dt);
    let yaw = this.chaseYaw + this.vYawOff + (lookBack ? Math.PI : 0);
    const mode = kind === 'heli' || kind === 'plane' ? Math.min(this.vehicleMode, 1) : this.vehicleMode;
    const vp = V.set(t.x, t.y, t.z);
    if (mode >= 2 && !lookBack) {
      // hood, bumper, cabin
      const fwdX = Math.sin(v.yaw), fwdZ = Math.cos(v.yaw);
      const o = mode === 2 ? [0, h * 0.95, len * 0.12] : mode === 3 ? [0, 0.7, len * 0.52] : [-0.35, h * 0.78, -len * 0.05];
      const rx = Math.cos(v.yaw), rz = -Math.sin(v.yaw);
      this.pos.set(vp.x + fwdX * o[2] + rx * o[0], vp.y + o[1] + (v.pitchVis || 0) * o[2], vp.z + fwdZ * o[2] + rz * o[0]);
      const ly = v.yaw + this.vYawOff;
      this.look.set(this.pos.x + Math.sin(ly) * 20, this.pos.y - 0.6 + this.vPitchOff * 10, this.pos.z + Math.cos(ly) * 20);
      this.fov = damp(this.fov, cfg.get('fovCar') + 4, 6, dt);
      this.cameraYaw = ly + Math.PI;
      return;
    }
    const far = mode === 1 ? 1.35 : 1;
    let dist = (len * 1.25 + 3.2 + Math.min(sp, 50) * 0.05) * far;
    let up = h * 0.9 + 1.2;
    if (kind === 'boat') { dist += 2; up += 1.2; }
    if (kind === 'heli') { dist = 14 * far; up = 4; }
    if (kind === 'plane') { dist = 18 * far; up = 4; }
    if (kind === 'moto' || kind === 'bicycle') { dist = 4.6 * far; up = 1.7; }
    const pitch = 0.16 + this.vPitchOff;
    const dir = V2.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    const pivot = vp.clone(); pivot.y += up * 0.6;
    const d = this.boom(pivot, dir, dist, dt);
    this.pos.copy(pivot).addScaledVector(dir, d);
    this.pos.y += up * 0.35;
    this.look.copy(vp); this.look.y += h * 0.7;
    this.look.x += Math.sin(yaw) * 4; this.look.z += Math.cos(yaw) * 4;
    const base = cfg.get('fovCar');
    this.fov = damp(this.fov, base + clamp((sp - 15) * 0.35, 0, 14) * (cfg.get('motionBlur') ? 1.2 : 1), 4, dt);
    this.cameraYaw = yaw + Math.PI;
  }
  apply(dt) {
    const cam = this.cam;
    cam.position.copy(this.pos);
    if (this.shake > 0.001) {
      const s = this.shake * 0.12;
      cam.position.x += (Math.random() - 0.5) * s; cam.position.y += (Math.random() - 0.5) * s; cam.position.z += (Math.random() - 0.5) * s;
      this.shake = Math.max(0, this.shake - dt * 2.5);
    }
    cam.lookAt(this.look);
    if (Math.abs(cam.fov - this.fov) > 0.01) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
  }
  // Aim ray from the camera through the screen center: origin + direction.
  aimRay(out = { o: new THREE.Vector3(), d: new THREE.Vector3() }) {
    out.o.copy(this.cam.position);
    this.cam.getWorldDirection(out.d);
    return out;
  }
}
