// Small services the phone and pause menu use: play statistics, garage delivery and the photo mode (doc 5.2, 6.11).
import { t } from '../core/i18n.js';
import { fmtMoney } from '../core/math.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class Stats {
  constructor(game) {
    this.g = game;
    this.s = { play: 0, foot: 0, drive: 0, swim: 0, top: 0, earned: 0, spent: 0, shots: 0, deaths: 0, arrests: 0, maxHeat: 0, crashes: 0, takedowns: 0 };
    this.last = null;
    game.events.on('cash:changed', e => { if (e.why === 'stash' || e.why === 'withdraw') return; if (e.delta > 0) this.s.earned += e.delta; else this.s.spent -= e.delta; });
    game.events.on('weapon:fired', e => { if (e.shooter?.isPlayer) this.s.shots++; });
    game.events.on('player:died', () => this.s.deaths++);
    game.events.on('player:busted', () => this.s.arrests++);
    game.events.on('wanted:changed', e => { this.s.maxHeat = Math.max(this.s.maxHeat, e.level); });
    game.events.on('vehicle:impact', e => { if (e.v === game.player.char?.vehicle && e.speed > 8) this.s.crashes++; });
    game.events.on('combat:takedown', e => { if (e.by?.isPlayer) this.s.takedowns++; });
    game.save.register('stats', { save: () => ({ ...this.s }), load: s => { if (s) Object.assign(this.s, s); } });
  }
  update(dt) {
    const c = this.g.player.char; if (!c) return;
    this.s.play += dt;
    const p = c.vehicle ? c.vehicle.pos : c.pos;
    if (this.last && this.lastChar === c) {
      const d = Math.hypot(p.x - this.last.x, p.z - this.last.z);
      if (d < 50) { if (c.vehicle) this.s.drive += d; else if (c.swimming) this.s.swim += d; else this.s.foot += d; }
    }
    this.last = { x: p.x, z: p.z }; this.lastChar = c;
    if (c.vehicle) this.s.top = Math.max(this.s.top, c.vehicle.mph || 0);
  }
  summary() {
    const g = this.g, s = this.s, h = Math.floor(s.play / 3600), m = Math.floor(s.play / 60) % 60;
    const km = v => (v / 1000).toFixed(1) + ' km';
    return {
      [t('stats.play')]: `${h} h ${m} min`, [t('stats.story')]: `${[...g.missions.done].filter(id => !g.missions.defs.get(id)?.challenge).length} / ${g.missions.defs.size ? [...g.missions.defs.values()].filter(d => !d.activity && !d.challenge).length : 0}`,
      [t('stats.foot')]: km(s.foot), [t('stats.drive')]: km(s.drive), [t('stats.swim')]: km(s.swim), [t('stats.top')]: Math.round(s.top) + ' mph',
      [t('stats.earned')]: fmtMoney(s.earned), [t('stats.spent')]: fmtMoney(s.spent), [t('stats.shots')]: s.shots, [t('stats.takedowns')]: s.takedowns,
      [t('stats.heat')]: s.maxHeat, [t('stats.clinic')]: s.deaths, [t('stats.arrests')]: s.arrests, [t('stats.crashes')]: s.crashes,
      [t('ch.districts')]: `${g.discovery.districts.size} / ${g.world.zones.districtCount}`, [t('ch.landmarks')]: `${g.discovery.landmarks.size} / ${g.world.markers.length}`,
    };
  }
}

// Owned vehicles are delivered to the nearest curb for a fee (doc 6.8: a garage, not a parking simulator).
export class Garage {
  constructor(game) { this.g = game; }
  deliver(i) {
    const g = this.g, o = g.economy.owned.vehicles[i]; if (!o) return;
    if (g.wanted.level > 0) { g.hud.toast(t('toast.taxiNo')); return; }
    if (!g.economy.spend(150, 'Garage delivery')) { g.hud.toast(t('toast.noMoney')); return; }
    const c = g.player.char, net = g.world.roads;
    const n = net.nearestEdge(c.pos.x, c.pos.z, 200, e => e.kind !== 'highway' && !e.raised?.some?.(Boolean));
    let x = c.pos.x + 6, z = c.pos.z, yaw = 0;
    if (n) { const p = net.pointOnEdge(n.edge, n.s, n.edge.halfW - 1.4); x = p.x; z = p.z; yaw = p.ang; }
    const v = g.vehicles.spawn(o.id, x, z, yaw, { owner: 'player', paint: o.paint });
    if (v) { v.ownedIndex = i; g.hud.toast(t('toast.delivered', { name: o.name })); g.setWaypoint(x, z); }
  }
}

// Photo mode: the world pauses, the HUD hides, drag to frame, a few looks, take the shot. Landmarks in frame
// become Solara Postcards; the picture can be saved as a file.
const LOOKS = { none: '', warm: 'sepia(.25) saturate(1.35) contrast(1.05)', noir: 'grayscale(1) contrast(1.25)', postcard: 'saturate(1.6) contrast(1.1) brightness(1.05)', faded: 'sepia(.15) contrast(.85) brightness(1.1) saturate(.8)' };
export class PhotoMode {
  constructor(game) { this.g = game; this.el = null; this.look = 'none'; }
  get isOpen() { return !!this.el; }
  open() {
    const g = this.g; if (this.el) return;
    g.setBlock('photo', true); g.input.releaseLock(); g.hud.show(false);
    const el = document.createElement('div'); el.id = 'photo';
    el.innerHTML = `<div class="thirds"><i></i><i></i><i></i><i></i></div><div class="photo-flash"></div>
      <div class="photo-bar"><span class="eyebrow">${t('photo.title')}</span>${Object.keys(LOOKS).map(k => `<button class="btn ${k === this.look ? 'on' : ''}" data-look="${k}">${t('photo.look.' + k)}</button>`).join('')}
      <label class="fov">${t('photo.zoom')} <input type="range" min="20" max="90" value="${Math.round(g.camera.fov)}" data-fov></label>
      <button class="btn primary" data-a="shoot">${t('photo.take')} <kbd>${esc(g.input.label('photo'))}</kbd></button><button class="btn" data-a="close">${t('photo.close')}</button></div>
      <div class="photo-result hidden"></div>`;
    document.body.appendChild(el); this.el = el;
    this.fov0 = g.camera.fov;
    el.querySelectorAll('[data-look]').forEach(b => b.onclick = () => { this.look = b.dataset.look; el.querySelectorAll('[data-look]').forEach(x => x.classList.toggle('on', x === b)); g.canvas.style.filter = LOOKS[this.look]; });
    el.querySelector('[data-fov]').oninput = e => { g.camera.fov = Number(e.target.value); g.camera.updateProjectionMatrix(); this.fovLock = g.camera.fov; };
    el.querySelector('[data-a=shoot]').onclick = () => this.shoot();
    el.querySelector('[data-a=close]').onclick = () => this.close();
    let drag = null;
    el.addEventListener('pointerdown', e => { if (e.target.closest('.photo-bar')) return; drag = { x: e.clientX, y: e.clientY }; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', e => { if (!drag) return; g.input.virtual.look.x += (e.clientX - drag.x) * 1.2; g.input.virtual.look.y += (e.clientY - drag.y) * 1.2; drag = { x: e.clientX, y: e.clientY }; });
    el.addEventListener('pointerup', () => { drag = null; });
    g.canvas.style.filter = LOOKS[this.look];
  }
  update() {
    if (!this.el) return;
    const I = this.g.input;
    if (I.pressed('photo')) { I.consume('photo'); this.shoot(); }
    if (I.pressed('pause')) { I.consume('pause'); this.close(); }
  }
  // after the camera rig each frame, so the zoom slider wins
  frame() { if (this.el && this.fovLock) { this.g.camera.fov = this.fovLock; this.g.camera.updateProjectionMatrix(); } }
  shoot() {
    const g = this.g, el = this.el; if (!el) return;
    g.audio?.ui('shutter');
    const fl = el.querySelector('.photo-flash'); fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go');
    const n = g.activities?.photoTaken(g.camera) || 0;
    const crown = g.challenges?.photoTaken(g.camera);
    // capture: render now and read the canvas in the same task, then bake the look into a 2D copy
    g.render();
    let url = null;
    try {
      const src = g.renderer.domElement, cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height;
      const ctx = cv.getContext('2d'); ctx.filter = LOOKS[this.look] || 'none'; ctx.drawImage(src, 0, 0);
      ctx.filter = 'none'; ctx.fillStyle = 'rgba(244,239,230,.85)'; ctx.font = `600 ${Math.round(cv.height / 36)}px Fraunces, Georgia, serif`; ctx.textAlign = 'right';
      ctx.fillText(`${g.world.placeName(g.player.char.pos.x, g.player.char.pos.z)} · Solara`, cv.width - cv.height / 40, cv.height - cv.height / 40);
      url = cv.toDataURL('image/jpeg', 0.9);
    } catch (e) { /* tainted or unavailable: the postcard still counts */ }
    const res = el.querySelector('.photo-result'); res.classList.remove('hidden');
    const names = n ? [...g.activities.postcards].slice(-n).map(id => g.world.markers.find(m => m.id === id)?.name).filter(Boolean) : [];
    res.innerHTML = `${crown ? `<b>${esc(crown)}</b> · ` : ''}${n ? `<b>${t('photo.postcard')}</b> ${esc(names.join(', '))}` : t('photo.saved')}${url ? ` · <a download="gold-tide-photo.jpg" href="${url}">${t('photo.download')}</a>` : ''}`;
  }
  close() {
    const g = this.g; if (!this.el) return;
    this.el.remove(); this.el = null; this.fovLock = null;
    g.canvas.style.filter = ''; g.camera.fov = this.fov0; g.camera.updateProjectionMatrix();
    g.hud.show(true); g.setBlock('photo', false);
  }
}
