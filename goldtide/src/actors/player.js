// PlayerController: turns input into the active lead's intent; vehicles, weapons, switching between Camila and Wade.
import * as THREE from 'three';
import { Character } from './character.js';
import { LEADS, PLAYER } from '../../data/tunables/player.js';
import { clamp, wrapAngle, lerp } from '../core/math.js';
import { t } from '../core/i18n.js';
import { WPN } from '../combat/weapons.js';
import { userLook } from './user_humans.js';

const AIM = { o: new THREE.Vector3(), d: new THREE.Vector3() }, V = new THREE.Vector3(), MUZ = new THREE.Vector3();

export class PlayerController {
  constructor(game) {
    this.g = game;
    this.leads = {};
    this.sprintToggled = false; this.walkToggled = false;
    this.enterT = 0; this.pendingEnter = null;
    game.events.on('char:forceExit', c => { if (c.vehicle) this.exitVehicle(c, true); });
    game.events.on('vehicle:eject', ({ v, speed }) => { for (const c of [v.driver, ...v.passengers]) if (c) { this.exitVehicle(c, true); c.knockT = 1.5; c.hurt(speed * 2.5, 'fall'); } });
  }
  spawnLeads(camiPos, wadePos) {
    for (const [id, pos] of [['cami', camiPos], ['wade', wadePos]]) {
      const L = LEADS[id];
      const c = new Character(this.g, { id, kind: 'lead', name: L.short, faction: 'player', look: { ...L.look }, lead: L, x: pos.x, z: pos.z, yaw: pos.yaw || 0, named: true });
      c.isPlayerSide = true; c.baseLook = c.look;
      this.leads[id] = c;
    }
  }
  setActive(id) {
    const prev = this.char;
    this.char = this.leads[id];
    for (const c of Object.values(this.leads)) c.isPlayer = c === this.char;
    this.refreshLooks();
    if (prev && prev !== this.char) this.g.events.emit('player:switched', { from: prev, to: this.char });
    this.g.cameraRig.yaw = wrapAngle(this.char.yaw + Math.PI);
  }
  // The person picked on the "Who are you?" screen is whoever the player controls; the other lead (the partner)
  // keeps their own look.
  choose(id) { this.chosen = id || null; this.refreshLooks(); }
  refreshLooks() {
    for (const c of Object.values(this.leads)) {
      const want = this.chosen && c === this.char ? userLook(this.chosen) : c.baseLook;
      if (want && (c.look?.user || null) !== (want.user || null)) c.setLook(want);
    }
  }
  get other() { return Object.values(this.leads).find(c => c !== this.char); }
  // ------------------------------------------------------------------ per tick
  update(dt) {
    const g = this.g, c = this.char, I = g.input;
    if (!c) return;
    const I2 = c.intent;
    I2.mx = 0; I2.mz = 0; I2.jump = false; I2.speed = 0; I2.aim = false; I2.faceYaw = null; I2.sprint = false; I2.handsUp = false;
    const blocked = g.uiBlock || g.cutscene || !c.alive || c.downed;
    if (c.script && !c.vehicle) { Object.assign(I2, c.script); return; } // a cutscene walks the lead (story-job arrivals)
    if (blocked) { if (c.vehicle) Object.assign(c.vehicle.ctl, { throttle: 0, brake: c.vehicle.speed > 1 ? 0.6 : 0, steer: 0, handbrake: false, up: 0, down: 0 }); return; }
    if (c.vehicle) return this.driveUpdate(dt, c);
    // movement relative to the camera
    const cy = g.cameraRig.cameraYaw ?? g.cameraRig.yaw;
    const fx = -Math.sin(cy), fz = -Math.cos(cy), rx = Math.cos(cy), rz = -Math.sin(cy);
    I2.mx = fx * I.move.y + rx * I.move.x; I2.mz = fz * I.move.y + rz * I.move.x;
    const mag = Math.hypot(I.move.x, I.move.y);
    if (g.config.get('sprintToggle')) { if (I.pressed('sprint')) this.sprintToggled = !this.sprintToggled; if (mag < 0.1) this.sprintToggled = false; }
    else this.sprintToggled = I.down('sprint');
    if (I.pressed('walk')) this.walkToggled = !this.walkToggled;
    if (I.pressed('crouch')) c.crouchToggle = !c.crouchToggle;
    I2.crouch = !!c.crouchToggle;
    if (this.sprintToggled && I2.crouch) c.crouchToggle = I2.crouch = false;
    I2.sprint = this.sprintToggled;
    I2.speed = mag * (this.walkToggled ? PLAYER.walk : this.sprintToggled ? PLAYER.sprint : (mag < 0.55 && g.input.lastDevice === 'pad' ? PLAYER.walk : PLAYER.jog));
    I2.jump = I.pressed('jump');
    I2.handsUp = I.down('horn') && mag < 0.1 && g.wanted?.level > 0;
    // weapons
    const ars = c.arsenal;
    if (I.pressed('nextWeapon')) ars.cycle(1);
    if (I.pressed('prevWeapon')) ars.cycle(-1);
    for (let k = 1; k <= 6; k++) if (I.pressed('slot' + k) && !g.dialogueOpen) { const id = ars.slot[['melee', 'sidearm', 'primary', 'heavy', 'thrown', 'tool'][k - 1]]; if (id) ars.select(id); }
    if (I.pressed('reload')) ars.startReload();
    const w = ars.weapon;
    const aiming = I.down('aim') && !c.swimming;
    I2.aim = aiming;
    c.holster = aiming ? false : undefined;
    if (aiming || I.down('fire')) I2.faceYaw = wrapAngle(cy + Math.PI);
    c.aimPitch = clamp(g.cameraRig.pitch, -1.1, 1.1);
    if (I.pressed('throw')) {
      const th = ars.slot.thrown;
      if (th) { const prev = ars.current; ars.select(th); this.shoot(c, true); if (ars.has(prev)) ars.select(prev); }
    }
    const auto = w.mode === 'auto';
    if (!c.swimming && (auto ? I.down('fire') : I.pressed('fire'))) this.shoot(c);
    // vehicles: enter / steal
    if (I.pressed('enterExit')) this.tryEnter(c, I.heldFor('enterExit') > 0.3);
    if (I.pressed('switchChar')) this.g.events.emit('player:requestSwitch');
  }
  shoot(c, throwing = false) {
    const g = this.g, w = c.arsenal.weapon;
    if (w.missionOnly && !g.missions?.allowsSetpiece) return;
    if (g.safeZone?.(c.pos.x, c.pos.z) && w.mode !== 'melee' && !throwing) { g.hud?.toast(t('toast.safezone')); return; }
    g.cameraRig.aimRay(AIM);
    // where the camera ray hits, then fire from the character's hand toward that point
    const far = g.combat.raycast(AIM.o.clone().addScaledVector(AIM.d, 1.0), AIM.d, 300, c);
    const target = far ? far.point : V.copy(AIM.o).addScaledVector(AIM.d, 300);
    MUZ.set(c.pos.x + Math.cos(c.yaw) * 0.22 + Math.sin(c.yaw) * 0.4, c.pos.y + (c.stance === 'crouch' ? 1.0 : 1.42), c.pos.z - Math.sin(c.yaw) * 0.22 + Math.cos(c.yaw) * 0.4);
    const d = target.clone().sub(MUZ).normalize();
    if (w.mode === 'melee') { c.swingT = 0.35; }
    // aim assist (setting): nudge toward the nearest hostile near the reticle
    const assist = g.config.get('aimAssist');
    if (assist !== 'off' && w.mode !== 'melee' && !throwing) {
      const cone = { casual: 0.06, standard: 0.04, strong: 0.09 }[assist];
      let best = null, bd = cone;
      for (const a of g.actors.near(c.pos.x, c.pos.z, 80)) {
        if (!a.alive || a === c || a.isPlayerSide || !(a.hostile || a.faction === 'police' && g.wanted?.level > 1)) continue;
        V.set(a.pos.x, a.pos.y + 1.2, a.pos.z).sub(MUZ); const dist = V.length(); V.normalize();
        const ang = Math.acos(clamp(V.dot(d), -1, 1));
        if (ang < bd && dist < 80) { bd = ang; best = V.clone(); }
      }
      if (best) d.lerp(best, assist === 'strong' ? 0.8 : 0.5).normalize();
    }
    g.combat.fire(c, MUZ, d, { muzzle: MUZ });
  }
  tryEnter(c, passenger) {
    const g = this.g;
    let best = null, bd = PLAYER.vehicleEnterRange;
    for (const v of g.vehicles.nearby(c.pos.x, c.pos.z, 6)) {
      if (v.destroyed || v.kind === 'none') continue;
      const d = Math.hypot(v.pos.x - c.pos.x, v.pos.z - c.pos.z) - v.dims.wid * 0.3;
      if (d < bd && Math.abs(v.pos.y - c.pos.y) < 2.5) { bd = d; best = v; }
    }
    if (!best) return;
    const v = best;
    const partnerDriving = v.driver && v.driver.isPlayerSide;
    const seat = passenger || partnerDriving ? this.freeSeat(v) : 0;
    if (seat < 0) return;
    if (seat === 0 && v.driver && !v.driver.isPlayerSide) {
      // carjack: the driver is pulled out
      const victim = v.driver;
      this.exitVehicle(victim, true);
      victim.knockT = 1.0;
      g.events.emit('crime', { type: 'carjack', x: v.pos.x, z: v.pos.z, victim, vehicle: v });
      v.stolenFrom = victim;
    } else if (seat === 0 && v.owner !== 'player' && v.parked && !v.stolenFlagged) {
      v.stolenFlagged = true;
      const air = v.kind === 'plane' || v.kind === 'heli';
      g.events.emit('crime', { type: air ? 'aircraft_theft' : 'car_theft', x: v.pos.x, z: v.pos.z, vehicle: v, alarm: v.locked || !!v.airportSlot });
    }
    this.enterVehicle(c, v, seat);
  }
  freeSeat(v) {
    const seats = Math.max(1, v.spec.seats);
    const taken = new Set([v.driver ? 0 : -1, ...v.passengers.map(p => p.seat)]);
    for (let s = 1; s < seats; s++) if (!taken.has(s)) return s;
    return -1;
  }
  enterVehicle(c, v, seat = 0) {
    if (c.vehicle) return;
    c.vehicle = v; c.seat = seat; c.vel.set(0, 0, 0); c.aimBlend = 0;
    if (seat === 0) { v.driver = c; v.parked = false; v.engine = true; v.ai = c.isPlayer ? null : v.ai; }
    else v.passengers.push(c);
    this.g.events.emit('vehicle:entered', { c, v, seat });
  }
  exitVehicle(c, force = false) {
    const v = c.vehicle; if (!v) return;
    const g = this.g;
    if (!force && v.kind === 'heli' && !v.grounded && v.pos.y - g.world.groundAt(v.pos.x, v.pos.z).y > 4) { g.hud?.toast(t('toast.landFirst')); return; }
    if (v.driver === c) { v.driver = null; v.ctl.throttle = 0; v.ctl.brake = 0; v.ctl.handbrake = true; }
    v.passengers = v.passengers.filter(p => p !== c);
    c.vehicle = null; c.seat = -1;
    // find a free spot beside the vehicle
    const sides = [-1, 1];
    let placed = false;
    for (const s of sides) {
      v.doorPoint(s, V);
      const gr = g.world.groundAt(V.x, V.z, v.pos.y + 1.5);
      const probe = { x: V.x, y: gr.y, z: V.z };
      if (!g.world.colliders.resolveCircle(probe, 0.4, 1.6)) { c.pos.set(V.x, gr.y, V.z); placed = true; break; }
    }
    if (!placed) c.pos.set(v.pos.x, v.pos.y + v.dims.h + 0.2, v.pos.z);
    c.prevPos.copy(c.pos);
    if (v.speed > 10) { c.vel.copy(v.vel).multiplyScalar(0.6); c.knockT = 1.2; c.hurt(v.speed * 1.2, 'fall'); }
    if (v.kind === 'boat') { c.pos.y = g.world.waterLevel() - 1.0; }
    c.yaw = v.yaw;
    g.events.emit('vehicle:exited', { c, v });
  }
  driveUpdate(dt, c) {
    const g = this.g, I = g.input, v = c.vehicle;
    if (I.pressed('enterExit')) { this.exitVehicle(c); return; }
    if (c.seat !== 0) { // passenger: can shoot out of the window
      if (I.down('aim')) { c.aimBlend = 1; if (I.pressed('fire')) this.driveBy(c); }
      return;
    }
    const ctl = v.ctl;
    const steerIn = -I.move.x;
    if (v.kind === 'heli') {
      ctl.throttle = Math.max(0, I.move.y); ctl.brake = Math.max(0, -I.move.y); ctl.steer = -steerIn;
      ctl.up = I.down('jump') ? 1 : 0; ctl.down = I.down('crouch') || I.down('sprint') ? 1 : 0;
      if (g.weather.airGrounded && v.grounded && !this._groundedToast) { this._groundedToast = true; g.hud?.toast(t('toast.grounded')); }
      return;
    }
    if (v.kind === 'plane') {
      ctl.throttle = I.down('sprint') ? 1 : 0; ctl.brake = I.down('crouch') ? 1 : 0; ctl.steer = -steerIn;
      ctl.up = Math.max(0, -I.move.y); ctl.down = Math.max(0, I.move.y);
      return;
    }
    ctl.throttle = Math.max(I.trig.r, I.move.y > 0.2 && I.lastDevice === 'touch' ? I.move.y : 0);
    ctl.brake = I.trig.l;
    if (I.lastDevice === 'kbm') { ctl.throttle = I.down('moveF') ? 1 : 0; ctl.brake = I.down('moveB') ? 1 : 0; }
    ctl.steer = steerIn;
    ctl.handbrake = I.down('jump');
    if (I.pressed('horn')) { v.hornT = 0.5; g.events.emit('vehicle:horn', v); }
    v.horn = I.down('horn');
    if (I.pressed('siren') && v.spec.siren) v.siren = !v.siren;
    if (I.down('aim') && (v.kind === 'moto' || v.kind === 'car' || v.kind === 'bicycle')) { c.aimBlend = 1; if (I.pressed('fire')) this.driveBy(c); }
    else c.aimBlend = 0;
  }
  driveBy(c) {
    const ars = c.arsenal;
    if (ars.weapon.slot !== 'sidearm') { const sid = ars.slot.sidearm; if (!sid) return; ars.select(sid); }
    const g = this.g;
    g.cameraRig.aimRay(AIM);
    const far = g.combat.raycast(AIM.o.clone().addScaledVector(AIM.d, 2), AIM.d, 250, c);
    const target = far ? far.point : V.copy(AIM.o).addScaledVector(AIM.d, 250);
    MUZ.set(c.pos.x, c.pos.y + 1.25, c.pos.z);
    c.ignoreActor = null;
    g.combat.fire(c, MUZ, target.clone().sub(MUZ).normalize(), { muzzle: MUZ, spreadMul: 1.6 });
  }
  frame(alpha) {
    for (const c of Object.values(this.leads)) c.pose(alpha, c === this.char);
  }
}
