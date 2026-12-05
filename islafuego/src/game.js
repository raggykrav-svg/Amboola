// The game itself: the ranger, the vehicles, the camera, getting in and out, the horn, towing and the safety nets
// that put everything back when the island glitches. Dinosaurs, challenges and glitch events plug in here.
import * as THREE from 'three';
import { Player } from './player.js';
import { Vehicles, KINDS } from './vehicles.js';
import { CameraRig } from './camera.js';
import { UI } from './ui.js';
import { Dinos } from './dinos.js';
import { FX } from './fx.js';
import { Challenges } from './challenges.js';
import { Glitch } from './glitch.js';
import { Progress } from './progress.js';
import { clamp, lerp, wrapAngle, angleDiff, R } from './util.js';

const CRASH_JOKES = {
  tree: ['That tree was here first!', 'BONK! The tree is fine. Your pride is not.', 'Tree: 1, Ranger: 0', 'You hugged a tree. With a car.', 'Coconut delivery!'],
  wall: ['Fences are for dinosaurs, not cars!', 'BZZT! The fence says hello.', 'That wall did not move. Walls never move.'],
  box: ['That building has insurance. Probably.', 'Knock knock! Who\'s there? A jeep.', 'Parking: 0 stars.'],
  car: ['Bumper cars!', 'BEEP BEEP, sorry!', 'Two cars, one brain cell.'],
  dino: ['The dinosaur is unharmed. And very confused.', 'Boing! Dinos are bouncy.'],
};
const AIR_WORDS = ['AIR TIME!', 'BIG AIR!', 'HUGE AIR!', 'MEGA AIR!', 'ASTRONAUT!'];

export class Game {
  constructor(ctx) {
    this.ctx = ctx;
    this.world = ctx.world; this.scene = ctx.scene; this.camera = ctx.camera; this.renderer = ctx.renderer;
    this.input = ctx.input;
    this.t = 0;
    this.state = 'title';
    this.ui = new UI(this);
    this.cam = new CameraRig(this);
    this.vehicles = new Vehicles(this);
    this.stats = { drive: 0, walk: 0, air: 0, crashes: 0, honks: 0, swims: 0, maxSpeed: 0 };
    this.resetHold = 0;
    this.events = [];          // listeners: fn(type, data)
    this.progress = new Progress();
    this.glitch = new Glitch(this);
    this.mode = 'play';
    this.saveT = 0;
  }

  async load(progress) {
    progress && progress('Fuelling the cars…', 0.72);
    this.fx = new FX(this);
    await this.vehicles.load();
    this.player = new Player(this);
    this.player.root.visible = false;
    const W = this.world;
    for (const v of W.info.vehicles) this.vehicles.spawn(v.kind, v.p[0], v.p[1], v.p[2], v.yaw, v.id);
    // a jeep waiting at the dock for the new ranger, and a few more for the visitor centre car park
    const main = W.roads.find(r => r.name === 'main');
    if (main) {
      const a = main.pts[7], b = main.pts[9];
      this.vehicles.spawn('jeep_ranger', a[0] + 3.2, a[1], a[2], Math.atan2(b[0] - a[0], b[2] - a[2]), 'jeep_dock');
    }
    const M = W.markers;
    const at = (name, kind, id, yaw = -Math.PI / 2) => { const m = M[name]; if (m) this.vehicles.spawn(kind, m.p[0], m.p[1], m.p[2], yaw, id); };
    at('SPAWN_VEHICLE_parking_2', 'orb_ride', 'orb_vc');
    at('SPAWN_VEHICLE_parking_3', 'jeep_ranger', 'jeep_vc');
    progress && progress('Hatching the dinosaurs…', 0.8);
    this.dinos = new Dinos(this);
    await this.dinos.load();
    this.on((type, data) => this.dinos.onEvent(type, data));
    progress && progress('Hiding the golden eggs…', 0.86);
    this.challenges = new Challenges(this);
    this.challenges.load();
    this.on((type, data) => this.track(type, data));
    this.player.setHat(this.progress.d.hat);
  }

  emit(type, data) { for (const f of this.events) f(type, data); }
  on(f) { this.events.push(f); }

  // ---------------------------------------------------------------- starting
  // PLAY: the first time the tutorial starts at the ferry dock; after that you carry on at the visitor centre.
  // FREE ROAM: start at the visitor centre with the whole island open.
  start(mode = 'play') {
    this.mode = mode;
    this.begin();
    if (mode === 'play' && !this.progress.d.intro) { this.challenges.start('welcome'); return; }
    this.spawnAt('vc');
    if (mode === 'free') this.ui.say('Chief Ranger Lola', '👒', 'Free roam! Drive anywhere, look for golden eggs 🥚 and the glowing challenge beacons. And keep an eye on FUEGO-9000…');
    else this.ui.say('Chief Ranger Lola', '👒', `Welcome back, Ranger! ${this.progress.medalCount()}/45 medals so far. The glowing beacons are challenges: walk or drive into one and press ${this.ui.key('use')}.`);
    if (!this.progress.d.intro) { this.progress.d.intro = true; this.progress.save(); }
  }
  begin() {
    this.state = 'play';
    this.player.root.visible = true;
    this.input.wantLock = true;
    this.cam.cine = null;
  }
  spawnAt(where = 'dock') {
    const W = this.world, M = W.markers, P = this.player;
    let m = M.SPAWN_PLAYER_dock || M.SPAWN_PLAYER;
    let yaw = Math.PI, dz = 0;
    // the visitor centre spawn: a few steps back from the Hat Snatchers beacon, looking at it
    if (where === 'vc') { m = M.SPAWN_PLAYER_visitor_centre; yaw = Math.PI; dz = 16; }
    else if (where === 'gate') { m = M.SPAWN_PLAYER_entrance; yaw = Math.PI; }
    if (P.vehicle) this.exitVehicle(true);
    const y = W.groundAt(m.p[0], m.p[2] + dz, m.p[1] + 3).y;
    P.teleport(m.p[0], Math.max(y, m.p[1] - 3) + 0.1, m.p[2] + dz, yaw);
    this.cam.mode = 'foot'; this.cam.cine = null; this.cam.yaw = yaw; this.cam.pitch = 0.25; this.cam.snap();
  }

  // ---------------------------------------------------------------- frame
  update(dt) {
    this.t += dt;
    const input = this.input, P = this.player, W = this.world;
    const playing = this.state === 'play';
    if (this.glitch.reverse) { input.move.x = -input.move.x; input.steer = -input.steer; }
    if (playing) {
      if (!P.vehicle) P.update(dt, input, this.cam.yaw);
      this.interact(dt);
      this.parkGates(dt);
    }
    this.vehicles.update(dt, playing ? input : null);
    if (P.vehicle) { P.animate(dt); this.player.p.copy(P.vehicle.p); }
    this.dinos?.update(dt);
    this.challenges?.update(dt);
    this.glitch?.update(dt);
    this.fx?.update(dt);
    if (this.state !== 'title') this.cam.update(dt, playing ? input : null);
    this.ui.update(dt);
    this.audio?.update(dt);
    // HUD
    const v = P.vehicle;
    this.ui.speedo(playing && v ? v : null);
    if (playing) {
      if (v) { this.stats.drive += v.speedKmh / 3.6 * dt; this.stats.maxSpeed = Math.max(this.stats.maxSpeed, v.speedKmh); this.progress.d.stats.km += v.speedKmh / 3.6 * dt / 1000; }
      else this.stats.walk += P.speed * dt;
      this.saveT += dt;
      if (this.saveT > 15) { this.saveT = 0; this.progress.save(); }
    }
    this.menus?.update(dt);
  }

  // things worth remembering (and unlocking hats for)
  track(type, data) {
    const S = this.progress;
    const k = { pet: 'pets', hatback: 'hatsBack', sneezed: 'sneezed', tackled: 'tackled', dance: 'dances', unstuck: 'towed' }[type];
    if (k) S.stat(k);
    if (type === 'crash' && data && data.speed > 6) S.stat('crashes');
    if (type === 'horn' && data === this.player.vehicle) S.stat('honks');
    if (type === 'land' && data) S.d.stats.air = Math.max(S.d.stats.air || 0, data.air);
    if (type === 'crash' || type === 'horn') {
      for (const u of S.newUnlocks()) this.ui.toast(`🎁 Unlocked: <b>${this.menus?.itemName?.(u.type, u.id) || u.id}</b>! (Ranger Locker)`, 'good', 4);
    }
  }

  // ---------------------------------------------------------------- park gates
  // The main gate opens by itself for rangers. Paddock gates open when you honk at them (or press a button on
  // foot) and close again once you have left; they never close while you are inside.
  parkGates(dt) {
    const W = this.world, P = this.player, p = P.vehicle ? P.vehicle.p : P.p, ch = this.challenges, D = this.dinos;
    this.gateNear = null;
    for (const [name, gt] of Object.entries(W.gates)) {
      const d = Math.hypot(p.x - gt.mid.x, p.z - gt.mid.z);
      if (name === 'entrance') {
        if (ch?.gateHold) continue;
        if (d < 50) W.setGate(name, true); else if (d > 110 && gt.target > 0) W.setGate(name, false);
        continue;
      }
      if (gt.target === 0 && d < (P.vehicle ? 30 : 14)) this.gateNear = { name, gt, d };
      if (gt.target > 0 && !ch?.run && !ch?.gateTimers[name]) {
        const inside = D.inFence(name, p.x, p.z);
        gt.awayT = !inside && d > 40 ? (gt.awayT || 0) + dt : 0;
        if (gt.awayT > 5) { W.setGate(name, false); gt.awayT = 0; }
      }
    }
  }
  autoGate(name) {
    const W = this.world, gt = W.gates[name], P = this.player, p = P.vehicle ? P.vehicle.p : P.p;
    if (!gt) return;
    if (!this.dinos.inFence(name, p.x, p.z) && Math.hypot(p.x - gt.mid.x, p.z - gt.mid.z) > 30) W.setGate(name, false);
  }
  openGate(name) {
    const W = this.world;
    W.setGate(name, true);
    this.audio?.sfx('gate');
    const who = { raptor: 'Raptor Pen: hold on to your hat!', predator: 'Predator Paddock. Big Rex lives here. Good luck! 😬', herbivore: 'Herbivore Valley: mind the Longneck sneezes!' }[name];
    if (who) this.ui.toast(`🚧 ${who}`, '', 3, 'gate_' + name, 20);
  }

  // ---------------------------------------------------------------- getting in and out, horn, lights, reset
  interact(dt) {
    const input = this.input, P = this.player, ui = this.ui;
    const v = P.vehicle;
    if (!v) {
      const near = P.state !== 'tumble' ? this.vehicles.nearest(P.p.x, P.p.z, 2.8) : null;
      const other = near && near.driver && near.driver !== P;
      if (near && !other && Math.abs(near.p.y - P.p.y) < 3) {
        ui.prompt(`${ui.key('use')} Drive the <b>${near.spec.name}</b> ${near.spec.icon}`);
        if (input.pressed('use')) this.enterVehicle(near);
      } else {
        const gn = this.gateNear;
        const gate = gn && gn.d < 14 ? { prompt: `${ui.key('use')} Open the gate`, act: () => this.openGate(gn.name) } : null;
        const it = this.challenges?.interactable() || this.dinos?.interactable() || gate;
        if (it) {
          ui.prompt(it.prompt);
          if (input.pressed('use')) it.act();
        } else ui.prompt(null);
      }
      if (input.pressed('horn')) { P.doEmote('wave', 2); this.audio?.sfx('hey'); this.emit('wave', P.p); }
      if (input.pressed('wave')) { P.doEmote('wave', 2); this.audio?.sfx('hey'); this.emit('wave', P.p); }
      if (input.pressed('emote')) { P.doEmote(P.emote === 'dance' ? null : 'dance', 8); this.emit('dance', P.p); }
    } else {
      const gn = this.gateNear, beacon = this.challenges?.interactable();
      ui.prompt(beacon ? beacon.prompt : gn ? `${ui.key('horn')} Honk to open the gate` : null);
      if (beacon && input.pressed('use')) { beacon.act(); return; }
      if (input.pressed('use')) { this.exitVehicle(); return; }
      if (input.pressed('horn')) {
        this.audio?.horn(v.spec.horn); this.stats.honks++; this.emit('horn', v);
        if (gn && !this.challenges?.run) this.openGate(gn.name);
      }
      if (input.pressed('lights')) { v.lights = !v.lights; this.audio?.sfx('click'); }
      if (input.pressed('camera')) { this.cam.carView = (this.cam.carView + 1) % 3; this.cam.snap(); }
      if (input.pressed('wave')) P.doEmote('wave', 2);
      if (input.pressed('tour') && v.spec.tour) this.toggleTour(v);
      // grabbing the wheel switches the tour autopilot off
      if (v.auto && (input.brake > 0.3 || Math.abs(input.steer) > 0.6) && this.t - (v.autoT || 0) > 1) {
        v.auto = null; ui.toast('Autopilot off. You drive!', '', 2);
      }
      if (v.stuckT > 3.5) ui.toast(`Stuck? Hold ${ui.key('reset')} to get towed`, '', 3, 'stuck', 10);
    }
    // hold R to get unstuck (tow the car or carry the ranger back to a road)
    if (input.down('reset')) {
      this.resetHold += dt;
      if (this.resetHold > 0.75) { this.resetHold = -10; this.unstuck(); }
    } else this.resetHold = 0;
    if (input.pressed('reset') && !v && P.state === 'tumble') P.state = 'ground';
  }

  toggleTour(v) {
    if (v.auto) { v.auto = null; this.ui.toast('Autopilot off', '', 1.5); return; }
    if (this.challenges?.run?.noTour) { this.ui.toast('No autopilot! The tourists want a real ranger.', 'bad', 2.5); return; }
    const rail = this.world.island.rail;
    let bi = 0, bd = 1e9;
    for (let i = 0; i < rail.length; i++) { const d = Math.hypot(rail[i][0] - v.p.x, rail[i][2] - v.p.z); if (d < bd) { bd = d; bi = i; } }
    if (bd > 30) { this.ui.toast('Drive onto the tour track first! (the loop road)', 'bad', 3); return; }
    // drive the way we are facing
    const a = rail[bi], b = rail[(bi + 1) % rail.length];
    const fwd = Math.abs(angleDiff(v.yaw, Math.atan2(b[0] - a[0], b[2] - a[2]))) < Math.PI / 2;
    v.auto = { path: fwd ? rail : rail.slice().reverse(), i: fwd ? bi : rail.length - 1 - bi, speed: 13, loop: true };
    v.autoT = this.t;
    this.ui.toast('🤖 Tour autopilot ON. Sit back and look at the dinos!', 'good', 3);
    this.emit('tour', v);
  }

  enterVehicle(v) {
    const P = this.player;
    if (v.driver) return;
    v.driver = P; v.sleep = false; v.driverControl = false;
    const paint = this.progress.d.paint;
    if (paint && paint !== 'stock' && v.paint !== paint && !this.glitch.paints) v.setPaint(paint);
    v.openDoors('driver', 0.7);
    P.sitIn(v, v.seats[0]);
    this.cam.mode = 'car'; this.cam.chaseYaw = v.yaw; this.cam.lookYaw = 0; this.cam.snap();
    this.audio?.sfx('door');
    this.audio?.engineOn(v);
    this.emit('enter', v);
    this.ui.hint(`${this.ui.key('drive')} drive · ${this.ui.key('steer')} steer · ${this.ui.key('jump')} handbrake · ${this.ui.key('sprint')} turbo · ${this.ui.key('horn')} horn · ${this.ui.key('use')} get out${v.spec.tour ? ' · ' + this.ui.key('tour') + ' tour autopilot' : ''}`);
  }

  exitVehicle(silent = false) {
    const P = this.player, v = P.vehicle;
    if (!v) return;
    const W = this.world;
    const spd = Math.hypot(v.v.x, v.v.z);
    const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), lx = Math.cos(v.yaw), lz = -Math.sin(v.yaw);
    const seat = v.seats[0];
    const sz = seat ? seat.position.z : 0;
    const orb = v.spec.type === 'orb';
    const cands = orb
      ? [[0, v.R + 0.9], [v.R + 0.9, 0], [-(v.R + 0.9), 0], [0, -(v.R + 0.9)]]
      : [[v.halfW + 0.85, sz], [-(v.halfW + 0.85), sz], [0, v.halfL + 1.2], [0, -(v.halfL + 1.2)]];
    let spot = null;
    for (const [ox, oz] of cands) {
      const x = v.p.x + lx * ox + fx * oz, z = v.p.z + lz * ox + fz * oz;
      const g = W.groundAt(x, z, v.p.y + 2);
      if (Math.abs(g.y - v.p.y) > 3) continue;
      const c = W.collide(x, z, 0.4, g.y + 0.3, g.y + 1.7, {});
      if (c.hit && Math.hypot(c.x, c.z) > 0.25) continue;
      spot = [x, g.y, z]; break;
    }
    if (!spot) spot = [v.p.x, v.p.y + 3.2, v.p.z];       // on the roof, then
    v.driver = null; v.auto = v.auto && v.spec.tour && v.auto.keep ? v.auto : null;
    v.openDoors('driver', 0.6);
    if (orb) v.parking = true;
    P.leave(spot[0], spot[1], spot[2], v.yaw);
    this.cam.mode = 'foot'; this.cam.yaw = v.yaw; this.cam.snap();
    this.audio?.engineOff(v);
    this.ui.hint('');
    if (!silent) this.audio?.sfx('door');
    if (spd > 9 && !silent) {
      // bailing out at speed: a cartoon tumble
      P.knock(v.v.x * 0.6, 5, v.v.z * 0.6, 2.5);
      this.ui.toast('BAIL OUT! 🤸', '', 2.2);
      this.emit('bailout', spd);
    }
    this.emit('exit', v);
  }

  unstuck() {
    const P = this.player, v = P.vehicle;
    if (v) {
      if (Math.cos(v.pitch) * Math.cos(v.roll) < 0.5) { v.unflip(); this.ui.toast('Flipped back! 🙃→🙂', '', 2); }
      else { v.tow(); this.ui.toast('🛻 Towed back to the road. Fee: one banana.', '', 2.6); }
      this.cam.snap();
    } else {
      const r = this.world.nearestRoad(P.p.x, P.p.z, 80);
      if (r) P.teleport(r.x + 2, r.y + 0.5, r.z, P.yaw);
      else P.rescue('stuck');
      this.ui.toast('Whoosh! Back on the road.', '', 2);
      this.cam.snap();
    }
    this.emit('unstuck', null);
  }

  // ---------------------------------------------------------------- events from vehicles and the player
  isMine(v) { return v === this.player.vehicle; }
  onCrash(v, speed, what, x, y, z) {
    const mine = this.isMine(v) || (what && this.isMine(what));
    this.audio?.crash(speed, x, y, z);
    this.fx?.bonk(x, y, z, speed);
    if (what && what.trunk) this.fx?.shakeTree(what);
    if (!mine) return;
    this.cam.shake(clamp(speed / 18, 0.2, 1));
    this.stats.crashes++;
    const kind = what?.spec ? 'car' : what?.dino ? 'dino' : what?.kind === 'wall' ? 'wall' : what?.kind === 'box' || what?.kind === 'poly' ? 'box' : 'tree';
    if (speed > 9) this.ui.toast(R.pick(CRASH_JOKES[kind]), 'bad', 2.2, 'crash', 4);
    this.emit('crash', { v, speed, kind });
  }
  onLand(v, air, height) {
    if (!this.isMine(v)) return;
    this.audio?.sfx('land_car');
    this.cam.shake(clamp(air * 0.3, 0.1, 0.6));
    this.stats.air = Math.max(this.stats.air, air);
    if (air > 1.0) {
      const w = AIR_WORDS[clamp(Math.floor((air - 1) / 0.7), 0, AIR_WORDS.length - 1)];
      this.ui.toast(`${w} ${air.toFixed(1)} s`, 'good', 2.2);
    }
    this.emit('land', { v, air, height });
  }
  onFlip(v) {
    if (this.isMine(v)) this.ui.toast('FUEGO-9000: upside-down car detected. Flipping… done! 🙃', 'glitch', 3);
    this.emit('flip', v);
  }
  onFlood(v) {
    if (this.isMine(v)) { this.ui.toast('Glug glug! 🫧 Cars can\'t swim. Towing you out…', 'bad', 3); v.tow(); this.cam.snap(); }
    else this.home(v);
    this.emit('flood', v);
  }
  onLava(v) {
    if (this.isMine(v)) { this.ui.toast('HOT HOT HOT! 🔥 Lava is not a road!', 'bad', 3); this.ui.flash('#ff5a1a', 0.5); v.tow(); this.cam.snap(); }
    else this.home(v);
    this.emit('lava', v);
  }
  onVoid(v) {
    if (this.isMine(v)) { this.ui.toast('A glitch tried to eat your car. FUEGO-9000 spat it back out!', 'glitch', 3); v.tow(); this.cam.snap(); }
    else this.home(v);
  }
  onBounce(v, s) { if (this.isMine(v) && s > 3) this.audio?.sfx('boing'); }
  onRescue(why) {
    const msg = { lava: 'Ouch, hot feet! 🔥 Back to safety.', void: 'You fell out of the island! FUEGO-9000 put you back.', stuck: 'Unstuck!' }[why] || 'Back to safety!';
    this.ui.toast(msg, why === 'void' ? 'glitch' : 'bad', 2.6);
    if (why === 'lava') this.ui.flash('#ff5a1a', 0.5);
    this.cam.snap();
    this.emit('rescue', why);
  }
  home(v) { const h = v.home; if (h) v.place(h.x, h.y + 1, h.z, h.yaw); }
}
