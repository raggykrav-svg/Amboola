// MissionService (doc 4.8, 7.4): missions are graphs of steps from data/missions/*.js, never one script per mission.
// Shared rules: checkpoints after the briefing, after setup and before extract; a one-sentence fail reason;
// a debrief with time, damage, civilian harm and a ghost bonus; replay after completion.
import * as THREE from 'three';
import { STEP, stealthTick } from './steps.js';
import { CAST } from '../../data/missions/cast.js';
import { STORY_INDEX } from '../../data/catalog/story_index.js';
import { Character } from '../actors/character.js';
import { CombatBrain } from '../actors/combat_ai.js';
import { LANDMARK_POS } from '../../data/world/layout.js';
import { registerStrings, t } from '../core/i18n.js';
import { clamp, wrapAngle } from '../core/math.js';
import { translateData } from '../world/solara_to_dubai.js';
import { VEH_BY_ID } from '../vehicles/vehicle.js';

export class MissionService {
  constructor(game, defs) {
    // the story's places were written for Solara: translate them onto Dubai once
    for (const d of defs) translateData(d);
    this.g = game; this.defs = new Map(defs.map(d => [d.id, d]));
    for (const d of defs) registerStrings(Object.fromEntries(Object.entries(d.lines || {}).map(([k, v]) => [`${d.id}.${k}`, Array.isArray(v) ? v[1] : v])));
    this.done = new Set(); this.active = null; this.tracked = null;
    this.allowsSetpiece = false;
    game.events.on('actor:hurt', e => this.onHurt(e));
    game.events.on('weapon:fired', e => { const m = this.active; if (m && e.shooter?.isPlayerSide && e.w.mode !== 'melee' && e.w.mode !== 'tool') m.vars.shotInZone = true; });
    game.events.on('explosion', e => { const m = this.active; if (m && e.source?.isPlayerSide) m.vars.explosion = true; });
    game.save.register('missions', { save: () => ({ done: [...this.done] }), load: s => { this.done = new Set(s?.done || []); } });
    this.startT = 0;
  }
  // Activities (races) add short-lived mission definitions at runtime.
  addDef(d) { this.defs.set(d.id, d); registerStrings(Object.fromEntries(Object.entries(d.lines || {}).map(([k, v]) => [`${d.id}.${k}`, Array.isArray(v) ? v[1] : v]))); return d; }
  // ------------------------------------------------------------------ catalog
  status(id) {
    if (this.active?.def.id === id) return 'active';
    if (this.done.has(id)) return 'done';
    const d = this.defs.get(id);
    if (!d) return 'unbuilt';
    return (d.requires || []).every(r => this.done.has(r)) ? 'available' : 'locked';
  }
  available() { return [...this.defs.values()].filter(d => !d.activity && !d.challenge && this.status(d.id) === 'available'); }
  completedList() { return [...this.done].map(id => ({ id, title: this.defs.get(id)?.title || id, lead: this.defs.get(id)?.leadName || '' })); }
  lastTitle() { return this.active ? this.active.def.title : ''; }
  knowsPlace(poiId) { return [...this.defs.values()].some(d => (this.status(d.id) === 'available' || this.done.has(d.id)) && JSON.stringify(d.start || {}).includes(poiId)); }
  skipTo(id) { for (const d of this.defs.values()) { if (d.id === id) break; this.done.add(d.id); this.applyRewards(d, true); } }
  trackStart(id) { const d = this.defs.get(id); if (!d) return; const p = this.pos(d.start); this.g.setWaypoint(p.x, p.z); this.tracked = id; }
  // ------------------------------------------------------------------ positions
  pos(spec, out = { x: 0, y: 0, z: 0 }) {
    const g = this.g;
    if (!spec) { const c = g.player.char; out.x = c.pos.x; out.z = c.pos.z; out.y = c.pos.y; return out; }
    let x = 0, z = 0, y;
    if (spec.poi) { const p = g.world.pois.find(q => q.id === spec.poi); x = p.x; z = p.z; }
    else if (spec.lm) { const p = LANDMARK_POS[spec.lm]; x = p[0]; z = p[1]; }
    else if (spec.npc) { const n = this.npc(spec.npc); if (n) { x = n.pos.x; z = n.pos.z; y = n.pos.y; } }
    else if (spec.veh) { const v = this.veh(spec.veh); if (v) { x = v.pos.x; z = v.pos.z; y = v.pos.y; } }
    else if (spec.player) { const c = g.player.char; x = c.pos.x; z = c.pos.z; }
    else { x = spec.x; z = spec.z; }
    x += spec.dx || 0; z += spec.dz || 0;
    // fixed places are authored by hand: nudge any that landed inside a building out to its wall (cached)
    if (spec.poi || spec.lm || (spec.x !== undefined && !spec.npc && !spec.veh)) {
      if (!spec._snap) { const q = g.world.reachable(x, z, !!spec.water); spec._snap = [q.x, q.z]; }
      x = spec._snap[0]; z = spec._snap[1];
    }
    out.x = x; out.z = z; out.y = spec.y ?? y ?? g.world.standAt(x, z).y;
    return out;
  }
  npc(id) { return this.active?.npcs.get(id); }
  veh(id) { return this.active?.vehicles.get(id); }
  line(key) { const d = this.active?.def || this._def; const v = d?.lines?.[key]; return v ? { who: Array.isArray(v) ? v[0] : '', text: t(`${d.id}.${key}`) } : { who: '', text: key }; }
  // ------------------------------------------------------------------ lifecycle
  start(id, o = {}) {
    const g = this.g, d = this.defs.get(id);
    if (!d || this.active) return false;
    if (g.wanted.level > 0 && !o.force) { g.hud.toast(t('mission.loseHeatFirst')); return false; }
    this._def = d;
    const m = this.active = { def: d, i: -1, step: null, st: null, npcs: new Map(), vehicles: new Map(), items: new Set(), timer: null, cp: null,
      score: { t0: g.simTime, damage: 0, civ: 0, ghost: true, ghostBonus: d.ghostBonus || 0 }, warn: {}, allowSwitch: !!d.allowSwitch, labels: {}, replay: !!o.replay, vars: {} };
    m.trace = [];
    d.steps.forEach((s, i) => { if (s.label) m.labels[s.label] = i; });
    g.markers.clear('start:');
    // the right lead for the job (doc: missions lock or spotlight one character)
    if (d.lead && g.player.char.id !== d.lead) { g.player.setActive(d.lead); g.partner?.adopt(g.player.other); g.world.terrainR.warm(g.player.char.pos.x, g.player.char.pos.z); }
    if (d.partner && g.flags.get('partner_unlocked')) g.partner?.teleportNear?.();
    if (d.time && !g.time.inWindow(d.time[0], d.time[1])) g.time.skipTo(d.time[0]);
    if (d.weather) g.weather.lock(d.weather);
    g.hud.banner(d.actLabel || '', d.title, d.subtitle || '', 3800);
    g.events.emit('mission:start', { id });
    this.saveCheckpoint();
    if (!o.skipEnter) this.next();
    return true;
  }
  next(label) {
    const m = this.active; if (!m) return;
    if (m.step) STEP[m.step.type]?.exit?.(this, m.step, m.st);
    m.i = label !== undefined ? (m.labels[label] ?? m.i + 1) : m.i + 1;
    if (m.i >= m.def.steps.length) return this.complete();
    m.step = m.def.steps[m.i];
    m.trace.push(m.i);
    const H = STEP[m.step.type];
    if (!H) { console.error('[missions] unknown step', m.step.type); return this.next(); }
    m.st = { t: 0 };
    if (m.step.obj) this.g.hud.setObjective(this.line(m.step.obj).text, '', this.g.player.char.name);
    else if (m.step.type !== 'talk' && m.step.type !== 'cutscene') { /* keep the previous objective line */ }
    const r = H.enter?.(this, m.step, m.st);
    if (!this.active || this.active !== m || m.failed) return;
    if (r === 'done') this.next(m.step.then);
    else if (r === 'skip') this.next();
    else if (typeof r === 'string' && r.startsWith('goto:')) this.next(r.slice(5));
    else if (typeof r === 'string' && r.startsWith('fail:')) this.fail(r.slice(5));
  }
  update(dt) {
    const g = this.g, m = this.active;
    this.updateStartMarkers();
    if (!m || m.failed || !m.step) return;
    this.npcBrains(dt);
    if (g.wanted.level > 0) m.score.ghost = false;
    const sr = stealthTick(this, dt);
    if (sr) { if (sr.startsWith('fail:')) return this.fail(sr.slice(5)); if (sr.startsWith('goto:')) return this.next(sr.slice(5)); }
    if (!this.active) return;
    // mission-wide fail conditions
    for (const f of m.def.fail || []) if (this.checkFail(f, dt)) return;
    if (m.timer) {
      m.timer.t -= dt;
      g.hud.el.objMeta.textContent = `${Math.max(0, Math.ceil(m.timer.t / 60))}:${String(Math.max(0, Math.ceil(m.timer.t) % 60)).padStart(2, '0')} · ${this.line(m.timer.label).text}`;
      if (m.timer.t <= 0) { const f = m.timer.fail; m.timer = null; return f.startsWith('goto:') ? this.next(f.slice(5)) : this.fail(f); }
    }
    const H = STEP[m.step.type];
    m.st.t += dt;
    const r = H.update?.(this, m.step, m.st, dt);
    if (r === 'done') this.next(m.step.then);
    else if (typeof r === 'string' && r.startsWith('goto:')) this.next(r.slice(5));
    else if (typeof r === 'string' && r.startsWith('fail:')) this.fail(r.slice(5));
  }
  checkFail(f, dt) {
    const g = this.g, m = this.active;
    if (f.from && m.i < (m.labels[f.from] ?? 0)) return false;
    if (f.until && m.i >= (m.labels[f.until] ?? 999)) return false;
    if (f.type === 'npc_dead') { const n = this.npc(f.npc); if (n && !n.alive) { this.fail(f.reason); return true; } }
    else if (f.type === 'vehicle_destroyed') { const v = this.veh(f.veh); if (v && v.destroyed) { this.fail(f.reason); return true; } }
    else if (f.type === 'abandon') {
      const target = this.pos(f.target); const c = g.player.char;
      const far = Math.hypot(target.x - c.pos.x, target.z - c.pos.z) > (f.dist || 200);
      m.warn[f.reason] = far ? (m.warn[f.reason] || 0) + dt : 0;
      if (far && m.warn[f.reason] > 0 && m.warn[f.reason] < dt * 1.5) g.hud.toast(t('mission.returnWarn'));
      if (m.warn[f.reason] > (f.seconds || 20)) { this.fail(f.reason); return true; }
    } else if (f.type === 'no_guns') {
      // a weapon fired inside a protected place: warning, then fail (doc: "warning first if weapons are fired")
      if (m.vars.shotInZone) { m.vars.gunWarn = (m.vars.gunWarn || 0) + 1; m.vars.shotInZone = false; if (m.vars.gunWarn >= (f.warnings || 2)) { this.fail(f.reason); return true; } g.hud.toast(this.line(f.warn || f.reason).text); }
    } else if (f.type === 'player_vehicle_destroyed') { const v = g.player.char.vehicle || this.veh(f.veh); if (v && v.destroyed) { this.fail(f.reason); return true; } }
    else if (f.type === 'wanted') { if (g.wanted.level >= f.level) { this.fail(f.reason); return true; } }
    else if (f.type === 'no_explosives') { if (m.vars.explosion) { this.fail(f.reason); return true; } }
    return false;
  }
  onHurt(e) {
    const m = this.active; if (!m) return;
    if (e.actor === this.g.player.char) m.score.damage += e.amount;
    if (e.source?.isPlayerSide && e.actor.faction === 'civ' && !e.actor.hostile) m.score.civ++;
    if (e.source?.isPlayerSide && e.actor.mission && e.actor.protected) m.vars.harmedProtected = true;
  }
  onPlayerDown() { if (this.active) this.fail('f_down', true); }
  onPlayerBusted() { if (this.active) this.fail('f_busted', true); }
  // ------------------------------------------------------------------ checkpoints
  saveCheckpoint() {
    const g = this.g, m = this.active, c = g.player.char;
    m.cp = { i: m.i, trace: [...(m.trace || [])], time: g.time.hours, pos: c.pos.clone(), yaw: c.yaw, health: c.health, lead: c.id, inVeh: c.vehicle ? [...m.vehicles.entries()].find(([, v]) => v === c.vehicle)?.[0] : null, timer: m.timer ? { ...m.timer } : null };
  }
  retry(fromCheckpoint) {
    const g = this.g, d = this.active?.def || this._lastFailed;
    const cp = fromCheckpoint ? (this.active?.cp || this._lastCp) : null;
    this.cleanup();
    this.active = null;
    if (!d) return;
    if (!cp) { const p = this.pos(d.start); const c = g.player.char; const s = g.world.findGround(p.x, p.z, 20); c.pos.set(s.x, s.y, s.z); c.prevPos.copy(c.pos); this.start(d.id, { force: true }); return; }
    // rebuild: start quietly, re-run the setup steps that ran before the checkpoint (spawns, orders, flags),
    // then continue from the step after it
    g.time.hours = cp.time;
    this.start(d.id, { force: true, skipEnter: true, replay: true });
    const m = this.active;
    const REPLAY = new Set(['spawn', 'despawn', 'npc', 'flag', 'set_time', 'set_weather', 'outfit', 'switch', 'partner', 'stealth_begin', 'stealth_end']);
    for (const i of cp.trace) { const s = d.steps[i]; if (s && REPLAY.has(s.type)) STEP[s.type].enter(this, s, { t: 0 }); }
    m.i = cp.i; m.step = null; m.cp = cp; m.trace = [...cp.trace];
    const c = g.player.char;
    if (c.vehicle) g.player.exitVehicle(c, true);
    if (cp.inVeh && this.veh(cp.inVeh)) { const v = this.veh(cp.inVeh); v.pos.copy(cp.pos); v.yaw = cp.yaw; g.player.enterVehicle(c, v, 0); }
    else { c.pos.copy(cp.pos); c.prevPos.copy(c.pos); c.yaw = cp.yaw; }
    c.health = Math.max(cp.health, 60); c.alive = true; c.downed = false;
    if (cp.timer) m.timer = { ...cp.timer };
    g.world.terrainR.warm(c.pos.x, c.pos.z);
    this.next();
  }
  // ------------------------------------------------------------------ end states
  fail(reasonKey, immediate = false) {
    const g = this.g, m = this.active; if (!m) return;
    if (m.failed) return;
    m.failed = true;
    const reason = this.line(reasonKey).text;
    this._lastFailed = m.def; this._lastCp = m.cp;
    g.events.emit('mission:fail', { id: m.def.id, reason });
    const show = () => g.menus.failSheet(reason, () => this.retry(true), () => this.retry(false), () => this.abort(), m.cp && m.cp.i > 0);
    this.cleanupSoft();
    if (immediate) setTimeout(show, 3600); else show();
  }
  abort(silent = false) {
    const m = this.active;
    this.cleanup();
    this.active = null;
    this.g.hud.setObjective(null); this.g.hud.setMeter(null);
    this.g.weather.lock(null);
    if (!silent && m) this.g.events.emit('mission:abort', { id: m.def.id });
  }
  cleanupSoft() { const m = this.active; if (!m) return; if (m.step) STEP[m.step.type]?.exit?.(this, m.step, m.st); m.step = null; m.timer = null; m.stealth = null; this.g.hud.setMeter(null); this.g.cameraRig.setShot(null); this.g.cutscene = false; }
  cleanup() {
    const g = this.g, m = this.active; if (!m) return;
    this.showNextOnMap = false;
    if (m.step) STEP[m.step.type]?.exit?.(this, m.step, m.st);
    m.step = null;
    for (const n of m.npcs.values()) { if (n.vehicle) g.player.exitVehicle(n, true); g.characters.remove(n); }
    for (const v of m.vehicles.values()) if (!v.removed && !(v.keep && v.driver === g.player.char)) { if (g.player.char.vehicle === v && !v.keep) g.player.exitVehicle(g.player.char, true); if (!v.keep) g.vehicles.remove(v); else { v.mission = null; v.owner = 'player'; } }
    for (const id of m.items) g.markers.remove(id);
    g.markers.clear('m:');
    g.cameraRig.setShot(null); g.cutscene = false;
    this.allowsSetpiece = false; g.weather.lock(null);
    g.hud.setMeter(null);
    g.player.hiddenInGarage = false;
  }
  complete() {
    const g = this.g, m = this.active, d = m.def;
    const time = g.simTime - m.score.t0;
    const score = { time, damage: m.score.damage, civ: m.score.civ, ghost: m.score.ghost && m.score.civ === 0, ghostBonus: m.score.ghostBonus };
    let pay = typeof d.pay === 'function' ? d.pay(m.vars) : (d.pay || 0);
    if (score.ghost) pay += score.ghostBonus;
    if (m.vars.payMul) pay = Math.round(pay * m.vars.payMul);
    const debrief = d.debrief ? this.line(typeof d.debrief === 'function' ? d.debrief(g.flags, m.vars) : d.debrief).text : '';
    this.cleanup();
    this.active = null;
    g.hud.setObjective(null);
    const first = !this.done.has(d.id);
    if (!d.activity) this.done.add(d.id);
    if (pay && (first || !m.replay)) g.economy.earn(pay, d.title);
    if (first) this.applyRewards(d, false);
    g.events.emit('mission:complete', { id: d.id, vars: m.vars, activity: !!d.activity });
    g.menus.debrief(d, score, first ? pay : 0, debrief, () => {
      if (d.after) d.after(g, this);
      const next = this.available();
      if (next.length && d.autoNext) setTimeout(() => this.start(d.autoNext), 400);
    });
  }
  applyRewards(d, silent) {
    const g = this.g, r = d.rewards || {};
    for (const [k, v] of Object.entries(r.flags || {})) g.flags.set(k, v);
    for (const c of r.contacts || []) g.flags.addContact(c);
    for (const e of r.evidence || []) g.flags.pin(e.id, e.title, e.text);
    for (const w of r.weapons || []) for (const l of Object.values(g.player.leads)) l.arsenal.give(w);
    for (const v of r.vehicles || []) if (!g.economy.owned.vehicles.some(o => o.id === v.id && o.name === v.name)) g.economy.owned.vehicles.push(v);
    for (const p of r.properties || []) if (!g.economy.owned.properties.includes(p)) g.economy.owned.properties.push(p);
    if (!silent && r.text) setTimeout(() => g.events.emit('phone:text', r.text), 2500);
  }
  // ------------------------------------------------------------------ world presence
  updateStartMarkers() {
    const g = this.g;
    if (this.active) return;
    this._mt = (this._mt || 0) - 1 / 60; if (this._mt > 0) return; this._mt = 1;
    const avail = this.available();
    const keep = new Set();
    for (const d of avail) {
      const p = this.pos(d.start);
      const id = 'start:' + d.id; keep.add(id);
      g.markers.set(id, { x: p.x, z: p.z, kind: 'start', r: 2.2, color: d.lead === 'wade' ? '#5ab4e6' : d.lead === 'cami' ? '#f2c14e' : '#4fbf7a', letter: d.lead === 'wade' ? 'W' : d.lead === 'cami' ? 'C' : '★' });
      if (!this._startItems?.has(d.id)) {
        this._startItems = this._startItems || new Map();
        const it = g.interact.add({ x: p.x, z: p.z, r: 2.6, priority: 5, label: () => t('prompt.mission', { name: d.title }), alt: d.leadName, action: () => this.start(d.id), enabled: () => !this.active });
        this._startItems.set(d.id, it);
      }
    }
    for (const id of [...g.markers.items.keys()]) if (id.startsWith('start:') && !keep.has(id)) g.markers.remove(id);
    for (const [id, it] of this._startItems || []) if (!keep.has('start:' + id)) { g.interact.remove(it); this._startItems.delete(id); }
  }
  blips() {
    const out = [], g = this.g;
    if (!this.active) {
      for (const d of this.available()) { const p = this.pos(d.start); out.push({ x: p.x, z: p.z, color: d.lead === 'wade' ? '#5ab4e6' : '#f2c14e', label: d.lead === 'wade' ? 'W' : d.lead === 'cami' ? 'C' : '★', edge: this.tracked === d.id }); }
      return out;
    }
    const m = this.active;
    if (m.target) out.push({ x: m.target.x, z: m.target.z, color: '#f2c14e', shape: 'diamond', edge: true });
    for (const n of m.npcs.values()) if (n.alive && (n.hostile || n.blip)) out.push({ x: n.pos.x, z: n.pos.z, color: n.hostile ? '#e5533d' : '#5ab4e6', shape: 'dot', r: 3.5, edge: !!n.blip });
    return out;
  }
  mapItems() { return this.active ? [] : this.available().map(d => { const p = this.pos(d.start); return { x: p.x, z: p.z, kind: 'story', name: d.title, label: d.lead === 'wade' ? 'W' : 'C', desc: STORY_INDEX.find(s => s.id === d.id)?.objective }; }); }
  gpsTarget() { return this.active?.target || null; }
  setTarget(spec, marker = true) {
    const m = this.active; if (!m) return;
    if (!spec) { m.target = null; this.g.markers.remove('m:obj'); return; }
    m.target = this.pos(spec, m.target || {});
    if (marker) this.g.markers.set('m:obj', { x: m.target.x, z: m.target.z, y: m.target.y, kind: 'objective' });
    // after a conversation, the map opens on the next place to go (unless it is right here)
    if (this.showNextOnMap) {
      this.showNextOnMap = false;
      const p = this.g.player.char.pos;
      if (marker && this.g.config.get('mapAfterTalk') !== false && Math.hypot(m.target.x - p.x, m.target.z - p.z) > 60) this.g.mapView.focus(m.target, this.g.hud.objective?.line || '');
    }
  }
  suppressWanted(c) { return this.active?.def.quietCrimes?.includes(c.type) && this.active.step?.quiet; }
  contactLine(who) { const d = [...this.defs.values()].find(d => d.contactLines?.[who]); return d ? d.contactLines[who] : null; }
  // ------------------------------------------------------------------ NPCs and vehicles
  spawnNpc(def) {
    const g = this.g, m = this.active;
    const base = CAST[def.cast] || {};
    const p = this.pos(def.at);
    const look = { ...(base.look || {}), ...(def.look || {}) };
    if (!look.skin) Object.assign(look, { skin: '#c68863', shirt: '#7f8c8d', pants: '#2b3140', shoes: '#2a2622', hair: '#1c1410', hairStyle: 'short', build: 1, height: 1 });
    const c = new Character(g, { id: def.id, kind: 'npc', name: def.name || base.name || '', faction: def.faction || base.faction || 'civ', look, x: p.x, z: p.z, y: p.y, yaw: def.yaw ?? 0, health: def.health || base.health || 100, armor: def.armor || 0, named: !!(base.name || def.named), mission: m });
    c.hostile = def.faction === 'hostile' || def.hostile;
    c.protected = !!(def.protected ?? base.protected);
    c.behavior = def.behavior || 'idle'; c.home = { x: p.x, z: p.z }; c.def = def;
    c.watch = def.watch || null; c.suspicion = 0;
    c.blip = !!def.blip;
    for (const w of def.weapons || base.weapons || []) c.arsenal.give(w);
    if (def.weapons?.length || base.weapons?.length) c.arsenal.select(c.arsenal.slot.primary || c.arsenal.slot.sidearm || c.arsenal.slot.melee);
    if (c.hostile || def.behavior === 'fight' || def.behavior === 'guard') c.brain = new CombatBrain(g, c, def.style || (def.faction === 'palladium' ? 'palladium' : 'crew'));
    if (def.faction === 'palladium') { c.hostile = !!def.hostile; c.faction = 'palladium'; }
    g.characters.add(c);
    m.npcs.set(def.id, c);
    return c;
  }
  spawnVehicle(def) {
    const g = this.g, m = this.active;
    const spec = typeof def.spec === 'function' ? def.spec(m.vars) : def.spec;
    // boats start on the water
    const boat = (def.water || VEH_BY_ID.get(spec)?.kind === 'boat') && def.at && !def.at.npc && !def.at.player;
    if (boat && !def._waterAt) def._waterAt = { ...def.at, water: true, _snap: undefined };
    const p = this.pos(boat ? def._waterAt : def.at);
    const v = g.vehicles.spawn(spec, p.x, p.z, def.yaw || 0, { paint: def.paint, mission: m.def.id, owner: def.owner || null, y: def.water ? undefined : p.y });
    v.keep = !!def.keep; v.locked = false; v.parked = !def.driver;
    m.vehicles.set(def.id, v);
    if (def.driver) { const n = this.npc(def.driver); if (n) { g.player.enterVehicle(n, v, 0); v.ai = { mission: true, route: null, routeT: 0, stuck: 0, hint: 1, ri: 0, pers: { speed: 1, gap: 1, patience: 3 }, panic: 0, honkT: 0 }; } }
    return v;
  }
  npcBrains(dt) {
    const g = this.g, m = this.active, me = g.player.char;
    for (const n of m.npcs.values()) {
      if (!n.alive || n.downed) continue;
      const I = n.intent; I.mx = I.mz = 0; I.speed = 0; I.aim = false; I.faceYaw = null; I.jump = false; I.crouch = false; I.cower = false; I.handsUp = false; I.dance = false;
      if (n.vehicle) { if (n.vehicle.driver === n && n.vehicle.ai?.mission) this.npcDrive(n, dt); continue; }
      const dx = me.pos.x - n.pos.x, dz = me.pos.z - n.pos.z, d = Math.hypot(dx, dz);
      switch (n.behavior) {
        case 'idle': if (d < 8) I.faceYaw = Math.atan2(dx, dz); break;
        case 'dance': I.dance = true; break;
        case 'cower': I.cower = true; break;
        case 'follow': case 'escort': {
          if (n.behavior === 'escort' && me.vehicle && !n.vehicle) { const seat = g.player.freeSeat(me.vehicle); const dv = Math.hypot(me.vehicle.pos.x - n.pos.x, me.vehicle.pos.z - n.pos.z); if (seat > 0 && dv < 6) { g.player.enterVehicle(n, me.vehicle, seat); break; } if (dv < 40) { I.mx = me.vehicle.pos.x - n.pos.x; I.mz = me.vehicle.pos.z - n.pos.z; I.speed = 4.5; break; } }
          // friendly followers catch up if left far behind; hostile ones never teleport
          if (d > 3) { I.mx = dx; I.mz = dz; I.speed = d > 10 ? 5.5 : 3.6; I.sprint = d > 10; if (d > 80 && !n.hostile) { const s = g.world.findGround(me.pos.x - 3, me.pos.z - 3); n.pos.set(s.x, s.y, s.z); } }
          break;
        }
        // on-foot pursuit: a little slower than a sprinting lead, so it can be outrun or broken by a car
        case 'pursue': { if (d > 1.8) { I.mx = dx; I.mz = dz; I.speed = d > 8 ? (n.def.pursueSpeed || 5.1) : 3.4; I.sprint = d > 8; } else I.faceYaw = Math.atan2(dx, dz); break; }
        case 'goto': { const goal = n.goal || n.home; const gx = goal.x - n.pos.x, gz = goal.z - n.pos.z, gd = Math.hypot(gx, gz); if (gd > 1.2) { I.mx = gx; I.mz = gz; I.speed = n.runTo ? 5.5 : 1.6; } else if (d < 8) I.faceYaw = Math.atan2(dx, dz); break; }
        case 'flee': { I.mx = -dx; I.mz = -dz; I.speed = n.def.fleeSpeed || 5.6; I.sprint = true; break; }
        case 'patrol': {
          const pts = n.def.patrol; if (!pts) break;
          n.pi = n.pi || 0; const tgt = this.pos(pts[n.pi % pts.length]); const gx = tgt.x - n.pos.x, gz = tgt.z - n.pos.z;
          if (Math.hypot(gx, gz) < 1.5) n.pi++; I.mx = gx; I.mz = gz; I.speed = 1.4; break;
        }
        case 'wander': { if (!n.goal || Math.hypot(n.goal.x - n.pos.x, n.goal.z - n.pos.z) < 1) n.goal = { x: n.home.x + (Math.random() - 0.5) * 16, z: n.home.z + (Math.random() - 0.5) * 16 }; I.mx = n.goal.x - n.pos.x; I.mz = n.goal.z - n.pos.z; I.speed = 1.3; break; }
        case 'fight': case 'guard': {
          if (n.behavior === 'guard' && !n.alerted) { if (d < 6) I.faceYaw = Math.atan2(dx, dz); break; }
          const target = this.pickTarget(n);
          if (target && n.brain) n.brain.update(dt, target, { shoot: true });
          break;
        }
      }
    }
  }
  pickTarget(n) {
    const g = this.g, cands = [g.player.char, g.partner?.char].filter(c => c && c.alive && !c.downed && (c === g.player.char || g.flags.get('partner_unlocked')));
    let best = null, bd = 1e9;
    for (const c of cands) { const p = c.vehicle ? c.vehicle.pos : c.pos; const d = Math.hypot(p.x - n.pos.x, p.z - n.pos.z); if (d < bd) { bd = d; best = c; } }
    return best;
  }
  npcDrive(n, dt) {
    const g = this.g, v = n.vehicle, goal = n.driveTo;
    if (!goal) { v.ctl.throttle = 0; v.ctl.brake = 1; return; }
    if (n.chase) { const tg = g.player.char.vehicle || g.player.char; g.police.steerTo(v, tg.pos.x, tg.pos.z, n.chaseSpeed || 30, dt, true); return; }
    const d = Math.hypot(goal.x - v.pos.x, goal.z - v.pos.z);
    if (d < (n.driveStop || 8)) { v.ctl.throttle = 0; v.ctl.brake = 1; n.arrived = true; return; }
    g.police.routeDrive(v, dt, goal.x, goal.z);
    if (n.driveSpeed) { const lim = n.driveSpeed; if (v.speed > lim) { v.ctl.throttle = 0; v.ctl.brake = 0.4; } }
  }
}
