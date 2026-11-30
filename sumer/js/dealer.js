// Car dealers (🚘 on the map): Sumer Motors in the east and West Side Cars by the port. New cars
// stand on show outside. Walk to the door, press E, pick a car and a colour and pay: your new car waits
// on the street outside with a full tank. Cars you buy are yours for good: they stay where you park
// them (even after a reload), driving them is never stealing, and the police don't keep them.
import * as THREE from 'three';
import { CAR_TYPES } from './cars.js';

export const DEALERS = [
  { id: 'east', n: 'Sumer Motors', x: 3024, z: -1831 },
  { id: 'west', n: 'West Side Cars', x: -775, z: 458 },
];
export const MODELS = [
  { t: 0, i: '🚗', n: 'City hatchback', price: 7500, d: 'Small and easy to park in the old town.' },
  { t: 4, i: '🚐', n: 'Van', price: 12000, d: 'Lots of room. Slow, but nothing is too big.' },
  { t: 1, i: '🚘', n: 'Family saloon', price: 14000, d: 'The fastest: comfortable and quick on the highway.' },
  { t: 3, i: '🛻', n: 'Double-cab pickup', price: 17000, d: 'Strong, like the ones in the villages.' },
  { t: 2, i: '🚙', n: 'SUV 4x4', price: 21000, d: 'Big, high and fast. Ready for the Troodos mountains.' },
];
const SPEED = [46, 54, 50, 45, 41]; // top speed in m/s, as in drive.js
export const COLOURS = [[0xf4f4f2, 'White'], [0xb3b7bb, 'Silver'], [0x1b1c1e, 'Black'], [0x8e1c1c, 'Red'], [0x23406e, 'Blue'], [0x3f6f4f, 'Green'], [0xe0b040, 'Yellow'], [0xe07a3f, 'Orange']];
const money = (n) => '€' + Math.round(n).toLocaleString('en');

function textTex(t) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96;
  const g = c.getContext('2d'); g.fillStyle = '#1d2430'; g.fillRect(0, 0, 512, 96); g.fillStyle = '#e0b040'; g.fillRect(0, 84, 512, 12);
  g.fillStyle = '#fff'; g.font = 'bold 52px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 256, 46);
  const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; return x;
}

export class Dealer {
  constructor(o) {
    Object.assign(this, o); // scene, city, jobs, houses (door()), driving, player, wallet, sound, ui {flash, toast}, store
    this.list = DEALERS.map((d) => ({ ...d, ...this.houses.door(d.x, d.z) }));
    this.show = [];
    for (const d of this.list) {
      d.beam = this.jobs.beam(d.dx, d.dz, 0xe0b040, 1.6, 20);
      const fx = -Math.sin(d.ry), fz = -Math.cos(d.ry), rx = Math.cos(d.ry), rz = -Math.sin(d.ry);
      // the sign
      const g = new THREE.Group(), pm = new THREE.MeshStandardMaterial({ color: 0xdddddd, roughness: 0.4, metalness: 0.4 });
      for (const k of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, 4.2, 0.14), pm); p.position.set(k * 1.8, 2.1, 0); g.add(p); }
      const b = new THREE.Mesh(new THREE.PlaneGeometry(4, 0.8), new THREE.MeshStandardMaterial({ map: textTex(d.n.toUpperCase()), roughness: 0.5, side: THREE.DoubleSide })); b.position.y = 3.8; g.add(b);
      g.position.set(d.dx - fx * 1.5 + rx * 4.5, 0, d.dz - fz * 1.5 + rz * 4.5); g.rotation.y = d.ry; this.scene.add(g);
      // new cars on show along the front
      MODELS.forEach((m, i) => {
        const side = (i - 2) * 3.0, x = d.dx - fx * 2.5 + rx * (side - 9), z = d.dz - fz * 2.5 + rz * (side - 9);
        const s = this.city.surfaceAt(x, z); if (s === 12 || s === 0 || s === 8) return;
        const mesh = this.driving.makeMesh(m.t, COLOURS[(i * 3 + 1) % COLOURS.length][0]);
        mesh.position.set(x, s === 7 ? 0.12 : 0, z); mesh.rotation.set(0, d.ry + Math.PI / 2, 0, 'YXZ');
        this.show.push({ t: m.t, x, z, ry: d.ry + Math.PI / 2 });
      });
    }
    this.view = null;
  }
  near() {
    if (this.driving.car) return null;
    const p = this.player.pos;
    return this.list.find((d) => Math.hypot(d.dx - p.x, d.dz - p.z) < 3.5) || null;
  }
  // the show cars are solid
  colliders(x, z, fn) {
    for (const o of this.show) {
      if (Math.abs(o.x - x) > 6 || Math.abs(o.z - z) > 6) continue;
      const T = CAR_TYPES[o.t], fx = Math.cos(o.ry), fz = -Math.sin(o.ry), off = T.L / 2 - T.W / 2;
      for (const k of [-1, 0, 1]) fn(o.x + fx * off * k, o.z + fz * off * k, T.W / 2, 'car');
    }
  }
  open(d, el) { this.el = el; this.d = d; this.view = { model: null, col: 0 }; this.render(); }
  render() {
    const v = this.view, el = this.el;
    let html = `<h2>🚘 ${this.d.n}</h2><p class="sdesc">New cars with a full tank. Yours for good: park them anywhere, they stay. · You have <b>${money(this.wallet.money)}</b></p>`;
    if (v.model === null) {
      html += `<div class="sgrid">${MODELS.map((m, i) => `<button class="sitem" data-m="${i}"><span class="si">${m.i}</span><b>${m.n}</b><small>top ${Math.round(SPEED[m.t] * 3.6)} km/h</small><span class="sp">${money(m.price)}</span></button>`).join('')}</div>`;
      if (this.driving.mine.length) html += `<p class="sdesc" style="margin-top:10px">Your cars: ${this.driving.mine.map((c) => MODELS.find((m) => m.t === c.t).i).join(' ')}${this.driving.car && this.driving.car.own ? ' 🔑' : ''}</p>`;
      html += '<div class="btns"><button class="big" data-act="close">👋 Leave</button></div>';
    } else {
      const m = MODELS[v.model], ok = this.wallet.money >= m.price;
      html += `<div class="schat"><div class="cl them">${m.i} The ${m.n.toLowerCase()}! ${m.d} Top speed ${Math.round(SPEED[m.t] * 3.6)} km/h. Which colour would you like?</div></div>`;
      html += `<div class="sopts" style="flex-direction:row;flex-wrap:wrap">${COLOURS.map(([c, n], i) => `<button data-c="${i}" style="${i === v.col ? 'outline:3px solid #2f8fbf;' : ''}display:flex;align-items:center;gap:6px"><i style="display:inline-block;width:18px;height:18px;border-radius:50%;background:#${c.toString(16).padStart(6, '0')};border:1px solid #999"></i>${n}</button>`).join('')}</div>`;
      html += `<div class="btns"><button class="big go" data-act="pay" ${ok ? '' : 'disabled'}>${ok ? `🔑 Buy for ${money(m.price)}` : `You need ${money(m.price - this.wallet.money)} more`}</button></div>`;
      html += '<div class="btns"><button class="big" data-act="back">‹ Other cars</button><button class="big" data-act="close">👋 Leave</button></div>';
    }
    el.innerHTML = html;
    for (const b of el.querySelectorAll('button')) b.onclick = () => this.click(b.dataset);
  }
  click(d) {
    const v = this.view;
    if (d.act === 'close') { if (this.onClose) this.onClose(); return; }
    if (d.act === 'back') v.model = null;
    else if (d.m !== undefined) { v.model = +d.m; v.col = 0; }
    else if (d.c !== undefined) v.col = +d.c;
    else if (d.act === 'pay') { if (this.buy(MODELS[v.model], COLOURS[v.col])) { if (this.onClose) this.onClose(); return; } }
    this.sound.click();
    this.render();
  }
  buy(m, [col, cname]) {
    if (this.wallet.money < m.price) return false;
    const d = this.d;
    const q = this.jobs.roadPoint(d.dx, d.dz, 60) || { x: d.dx, z: d.dz, ry: d.ry };
    // park it at the side of the street
    const off = q.w ? Math.max(0, q.w / 2 - 1.3) : 0;
    const x = q.x - (q.uz || 0) * off, z = q.z + (q.ux || 0) * off;
    this.wallet.add(-m.price, m.n);
    this.driving.addMine({ own: Date.now().toString(36), t: m.t, c: col, x, z, ry: q.ry, fuel: 1 });
    this.ui.toast(m.i, 'NEW CAR', `${cname} ${m.n.toLowerCase()}`, 'It\'s yours! It\'s waiting on the street outside with a full tank. Press E next to it to drive.');
    if (this.jobs && !this.jobs.job) this.jobs.setTarget({ x, z }, `Your new ${m.n.toLowerCase()}`);
    if (this.onBuy) this.onBuy();
    return true;
  }
  markers() {
    const m = this.list.map((d) => ({ x: d.dx, z: d.dz, i: '🚘' }));
    for (const c of this.driving.mine) m.push({ x: c.x, z: c.z, i: '🔑' });
    return m;
  }
}
