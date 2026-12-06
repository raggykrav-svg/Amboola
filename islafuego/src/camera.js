// The camera: an orbit camera behind the ranger on foot, chase / far / driver views in vehicles, scripted shots for
// cutscenes, and a free camera for photo mode. It never goes under the ground or the water.
import * as THREE from 'three';
import { clamp, lerp, damp, dampAngle, wrapAngle, angleDiff } from './util.js';

const V = new THREE.Vector3(), V2 = new THREE.Vector3(), Q = new THREE.Quaternion();

export class CameraRig {
  constructor(game) {
    this.game = game;
    this.cam = game.camera;
    this.yaw = 0; this.pitch = 0.28; this.dist = 6;
    this.mode = 'foot';
    this.carView = 0;
    this.lookYaw = 0; this.lookPitch = 0; this.idleLook = 9;
    this.chaseYaw = 0;
    this.shakeA = 0;
    this.fov = 62;
    this.pos = new THREE.Vector3(); this.tgt = new THREE.Vector3();
    this.smoothTgt = new THREE.Vector3();
    this.cine = null;
    this.photo = { yaw: 0, pitch: 0, fov: 50 };
  }
  shake(a) { this.shakeA = Math.min(1.2, Math.max(this.shakeA, a)); }
  snap() { this.snapNext = true; }

  // scripted shot: move from 'from' to 'to' while looking at 'look' (all [x,y,z]) over dur seconds
  shot(from, to, look, dur = 4, look2 = null) { this.cine = { from, to, look, look2: look2 || look, dur, t: 0 }; }

  update(dt, input) {
    const g = this.game, cam = this.cam, W = g.world;
    let fovT = 62;
    if (this.cine) {
      const c = this.cine; c.t += dt;
      const k = clamp(c.t / c.dur, 0, 1), e = k * k * (3 - 2 * k);
      cam.position.set(lerp(c.from[0], c.to[0], e), lerp(c.from[1], c.to[1], e), lerp(c.from[2], c.to[2], e));
      cam.lookAt(lerp(c.look[0], c.look2[0], e), lerp(c.look[1], c.look2[1], e), lerp(c.look[2], c.look2[2], e));
      fovT = c.fov || 55;
      this.fov = damp(this.fov, fovT, 4, dt); cam.fov = this.fov; cam.updateProjectionMatrix();
      return;
    }
    const P = g.player, veh = P.vehicle;
    const look = input ? input.look : { x: 0, y: 0 };
    const manual = Math.abs(look.x) + Math.abs(look.y) > 1e-4;
    if (manual) this.idleLook = 0; else this.idleLook += dt;
    if (input && input.zoom) this.dist = clamp(this.dist + input.zoom * 0.8, 3, 14);
    if (input && (input.pressed('zoomIn'))) this.dist = clamp(this.dist - 1, 3, 14);
    if (input && (input.pressed('zoomOut'))) this.dist = clamp(this.dist + 1, 3, 14);

    if (this.mode === 'photo') {
      const ph = this.photo;
      ph.yaw -= look.x * (ph.fov / 60); ph.pitch = clamp(ph.pitch + look.y * (ph.fov / 60), -1.3, 1.3);
      if (input && input.zoom) ph.fov = clamp(ph.fov + input.zoom * 4, 12, 75);
      const eye = veh ? V.copy(veh.p).add(V2.set(0, veh.spec.type === 'orb' ? 3.2 : 2.6, 0)) : V.copy(P.p).add(V2.set(0, 1.65, 0));
      cam.position.copy(eye);
      const cp = Math.cos(ph.pitch);
      cam.lookAt(eye.x + Math.sin(ph.yaw) * cp, eye.y - Math.sin(ph.pitch), eye.z + Math.cos(ph.yaw) * cp);
      this.fov = ph.fov; cam.fov = ph.fov; cam.updateProjectionMatrix();
      return;
    }

    if (veh) {
      const vf = Math.sin(veh.yaw) * veh.v.x + Math.cos(veh.yaw) * veh.v.z;
      const spd = Math.hypot(veh.v.x, veh.v.z);
      // follow the heading; when sliding fast, lean toward where the car is going
      let want = veh.yaw;
      if (spd > 6 && vf > 0) want = veh.yaw + clamp(angleDiff(veh.yaw, Math.atan2(veh.v.x, veh.v.z)), -0.5, 0.5) * 0.6;
      if (this.snapNext) { this.chaseYaw = want; }
      this.chaseYaw = dampAngle(this.chaseYaw, want, veh.contacts ? 4 : 1.5, dt);
      // look around with the mouse / right stick, then drift back behind the car
      this.lookYaw = wrapAngle(this.lookYaw - look.x);
      this.lookPitch = clamp(this.lookPitch + look.y, -0.35, 0.9);
      if (this.idleLook > 1.2) { this.lookYaw = dampAngle(this.lookYaw, 0, 2.5, dt); this.lookPitch = damp(this.lookPitch, 0, 2.5, dt); }
      this.yaw = wrapAngle(this.chaseYaw + this.lookYaw);
      const view = this.carView;
      if (view === 2) {
        // driver's eyes
        const seat = veh.seats[0];
        seat.getWorldPosition(V);
        veh.root.getWorldQuaternion(Q);
        V2.set(0, veh.spec.type === 'orb' ? 0.55 : 0.62, 0.25).applyQuaternion(Q);
        cam.position.copy(V).add(V2);
        V2.set(Math.sin(this.lookYaw) * 10, -0.6 - this.lookPitch * 6, Math.cos(this.lookYaw) * 10).applyQuaternion(Q);
        cam.lookAt(cam.position.x + V2.x, cam.position.y + V2.y, cam.position.z + V2.z);
        fovT = 72 + clamp(spd / 35, 0, 1) * 10;
      } else {
        const o = veh.camOffset, s = view === 1 ? 1.65 : 1;
        const back = -o.z * s, up = o.y * s * (1 + this.lookPitch * 0.9);
        const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
        const tx = veh.p.x, ty = veh.p.y + (veh.spec.type === 'orb' ? 1.6 : 1.3), tz = veh.p.z;
        this.tgt.set(tx + sy * 3, ty, tz + cy * 3);
        V.set(tx - sy * back, veh.p.y + up, tz - cy * back);
        if (this.snapNext) this.pos.copy(V);
        // a little lag in height for jumps
        this.pos.x = V.x; this.pos.z = V.z;
        this.pos.y = damp(this.pos.y, V.y, 6, dt);
        this.keepClear(this.tgt, this.pos, 0.6);
        cam.position.copy(this.pos);
        cam.lookAt(this.tgt);
        fovT = 64 + clamp(spd / 35, 0, 1) * 14 + (veh.ctl.boost && spd > 10 ? 6 : 0);
      }
    } else {
      // on foot
      this.yaw = wrapAngle(this.yaw - look.x);
      this.pitch = clamp(this.pitch + look.y, -0.45, 1.25);
      if (this.idleLook > 1.6 && P.speed > 2 && P.state !== 'tumble') {
        const d = angleDiff(this.yaw, P.yaw);
        if (Math.abs(d) < 2.2) this.yaw = dampAngle(this.yaw, P.yaw, 0.9, dt);
      }
      const tx = P.p.x, ty = P.p.y + (P.state === 'swim' ? 1.1 : 1.55), tz = P.p.z;
      if (this.snapNext) this.smoothTgt.set(tx, ty, tz);
      this.smoothTgt.x = tx; this.smoothTgt.z = tz;
      this.smoothTgt.y = damp(this.smoothTgt.y, ty, 12, dt);
      const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
      const d = this.dist;
      V.set(tx - Math.sin(this.yaw) * cp * d, this.smoothTgt.y + sp * d, tz - Math.cos(this.yaw) * cp * d);
      this.tgt.copy(this.smoothTgt);
      this.pos.copy(V);
      this.keepClear(this.tgt, this.pos, 0.35);
      cam.position.copy(this.pos);
      cam.lookAt(this.tgt);
      fovT = 62 + (P.speed > 6 ? 4 : 0);
    }
    this.snapNext = false;
    // shake
    if (this.shakeA > 0.001) {
      const a = this.shakeA * this.shakeA, t = g.t * 40;
      cam.rotateX(Math.sin(t * 1.3) * a * 0.03); cam.rotateY(Math.sin(t * 1.7 + 1) * a * 0.03);
      cam.position.y += Math.sin(t * 2.1) * a * 0.15;
      this.shakeA = Math.max(0, this.shakeA - dt * 1.6);
    }
    this.fov = damp(this.fov, fovT * (g.glitch?.fovMul || 1), 3, dt);
    if (Math.abs(cam.fov - this.fov) > 0.01) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
  }

  // keep the camera out of hills, water and buildings between it and the target
  keepClear(t, p, margin) {
    const W = this.game.world;
    // terrain between target and camera
    let k = 1;
    for (let i = 1; i <= 6; i++) {
      const f = i / 6;
      const x = lerp(t.x, p.x, f), y = lerp(t.y, p.y, f), z = lerp(t.z, p.z, f);
      if (y < W.terrainH(x, z) + 0.25) { k = Math.max(0.15, (i - 1) / 6 + 0.04); break; }
    }
    if (k < 1) { p.x = lerp(t.x, p.x, k); p.y = lerp(t.y, p.y, k); p.z = lerp(t.z, p.z, k); }
    const g = W.groundAt(p.x, p.z, p.y + 1);
    if (p.y < g.y + margin) p.y = g.y + margin;
    const w = W.waterAt(p.x, p.z);
    if (p.y < w + 0.35) p.y = w + 0.35;
    const c = W.collide(p.x, p.z, 0.35, p.y - 0.3, p.y + 0.3, this._c || (this._c = {}));
    if (c.hit) { p.x += c.x; p.z += c.z; }
  }
}
