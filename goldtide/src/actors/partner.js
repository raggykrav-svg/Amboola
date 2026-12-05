// Partner AI and orders (doc 4.2.3, 6.17): the other lead follows, waits, meets at the pin, gets in the car, fights
// competently, goes down and can be revived. Leaving them down costs trust (doc 4.6 flags).
import { CombatBrain } from './combat_ai.js';
import { t } from '../core/i18n.js';
import { clamp } from '../core/math.js';

const ORDERS = ['follow', 'wait', 'pin', 'car'];

export class PartnerAI {
  constructor(game) {
    this.g = game; this.order = 'follow'; this.char = null; this.brain = null; this.downT = 0; this.reviveItem = null;
    game.events.on('player:switched', () => this.refresh());
    game.events.on('vehicle:entered', ({ c, v }) => { if (c.isPlayer && this.active() && this.order === 'follow') this.wantRide = v; });
    game.events.on('vehicle:exited', ({ c, v }) => { if (c.isPlayer && this.char?.vehicle === v) this.g.player.exitVehicle(this.char, true); });
    game.events.on('actor:downed', ({ actor }) => { if (actor === this.char) { this.downT = 0; this.g.hud.toast(t('hud.partnerDown', { name: actor.name, key: this.g.input.label('interact') })); } });
    game.interact.provider(c => {
      const p = this.char;
      if (!p || !p.downed || !c || c === p) return null;
      return [{ x: p.pos.x, z: p.pos.z, y: p.pos.y, r: 2.4, hold: 1.4, priority: 6, label: () => t('prompt.revive', { name: p.name }), action: () => { p.revive(); this.g.flags.add('trust', 3); this.g.events.emit('partner:revived', p); } }];
    });
  }
  refresh() { this.char = this.g.player.other; this.brain = this.char ? new CombatBrain(this.g, this.char, 'police') : null; }
  adopt(c) { this.char = c; this.brain = new CombatBrain(this.g, c, 'police'); this.order = 'wait'; }
  active() { return this.g.flags.get('partner_unlocked') && this.char && this.char.alive && Math.hypot(this.char.pos.x - this.g.player.char.pos.x, this.char.pos.z - this.g.player.char.pos.z) < 260; }
  status() {
    if (!this.g.flags.get('partner_unlocked') || !this.char) return null;
    const near = this.active();
    if (!near && !this.char.downed) return null;
    return { name: this.char.lead?.short || this.char.name, order: t('order.' + this.order), down: this.char.downed };
  }
  cycleOrder() {
    if (!this.active()) { this.callOver(); return; }
    const i = ORDERS.indexOf(this.order);
    this.order = ORDERS[(i + 1) % ORDERS.length];
    if (this.order === 'pin' && !this.g.waypoint) this.order = 'car';
    if (this.order === 'car' && !this.g.player.char.vehicle && !this.nearCar()) this.order = 'follow';
    this.g.hud.toast(t('toast.partnerOrder', { name: this.char.lead.short, order: t('order.' + this.order) }));
    this.g.audio?.bark(this.char, 'order');
  }
  nearCar() { const c = this.g.player.char; return this.g.vehicles.nearby(c.pos.x, c.pos.z, 12).find(v => v.owner === 'player' || v.driver === c); }
  callOver() {
    const g = this.g, p = this.char;
    if (!g.flags.get('partner_unlocked') || !p) return;
    if (g.wanted.level > 0) { g.hud.toast(t('toast.noSwitchWanted')); return; }
    g.dialogue.say(p.lead.short, t('partner.onMyWay'));
    setTimeout(() => this.teleportNear(), 3500);
    this.order = 'follow';
  }
  teleportNear() {
    const g = this.g, p = this.char, me = g.player.char;
    if (!p || !g.flags.get('partner_unlocked')) return;
    if (p.vehicle) g.player.exitVehicle(p, true);
    const spot = g.world.findGround(me.pos.x - Math.sin(me.yaw) * 6, me.pos.z - Math.cos(me.yaw) * 6, 25);
    p.pos.set(spot.x, spot.y, spot.z); p.prevPos.copy(p.pos); p.alive = true; p.downed = false; p.health = Math.max(p.health, 60);
  }
  update(dt) {
    const g = this.g, p = this.char, me = g.player.char;
    if (!p || p.isPlayer || !g.flags.get('partner_unlocked')) return;
    const I = p.intent; I.mx = I.mz = 0; I.speed = 0; I.aim = false; I.faceYaw = null; I.jump = false; I.crouch = false;
    if (g.interiors?.inside) return; // they wait outside while you are in a building
    if (p.downed) {
      this.downT += dt;
      if (this.downT > 60) { // left down too long: they get themselves home, and remember it
        g.flags.add('trust', -10); g.flags.set('left_behind', true);
        const home = g.world.pois.find(x => x.id === (p.id === 'cami' ? 'safe.cami' : 'safe.wade'));
        p.revive(); const s = g.world.findGround(home.x, home.z + 6); p.pos.set(s.x, s.y, s.z); p.prevPos.copy(p.pos);
        this.order = 'wait'; g.hud.toast(t('partner.wentHome', { name: p.lead.short }));
      }
      return;
    }
    if (!this.active()) return;
    // ride along
    if (this.wantRide && this.order === 'follow') {
      const v = this.wantRide;
      if (!me.vehicle || me.vehicle !== v) this.wantRide = null;
      else if (!p.vehicle) {
        const seat = g.player.freeSeat(v);
        const d = Math.hypot(v.pos.x - p.pos.x, v.pos.z - p.pos.z);
        if (seat > 0 && d < 5) { g.player.enterVehicle(p, v, seat); this.wantRide = null; }
        else if (seat > 0 && d < 40) { I.mx = v.pos.x - p.pos.x; I.mz = v.pos.z - p.pos.z; I.speed = 6; I.sprint = true; return; }
        else if (seat > 0) { g.player.enterVehicle(p, v, seat); this.wantRide = null; } // far: they catch a ride a moment later (teleport is hidden off-camera)
      }
    }
    if (p.vehicle) return;
    // fight anything that is fighting us
    const threat = this.findThreat();
    if (threat) { this.brain.update(dt, threat, { shoot: true }); return; }
    let goal = null, stop = 3.5;
    if (this.order === 'follow') { goal = me.pos; stop = 3.2; }
    else if (this.order === 'pin' && g.waypoint) { goal = g.waypoint; stop = 2; }
    else if (this.order === 'car') { const v = me.vehicle || this.nearCar(); if (v) { goal = v.pos; stop = 3; if (Math.hypot(v.pos.x - p.pos.x, v.pos.z - p.pos.z) < 4.5) { const seat = g.player.freeSeat(v); if (seat > 0) g.player.enterVehicle(p, v, seat); } } }
    if (!goal) { I.faceYaw = Math.atan2(me.pos.x - p.pos.x, me.pos.z - p.pos.z); return; }
    const dx = goal.x - p.pos.x, dz = goal.z - p.pos.z, d = Math.hypot(dx, dz);
    if (d > stop) {
      // do not stand in doorways: aim slightly to the player's side
      const side = (p.id === 'wade' ? 1 : -1) * 1.4;
      I.mx = dx + Math.cos(me.yaw) * side; I.mz = dz - Math.sin(me.yaw) * side;
      I.speed = d > 14 ? 6.4 : d > 6 ? 4.3 : 1.7; I.sprint = d > 14;
      I.crouch = me.stance === 'crouch' && d < 12;
      if (d > 120) { this.teleportNear(); }
    }
  }
  findThreat() {
    const g = this.g, p = this.char;
    let best = null, bd = 45;
    for (const a of g.actors.near(p.pos.x, p.pos.z, 45)) {
      if (!a.alive || a.downed || a.isPlayerSide || a.vehicle) continue;
      const hostile = a.hostile || (a.faction === 'police' && g.wanted.level >= 3) || (a.lastAttacker?.isPlayerSide && a.brain);
      if (!hostile) continue;
      const d = Math.hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z);
      if (d < bd) { bd = d; best = a; }
    }
    return best;
  }
}
