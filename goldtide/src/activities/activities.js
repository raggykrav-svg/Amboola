// Activities and the world director (doc 5): collectibles (postcards, cats, tide tokens), stunt jumps, Night Line
// street races, Pine Flat legal nights, taxi and courier jobs, fishing, random world events and the Challenges app.
import * as THREE from 'three';
import { RACES, RACE_FIELD, JUMPS, FISH, CAT_COUNT, TOKEN_COUNT, EVENTS } from '../../data/activities/activities_data.js';
import { RANDOM_EVENTS } from '../../data/catalog/random_events.js';
import { Rng } from '../core/rng.js';
import { t } from '../core/i18n.js';
import { fmtMoney, clamp, resample, polyLength } from '../core/math.js';
import { findRoute } from '../world/pathfind.js';
import { randomLook } from '../actors/human_model.js';
import { Character } from '../actors/character.js';
import { SPEEDWAY_GATE as GATE, FISHING as PIERS } from '../../data/world/layout.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class Activities {
  constructor(game) {
    this.g = game; this.rng = new Rng(777);
    this.cats = new Set(); this.tokens = new Set(); this.postcards = new Set(); this.jumpsDone = new Map(); this.racesWon = new Set(); this.fish = 0; this.fares = 0; this.deliveries = 0; this.events = 0;
    this.job = null; this.event = null; this.eventCool = 60; this.fishing = null;
    game.save.register('activities', { save: () => ({ cats: [...this.cats], tokens: [...this.tokens], postcards: [...this.postcards], jumps: [...this.jumpsDone], races: [...this.racesWon], fish: this.fish, fares: this.fares, deliveries: this.deliveries, events: this.events }),
      load: s => { if (!s) return; this.cats = new Set(s.cats); this.tokens = new Set(s.tokens); this.postcards = new Set(s.postcards); this.jumpsDone = new Map(s.jumps); this.racesWon = new Set(s.races); Object.assign(this, { fish: s.fish || 0, fares: s.fares || 0, deliveries: s.deliveries || 0, events: s.events || 0 }); this.refreshVisuals(); } });
    // fishing spots on quays are placed on the nearest dry edge of the water
    this.piers = PIERS.map(p => p.quay ? game.world.quay(p.x, p.z) : p);
    this.placeCollectibles();
    this.buildRamps();
    this.registerInteractions();
  }
  // ------------------------------------------------------------------ collectibles
  placeCollectibles() {
    const g = this.g, W = g.world, rng = new Rng(2026);
    this.catList = []; this.tokenList = [];
    const doors = W.doors.filter(d => d.zone && d.zone !== 'rural');
    for (let i = 0; i < CAT_COUNT; i++) {
      const d = doors[Math.floor(rng.next() * doors.length)];
      const x = d.x + rng.range(-3, 3), z = d.z + rng.range(-3, 3);
      this.catList.push({ id: 'cat' + i, x, z, y: W.groundAt(x, z, W.terrain.height(x, z) + 2).y, color: rng.pick(['#1b1a17', '#e8a33a', '#f4efe6', '#7a7a7a', '#c86a2a']) });
    }
    // tide tokens: beaches, piers, under the Loop, mangrove hammocks, keys, alleys
    const spots = [];
    for (const m of W.markers) spots.push([m.x + rng.range(-25, 25), m.z + rng.range(-25, 25)]);
    for (let i = 0; i < TOKEN_COUNT; i++) {
      const [x, z] = spots[Math.floor(rng.next() * spots.length)];
      const p = W.findGround(x, z, 30);
      this.tokenList.push({ id: 'tok' + i, x: p.x, z: p.z, y: p.y + 0.9 });
    }
    const catGeo = new THREE.CapsuleGeometry(0.12, 0.35, 2, 6).rotateX(Math.PI / 2);
    const headGeo = new THREE.SphereGeometry(0.11, 8, 6);
    this.catMeshes = new Map();
    for (const c of this.catList) {
      const grp = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: c.color, roughness: 0.9 });
      const b = new THREE.Mesh(catGeo, m); b.position.y = 0.16; grp.add(b);
      const h = new THREE.Mesh(headGeo, m); h.position.set(0, 0.28, 0.25); grp.add(h);
      for (const sx of [-0.05, 0.05]) { const e = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.08, 4), m); e.position.set(sx, 0.4, 0.25); grp.add(e); }
      grp.position.set(c.x, c.y, c.z); grp.rotation.y = rng.range(0, 6.28);
      g.scene.add(grp); this.catMeshes.set(c.id, grp);
    }
    const tokGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.06, 18).rotateX(Math.PI / 2);
    const tokMat = new THREE.MeshStandardMaterial({ color: '#e8a33a', emissive: '#e8a33a', emissiveIntensity: 0.8, metalness: 0.8, roughness: 0.3 });
    this.tokenMeshes = new Map();
    for (const tk of this.tokenList) { const m = new THREE.Mesh(tokGeo, tokMat); m.position.set(tk.x, tk.y, tk.z); g.scene.add(m); this.tokenMeshes.set(tk.id, m); }
  }
  refreshVisuals() {
    for (const [id, m] of this.catMeshes) m.visible = !this.cats.has(id);
    for (const [id, m] of this.tokenMeshes) m.visible = !this.tokens.has(id);
  }
  registerInteractions() {
    const g = this.g;
    g.interact.provider(c => {
      const out = [];
      for (const cat of this.catList) if (!this.cats.has(cat.id) && Math.abs(cat.x - c.pos.x) < 4 && Math.abs(cat.z - c.pos.z) < 4)
        out.push({ x: cat.x, z: cat.z, y: cat.y, r: 2, priority: 3, label: () => t('prompt.petCat'), action: () => this.collectCat(cat) });
      this.piers.forEach((p, i) => { if (Math.abs(p.x - c.pos.x) < 8 && Math.abs(p.z - c.pos.z) < 8 && !this.fishing)
        out.push({ x: p.x, z: p.z, r: 6, priority: 2, label: () => t('prompt.fish'), action: () => this.startFishing({ where: 'pier', pier: i }) }); });
      // fishing from a boat: stopped on the water, engine idling
      const b = c.vehicle;
      if (b && b.kind === 'boat' && b.driver === c && b.speed < 1 && !this.fishing && !g.missions.active)
        out.push({ x: c.pos.x, z: c.pos.z, r: 99, inVehicle: 'only', onFoot: false, priority: 1, label: () => t('prompt.fishBoat'), action: () => this.startFishing({ where: 'boat', boat: b }) });
      if (c.vehicle && c.vehicle.driver === c && !this.job && c.vehicle.spec.seats >= 2 && c.vehicle.kind === 'car' && !c.vehicle.spec.siren && c.vehicle.speed < 1)
        out.push({ x: c.pos.x, z: c.pos.z, r: 99, inVehicle: 'only', onFoot: false, priority: 1, key: 'interact', label: () => t('prompt.taxiShift'), action: () => this.startTaxi() });
      return out;
    });
    for (const p of g.world.pois.filter(q => q.type === 'store')) g.interact.add({ x: p.x, z: p.z + 2, r: 3, priority: 1, label: () => t('prompt.courier'), action: () => this.startCourier(p) });
    g.interact.add({ x: GATE.x + 8, z: GATE.z, r: 4, priority: 2, label: () => t('prompt.legalRace'), enabled: () => g.missions.done.has('mission.act1.13_pine_flat_reunion'), action: () => this.startLegalRace() });
  }
  collectCat(cat) {
    this.cats.add(cat.id); this.catMeshes.get(cat.id).visible = false;
    this.g.hud.toast(t('toast.cat', { n: this.cats.size, total: CAT_COUNT }));
    this.g.audio?.blip(1200, 0.2, 'sine', 0.06, 'ui', 300);
    if (this.cats.size === CAT_COUNT) this.g.economy.earn(2500, 'Cats of Solara: all of them');
  }
  // Postcards: photo mode calls this with the camera; any landmark in frame and range stamps one.
  photoTaken(cam) {
    const dir = new THREE.Vector3(); cam.getWorldDirection(dir);
    const got = [];
    for (const m of this.g.world.markers) {
      if (this.postcards.has(m.id)) continue;
      const to = new THREE.Vector3(m.x - cam.position.x, m.y + (m.model === 'marker' ? 1 : 12) - cam.position.y, m.z - cam.position.z);
      const d = to.length(); if (d > (m.model === 'marker' ? 40 : 450)) continue;
      if (to.normalize().dot(dir) > 0.93) { this.postcards.add(m.id); got.push(m); this.g.discovery?.landmarks.add(m.id); }
    }
    for (const m of got) this.g.hud.toast(t('toast.postcard', { n: this.postcards.size, total: this.g.world.markers.length, name: m.name }));
    return got.length;
  }
  // ------------------------------------------------------------------ stunt jumps
  buildRamps() {
    const g = this.g, net = g.world.roads, mat = new THREE.MeshStandardMaterial({ color: '#c9a227', roughness: 0.7 }), stripe = new THREE.MeshStandardMaterial({ color: '#1b1a17' });
    this.ramps = [];
    for (const j of JUMPS) {
      const len = 11, w = 5, h = 2.4;
      const ground = g.world.groundAt(j.x, j.z, g.world.terrain.height(j.x, j.z) + 2).y;
      const fx = Math.sin(j.yaw), fz = Math.cos(j.yaw);
      const ax = j.x - fx * len / 2, az = j.z - fz * len / 2, bx = j.x + fx * len / 2, bz = j.z + fz * len / 2;
      net.addDeck({ ax, az, bx, bz, ya: ground, yb: ground + h, halfW: w / 2, ramp: j.id });
      const geo = new THREE.BufferGeometry();
      const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(len, 0); sh.lineTo(len, h); sh.closePath();
      const ex = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false }).translate(-len / 2, 0, -w / 2).rotateY(-Math.PI / 2);
      const mesh = new THREE.Mesh(ex, mat); mesh.position.set(j.x, ground, j.z); mesh.rotation.y = j.yaw; mesh.castShadow = true; mesh.receiveShadow = true;
      g.scene.add(mesh); void geo; void stripe;
      this.ramps.push({ ...j, end: [bx, bz], ground, h });
    }
    this.air = null;
  }
  updateJumps(dt) {
    const g = this.g, v = g.player.char.vehicle;
    if (!v || v.kind === 'boat' || v.kind === 'heli') { this.air = null; return; }
    if (!this.air) {
      for (const r of this.ramps) if (Math.hypot(v.pos.x - r.end[0], v.pos.z - r.end[1]) < 4 && v.pos.y > r.ground + r.h * 0.7 && v.speed > 14) { this.air = { r, from: [v.pos.x, v.pos.z], t: 0 }; g.cameraRig?.setShot?.(null); break; }
      return;
    }
    this.air.t += dt;
    if (v.grounded && this.air.t > 0.3) {
      const d = Math.hypot(v.pos.x - this.air.from[0], v.pos.z - this.air.from[1]);
      const r = this.air.r;
      if (d >= r.need) {
        const first = !this.jumpsDone.has(r.id);
        this.jumpsDone.set(r.id, Math.max(this.jumpsDone.get(r.id) || 0, Math.round(d)));
        g.hud.toast(t('toast.jump', { n: this.jumpsDone.size, total: this.ramps.length, dist: Math.round(d) }));
        if (first) g.economy.earn(250, 'Stunt jump');
      } else g.hud.toast(t('toast.jumpFail'));
      this.air = null;
    } else if (this.air.t > 6) this.air = null;
  }
  // ------------------------------------------------------------------ races (run through the mission service)
  raceOpen(r) { return this.g.time.inWindow(r.hours[0], r.hours[1]); }
  startRace(id) {
    const g = this.g, r = RACES.find(x => x.id === id); if (!r) return;
    if (g.missions.active) { g.hud.toast(t('toast.busy')); return; }
    if (!this.raceOpen(r)) { g.hud.toast(t('toast.raceClosed', { time: r.hours[0] + ':00' })); return; }
    const c = g.player.char;
    if (!c.vehicle || c.vehicle.kind !== 'car' && c.vehicle.kind !== 'moto') { g.setWaypoint(r.from[0], r.from[1]); g.hud.toast(t('toast.raceNeedCar')); return; }
    if (Math.hypot(c.pos.x - r.from[0], c.pos.z - r.from[1]) > 60) { g.setWaypoint(r.from[0], r.from[1]); g.hud.toast(t('toast.raceGoStart', { name: r.name })); return; }
    if (!g.economy.spend(r.buyIn, 'Night Line buy-in')) { g.hud.toast(t('toast.noMoney')); return; }
    const route = findRoute(g.world.roads, r.from[0], r.from[1], r.to[0], r.to[1]);
    if (!route) return;
    const pts = [];
    for (const s of route) for (const q of (s.dir > 0 ? s.edge.pts : [...s.edge.pts].reverse())) pts.push([...q]);
    const path = resample(pts, 6);
    const gates = Math.max(6, Math.round(polyLength(path) / 160));
    const def = {
      id: 'activity.race.' + r.id, title: r.name, actLabel: t('phone.nightline'), lead: null, start: { x: r.from[0], z: r.from[1] }, requires: ['__never__'], pay: 0,
      lines: { race: ['', t('activity.raceObj')], f_race: ['', t('activity.raceLost')], f_down: ['', t('fail.down')], f_busted: ['', t('fail.busted')] },
      steps: [{ type: 'race', path, open: true, laps: 1, gates, gateR: 18, finishPos: 3, obj: 'race', opponents: [0, 1, 2].map(i => ({ spec: this.rng.pick(RACE_FIELD), skill: 0.84 + i * 0.04 })) }],
      activity: true, allowSave: false,
    };
    // the purse: winner takes the pot, second and third get a cut; the promoter keeps 10 %
    def.pay = vars => { const place = vars.racePlace || 4; return Math.round((place === 1 ? r.pot : place === 2 ? r.pot * 0.4 : place === 3 ? r.pot * 0.15 : 0) * 0.9); };
    g.missions.addDef(def);
    const onDone = g.events.on('mission:complete', e => { if (e.id !== def.id) return; onDone(); if (e.vars?.racePlace === 1) this.racesWon.add(r.id); });
    g.missions.start(def.id, { force: true });
  }
  startLegalRace() {
    const g = this.g;
    if (!g.time.inWindow(18, 24)) { g.hud.toast(t('toast.legalClosed')); return; }
    if (!g.economy.spend(150, 'Autodrome entry')) { g.hud.toast(t('toast.noMoney')); return; }
    const spot = g.world.findGround(GATE.x - 20, GATE.z);
    const v = g.vehicles.spawn('veh.duro.sandspit', spot.x, spot.z, 0, { paint: '#1f618d' });
    g.player.enterVehicle(g.player.char, v, 0);
    const def = { id: 'activity.legal_race', title: 'Autodrome Legal Night', actLabel: 'Dubai Autodrome', lead: null, start: { x: GATE.x, z: GATE.z, __dubai: true }, requires: ['__never__'], pay: 0, activity: true,
      lines: { race: ['', t('activity.raceObj')], f_race: ['', t('activity.raceLost')], f_down: ['', t('fail.down')], f_busted: ['', t('fail.busted')] },
      steps: [{ type: 'race', track: 'speedway', laps: 4, gates: 8, gateR: 22, finishPos: 6, obj: 'race', opponents: [0, 1, 2, 3].map(i => ({ spec: this.rng.pick(RACE_FIELD), skill: 0.82 + i * 0.03 })) }] };
    def.pay = vars => [0, 1800, 900, 450, 150, 100][vars.racePlace || 5] || 0;
    g.missions.addDef(def);
    g.missions.start(def.id, { force: true });
  }
  // ------------------------------------------------------------------ jobs: taxi and courier
  startTaxi() {
    const g = this.g;
    this.job = { kind: 'taxi', phase: 'pickup', fares: 0, earned: 0 };
    this.nextFare();
    g.hud.toast(t('activity.taxiStart'));
  }
  nextFare() {
    const g = this.g, c = g.player.char, net = g.world.roads, rng = this.rng;
    const a = rng.range(0, 6.28), d = rng.range(150, 380);
    const near = net.nearestEdge(c.pos.x + Math.cos(a) * d, c.pos.z + Math.sin(a) * d, 300, e => e.side > 0);
    if (!near) { this.job = null; return; }
    const p = net.pointOnEdge(near.edge, near.s, near.edge.halfW + 1.2);
    const fare = new Character(g, { kind: 'npc', faction: 'civ', look: randomLook(rng), x: p.x, z: p.z });
    g.characters.add(fare);
    this.job.fare = fare; this.job.phase = 'pickup'; this.job.pickup = { x: p.x, z: p.z }; this.job.hits = 0;
    g.setWaypoint(p.x, p.z);
  }
  updateJob(dt) {
    const g = this.g, j = this.job; if (!j) return;
    const c = g.player.char, v = c.vehicle;
    if (j.kind === 'taxi') {
      if (!v) { this.endJob(); return; }
      const f = j.fare;
      if (j.phase === 'pickup') {
        g.hud.setObjective(t('activity.taxiPickup'), t('activity.fares', { n: j.fares, amount: fmtMoney(j.earned) }), 'Bay Taxi');
        if (f && Math.hypot(f.pos.x - v.pos.x, f.pos.z - v.pos.z) < 10 && v.speed < 1.5) {
          g.player.enterVehicle(f, v, Math.max(1, g.player.freeSeat(v)));
          const rng = this.rng; let dest = null;
          for (let k = 0; k < 10 && !dest; k++) { const d = g.world.doors[Math.floor(rng.next() * g.world.doors.length)]; const dd = Math.hypot(d.x - v.pos.x, d.z - v.pos.z); if (dd > 500 && dd < 1800) dest = d; }
          dest = dest || g.world.doors[0];
          j.dest = { x: dest.x, z: dest.z }; j.phase = 'ride'; j.t0 = g.simTime; j.dist = Math.hypot(dest.x - v.pos.x, dest.z - v.pos.z);
          g.setWaypoint(dest.x, dest.z);
          j.off = g.events.on('vehicle:impact', e => { if (e.v === v) j.hits++; });
        }
      } else if (j.phase === 'ride') {
        g.hud.setObjective(t('activity.taxiDrop'), t('activity.fares', { n: j.fares, amount: fmtMoney(j.earned) }), 'Bay Taxi');
        if (Math.hypot(j.dest.x - v.pos.x, j.dest.z - v.pos.z) < 14 && v.speed < 2) {
          j.off?.();
          const base = Math.round(6 + j.dist / 1000 * 28), tip = Math.max(0, Math.round(base * (0.3 - j.hits * 0.08)));
          g.economy.earn(base + tip, 'Taxi fare'); j.fares++; j.earned += base + tip; this.fares++;
          g.hud.toast(t('activity.fareDone', { amount: fmtMoney(base + tip), tip: fmtMoney(tip) }));
          g.player.exitVehicle(f, true); f.behavior = 'goto'; setTimeout(() => g.characters.remove(f), 8000);
          this.nextFare();
        }
      }
    } else if (j.kind === 'courier') {
      j.t -= dt;
      g.hud.setObjective(t('activity.courierObj'), `${Math.ceil(j.t)} s`, 'Courier');
      if (j.t <= 0) { g.hud.toast(t('activity.courierLate')); this.endJob(); return; }
      if (Math.hypot(j.dest.x - c.pos.x, j.dest.z - c.pos.z) < 6 && !c.vehicle) {
        const pay = Math.round(40 + j.dist / 1000 * 35 + j.t * 0.6);
        g.economy.earn(pay, 'Courier delivery'); this.deliveries++;
        g.hud.toast(t('activity.courierDone', { amount: fmtMoney(pay) })); this.endJob();
      }
    }
  }
  startCourier(p) {
    const g = this.g;
    if (this.job || g.missions.active) { g.hud.toast(t('toast.busy')); return; }
    const rng = this.rng; let dest = null;
    for (let k = 0; k < 20 && !dest; k++) { const d = g.world.doors[Math.floor(rng.next() * g.world.doors.length)]; const dd = Math.hypot(d.x - p.x, d.z - p.z); if (dd > 300 && dd < 1200) dest = d; }
    if (!dest) return;
    const dist = Math.hypot(dest.x - p.x, dest.z - p.z);
    this.job = { kind: 'courier', dest: { x: dest.x, z: dest.z }, dist, t: 40 + dist / 9 };
    g.setWaypoint(dest.x, dest.z);
    g.hud.toast(t('activity.courierStart', { name: p.name }));
  }
  endJob() {
    const j = this.job; if (!j) return;
    if (j.fare && j.fare.vehicle) this.g.player.exitVehicle(j.fare, true);
    if (j.fare) setTimeout(() => !j.fare.disposed && this.g.characters.remove(j.fare), 3000);
    j.off?.(); this.job = null; this.g.hud.setObjective(null); this.g.setWaypoint(null);
  }
  // ------------------------------------------------------------------ fishing (doc 5.2: a rod, timing, an assist option)
  startFishing(o = {}) {
    const g = this.g;
    if (g.wanted.level) return;
    this.fishing = { phase: 'wait', t: this.rng.range(3, 9), ...o };
    g.hud.setObjective(t('activity.fishWait'), '', t('activity.fishing'));
  }
  updateFishing(dt) {
    const F = this.fishing, g = this.g; if (!F) return;
    const c = g.player.char;
    if (F.boat ? c.vehicle !== F.boat || F.boat.speed > 1.5 : c.vehicle || Math.hypot(c.vel.x, c.vel.z) > 1) { this.fishing = null; g.hud.setObjective(null); g.hud.setMeter(null); return; }
    F.t -= dt;
    if (F.phase === 'wait' && F.t <= 0) { F.phase = 'bite'; F.t = 0.9; g.hud.setObjective(t('activity.fishBite', { key: g.input.label('interact') }), '', t('activity.fishing')); g.audio?.blip(500, 0.15, 'square', 0.06); }
    else if (F.phase === 'bite') {
      if (g.input.pressed('interact') || g.config.get('aimAssist') === 'strong') { F.phase = 'reel'; F.taps = 0; F.t = 3.5; g.input.consume('interact'); }
      else if (F.t <= 0) { g.hud.toast(t('activity.fishLost')); this.fishing = null; g.hud.setObjective(null); }
    } else if (F.phase === 'reel') {
      g.hud.setObjective(t('activity.fishReel', { key: g.input.label('interact') }), '', t('activity.fishing'));
      g.hud.setMeter(F.taps / 7);
      if (g.input.pressed('interact')) { F.taps++; g.input.consume('interact'); }
      if (F.taps >= 7) {
        const [name, value] = this.rng.weighted(FISH.map(f => [f, f[2]]));
        this.fish++;
        // the Old Harbor job (challenge #44) keeps its catch on ice to sell at the fish market
        const kept = value ? g.challenges?.onFish(F.where || 'shore', F.pier) : null;
        if (!kept) { if (value) g.economy.earn(value, 'Sold the catch'); g.hud.toast(t('activity.fishCaught', { name, amount: value ? fmtMoney(value) : '—' })); }
        this.fishing = null; g.hud.setObjective(null); g.hud.setMeter(null);
      } else if (F.t <= 0) { g.hud.toast(t('activity.fishLost')); this.fishing = null; g.hud.setObjective(null); g.hud.setMeter(null); }
    }
  }
  // ------------------------------------------------------------------ random world events (director)
  updateEvents(dt) {
    const g = this.g;
    if (this.event) { this.event.update(dt); if (this.event.done) { this.event.cleanup(); this.event = null; this.eventCool = this.rng.range(50, 120); } return; }
    if (g.missions.active || g.wanted.level) return;
    this.eventCool -= dt;
    if (this.eventCool > 0) return;
    this.eventCool = 20;
    const kind = this.rng.pick(EVENTS);
    this.event = makeEvent(kind, g, this.rng, this);
    if (this.event?.failed) this.event = null;
  }
  // ------------------------------------------------------------------ per tick
  update(dt) {
    const g = this.g, c = g.player.char;
    for (const tk of this.tokenList) {
      if (this.tokens.has(tk.id)) continue;
      if (Math.abs(tk.x - c.pos.x) < 1.6 && Math.abs(tk.z - c.pos.z) < 1.6 && Math.abs(tk.y - (c.pos.y + 0.9)) < 2) {
        this.tokens.add(tk.id); this.tokenMeshes.get(tk.id).visible = false;
        g.economy.earn(100, 'Tide Token'); g.hud.toast(t('toast.token', { n: this.tokens.size, total: TOKEN_COUNT }));
        g.audio?.blip(1500, 0.3, 'triangle', 0.07, 'ui', 600);
      }
    }
    for (const m of this.tokenMeshes.values()) if (m.visible) m.rotation.y += dt * 2;
    this.updateJumps(dt);
    this.updateJob(dt);
    this.updateFishing(dt);
    this.updateEvents(dt);
  }
  // ------------------------------------------------------------------ phone and map
  blips() {
    const g = this.g, out = [], c = g.player.char;
    if (this.event?.blip) out.push(this.event.blip);
    for (const r of this.ramps) if (!this.jumpsDone.has(r.id) && Math.hypot(r.x - c.pos.x, r.z - c.pos.z) < 300) out.push({ x: r.x, z: r.z, color: '#9b8cff', label: 'J' });
    return out;
  }
  mapItems() {
    const out = [];
    for (const r of RACES) out.push({ x: r.from[0], z: r.from[1], kind: 'activity', name: r.name, label: 'R', color: '#d6427e', closed: !this.raceOpen(r), desc: `${t('phone.nightline')} · ${r.hours[0]}:00-${r.hours[1]}:00 · ${fmtMoney(r.buyIn)}` });
    for (const j of this.ramps) out.push({ x: j.x, z: j.z, kind: 'activity', name: t('activity.jump'), label: 'J', color: this.jumpsDone.has(j.id) ? '#555' : '#9b8cff' });
    for (const p of this.piers) out.push({ x: p.x, z: p.z, kind: 'activity', name: t('activity.fishing'), label: 'f', color: '#5ab4e6' });
    out.push({ x: GATE.x, z: GATE.z, kind: 'activity', name: 'Autodrome Legal Nights', label: 'L', color: '#e8a33a', closed: !this.g.time.inWindow(18, 24) });
    return out;
  }
  nightLineHtml() {
    return `<p>${t('activity.nightlineLede')}</p><div class="ph-list">${RACES.map(r => `<button class="ph-item" data-act="race" data-v="${r.id}" style="${this.raceOpen(r) ? '' : 'opacity:.5'}"><div class="t">${esc(r.name)}${this.racesWon.has(r.id) ? ' ✓' : ''}</div><div class="s">${r.hours[0]}:00–${r.hours[1]}:00 · buy-in ${fmtMoney(r.buyIn)} · pot ${fmtMoney(r.pot)}</div></button>`).join('')}</div>`;
  }
  challengesHtml() {
    const g = this.g;
    const rows = [
      [t('ch.story'), `${[...g.missions.done].filter(id => id.startsWith('mission.act1.')).length} / 18`], [t('ch.postcards'), `${this.postcards.size} / ${g.world.markers.length}`], [t('ch.cats'), `${this.cats.size} / ${CAT_COUNT}`],
      [t('ch.tokens'), `${this.tokens.size} / ${TOKEN_COUNT}`], [t('ch.jumps'), `${this.jumpsDone.size} / ${this.ramps.length}`], [t('ch.races'), `${this.racesWon.size} / ${RACES.length}`],
      [t('ch.districts'), `${g.discovery.districts.size} / ${g.world.zones.districtCount}`], [t('ch.landmarks'), `${g.discovery.landmarks.size} / ${g.world.markers.length}`], [t('ch.fares'), this.fares], [t('ch.deliveries'), this.deliveries], [t('ch.fish'), this.fish], [t('ch.events'), this.events],
    ];
    return `<div class="ph-list">${rows.map(([k, v]) => `<div class="ph-item"><div class="s">${esc(k)}</div><div class="t">${esc(v)}</div></div>`).join('')}</div>`;
  }
}

// ------------------------------------------------------------------------------------------ world events
// Each event: spawn something near the player that is honest about what it is, resolve or time out.
function makeEvent(kind, g, rng, A) {
  const c = g.player.char, net = g.world.roads;
  const info = RANDOM_EVENTS.find(e => e.id === 're.' + kind);
  const spot = (min = 60, max = 140, filter = e => e.side > 0) => {
    for (let k = 0; k < 8; k++) { const a = rng.range(0, 6.28), d = rng.range(min, max); const n = net.nearestEdge(c.pos.x + Math.cos(a) * d, c.pos.z + Math.sin(a) * d, 250, filter); if (n) return net.pointOnEdge(n.edge, n.s, n.edge.halfW + (n.edge.side ? 1.3 : 2.5)); }
    return null;
  };
  const npcs = [], vehs = [], items = [];
  const ev = { done: false, t: 0, blip: null, cleanup() { for (const n of npcs) if (!n.disposed) g.characters.remove(n); for (const v of vehs) if (!v.removed && g.player.char.vehicle !== v) g.vehicles.remove(v); for (const i of items) g.interact.remove(i); }, update() {} };
  const npc = (x, z, look, o = {}) => { const n = new Character(g, { kind: 'npc', faction: 'civ', look: look || randomLook(rng), x, z, ...o }); n.behavior = o.behavior || 'idle'; g.characters.add(n); npcs.push(n); return n; };
  const finish = (msg, cash = 0) => { if (cash) g.economy.earn(cash, info?.name || kind); if (msg) g.hud.toast(msg); A.events++; ev.done = true; };
  const p = spot();
  if (!p) return { failed: true };
  const region = g.world.regionAt(p.x, p.z);
  switch (kind) {
    case 'street_performer': {
      if (!['region.citrine_core', 'region.little_cartagena', 'region.amber_shore', 'region.lantern_row'].includes(region)) return { failed: true };
      const n = npc(p.x, p.z, { ...randomLook(rng), shirt: '#d6427e', hairStyle: 'cap', hat: '#f2c14e' }); n.behavior = 'dance';
      items.push(g.interact.add({ x: p.x, z: p.z, r: 3, label: () => t('event.tip'), action: () => { if (g.economy.spend(5, 'Tip for a street performer')) finish(t('event.tipped')); } }));
      ev.update = dt => { ev.t += dt; n.intent.dance = true; n.phase += dt * 3; if (ev.t > 120 || Math.hypot(n.pos.x - c.pos.x, n.pos.z - c.pos.z) > 250) ev.done = true; };
      break;
    }
    case 'breakdown': {
      const q = spot(80, 200, e => e.kind === 'highway' || e.kind === 'arterial' || e.kind === 'rural');
      if (!q) return { failed: true };
      const v = g.vehicles.spawn(rng.pick(['veh.palmetto.gourd', 'veh.duro.tick', 'veh.ridge.square']), q.x, q.z, q.ang, { parked: true }); v.health = v.maxHealth * 0.3; vehs.push(v);
      const n = npc(q.x + 3, q.z + 3);
      ev.blip = { x: q.x, z: q.z, color: '#4fbf7a', label: '!' };
      items.push(g.interact.add({ x: q.x, z: q.z, r: 4, hold: 3, label: () => t('event.helpCar'), action: () => { v.health = v.maxHealth; finish(t('event.helped'), 60); } }));
      ev.update = dt => { ev.t += dt; if (ev.t > 150 || Math.hypot(v.pos.x - c.pos.x, v.pos.z - c.pos.z) > 320) ev.done = true; void n; };
      break;
    }
    case 'mugging': {
      if (g.time.nightFactor() < 0.5) return { failed: true };
      const victim = npc(p.x, p.z); victim.behavior = 'cower';
      const mug = npc(p.x + 1.5, p.z, { ...randomLook(rng), shirt: '#1b1a17', hairStyle: 'cap', hat: '#1b1a17' });
      ev.blip = { x: p.x, z: p.z, color: '#e5533d', label: '!' };
      ev.update = dt => {
        ev.t += dt;
        const d = Math.hypot(mug.pos.x - c.pos.x, mug.pos.z - c.pos.z);
        if (!ev.flee && d < 25) { ev.flee = true; mug.behavior = 'flee'; g.hud.toast(t('event.mugging')); }
        if (ev.flee && (!mug.alive || mug.knockT > 0 || (d < 1.8 && !c.vehicle))) { mug.behavior = 'cower'; finish(t('event.mugReturned'), 80); }
        if (ev.t > 120 || d > 260) ev.done = true;
      };
      break;
    }
    case 'lost_dog': {
      const dog = npc(p.x, p.z, { skin: '#a07a4a', shirt: '#a07a4a', pants: '#a07a4a', shoes: '#a07a4a', hair: '#a07a4a', hairStyle: 'bald', build: 0.6, height: 0.45 });
      const owner = spot(200, 400); if (!owner) return { failed: true };
      const o = npc(owner.x, owner.z);
      g.hud.toast(t('event.lostDog'));
      ev.blip = { x: dog.pos.x, z: dog.pos.z, color: '#f2c14e', label: '?' };
      items.push(g.interact.add({ x: p.x, z: p.z, r: 2.5, label: () => t('event.dogCollar'), action: () => { dog.behavior = 'follow'; ev.found = true; ev.blip = { x: o.pos.x, z: o.pos.z, color: '#4fbf7a', label: '!' }; } }));
      ev.update = dt => { ev.t += dt; if (ev.found && Math.hypot(dog.pos.x - o.pos.x, dog.pos.z - o.pos.z) < 6) { dog.behavior = 'idle'; finish(t('event.dogHome'), 50); } if (ev.t > 300) ev.done = true; };
      break;
    }
    case 'gator_pool': {
      if (region !== 'region.white_heron') return { failed: true };
      g.hud.toast(t('event.gator'));
      const n = npc(p.x, p.z); n.behavior = 'cower';
      items.push(g.interact.add({ x: p.x, z: p.z, r: 3, hold: 1, label: () => t('event.callAnimal'), action: () => finish(t('event.gatorDone'), 20) }));
      ev.update = dt => { ev.t += dt; if (ev.t > 120) ev.done = true; };
      break;
    }
    case 'rooster_mayor': {
      if (region !== 'region.saffron_keys') return { failed: true };
      const r = npc(p.x, p.z, { skin: '#c0392b', shirt: '#e8a33a', pants: '#c0392b', shoes: '#f2c14e', hair: '#c0392b', hairStyle: 'bald', build: 0.4, height: 0.32 });
      r.protected = true; r.name = 'The Rooster Mayor';
      g.hud.toast(t('event.rooster'));
      ev.update = dt => { ev.t += dt; r.intent.mx = 1; r.intent.speed = 0.8; if (!r.alive) { g.events.emit('crime', { type: 'harm_protected', x: r.pos.x, z: r.pos.z, offender: c }); ev.done = true; } if (ev.t > 40) finish(''); };
      break;
    }
    case 'drag': {
      if (g.time.nightFactor() < 0.5 || !c.vehicle) return { failed: true };
      const v = g.vehicles.spawn('veh.duro.sandspit_s', p.x, p.z, p.ang); vehs.push(v);
      const d = npc(p.x, p.z); g.player.enterVehicle(d, v, 0); v.ai = null;
      ev.blip = { x: p.x, z: p.z, color: '#d6427e', label: 'R' };
      g.hud.toast(t('event.dragInvite'));
      ev.update = dt => { ev.t += dt; v.ctl.brake = 1; if (ev.t > 60) ev.done = true; };
      items.push(g.interact.add({ x: p.x, z: p.z, r: 10, inVehicle: 'only', onFoot: false, label: () => t('event.dragAccept'), action: () => { ev.done = true; A.startRace('loop_north'); } }));
      break;
    }
    case 'film_shoot': {
      if (!['region.citrine_core', 'region.amber_shore'].includes(region)) return { failed: true };
      for (let i = 0; i < 4; i++) { const n = npc(p.x + rng.range(-5, 5), p.z + rng.range(-5, 5), { ...randomLook(rng), shirt: '#1b1a17' }); n.behavior = i === 0 ? 'dance' : 'idle'; }
      g.hud.toast(t('event.film'));
      ev.update = dt => { ev.t += dt; if (ev.t > 90) finish(''); };
      break;
    }
    case 'chase_cops_npc': {
      const q = spot(120, 220, e => e.kind !== 'dirt'); if (!q) return { failed: true };
      const v = g.vehicles.spawn('veh.duro.sandspit', q.x, q.z, q.ang); vehs.push(v);
      const d = npc(q.x, q.z); g.player.enterVehicle(d, v, 0);
      const cop = g.vehicles.spawn('veh.cbpd.crown', q.x - Math.sin(q.ang) * 14, q.z - Math.cos(q.ang) * 14, q.ang); vehs.push(cop); cop.siren = true;
      const off = npc(cop.pos.x, cop.pos.z, { ...randomLook(rng), shirt: '#1f2f4f', pants: '#1b2333' }); g.player.enterVehicle(off, cop, 0);
      const rnd = { x: q.x + rng.range(-800, 800), z: q.z + rng.range(-800, 800) };
      v.ai = { route: null, routeT: 0, stuck: 0, hint: 1, ri: 0 }; cop.ai = { route: null, routeT: 0, stuck: 0, hint: 1, ri: 0 };
      ev.update = dt => { ev.t += dt; g.police.routeDrive(v, dt, rnd.x, rnd.z); g.police.steerTo(cop, v.pos.x, v.pos.z, 30, dt); if (ev.t > 70) ev.done = true; };
      break;
    }
    case 'ice_cream': {
      if (g.time.nightFactor() > 0.3 || !['region.amber_shore', 'region.white_heron'].includes(region)) return { failed: true };
      const v = g.vehicles.spawn('veh.ice.cream', p.x, p.z, p.ang, { parked: true }); vehs.push(v);
      for (let i = 0; i < 4; i++) npc(p.x + 2 + i * 0.9, p.z + 2);
      items.push(g.interact.add({ x: p.x, z: p.z, r: 4, label: () => t('event.iceCream'), action: () => { if (g.economy.spend(4, 'Chime Van')) { c.health = Math.min(c.maxHealth, c.health + 12); finish(t('event.iceCreamDone')); } } }));
      ev.update = dt => { ev.t += dt; if (ev.t > 120) ev.done = true; };
      break;
    }
    default: return { failed: true };
  }
  return ev;
}
