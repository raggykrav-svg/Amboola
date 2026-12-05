// Game flow: UI blocking and pause, title -> new game / continue / free roam, death and arrest, saves and autosave,
// switching leads, taxi fast travel, get-unstuck (doc 2.13, 6.12, 6.16, 6.17).
import { t } from '../core/i18n.js';
import { fmtMoney, wrapAngle } from '../core/math.js';
import { FINE } from '../../data/tunables/wanted.js';
import { fromSolara } from '../world/solara_to_dubai.js';

export class GameFlow {
  constructor(game) {
    this.g = game; this.blockers = new Set(); this.autosaveT = 180; this.started = false;
    game.setBlock = (k, on, o) => this.setBlock(k, on, o);
    game.canSave = () => this.canSave();
    game.saveGame = slot => this.saveGame(slot);
    game.loadGame = slot => this.loadGame(slot);
    game.setWaypoint = (x, z) => { game.waypoint = x === null || x === undefined ? null : { x, z }; };
    game.events.on('player:died', () => this.onDeath());
    game.events.on('player:busted', e => this.onBusted(e));
    game.events.on('player:unstuck', () => this.unstuck());
    game.events.on('player:requestSwitch', () => this.switchLead());
    game.events.on('phone:call', who => this.call(who));
    game.events.on('mission:complete', () => { this.autosaveT = 2; });
    // Continue must pick up where the player left off: the game is also saved when the tab is hidden or closed
    addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') this.checkpoint(); });
    addEventListener('pagehide', () => this.checkpoint());
    // save sections
    const S = game.save;
    S.register('meta', { save: () => ({ v: game.version, lead: game.player.char.id, who: game.player.chosen || null }), load: s => { game.player.chosen = s?.who || null; if (s?.lead) game.player.setActive(s.lead); } });
    S.register('time', { save: () => game.time.save(), load: s => game.time.load(s) });
    S.register('weather', { save: () => game.weather.save(), load: s => game.weather.load(s) });
    S.register('economy', { save: () => game.economy.save(), load: s => game.economy.load(s) });
    S.register('flags', { save: () => game.flags.save(), load: s => game.flags.load(s) });
    S.register('leads', {
      save: () => Object.fromEntries(Object.entries(game.player.leads).map(([id, c]) => [id, c, game.interiors?.savePos(c) || c.pos]).map(([id, c, p]) => [id, { map: 'dubai', x: p.x, y: p.y, z: p.z, yaw: c.yaw, health: c.health, armor: c.armor, arsenal: c.arsenal.save(), look: c.look }])),
      load: s => { if (!s) return; for (const [id, d] of Object.entries(s)) { const c = game.player.leads[id]; if (!c) continue; if (c.vehicle) game.player.exitVehicle(c, true);
        if (d.map !== 'dubai') { const p = fromSolara(d.x, d.z), q = game.world.reachable(p.x, p.z); d.x = q.x; d.z = q.z; d.y = game.world.standAt(q.x, q.z).y; } // a save from the Solara map
        c.pos.set(d.x, d.y, d.z); c.prevPos.copy(c.pos); c.yaw = d.yaw; c.health = d.health || 100; c.armor = d.armor || 0; c.alive = true; c.downed = false; c.arsenal.load(d.arsenal); if (d.look && !d.look.user) c.baseLook = d.look; }
        game.player.refreshLooks(); },
    });
    S.register('wanted', { save: () => game.wanted.save(), load: s => game.wanted.load(s) });
  }
  setBlock(key, on) {
    if (on) this.blockers.add(key); else this.blockers.delete(key);
    const g = this.g;
    g.uiBlock = this.blockers.size > 0;
    g.paused = [...this.blockers].some(k => k !== 'cutscene');
    if (!g.uiBlock && this.started) g.input.requestLock?.();
  }
  // Keys that open and close the UI layers (runs even while paused).
  update(dt) {
    const g = this.g, I = g.input;
    if (!this.started) return;
    if (I.pressed('pause')) {
      I.consume('pause');
      if (g.phone.isOpen) g.phone.close();
      else if (g.mapView.isOpen) g.mapView.close();
      else if (g.menus.pauseEl) g.menus.closePause();
      else if (!this.blockers.size) g.menus.pause();
      return;
    }
    if (I.pressed('map') && !g.menus.pauseEl && !g.dialogueOpen) { g.mapView.isOpen ? g.mapView.close() : (!this.blockers.size && g.mapView.open()); return; }
    if (I.pressed('phone') && !g.menus.pauseEl) { g.phone.isOpen ? g.phone.close() : (!this.blockers.size && g.phone.open()); return; }
    if (this.blockers.size) return;
    if (I.pressed('partner')) g.partner?.cycleOrder();
    // autosave in free roam (doc 6.12: 2-4 minutes or after a significant event)
    this.autosaveT -= dt;
    if (this.autosaveT <= 0) { this.autosaveT = 90; if (this.checkpoint()) g.hud.toast(t('toast.autosaved'), 1800); }
    g.touch?.update();
    g.hud.update();
  }
  canSave() {
    const g = this.g;
    if (g.wanted.level > 0) return { ok: false, why: t('toast.cantsave') };
    if (g.missions?.active && !g.missions.active.def.allowSave) return { ok: false, why: t('toast.cantsave') };
    if (!g.player.char.alive) return { ok: false, why: '' };
    return { ok: true };
  }
  // The autosave Continue loads. Unlike a manual save it is also written during a mission (Continue then puts you
  // where you were with that mission waiting at its start marker) and with the police after you (they still are).
  checkpoint() {
    const g = this.g;
    if (!this.started || this._dying || !g.player.char?.alive) return false;
    this.saveGame('auto');
    return true;
  }
  saveGame(slot) {
    const g = this.g, c = g.player.char;
    const ok = g.save.write(slot, { place: g.world.placeName(c.pos.x, c.pos.z), mission: g.missions?.lastTitle?.() || '', lead: c.name, cash: g.economy.cash });
    if (ok && slot !== 'auto') g.hud.toast(t('toast.saved'));
  }
  loadGame(slot) {
    const g = this.g, blob = g.save.read(slot);
    if (!blob || blob.error) { g.hud?.toast('Could not read that save.'); return; }
    g.missions?.abort?.(true);
    g.save.apply(blob);
    const c = g.player.char;
    g.world.terrainR.warm(c.pos.x, c.pos.z);
    if (!this.started) this.begin();
    g.events.emit('game:loaded');
  }
  begin() {
    const g = this.g;
    this.started = true;
    g.hud.show(true);
    g.setBlock('title', false);
    g.input.requestLock?.();
  }
  // ------------------------------------------------------------------ title choices
  newGame(who) {
    const g = this.g;
    g.player.choose(who);
    g.time.hours = 6.2; g.time.day = 0;
    g.weather.set('weather.clear_mild', true);
    this.begin();
    g.missions.start('mission.act1.01_guava_and_debt');
    this.checkpoint(); // so Continue works from the first minute
  }
  freeRoam(who) {
    const g = this.g;
    g.player.choose(who);
    g.time.hours = 10; g.weather.set('weather.partly_cloudy', true);
    g.flags.set('partner_unlocked', true);
    g.economy.earn(2500, 'Savings');
    for (const c of Object.values(g.player.leads)) { c.arsenal.give('wpn.pistol_a'); }
    g.missions.skipTo?.('mission.act1.03_the_handoff');
    this.begin();
    g.hud.banner('GOLD TIDE', 'Free <em>Roam</em>', 'Solara is yours. The story is on your phone.', 4500);
    this.checkpoint();
  }
  // ------------------------------------------------------------------ death and arrest
  onDeath() {
    const g = this.g;
    if (this._dying) return; this._dying = true;
    g.missions?.onPlayerDown?.();
    g.cameraRig.addShake(0.4);
    g.hud.banner('', t('death.title'), '', 2500);
    setTimeout(() => this.fadeThen(() => {
      const c = g.player.char;
      const clinic = this.nearest(g.world.pois.filter(p => p.type === 'clinic'), c.pos);
      const bill = Math.min(1500, Math.round(200 + g.economy.cash * 0.1));
      g.economy.charge(bill, 'Medical bill');
      this.respawn(c, clinic.x, clinic.z);
      g.wanted.clear('death');
      g.menus.notice(clinic.name, t('death.title'), t('death.line', { place: clinic.name, amount: fmtMoney(bill) }), 'OK');
      this._dying = false;
    }), 2200);
  }
  onBusted(e) {
    const g = this.g;
    if (this._dying) return; this._dying = true;
    g.missions?.onPlayerBusted?.();
    this.fadeThen(() => {
      const c = g.player.char;
      const st = this.nearest(g.world.pois.filter(p => p.type === 'police'), c.pos);
      const fine = FINE[Math.max(1, g.wanted.level)] || 500;
      g.economy.charge(fine, 'Fines and fees');
      if (c.vehicle) g.player.exitVehicle(c, true);
      this.respawn(c, st.x, st.z);
      g.wanted.clear('busted');
      g.menus.notice(st.name, t('busted.title'), t('busted.line', { place: st.name, amount: fmtMoney(fine) }), 'OK');
      this._dying = false;
    });
  }
  respawn(c, x, z) {
    const g = this.g;
    if (c.vehicle) g.player.exitVehicle(c, true);
    const p = g.world.findGround(x, z + 8, 30);
    c.pos.set(p.x, p.y, p.z); c.prevPos.copy(c.pos); c.vel.set(0, 0, 0);
    c.alive = true; c.downed = false; c.health = c.maxHealth; c.deadT = 0; c.knockT = 0; c.stun = 0;
    g.world.terrainR.warm(p.x, p.z);
    g.time.advance(2);
  }
  nearest(list, pos) { let b = list[0], bd = 1e18; for (const p of list) { const d = (p.x - pos.x) ** 2 + (p.z - pos.z) ** 2; if (d < bd) { bd = d; b = p; } } return b; }
  fadeThen(fn, ms = 600) {
    const f = document.getElementById('fade'); f.classList.add('on');
    setTimeout(() => { try { fn(); } finally { setTimeout(() => f.classList.remove('on'), 250); } }, ms);
  }
  unstuck() {
    const g = this.g, c = g.player.char, net = g.world.roads;
    const n = net.nearestEdge(c.pos.x, c.pos.z, 400);
    this.fadeThen(() => {
      if (c.vehicle) g.player.exitVehicle(c, true);
      const p = n ? net.pointOnEdge(n.edge, n.s, n.edge.halfW + (n.edge.side ? 1.2 : 1.5)) : c.pos;
      const gr = g.world.findGround(p.x, p.z, 20);
      c.pos.set(gr.x, gr.y, gr.z); c.prevPos.copy(c.pos); c.vel.set(0, 0, 0);
      g.world.terrainR.warm(gr.x, gr.z);
      g.hud.toast(t('toast.unstuck'));
    });
  }
  // ------------------------------------------------------------------ partners and fast travel
  switchLead() {
    const g = this.g;
    if (!g.flags.get('partner_unlocked')) return;
    if (g.missions?.active && !g.missions.active.allowSwitch) { g.hud.toast(t('toast.noSwitchMission')); return; }
    if (g.wanted.level > 0) { g.hud.toast(t('toast.noSwitchWanted')); return; }
    const from = g.player.char, to = g.player.other;
    const far = Math.hypot(to.pos.x - from.pos.x, to.pos.z - from.pos.z) > 80;
    const go = () => {
      g.player.setActive(to.id);
      g.partner?.adopt(from);
      g.world.terrainR.warm(to.pos.x, to.pos.z);
      if (far) g.time.advance(0.5);
      g.hud.placeToast(t('toast.switch', { name: to.lead.name }), g.world.placeName(to.pos.x, to.pos.z));
    };
    far ? this.fadeThen(go, 700) : go();
  }
  call(who) {
    const g = this.g;
    if (who === 'taxi') {
      if (!g.waypoint) { g.hud.toast(t('toast.taxiNoPin')); return; }
      if (g.wanted.level > 0 || g.missions?.active?.def?.noFastTravel) { g.hud.toast(t('toast.taxiNo')); return; }
      const c = g.player.char, d = Math.hypot(g.waypoint.x - c.pos.x, g.waypoint.z - c.pos.z);
      const fare = Math.round(8 + d / 1000 * 22);
      if (!g.economy.spend(fare, 'Bay Taxi')) { g.hud.toast(t('toast.noMoney')); return; }
      this.fadeThen(() => {
        if (c.vehicle) g.player.exitVehicle(c, true);
        const p = g.world.findGround(g.waypoint.x, g.waypoint.z, 60);
        c.pos.set(p.x, p.y, p.z); c.prevPos.copy(c.pos);
        g.world.terrainR.warm(p.x, p.z); g.time.advance(d / 1000 * 0.06 + 0.1);
        g.hud.toast(t('toast.taxiArrived', { fare: fmtMoney(fare) }));
      }, 800);
      return;
    }
    if (who === 'partner') { g.partner?.callOver(); return; }
    g.events.emit('contact:called', who);
    const line = g.missions?.contactLine?.(who) || t('phone.voicemail', { name: who });
    g.dialogue.say(who, line);
  }
}
