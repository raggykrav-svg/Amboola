// Full map (doc 6.11): stylized cartography, filters, an honest legend, a waypoint by click, GPS route,
// discovered districts and landmarks, safehouses, shops, mission starts and the tide.
import { t } from '../core/i18n.js';
import { WORLD } from '../../data/world/layout.js';
import { SCALE, districtLabels } from './map_image.js';
import { findRoute } from '../world/pathfind.js';
import { SANDLINE_KIND } from './sandline.js';

const ICON = {
  safehouse: ['#4fbf7a', 'H'], clinic: ['#f4efe6', '+'], police: ['#5ab4e6', 'P'], food: ['#f29a3f', 'F'], market: ['#7cc142', 'M'], guns: ['#e5533d', 'G'],
  clothes: ['#d6427e', 'C'], dealer: ['#f2c14e', '$'], paint: ['#9b8cff', 'R'], impound: ['#b9ad92', 'I'], store: ['#e9e1cf', 'S'], metro: ['#1d8a8a', 'M'],
  ferry: ['#1d8a8a', '⛴'], dock: ['#5ab4e6', 'B'], helipad: ['#c9c4b8', 'H'], airport: ['#5ab4e6', '✈'], story: ['#f2c14e', '★'],
};
const FILTER = { police: ['sl'], story: ['story'], activities: ['activity'], shops: ['market', 'food', 'guns', 'clothes', 'dealer', 'paint', 'store', 'impound'], property: ['safehouse'], agencies: ['police', 'clinic'], places: ['landmark', 'metro', 'ferry', 'dock', 'helipad', 'airport'] };

export class MapView {
  constructor(game, mapImg) {
    this.g = game; this.img = mapImg; this.el = null;
    this.zoom = 0.6; this.cx = 0; this.cz = 0; this.filters = new Set(Object.keys(FILTER));
    this.labels = districtLabels();
  }
  get isOpen() { return !!this.el; }
  // opts.sandline: the Sandline app's view (police only, with its own title)
  open(opts = {}) {
    if (this.el) return;
    const g = this.g;
    this.sandline = !!opts.sandline;
    if (this.sandline) { this.savedFilters = this.filters; this.filters = new Set(['police']); this.zoom = Math.max(this.zoom, 1.1); }
    g.setBlock('map', true); g.input.releaseLock();
    const p = g.player.char.pos; this.cx = p.x; this.cz = p.z;
    const el = document.createElement('div'); el.className = 'screen'; el.id = 'mapview';
    el.innerHTML = `<canvas id="mapcanvas"></canvas>
      <div class="map-legend"><h2>${this.sandline ? 'Sandline · live police' : t('map.title')}</h2>${this.sandline ? '<div class="num">Blue: police patrols · purple: speed traps · red: chasing you, roadblocks, spikes. Reports come from other drivers; live ones are seen right now.</div>' : ''}<div class="num" id="map-tide"></div><div class="filters">${Object.keys(FILTER).map(f => `<button data-f="${f}" class="${this.filters.has(f) ? 'on' : ''}">${t('map.f.' + f)}</button>`).join('')}</div></div>
      <div class="map-help">${t('map.help')}</div><div class="map-info hidden" id="map-info"></div>
      <button class="btn close-x" data-a="close">✕</button>`;
    document.body.appendChild(el);
    this.el = el;
    this.cv = el.querySelector('#mapcanvas'); this.ctx = this.cv.getContext('2d');
    this.resize();
    el.querySelector('[data-a=close]').onclick = () => this.close();
    el.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { const f = b.dataset.f; this.filters.has(f) ? this.filters.delete(f) : this.filters.add(f); b.classList.toggle('on'); });
    let drag = null;
    this.cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, cx: this.cx, cz: this.cz, moved: false }; this.cv.setPointerCapture(e.pointerId); });
    this.cv.addEventListener('pointermove', e => {
      if (!drag) return this.hover(e);
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.hypot(dx, dy) > 5) drag.moved = true;
      this.cx = drag.cx - dx * SCALE / this.zoom; this.cz = drag.cz - dy * SCALE / this.zoom;
    });
    this.cv.addEventListener('pointerup', e => {
      if (drag && !drag.moved && e.button === 0) { const w = this.toWorld(e.offsetX, e.offsetY); g.setWaypoint(w.x, w.z); g.hud.toast(t('map.waypoint')); }
      drag = null;
    });
    this.cv.addEventListener('contextmenu', e => { e.preventDefault(); g.setWaypoint(null); });
    this.cv.addEventListener('wheel', e => { e.preventDefault(); const before = this.toWorld(e.offsetX, e.offsetY); this.zoom = Math.min(4, Math.max(0.18, this.zoom * (e.deltaY < 0 ? 1.15 : 0.87))); const after = this.toWorld(e.offsetX, e.offsetY); this.cx += before.x - after.x; this.cz += before.z - after.z; }, { passive: false });
    this._resize = () => this.resize(); addEventListener('resize', this._resize);
    const loop = () => { if (!this.el) return; this.draw(); requestAnimationFrame(loop); };
    loop();
  }
  // After a conversation: open the map framed on the player and the next destination, with a card naming it.
  focus(target, line) {
    if (!target) return;
    this.open();
    const g = this.g, p = g.player.char.pos;
    this.cx = (p.x + target.x) / 2; this.cz = (p.z + target.z) / 2;
    const span = Math.max(Math.abs(target.x - p.x) / (this.cv.width * 0.6), Math.abs(target.z - p.z) / (this.cv.height * 0.45), 1e-6);
    this.zoom = Math.min(2.5, Math.max(0.18, SCALE / span));
    this.cz += this.cv.height * 0.13 * SCALE / this.zoom; // keep both ends above the card at the bottom
    const d = Math.hypot(target.x - p.x, target.z - p.z);
    const dist = d < 1000 ? `${Math.round(d / 10) * 10} m` : `${(d / 1000).toFixed(1)} km`;
    const card = document.createElement('div'); card.className = 'map-next';
    card.innerHTML = `<div class="txt"><div class="who">${t('map.next')}</div><div class="line"></div><div class="dist">${t('map.away', { d: dist })}</div></div><button class="convo-next">${t('map.gotIt')} <kbd>Space</kbd></button>`;
    card.querySelector('.line').textContent = line || '';
    card.querySelector('button').onclick = () => this.close();
    this.el.appendChild(card);
    this.focused = true;
  }
  update() { if (this.focused && this.el && (this.g.input.pressed('skip') || this.g.input.pressed('interact'))) { this.g.input.consume('skip'); this.g.input.consume('interact'); this.close(); } }
  close() { this.focused = false; if (this.sandline && this.savedFilters) { this.filters = this.savedFilters; this.savedFilters = null; } this.sandline = false; if (!this.el) return; this.el.remove(); this.el = null; removeEventListener('resize', this._resize); this.g.setBlock('map', false); }
  resize() { if (!this.cv) return; this.cv.width = innerWidth; this.cv.height = innerHeight; }
  toWorld(sx, sy) { return { x: this.cx + (sx - this.cv.width / 2) * SCALE / this.zoom, z: this.cz + (sy - this.cv.height / 2) * SCALE / this.zoom }; }
  toScreen(x, z) { return [(x - this.cx) / SCALE * this.zoom + this.cv.width / 2, (z - this.cz) / SCALE * this.zoom + this.cv.height / 2]; }
  items() {
    const g = this.g, out = [];
    for (const p of g.world.pois) {
      const cat = p.type === 'story' ? 'story' : p.type;
      if (p.type === 'story' && !g.missions?.knowsPlace?.(p.id)) continue;
      out.push({ x: p.x, z: p.z, kind: cat, name: p.name, owned: p.type === 'safehouse' && g.economy.owned.properties.includes(p.id) });
    }
    for (const m of g.world.markers) if (g.discovery?.landmarks.has(m.id) || m.model !== 'marker') out.push({ x: m.x, z: m.z, kind: 'landmark', name: m.name, known: g.discovery?.landmarks.has(m.id) });
    for (const b of g.missions?.mapItems?.() || []) out.push(b);
    for (const b of g.activities?.mapItems?.() || []) out.push(b);
    for (const b of g.challenges?.mapItems?.() || []) out.push(b);
    for (const it of g.sandline?.items() || []) { const K = SANDLINE_KIND[it.kind] || SANDLINE_KIND.patrol; out.push({ x: it.x, z: it.z, kind: 'sl', color: K.color, label: K.glyph, name: K.name, desc: g.sandline.describe(it), live: it.live }); }
    return out;
  }
  draw() {
    const g = this.g, ctx = this.ctx, W = this.cv.width, H = this.cv.height;
    ctx.fillStyle = '#10161b'; ctx.fillRect(0, 0, W, H);
    const [ox, oy] = this.toScreen(WORLD.x0, WORLD.z0);
    ctx.imageSmoothingEnabled = this.zoom < 1.5;
    ctx.drawImage(this.img.canvas, ox, oy, this.img.W * this.zoom, this.img.H * this.zoom);
    // district names (discovered ones in full)
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const l of this.labels) {
      const known = g.discovery?.districts.has(l.id);
      const [sx, sy] = this.toScreen(l.x, l.z);
      if (sx < -100 || sy < -40 || sx > W + 100 || sy > H + 40) continue;
      const name = g.world.zones.districtName(l.id);
      ctx.font = `${known ? 600 : 500} ${Math.max(10, Math.min(15, 12 * this.zoom + 6))}px Fraunces, Georgia, serif`;
      ctx.fillStyle = known ? 'rgba(244,239,230,.9)' : 'rgba(244,239,230,.28)';
      if (this.zoom > 0.3 || known) ctx.fillText(known ? name : '· · ·', sx, sy);
    }
    // route
    if (g.hud.route && g.hud.route.length > 1) {
      ctx.strokeStyle = '#d6427e'; ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.beginPath();
      g.hud.route.forEach((p, i) => { const [sx, sy] = this.toScreen(p[0], p[1]); i ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy); }); ctx.stroke();
    }
    if (g.wanted.zone && g.wanted.level) { const [sx, sy] = this.toScreen(g.wanted.zone.x, g.wanted.zone.z); ctx.fillStyle = 'rgba(229,83,61,.2)'; ctx.beginPath(); ctx.arc(sx, sy, g.wanted.zone.r / SCALE * this.zoom, 0, Math.PI * 2); ctx.fill(); }
    // icons
    const active = new Set(); for (const f of this.filters) for (const k of FILTER[f]) active.add(k);
    this.shown = [];
    for (const it of this.items()) {
      if (!active.has(it.kind)) continue;
      const [sx, sy] = this.toScreen(it.x, it.z);
      if (sx < -20 || sy < -20 || sx > W + 20 || sy > H + 20) continue;
      const [color, glyph] = it.kind === 'landmark' ? ['#c9a227', '◆'] : it.kind === 'activity' || it.kind === 'sl' ? [it.color || '#9b8cff', it.glyph || 'A'] : ICON[it.kind] || ['#fff', '?'];
      if (it.kind === 'sl' && it.live) { ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(sx, sy, 13 + 3 * Math.sin(performance.now() / 200), 0, Math.PI * 2); ctx.stroke(); }
      const r = it.kind === 'landmark' ? 5 : 9;
      ctx.globalAlpha = it.kind === 'landmark' && !it.known ? 0.45 : it.closed ? 0.4 : 1;
      ctx.fillStyle = color; ctx.strokeStyle = '#12110f'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (r > 6) { ctx.fillStyle = '#12110f'; ctx.font = '800 10px Manrope, sans-serif'; ctx.fillText(it.label || glyph, sx, sy + 0.5); }
      ctx.globalAlpha = 1;
      this.shown.push({ ...it, sx, sy });
    }
    // the mission objective (gold pin)
    const tg = g.missions?.active?.target;
    if (tg && g.missions.active.step) { const [sx, sy] = this.toScreen(tg.x, tg.z); ctx.fillStyle = '#e8a33a'; ctx.strokeStyle = '#12110f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(sx, sy - 16, 8, Math.PI * 0.8, Math.PI * 2.2); ctx.lineTo(sx, sy); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#12110f'; ctx.beginPath(); ctx.arc(sx, sy - 16, 3, 0, Math.PI * 2); ctx.fill(); }
    // waypoint, partner, player
    if (g.waypoint) { const [sx, sy] = this.toScreen(g.waypoint.x, g.waypoint.z); ctx.fillStyle = '#d6427e'; ctx.beginPath(); ctx.moveTo(sx, sy - 10); ctx.lineTo(sx + 8, sy); ctx.lineTo(sx, sy + 10); ctx.lineTo(sx - 8, sy); ctx.fill(); }
    const pc = g.partner?.char;
    if (pc && g.flags.get('partner_unlocked')) { const [sx, sy] = this.toScreen(pc.pos.x, pc.pos.z); ctx.fillStyle = '#4fbf7a'; ctx.beginPath(); ctx.arc(sx, sy, 6, 0, Math.PI * 2); ctx.fill(); }
    for (const u of g.police.units) if (u.vehicle && g.wanted.level) { const [sx, sy] = this.toScreen(u.vehicle.pos.x, u.vehicle.pos.z); ctx.fillStyle = '#5ab4e6'; ctx.beginPath(); ctx.arc(sx, sy, 4, 0, Math.PI * 2); ctx.fill(); }
    const c = g.player.char, [px, py] = this.toScreen(c.pos.x, c.pos.z);
    ctx.save(); ctx.translate(px, py); ctx.rotate(-(c.vehicle ? c.vehicle.yaw : c.yaw) + Math.PI);
    ctx.fillStyle = '#f4efe6'; ctx.strokeStyle = '#12110f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(8, 9); ctx.lineTo(0, 4); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    this.el.querySelector('#map-tide').textContent = t('map.tide', { level: g.world.waterLevel().toFixed(2) });
  }
  hover(e) {
    const info = this.el.querySelector('#map-info');
    const hit = (this.shown || []).find(s => Math.hypot(s.sx - e.offsetX, s.sy - e.offsetY) < 11);
    if (!hit) { info.classList.add('hidden'); return; }
    info.classList.remove('hidden');
    info.innerHTML = `<div class="t">${hit.known === false ? '???' : hit.name}</div><div>${hit.desc || ''}</div>`;
  }
}

// GPS: route along the road graph to the waypoint or the current objective, rerouted every few seconds.
export class Gps {
  constructor(game) { this.g = game; this.t = 0; this.lastGoal = null; }
  update(dt) {
    const g = this.g; this.t -= dt;
    const goal = g.missions?.gpsTarget?.() || g.waypoint;
    if (!goal) { g.hud.route = null; return; }
    if (this.t > 0 && this.lastGoal === goal) return;
    this.t = 2.5; this.lastGoal = goal;
    const c = g.player.char, p = c.vehicle ? c.vehicle.pos : c.pos;
    if (Math.hypot(goal.x - p.x, goal.z - p.z) < 60 || c.vehicle?.kind === 'boat' || c.vehicle?.kind === 'heli') { g.hud.route = [[p.x, p.z], [goal.x, goal.z]]; return; }
    const r = findRoute(g.world.roads, p.x, p.z, goal.x, goal.z);
    if (!r) { g.hud.route = [[p.x, p.z], [goal.x, goal.z]]; return; }
    const pts = [[p.x, p.z]];
    for (const s of r) { const e = s.edge, list = s.dir > 0 ? e.pts : [...e.pts].reverse(); for (const q of list) pts.push(q); }
    pts.push([goal.x, goal.z]);
    g.hud.route = pts;
  }
}
