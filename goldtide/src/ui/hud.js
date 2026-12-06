// HUD (doc 6.13): health/armor, wanted agency and level, minimap or compass, weapon and ammo, cash, objective line,
// partner status, interaction prompt, vehicle speed, subtitles, toasts. Every element can be hidden in settings.
import { SANDLINE_KIND } from './sandline.js';
import { t } from '../core/i18n.js';
import { speedLimitKmh, POLICE_MARGIN_KMH, limitEdgeFor } from '../world/speed_signs.js';
import { fmtMoney, fmtClock, clamp, wrapAngle } from '../core/math.js';
import { SCALE } from './map_image.js';
import { WORLD } from '../../data/world/layout.js';

const $ = (sel, root = document) => root.querySelector(sel);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class Hud {
  constructor(game, mapImg) {
    this.g = game; this.map = mapImg;
    this.root = document.getElementById('hud');
    this.root.innerHTML = `
      <div class="hud-tl">
        <div class="objective hidden" id="h-obj"><div class="eyebrow" id="h-obj-k">${t('hud.objective')}</div><div class="line" id="h-obj-line"></div><div class="meta" id="h-obj-meta"></div><div class="meter hidden" id="h-obj-meter"><i></i></div></div>
      </div>
      <div class="hud-tr">
        <div class="chip"><span class="k" id="h-wx"></span><span class="num" id="h-time"></span></div>
        <div class="cash" id="h-cash"></div>
        <div class="wanted hidden" id="h-wanted"><span class="agency" id="h-agency"></span><span class="pips" id="h-pips"><i></i><i></i><i></i><i></i><i></i></span><span class="state" id="h-wstate"></span></div>
      </div>
      <div class="hud-bl">
        <div style="position:relative"><canvas id="minimap" width="196" height="196"></canvas><svg class="vitals" viewBox="0 0 208 208" id="h-vitals"></svg></div>
        <div class="place" id="h-place"></div>
        <div class="partner hidden" id="h-partner"></div>
      </div>
      <div class="hud-br">
        <div class="radio-toast hidden" id="h-radio"><div class="st"></div><div class="tr"></div></div>
        <div class="weapon hidden" id="h-weapon"><div class="name"></div><div class="ammo"></div></div>
        <div id="h-veh" class="hidden"><div class="vehicle-name"></div><div class="veh-row"><div class="limit hidden"><div class="ls"><b></b></div><div class="lt"></div></div><div class="speed"></div></div><div class="vhealth"><i></i></div></div>
      </div>
      <div id="crosshair" class="hidden"><i></i><i></i><i></i><i></i><i></i></div>
      <div class="prompt hidden" id="h-prompt"></div>
      <div class="subs" id="h-subs"></div>
      <div class="toasts" id="h-toasts"></div>
      <div class="banner hidden" id="h-banner"></div>`;
    this.mm = $('#minimap', this.root); this.mmg = this.mm.getContext('2d');
    this.el = { obj: $('#h-obj'), objLine: $('#h-obj-line'), objMeta: $('#h-obj-meta'), objMeter: $('#h-obj-meter'), objK: $('#h-obj-k'), wx: $('#h-wx'), time: $('#h-time'), cash: $('#h-cash'),
      wanted: $('#h-wanted'), agency: $('#h-agency'), pips: [...this.root.querySelectorAll('#h-pips i')], wstate: $('#h-wstate'), vitals: $('#h-vitals'), place: $('#h-place'),
      partner: $('#h-partner'), radio: $('#h-radio'), weapon: $('#h-weapon'), veh: $('#h-veh'), cross: $('#crosshair'), prompt: $('#h-prompt'), subs: $('#h-subs'), toasts: $('#h-toasts'), banner: $('#h-banner') };
    this.cashShown = null; this.cashDelta = 0; this.cashDeltaT = 0;
    this.objective = null; this.blips = []; this.route = null;
    this.lastPlace = '';
    game.events.on('cash:changed', e => { if (e.why === 'stash' || e.why === 'withdraw') return; this.cashDelta += e.delta; this.cashDeltaT = 3; });
    this.applySettings();
    game.events.on('config:changed', () => this.applySettings());
  }
  show(v) { this.root.classList.toggle('hidden', !v); }
  applySettings() {
    const c = this.g.config;
    document.documentElement.style.setProperty('--sub', { s: '16px', m: '20px', l: '25px', xl: '31px' }[c.get('subtitleSize')]);
    document.documentElement.style.setProperty('--sub-bg', c.get('subtitleBg'));
    this.root.style.transform = `scale(${c.get('uiScale')})`; this.root.style.width = `${100 / c.get('uiScale')}%`; this.root.style.height = `${100 / c.get('uiScale')}%`;
    document.body.classList.remove('cb-deuter', 'cb-protan', 'cb-tritan');
    if (c.get('colorblind') !== 'off') document.body.classList.add('cb-' + c.get('colorblind'));
    document.body.classList.toggle('contrast', !!c.get('highContrast'));
    this.el.cross.className = c.get('reticle');
  }
  // ------------------------------------------------------------------ messages
  toast(text, ms = 3500, cls = '') {
    const d = document.createElement('div'); d.className = 'toast ' + cls; d.innerHTML = text;
    this.el.toasts.appendChild(d);
    while (this.el.toasts.children.length > 4) this.el.toasts.firstChild.remove();
    setTimeout(() => d.remove(), ms);
    if (this.g.audio) this.g.audio.ui('toast');
  }
  placeToast(small, big) {
    // never on top of a title banner: wait until it clears
    if (!this.el.banner.classList.contains('hidden')) { clearTimeout(this._pt); this._pt = setTimeout(() => this.placeToast(small, big), 900); return; }
    const d = document.createElement('div'); d.className = 'toast place-toast';
    d.innerHTML = `<div class="small">${esc(small)}</div><div class="big">${esc(big)}</div>`;
    this.el.toasts.appendChild(d); setTimeout(() => d.remove(), 4200);
  }
  banner(eyebrow, big, sub = '', ms = 4000) {
    const b = this.el.banner; b.innerHTML = `<div class="eyebrow">${esc(eyebrow)}</div><div class="big">${big}</div>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}`;
    b.classList.remove('hidden'); clearTimeout(this._bt); this._bt = setTimeout(() => b.classList.add('hidden'), ms);
  }
  subtitle(who, text, ms) {
    if (!this.g.config.get('subtitles')) return;
    const tag = who && this.g.config.get('speakerTags') ? `<span class="who">${esc(who)}</span>` : '';
    this.el.subs.innerHTML = text ? `<span class="line">${tag}${esc(text)}</span>` : '';
    clearTimeout(this._st); if (ms) this._st = setTimeout(() => (this.el.subs.innerHTML = ''), ms);
  }
  caption(text) { if (this.g.config.get('soundCaptions')) this.subtitle('', `[${text}]`, 1600); }
  setObjective(line, meta = '', eyebrow = null) {
    this.objective = line ? { line, meta } : null;
    this.el.obj.classList.toggle('hidden', !line || !this.g.config.get('hudObjective'));
    this.el.objLine.textContent = line || ''; this.el.objMeta.textContent = meta || '';
    this.el.objK.textContent = eyebrow || t('hud.objective');
  }
  setMeter(v, bad = false) { this.el.objMeter.classList.toggle('hidden', v === null); if (v !== null) { this.el.objMeter.firstChild.style.width = clamp(v, 0, 1) * 100 + '%'; this.el.objMeter.classList.toggle('bad', bad); } }
  radioToast(station, track) {
    const r = this.el.radio; r.querySelector('.st').textContent = station; r.querySelector('.tr').textContent = track || '';
    r.classList.remove('hidden'); clearTimeout(this._rt); this._rt = setTimeout(() => r.classList.add('hidden'), 4000);
  }
  // ------------------------------------------------------------------ per frame
  update() {
    const g = this.g, c = g.player.char, cfg = g.config;
    if (!c) return;
    // clock + weather
    this.el.time.textContent = fmtClock(g.time.hours);
    this.el.wx.textContent = g.weather.name().toUpperCase();
    // cash
    if (cfg.get('hudCash')) {
      if (this.cashDeltaT > 0) this.cashDeltaT -= 1 / 60;
      const delta = this.cashDeltaT > 0 && this.cashDelta ? `<span class="delta ${this.cashDelta < 0 ? 'neg' : ''}">${this.cashDelta > 0 ? '+' : '−'}${fmtMoney(Math.abs(this.cashDelta))}</span>` : '';
      if (this.cashDeltaT <= 0) this.cashDelta = 0;
      const key = g.economy.cash + '|' + delta;
      if (key !== this.cashShown) { this.cashShown = key; this.el.cash.innerHTML = fmtMoney(g.economy.cash) + delta; }
    } else this.el.cash.innerHTML = '';
    // wanted
    const W = g.wanted;
    const showW = (W.level > 0 || W.stop) && cfg.get('hudWanted');
    this.el.wanted.classList.toggle('hidden', !showW);
    if (showW) {
      this.el.agency.textContent = W.agencyName;
      this.el.pips.forEach((p, i) => p.classList.toggle('on', i < W.level));
      this.el.wanted.classList.toggle('search', W.state === 'search');
      this.el.wstate.textContent = W.stop ? t('wanted.stop').split('—')[0] : W.state === 'chase' ? t('hud.chase') : t('hud.search') + ' ' + Math.round(W.evadeProgress() * 100) + '%';
    }
    // vitals ring
    const hp = clamp(c.health / c.maxHealth, 0, 1), ar = clamp(c.armor / 100, 0, 1);
    const ringKey = (hp * 100 | 0) + ':' + (ar * 100 | 0);
    if (ringKey !== this._ring) {
      this._ring = ringKey;
      const arc = (frac, r, a0, a1, color, w) => {
        const a = a0 + (a1 - a0) * frac, x0 = 104 + r * Math.cos(a0), y0 = 104 + r * Math.sin(a0), x1 = 104 + r * Math.cos(a), y1 = 104 + r * Math.sin(a);
        return `<path d="M${x0} ${y0} A${r} ${r} 0 ${a - a0 > Math.PI ? 1 : 0} 1 ${x1} ${y1}" stroke="${color}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;
      };
      const base = (r, a0, a1) => arc(1, r, a0, a1, 'rgba(244,239,230,.18)', 5);
      this.el.vitals.innerHTML = base(101, Math.PI * 0.62, Math.PI * 1.38) + arc(hp, 101, Math.PI * 0.62, Math.PI * 1.38, hp < 0.3 ? 'var(--bad)' : 'var(--ok)', 5)
        + base(101, -Math.PI * 0.38, Math.PI * 0.38) + (ar > 0 ? arc(ar, 101, Math.PI * 0.38, -Math.PI * 0.38, 'var(--sky)', 5).replace('0 1 ', '0 0 ') : '');
    }
    document.getElementById('hurt').style.boxShadow = `inset 0 0 ${120 + (1 - hp) * 120}px rgba(200,20,20,${hp < 0.35 ? (0.35 - hp) * 1.6 : 0})`;
    // place name
    const place = g.world.placeName(c.pos.x, c.pos.z);
    const road = c.vehicle ? g.world.roads.roadNameAt(c.pos.x, c.pos.z) : '';
    const pk = place + road;
    if (pk !== this.lastPlace) { this.lastPlace = pk; this.el.place.innerHTML = `<small>${esc(road)}</small>${esc(place)}`; }
    // weapon
    const w = c.arsenal.weapon, e = c.arsenal.entry;
    const showWeapon = cfg.get('hudWeapon') && w.id !== 'wpn.unarmed' && !c.vehicle;
    this.el.weapon.classList.toggle('hidden', !showWeapon);
    if (showWeapon) {
      this.el.weapon.querySelector('.name').textContent = w.name;
      this.el.weapon.querySelector('.ammo').innerHTML = w.mode === 'throw' ? `×${e.count}` : w.magazine ? `${c.arsenal.reloadT > 0 ? '—' : e.mag}<small> / ${e.ammo}</small>` : '';
    }
    // vehicle
    const v = c.vehicle;
    this.el.veh.classList.toggle('hidden', !v);
    if (v) {
      const unit = cfg.get('speedometer');
      this.el.veh.querySelector('.vehicle-name').textContent = v.spec.name;
      this.el.veh.querySelector('.speed').innerHTML = unit === 'off' ? '' : `${Math.round(unit === 'kmh' ? Math.abs(v.speedSigned) * 3.6 : v.mph)}<small>${t(unit === 'kmh' ? 'hud.kmh' : 'hud.mph')}</small>`;
      this.el.veh.querySelector('.vhealth i').style.width = (v.health / v.maxHealth * 100) + '%';
      this.speedLimit(v, unit);
    }
    // crosshair
    const aiming = c.intent.aim || (v && c.aimBlend > 0.5);
    this.el.cross.classList.toggle('hidden', !aiming || g.uiBlock);
    // partner
    const pc = g.partner?.status?.();
    this.el.partner.classList.toggle('hidden', !pc);
    if (pc) { this.el.partner.className = 'partner' + (pc.down ? ' down' : ''); this.el.partner.innerHTML = `<b>${esc(pc.name)}</b><span class="order">${esc(pc.order)}</span>${pc.down ? `<span>${esc(t('hud.partnerDown', { name: pc.name, key: g.input.label('interact') }))}</span>` : ''}`; }
    // interaction prompt
    const it = g.interact.current;
    if (it && !g.uiBlock) {
      const label = typeof it.label === 'function' ? it.label() : it.label;
      const prog = g.interact.progress();
      const ring = it.hold ? `<svg class="ring" viewBox="0 0 26 26"><circle cx="13" cy="13" r="10" stroke="rgba(244,239,230,.25)" stroke-width="3" fill="none"/><circle cx="13" cy="13" r="10" stroke="var(--gold)" stroke-width="3" fill="none" stroke-dasharray="${62.8 * prog} 62.8" transform="rotate(-90 13 13)"/></svg>` : '';
      const html = `<kbd>${esc(g.input.label(it.key || 'interact'))}</kbd>${ring}<span>${esc(label)}</span>${it.alt ? `<span class="alt">${esc(it.alt)}</span>` : ''}`;
      if (html !== this._prompt) { this._prompt = html; this.el.prompt.innerHTML = html; }
      this.el.prompt.classList.remove('hidden');
    } else this.el.prompt.classList.add('hidden');
    this.drawMinimap();
  }
  // ------------------------------------------------------------------ minimap
  drawMinimap() {
    const g = this.g, mode = g.config.get('minimap');
    this.mm.parentElement.parentElement.classList.toggle('hidden', mode === 'off');
    if (mode === 'off') return;
    const ctx = this.mmg, S = 196, c = g.player.char, v = c.vehicle;
    const px = c.pos.x, pz = c.pos.z;
    const zoom = v ? (v.speed > 25 ? 0.62 : 0.85) : 1.25; // px per map pixel
    const camYaw = g.cameraRig.cameraYaw ?? 0;
    const rot = camYaw; // the map rotates with the camera so "up" is where you look
    ctx.save();
    ctx.clearRect(0, 0, S, S);
    ctx.beginPath(); ctx.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#16384a'; ctx.fillRect(0, 0, S, S);
    if (mode === 'map') {
      ctx.translate(S / 2, S / 2); ctx.rotate(rot); ctx.scale(zoom, zoom);
      const mx = (px - WORLD.x0) / SCALE, mz = (pz - WORLD.z0) / SCALE;
      ctx.drawImage(this.map.canvas, -mx, -mz);
      // GPS route
      if (this.route && this.route.length > 1) {
        ctx.strokeStyle = '#d6427e'; ctx.lineWidth = 3.2 / zoom; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        ctx.beginPath();
        this.route.forEach((p, i) => { const x = (p[0] - px) / SCALE, z = (p[1] - pz) / SCALE; i ? ctx.lineTo(x, z) : ctx.moveTo(x, z); });
        ctx.stroke();
      }
      // wanted search zone
      const Z = g.wanted.zone;
      if (Z && g.wanted.level) { ctx.fillStyle = g.wanted.state === 'chase' ? 'rgba(229,83,61,.22)' : 'rgba(242,193,78,.16)'; ctx.beginPath(); ctx.arc((Z.x - px) / SCALE, (Z.z - pz) / SCALE, Z.r / SCALE, 0, Math.PI * 2); ctx.fill(); }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
    // blips (screen space, clamped to the rim)
    const toScreen = (x, z) => {
      const dx = (x - px) / SCALE * zoom, dz = (z - pz) / SCALE * zoom;
      const cr = Math.cos(rot), sr = Math.sin(rot);
      return [S / 2 + dx * cr - dz * sr, S / 2 + dx * sr + dz * cr];
    };
    for (const b of this.collectBlips()) {
      let [x, y] = toScreen(b.x, b.z);
      const dx = x - S / 2, dy = y - S / 2, d = Math.hypot(dx, dy), lim = S / 2 - 9;
      if (d > lim) { if (!b.edge) continue; x = S / 2 + dx / d * lim; y = S / 2 + dy / d * lim; }
      ctx.fillStyle = b.color; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 1.5;
      if (b.shape === 'dot') { ctx.beginPath(); ctx.arc(x, y, b.r || 3, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
      else if (b.shape === 'diamond') { ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x + 6, y); ctx.lineTo(x, y + 6); ctx.lineTo(x - 6, y); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      else { ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#1b1a17'; ctx.font = '800 9px Manrope, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(b.label || '', x, y + 0.5); }
    }
    // the player arrow (always points up = camera forward, rotated by facing - camera)
    ctx.translate(S / 2, S / 2);
    const face = (v ? v.yaw : c.yaw);
    ctx.rotate(rot + Math.PI - face + Math.PI);
    ctx.fillStyle = '#f4efe6'; ctx.strokeStyle = '#1b1a17'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(6, -6); ctx.lineTo(0, -3); ctx.lineTo(-6, -6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    // compass N
    const nAng = rot - Math.PI / 2;
    ctx.fillStyle = '#f2c14e'; ctx.font = '800 11px Manrope, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('N', S / 2 + Math.cos(nAng) * (S / 2 - 10), S / 2 + Math.sin(nAng) * (S / 2 - 10));
  }
  collectBlips() {
    const g = this.g, out = [];
    for (const b of this.blips) out.push(b);
    if (g.waypoint) out.push({ x: g.waypoint.x, z: g.waypoint.z, color: '#d6427e', shape: 'diamond', edge: true });
    // Sandline: reported and live police (alerts on), shown as lettered badges
    if (g.sandline?.alerts && !g.wanted.level) for (const it of g.sandline.items()) { const K = SANDLINE_KIND[it.kind]; if (K) out.push({ x: it.x, z: it.z, color: K.color, label: K.glyph }); }
    // police
    for (const u of g.police.units) if (u.vehicle && !u.vehicle.destroyed && (g.wanted.level > 0 || u.state === 'stop')) out.push({ x: u.vehicle.pos.x, z: u.vehicle.pos.z, color: Math.sin(g.simTime * 10) > 0 ? '#e5533d' : '#5ab4e6', shape: 'dot', r: 4 });
    for (const o of g.police.officers) if (o.alive && !o.vehicle && g.wanted.level > 0) out.push({ x: o.pos.x, z: o.pos.z, color: '#5ab4e6', shape: 'dot', r: 2.5 });
    for (const a of g.hostileBlips?.() || []) out.push(a);
    for (const m of g.missions?.blips?.() || []) out.push(m);
    for (const m of g.activities?.blips?.() || []) out.push(m);
    for (const m of g.challenges?.blips?.() || []) out.push(m);
    const pc = g.partner?.char;
    if (pc && pc !== g.player.char && g.flags.get('partner_unlocked')) out.push({ x: pc.pos.x, z: pc.pos.z, color: '#4fbf7a', shape: 'dot', r: 4, edge: true });
    return out;
  }
  // speed limit sign beside the speedometer: the posted limit of the road you are on and the speed the police stop you
  // at (limit + POLICE_MARGIN_KMH, see src/world/speed_signs.js); amber over the limit, red over the police line
  speedLimit(v, unit) {
    const el = this.el.veh.querySelector('.limit'), g = this.g;
    const ground = v.kind !== 'boat' && v.kind !== 'heli' && v.kind !== 'plane';
    if (!ground) { el.classList.add('hidden'); this.limitEdge = null; return; }
    const e0 = limitEdgeFor(g.world.roads, v);
    if (e0 !== this.limitEdge) {
      const was = this.limitEdge ? speedLimitKmh(this.limitEdge) : null;
      this.limitEdge = e0;
      if (e0 && was !== null && speedLimitKmh(e0) !== was) { el.classList.remove('changed'); void el.offsetWidth; el.classList.add('changed'); }
    }
    const e = this.limitEdge;
    el.classList.toggle('hidden', !e);
    if (!e) return;
    const lim = speedLimitKmh(e), stop = lim + POLICE_MARGIN_KMH, kmh = Math.abs(v.speedSigned) * 3.6;
    const mph = unit === 'mph', show = x => mph ? Math.round(x / 1.609 / 5) * 5 : x;
    el.querySelector('b').textContent = show(lim);
    el.querySelector('.lt').innerHTML = `${t('hud.limit')}<br><span>${t('hud.policeOver', { n: show(stop), u: t(mph ? 'hud.mph' : 'hud.kmh') })}</span>`;
    el.classList.toggle('over', kmh > lim + 2 && kmh <= stop);
    el.classList.toggle('danger', kmh > stop);
  }
}
