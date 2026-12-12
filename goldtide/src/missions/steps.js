// Mission step types (doc 7.4: go-to, talk, retrieve, escort, defend, drive, wait, custom hook). Each handler has
// enter(M, step, state) and update(M, step, state, dt) returning 'done', 'goto:<label>', 'fail:<lineKey>' or nothing.
import * as THREE from 'three';
import { t } from '../core/i18n.js';
import { clamp, wrapAngle, lerp, polyLength, resample } from '../core/math.js';
import { VEH_BY_ID } from '../vehicles/vehicle.js';
import { CombatBrain } from '../actors/combat_ai.js';

const P = { x: 0, y: 0, z: 0 };
const near = (M, spec, r) => { const c = M.g.player.char, p = M.pos(spec, P); return Math.hypot(p.x - c.pos.x, p.z - c.pos.z) < r; };
// talking from a car is allowed: a car's center cannot get as close to someone as a person can
const talkR = (M, s) => (s.r || 4) + (M.g.player.char.vehicle || M.npc(s.npc)?.vehicle ? 5 : 0);
// Talking to someone face to face opens the conversation box (every line stays until the player moves on); then
// the map shows where to go next (missions.setTarget). Lines with nobody to face stay subtitles.
const talkTo = (M, s) => {
  if (!s.npc) return M.g.dialogue.play(lineList(M, s.say));
  return M.g.dialogue.talk(lineList(M, s.say)).then(() => { M.showNextOnMap = true; });
};
const lineList = (M, keys) => (keys || []).map(k => { const l = M.line(k); return { who: l.who, text: l.text }; });


// ---------------------------------------------------------------- the arrival scene (story jobs)
const _V = new THREE.Vector3();
const ARRIVAL = {
  begin(M, s, st) {
    const g = M.g, c = g.player.char, d = M.active.def;
    st.phase = c.vehicle ? 'pull' : 'step'; st.t0 = st.t; st.pt = 0; st.cam = null;
    g.cutscene = true; document.body.classList.add('arrival-on');
    document.getElementById('arrival')?.remove(); const el = document.createElement('div'); el.id = 'arrival';
    el.innerHTML = `<div class="ar-bar top"></div><div class="ar-bar bot"></div><div class="ar-title"><div class="e">${d.actLabel || ''}</div><div class="n">${d.title}</div><div class="p">${d.place || ''}</div></div><div class="ar-skip"><kbd>Space</kbd> skip</div>`;
    document.body.appendChild(el); st.el = el;
    requestAnimationFrame(() => el.classList.add('on'));
  },
  // camera: damped toward the wanted framing inside a shot, a hard cut between shots
  shoot(M, st, pos, at, fov, cut) {
    const g = M.g, gr = g.world.groundAt(pos[0], pos[2], 1e9).y + 0.6;
    pos[1] = Math.max(pos[1], gr);
    if (cut || !st.cam) st.cam = { p: [...pos], a: [...at] };
    else for (let i = 0; i < 3; i++) { st.cam.p[i] += (pos[i] - st.cam.p[i]) * 0.08; st.cam.a[i] += (at[i] - st.cam.a[i]) * 0.12; }
    g.cameraRig.setShot({ pos: [...st.cam.p], at: [...st.cam.a], fov, dur: 999, hold: true });
  },
  tick(M, s, st, dt) {
    const g = M.g, c = g.player.char, n = M.npc(s.npc), I = g.input;
    if (I.pressed('skip')) { I.consume('skip'); return this.finish(M, s, st); }
    st.pt += dt;
    const me = c.vehicle ? c.vehicle.pos : c.pos;
    let dx = n.pos.x - me.x, dz = n.pos.z - me.z; const dist = Math.hypot(dx, dz) || 1; dx /= dist; dz /= dist;
    const sx = dz, sz = -dx; // to the right of the line from you to them
    n.intent.faceYaw = Math.atan2(c.pos.x - n.pos.x, c.pos.z - n.pos.z);
    // once you are out of the car they come toward you too, so you meet face to face
    if (!c.vehicle && st.phase !== 'react' && dist > 4.5) { n.intent.mx = -dx; n.intent.mz = -dz; n.intent.speed = dist > 12 ? 2.2 : 1.3; }
    if (st.phase === 'pull') {
      const v = c.vehicle, fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), rx = fz, rz = -fx;
      v.ctl.throttle = 0; v.ctl.brake = 1; v.ctl.handbrake = v.speed < 4;
      if (st.pt > 2.2 && v.speed > 2) v.vel.multiplyScalar(0.8);
      // low by the front wheel, looking back along the car at the driver's door
      this.shoot(M, st, [v.pos.x + fx * 5 + rx * 3.2, v.pos.y + 0.9, v.pos.z + fz * 5 + rz * 3.2], [v.pos.x - fx * 0.5, v.pos.y + 1.1, v.pos.z - fz * 0.5], 50, st.pt < dt * 1.5);
      if (st.pt > 1.6 && v.speed < 1.5 || st.pt > 3) { g.player.exitVehicle(c, true); c.yaw = Math.atan2(dx, dz); st.phase = 'step'; st.pt = 0; }
      return;
    }
    if (st.phase === 'step') {
      // you get out and start toward them: the camera faces you from their side
      c.script = { mx: dx, mz: dz, speed: dist > 6 ? (dist > 14 ? 2.6 : 1.6) : 0, faceYaw: Math.atan2(dx, dz) };
      this.shoot(M, st, [c.pos.x + dx * 3.4 + sx * 1.8, c.pos.y + 1.55, c.pos.z + dz * 3.4 + sz * 1.8], [c.pos.x, c.pos.y + 1.5, c.pos.z], 44, st.pt < dt * 1.5);
      if (st.pt > 2.2) { st.phase = 'look'; st.pt = 0; st.said = false; g.dialogue.play(lineList(M, s.say)).then(() => (st.said = true)); }
      return;
    }
    if (st.phase === 'look') {
      // over your shoulder at them while they speak
      c.script = { mx: dx, mz: dz, speed: dist > 5.5 ? (dist > 12 ? 2.2 : 1.3) : 0, faceYaw: Math.atan2(dx, dz) };
      this.shoot(M, st, [c.pos.x - dx * 2.3 + sx * 0.8, c.pos.y + 1.85, c.pos.z - dz * 2.3 + sz * 0.8], [n.pos.x, n.pos.y + 1.45, n.pos.z], 40, st.pt < dt * 1.5);
      if ((st.said && st.pt > 2.4) || st.pt > 9) { st.phase = 'react'; st.pt = 0; if (s.react) g.dialogue.play(lineList(M, [s.react])); }
      return;
    }
    if (st.phase === 'react') {
      // their face: the moment before they run, fight or give in
      c.script = { mx: 0, mz: 0, speed: 0, faceYaw: Math.atan2(dx, dz) };
      this.shoot(M, st, [n.pos.x - dx * 2.6 - sx * 0.7, n.pos.y + 1.65, n.pos.z - dz * 2.6 - sz * 0.7], [n.pos.x, n.pos.y + 1.55, n.pos.z], 36, st.pt < dt * 1.5);
      if (st.pt > 1.9) return this.finish(M, s, st);
    }
  },
  finish(M, s, st) {
    const g = M.g, c = g.player.char;
    if (c.vehicle) g.player.exitVehicle(c, true);
    this.end(M, st);
    g.dialogue.finish?.();
    return 'done';
  },
  end(M, st) {
    const g = M.g, c = g.player.char;
    c.script = null;
    if (st.el) { const el = st.el; st.el = null; el.classList.remove('on'); setTimeout(() => el.remove(), 400); }
    document.body.classList.remove('arrival-on');
    if (st.phase && st.phase !== 'drive') { g.cameraRig.setShot(null); g.cutscene = false; }
  },
};

export const STEP = {
  goto: {
    enter(M, s) { M.setTarget(s.at, s.marker !== false); },
    update(M, s) {
      const c = M.g.player.char;
      if (s.onFoot && c.vehicle) return;
      if (s.inVehicle && !c.vehicle) return;
      if (s.veh && c.vehicle !== M.veh(s.veh)) return;
      if (s.with && !(M.npc(s.with)?.vehicle === c.vehicle && c.vehicle) && Math.hypot(M.npc(s.with).pos.x - c.pos.x, M.npc(s.with).pos.z - c.pos.z) > 8) return;
      M.pos(s.at, P);
      const d = Math.hypot(P.x - c.pos.x, P.z - c.pos.z);
      if (d < (s.r || 4) && (!s.stop || (c.vehicle ? c.vehicle.speed < 2 : true))) { M.setTarget(null); return 'done'; }
      if (M.active.target) M.pos(s.at, M.active.target);
    },
  },
  enter_vehicle: {
    enter(M, s) { M.setTarget({ veh: s.veh }); },
    update(M, s) { const v = M.veh(s.veh), c = M.g.player.char; if (v) M.pos({ veh: s.veh }, M.active.target); if (v && c.vehicle === v) { M.setTarget(null); return 'done'; } if (!v && c.vehicle) return 'done'; },
  },
  exit_vehicle: { update(M) { if (!M.g.player.char.vehicle) return 'done'; } },
  talk: {
    enter(M, s, st) {
      if (s.npc) { const n = M.npc(s.npc); if (n && !near(M, { npc: s.npc }, talkR(M, s))) { st.approach = true; M.setTarget({ npc: s.npc }); return; } }
      st.p = talkTo(M, s).then(() => (st.done = true));
    },
    update(M, s, st) {
      if (st.approach) {
        if (!M.npc(s.npc)?.alive) return 'done';
        M.pos({ npc: s.npc }, M.active.target);
        if (near(M, { npc: s.npc }, talkR(M, s))) { st.approach = false; M.setTarget(null); talkTo(M, s).then(() => (st.done = true)); }
        return;
      }
      if (s.npc) { const n = M.npc(s.npc), c = M.g.player.char; if (n && !c.vehicle) n.intent.faceYaw = Math.atan2(c.pos.x - n.pos.x, c.pos.z - n.pos.z); }
      if (st.done) return 'done';
    },
  },
  cutscene: {
    enter(M, s, st) {
      const g = M.g;
      if (s.cam) {
        const at = M.pos(s.cam.at || { player: true }), from = s.cam.from ? M.pos(s.cam.from) : null;
        const pos = s.cam.pos ? [at.x + s.cam.pos[0], at.y + s.cam.pos[1], at.z + s.cam.pos[2]] : [at.x + 6, at.y + 3, at.z + 6];
        g.cameraRig.setShot({ pos, at: [at.x, at.y + (s.cam.lookY ?? 1.4), at.z], dur: 999, hold: true, fov: s.cam.fov || 45, from: from ? [from.x, from.y + 3, from.z] : null, move: !!from });
      }
      g.cutscene = true;
      if (g.config.get('skipCinematics')) { st.done = true; return; }
      M.g.dialogue.play(lineList(M, s.say)).then(() => (st.done = true));
      st.minT = s.minT || 0;
    },
    update(M, s, st) { if (st.done && st.t >= (st.minT || 0)) return 'done'; },
    exit(M) { M.g.cameraRig.setShot(null); M.g.cutscene = false; },
  },
  choice: {
    enter(M, s, st) {
      const opts = s.options.filter(o => !o.if || o.if(M.g.flags, M.active.vars, M.g));
      st.opts = opts;
      M.g.dialogue.choose(s.prompt ? M.line(s.prompt).text : '', opts.map(o => ({ text: M.line(o.text).text, tag: o.tag ? M.line(o.tag).text : '' }))).then(i => (st.pick = i));
    },
    update(M, s, st) {
      if (st.waitSay) { if (st.said) return st.next ? 'goto:' + st.next : 'done'; return; }
      if (st.pick === undefined) return;
      const o = st.opts[st.pick];
      if (o.cost && !M.g.economy.spend(o.cost, M.active.def.title)) { M.g.hud.toast(t('toast.noMoney')); st.pick = undefined; STEP.choice.enter(M, s, st); return; }
      for (const [k, v] of Object.entries(o.set || {})) M.g.flags.set(k, v);
      for (const [k, v] of Object.entries(o.add || {})) M.g.flags.add(k, v);
      Object.assign(M.active.vars, o.vars || {});
      if (o.say) { st.waitSay = true; st.next = o.next; M.g.dialogue.play(lineList(M, o.say)).then(() => (st.said = true)); return; }
      return o.next ? 'goto:' + o.next : 'done';
    },
  },
  spawn: { enter(M, s) { for (const n of s.npcs || []) M.spawnNpc(n); for (const v of s.vehicles || []) M.spawnVehicle(v); return 'done'; } },
  despawn: {
    enter(M, s) {
      const g = M.g, m = M.active;
      for (const id of s.npcs || []) { const n = m.npcs.get(id); if (n) { if (n.vehicle) g.player.exitVehicle(n, true); g.characters.remove(n); m.npcs.delete(id); } }
      for (const id of s.vehicles || []) { const v = m.vehicles.get(id); if (v && g.player.char.vehicle !== v) { g.vehicles.remove(v); m.vehicles.delete(id); } }
      return 'done';
    },
  },
  npc: {
    enter(M, s) {
      for (const [id, o] of Object.entries(s.set || {})) {
        const n = M.npc(id); if (!n) continue;
        if (o.behavior) n.behavior = o.behavior;
        if (o.goal) n.goal = M.pos(o.goal, {});
        if (o.runTo !== undefined) n.runTo = o.runTo;
        if (o.driveTo) { n.driveTo = M.pos(o.driveTo, {}); n.arrived = false; n.driveStop = o.stop; n.driveSpeed = o.speed; }
        if (o.chase !== undefined) { n.chase = o.chase; n.chaseSpeed = o.speed; if (!n.driveTo) n.driveTo = { x: 0, z: 0 }; }
        if (o.hostile !== undefined) { n.hostile = o.hostile; if (o.hostile) { n.faction = n.faction === 'civ' ? 'hostile' : n.faction; n.alerted = true; } }
        if (o.alerted) n.alerted = true;
        if (o.enter) { const v = M.veh(o.enter); if (v) { const seat = v.driver ? M.g.player.freeSeat(v) : 0; M.g.player.enterVehicle(n, v, Math.max(0, seat)); if (seat === 0) v.ai = v.ai || { mission: true, route: null, routeT: 0, stuck: 0, pers: { speed: 1, gap: 1, patience: 3 }, panic: 0, honkT: 0 }; } }
        if (o.exit && n.vehicle) M.g.player.exitVehicle(n, true);
        if (o.weapon) { n.arsenal.give(o.weapon); n.arsenal.select(o.weapon); }
        if (o.blip !== undefined) n.blip = o.blip;
      }
      return 'done';
    },
  },
  flag: { enter(M, s) { for (const [k, v] of Object.entries(s.set || {})) M.g.flags.set(k, v); for (const [k, v] of Object.entries(s.add || {})) M.g.flags.add(k, v); Object.assign(M.active.vars, s.vars || {}); return 'done'; } },
  set_time: { enter(M, s) { if (!M.g.time.inWindow(s.hour, (s.hour + 1) % 24)) M.g.time.skipTo(s.hour); return 'done'; } },
  set_weather: { enter(M, s) { M.g.weather.lock(s.id); return 'done'; } },
  give: {
    enter(M, s) {
      const g = M.g, c = g.player.char;
      for (const w of s.weapons || []) { c.arsenal.give(w); if (s.select) c.arsenal.select(w); }
      if (s.cash) g.economy.earn(s.cash, M.active.def.title);
      if (s.armor) c.armor = Math.max(c.armor, s.armor);
      if (s.contact) g.flags.addContact(s.contact);
      if (s.evidence) g.flags.pin(s.evidence.id, M.line(s.evidence.title).text, M.line(s.evidence.text).text);
      return 'done';
    },
  },
  checkpoint: { enter(M) { M.saveCheckpoint(); M.g.hud.toast(t('mission.checkpoint'), 1600); return 'done'; } },
  timer: { enter(M, s) { M.active.timer = s.seconds ? { t: s.seconds, label: s.label, fail: s.fail } : null; return 'done'; } },
  text: { enter(M, s) { const l = M.line(s.line); M.g.events.emit('phone:text', { from: s.from || l.who, text: l.text }); return 'done'; } },
  wait: { update(M, s, st) { if (st.t >= s.seconds) return 'done'; } },
  wait_hours: {
    enter(M, s, st) {
      const g = M.g;
      if (g.time.inWindow(s.from, s.to)) { st.ok = true; return; }
      M.setTarget(null);
      g.dialogue.choose(M.line(s.prompt || 'wait_prompt').text, [{ text: t('mission.waitSkip', { time: s.from + ':00' }) }]).then(() => { g.flow.fadeThen(() => { g.time.skipTo(s.from); st.ok = true; }, 600); });
    },
    update(M, s, st) { if (st.ok) return 'done'; },
  },
  interact: {
    enter(M, s, st) {
      const g = M.g, p = M.pos(s.at, {});
      M.setTarget(s.at);
      st.item = g.interact.add({ x: p.x, z: p.z, y: p.y, r: s.r || 2.4, hold: s.hold || 0, priority: 8, label: () => M.line(s.prompt || s.label2 || s.label).text, action: () => (st.done = true), enabled: c => (!s.onFoot || !c.vehicle) && (!s.needAim || c.intent.aim) });
    },
    update(M, s, st) { if (st.item && s.at.npc) { const p = M.pos(s.at); st.item.x = p.x; st.item.z = p.z; } if (st.done) { M.setTarget(null); return 'done'; } },
    exit(M, s, st) { if (st.item) M.g.interact.remove(st.item); },
  },
  photo: {
    enter(M, s, st) { M.setTarget(s.at); st.armed = false; M.g.hud.setMeter(0); },
    update(M, s, st) {
      const g = M.g, c = g.player.char, p = M.pos(s.at, P);
      const d = Math.hypot(p.x - c.pos.x, p.z - c.pos.z);
      const cam = g.camera, dir = new THREE.Vector3(); cam.getWorldDirection(dir);
      const to = new THREE.Vector3(p.x - cam.position.x, p.y + 1 - cam.position.y, p.z - cam.position.z).normalize();
      const framed = d < (s.maxDist || 25) && dir.dot(to) > 0.94;
      g.hud.setMeter(framed ? 1 : clamp(1 - d / 60, 0, 0.8));
      if (framed && (g.input.pressed('photo') || g.input.pressed('interact') || g.input.pressed('fire'))) { for (const a of ['photo', 'interact', 'fire']) g.input.consume(a); g.audio?.ui('shutter'); g.hud.setMeter(null); M.setTarget(null); if (s.evidence) g.flags.pin(s.evidence.id, M.line(s.evidence.title).text, M.line(s.evidence.text).text); return 'done'; }
    },
  },
  record: {
    enter(M, s, st) { st.q = 0; M.setTarget({ npc: s.npc }); M.g.hud.setMeter(0); },
    update(M, s, st, dt) {
      const g = M.g, c = g.player.char, n = M.npc(s.npc);
      if (!n || !n.alive) return 'fail:' + (s.fail || 'f_target');
      M.pos({ npc: s.npc }, M.active.target);
      const d = Math.hypot(n.pos.x - c.pos.x, n.pos.z - c.pos.z);
      const quality = d < s.maxDist ? clamp(1.25 - d / s.maxDist, 0, 1) * (c.vehicle ? 0.4 : 1) * (g.weather.cur.rain > 0.5 ? 0.6 : 1) : 0;
      st.q += dt * quality;
      g.hud.setMeter(st.q / s.seconds, quality < 0.3);
      g.hud.el.objMeta.textContent = quality > 0 ? t('mission.recording', { pct: Math.round(quality * 100) }) : t('mission.tooFar');
      if (st.q >= s.seconds) { g.hud.setMeter(null); M.setTarget(null); return 'done'; }
    },
  },
  escort: {
    enter(M, s, st) { st.panic = 0; M.setTarget(s.to); st.off1 = M.g.events.on('vehicle:impact', e => { if (e.v === M.g.player.char.vehicle) st.panic += Math.min(0.35, e.speed * 0.025); }); st.off2 = M.g.events.on('weapon:fired', () => (st.panic += 0.04)); },
    update(M, s, st, dt) {
      const g = M.g, n = M.npc(s.npc), c = g.player.char;
      if (!n || !n.alive) return 'fail:' + (s.fail || 'f_escort');
      const together = n.vehicle ? n.vehicle === c.vehicle : Math.hypot(n.pos.x - c.pos.x, n.pos.z - c.pos.z) < 10;
      if (s.panic) {
        const v = c.vehicle;
        if (v && v.speed > 32) st.panic += dt * 0.05;
        st.panic = Math.max(0, st.panic - dt * 0.03);
        g.hud.setMeter(clamp(st.panic, 0, 1), st.panic > 0.6);
        g.hud.el.objMeta.textContent = t('mission.panic', { name: n.name });
        if (st.panic > 0.6 && !st.warned) { st.warned = true; g.dialogue.say(n.name, M.line(s.panicLine || 'panic').text); }
        if (st.panic < 0.4) st.warned = false;
        if (st.panic >= 1) return 'fail:' + (s.panicFail || 'f_panic');
      }
      if (!together) { g.hud.el.objMeta.textContent = t('mission.waitFor', { name: n.name }); return; }
      M.pos(s.to, M.active.target);
      if (Math.hypot(M.active.target.x - c.pos.x, M.active.target.z - c.pos.z) < (s.r || 8) && (!c.vehicle || c.vehicle.speed < 3)) { g.hud.setMeter(null); M.setTarget(null); if (n.vehicle) g.player.exitVehicle(n, true); return 'done'; }
    },
    exit(M, s, st) { st.off1?.(); st.off2?.(); M.g.hud.setMeter(null); },
  },
  chase: {
    enter(M, s, st) { st.far = 0; const n = M.npc(s.npc); if (n) { n.blip = true; if (!n.vehicle) n.behavior = 'flee'; } },
    update(M, s, st, dt) {
      const g = M.g, n = M.npc(s.npc), c = g.player.char;
      if (!n) return 'done';
      if (!n.alive || n.downed || n.knockT > 0 || (n.vehicle && n.vehicle.destroyed)) { n.behavior = 'cower'; return 'done'; }
      M.setTarget({ npc: s.npc }, false);
      const d = Math.hypot(n.pos.x - c.pos.x, n.pos.z - c.pos.z);
      if (!n.vehicle && d < (s.catch || 1.8) && !c.vehicle) { n.behavior = 'cower'; n.knockT = 1.2; g.events.emit('combat:takedown', { attacker: c, target: n, lethal: false }); return 'done'; }
      if (n.vehicle && n.vehicle.speed < 1.5 && d < 8 && st.t > 4) { g.player.exitVehicle(n, true); n.behavior = 'cower'; return 'done'; }
      st.far = d > (s.escape || 180) ? st.far + dt : 0;
      if (st.far > (s.escapeTime || 8)) return 'fail:' + (s.fail || 'f_escaped');
      g.hud.setMeter(clamp(1 - d / (s.escape || 180), 0, 1), d > (s.escape || 180) * 0.7);
    },
  },
  fight: {
    enter(M, s, st) {
      for (const def of s.spawn || []) { const n = M.spawnNpc({ behavior: 'fight', faction: 'hostile', hostile: true, ...def }); n.alerted = true; }
      st.ids = s.group || (s.spawn || []).map(d => d.id);
      for (const id of st.ids) { const n = M.npc(id); if (n) { n.hostile = true; n.alerted = true; if (n.behavior !== 'fight') n.behavior = 'fight'; if (!n.brain) n.brain = new CombatBrain(M.g, n, 'crew'); } }
      M.allowsSetpiece = !!s.setpiece;
    },
    update(M, s, st) {
      const alive = st.ids.map(id => M.npc(id)).filter(n => n && n.alive && !n.downed && n.health > n.maxHealth * 0.15);
      for (const n of alive) if (n.health < n.maxHealth * 0.3 && s.retreat) { n.behavior = 'flee'; }
      const fighting = alive.filter(n => n.behavior === 'fight');
      M.g.hud.el.objMeta.textContent = t('mission.hostilesLeft', { n: fighting.length });
      if (s.survive ? st.t >= s.survive : fighting.length === 0) { M.allowsSetpiece = false; return 'done'; }
    },
  },
  stealth_begin: {
    enter(M, s) { M.active.stealth = { ...s, sus: 0 }; M.g.hud.setMeter(0); return 'done'; },
  },
  stealth_end: { enter(M) { M.active.stealth = null; M.g.hud.setMeter(null); return 'done'; } },
  require_tag: {
    enter(M, s) { const c = M.g.player.char; if (c.tags?.has(s.tag)) return 'done'; if (s.at) M.setTarget(s.at); },
    update(M, s) { const c = M.g.player.char; if (c.tags?.has(s.tag)) { M.setTarget(null); return 'done'; } },
  },
  lose_wanted: { update(M) { if (M.g.wanted.level === 0) return 'done'; } },
  // follow a target at a distance without spooking it (doc 4.7.6: "a short tail through Westyard at night")
  tail: {
    enter(M, s, st) { st.lost = 0; st.close = 0; const n = M.npc(s.npc); if (n) n.blip = true; },
    update(M, s, st, dt) {
      const g = M.g, n = M.npc(s.npc), c = g.player.char;
      if (!n || !n.alive) return 'done';
      const p = n.vehicle ? n.vehicle.pos : n.pos, me = c.vehicle ? c.vehicle.pos : c.pos;
      const d = Math.hypot(p.x - me.x, p.z - me.z);
      M.setTarget({ x: p.x, z: p.z }, false);
      st.lost = d > (s.max || 150) ? st.lost + dt : 0;
      st.close = d < (s.min || 14) ? st.close + dt : Math.max(0, st.close - dt);
      g.hud.setMeter(clamp(st.close / 4, 0, 1), true);
      g.hud.el.objMeta.textContent = d > (s.max || 150) * 0.8 ? t('mission.tailFar') : d < (s.min || 14) * 1.3 ? t('mission.tailClose') : t('mission.tailGood');
      if (st.lost > (s.lose || 10)) return 'fail:' + (s.fail || 'f_lost');
      if (st.close > 4) return s.spooked ? 'goto:' + s.spooked : 'fail:' + (s.spookFail || 'f_spooked');
      if (n.arrived || (s.at && Math.hypot(M.pos(s.at).x - p.x, M.pos(s.at).z - p.z) < 10)) { g.hud.setMeter(null); M.setTarget(null); return 'done'; }
    },
    exit(M) { M.g.hud.setMeter(null); },
  },
  lose_tail: {
    enter(M, s, st) { st.clear = 0; },
    update(M, s, st, dt) {
      const g = M.g, c = g.player.char;
      const tails = (s.npcs || []).map(id => M.npc(id)).filter(n => n && n.alive);
      let closest = 1e9;
      for (const n of tails) { const p = n.vehicle ? n.vehicle.pos : n.pos; closest = Math.min(closest, Math.hypot(p.x - c.pos.x, p.z - c.pos.z)); }
      st.clear = closest > (s.dist || 160) ? st.clear + dt : 0;
      g.hud.setMeter(clamp(st.clear / (s.time || 8), 0, 1));
      if (!tails.length || st.clear >= (s.time || 8)) { for (const n of tails) { n.chase = false; n.behavior = 'idle'; } g.hud.setMeter(null); return 'done'; }
    },
  },
  switch: { enter(M, s) { const g = M.g; if (g.player.char.id !== s.to) { g.player.setActive(s.to); g.partner?.adopt(g.player.other); g.world.terrainR.warm(g.player.char.pos.x, g.player.char.pos.z); } return 'done'; } },
  partner: { enter(M, s) { const g = M.g; g.flags.set('partner_unlocked', true); if (s.join) g.partner?.teleportNear(); if (s.order) g.partner.order = s.order; return 'done'; } },
  teleport: {
    enter(M, s) {
      const g = M.g, c = g.player.char, p = M.pos(s.to);
      if (c.vehicle && !s.keepVehicle) g.player.exitVehicle(c, true);
      if (c.vehicle) { c.vehicle.pos.set(p.x, p.y, p.z); c.vehicle.yaw = s.yaw ?? c.vehicle.yaw; c.vehicle.vel.set(0, 0, 0); c.vehicle.prevPos.copy(c.vehicle.pos); }
      else { const gr = g.world.findGround(p.x, p.z, 10); c.pos.set(gr.x, gr.y, gr.z); c.prevPos.copy(c.pos); if (s.yaw !== undefined) c.yaw = s.yaw; }
      g.world.terrainR.warm(p.x, p.z);
      if (s.partner) g.partner?.teleportNear();
      return 'done';
    },
  },
  fade: { enter(M, s, st) { M.g.flow.fadeThen(() => (st.done = true), s.ms || 700); }, update(M, s, st) { if (st.done) return 'done'; } },
  // a true condition jumps to `then`; a false one falls through to the next step
  branch: { enter(M, s) { return s.if(M.g.flags, M.active.vars, M.g) ? 'goto:' + s.then : 'skip'; } },
  jump: { enter() {}, update(M, s) { return 'goto:' + s.to; } },
  label: { enter() { return 'done'; } },
  fail: { enter(M, s) { M.fail(s.reason); } },
  outfit: { enter(M, s) { M.g.places.wear(M.g.player.char, s.id); return 'done'; } },
  wait_until: {
    update(M, s, st) {
      const g = M.g;
      if (s.npcArrived) { const n = M.npc(s.npcArrived); if (!n || n.arrived || (n.goal && Math.hypot(n.goal.x - n.pos.x, n.goal.z - n.pos.z) < 2)) return 'done'; }
      if (s.near) { const n = M.npc(s.near.npc); if (n && Math.hypot(n.pos.x - g.player.char.pos.x, n.pos.z - g.player.char.pos.z) < s.near.r) return 'done'; }
      if (s.seconds && st.t >= s.seconds) return 'done';
    },
  },
  // ---------------------------------------------------------------- story jobs (challenges #51-#60)
  // a car for the drive: the one you sit in, or one parked on the nearest street (it stays yours afterwards)
  need_car: {
    enter(M, s) {
      const g = M.g, c = g.player.char;
      if (c.vehicle && c.vehicle.kind !== 'boat' && c.vehicle.kind !== 'heli') return 'done';
      const n = g.world.roads.nearestEdge(c.pos.x, c.pos.z, 300);
      let x = c.pos.x + 5, z = c.pos.z + 5, yaw = c.yaw;
      if (n) { const p = g.world.roads.pointOnEdge(n.edge, n.s, n.edge.halfW * 0.5); x = p.x; z = p.z; yaw = p.ang; }
      M.spawnVehicle({ id: 'jobcar', spec: s.spec || 'veh.amboola.monarch', paint: s.paint || '#1b1d24', at: { x, z, _snap: [x, z] }, yaw, keep: true });
      M.setTarget({ veh: 'jobcar' });
    },
    update(M) { const c = M.g.player.char; if (c.vehicle) { M.setTarget(null); return 'done'; } if (M.veh('jobcar')) M.pos({ veh: 'jobcar' }, M.active.target); },
  },
  // Drive to the target; on arrival a short scene plays: the car pulls up, you get out and walk toward them, the
  // camera looks over your shoulder at them while they talk, then cuts to their face for the reaction.
  arrive: {
    enter(M, s, st) { st.phase = 'drive'; M.setTarget({ npc: s.npc }); },
    update(M, s, st, dt) {
      const g = M.g, c = g.player.char, n = M.npc(s.npc);
      if (!n) return 'done';
      if (st.phase === 'drive') {
        M.pos({ npc: s.npc }, M.active.target);
        const me = c.vehicle ? c.vehicle.pos : c.pos;
        if (Math.hypot(n.pos.x - me.x, n.pos.z - me.z) > (s.r || 26)) return;
        M.setTarget(null);
        if (g.config.get('skipCinematics')) { if (c.vehicle) g.player.exitVehicle(c, true); return 'done'; }
        ARRIVAL.begin(M, s, st);
      }
      return ARRIVAL.tick(M, s, st, dt);
    },
    exit(M, s, st) { ARRIVAL.end(M, st); },
  },
  race: {
    enter(M, s, st) {
      const g = M.g;
      const line = s.track === 'speedway' ? g.world.roads.speedwayLine : s.path;
      const L = polyLength(line);
      st.path = resample(line, 4); st.L = L;
      const NP = st.path.length - 1;
      st.gates = []; const n = s.gates || 10;
      // a closed circuit's last gate is the start line; a point-to-point race ends at the last point
      for (let i = 1; i <= n; i++) st.gates.push(s.open ? Math.min(NP, Math.floor(NP * i / n)) : Math.floor(NP * i / n) % NP);
      st.racers = [];
      // grid: circuits line up behind the start line; point-to-point races stack two abreast with the player at the back
      const total = 1 + (s.opponents || []).length, rows = Math.ceil(total / 2);
      const gridAt = k => s.open ? st.path[Math.min(NP, (rows - 1 - Math.floor(k / 2)) * 3)] : st.path[(NP - k * 3 + st.path.length) % NP];
      const headAt = p0 => { const i = st.path.indexOf(p0), p1 = st.path[Math.min(NP, i + 2)] || st.path[1]; return Math.atan2(p1[0] - p0[0], p1[1] - p0[1]); };
      const pv = g.player.char.vehicle;
      if (pv) {
        const slot = s.open ? total - 1 : 0, p0 = gridAt(slot), yaw = headAt(p0), off = s.open ? (slot % 2 ? 2.6 : -2.6) : 0;
        const x = p0[0] + Math.cos(yaw) * off, z = p0[1] - Math.sin(yaw) * off;
        pv.pos.set(x, g.world.groundAt(x, z).y + 0.2, z); pv.yaw = yaw; pv.vel.set(0, 0, 0); pv.prevPos.copy(pv.pos);
      }
      st.racers.push({ v: pv, player: true, gate: 0, lap: 0, done: false });
      (s.opponents || []).forEach((o, i) => {
        const slot = s.open ? i : i + 1, p0 = gridAt(slot), off = s.open ? (slot % 2 ? 2.6 : -2.6) : (i % 2 ? 3 : -3);
        const yaw = headAt(p0);
        const v = g.vehicles.spawn(o.spec, p0[0] + Math.cos(yaw) * off, p0[1] - Math.sin(yaw) * off, yaw, { mission: M.active.def.id, paint: o.paint });
        if (o.id) M.active.vehicles.set(o.id, v);
        const drv = M.spawnNpc({ id: (o.id || 'racer' + i) + '_drv', cast: o.cast || 'racer', at: { x: v.pos.x, z: v.pos.z } });
        g.player.enterVehicle(drv, v, 0);
        v.ai = { race: true };
        st.racers.push({ v, skill: o.skill || 0.9, dirty: !!o.dirty, gate: 0, lap: 0, done: false, id: o.id });
      });
      st.count = 3.5; st.finished = 0;
      M.g.hud.setObjective(M.line(s.obj || 'race').text, '', t('mission.race'));
    },
    update(M, s, st, dt) {
      const g = M.g;
      const laps = s.laps || 1;
      if (st.count > 0) {
        st.count -= dt;
        for (const r of st.racers) if (r.v) { r.v.ctl.throttle = 0; r.v.ctl.brake = 1; r.v.vel.set(0, 0, 0); }
        const n = Math.ceil(st.count);
        if (n !== st.lastN && n <= 3 && n > 0) { st.lastN = n; g.hud.banner('', String(n), '', 800); g.audio?.ui('beep'); }
        if (st.count <= 0) { g.hud.banner('', 'GO', '', 900); g.audio?.ui('go'); }
        return;
      }
      const P2 = st.path, N = P2.length - 1;
      for (const r of st.racers) {
        if (!r.v || r.done) continue;
        const gi = st.gates[r.gate % st.gates.length], gp = P2[gi];
        if (Math.hypot(gp[0] - r.v.pos.x, gp[1] - r.v.pos.z) < (s.gateR || 16)) {
          r.gate++;
          if (r.gate % st.gates.length === 0) { r.lap++; if (r.player && r.lap < laps) g.hud.toast(t('mission.lap', { n: r.lap + 1, of: laps })); }
          if (r.lap >= laps) { r.done = true; r.place = ++st.finished; }
        }
        if (r.player) continue;
        // AI: look ahead along the path, slow for curvature
        let best = 0, bd = 1e9;
        for (let k = 0; k < N; k += 2) { const q = P2[k]; const d = (q[0] - r.v.pos.x) ** 2 + (q[1] - r.v.pos.z) ** 2; if (d < bd) { bd = d; best = k; } }
        const look = Math.round(clamp(4 + r.v.speed * 0.25, 4, 12));
        const at = k => (s.open ? P2[Math.min(N, k)] : P2[k % N]);
        const a = at(best + look), b = at(best + look * 2), c = at(best + look * 3);
        const turn = Math.abs(wrapAngle(Math.atan2(c[0] - b[0], c[1] - b[1]) - Math.atan2(b[0] - a[0], b[1] - a[1])));
        let vt = r.v.spec.topSpeed * r.skill * (1 - clamp(turn * 1.6, 0, 0.55));
        // dirty driver (doc 4.7.2: a cheap bump on the last lap) leans on the player
        let tx = a[0], tz = a[1];
        const pv = st.racers[0].v;
        if (r.dirty && r.lap >= laps - 1 && pv && Math.hypot(pv.pos.x - r.v.pos.x, pv.pos.z - r.v.pos.z) < 14) { tx = pv.pos.x; tz = pv.pos.z; vt *= 1.08; }
        const err = wrapAngle(Math.atan2(tx - r.v.pos.x, tz - r.v.pos.z) - r.v.yaw);
        r.v.ctl.steer = clamp(err * 2.4, -1, 1);
        const ev = vt - r.v.speedSigned;
        r.v.ctl.throttle = ev > 0 ? clamp(ev * 0.5, 0.2, 1) : 0; r.v.ctl.brake = ev < -2 ? clamp(-ev * 0.2, 0.1, 1) : 0; r.v.ctl.handbrake = false;
      }
      // standings
      const prog = r => r.lap * st.gates.length + r.gate + (r.done ? 1000 - r.place : 0);
      const order = [...st.racers].sort((a, b) => prog(b) - prog(a));
      const me = st.racers[0];
      const pos = order.indexOf(me) + 1;
      g.hud.el.objMeta.textContent = t('mission.standing', { pos, of: st.racers.length, lap: Math.min(laps, me.lap + 1), laps });
      if (s.gps !== false) M.setTarget({ x: P2[st.gates[me.gate % st.gates.length]][0], z: P2[st.gates[me.gate % st.gates.length]][1] });
      if (me.done) {
        M.setTarget(null);
        M.active.vars.racePlace = me.place;
        for (const r of st.racers) if (!r.player && r.v) { r.v.ctl.throttle = 0; r.v.ctl.brake = 0.5; }
        if (me.place <= (s.finishPos || 1)) return s.placeLabels?.[me.place] ? 'goto:' + s.placeLabels[me.place] : 'done';
        return s.lose ? 'goto:' + s.lose : 'fail:' + (s.fail || 'f_race');
      }
    },
  },
};

// The stealth monitor runs every tick while a mission has `stealth` set (doc 6.1: a stance plus noise and light).
export function stealthTick(M, dt) {
  const m = M.active, S = m?.stealth; if (!S) return;
  const g = M.g, c = g.player.char;
  let maxS = 0;
  const watchers = [...m.npcs.values()].filter(n => n.alive && !n.downed && (n.watch || (S.watchers || []).includes(n.id)) && !n.alerted);
  const inRect = (r, x, z) => x > r[0] && x < r[2] && z > r[1] && z < r[3];
  const restricted = (S.restricted || []).some(r => inRect(r, c.pos.x, c.pos.z));
  const speed = Math.hypot(c.vel.x, c.vel.z);
  let sus = 0;
  if (speed > 4.6) sus += 0.8;
  if (c.intent.aim || (c.arsenal.weapon.slot !== 'melee' && c.holster === false)) sus += 2.2;
  if (c.stance === 'crouch' && speed > 0.3) sus += 0.35;
  if (restricted) sus += 1.1;
  if (S.dress && !c.tags?.has(S.dress)) sus += 0.6;
  if (c.tags?.has('foam_hat')) sus += S.foamHat ?? 0.15;
  for (const n of watchers) {
    const dx = c.pos.x - n.pos.x, dz = c.pos.z - n.pos.z, d = Math.hypot(dx, dz);
    const range = (S.range || 14) * (c.stance === 'crouch' ? 0.6 : 1) * (g.world.night > 0.6 ? 0.8 : 1);
    const facing = (dx * Math.sin(n.yaw) + dz * Math.cos(n.yaw)) / (d || 1);
    const seen = d < range && facing > (S.cone ?? 0.3) && !g.world.colliders.raycast(n.pos.x, n.pos.y + 1.6, n.pos.z, dx / d, 0, dz / d, d, k => k.tag === 'building' || k.tag === 'wall' || k.tag === 'landmark');
    if (seen && sus > 0) n.suspicion = (n.suspicion || 0) + sus * (S.rate || 0.5) * dt * (1.2 - d / range);
    else n.suspicion = Math.max(0, (n.suspicion || 0) - dt * (S.decay || 0.18));
    if (seen && d < 6 && n.behavior !== 'fight') n.intent.faceYaw = Math.atan2(dx, dz);
    maxS = Math.max(maxS, n.suspicion);
    if (n.suspicion >= 1) {
      n.alerted = true;
      g.hud.setMeter(1, true);
      g.events.emit('mission:alert', { npc: n });
      const r = S.onAlert || 'fail:f_spotted';
      if (r === 'wanted') { g.events.emit('crime:reported', { type: 'trespass', x: c.pos.x, z: c.pos.z, offender: c }); m.stealth = null; m.score.ghost = false; g.hud.setMeter(null); return null; }
      if (r === 'hostile') { for (const w of watchers) { w.alerted = true; if (w.brain) { w.behavior = 'fight'; w.hostile = true; } } m.stealth = null; return null; }
      m.stealth = null; m.score.ghost = false;
      return r;
    }
  }
  S.sus = maxS;
  g.hud.setMeter(clamp(maxS, 0, 1), maxS > 0.6);
  return null;
}
