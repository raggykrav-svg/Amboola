// Shops and deliveries. Walk into Sumer Home (furniture) or Sumer Electric (TVs, games, music), pick
// something, tell the shop assistant where to put it (or let them choose) and pay. A delivery van takes
// it from the shop to your house along the real streets: follow it in the phone's Buy & Sell app and on
// the map. At your door the team carries it in and puts it where you said. Buy & Sell also sells your
// things, businesses and houses back.
import * as THREE from 'three';
import { ITEMS } from './furniture.js';
import { homeSpots, ROOM_NAMES } from './home.js';
import { CAR_TYPES, buildCar, makeCarMaterial, carCircles } from './cars.js';
import { MODELS } from './dealer.js';

export const SHOPS = [
  { id: 'home', n: 'Sumer Home', i: '🛋️', x: 2428, z: -3451, col: 0xe8892c, d: 'Furniture, plants and nice things for your home' },
  { id: 'tech', n: 'Sumer Electric', i: '📺', x: -874, z: 684, col: 0x2f7fd0, d: 'TVs, games, music and gadgets' },
];
const VAN = 4, SPEED = 21, PACK = 20, UNLOAD = 10;
const ROOMS = [['living', '🛋️ In the living room'], ['window', '🪟 By the big window'], ['kitchen', '🍳 In the kitchen'], ['bedroom', '🛏️ In the bedroom']];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => '€' + Math.round(n).toLocaleString('en');

function textTex(text, col) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96;
  const g = c.getContext('2d'); g.fillStyle = col; g.fillRect(0, 0, 512, 96);
  g.fillStyle = '#ffffff'; g.font = 'bold 54px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 50);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Market {
  constructor(o) {
    Object.assign(this, o); // scene, city, router, jobs, houses, home, store, wallet, sound, ui {flash, toast}, player, U, msg(th, name, text)
    this.shops = SHOPS.map((s) => ({ ...s, ...this.houses.door(s.x, s.z) }));
    for (const s of this.shops) { s.beam = this.jobs.beam(s.dx, s.dz, s.col, 1.8, 24); this.makeSign(s); }
    this.furniture = this.store.get('furniture', []); // { id, item, house, spot }
    this.orders = this.store.get('orders', []);       // { id, item, shop, house, spot, room, said, state, t, s }
    this.vanGeo = buildCar(CAR_TYPES[VAN], false);
    this.leaving = [];
    this.view = null;
  }
  save() {
    this.store.set('furniture', this.furniture);
    this.store.set('orders', this.orders.slice(-12).map(({ mesh, path, cum, len, ...r }) => r));
  }
  makeSign(s) {
    const g = new THREE.Group(), pm = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.5 });
    for (const k of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.6, 0.12), pm); p.position.set(k * 1.5, 1.8, 0); g.add(p); }
    const b = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.9), new THREE.MeshStandardMaterial({ map: textTex(`${s.n.toUpperCase()}`, '#' + s.col.toString(16).padStart(6, '0')), roughness: 0.6, side: THREE.DoubleSide }));
    b.position.y = 3.2; g.add(b);
    const fx = -Math.sin(s.ry), fz = -Math.cos(s.ry);
    let at = [s.dx - fz * 3, s.dz + fx * 3];
    for (const [bk, sd] of [[-1, 3], [-1, -3], [-2, 3], [-2, -3], [0, 3.5], [0, -3.5]]) {
      const x = s.dx + fx * bk - fz * sd, z = s.dz + fz * bk + fx * sd, srf = this.city.surfaceAt(x, z);
      if (srf !== 12 && srf !== 0 && srf !== 8) { at = [x, z]; break; }
    }
    g.position.set(at[0], 0, at[1]); g.rotation.y = s.ry; this.scene.add(g);
  }
  near() {
    if (this.driving && this.driving.car) return null;
    const p = this.player.pos;
    return this.shops.find((s) => Math.hypot(s.dx - p.x, s.dz - p.z) < 3.5) || null;
  }
  // free places in a house (not taken by furniture or by an order on its way)
  freeSpots(h) {
    const used = new Set(this.furniture.filter((f) => f.house === h.id).map((f) => f.spot).concat(this.orders.filter((o) => o.house === h.id && o.state !== 'done').map((o) => o.spot)));
    return homeSpots(h.t).filter((s) => !used.has(s.id));
  }
  myHouses() { return this.houses.list.filter((h) => this.houses.owned.has(h.id)); }

  // ---------------------------------------------------------------- in the shop
  openShop(s, el) { this.el = el; this.shop = s; this.view = { step: 'list' }; this.renderShop(); }
  renderShop() {
    const s = this.shop, v = this.view, el = this.el;
    const items = Object.entries(ITEMS).filter(([, it]) => it.shop === s.id);
    const homes = this.myHouses();
    let html = `<h2>${s.i} ${s.n}</h2><p class="sdesc">${s.d}. Free delivery to your house! · You have <b>${money(this.wallet.money)}</b></p>`;
    if (v.step === 'list') {
      if (!homes.length) html += '<p class="swarn">You need a house to put things in. Look for 🏠 on the map!</p>';
      html += `<div class="sgrid">${items.map(([id, it]) => `<button class="sitem" data-item="${id}" ${homes.length ? '' : 'disabled'}><span class="si">${it.i}</span><b>${it.n}</b><span class="sp">${money(it.price)}</span></button>`).join('')}</div>`;
      html += '<div class="btns"><button class="big" data-act="close">👋 Leave the shop</button></div>';
    } else {
      const it = ITEMS[v.item];
      const lines = [['them', `Kalimera! A great choice: the ${it.n.toLowerCase()} ${it.i}.`]];
      if (homes.length > 1 && !v.house) {
        lines.push(['them', 'Which house should we bring it to?']);
        html += this.chatHTML(lines) + `<div class="sopts">${homes.map((h) => { const n = this.freeSpots(h).length; return `<button data-house="${h.id}" ${n ? '' : 'disabled'}>🏠 ${esc(h.n)}${n ? '' : ' (full)'}</button>`; }).join('')}</div>`;
      } else {
        const h = this.houses.list.find((q) => q.id === (v.house || homes[0].id)); v.house = h.id;
        const free = this.freeSpots(h);
        if (!free.length) { lines.push(['them', `Oh no, ${h.n} is full! Sell something in the 🛒 Buy & Sell app on your phone to make room.`]); html += this.chatHTML(lines); }
        else if (!v.room) {
          lines.push(['them', `Where in ${h.n} should our team put it?`]);
          html += this.chatHTML(lines) + `<div class="sopts">${ROOMS.map(([r, label]) => { const ok = free.some((q) => q.room === r); return homeSpots(h.t).some((q) => q.room === r) ? `<button data-room="${r}" ${ok ? '' : 'disabled'}>${label}${ok ? '' : ' (full)'}</button>` : ''; }).join('')}<button data-room="any">🤷 Anywhere, you choose</button></div>`;
        } else {
          lines.push(['me', v.room === 'any' ? '🤷 Anywhere, you choose' : ROOMS.find((r) => r[0] === v.room)[1]]);
          lines.push(['them', v.room === 'any' ? `OK, our team will find a nice place for it in ${h.n}. Delivery is free!` : `OK! We'll put it in ${ROOM_NAMES[v.room]} of ${h.n}, just like you said. Delivery is free!`]);
          if (v.paid) lines.push(['them', '✅ Thank you! The van leaves soon. Follow it in the 🛒 Buy & Sell app on your phone (P).']);
          html += this.chatHTML(lines);
          if (!v.paid) {
            const ok = this.wallet.money >= it.price;
            html += `<div class="btns"><button class="big go" data-act="pay" ${ok ? '' : 'disabled'}>${ok ? `💳 Pay ${money(it.price)}` : `You need ${money(it.price - this.wallet.money)} more`}</button></div>`;
          }
        }
      }
      html += `<div class="btns"><button class="big" data-act="back">‹ ${v.paid ? 'Shop more' : 'Back'}</button><button class="big" data-act="close">👋 Leave</button></div>`;
    }
    el.innerHTML = html;
    for (const b of el.querySelectorAll('button')) b.onclick = () => this.shopClick(b.dataset);
  }
  chatHTML(lines) { return `<div class="schat">${lines.map(([w, t]) => `<div class="cl ${w}">${esc(t)}</div>`).join('')}</div>`; }
  shopClick(d) {
    const v = this.view;
    if (d.act === 'close') { if (this.onClose) this.onClose(); return; }
    if (d.act === 'back') this.view = { step: 'list' };
    else if (d.item) this.view = { step: 'item', item: d.item };
    else if (d.house) v.house = d.house;
    else if (d.room) v.room = d.room;
    else if (d.act === 'pay') this.order(v);
    this.sound.click();
    this.renderShop();
  }
  order(v) {
    const it = ITEMS[v.item], h = this.houses.list.find((q) => q.id === v.house);
    if (!it || !h || this.wallet.money < it.price) return;
    const free = this.freeSpots(h); if (!free.length) return;
    const inRoom = free.filter((q) => q.room === v.room);
    const spot = (v.room !== 'any' && inRoom.length ? inRoom[0] : free[Math.floor(Math.random() * free.length)]);
    this.wallet.add(-it.price, it.n);
    const o = { id: Date.now().toString(36) + Math.floor(Math.random() * 1000), item: v.item, shop: this.shop.id, house: h.id, spot: spot.id, room: spot.room, said: v.room !== 'any', state: 'pack', t: 0, s: 0 };
    this.orders.push(o); this.save();
    v.paid = true;
    this.msg('market', 'Buy & Sell', `🧾 Order: ${it.i} ${it.n} from ${this.shop.n}, ${money(it.price)}. We're packing it now. Delivery to ${h.n}, ${ROOM_NAMES[spot.room]}.`);
  }

  // ---------------------------------------------------------------- the delivery van
  makeVan(shop) {
    const T = CAR_TYPES[VAN], g = new THREE.Group();
    const body = new THREE.Mesh(this.vanGeo, makeCarMaterial(this.U, true)); body.material.color.set(shop.col); body.castShadow = true; g.add(body);
    const tex = textTex(shop.n.toUpperCase(), '#' + shop.col.toString(16).padStart(6, '0'));
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.42), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }));
      p.position.set(-0.2, T.bh * 0.62, s * (T.W / 2 + 0.01)); if (s < 0) p.rotation.y = Math.PI; g.add(p);
    }
    this.scene.add(g);
    return g;
  }
  route(o) {
    const s = this.shops.find((q) => q.id === o.shop), h = this.houses.list.find((q) => q.id === o.house);
    const r = this.router.route(s.dx, s.dz, h.dx, h.dz, 1) || [[s.dx, s.dz], [h.dx, h.dz]];
    o.path = r; o.cum = [0];
    for (let i = 1; i < r.length; i++) o.cum.push(o.cum[i - 1] + Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]));
    o.len = o.cum[o.cum.length - 1];
  }
  at(o, s) { // position and heading s metres along the route
    const p = o.path, c = o.cum; let i = 1;
    while (i < p.length - 1 && c[i] < s) i++;
    const a = p[i - 1], b = p[i], L = c[i] - c[i - 1] || 1, k = Math.min(1, Math.max(0, (s - c[i - 1]) / L));
    return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, ry: Math.atan2(-(b[1] - a[1]), b[0] - a[0]) };
  }
  update(dt) {
    let changed = false;
    for (const o of this.orders) {
      if (o.state === 'done') continue;
      o.t += dt;
      if (o.state === 'pack' && o.t >= PACK) {
        o.state = 'way'; o.t = 0; o.s = 0; changed = true;
        this.route(o);
        const it = ITEMS[o.item], h = this.houses.list.find((q) => q.id === o.house);
        this.msg('market', 'Buy & Sell', `🚚 Your ${it.n.toLowerCase()} is on the way to ${h.n}. It arrives in about ${Math.max(1, Math.round(o.len / SPEED / 60))} min. Watch the van on the map!`);
      }
      if (o.state === 'way' || o.state === 'unload') {
        if (!o.path) this.route(o);
        if (!o.mesh) o.mesh = this.makeVan(this.shops.find((q) => q.id === o.shop));
        if (o.state === 'way') {
          o.s += SPEED * dt;
          if (o.s >= o.len) { o.s = o.len; o.state = 'unload'; o.t = 0; changed = true; const h = this.houses.list.find((q) => q.id === o.house); this.msg('market', 'Buy & Sell', `🏠 The van is at ${h.n}. The team is carrying your ${ITEMS[o.item].n.toLowerCase()} in.`); }
        } else if (o.t >= UNLOAD) { this.deliver(o); changed = true; }
        if (o.mesh) { const q = this.at(o, Math.max(0, o.s - 4)); o.mesh.position.set(q.x, 0, q.z); o.mesh.rotation.set(0, q.ry, 0, 'YXZ'); }
      }
    }
    // vans driving back to the shop for a while, then gone
    for (const v of [...this.leaving]) {
      v.t += dt; v.s = Math.max(0, v.s - SPEED * dt);
      const q = this.at(v, v.s); v.mesh.position.set(q.x, 0, q.z); v.mesh.rotation.set(0, q.ry + Math.PI, 0, 'YXZ');
      if (v.t > 30 || v.s <= 0) { this.scene.remove(v.mesh); this.leaving.splice(this.leaving.indexOf(v), 1); }
    }
    if (changed) this.save();
  }
  deliver(o) {
    o.state = 'done'; o.t = 0;
    this.furniture.push({ id: o.id, item: o.item, house: o.house, spot: o.spot });
    if (o.mesh) { this.leaving.push({ mesh: o.mesh, path: o.path, cum: o.cum, s: o.len, t: 0 }); o.mesh = null; }
    const it = ITEMS[o.item], h = this.houses.list.find((q) => q.id === o.house);
    const where = ROOM_NAMES[o.room];
    this.msg('market', 'Buy & Sell', `✅ Delivered! The team put your ${it.n.toLowerCase()} ${o.said ? `in ${where}, where you said` : `in ${where}`} at ${h.n}.`);
    this.ui.toast(it.i, 'DELIVERED', it.n, `It's in ${where} at ${h.n}. Go home and have a look!`);
    if (this.home.inside && this.home.house.id === o.house) this.home.placeFurniture();
    if (this.onDelivered) this.onDelivered();
    this.save();
  }
  // the vans are solid for your car
  colliders(x, z, fn) {
    const each = (m) => {
      if (!m || Math.abs(m.position.x - x) > 7 || Math.abs(m.position.z - z) > 7) return;
      const cc = carCircles(VAN), fx = Math.cos(m.rotation.y), fz = -Math.sin(m.rotation.y);
      for (const k of [-1, 0, 1]) fn(m.position.x + fx * cc.off * k, m.position.z + fz * cc.off * k, CAR_TYPES[VAN].W / 2, 'car');
    };
    for (const o of this.orders) each(o.mesh);
    for (const v of this.leaving) each(v.mesh);
  }
  markers() {
    const m = this.shops.map((s) => ({ x: s.dx, z: s.dz, i: s.i }));
    for (const o of this.orders) if (o.mesh) m.push({ x: o.mesh.position.x, z: o.mesh.position.z, i: '🚚' });
    return m;
  }
  active() { return this.orders.filter((o) => o.state !== 'done').length; }

  // ---------------------------------------------------------------- the Buy & Sell app
  appHTML(tab, confirm) {
    const tabs = `<div class="ptabs"><button data-mt="shop" class="${tab === 'shop' ? 'on' : ''}">🛍️ Shop</button><button data-mt="orders" class="${tab === 'orders' ? 'on' : ''}">📦 Orders</button><button data-mt="sell" class="${tab === 'sell' ? 'on' : ''}">💰 Sell</button></div>`;
    if (tab === 'shop') return tabs + `<div class="pbody">${this.appShopHTML()}</div>`;
    if (tab === 'sell') return tabs + `<div class="pbody">${this.sellHTML(confirm)}</div>`;
    const list = this.orders.slice().reverse().slice(0, 10);
    if (!list.length) return tabs + `<div class="pbody"><div class="pempty">No orders yet.<br>Shops: 🛋️ Sumer Home and 📺 Sumer Electric (on the map).<br>Buy something there and follow the delivery here.</div></div>`;
    return tabs + '<div class="pbody">' + list.map((o) => {
      const it = ITEMS[o.item], h = this.houses.list.find((q) => q.id === o.house), sh = this.shops.find((q) => q.id === o.shop);
      let pct, st;
      if (o.state === 'pack') { pct = 10 * o.t / PACK; st = `📦 Packing at ${sh.n} · the van leaves in ${Math.max(0, Math.ceil(PACK - o.t))} s`; }
      else if (o.state === 'way') { pct = 10 + 80 * (o.len ? o.s / o.len : 0); const left = o.len ? (o.len - o.s) / SPEED : 0; st = `🚚 On the way · ${left > 60 ? Math.ceil(left / 60) + ' min' : Math.ceil(left) + ' s'} left`; }
      else if (o.state === 'unload') { pct = 90 + 10 * o.t / UNLOAD; st = '🏠 At your house: carrying it in…'; }
      else { pct = 100; st = `✅ Delivered to ${ROOM_NAMES[o.room]}`; }
      return `<div class="ord"><span class="oi">${it.i}</span><div class="ot"><b>${it.n}</b><small>to ${esc(h ? h.n : '?')}${o.said ? ' · ' + ROOM_NAMES[o.room] : ''}</small><div class="bar"><i style="width:${Math.round(pct)}%"></i></div><small>${st}</small>${o.state === 'way' ? '<button class="pmini" data-mk="map">🗺️ Show the van</button>' : ''}</div></div>`;
    }).join('') + '</div>';
  }
  // order from the phone: the same things as in the shops, the same delivery
  appShopHTML() {
    const v = this.appSel, homes = this.myHouses();
    if (!homes.length) return '<div class="pempty">You need a house to put things in.<br>Look for 🏠 on the map!</div>';
    if (!v) {
      return this.shops.map((sh) => `<div class="phint">${sh.i} ${sh.n}</div>` + Object.entries(ITEMS).filter(([, it]) => it.shop === sh.id).map(([id, it]) =>
        `<div class="ord"><span class="oi">${it.i}</span><div class="ot"><b>${it.n}</b><small>${money(it.price)} · free delivery</small></div><button class="pmini sell" data-mk="pick" data-arg="${id}">Buy</button></div>`).join('')).join('');
    }
    const it = ITEMS[v.item];
    let html = `<div class="ord"><span class="oi">${it.i}</span><div class="ot"><b>${it.n}</b><small>${money(it.price)} · from ${this.shops.find((q) => q.id === it.shop).n}</small></div></div>`;
    const opt = (arg, label, ok = true) => `<button class="pmini" style="display:block;width:100%;text-align:left;margin-top:6px" data-mk="${arg[0]}" data-arg="${arg[1]}" ${ok ? '' : 'disabled'}>${label}</button>`;
    if (!v.house) {
      if (homes.length === 1) v.house = homes[0].id;
      else return html + '<div class="phint">Which house?</div>' + homes.map((h) => { const n = this.freeSpots(h).length; return opt(['house', h.id], `🏠 ${esc(h.n)}${n ? '' : ' (full)'}`, n > 0); }).join('') + opt(['cancel', ''], '‹ Back');
    }
    const h = this.houses.list.find((q) => q.id === v.house), free = this.freeSpots(h);
    if (!free.length) return html + `<div class="phint">${esc(h.n)} is full. Sell something first.</div>` + opt(['cancel', ''], '‹ Back');
    if (!v.room) return html + `<div class="phint">Where in ${esc(h.n)} should they put it?</div>` + ROOMS.filter(([r]) => homeSpots(h.t).some((q) => q.room === r)).map(([r, label]) => opt(['room', r], label, free.some((q) => q.room === r))).join('') + opt(['room', 'any'], '🤷 Anywhere, you choose') + opt(['cancel', ''], '‹ Back');
    const ok = this.wallet.money >= it.price;
    return html + `<div class="phint">To ${esc(h.n)}, ${v.room === 'any' ? 'anywhere' : ROOM_NAMES[v.room]}.</div>` + opt(['pay', ''], ok ? `💳 Pay ${money(it.price)}` : `You need ${money(it.price - this.wallet.money)} more`, ok) + opt(['cancel', ''], '‹ Back');
  }
  sellHTML(confirm) {
    const rows = [];
    const row = (key, icon, name, sub, price) => rows.push(`<div class="ord"><span class="oi">${icon}</span><div class="ot"><b>${esc(name)}</b><small>${esc(sub)}</small></div><button class="pmini sell" data-mk="sell" data-arg="${key}">${confirm === key ? `Sure? ${money(price)}` : `Sell ${money(price)}`}</button></div>`);
    for (const f of this.furniture) { const it = ITEMS[f.item], h = this.houses.list.find((q) => q.id === f.house); row('f:' + f.id, it.i, it.n, `in ${h ? h.n : '?'}`, Math.round(it.price * 0.5)); }
    for (const b of this.biz.owned()) row('b:' + b.id, b.i, b.n, `business · ${1 + b.staff.length} people`, Math.round(b.price * 0.7 / 10) * 10);
    for (const c of this.driving.mine) { const m = MODELS.find((q) => q.t === c.t); row('c:' + c.own, m.i, m.n, 'your car (parked)', Math.round(m.price * 0.6 / 10) * 10); }
    for (const h of this.myHouses()) row('h:' + h.id, '🏠', h.n, 'house (its furniture is sold too)', this.housePrice(h));
    return rows.length ? `<p class="phint">You get half the price back for things, 70 % for businesses and houses. Tap twice to sell.</p>${rows.join('')}` : '<div class="pempty">Nothing to sell yet.</div>';
  }
  housePrice(h) { return Math.round(h.price * 0.7 / 10) * 10 + this.furniture.filter((f) => f.house === h.id).reduce((a, f) => a + Math.round(ITEMS[f.item].price * 0.5), 0); }
  // a tap in the app; returns a message for the phone or nothing
  action(kind, arg, confirm) {
    if (kind === 'pick') { this.appSel = { item: arg }; return {}; }
    if (kind === 'cancel') { this.appSel = null; return {}; }
    if (kind === 'house') { this.appSel.house = arg; return {}; }
    if (kind === 'room') { this.appSel.room = arg; return {}; }
    if (kind === 'pay') {
      const v = this.appSel; if (!v) return {};
      this.shop = this.shops.find((q) => q.id === ITEMS[v.item].shop);
      this.order(v);
      this.appSel = null;
      return v.paid ? { tab: 'orders', flash: '✅ Ordered! Follow the van in 📦 Orders' } : {};
    }
    if (kind !== 'sell') return null;
    if (confirm !== arg) return { confirm: arg };
    const [t, id] = [arg.slice(0, 1), arg.slice(2)];
    if (t === 'f') {
      const i = this.furniture.findIndex((f) => f.id === id); if (i < 0) return {};
      const f = this.furniture[i], it = ITEMS[f.item];
      this.furniture.splice(i, 1); this.save();
      this.wallet.add(Math.round(it.price * 0.5), `sold ${it.n.toLowerCase()}`);
      if (this.home.inside && this.home.house.id === f.house) this.home.placeFurniture();
      this.msg('market', 'Buy & Sell', `💰 Sold: ${it.i} ${it.n} for ${money(it.price * 0.5)}. Someone will pick it up.`);
    } else if (t === 'b') {
      const b = this.biz.list.find((q) => q.id === id), got = this.biz.sell(id);
      if (got) this.msg('market', 'Buy & Sell', `💰 Sold your business ${b.n} for ${money(got)}.`);
    } else if (t === 'c') {
      const i = this.driving.mine.findIndex((c) => c.own === id); if (i < 0) return {};
      const c = this.driving.mine[i], m = MODELS.find((q) => q.t === c.t), got = Math.round(m.price * 0.6 / 10) * 10;
      this.scene.remove(c.mesh); c.mesh.material.dispose(); this.driving.mine.splice(i, 1); this.driving.saveMine();
      this.wallet.add(got, `sold ${m.n.toLowerCase()}`);
      this.msg('market', 'Buy & Sell', `💰 Sold your ${m.n.toLowerCase()} for ${money(got)}.`);
    } else if (t === 'h') {
      const h = this.houses.list.find((q) => q.id === id); if (!h) return {};
      if (this.home.inside && this.home.house.id === id) return { flash: '🏠 Go outside first, then sell the house' };
      const got = this.housePrice(h);
      this.furniture = this.furniture.filter((f) => f.house !== id);
      for (const o of this.orders) if (o.house === id && o.state !== 'done') { o.state = 'done'; o.room = 'living'; if (o.mesh) { this.scene.remove(o.mesh); o.mesh = null; } this.wallet.add(ITEMS[o.item].price, 'order cancelled'); }
      this.houses.owned.delete(id); this.houses.store.set('houses', [...this.houses.owned]); this.houses.paint(h);
      this.save(); this.wallet.add(got, `sold ${h.n}`);
      this.msg('market', 'Buy & Sell', `💰 Sold ${h.n} for ${money(got)}. It's for sale again.`);
    }
    return { confirm: null };
  }
}
