// Long challenges #40-#50 (data/activities/challenges_data.js): progress tracking, XP and levels, rewards (cash,
// outfits, a stall, a van, a livery, a perk, the AMBOOLA Monarch) and the Challenges app in the phone. Each
// challenge runs off systems the game already has (vehicles, fishing, races, safehouses, photo mode, wanted) plus a
// few small set pieces of its own: a banner plane, street-light boxes, a rooftop show, wanted posters.
import * as THREE from 'three';
import { CHALLENGES, CH_PLACES, CH_PROPERTIES, HEISTS, CROWN_RACES, REWARD_OUTFITS, ITEM_NAMES, ENDURANCE_LIVERY, MONARCH_PAINT, LOAN, XP_PER_LEVEL } from '../../data/activities/challenges_data.js';
import { JUMPS, RACES, CAT_COUNT, TOKEN_COUNT } from '../../data/activities/activities_data.js';
import { AIRSTRIP } from '../../data/world/layout.js';
import { coastZ } from '../world/solara_to_dubai.js';
import { LEADS } from '../../data/tunables/player.js';
import { Rng } from '../core/rng.js';
import { fmtMoney } from '../core/math.js';
import { Character } from '../actors/character.js';
import { randomLook } from '../actors/human_model.js';
import { userLook, portraitUrl } from '../actors/user_humans.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const BY_ID = Object.fromEntries(CHALLENGES.map(c => [c.id, c]));
const dist = (a, x, z) => Math.hypot(a.x - x, a.z - z);
const LIGHT_COUNT = 30, POSTER_COUNT = 12, JUMP_GOAL = 100, ENDURE_GOAL = 50000;
const COP_LOOK = rng => ({ ...randomLook(rng), shirt: '#1f2f4f', pants: '#1b2333', jacket: null, hairStyle: 'cap', hat: '#1f2f4f' });

function freshState() {
  return {
    jumps: 0,
    loan: { phase: 'none', stall: false, owed: 0, till: 0, lastH: null, shiftAt: -99 },
    lights: [],
    fish: { pier: 0, boat: 0, value: 0, sold: false, king: 0, tries: 0 },
    van: 0,
    endure: 0,
    posters: [], charmAt: -99,
    visits: {},
    photo: false,
    perkUntil: -1, perkReady: -1,
    trailers: [], // challenges whose trailer has already played
  };
}

export class Challenges {
  constructor(game) {
    const g = this.g = game;
    this.rng = new Rng(4040);
    this.xp = 0; this.done = new Set(); this.items = new Set(); this.S = freshState();
    this.tracked = null; this.air = null; this.lastPos = null; this.clock = 0;
    this.banner = null; this.lightRun = null; this.show = null; this.chase = null;
    this.npcs = {}; this.places = {};
    g.save.register('challenges', {
      save: () => ({ xp: this.xp, done: [...this.done], items: [...this.items], s: this.S, tracked: this.tracked }),
      load: s => {
        if (!s) return;
        this.xp = s.xp || 0; this.done = new Set(s.done || []); this.items = new Set(s.items || []);
        this.S = { ...freshState(), ...(s.s || {}) }; this.S.loan = { ...freshState().loan, ...(this.S.loan || {}) }; this.S.fish = { ...freshState().fish, ...(this.S.fish || {}) };
        if (this.S.van === 4) this.S.van = 3; // the van itself is not saved: it waits behind the padlock again
        this.tracked = s.tracked && !this.done.has(s.tracked) ? s.tracked : null;
        this.refreshStatic();
      },
    });
    this.placeLights();
    this.placePosters();
    this.buildStall();
    g.interact.provider(c => this.prompts(c));
    g.events.on('player:sleep', p => this.onSleep(p));
    g.frameHooks.push({ frame: () => this.frame() });
  }
  // ------------------------------------------------------------------ places
  at(key) {
    if (this.places[key]) return this.places[key];
    const g = this.g, W = g.world, P = CH_PLACES[key];
    let x, z;
    if (P.pier !== undefined) { const p = g.activities.piers[P.pier]; x = p.x; z = p.z; }
    else if (P.poi) { const p = W.pois.find(q => q.id === P.poi); x = p.x; z = p.z; }
    else { const q = W.reachable(P.x, P.z); x = q.x; z = q.z; }
    const y = W.groundAt(x, z, W.terrain.height(x, z) + 3).y;
    return (this.places[key] = { x, y, z, name: P.name, area: P.area });
  }
  label(key) { const P = CH_PLACES[key]; return `${P.name} (${P.area})`; }
  night() { return this.g.time.nightFactor() > 0.4; }
  npc(key, look, spot, name) {
    const g = this.g;
    let n = this.npcs[key];
    if (n && !n.disposed && n.alive) return n;
    n = new Character(g, { kind: 'npc', faction: 'civ', look, x: spot.x, z: spot.z, y: spot.y });
    n.name = name; n.behavior = 'idle'; n.protected = true;
    g.characters.add(n);
    return (this.npcs[key] = n);
  }
  dropNpc(key) { const n = this.npcs[key]; if (n && !n.disposed) this.g.characters.remove(n); delete this.npcs[key]; }
  // ------------------------------------------------------------------ progress, rewards, XP
  level() { return 1 + Math.floor(this.xp / XP_PER_LEVEL); }
  complete(id) {
    const g = this.g, ch = BY_ID[id];
    if (!ch || this.done.has(id)) return;
    const lvl = this.level();
    this.done.add(id);
    const R = ch.reward;
    g.economy.earn(R.cash, `Challenge #${ch.n}: ${ch.name}`);
    this.xp += R.xp;
    for (const it of R.items) this.give(it);
    if (this.tracked === id) this.untrack();
    g.hud.banner(`Challenge #${ch.n} complete`, ch.name, `+${fmtMoney(R.cash)} · +${R.xp.toLocaleString()} XP · ${R.items.map(i => ITEM_NAMES[i]).join(', ')}`, 6000);
    g.audio?.blip(880, 0.5, 'triangle', 0.08, 'ui', 1320);
    if (this.level() > lvl) { const msg = `Level ${this.level()} — ${this.xp.toLocaleString()} XP`; setTimeout(() => g.hud.toast(msg), 1500); }
    g.events.emit('challenge:complete', { id, n: ch.n });
    g.flow?.checkpoint?.();
  }
  give(item) {
    const g = this.g;
    this.items.add(item);
    if (item === 'veh.lostvan') g.economy.owned.vehicles.push({ id: 'veh.sun6.van', name: 'The Lost Van', paint: '#f4efe6' });
    if (item === 'veh.monarch') g.economy.owned.vehicles.push({ id: 'veh.amboola.monarch', name: 'AMBOOLA Monarch', paint: MONARCH_PAINT });
    if (item === 'prop.stall' && !g.economy.owned.properties.includes('prop.stall')) g.economy.owned.properties.push('prop.stall');
    if (item === 'perk.cooldown') { const h = g.time.totalHours; this.S.perkUntil = h + 24; this.S.perkReady = h + 24 * 4; }
  }
  wear(id) {
    const g = this.g, o = REWARD_OUTFITS[id];
    if (!o || !this.items.has(id)) return;
    for (const c of [g.player.char]) {
      const base = LEADS[c.id]?.look; if (!base) continue;
      const look = { ...(c.baseLook || base), ...o.look };
      c.baseLook = look;
      if (!c.look?.user) { c.look = look; g.humans.applyLook(c.model); }
    }
    this.S.worn = id;
    g.hud.toast(g.player.chosen ? `${o.name}: on ${g.player.char.name}'s wardrobe (your chosen look keeps its own clothes)` : `Wearing the ${o.name}`);
  }
  isAmboola(v) { return v && v.spec.userModel === 'hypercar' && v.kind === 'car'; }
  // A goal list for the Solara Crown: short feats and long ones (the ten numbered long challenges plus ten
  // completion sets the game already tracks).
  shortGoals() {
    const A = this.g.activities;
    return [
      ...JUMPS.map((j, i) => [`Official stunt ramp ${i + 1}`, A.jumpsDone.has(j.id)]),
      ...RACES.map(r => [`Win ${r.name}`, A.racesWon.has(r.id)]),
      ['10 taxi fares', A.fares >= 10], ['10 courier deliveries', A.deliveries >= 10], ['Help 5 street events', A.events >= 5],
      ['Pet 6 cats', A.cats.size >= 6], ['10 Tide Tokens', A.tokens.size >= 10], ['10 postcards', A.postcards.size >= 10], ['Catch 10 fish', A.fish >= 10],
    ];
  }
  longGoals() {
    const g = this.g, A = g.activities;
    return [
      ...CHALLENGES.filter(c => c.id !== 'crown').map(c => [`#${c.n} ${c.name}`, this.done.has(c.id)]),
      ['Every cat', A.cats.size >= CAT_COUNT], ['Every Tide Token', A.tokens.size >= TOKEN_COUNT], ['Every official stunt ramp', A.jumpsDone.size >= JUMPS.length],
      ['Every postcard', A.postcards.size >= g.world.markers.length], ['Every district', g.discovery.districts.size >= g.world.zones.districtCount],
      ['Act 1 of the story', [...g.missions.done].filter(id => id.startsWith('mission.act1.')).length >= 18], ['50 taxi fares', A.fares >= 50], ['25 courier deliveries', A.deliveries >= 25],
      ['Every Night Line race', A.racesWon.size >= RACES.length], ['Catch 100 fish', A.fish >= 100],
    ];
  }
  crownParts() {
    const g = this.g, A = g.activities;
    const sh = this.shortGoals().filter(x => x[1]).length, lg = this.longGoals(), lgDone = lg.filter(x => x[1]).length;
    return [
      [`15 short challenges (${Math.min(sh, 15)}/15)`, sh >= 15],
      [`All ${lg.length} long challenges (${lgDone}/${lg.length})`, lgDone >= lg.length],
      ['Win the Goldshore Grand Prix or the Neon Night Circuit', CROWN_RACES.some(r => A.racesWon.has(r))],
      ['Finish one heist (Bright Green, Impound Gospel, Cinder Spit or July Is a Month)', HEISTS.some(h => g.missions.done.has(h))],
      ['Photo with the red-and-black AMBOOLA on Neon Pier at night', this.S.photo],
    ];
  }
  // one line of progress per challenge (the app and the HUD objective)
  progress(id) {
    const S = this.S, g = this.g;
    if (this.done.has(id)) return 'Complete';
    switch (id) {
      case 'jumps': return `${S.jumps} / ${JUMP_GOAL} clean jumps`;
      case 'loan': { const L = S.loan; return L.phase === 'none' ? 'Visit the Palmetto Credit Office' : !L.stall ? `Loan taken (owe ${fmtMoney(L.owed)}) · buy the stall` : `Stall open · takings ${fmtMoney(Math.floor(L.till))} · owe ${fmtMoney(L.owed)}`; }
      case 'banner': return this.banner ? `Gate ${this.banner.gate + 1} / 12` : 'Take the banner plane up at the Skydive Airstrip';
      case 'lights': return `${S.lights.length} / ${LIGHT_COUNT} blocks dark${this.night() ? '' : ' · night only'}`;
      case 'fishing': { const F = S.fish; return !F.sold ? `Pier ${F.pier}/20 · boat ${F.boat}/10${F.pier >= 20 && F.boat >= 10 ? ' · sell at the fish market' : ''}` : F.king === 2 ? 'King fish caught · bring it to the fish market' : 'Catch a king fish for the buyer'; }
      case 'van': return ['Part 1/5: talk to Rosa at the Al Wasl Fruit Souk', 'Part 2/5: look for a clue on Neon Pier (JBR jetty)', 'Part 3/5: find the witness in Coral Ridge (Al Barsha)', 'Part 4/5: open the locked lot in Palmetto Flats (Al Quoz)', 'Part 5/5: get the van to The Mangroves (Dubai Marina) in one piece'][S.van] || '';
      case 'endurance': return `${(S.endure / 1000).toFixed(1)} / 50 km in an AMBOOLA`;
      case 'concert': { const sh = this.show; return !sh ? 'Meet the band in DIFC (after 6 p.m.)' : { carry: `Speakers on the roof: ${sh.placed} / 4`, gen: 'Hook up the generator', song: `Keep the police off the roof: ${Math.max(0, Math.ceil(60 - sh.t))} s`, pack: 'Pack up the gear', escape: 'Get away from the roof' }[sh.phase]; }
      case 'posters': return S.posters.length < POSTER_COUNT ? `${S.posters.length} / ${POSTER_COUNT} posters torn down` : 'Talk the Midtown print-shop clerk round';
      case 'property': { const own = CH_PROPERTIES.filter(p => g.economy.owned.properties.includes(p.id)).length; if (own < 3) return `${own} / 3 properties owned`; const today = CH_PROPERTIES.filter(p => S.visits[p.id] === g.time.day).length; return `Visited ${today} / 3 today${today === 3 ? ' · sleep in one' : ''}`; }
      case 'crown': return `${this.crownParts().filter(p => p[1]).length} / 5 parts`;
    }
    return '';
  }
  // where the tracked challenge wants you next
  target(id) {
    const S = this.S, g = this.g;
    switch (id) {
      case 'loan': return S.loan.phase === 'none' || S.loan.stall ? (S.loan.stall && g.economy.cash < S.loan.owed ? this.at('stall') : this.at('credit')) : this.at('stall');
      case 'banner': return this.at('airfield');
      case 'lights': { const c = g.player.char; let best = null, bd = 1e9; for (const L of this.lights) if (!S.lights.includes(L.id)) { const d = dist(c.pos, L.x, L.z); if (d < bd) { bd = d; best = L; } } return best; }
      case 'fishing': { const F = S.fish; return F.sold && F.king !== 2 ? null : F.pier >= 20 && F.boat >= 10 || F.king === 2 ? this.at('fishMarket') : F.pier < 20 ? this.at('oldHarbor') : null; }
      case 'van': return [this.at('vanOwner'), this.at('neonPier'), this.at('coralRidge'), this.at('lockedLot'), this.at('mangroves')][S.van];
      case 'concert': return this.roof()?.van;
      case 'posters': return S.posters.length >= POSTER_COUNT ? this.at('printShop') : null;
      case 'property': { for (const p of CH_PROPERTIES) { const q = g.world.pois.find(x => x.id === p.id); if (q && (!g.economy.owned.properties.includes(p.id) || S.visits[p.id] !== g.time.day)) return q; } return null; }
      case 'crown': return this.crownParts()[4][1] ? null : this.at('neonPier');
    }
    return null;
  }
  track(id) {
    const g = this.g; this.tracked = id; this._tgtKey = null;
    const t = this.target(id);
    if (t) g.setWaypoint(t.x, t.z);
    g.hud.toast(`Tracking #${BY_ID[id].n} ${BY_ID[id].name}`);
    // the first time a challenge is tracked its trailer plays (unless the player is busy; it stays in the app)
    if (!this.S.trailers.includes(id) && g.trailer && !g.trailer.blocked(true)) { this.S.trailers.push(id); g.trailer.play(id); }
  }
  untrack() { const g = this.g; this.tracked = null; if (!g.missions.active && !g.activities.job) { g.hud.setObjective(null); } }
  busy() { return this.banner || this.show || this.chase || this.lightRun; }
  // ------------------------------------------------------------------ interactions
  prompts(c) {
    const g = this.g, S = this.S, out = [], P = c.pos, near = (p, r = 60) => p && Math.abs(p.x - P.x) < r && Math.abs(p.z - P.z) < r;
    const add = (p, label, action, o = {}) => out.push({ x: p.x, z: p.z, y: o.y, r: o.r || 3, label: typeof label === 'function' ? label : () => label, action, hold: o.hold || 0, priority: o.priority ?? 2, inVehicle: o.inVehicle, onFoot: o.onFoot, dy: o.dy });
    // #41 Palmetto Loan
    if (!this.done.has('loan')) {
      const L = S.loan, cr = this.at('credit'), st = this.at('stall');
      if (near(cr)) {
        if (L.phase === 'none') add(cr, `Palmetto Credit: borrow ${fmtMoney(LOAN.amount)} (repay ${fmtMoney(LOAN.owed)})`, () => { L.phase = 'loan'; L.owed = LOAN.owed; g.economy.earn(LOAN.amount, 'Palmetto Credit loan'); g.hud.toast('Loan approved. The juice stall at the Al Wasl Fruit Souk is for sale.'); g.setWaypoint(st.x, st.z); });
        else add(cr, `Repay the Palmetto loan — ${fmtMoney(L.owed)}`, () => {
          if (!L.stall) { g.hud.toast('Buy the stall first: that is what the loan is for.'); return; }
          if (!g.economy.spend(L.owed, 'Palmetto Credit repayment')) { g.hud.toast(`You need ${fmtMoney(L.owed)}. The stall is earning.`); return; }
          L.phase = 'paid'; this.complete('loan');
        }, { hold: 0.8 });
      }
      if (near(st)) {
        if (L.phase === 'loan' && !L.stall) add(st, `Buy the juice stall — ${fmtMoney(LOAN.stall)}`, () => { if (!g.economy.spend(LOAN.stall, 'Juice stall')) { g.hud.toast('Not enough cash.'); return; } L.stall = true; L.lastH = g.time.totalHours; this.refreshStatic(); g.hud.toast(`The stall is yours. It earns about ${fmtMoney(LOAN.perHour)} an hour; collect the takings here.`); });
      }
    }
    if (S.loan.stall && near(this.at('stall'))) {
      const st = this.at('stall'), L = S.loan;
      add({ x: st.x - 1.2, z: st.z }, () => `Collect the takings (${fmtMoney(Math.floor(L.till))})`, () => { const a = Math.floor(L.till); if (a < 1) { g.hud.toast('Nothing in the till yet.'); return; } L.till -= a; g.economy.earn(a, 'Juice stall takings'); });
      add({ x: st.x + 1.2, z: st.z }, 'Work a shift at the stall', () => {
        const h = g.time.totalHours;
        if (h - L.shiftAt < LOAN.shiftEvery) { g.hud.toast('The lunch rush is over. Come back in a couple of hours.'); return; }
        L.shiftAt = h; g.economy.earn(LOAN.shift, 'Juice stall shift'); g.hud.toast(`A busy shift: +${fmtMoney(LOAN.shift)}`);
      }, { hold: 2.5 });
    }
    // #42 Sky Banner
    if (!this.done.has('banner') && !this.banner && near(this.at('airfield'))) add(this.at('airfield'), 'Sky Banner: tow the AMBOOLA banner over Downtown', () => this.startBanner());
    // #43 street lights
    if (!this.done.has('lights') && this.night()) for (const L of this.lights) if (!S.lights.includes(L.id) && near(L, 6) && !this.lightRun && !(L.darkUntil > g.simTime))
      add(L, 'Smash the street-light box', () => this.smashLight(L), { hold: 1.2, r: 2.6 });
    // #44 fishing: the fish market
    if (!this.done.has('fishing') && near(this.at('fishMarket'))) {
      const F = S.fish, m = this.at('fishMarket');
      if (!F.sold && F.pier >= 20 && F.boat >= 10) add(m, () => `Sell the full catch (30 fish, ${fmtMoney(F.value)})`, () => { F.sold = true; F.king = 1; g.economy.earn(F.value, 'Old Harbor catch'); g.hud.toast('The buyer wants one more thing: a king fish. They bite from the pier or a boat.'); });
      if (F.king === 2) add(m, 'Hand over the king fish', () => this.complete('fishing'));
    }
    // #45 The Lost Van
    if (!this.done.has('van')) this.vanPrompts(add, near);
    // #47 Roof Concert
    if (!this.done.has('concert')) this.concertPrompts(add, near, c);
    // #48 posters and the print shop
    if (!this.done.has('posters')) {
      for (const p of this.posters) if (!S.posters.includes(p.id) && near(p, 5)) add(p, 'Tear down your wanted poster', () => this.tearPoster(p), { r: 2.6, priority: 3 });
      if (S.posters.length >= POSTER_COUNT && near(this.at('printShop'))) add(this.at('printShop'), 'Talk to the print-shop clerk', () => this.clerk());
    }
    return out;
  }
  // ------------------------------------------------------------------ #40 jumps, #46 endurance, #41 stall takings
  updDriving(dt) {
    const g = this.g, c = g.player.char, v = c.vehicle, S = this.S;
    if (!this.done.has('jumps')) {
      if (!v || v.driver !== c || !['car', 'moto', 'bicycle'].includes(v.kind)) this.air = null;
      else if (!v.grounded) { if (!this.air) this.air = { h: v.health, t: 0 }; this.air.t = Math.max(this.air.t, v.airTime); }
      else if (this.air) {
        const a = this.air; this.air = null;
        if (a.t >= 0.55) {
          if (!v.destroyed && v.health >= a.h - v.maxHealth * 0.08) { S.jumps++; g.hud.toast(`Clean jump ${S.jumps} / ${JUMP_GOAL}`, 1600); if (S.jumps >= JUMP_GOAL) this.complete('jumps'); }
          else g.hud.toast('Messy landing: that one does not count', 1600);
        }
      }
    }
    if (!this.done.has('endurance')) {
      if (this.isAmboola(v) && v.driver === c) {
        if (this.lastPos) {
          const d = Math.hypot(v.pos.x - this.lastPos.x, v.pos.z - this.lastPos.z);
          if (d < 8) { const before = Math.floor(S.endure / 5000); S.endure += d; if (Math.floor(S.endure / 5000) > before && S.endure < ENDURE_GOAL) g.hud.toast(`AMBOOLA Endurance: ${(S.endure / 1000).toFixed(0)} / 50 km`, 2200); }
        }
        this.lastPos = { x: v.pos.x, z: v.pos.z };
        if (S.endure >= ENDURE_GOAL) {
          if (v.health >= v.maxHealth * 0.4) this.complete('endurance');
          else if (!this._endWarn) { this._endWarn = true; g.hud.toast('50 km done, but this car is badly damaged. Repair it at a respray garage and finish the drive.'); }
        }
      } else this.lastPos = null;
    }
    const L = S.loan;
    if (L.stall) { const h = g.time.totalHours; if (L.lastH == null) L.lastH = h; const dh = Math.max(0, h - L.lastH); L.till = Math.min(LOAN.cap, L.till + dh * LOAN.perHour); L.lastH = h; }
  }
  buildStall() {
    const g = this.g, st = this.at('stall');
    const grp = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: '#8a5a32', roughness: 0.85 });
    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1, 1.1), wood); counter.position.y = 0.5; grp.add(counter);
    for (const sx of [-1.2, 1.2]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6), wood); p.position.set(sx, 1.2, -0.45); grp.add(p); }
    this.awningMat = new THREE.MeshStandardMaterial({ color: '#7a7a7a', roughness: 0.8 });
    const aw = new THREE.Mesh(new THREE.BoxGeometry(3, 0.08, 1.6), this.awningMat); aw.position.set(0, 2.4, 0); aw.rotation.x = 0.18; grp.add(aw);
    const fruit = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.25, 0.7), new THREE.MeshStandardMaterial({ color: '#e8a33a', roughness: 0.7 })); fruit.position.y = 1.12; grp.add(fruit);
    this.stallFruit = fruit;
    grp.position.set(st.x, st.y, st.z);
    g.scene.add(grp); this.stallMesh = grp;
    this.refreshStatic();
  }
  refreshStatic() {
    if (this.awningMat) { const own = this.S.loan.stall; this.awningMat.color.set(own ? '#2fb3a6' : '#7a7a7a'); this.stallFruit.visible = own; }
    for (const p of this.posters || []) if (this.S.posters.includes(p.id) && p.mesh) { this.g.scene.remove(p.mesh); p.mesh = null; }
  }
  // ------------------------------------------------------------------ #42 Sky Banner
  startBanner() {
    const g = this.g, c = g.player.char;
    if (g.missions.active || g.activities.job) { g.hud.toast('Finish what you are doing first.'); return; }
    if (g.weather.airGrounded) { g.hud.toast('Flights are grounded in this weather.'); return; }
    const x = AIRSTRIP.x0 + 40, z = AIRSTRIP.z;
    const v = g.vehicles.spawn('veh.plane.cessnaish', x, z, Math.PI / 2, { owner: 'player', paint: '#f4efe6' });
    if (c.vehicle) g.player.exitVehicle(c, true);
    g.player.enterVehicle(c, v, 0);
    // the banner: a rope and a cloth with AMBOOLA on it
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
    const x2 = cv.getContext('2d'); x2.fillStyle = '#f4efe6'; x2.fillRect(0, 0, 512, 128); x2.fillStyle = '#b3121b'; x2.font = 'bold 92px Arial, sans-serif'; x2.textAlign = 'center'; x2.textBaseline = 'middle'; x2.fillText('AMBOOLA', 256, 68);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const grp = new THREE.Group();
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(18, 4.5), new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.9 }));
    cloth.position.x = -9 - 14; grp.add(cloth);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 14, 4).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#333' })); rope.position.x = -7; grp.add(rope);
    g.scene.add(grp);
    this.banner = { v, gate: 0, gates: this.bannerGates(), grp, h0: v.health, up: false, t: 0 };
    g.hud.toast('Hold sprint for throttle, take off east, climb and fly the loop of gold rings over Downtown twice. Do not land.', 7000);
  }
  bannerGates() {
    const W = this.g.world, L = CH_PLACES.loop, B = W.city.buildings || [], out = [];
    const N = 6, pts = [];
    for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2 - Math.PI / 2; pts.push({ x: L.x + Math.cos(a) * L.r, z: L.z + Math.sin(a) * L.r }); }
    const tallest = (x, z, r) => { let h = 0; for (const b of B) { const hw = (b.w || 0) / 2 + r, hd = (b.d || 0) / 2 + r; if (Math.abs(b.x - x) < hw && Math.abs(b.z - z) < hd) h = Math.max(h, b.h || 0); } return h; };
    for (let i = 0; i < N; i++) {
      let h = 0;
      for (const j of [i - 1, i + 1]) { const q = pts[(j + N) % N]; for (let k = 0; k <= 8; k++) { const t = k / 8 / 2; h = Math.max(h, tallest(pts[i].x + (q.x - pts[i].x) * t, pts[i].z + (q.z - pts[i].z) * t, 120)); } }
      out.push({ x: pts[i].x, z: pts[i].z, y: Math.min(560, Math.max(170, h + 90)) });
    }
    return out;
  }
  updBanner(dt) {
    const B = this.banner; if (!B) return;
    const g = this.g, c = g.player.char, v = B.v, W = g.world;
    B.t += dt;
    const fail = why => { g.hud.toast(why + ' Try again at the Skydive Airstrip.', 5000); this.endBanner(); };
    if (v.destroyed || v.removed) return fail('The plane is down.');
    if (c.vehicle !== v) return fail('You left the plane: the banner is down.');
    const ground = W.terrain.height(v.pos.x, v.pos.z);
    if (!v.grounded && v.pos.y - ground > 15) B.up = true;
    if (B.up && v.grounded) return fail('You landed: the banner dropped.');
    if (!v.grounded && v.pos.y - ground > 4 && W.colliders.resolveCircle({ x: v.pos.x, y: v.pos.y - 1.5, z: v.pos.z }, 3, 3)) { v.hurt(300, 'impact'); return fail('You clipped a building.'); }
    if (v.health < B.h0 * 0.75) return fail('The plane took a hit and the banner tore loose.');
    const q = B.gates[B.gate % B.gates.length];
    if (Math.hypot(v.pos.x - q.x, v.pos.z - q.z) < 45 && Math.abs(v.pos.y - q.y) < 40) {
      B.gate++; g.audio?.blip(1000, 0.2, 'sine', 0.06, 'ui', 1400);
      if (B.gate >= B.gates.length * 2) { this.endBanner(); this.complete('banner'); return; }
    }
    const n = B.gates[B.gate % B.gates.length];
    g.markers.set('ch.gate', { x: n.x, y: n.y - 4, z: n.z, kind: 'gate', r: 34, color: '#f2c14e' });
    if (this._bannerGate !== B.gate) { this._bannerGate = B.gate; g.setWaypoint(n.x, n.z); }
    g.hud.setObjective(B.up ? `Fly through gate ${B.gate % B.gates.length + 1} of 6 (lap ${Math.floor(B.gate / B.gates.length) + 1} of 2) · ${Math.round(n.y)} m up` : 'Take off: hold sprint for throttle, pull back to climb', `Altitude ${Math.round(v.pos.y - ground)} m`, '#42 Sky Banner');
  }
  endBanner() {
    const B = this.banner; if (!B) return;
    const g = this.g;
    g.scene.remove(B.grp); g.markers.remove('ch.gate'); g.hud.setObjective(null); g.setWaypoint(null);
    this.banner = null; this._bannerGate = null;
  }
  // ------------------------------------------------------------------ #43 street lights
  placeLights() {
    const g = this.g, W = g.world, net = W.roads, rng = new Rng(4343), out = [];
    const doors = W.doors.filter(d => d.zone && d.zone !== 'rural');
    const order = doors.map(d => [rng.next(), d]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    for (const space of [380, 220, 120]) {
      for (const d of order) {
        if (out.length >= LIGHT_COUNT) break;
        if (out.some(o => Math.hypot(o.x - d.x, o.z - d.z) < space)) continue;
        const n = net.nearestEdge(d.x, d.z, 120, e => e.side > 0 && e.kind !== 'highway');
        if (!n) continue;
        const p = net.pointOnEdge(n.edge, n.s, n.edge.halfW + Math.max(1.4, n.edge.side * 0.5));
        out.push({ id: 'L' + out.length, x: p.x, z: p.z, ang: p.ang || 0, y: W.groundAt(p.x, p.z, W.terrain.height(p.x, p.z) + 3).y });
      }
    }
    this.lights = out;
    this.lightGeo = { box: new THREE.BoxGeometry(0.6, 1.2, 0.4), pole: new THREE.CylinderGeometry(0.07, 0.09, 6, 6), bulb: new THREE.SphereGeometry(0.28, 8, 6) };
    this.lightMat = { box: new THREE.MeshStandardMaterial({ color: '#59616b', roughness: 0.6, metalness: 0.4 }), boxDone: new THREE.MeshStandardMaterial({ color: '#2a2c30', roughness: 0.9 }), pole: new THREE.MeshStandardMaterial({ color: '#3a3f46', roughness: 0.7 }) };
  }
  lightMesh(L) {
    const G = this.lightGeo, M = this.lightMat, grp = new THREE.Group();
    const box = new THREE.Mesh(G.box, M.box); box.position.y = 0.6; grp.add(box); L.box = box;
    L.bulbMat = new THREE.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffd27a', emissiveIntensity: 2.2, toneMapped: false });
    for (const k of [-1, 0, 1]) {
      const px = Math.cos(L.ang) * k * 9, pz = -Math.sin(L.ang) * k * 9;
      const pole = new THREE.Mesh(G.pole, M.pole); pole.position.set(px, 3, pz); grp.add(pole);
      const b = new THREE.Mesh(G.bulb, L.bulbMat); b.position.set(px, 6.1, pz); grp.add(b);
    }
    grp.position.set(L.x, L.y, L.z);
    this.g.scene.add(grp); L.mesh = grp;
  }
  smashLight(L) {
    const g = this.g;
    L.darkUntil = g.simTime + 20;
    this.lightRun = { L, t: 0, counted: false };
    g.audio?.blip(160, 0.35, 'sawtooth', 0.09, 'sfx', 60);
    g.fx?.emit?.('sparks', L.x, L.y + 1, L.z, 14, 4);
    g.hud.toast('Lights out. Get 60 m away before the police turn up (15 s).', 3500);
  }
  updLights(dt) {
    const g = this.g, c = g.player.char, night = this.night(), S = this.S;
    // build the clusters near the player, drop the far ones
    if ((this.clock * 2 | 0) !== this._lightTick) {
      this._lightTick = this.clock * 2 | 0;
      for (const L of this.lights) {
        const d = dist(c.pos, L.x, L.z);
        if (d < 450 && !L.mesh) this.lightMesh(L);
        else if (d > 650 && L.mesh) { g.scene.remove(L.mesh); L.bulbMat.dispose(); L.mesh = null; }
      }
    }
    for (const L of this.lights) if (L.mesh) {
      const dark = L.darkUntil > g.simTime;
      L.bulbMat.emissiveIntensity = dark ? 0 : night ? 2.4 : 0.15;
      L.bulbMat.color.set(dark ? '#333' : '#fff3c4');
      L.box.material = S.lights.includes(L.id) ? this.lightMat.boxDone : this.lightMat.box;
    }
    const R = this.lightRun; if (!R) return;
    R.t += dt;
    const d = dist(c.pos, R.L.x, R.L.z);
    if (!R.counted && d > 60) {
      R.counted = true; S.lights.push(R.L.id);
      g.hud.toast(`Block dark: ${S.lights.length} / ${LIGHT_COUNT}`);
      this.endLightRun();
      if (S.lights.length >= LIGHT_COUNT) this.complete('lights');
      return;
    }
    if (R.t >= 15) { g.wanted.add(1.5, R.L.x, R.L.z, 'vandalism'); g.hud.toast('The police caught you at the box. That block does not count.'); this.endLightRun(); return; }
    g.hud.setObjective(`Get away from the box: ${Math.round(d)} / 60 m`, `${Math.ceil(15 - R.t)} s`, '#43 Street Light Tour');
    g.hud.setMeter(Math.min(1, d / 60));
  }
  endLightRun() { const g = this.g; this.lightRun = null; if (!g.missions.active && !g.activities.job) { g.hud.setObjective(null); g.hud.setMeter(null); } }
  // ------------------------------------------------------------------ #44 fishing (called by Activities on each catch)
  onFish(where, pier) {
    if (this.done.has('fishing')) return null;
    const g = this.g, F = this.S.fish;
    if (!F.sold) {
      const val = 12 + Math.round(this.rng.range(0, 30));
      if (where === 'pier' && pier === CH_PLACES.oldHarbor.pier && F.pier < 20) { F.pier++; F.value += val; g.hud.toast(`Old Harbor job: on ice. Pier ${F.pier}/20 · boat ${F.boat}/10`); return 'kept'; }
      if (where === 'boat' && F.boat < 10) { F.boat++; F.value += val; g.hud.toast(`Old Harbor job: on ice. Pier ${F.pier}/20 · boat ${F.boat}/10`); return 'kept'; }
      return null;
    }
    if (F.king === 1) {
      F.tries++;
      if (this.rng.next() < 0.3 || F.tries >= 5) { F.king = 2; g.hud.toast('A KING FISH! Take it to the Old Harbor fish market.', 5000); g.setWaypoint(this.at('fishMarket').x, this.at('fishMarket').z); return 'king'; }
    }
    return null;
  }
  // ------------------------------------------------------------------ #45 The Lost Van
  vanPrompts(add, near) {
    const g = this.g, S = this.S;
    const part = S.van;
    if (part === 0 && near(this.at('vanOwner'))) {
      const n = this.npcs.rosa; if (n) add(n.pos, 'Ask Rosa about her van', () => this.say([['Rosa', 'My delivery van vanished last night, flowers and all. The driver said he stopped at Neon Pier, on the JBR jetty.'], ['Rosa', 'Find it. Bring it back in one piece and you can keep driving it for me.']], () => { S.van = 1; this.retarget(); }), { r: 3 });
    }
    if (part === 1 && near(this.at('neonPier'))) add(this.at('neonPier'), 'Search the pier for clues', () => this.say([['', 'A torn delivery note under a bench: "Coral Ridge, Danny, he saw them".']], () => { S.van = 2; this.retarget(); }), { hold: 2, r: 5 });
    if (part === 2 && near(this.at('coralRidge'))) {
      const n = this.npcs.danny; if (n) add(n.pos, 'Ask Danny what he saw', () => this.say([['Danny', 'A white van? Two guys drove it into the yard lot in Palmetto Flats, the one with the new padlock.'], ['Danny', 'They will not leave it alone for long.']], () => { S.van = 3; this.retarget(); }), { r: 3 });
    }
    if (part === 3 && near(this.at('lockedLot'))) add(this.at('lockedLot'), 'Cut the padlock', () => this.openLot(), { hold: 3, r: 4 });
  }
  // lines of dialogue on game time (they wait while the game is paused); `then` runs after the last one
  say(lines, then) { this.talk = { lines, i: 0, t: 0, then }; }
  updTalk(dt) {
    const T = this.talk; if (!T) return;
    T.t -= dt;
    if (T.t > 0) return;
    if (T.i >= T.lines.length) { this.talk = null; T.then?.(); return; }
    const [who, text] = T.lines[T.i++];
    const said = this.g.audio?.voice(who, text) || 0, d = Math.max(3.9, said + 0.5);
    this.g.hud.subtitle(who, text, d * 1000 - 100); T.t = d;
  }
  retarget() { if (this.tracked) { this._tgtKey = null; const t = this.target(this.tracked); if (t) this.g.setWaypoint(t.x, t.z); } }
  openLot() {
    const g = this.g, p = this.at('lockedLot');
    const v = g.vehicles.spawn('veh.sun6.van', p.x + 5, p.z, 0, { owner: 'player', paint: '#f4efe6', parked: true });
    v.name = 'The Lost Van'; this.van = v; this.S.van = 4;
    g.hud.toast('There it is. Get in, and expect company.');
    this.retarget();
  }
  updVan(dt) {
    const g = this.g, S = this.S, c = g.player.char;
    if (this.done.has('van')) return;
    // the two people you talk to stand where the story needs them while you are close
    const keep = (key, look, place, name, want) => { const p = this.at(place); if (want && dist(c.pos, p.x, p.z) < 160) this.npc(key, look, p, name); else if (this.npcs[key] && dist(c.pos, p.x, p.z) > 220) this.dropNpc(key); };
    keep('rosa', userLook('rosa'), 'vanOwner', 'Rosa', S.van === 0);
    keep('danny', userLook('danny'), 'coralRidge', 'Danny', S.van === 2);
    if (S.van !== 4) return;
    const v = this.van;
    if (!v || v.removed || v.destroyed) { g.hud.toast('The van is wrecked. Rosa has a spare key to a second one in the same lot.', 5000); this.endChase(); this.van = null; S.van = 3; this.retarget(); return; }
    const end = this.at('mangroves');
    if (c.vehicle === v && !this.chase) {
      this.chase = { t: 0, cars: [] };
      for (let i = 0; i < 2; i++) {
        const back = 110 + i * 25, a = v.yaw + Math.PI;
        const cv = g.vehicles.spawn('veh.duro.sandspit', v.pos.x + Math.sin(a) * back, v.pos.z + Math.cos(a) * back, v.yaw, { paint: '#1b1a17' });
        const d = new Character(g, { kind: 'npc', faction: 'civ', look: { ...randomLook(this.rng), shirt: '#1b1a17' }, x: cv.pos.x, z: cv.pos.z });
        g.characters.add(d); g.player.enterVehicle(d, cv, 0);
        cv.ai = { route: null, routeT: 0, stuck: 0, hint: 1, ri: 0 };
        this.chase.cars.push({ v: cv, d });
      }
      g.hud.toast('The thieves want it back. Lose them or outrun them to The Mangroves.', 4500);
    }
    if (this.chase) {
      this.chase.t += dt;
      // they bump the van and drop back, in turns, rather than grinding it to scrap
      this.chase.cars.forEach((k, i) => { if (k.v.removed || k.v.destroyed) return; const ram = (this.chase.t + i * 3.5) % 8 < 2.5; g.police.steerTo(k.v, v.pos.x, v.pos.z, ram ? 34 : 22, dt, ram); });
      if (this.chase.t > 150) this.endChase(false);
    }
    g.markers.set('ch.van', { x: end.x, z: end.z, kind: 'start', r: 8, color: '#4fbf7a' });
    if (c.vehicle === v) g.hud.setObjective('Bring the van to The Mangroves (Dubai Marina) in one piece', `Van ${Math.round(v.health / v.maxHealth * 100)} %`, '#45 The Lost Van');
    if (dist(v.pos, end.x, end.z) < 16 && v.speed < 3) {
      if (v.health < v.maxHealth * 0.35) { if (!this._vanWarn) { this._vanWarn = true; g.hud.toast('Rosa will not take it in this state. Get it repaired at a respray garage first.'); } return; }
      this.endChase(); g.markers.remove('ch.van'); g.hud.setObjective(null);
      this.complete('van');
    }
  }
  endChase(remove = true) {
    const ch = this.chase; if (!ch) return;
    const g = this.g;
    for (const k of ch.cars) {
      if (remove || dist(k.v.pos, g.player.char.pos.x, g.player.char.pos.z) > 120) {
        if (k.v.driver) g.player.exitVehicle(k.d, true);
        if (!k.d.disposed) g.characters.remove(k.d);
        if (!k.v.removed && g.player.char.vehicle !== k.v) g.vehicles.remove(k.v);
      } else k.v.ai = null;
    }
    this.chase = null;
  }
  // ------------------------------------------------------------------ #47 Roof Concert
  roof() {
    if (this._roof !== undefined) return this._roof;
    const g = this.g, W = g.world, R = CH_PLACES.roof, [x0, z0, x1, z1] = R.rect;
    let best = null, bs = 1e9;
    for (const b of W.city.buildings || []) {
      if (b.x < x0 || b.x > x1 || b.z < z0 || b.z > z1) continue;
      if (!(b.w >= 24 && b.d >= 24 && b.w <= 160 && b.d <= 160 && b.h >= 15 && b.h <= 110)) continue;
      const top = W.groundAt(b.x, b.z, 1e9).y;
      if (top < W.terrain.height(b.x, b.z) + 12) continue;
      const s = Math.hypot(b.x - R.x, b.z - R.z) + Math.abs(b.h - 40) * 4;
      if (s < bs) { bs = s; best = { b, top }; }
    }
    if (!best) return (this._roof = null);
    const { b } = best;
    // the main roof: the height most of the footprint shares (roofs have plant rooms and steps on them)
    const lvl = new Map(), pts = [];
    for (let dx = -b.w / 2 + 1; dx < b.w / 2; dx += 2) for (let dz = -b.d / 2 + 1; dz < b.d / 2; dz += 2) {
      const x = b.x + dx, z = b.z + dz, y = W.groundAt(x, z, 1e9).y;
      if (y < W.terrain.height(x, z) + 8) continue;
      const k = Math.round(y * 2) / 2; lvl.set(k, (lvl.get(k) || 0) + 1); pts.push({ x, y, z, k });
    }
    const roofK = [...lvl.entries()].sort((a, c) => c[1] - a[1])[0][0];
    const flat = (x, z, r) => { for (const [ox, oz] of [[r, 0], [-r, 0], [0, r], [0, -r], [r, r], [-r, -r], [r, -r], [-r, r]]) if (Math.abs(W.groundAt(x + ox, z + oz, 1e9).y - roofK) > 0.6) return false; return true; };
    const on = pts.filter(p => p.k === roofK && flat(p.x, p.z, 3));
    const cx = on.reduce((a, p) => a + p.x, 0) / on.length, cz = on.reduce((a, p) => a + p.z, 0) / on.length;
    const pick = f => on.reduce((a, p) => (f(p) < f(a) ? p : a), on[0]);
    const st = pick(p => Math.hypot(p.x - cx, p.z - cz));
    const stage = { x: st.x, y: st.y, z: st.z };
    const sp = pick(p => -p.x + Math.abs(p.z - b.z) * 0.3); // the +x side, near the middle of that wall
    const stairsTop = { x: sp.x, y: sp.y, z: sp.z };
    const gq = on.find(p => Math.hypot(p.x - stage.x, p.z - stage.z) > 4 && Math.hypot(p.x - stage.x, p.z - stage.z) < 9) || stage;
    let ex = stairsTop.x + 1; while (ex < b.x + b.w && W.groundAt(ex, stairsTop.z, 1e9).y > W.terrain.height(ex, stairsTop.z) + 3) ex += 1;
    const dq = W.snapOut(ex + 2, stairsTop.z); const door = { x: dq.x, z: dq.z, y: W.groundAt(dq.x, dq.z, W.terrain.height(dq.x, dq.z) + 3).y };
    const vq = W.snapOut(door.x + 7, door.z + 5); const van = { x: vq.x, z: vq.z, y: W.groundAt(vq.x, vq.z, W.terrain.height(vq.x, vq.z) + 3).y };
    return (this._roof = { stage, gen: { x: gq.x, y: gq.y, z: gq.z }, stairsTop, door, van, b });
  }
  concertPrompts(add, near, c) {
    const g = this.g, R = this.roof(); if (!R) return;
    const sh = this.show;
    if (!sh) {
      if (near(R.van) && this.npcs.marcus) add(this.npcs.marcus.pos, () => g.time.inWindow(18, 3) ? 'Help the band put on the rooftop show' : 'The band sets up after 6 p.m.', () => {
        if (!g.time.inWindow(18, 3)) { g.hud.toast('Come back after 6 p.m.'); return; }
        if (g.missions.active) { g.hud.toast('Finish what you are doing first.'); return; }
        this.startShow();
      }, { r: 3 });
      return;
    }
    const up = Math.abs(c.pos.y - R.stage.y) < 4;
    if (!up && near(R.door, 10)) add(R.door, 'Take the stairs to the roof', () => this.teleport(R.stairsTop), { r: 2.5 });
    if (up && near(R.stairsTop, 10)) add(R.stairsTop, 'Take the stairs down', () => this.teleport(R.door), { r: 2.5, y: R.stairsTop.y });
    if (sh.phase === 'carry') {
      const left = 4 - sh.placed - (sh.carrying ? 1 : 0);
      if (!sh.carrying && left > 0 && near(R.van, 10)) add(R.van, `Pick up a speaker (${left} left)`, () => { sh.carrying = true; sh.crates[sh.placed].visible = true; }, { r: 3.5 });
      if (sh.carrying && up && near(R.stage, 12)) add(R.stage, 'Set the speaker down', () => {
        const m = sh.crates[sh.placed]; const k = sh.placed;
        m.position.set(R.stage.x + (k % 2 ? 2.4 : -2.4), R.stage.y + 0.5, R.stage.z + (k < 2 ? -1.5 : 1.5));
        sh.carrying = false; sh.placed++;
        if (sh.placed >= 4) { sh.phase = 'gen'; g.hud.toast('All four speakers up. Hook up the generator.'); }
      }, { r: 4, y: R.stage.y });
    }
    if (sh.phase === 'gen' && up && near(R.gen, 8)) add(R.gen, 'Hook up the generator', () => this.startSong(), { hold: 2.5, r: 3, y: R.gen.y });
    if (sh.phase === 'song') for (const cop of sh.cops) if (!cop.leaving && near(cop.n.pos, 4)) add(cop.n.pos, 'Talk the officer down', () => { cop.leaving = true; g.hud.toast('"Fine. One song. I did not see anything."'); }, { hold: 1, r: 2.6, y: cop.n.pos.y, priority: 4 });
    if (sh.phase === 'pack' && up && near(R.stage, 8)) add(R.stage, 'Pack up the gear', () => this.packUp(), { hold: 2.5, r: 4, y: R.stage.y });
  }
  teleport(p) {
    const g = this.g, c = g.player.char;
    g.flow.fadeThen(() => { c.pos.set(p.x, p.y + 0.05, p.z); c.prevPos.copy(c.pos); c.vel.set(0, 0, 0); c.vy = 0; }, 350);
  }
  startShow() {
    const g = this.g, R = this.roof();
    const geo = new THREE.BoxGeometry(0.8, 1.1, 0.7), mat = new THREE.MeshStandardMaterial({ color: '#1b1a17', roughness: 0.6 });
    const crates = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(geo, mat); m.visible = false; g.scene.add(m); return m; });
    const gen = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.9, 0.8), new THREE.MeshStandardMaterial({ color: '#c0392b', roughness: 0.5 })); gen.position.set(R.gen.x, R.gen.y + 0.45, R.gen.z); g.scene.add(gen);
    this.show = { phase: 'carry', placed: 0, carrying: false, crates, gen, cops: [], band: [], t: 0, waves: 0 };
    g.setWaypoint(R.door.x, R.door.z);
    g.hud.toast('Carry the four speakers from the van up to the roof, one at a time.', 5000);
  }
  startSong() {
    const g = this.g, R = this.roof(), sh = this.show;
    sh.phase = 'song'; sh.t = 0;
    const looks = ['marcus', 'zoe', 'erik'];
    for (let i = 0; i < 3; i++) { const n = new Character(g, { kind: 'npc', faction: 'civ', look: userLook(looks[i]), x: R.stage.x + (i - 1) * 1.8, z: R.stage.z }); n.protected = true; n.name = 'Band'; g.characters.add(n); sh.band.push(n); }
    this.dropNpc('marcus');
    g.hud.toast('Song one. Police will come up the stairs: talk them down before they reach the stage.', 5000);
  }
  packUp() {
    const g = this.g, R = this.roof(), sh = this.show;
    for (const m of sh.crates) g.scene.remove(m);
    g.scene.remove(sh.gen);
    for (const n of sh.band) if (!n.disposed) g.characters.remove(n);
    sh.band = []; sh.phase = 'escape';
    g.wanted.add(1.2, R.stage.x, R.stage.z, 'noise');
    g.hud.toast('Somebody called it in. Get off the roof and away.');
  }
  endShow(failMsg) {
    const g = this.g, sh = this.show; if (!sh) return;
    for (const m of sh.crates) g.scene.remove(m);
    g.scene.remove(sh.gen);
    for (const n of [...sh.band, ...sh.cops.map(c => c.n)]) if (!n.disposed) g.characters.remove(n);
    this.show = null;
    if (!g.missions.active) { g.hud.setObjective(null); g.hud.setMeter(null); }
    if (failMsg) g.hud.toast(failMsg, 5000);
  }
  updConcert(dt) {
    if (this.done.has('concert')) return;
    const g = this.g, c = g.player.char, R = this.roof(); if (!R) return;
    if (!this.show) {
      if (dist(c.pos, R.van.x, R.van.z) < 160) {
        if (!this.npcs.marcus) { this.npc('marcus', userLook('marcus'), R.van, 'Marcus'); }
        if (!this.bandVan || this.bandVan.removed) { this.bandVan = g.vehicles.spawn('veh.sun6.van', R.van.x + 4, R.van.z + 2, 0, { parked: true, paint: '#d6427e' }); }
      } else if (dist(c.pos, R.van.x, R.van.z) > 260) { this.dropNpc('marcus'); if (this.bandVan && !this.bandVan.removed && c.vehicle !== this.bandVan) g.vehicles.remove(this.bandVan); this.bandVan = null; }
      return;
    }
    const sh = this.show;
    if (!c.alive) return this.endShow('The show is off.');
    if (sh.carrying) { const m = sh.crates[sh.placed]; m.position.set(c.pos.x, c.pos.y + 1.95, c.pos.z); }
    for (const n of sh.band) { n.intent.dance = true; n.phase += dt * 3; }
    if (sh.phase === 'song') {
      sh.t += dt;
      if ((sh.t > 8 && sh.waves === 0) || (sh.t > 30 && sh.waves === 1)) {
        sh.waves++;
        for (let i = 0; i < 2; i++) { const n = new Character(g, { kind: 'npc', faction: 'civ', look: COP_LOOK(this.rng), x: R.stairsTop.x - i * 1.2, z: R.stairsTop.z + i, y: R.stairsTop.y }); n.name = 'Officer'; g.characters.add(n); sh.cops.push({ n, leaving: false }); }
        g.hud.toast('Police on the stairs!');
      }
      for (const cop of [...sh.cops]) {
        const n = cop.n;
        if (n.disposed || !n.alive || n.knockT > 0) { cop.leaving = true; }
        const goal = cop.leaving ? R.stairsTop : R.stage;
        const dx = goal.x - n.pos.x, dz = goal.z - n.pos.z, d = Math.hypot(dx, dz);
        if (cop.leaving && d < 1.5) { if (!n.disposed) g.characters.remove(n); sh.cops.splice(sh.cops.indexOf(cop), 1); continue; }
        if (!n.disposed && n.alive) { n.intent.mx = dx; n.intent.mz = dz; n.intent.speed = cop.leaving ? 2.4 : 1.9; }
        if (!cop.leaving && d < 5) { g.wanted.add(1, R.stage.x, R.stage.z, 'noise'); return this.endShow('The police pulled the plug on the show. Try again another evening.'); }
      }
      g.hud.setObjective('Keep the police off the roof until the song ends', `${Math.max(0, Math.ceil(60 - sh.t))} s`, '#47 Roof Concert');
      if (sh.t >= 60 && !sh.cops.some(k => !k.leaving)) { sh.phase = 'pack'; g.hud.toast('What a song. Pack up before more police arrive.'); }
      return;
    }
    if (sh.phase === 'escape') {
      const d = dist(c.pos, R.stage.x, R.stage.z);
      g.hud.setObjective(g.wanted.level ? 'Lose the police' : 'Get away from the roof', `${Math.round(d)} / 250 m`, '#47 Roof Concert');
      if (d > 250 && !g.wanted.level) { this.endShow(); this.complete('concert'); }
      return;
    }
    g.hud.setObjective(this.progress('concert'), '', '#47 Roof Concert');
  }
  // ------------------------------------------------------------------ #48 posters
  placePosters() {
    const g = this.g, W = g.world, rng = new Rng(4848), out = [];
    const doors = W.doors.filter(d => d.zone && d.zone !== 'rural');
    const order = doors.map(d => [rng.next(), d]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    for (const space of [900, 500, 250]) for (const d of order) {
      if (out.length >= POSTER_COUNT) break;
      if (out.some(o => Math.hypot(o.x - d.x, o.z - d.z) < space)) continue;
      const q = W.reachable(d.x, d.z);
      const z = g.world.zones?.zoneAt?.(q.x, q.z);
      out.push({ id: 'P' + out.length, x: q.x, z: q.z, y: W.groundAt(q.x, q.z, W.terrain.height(q.x, q.z) + 3).y, yaw: rng.range(0, 6.28), area: z?.name || '' });
    }
    this.posters = out;
  }
  posterTexture() {
    if (this._posterTex) return this._posterTex;
    const g = this.g, cv = document.createElement('canvas'); cv.width = 256; cv.height = 340;
    const x = cv.getContext('2d');
    const draw = img => {
      x.fillStyle = '#efe3c2'; x.fillRect(0, 0, 256, 340);
      x.fillStyle = '#1b1a17'; x.font = 'bold 54px Georgia, serif'; x.textAlign = 'center'; x.fillText('WANTED', 128, 58);
      x.fillStyle = '#c9b48e'; x.fillRect(38, 74, 180, 190);
      if (img) x.drawImage(img, 38, 74, 180, 190);
      x.fillStyle = '#1b1a17'; x.font = 'bold 26px Georgia, serif'; x.fillText(((g.player.chosen && userLook(g.player.chosen).name) || g.player.char?.name || '').toUpperCase(), 128, 296);
      x.font = '18px Georgia, serif'; x.fillText('Call Dubai Police', 128, 324);
      tex.needsUpdate = true;
    };
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    draw(null);
    if (g.player.chosen) { const img = new Image(); img.onload = () => draw(img); img.src = portraitUrl(g.player.chosen); }
    return (this._posterTex = tex);
  }
  posterMesh(p) {
    const g = this.g, grp = new THREE.Group();
    this._pGeo = this._pGeo || { board: new THREE.PlaneGeometry(1.1, 1.46), post: new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6) };
    this._pMat = this._pMat || { board: new THREE.MeshStandardMaterial({ map: this.posterTexture(), side: THREE.DoubleSide, roughness: 0.95 }), post: new THREE.MeshStandardMaterial({ color: '#4a4a4a' }) };
    const post = new THREE.Mesh(this._pGeo.post, this._pMat.post); post.position.y = 1.3; grp.add(post);
    const b = new THREE.Mesh(this._pGeo.board, this._pMat.board); b.position.set(0, 1.8, 0.07); grp.add(b);
    grp.position.set(p.x, p.y, p.z); grp.rotation.y = p.yaw;
    g.scene.add(grp); p.mesh = grp;
  }
  tearPoster(p) {
    const g = this.g, S = this.S;
    S.posters.push(p.id); if (p.mesh) { g.scene.remove(p.mesh); p.mesh = null; }
    g.audio?.blip(300, 0.25, 'sawtooth', 0.05, 'sfx', 120);
    g.hud.toast(`Poster torn down: ${S.posters.length} / ${POSTER_COUNT}`);
    if (S.posters.length >= POSTER_COUNT) { g.hud.toast('That is all twelve. Now stop the Midtown Print Shop printing more.', 5000); this.retarget(); }
  }
  clerk() {
    const g = this.g, S = this.S;
    g.dialogue.choose('The clerk does not look up. "We print what the police pay for."', [{ text: 'Slip them $1,500' }, { text: 'Charm them' }, { text: 'Leave' }]).then(i => {
      if (i === 0) { if (!g.economy.spend(1500, 'A quiet word at the print shop')) { g.hud.toast('Not enough cash.'); return; } g.hud.toast('"The press is broken for a day or two. Shame."'); this.complete('posters'); }
      else if (i === 1) {
        const h = g.time.totalHours;
        if (h - S.charmAt < 1) { g.hud.toast('They are still annoyed. Give it an hour.'); return; }
        S.charmAt = h;
        if (this.rng.next() < 0.5) { g.hud.toast('They laugh despite themselves. "Fine. I lose the file for a day."'); this.complete('posters'); }
        else g.hud.toast('"Nice try." Come back in an hour, or bring cash.');
      }
    });
  }
  updPosters() {
    const g = this.g, c = g.player.char, S = this.S;
    if (this.done.has('posters') || S.posters.length >= POSTER_COUNT) { if (!this.done.has('posters') && dist(c.pos, this.at('printShop').x, this.at('printShop').z) < 120) this.npc('clerk', userLook('salvatore'), this.at('printShop'), 'Print-shop clerk'); return; }
    if ((this.clock * 2 | 0) === this._posterTick) return;
    this._posterTick = this.clock * 2 | 0;
    for (const p of this.posters) {
      if (S.posters.includes(p.id)) continue;
      const F = g.trailerFocus || c.pos, d = dist(F, p.x, p.z); // a trailer shot brings posters in around itself
      if (d < 260 && !p.mesh) this.posterMesh(p);
      else if (d > 380 && p.mesh) { g.scene.remove(p.mesh); p.mesh = null; }
    }
  }
  // ------------------------------------------------------------------ #49 Triple Property
  ownsAll() { return CH_PROPERTIES.every(p => this.g.economy.owned.properties.includes(p.id)); }
  updProperty() {
    if (this.done.has('property') || !this.ownsAll()) return;
    const g = this.g, c = g.player.char;
    for (const pr of CH_PROPERTIES) {
      const p = g.world.pois.find(q => q.id === pr.id);
      if (p && dist(c.pos, p.x, p.z) < 14 && this.S.visits[pr.id] !== g.time.day) { this.S.visits[pr.id] = g.time.day; const n = CH_PROPERTIES.filter(q => this.S.visits[q.id] === g.time.day).length; g.hud.toast(`Triple Property: visited ${n} / 3 today${n === 3 ? '. Now sleep in one.' : ''}`); }
    }
  }
  onSleep(p) {
    const g = this.g;
    if (this.done.has('property') || !this.ownsAll() || !CH_PROPERTIES.some(q => q.id === p.id)) return;
    this.S.visits[p.id] = g.time.day;
    if (CH_PROPERTIES.every(q => this.S.visits[q.id] === g.time.day)) this.complete('property');
    else g.hud.toast('Visit all three properties on the same day before you sleep.');
  }
  // ------------------------------------------------------------------ #50 Solara Crown (show car + photo)
  updCrown() {
    if (this.done.has('crown')) return;
    const g = this.g, c = g.player.char, pier = this.at('neonPier');
    const want = this.night() && dist(c.pos, pier.x, pier.z) < 450;
    if (want && (!this.showCar || this.showCar.removed)) {
      const x = pier.x, z = Math.min(pier.z + 45, coastZ(pier.x) - 30);
      this.showCar = g.vehicles.spawn('veh.hypercar', x, z, 0, { parked: true, paint: MONARCH_PAINT });
      this.showCar.locked = true;
    } else if (!want && this.showCar && !this.showCar.removed && dist(c.pos, pier.x, pier.z) > 600 && c.vehicle !== this.showCar) { g.vehicles.remove(this.showCar); this.showCar = null; }
    if (this.crownParts().every(p => p[1])) this.complete('crown');
  }
  // Photo mode hands over the camera: the player and the red-and-black AMBOOLA in frame, on Neon Pier, at night.
  photoTaken(cam) {
    if (this.S.photo || this.done.has('crown')) return null;
    const g = this.g, c = g.player.char, car = this.showCar;
    if (!car || car.removed || !this.night() || c.vehicle) return null;
    if (dist(c.pos, car.pos.x, car.pos.z) > 10 || cam.position.distanceTo(car.pos) > 60) return null;
    const inView = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(cam); return v.z < 1 && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95; };
    if (!inView(car.pos.x, car.pos.y + 0.6, car.pos.z) || !inView(c.pos.x, c.pos.y + 1, c.pos.z)) return null;
    this.S.photo = true;
    g.hud.toast('The Solara Crown photo: done.', 4000);
    return 'Solara Crown photo';
  }
  // ------------------------------------------------------------------ per tick
  update(dt) {
    const g = this.g;
    if (!g.flow?.started || !g.player.char) return;
    this.clock += dt;
    this.updTalk(dt);
    this.updDriving(dt);
    this.updBanner(dt);
    this.updLights(dt);
    this.updVan(dt);
    this.updConcert(dt);
    this.updPosters();
    this.updProperty();
    this.updCrown();
    g.wanted.evadeMul = g.time.totalHours < this.S.perkUntil ? 2 : 1;
    // the tracked challenge's next step as the HUD objective, when nothing else is using it
    if (this.tracked && !this.busy() && !g.missions.active && !g.activities.job && !g.activities.fishing && !(this.S.van === 4 && g.player.char.vehicle === this.van)) {
      const ch = BY_ID[this.tracked];
      g.hud.setObjective(this.progress(this.tracked), ch.place, `#${ch.n} ${ch.name}`);
      const t = this.target(this.tracked), key = t ? Math.round(t.x) + ',' + Math.round(t.z) : '';
      if (key !== this._tgtKey) { this._tgtKey = key; if (t) g.setWaypoint(t.x, t.z); }
    }
  }
  frame() {
    const B = this.banner; if (!B) return;
    const v = B.v, a = this.g.alpha ?? 1;
    const x = v.prevPos.x + (v.pos.x - v.prevPos.x) * a, y = v.prevPos.y + (v.pos.y - v.prevPos.y) * a, z = v.prevPos.z + (v.pos.z - v.prevPos.z) * a;
    B.grp.position.set(x, y - 0.6, z); B.grp.rotation.set(0, v.yaw - Math.PI / 2, 0);
  }
  blips() {
    const g = this.g, c = g.player.char, out = [], S = this.S;
    if (!this.done.has('lights') && this.night()) for (const L of this.lights) if (!S.lights.includes(L.id) && dist(c.pos, L.x, L.z) < 350) out.push({ x: L.x, z: L.z, color: '#f2c14e', label: 'L' });
    if (!this.done.has('posters')) for (const p of this.posters) if (!S.posters.includes(p.id) && dist(c.pos, p.x, p.z) < 160) out.push({ x: p.x, z: p.z, color: '#e5533d', label: 'P' });
    if (this.show) { const R = this.roof(); out.push({ x: R.door.x, z: R.door.z, color: '#d6427e', label: '♪' }); }
    return out;
  }
  mapItems() {
    const out = [], S = this.S, add = (key, label, color, name) => { const p = this.at(key); out.push({ x: p.x, z: p.z, kind: 'activity', name, label, color }); };
    if (!this.done.has('loan')) add(S.loan.phase === 'none' ? 'credit' : 'stall', '$', '#2fb3a6', S.loan.phase === 'none' ? '#41 Palmetto Credit Office' : '#41 Juice stall');
    else if (S.loan.stall) add('stall', '$', '#2fb3a6', 'Your juice stall');
    if (!this.done.has('banner')) add('airfield', 'B', '#f2c14e', '#42 Sky Banner');
    if (!this.done.has('fishing')) add('fishMarket', 'F', '#5ab4e6', '#44 Old Harbor fish market');
    if (!this.done.has('van')) { const t = this.target('van'); if (t) out.push({ x: t.x, z: t.z, kind: 'activity', name: '#45 The Lost Van', label: 'V', color: '#4fbf7a' }); }
    if (!this.done.has('concert')) { const R = this.roof(); if (R) out.push({ x: R.van.x, z: R.van.z, kind: 'activity', name: '#47 Roof Concert (after 6 p.m.)', label: '♪', color: '#d6427e' }); }
    if (!this.done.has('posters') && S.posters.length >= POSTER_COUNT) add('printShop', 'P', '#e5533d', '#48 Midtown Print Shop');
    if (!this.done.has('lights')) for (const L of this.lights) if (!S.lights.includes(L.id)) out.push({ x: L.x, z: L.z, kind: 'activity', name: '#43 Street-light box (night)', label: 'L', color: '#8a7a3a' });
    if (!this.done.has('crown')) add('neonPier', 'C', '#b3121b', '#50 Neon Pier (crown photo, night)');
    return out;
  }
  // ------------------------------------------------------------------ the Challenges app
  html(sub) {
    const g = this.g, lvl = this.level(), into = this.xp % XP_PER_LEVEL;
    const head = `<div class="ph-item"><div class="s">Level ${lvl} · ${this.xp.toLocaleString()} XP</div><div class="ch-bar"><i style="width:${Math.round(into / XP_PER_LEVEL * 100)}%"></i></div><div class="s">${(XP_PER_LEVEL - into).toLocaleString()} XP to level ${lvl + 1}</div></div>`;
    if (sub && sub.startsWith('job.') && g.storyJobs) return head + g.storyJobs.detailHtml(sub);
    if (sub && BY_ID[sub]) {
      const ch = BY_ID[sub], done = this.done.has(ch.id);
      const R = ch.reward;
      let extra = '';
      if (ch.id === 'crown') extra = `<div class="ph-list">${this.crownParts().map(([k, ok]) => `<div class="ph-item"><div class="t">${ok ? '✓' : '·'} ${esc(k)}</div></div>`).join('')}</div>
        <div class="eyebrow" style="margin:10px 0 4px">Short challenges</div><div class="ph-list">${this.shortGoals().map(([k, ok]) => `<div class="ph-item"><div class="s">${ok ? '✓' : '·'} ${esc(k)}</div></div>`).join('')}</div>
        <div class="eyebrow" style="margin:10px 0 4px">Long challenges</div><div class="ph-list">${this.longGoals().map(([k, ok]) => `<div class="ph-item"><div class="s">${ok ? '✓' : '·'} ${esc(k)}</div></div>`).join('')}</div>`;
      if (ch.id === 'posters' && !done && this.S.posters.length < POSTER_COUNT) { const left = [...new Set(this.posters.filter(p => !this.S.posters.includes(p.id)).map(p => p.area).filter(Boolean))]; if (left.length) extra = `<p class="s">Still up somewhere in: ${esc(left.join(', '))}.</p>`; }
      return `<div class="ph-item"><div class="eyebrow">#${ch.n} · ${esc(ch.place)}</div><div class="t">${esc(ch.name)}${done ? ' ✓' : ''}</div><p>${esc(ch.desc)}</p>
        <div class="s"><b>${esc(this.progress(ch.id))}</b></div>
        <div class="s">Reward: ${fmtMoney(R.cash)} · ${R.xp.toLocaleString()} XP · ${R.items.map(i => esc(ITEM_NAMES[i])).join(' · ')}</div>
        <div class="ch-btns">${done ? '' : this.tracked === ch.id ? `<button class="btn" data-act="ch" data-v="untrack">Stop tracking</button>` : `<button class="btn primary" data-act="ch" data-v="track:${ch.id}">Track</button>`}
        <button class="btn" data-act="ch" data-v="trailer:${ch.id}">▶ Trailer</button></div></div>${extra}`;
    }
    const list = CHALLENGES.map(ch => `<button class="ph-item" data-act="ch" data-v="open:${ch.id}"><div class="t">#${ch.n} ${esc(ch.name)}${this.done.has(ch.id) ? ' ✓' : this.tracked === ch.id ? ' ◎' : ''}</div><div class="s">${esc(this.progress(ch.id))}</div></button>`).join('');
    const rewards = [...this.items].map(it => {
      let btn = '';
      if (REWARD_OUTFITS[it]) btn = `<button class="btn" data-act="ch" data-v="wear:${it}">${this.S.worn === it ? 'Worn' : 'Wear'}</button>`;
      if (it === 'livery.endurance') btn = this.isAmboola(g.player.char.vehicle) ? `<button class="btn" data-act="ch" data-v="livery">Paint this car</button>` : '<span class="s">Sit in an AMBOOLA to apply</span>';
      if (it === 'perk.cooldown') btn = g.time.totalHours < this.S.perkUntil ? `<span class="s">Active: ${Math.ceil(this.S.perkUntil - g.time.totalHours)} h left</span>` : g.time.totalHours >= this.S.perkReady ? `<button class="btn" data-act="ch" data-v="perk">Use (1 day)</button>` : `<span class="s">Ready in ${Math.ceil(this.S.perkReady - g.time.totalHours)} h</span>`;
      if (it.startsWith('veh.')) btn = '<span class="s">In your garage</span>';
      return `<div class="ph-item"><div class="t">${esc(ITEM_NAMES[it] || it)}</div>${btn}</div>`;
    }).join('');
    const jobs = g.storyJobs ? `<div class="eyebrow" style="margin:10px 0 6px">Story jobs · ${g.storyJobs.count()} / 10</div><div class="ph-list">${g.storyJobs.listHtml()}</div>` : '';
    return head + jobs + `<div class="eyebrow" style="margin:10px 0 6px">Long challenges</div><div class="ph-list">${list}</div>`
      + (rewards ? `<div class="eyebrow" style="margin:12px 0 6px">Rewards</div><div class="ph-list">${rewards}</div>` : '')
      + `<div class="eyebrow" style="margin:12px 0 6px">Collections</div>` + (g.activities.challengesHtml() || '');
  }
  action(v, phone) {
    const g = this.g, [a, id] = String(v).split(':');
    if (a === 'open') { phone.sub = id; return phone.render(); }
    if (a === 'job') { phone.sub = v.slice(4); return phone.render(); }
    if (a === 'jobgo') { const why = g.storyJobs.blocked(); if (why) { g.hud.toast(why); return; } phone.close(); return g.storyJobs.start(v.slice(6)); }
    if (a === 'track') { phone.close(); return this.track(id); }
    if (a === 'trailer') { const why = g.trailer.blocked(false); if (why) { g.hud.toast(why); return; } phone.close(); if (!this.S.trailers.includes(id)) this.S.trailers.push(id); return g.trailer.play(id); }
    if (a === 'untrack') { this.untrack(); g.setWaypoint(null); return phone.render(); }
    if (a === 'wear') { this.wear(id); return phone.render(); }
    if (a === 'livery') { const car = g.player.char.vehicle; if (this.isAmboola(car)) { car.setPaint(ENDURANCE_LIVERY); const o = g.economy.owned.vehicles[car.ownedIndex]; if (o) o.paint = ENDURANCE_LIVERY; g.hud.toast('AMBOOLA endurance livery applied.'); } return phone.render(); }
    if (a === 'perk') { const h = g.time.totalHours; if (h >= this.S.perkReady) { this.S.perkUntil = h + 24; this.S.perkReady = h + 24 * 4; g.hud.toast('Wanted cool-down: the police lose interest twice as fast for a day.'); } return phone.render(); }
  }
}
