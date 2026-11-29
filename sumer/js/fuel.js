// Gas stations (⛽ on the map) under the real fuel-station canopies of Limassol (OpenStreetMap), with
// pumps and a price sign of a made-up brand, Sumer Fuel. Every car has its own tank: a full tank lasts
// about 8 km, the gauge is under the speedometer, and with an empty tank the engine stops. Drive
// under the roof next to a pump, stop and press E to fill up (€1.45 a litre, 50 litres a tank).
import * as THREE from 'three';
import { CAR_COLOURS, pickCarType } from './cars.js';

const STATIONS = [
  [1, -762], [204, -883], [825, -1013], [-170, -1328], [-295, -1299], [-433, 332], [-1374, -1082], [263, -2235],
  [146, -2542], [1599, -1308], [2720, -1731], [2482, -2416], [4153, -2275], [4967, -3184], [-1540, -3500],
  [-2414, -1305], [-2997, -2565], [-2800, 357],
];
export const PRICE = 1.45, TANK = 50;

function signTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 384;
  const g = c.getContext('2d');
  g.fillStyle = '#0f7a46'; g.fillRect(0, 0, 256, 384);
  g.fillStyle = '#ffd23f'; g.fillRect(0, 0, 256, 110);
  g.fillStyle = '#0f3a24'; g.font = 'bold 44px sans-serif'; g.textAlign = 'center'; g.fillText('SUMER', 128, 52); g.font = 'bold 34px sans-serif'; g.fillText('⛽ FUEL', 128, 96);
  g.fillStyle = '#fff'; g.font = 'bold 30px sans-serif'; g.fillText('Unleaded 95', 128, 170);
  g.fillStyle = '#111'; g.fillRect(28, 190, 200, 80); g.fillStyle = '#ff5a3a'; g.font = 'bold 60px monospace'; g.fillText(PRICE.toFixed(2), 128, 252);
  g.fillStyle = '#fff'; g.font = 'bold 26px sans-serif'; g.fillText('€ a litre', 128, 320);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Fuel {
  constructor(o) {
    Object.assign(this, o); // scene, city, jobs, player, driving, wallet, sound, ui {flash, toast}, gaugeEl
    this.stations = STATIONS.map(([x, z]) => { const r = this.jobs.roadPoint(x, z, 40); return { x, z, ry: r ? r.ry : 0 }; });
    const white = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.5 }), green = new THREE.MeshStandardMaterial({ color: 0x0f7a46, roughness: 0.5 });
    const black = new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.4 }), screen = new THREE.MeshBasicMaterial({ color: 0x5ad7ff });
    const signMat = new THREE.MeshStandardMaterial({ map: signTex(), roughness: 0.6 });
    for (const s of this.stations) {
      const g = new THREE.Group(); g.position.set(s.x, 0, s.z); g.rotation.y = s.ry;
      // two pumps on an island, under the canopy
      for (const k of [-1, 1]) {
        const p = new THREE.Group(); p.position.set(k * 2.2, 0, 0);
        const isl = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.15, 0.9), white); isl.position.y = 0.075; p.add(isl);
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.6, 0.45), white); body.position.y = 0.95; p.add(body);
        const top = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.25, 0.5), green); top.position.y = 1.85; p.add(top);
        for (const sd of [-1, 1]) { const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.22), screen); sc.position.set(0, 1.35, sd * 0.231); if (sd < 0) sc.rotation.y = Math.PI; p.add(sc); const h = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.08), black); h.position.set(0.25, 0.9, sd * 0.27); p.add(h); }
        g.add(p);
      }
      // the price sign by the road
      const pole = new THREE.Mesh(new THREE.BoxGeometry(0.2, 4.2, 0.2), white); pole.position.set(0, 2.1, 9); g.add(pole);
      const sign = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.4, 0.12), [white, white, white, white, signMat, signMat]); sign.position.set(0, 4.6, 9); g.add(sign);
      this.scene.add(g);
    }
    this.filling = null; this.warned = false; this.carT = 0;
    this.driving.standing = this.driving.standing || [];
  }
  // a car standing at a pump, its driver waiting beside it (you can take it: full tank, but it's stealing)
  standingCars(dt) {
    if ((this.carT -= dt) > 0) return;
    this.carT = 1;
    const P = this.player.pos, list = this.driving.standing;
    for (const s of this.stations) {
      const d = Math.hypot(s.x - P.x, s.z - P.z);
      if (s.car && !list.includes(s.car)) { s.car = null; s.cool = 120; } // somebody drove it away
      if (s.cool > 0) { s.cool -= 1; continue; }
      if (!s.car && d < 260) {
        const c = Math.cos(s.ry), sn = Math.sin(s.ry);
        const o = { t: pickCarType(Math.random()), c: CAR_COLOURS[Math.floor(Math.random() * CAR_COLOURS.length)], x: s.x + c * 2.2 + sn * 1.75, z: s.z - sn * 2.2 + c * 1.75, ry: s.ry, fuel: 1 };
        o.mesh = this.driving.makeMesh(o.t, o.c); o.mesh.position.set(o.x, 0, o.z); o.mesh.rotation.set(0, o.ry, 0, 'YXZ');
        list.push(o); s.car = o;
        if (this.life) { const p = this.life.addFriend(s.x + c * 2.2 + sn * 3.3, s.z - sn * 2.2 + c * 3.3, null, null); if (p) { p.hello = 'Kalimera! Just filling up my car. ⛽ Fuel is so expensive these days!'; s.person = p; } }
      } else if (s.car && d > 420) {
        this.scene.remove(s.car.mesh); s.car.mesh.material.dispose();
        list.splice(list.indexOf(s.car), 1); s.car = null;
        if (s.person && this.life) { const i = this.life.people.indexOf(s.person); if (i >= 0) this.life.people.splice(i, 1); s.person = null; }
      }
    }
  }
  noFuel(c) { return c.fuel !== undefined && c.fuel <= 0; }
  near() {
    const c = this.driving.car; if (!c) return null;
    return this.stations.find((s) => Math.hypot(s.x - c.x, s.z - c.z) < 9) || null;
  }
  nearest(x, z) { let b = null, bd = 1e9; for (const s of this.stations) { const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; b = s; } } return [b, bd]; }
  // E at the pump
  fill() {
    const c = this.driving.car; if (!c || this.filling) return false;
    if (Math.abs(c.vF) > 0.6) { this.ui.flash('⛽ Stop the car first'); return true; }
    if (c.fuel >= 0.98) return false; // full: E gets you out as usual
    const litres = Math.min((1 - c.fuel) * TANK, this.wallet.money / PRICE);
    if (litres < 0.5) { this.ui.flash('⛽ You have no money for fuel'); return true; }
    this.filling = { c, to: c.fuel + litres / TANK, litres, t: 0 };
    this.sound.door();
    this.ui.flash(`⛽ Filling up ${Math.round(litres)} litres…`);
    return true;
  }
  update(dt) {
    this.standingCars(dt);
    const c = this.driving.car, f = this.filling;
    if (f) {
      f.t += dt;
      if (c !== f.c) this.filling = null;
      else {
        c.vF = 0; c.vx = c.vz = 0;
        c.fuel = Math.min(f.to, c.fuel + dt * 0.25);
        if (f.t % 0.5 < dt) this.sound.tone(520, 0.08, 0.03);
        if (c.fuel >= f.to - 1e-4) {
          const cost = Math.round(f.litres * PRICE * 100) / 100;
          this.wallet.add(-Math.round(cost), 'fuel');
          this.ui.flash(`⛽ Full! ${Math.round(f.litres)} litres · €${cost.toFixed(2)}`);
          this.sound.ding(); this.filling = null; this.warned = false;
          if (this.onFill) this.onFill();
        }
      }
    }
    // the gauge and the warnings
    const g = this.gaugeEl;
    if (c && c.fuel !== undefined) {
      g.firstChild.style.width = Math.round(c.fuel * 100) + '%';
      g.classList.toggle('low', c.fuel < 0.15);
      if (c.fuel < 0.15 && !this.warned) {
        this.warned = true;
        const [s, d] = this.nearest(c.x, c.z);
        this.ui.flash(c.fuel <= 0 ? '⛽ Out of fuel! Call a taxi or walk to a gas station' : `⛽ Low fuel! The nearest gas station is ${d < 1000 ? Math.round(d) + ' m' : (d / 1000).toFixed(1) + ' km'} away (on your GPS)`);
        if (!this.jobs.job && s) this.jobs.setTarget({ x: s.x, z: s.z }, 'Gas station');
      }
      if (c.fuel <= 0 && !this.empty) { this.empty = true; this.ui.flash('⛽ Out of fuel! The engine stopped'); }
      if (c.fuel > 0) this.empty = false;
    }
  }
  markers() { return this.stations.map((s) => ({ x: s.x, z: s.z, i: '⛽' })); }
}
