// WantedService (doc 6.6): a state machine with agencies, not one magic number. Crimes become known when police
// see them or a witness reports them; heat maps to levels; a search zone wanders and shrinks; always escapable.
import { CRIME_HEAT, LEVEL_HEAT, SEARCH_RADIUS, EVADE_SECONDS, FINE, BRIBE, DIFFICULTY } from '../../data/tunables/wanted.js';
import { AGENCIES } from '../../data/world/layout.js';
import { clamp } from '../core/math.js';
import { t } from '../core/i18n.js';

const CORPORATE = new Set(['dist.goldpoint', 'dist.orchid_gate', 'dist.palisades_drive', 'dist.club_solara', 'dist.private_cay']);

export class WantedService {
  constructor(game) {
    this.g = game;
    this.heat = 0; this.level = 0; this.state = 'clear'; this.agency = 'cbpd';
    this.zone = null;          // { x, z, r }
    this.lastSeen = -99; this.evadeT = 0; this.seenNow = false;
    this.stop = null;          // traffic stop in progress
    this.palladiumAlert = 0;   // private security heat in corporate zones
    this.storyLock = false;
    this.history = [];
    game.events.on('crime', c => this.onCrime(c, false));
    game.events.on('crime:reported', c => this.onCrime(c, true));
    game.events.on('actor:died', e => this.onDeath(e));
    game.events.on('actor:hurt', e => this.onHurt(e));
  }
  agencyAt(x, z) {
    const W = this.g.world, c = this.g.player.char;
    const onWater = c.vehicle?.kind === 'boat' || c.swimming;
    const district = W.districtAt(x, z), region = W.regionAt(x, z);
    if (onWater) return region === 'region.mangrove' ? 'ranger' : (district === 'dist.port_authority' || district === 'dist.container_city') ? 'port' : 'coast';
    if (district === 'dist.airport') return 'airport';
    if (district === 'dist.port_authority' || district === 'dist.container_city' || district === 'dist.drydock') return 'port';
    if (district === 'dist.flare_row') return 'plant';
    if (district === 'dist.campus_green' || district === 'dist.marina_college') return this.level >= 3 ? 'cbpd' : 'campus';
    if (CORPORATE.has(district) && this.level <= 2) return 'palladium';
    if (W.roads.isHighwayAt(x, z)) return 'trooper';
    if (region === 'region.heatridge') return 'sheriff';
    if (region === 'region.mangrove') return 'ranger';
    if (region === 'region.gulfveil' || region === 'region.saffron_keys') return 'trooper';
    return 'cbpd';
  }
  get agencyName() { return t('wanted.' + this.agency); }
  // ------------------------------------------------------------------ crimes
  onCrime(c, reported) {
    if (!c) return;
    if (!this.counted) this.counted = new WeakSet();
    if (this.counted.has(c)) return; // several witnesses, one crime
    const player = this.g.player.char;
    const isPlayer = !c.offender || c.offender === player || c.offender?.isPlayerSide || c.type === 'car_theft' || c.type === 'aircraft_theft' || c.type === 'carjack' || c.type === 'hit_and_run';
    if (!isPlayer) return;
    if (this.g.missions?.suppressWanted?.(c)) return;
    // seen directly by police?
    const seen = this.g.police?.canSeePoint(c.x, c.z);
    if (!reported && !seen && !c.alarm) return; // nobody saw it (yet); witnesses report through PedSystem
    this.counted.add(c);
    let h = (CRIME_HEAT[c.type] ?? 1) * (DIFFICULTY[this.g.config.get('wantedDifficulty')] || 1);
    if (c.type === 'car_theft' && c.alarm) h *= 1.2;
    this.add(h, c.x, c.z, c.type);
  }
  onHurt(e) {
    const p = this.g.player.char;
    if (!(e.source === p || e.source?.isPlayerSide) || e.actor.isPlayerSide) return;
    const type = e.actor.faction === 'police' ? 'assault_cop' : e.type === 'fists' ? 'assault' : 'injure_civ';
    if (e.actor.faction === 'hostile' || e.actor.hostile) return; // shooting at people shooting at you is not a reportable crime by itself
    this.g.events.emit('crime', { type, x: e.actor.pos.x, z: e.actor.pos.z, victim: e.actor, offender: e.source });
  }
  onDeath(e) {
    const p = this.g.player.char;
    if (e.actor === p) { this.g.events.emit('player:died', e); return; }
    if (!(e.source === p || e.source?.isPlayerSide) || e.actor.isPlayerSide) return;
    if (e.actor.hostile || e.actor.faction === 'hostile') return;
    this.g.events.emit('crime', { type: e.actor.faction === 'police' ? 'kill_cop' : 'kill_civ', x: e.actor.pos.x, z: e.actor.pos.z, victim: e.actor, offender: e.source });
    if (e.actor.protected) this.g.events.emit('crime', { type: 'harm_protected', x: e.actor.pos.x, z: e.actor.pos.z, offender: e.source });
  }
  add(h, x, z, why) {
    const before = this.level;
    this.heat = Math.min(80, this.heat + h);
    let lvl = 0; for (let i = 1; i < LEVEL_HEAT.length; i++) if (this.heat >= LEVEL_HEAT[i]) lvl = i;
    if (this.level === 0 && lvl === 0 && h > 0) lvl = 1;
    // federal-style level 5 only after the story introduces it (doc 4.4.14): cap at 4 before Act 3
    const cap = this.g.flags?.get('federal_introduced') ? 5 : 4;
    this.level = Math.min(cap, Math.max(this.level, lvl));
    const p = this.g.player.char.pos;
    this.zone = { x: x ?? p.x, z: z ?? p.z, r: SEARCH_RADIUS[this.level] };
    this.agency = this.agencyAt(this.zone.x, this.zone.z);
    if (this.state === 'clear' || this.state === 'stop') this.state = 'search';
    this.evadeT = 0;
    this.stop = null;
    this.history.push({ why, t: this.g.simTime, level: this.level });
    if (this.level !== before) this.g.events.emit('wanted:changed', { level: this.level, before, agency: this.agency });
  }
  // A patrol saw a traffic offense at zero stars: pull over (doc 6.6 "traffic stops at layer 0-1 can be talked").
  trafficStop(unit) {
    if (this.level > 0 || this.stop) return;
    this.stop = { unit, t: 0 };
    this.state = 'stop';
    this.agency = this.agencyAt(this.g.player.char.pos.x, this.g.player.char.pos.z);
    this.g.events.emit('wanted:stop', this.stop);
    this.g.hud?.toast(t('wanted.stop'));
  }
  resolveStop(paid) {
    if (!this.stop) return;
    if (paid) { const fine = FINE[1]; this.g.economy?.charge(fine, 'Traffic citation'); this.g.hud?.toast(t('toast.fine', { amount: '$' + fine })); }
    this.stop = null; this.state = 'clear';
    this.g.events.emit('wanted:changed', { level: 0, before: 0 });
  }
  bribe() {
    if (this.level !== 1 || !this.g.economy?.spend(BRIBE, 'A quiet arrangement')) return false;
    this.clear('bribe'); return true;
  }
  payFine() {
    if (this.level > 2) return false;
    const fine = FINE[this.level];
    this.g.economy?.charge(fine, 'Fine at a clerk window');
    this.g.hud?.toast(t('toast.fine', { amount: '$' + fine.toLocaleString() }));
    this.clear('fine'); return true;
  }
  clear(how = 'evaded') {
    const before = this.level;
    this.heat = 0; this.level = 0; this.state = 'clear'; this.zone = null; this.stop = null; this.evadeT = 0;
    if (before > 0) { this.g.events.emit('wanted:changed', { level: 0, before, how }); if (how === 'evaded') this.g.hud?.toast(t('toast.wantedGone')); }
  }
  // ------------------------------------------------------------------ per tick
  update(dt) {
    const g = this.g, p = g.player.char;
    if (this.stop) {
      this.stop.t += dt;
      const u = this.stop.unit;
      if (!u || u.removed || u.destroyed) { this.resolveStop(false); return; }
      const d = Math.hypot(u.pos.x - p.pos.x, u.pos.z - p.pos.z);
      const fleeing = (p.vehicle ? p.vehicle.speed > 9 : Math.hypot(p.vel.x, p.vel.z) > 5) && this.stop.t > 3;
      if (fleeing || d > 120) { this.stop = null; this.add(1.2, p.pos.x, p.pos.z, 'resist'); }
      return;
    }
    if (this.level === 0) return;
    this.seenNow = !!g.police?.playerSeen;
    if (this.seenNow) {
      this.lastSeen = g.simTime; this.state = 'chase'; this.evadeT = 0;
      this.zone.x = p.pos.x; this.zone.z = p.pos.z; this.zone.r = SEARCH_RADIUS[this.level];
      this.agency = this.agencyAt(p.pos.x, p.pos.z);
    } else {
      if (g.simTime - this.lastSeen > 2.5) this.state = 'search';
      // the search zone drifts toward where they last saw you heading, and shrinks slowly (never onto your head)
      this.zone.r = Math.max(SEARCH_RADIUS[this.level] * 0.65, this.zone.r - dt * 1.5);
      const outside = Math.hypot(p.pos.x - this.zone.x, p.pos.z - this.zone.z) > this.zone.r;
      const hidden = g.player.hiddenInGarage || (p.vehicle?.kind === 'boat' && g.world.regionAt(p.pos.x, p.pos.z) === 'region.mangrove');
      if (outside || hidden) this.evadeT += dt * (hidden ? 2.5 : 1) * (this.evadeMul || 1);
      if (this.evadeT >= EVADE_SECONDS[this.level]) this.clear('evaded');
    }
  }
  evadeProgress() { return this.level ? clamp(this.evadeT / EVADE_SECONDS[this.level], 0, 1) : 0; }
  save() { return { heat: this.storyLock ? this.heat : 0 }; }
  load() { this.clear('load'); }
}
export { AGENCIES };
