// Places as interactions (doc 3.6, 5, 6.8): safehouses, clinics, police lobbies, food, guns, clothes, dealers,
// respray garages, City Impound, Sunloft stores (shop or rob), metro, ferry, boat rental, helicopter charter.
import { t } from '../core/i18n.js';
import { fmtMoney, fmtClock } from '../core/math.js';
import { MENUS, GUN_STOCK, ARMOR, OUTFITS, FOAM_HAT, DEALER_STOCK, SERVICE_PRICES as PR } from '../../data/economy/shops.js';
import { WPN } from '../combat/weapons.js';
import { VEH_BY_ID } from '../vehicles/vehicle.js';
import { LEADS } from '../../data/tunables/player.js';

const open = (g, p) => !p.hours || g.time.inWindow(p.hours[0], p.hours[1] === 24 ? 24 : p.hours[1]);
const opensAt = p => fmtClock(p.hours[0]);

export class Places {
  constructor(game) {
    this.g = game; this.impounded = [];
    for (const p of game.world.pois) this.register(p);
    game.events.on('vehicle:removed', v => { if (v.owner === 'player' && !v.destroyed) this.impounded.push({ id: v.spec.id, name: v.spec.name, paint: v.paint }); });
  }
  add(p, label, action, o = {}) {
    return this.g.interact.add({ x: p.x + (o.dx || 0), z: p.z + (o.dz || 0), y: undefined, r: o.r || 3.2, label, action, hold: o.hold || 0, priority: o.priority || 1, enabled: o.enabled, alt: o.alt, inVehicle: o.inVehicle, onFoot: o.onFoot });
  }
  register(p) {
    const g = this.g;
    const closedLabel = () => t('prompt.closed', { name: p.name, time: opensAt(p) });
    const gate = fn => c => { if (!open(g, p)) { g.hud.toast(closedLabel()); return; } fn(c); };
    switch (p.type) {
      case 'safehouse':
        this.add(p, () => g.economy.owned.properties.includes(p.id) ? t('prompt.sleep') : `${p.name} — ${fmtMoney(p.price)}`, c => this.safehouse(p, c), { hold: 0.6, priority: 2 });
        break;
      case 'clinic': this.add(p, () => `${p.name}: ${t('prompt.clinic', { price: fmtMoney(PR.clinic) })}`, c => this.clinic(p, c)); break;
      case 'police': this.add(p, () => g.wanted.level > 0 && g.wanted.level <= 2 ? t('prompt.payFine') : p.name, () => { if (g.wanted.level > 0 && g.wanted.level <= 2) g.wanted.payFine(); else if (g.wanted.level > 2) g.hud.toast(t('toast.tooHot')); }); break;
      case 'food': this.add(p, () => open(g, p) ? t('prompt.shop', { name: p.name }) : closedLabel(), gate(() => this.food(p))); break;
      case 'guns': this.add(p, () => open(g, p) ? t('prompt.shop', { name: p.name }) : closedLabel(), gate(() => this.guns(p))); break;
      case 'clothes': this.add(p, () => open(g, p) ? t('prompt.shop', { name: p.name }) : closedLabel(), gate(c => this.clothes(p, c))); break;
      case 'dealer': this.add(p, () => open(g, p) ? t('prompt.shop', { name: p.name }) : closedLabel(), gate(() => this.dealer(p))); break;
      case 'paint': this.add(p, () => t('prompt.paint', { price: fmtMoney(PR.respray) }), c => this.respray(p, c), { inVehicle: true, onFoot: true, r: 7 }); break;
      case 'impound': this.add(p, () => this.impounded.length ? t('prompt.impound', { price: fmtMoney(PR.impound) }) : p.name, () => this.impound(p)); break;
      case 'store':
        this.add(p, () => t('prompt.shop', { name: p.name }), () => this.food({ ...p, menu: 'store' }), { dx: -1.5 });
        this.add(p, () => t('prompt.rob'), c => this.rob(p, c), { dx: 1.5, hold: 2.5, enabled: c => c.arsenal.weapon.slot !== 'melee' && c.intent.aim, priority: 3 });
        break;
      case 'metro': this.add(p, () => t('prompt.metro'), () => this.metro(p)); break;
      case 'ferry': this.add(p, () => t('prompt.ferry') + ` (${fmtMoney(PR.ferry)})`, () => this.ferry(p)); break;
      case 'dock': this.add(p, () => t('prompt.boat') + ` (${fmtMoney(PR.boatRental)})`, () => this.rentBoat(p)); break;
      case 'helipad': this.add(p, () => t('prompt.heli', { price: fmtMoney(PR.heliCharter) }), () => this.charterHeli(p)); break;
    }
  }
  // ------------------------------------------------------------------ handlers
  safehouse(p, c) {
    const g = this.g;
    if (!g.economy.owned.properties.includes(p.id)) {
      if (!p.price) return;
      g.menus.shop(p.name, t('shop.property'), [{ id: 'buy', name: p.name, sub: 'Safehouse · save, sleep, stash, garage', price: p.price }], () => {
        if (!g.economy.spend(p.price, p.name)) { g.hud.toast(t('toast.noMoney')); return false; }
        g.economy.owned.properties.push(p.id); g.hud.toast(t('toast.bought', { name: p.name })); g.events.emit('property:bought', p); return false;
      });
      return;
    }
    if (g.wanted.level > 0) { g.hud.toast(t('toast.cantsave')); return; }
    g.dialogue.choose(t('sleep.prompt'), [{ text: t('sleep.morning') }, { text: t('sleep.noon') }, { text: t('sleep.evening') }, { text: t('sleep.night') }, { text: t('sleep.stash', { amount: fmtMoney(g.economy.cash) }) }]).then(i => {
      if (i === 4) { const a = g.economy.deposit(g.economy.cash); g.hud.toast(t('toast.stash', { amount: fmtMoney(a) })); return; }
      const hour = [7, 12, 18, 22][i];
      g.events.emit('player:sleep', p);
      g.flow.fadeThen(() => {
        g.time.skipTo(hour);
        for (const l of Object.values(g.player.leads)) if (l.alive) l.health = l.maxHealth;
        g.saveGame('auto');
        g.hud.toast(t('toast.saved'));
      }, 700);
    });
  }
  clinic(p, c) {
    const g = this.g;
    if (c.health >= c.maxHealth) { g.hud.toast(t('toast.healthy')); return; }
    if (!g.economy.spend(PR.clinic, p.name)) { g.hud.toast(t('toast.noMoney')); return; }
    c.health = c.maxHealth; g.hud.toast(t('toast.patched'));
  }
  food(p) {
    const g = this.g, menu = MENUS[p.menu] || MENUS.store;
    const bonus = p.id === 'shop.bakery' && g.player.char.id === 'cami' ? 0.5 : p.id === 'shop.diner' && g.player.char.id === 'wade' ? 0.5 : 1; // doc 4.2 lead perks
    g.menus.shop(p.name, t(p.menu === 'fruit' ? 'shop.fruit' : 'shop.food'), menu.map(([name, price, heal], i) => ({ id: i, name, sub: `+${heal} health`, price: Math.max(1, Math.round(price * bonus)), heal })), it => {
      if (!g.economy.spend(it.price, it.name)) { g.hud.toast(t('toast.noMoney')); return false; }
      const c = g.player.char; c.health = Math.min(c.maxHealth, c.health + it.heal);
      g.events.emit('food:eaten', { place: p.id, item: it.name });
      g.audio?.ui('buy');
    });
  }
  guns(p) {
    const g = this.g, c = g.player.char;
    const stock = p.stock ? GUN_STOCK[p.stock] : p.pawn ? GUN_STOCK.pawn : GUN_STOCK.outfitters, mul = p.priceMul || 1;
    const items = stock.map(id => WPN.get(id)).filter(Boolean).map(w => {
      const owned = c.arsenal.has(w.id);
      const ammoPrice = w.magazine ? Math.max(20, Math.round(w.price * 0.08 * mul)) : 0;
      return { id: w.id, name: w.name, sub: owned ? (w.magazine ? `Ammo · ${w.class}` : `${w.class} (owned)`) : `${w.class} · damage ${Math.round(w.damage * (w.pellets || 1))}`, price: owned ? ammoPrice : Math.round(w.price * mul / 10) * 10, owned, disabled: owned && !w.magazine && w.mode !== 'throw' };
    });
    for (const [name, price, armor] of ARMOR) items.push({ id: 'armor:' + armor, name, sub: `Armor ${armor}`, price, armor });
    g.menus.shop(p.name, t(p.stock === 'market' ? 'shop.gunStall' : 'shop.guns'), items, it => {
      if (!g.economy.spend(it.price, it.name)) { g.hud.toast(t('toast.noMoney')); return false; }
      if (it.armor) c.armor = Math.max(c.armor, it.armor);
      else { c.arsenal.give(it.id); if (!it.owned) c.arsenal.select(it.id); it.owned = true; it.price = Math.max(20, Math.round(WPN.get(it.id).price * 0.08 * mul)); it.sub = 'Ammo'; }
      g.audio?.ui('buy');
    });
  }
  clothes(p, c) {
    const g = this.g;
    const list = p.id === 'shop.foamhat' ? [FOAM_HAT] : OUTFITS;
    g.menus.shop(p.name, t('shop.clothes'), list.map(o => ({ id: o.id, name: o.name, sub: o.tags.join(' · '), price: o.price, priceLabel: o.price ? '' : 'Free' })), it => {
      if (it.price && !g.economy.spend(it.price, it.name)) { g.hud.toast(t('toast.noMoney')); return false; }
      this.wear(c, it.id);
      // a change of clothes while unseen makes the search forget your description faster (doc 6.6)
      if (g.wanted.level > 0 && !g.police.playerSeen) g.wanted.evadeT += 8;
      return false;
    });
  }
  wear(c, outfitId) {
    const g = this.g, base = LEADS[c.id]?.look;
    if (!base) return;
    const own = c.baseLook || c.look;
    let look;
    if (outfitId === 'foamhat') { look = { ...own, hairStyle: 'cap', hat: '#f29a3f', hatAlways: true }; c.tags = new Set([...(c.tags || []), 'foam_hat']); }
    else { const o = OUTFITS.find(x => x.id === outfitId); look = { ...base, ...(o[c.id] || {}) }; c.tags = new Set(o.tags); }
    // the lead's own clothes change; while the player is in a chosen character's body, that body stays as it is
    c.baseLook = look;
    if (!c.look?.user) { c.look = look; g.humans.applyLook(c.model); }
    g.events.emit('outfit:changed', { c, outfit: outfitId });
  }
  dealer(p) {
    const g = this.g;
    const stock = DEALER_STOCK[p.stock] || [];
    // the hypercar and the MotoGP bike come in a choice of colors
    const COLORS = [['Signal Green', '#7cc142'], ['Rosso', '#c0392b'], ['Midnight', '#1b2a4a'], ['Pearl', '#ecf0f1'], ['Gold Tide', '#e8a33a'], ['Carbon', '#1b1a17'], ['Gulf Blue', '#2980b9']];
    const items = [];
    for (const v of stock.map(id => VEH_BY_ID.get(id)).filter(v => v && v.price)) {
      const sub = `${v.class} · ${Math.round(v.topSpeed * 2.237)} mph`;
      if (v.userModel === 'hypercar' || v.userModel === 'motogp') for (const [cn, hex] of COLORS) items.push({ id: v.id + '|' + hex, spec: v.id, paint: hex, name: `${v.name} (${cn})`, sub, price: v.price });
      else items.push({ id: v.id, spec: v.id, name: v.name, sub, price: v.price });
    }
    g.menus.shop(p.name, t('shop.dealer'), items, it => {
      if (!g.economy.spend(it.price, it.name)) { g.hud.toast(t('toast.noMoney')); return false; }
      const spec = VEH_BY_ID.get(it.spec);
      g.economy.owned.vehicles.push({ id: it.spec, name: it.name, paint: it.paint });
      const spot = spec.kind === 'boat' ? this.waterNear(p.x, p.z) : g.world.findGround(p.x + 8, p.z + 8, 40);
      if (spot) { const v = g.vehicles.spawn(it.spec, spot.x, spot.z, 0, { owner: 'player', paint: it.paint }); g.setWaypoint(v.pos.x, v.pos.z); }
      g.hud.toast(t('toast.bought', { name: it.name }));
      g.audio?.ui('buy');
    });
  }
  respray(p, c) {
    const g = this.g, v = c.vehicle;
    if (!v) { g.hud.toast(t('toast.needVehicle')); return; }
    if (g.police.playerSeen) { g.hud.toast(t('toast.seenRespray')); return; }
    if (!g.economy.spend(PR.respray, 'Respray')) { g.hud.toast(t('toast.noMoney')); return; }
    g.flow.fadeThen(() => {
      const paint = g.rand.stream('gameplay').pick(['#c0392b', '#2c3e50', '#ecf0f1', '#1b1a17', '#2980b9', '#16a085', '#f39c12', '#8e44ad']);
      v.setPaint(paint); v.health = v.maxHealth; v.fire = 0; v.tires = 1; v.flats = [false, false, false, false];
      if (g.wanted.level > 0) g.wanted.clear('respray');
      g.hud.toast(t('toast.resprayed'));
    }, 900);
  }
  impound(p) {
    const g = this.g;
    if (!this.impounded.length) { g.hud.toast(t('toast.impoundEmpty')); return; }
    g.menus.shop(p.name, t('shop.impound'), this.impounded.map((v, i) => ({ id: i, name: v.name, sub: 'Towed', price: PR.impound })), it => {
      if (!g.economy.spend(PR.impound, 'Impound fee')) { g.hud.toast(t('toast.noMoney')); return false; }
      const v = this.impounded.splice(it.id, 1)[0];
      const spot = g.world.findGround(p.x + 10, p.z, 40);
      g.vehicles.spawn(v.id, spot.x, spot.z, 0, { owner: 'player', paint: v.paint });
      g.hud.toast(t('toast.released', { name: v.name }));
      return false;
    });
  }
  rob(p, c) {
    const g = this.g;
    if (this.robbedAt?.[p.id] && g.time.totalHours - this.robbedAt[p.id] < 24) { g.hud.toast(t('toast.robbedRecently')); return; }
    this.robbedAt = this.robbedAt || {}; this.robbedAt[p.id] = g.time.totalHours;
    const take = g.rand.stream('gameplay').int(180, 650);
    g.economy.earn(take, 'Register at ' + p.name);
    g.hud.toast(t('toast.robbed', { amount: fmtMoney(take) }));
    // the clerk hits the silent alarm: a report that arrives a few seconds later
    setTimeout(() => g.events.emit('crime:reported', { type: 'robbery', x: p.x, z: p.z, offender: c }), 4000);
    g.events.emit('activity:robbery', { place: p.id, take });
  }
  metro(p) {
    const g = this.g;
    if (g.wanted.level > 0) { g.hud.toast(t('toast.taxiNo')); return; }
    const stations = g.world.pois.filter(s => s.type === 'metro' && s.id !== p.id);
    g.menus.shop(t('prompt.metro'), t('shop.metro'), stations.map(s => ({ id: s.id, name: s.name, sub: g.world.placeName(s.x, s.z), price: PR.metro })), it => {
      if (!g.economy.spend(PR.metro, 'Metro fare')) return false;
      const s = stations.find(x => x.id === it.id);
      document.querySelector('.modal')?.remove(); g.setBlock('shop', false);
      this.travel(s.x, s.z, 0.25);
      return false;
    });
  }
  ferry(p) {
    const g = this.g;
    if (!g.time.inWindow(6, 23)) { g.hud.toast(t('toast.ferryClosed')); return; }
    if (g.wanted.level > 0) { g.hud.toast(t('toast.taxiNo')); return; }
    if (!g.economy.spend(PR.ferry, 'Paloma ferry')) { g.hud.toast(t('toast.noMoney')); return; }
    const to = g.world.pois.find(x => x.id === p.to);
    this.travel(to.x, to.z, 0.6);
    g.flags.set('keys_open', true);
  }
  travel(x, z, hours) {
    const g = this.g, c = g.player.char;
    g.flow.fadeThen(() => {
      if (c.vehicle) g.player.exitVehicle(c, true);
      const p = g.world.findGround(x, z + 6, 30);
      c.pos.set(p.x, p.y, p.z); c.prevPos.copy(c.pos); c.vel.set(0, 0, 0);
      g.world.terrainR.warm(p.x, p.z); g.time.advance(hours);
      g.partner?.teleportNear?.();
    }, 800);
  }
  waterNear(x, z) {
    const W = this.g.world;
    for (let r = 10; r < 160; r += 8) for (let a = 0; a < 6.28; a += 0.5) {
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (W.terrain.height(px, pz) < -1.4 && W.roads.deckAt(px, pz, 5) === -Infinity) return { x: px, z: pz };
    }
    return null;
  }
  rentBoat(p) {
    const g = this.g;
    const spot = this.waterNear(p.x, p.z); if (!spot) return;
    if (!g.economy.spend(PR.boatRental, 'Boat rental')) { g.hud.toast(t('toast.noMoney')); return; }
    const id = g.rand.stream('gameplay').pick(p.boats || ['veh.boat.skiff']);
    const v = g.vehicles.spawn(id, spot.x, spot.z, 0, { owner: 'player' });
    v.rental = true;
    g.setWaypoint(v.pos.x, v.pos.z);
    g.hud.toast(t('toast.boatReady', { name: v.spec.name }));
  }
  charterHeli(p) {
    const g = this.g;
    if (g.weather.airGrounded) { g.hud.toast(t('toast.grounded')); return; }
    if (!g.economy.spend(PR.heliCharter, 'Helicopter charter')) { g.hud.toast(t('toast.noMoney')); return; }
    const spot = g.world.findGround(p.x, p.z, 20);
    g.vehicles.spawn(p.heli || 'veh.heli.maverickish', spot.x, spot.z, 0, { owner: 'player' });
    g.hud.toast(t('toast.heliReady'));
  }
}
