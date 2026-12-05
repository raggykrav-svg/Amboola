// Sandline: the phone's driving app (an original app made for the game). A live map of the city with your route,
// the police around you and police reported by other drivers across Dubai (patrols and speed traps), plus spoken-
// style alerts on the HUD when you drive toward them. Reports are not made up: when you get close, the patrol car is
// really there (PoliceSystem.spawnCar with `at`), so speeding past it can still get you pulled over.
import { Rng } from '../core/rng.js';

const DRIVERS = ['Omar', 'Layla', 'Ravi', 'Mei', 'Hassan', 'Priya', 'Tomas', 'Noor', 'Khalid', 'Sara', 'Yusuf', 'Amira', 'Danny', 'Rosa'];
const KIND = {
  patrol: { name: 'Police patrol', color: '#3d7fd0', glyph: 'P' },
  trap: { name: 'Speed trap', color: '#7a5af5', glyph: 'S' },
  live: { name: 'Police car (live)', color: '#3d7fd0', glyph: 'P' },
  chase: { name: 'Police chasing you', color: '#e5533d', glyph: '!' },
  foot: { name: 'Officer on foot', color: '#3d7fd0', glyph: 'o' },
  heli: { name: 'Police helicopter', color: '#e5533d', glyph: 'H' },
  block: { name: 'Roadblock', color: '#e5533d', glyph: 'X' },
  spikes: { name: 'Spike strip', color: '#e5533d', glyph: '^' },
};
export const SANDLINE_KIND = KIND;

export class Sandline {
  constructor(game) {
    this.g = game; this.reports = []; this.hour = null; this.alerts = true; this.points = 0;
    this.warned = new Map(); this.t = 0; this.seq = 0;
    game.save?.register?.('sandline', { save: () => this.save(), load: s => this.load(s) });
  }
  save() { return { alerts: this.alerts, points: this.points }; }
  load(s) { if (!s) return; this.alerts = s.alerts ?? true; this.points = s.points || 0; }
  // ------------------------------------------------------------------ reports
  // Other drivers' reports: refreshed every game hour (16 or so on the bigger roads), each a few to 50 minutes old.
  regen(h) {
    const g = this.g, rng = new Rng(h * 7919 + 3), roads = g.world.roads;
    const big = roads.edges.filter(e => (e.kind === 'highway' || e.kind === 'arterial' || e.lanes >= 2) && e.len > 120);
    const keep = this.reports.filter(r => r.mine && g.time.totalHours - r.t < 1);
    this.reports = keep;
    if (!big.length) return;
    const n = 14 + Math.floor(rng.next() * 6);
    for (let i = 0; i < n; i++) {
      const e = big[Math.floor(rng.next() * big.length)], k = Math.floor(rng.next() * (e.pts.length - 1)), f = rng.next();
      const [ax, az] = e.pts[k], [bx, bz] = e.pts[k + 1];
      this.reports.push({ id: ++this.seq, kind: rng.next() < 0.35 ? 'trap' : 'patrol', x: ax + (bx - ax) * f, z: az + (bz - az) * f,
        t: g.time.totalHours - (0.05 + rng.next() * 0.8), by: DRIVERS[Math.floor(rng.next() * DRIVERS.length)], thanks: 1 + Math.floor(rng.next() * 40), road: e.name || e.poly?.name || '' });
    }
  }
  // you report police where you are: thanked if there really is a police car or officer close by
  report() {
    const g = this.g, c = g.player.char, p = c.vehicle ? c.vehicle.pos : c.pos;
    const near = this.live().some(it => Math.hypot(it.x - p.x, it.z - p.z) < 160);
    this.reports.push({ id: ++this.seq, kind: 'patrol', x: p.x, z: p.z, t: g.time.totalHours, by: 'You', thanks: 0, mine: true, road: '' });
    if (near) { this.points += 10; g.hud.toast(`Sandline: thanks! Your report is warning drivers nearby. (+10 points, ${this.points} total)`); }
    else g.hud.toast('Sandline: report sent. Other drivers will see it.');
    g.events.emit('sandline:report', { near });
    return near;
  }
  // the police the app can see right now: cars, officers on foot, the helicopter, roadblocks and spike strips near you
  live() {
    const g = this.g, P = g.police, out = [], lvl = g.wanted.level;
    for (const u of P.units) {
      const v = u.vehicle; if (!v || v.destroyed || v.removed) continue;
      out.push({ kind: u.kind === 'heli' ? 'heli' : lvl > 0 && !u.patrol ? 'chase' : 'live', x: v.pos.x, z: v.pos.z, live: true, ref: u });
    }
    for (const o of P.officers) if (o.alive && !o.vehicle) out.push({ kind: 'foot', x: o.pos.x, z: o.pos.z, live: true, ref: o });
    if (P.heli?.v && !P.heli.v.destroyed) out.push({ kind: 'heli', x: P.heli.v.pos.x, z: P.heli.v.pos.z, live: true, ref: P.heli });
    for (const b of P.roadblocks) { const c0 = b.cars?.[0]; if (c0?.pos) out.push({ kind: 'block', x: c0.pos.x, z: c0.pos.z, live: true, ref: b }); }
    for (const s of P.strips) out.push({ kind: 'spikes', x: s.x, z: s.z, live: true, ref: s });
    return out;
  }
  items() {
    const g = this.g, now = g.time.totalHours, out = [];
    for (const r of this.reports) out.push({ ...r, ago: Math.max(1, Math.round((now - r.t) * 60)) });
    for (const it of this.live()) out.push(it);
    return out;
  }
  describe(it) {
    const K = KIND[it.kind] || KIND.patrol;
    return it.live ? K.name : `${K.name} · reported ${it.ago} min ago by ${it.by}${it.thanks ? ` · ${it.thanks} thanks` : ''}`;
  }
  // ------------------------------------------------------------------ tick
  update(dt) {
    const g = this.g; if (!g.player?.char) return;
    const h = Math.floor(g.time.totalHours);
    if (h !== this.hour) { this.hour = h; this.regen(h); }
    this.t -= dt; if (this.t > 0) return; this.t = 0.5;
    const c = g.player.char, v = c.vehicle, p = v ? v.pos : c.pos;
    // reports come true as you get close (one patrol car per report, not while you are wanted)
    if (g.wanted.level === 0 && !g.interiors?.inside) for (const r of this.reports) {
      if (r.mine || r.unit !== undefined) continue;
      const d = Math.hypot(r.x - p.x, r.z - p.z);
      if (d < 260 && d > 90) r.unit = g.police.spawnCar(true, { x: r.x, z: r.z }) || null;
    }
    // alerts while driving: police ahead within 400 m, once a minute per report
    if (!this.alerts || !v || v.speed < 6 || v.kind === 'boat' || v.kind === 'heli' || v.kind === 'plane') return;
    const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), now = g.simTime;
    let best = null, bd = 400;
    for (const it of this.items()) {
      if (it.kind === 'chase' || it.kind === 'heli') continue; // a chase has its own HUD
      const dx = it.x - p.x, dz = it.z - p.z, d = Math.hypot(dx, dz);
      if (d > bd || d < 25 || (dx * fx + dz * fz) / d < 0.55) continue;
      const key = it.ref || it.id; // one alert per police car or report (a reported patrol that came true counts once)
      if (it.ref && this.reports.some(r => r.unit === it.ref && now - (this.warned.get(r.id) ?? -1e9) < 60)) continue;
      if (now - (this.warned.get(key) ?? -1e9) < 60) continue;
      best = { it, d, key }; bd = d;
    }
    if (best) {
      this.warned.set(best.key, now);
      if (best.it.unit) this.warned.set(best.it.unit, now);
      const K = KIND[best.it.kind] || KIND.patrol, dist = Math.round(best.d / 50) * 50;
      g.hud.toast(`<b>Sandline</b> · ${K.name} ahead, ${dist} m${best.it.kind === 'trap' ? ' · watch your speed' : ''}`, 4000, 'sandline');
      g.audio?.ui('text');
      g.events.emit('sandline:alert', { kind: best.it.kind, d: best.d });
    }
  }
  // ------------------------------------------------------------------ the phone app
  html() {
    const g = this.g, c = g.player.char, p = c.vehicle ? c.vehicle.pos : c.pos;
    const list = this.items().map(it => ({ it, d: Math.hypot(it.x - p.x, it.z - p.z) })).sort((a, b) => a.d - b.d);
    const liveN = list.filter(x => x.it.live && x.d < 600).length;
    const km = d => d < 1000 ? `${Math.round(d / 10) * 10} m` : `${(d / 1000).toFixed(1)} km`;
    let eta = '';
    if (g.hud.route && g.hud.route.length > 1) {
      let L = 0; for (let i = 1; i < g.hud.route.length; i++) L += Math.hypot(g.hud.route[i][0] - g.hud.route[i - 1][0], g.hud.route[i][1] - g.hud.route[i - 1][1]);
      const onRoute = list.filter(x => !x.it.live || x.it.kind !== 'foot').filter(x => g.hud.route.some(q => Math.hypot(q[0] - x.it.x, q[1] - x.it.z) < 60)).length;
      eta = `<div class="ph-item"><div class="t">Route: ${km(L)} · about ${Math.max(1, Math.round(L / 16 / 60))} min</div><div class="s">${onRoute ? `${onRoute} police report${onRoute > 1 ? 's' : ''} on your route` : 'No police reported on your route'}</div></div>`;
    } else eta = `<div class="ph-item"><div class="s">Set a destination on the map to get a route and police on the way.</div></div>`;
    const rows = list.slice(0, 8).map(({ it, d }) => {
      const K = KIND[it.kind] || KIND.patrol;
      return `<div class="ph-item"><div class="t"><span class="sl-dot" style="background:${K.color}">${K.glyph}</span> ${K.name} · ${km(d)}</div><div class="s">${it.live ? 'Live, seen right now' : `Reported ${it.ago} min ago by ${it.by}${it.road ? ' · ' + it.road : ''}`}</div></div>`;
    }).join('');
    return `<div class="sl-head"><b>Sandline</b> · ${liveN ? `${liveN} police near you right now` : 'no police near you right now'} · ${this.reports.length} reports in the city</div>
      <div class="ph-list">
        <button class="btn primary" data-act="sl" data-v="map">Open the live map</button>
        <button class="btn" data-act="sl" data-v="report">Report police here</button>
        <button class="btn" data-act="sl" data-v="alerts">Police alerts while driving: ${this.alerts ? 'ON' : 'OFF'}</button>
        ${eta}${rows}
        <div class="ph-item"><div class="s">Your report points: ${this.points}</div></div>
      </div>`;
  }
  action(v, phone) {
    const g = this.g;
    if (v === 'map') { phone.close(); return g.mapView.open({ sandline: true }); }
    if (v === 'report') { this.report(); return phone.render(); }
    if (v === 'alerts') { this.alerts = !this.alerts; return phone.render(); }
  }
}
