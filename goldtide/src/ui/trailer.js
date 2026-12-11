// Challenge trailers (data/activities/trailers_data.js): a 17-20 s cinematic of the challenge's real places. The
// camera flies scripted shots (orbits, slides, and a ride behind a red-and-black AMBOOLA) while traffic and people
// are started around each shot; letterbox bars, captions and a title card with the reward sit on top, and a
// synthesized score (src/audio/trailer_music.js) builds to the title. Every visual is a function of trailer time, so
// a trailer stepped frame by frame (the run skill's recorder) looks exactly like one played live.
// Plays the first time a challenge is tracked, and from the Challenges app (Trailer button). Space skips.
import { TRAILERS } from '../../data/activities/trailers_data.js';
import { CHALLENGES, ITEM_NAMES } from '../../data/activities/challenges_data.js';
import { DUBAI_LANDMARKS } from '../../data/world/dubai_data.js';
import { scoreTrailer } from '../audio/trailer_music.js';
import { fmtMoney } from '../core/math.js';

const BY_ID = Object.fromEntries(CHALLENGES.map(c => [c.id, c]));
const LM = Object.fromEntries(DUBAI_LANDMARKS.map(l => [l.id, l]));
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const D2R = Math.PI / 180;
const ease = u => u * u * (3 - 2 * u);
const ramp = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const LEAD = 0.6; // black at the start, before the first shot fades in

export class Trailer {
  constructor(game) { this.g = game; this.cur = null; this.rec = false; this.seenBy = null; }
  get active() { return !!this.cur; }
  // the timeline: cut times, when the title lands, total length
  plan(id) {
    const T = TRAILERS[id]; if (!T) return null;
    const cuts = []; let t = LEAD, titleAt = 0;
    T.shots.forEach((s, i) => { if (i) cuts.push(t); if (s.title) titleAt = t + 0.35; t += s.dur; });
    return { id, dur: t + 0.2, cuts, titleAt: titleAt || t - 3, mood: T.mood, seed: CHALLENGES.findIndex(c => c.id === id) * 977 + 13 };
  }
  // why a trailer cannot start right now ('' when it can)
  blocked(auto) {
    const g = this.g, c = g.player.char;
    if (g.missions?.active) return 'Finish the current mission first.';
    if ((g.wanted?.level || 0) > 0) return 'Lose the police first.';
    if (auto && (g.config.get('skipCinematics') || (c.vehicle && c.vehicle.speed > 2))) return 'busy';
    return '';
  }
  play(id, onEnd) {
    const g = this.g, T = TRAILERS[id], ch = BY_ID[id];
    if (!T || !ch) return false;
    if (this.cur) this.finish(true);
    g.phone?.close?.();
    const plan = this.plan(id);
    const el = document.createElement('div'); el.id = 'trailer';
    const R = ch.reward;
    el.innerHTML = `<div class="tr-black"></div><div class="tr-bar top"></div><div class="tr-bar bot"></div>
      <div class="tr-cap"><span class="n">#${ch.n}</span><span class="t"></span></div>
      <div class="tr-title"><div class="eyebrow">Challenge #${ch.n} · ${esc(ch.place)}</div><div class="name">${esc(ch.name.replace(/^City Story: /, ''))}</div>
        <div class="tag">${esc(T.tagline)}</div><div class="rw">${fmtMoney(R.cash)} · ${R.xp.toLocaleString()} XP · ${R.items.map(i => esc(ITEM_NAMES[i] || i)).join(' · ')}</div>
        <div class="how">GOLD TIDE · Challenges app</div></div>
      ${this.rec ? '' : '<div class="tr-skip"><kbd>Space</kbd> skip</div>'}`;
    document.body.appendChild(el); document.body.classList.add('trailer-on');
    el.addEventListener('click', () => this.finish());
    const cur = this.cur = { id, T, plan, t: 0, idx: -1, el, onEnd, props: new Map(), stunts: [], hero: null, shot: null,
      saved: { hours: g.time.hours, cutscene: g.cutscene } };
    cur.cap = el.querySelector('.tr-cap'); cur.capT = el.querySelector('.tr-cap .t'); cur.title = el.querySelector('.tr-title');
    cur.black = el.querySelector('.tr-black'); cur.bars = el.querySelectorAll('.tr-bar');
    if (T.hour != null) g.time.hours = T.hour;
    g.cutscene = true;
    const A = g.audio;
    if (A?.ctx && !this.rec) {
      const out = A.ctx.createGain(); out.gain.value = Math.min(1, g.config.get('volMusic') * 1.1); out.connect(A.master);
      scoreTrailer(A.ctx, out, A.ctx.currentTime + 0.05, plan); cur.music = out;
    }
    this.paint();
    return true;
  }
  finish(silent) {
    const g = this.g, c = this.cur; if (!c) return;
    this.cur = null;
    for (const v of c.props.values()) if (!v.removed) g.vehicles.remove(v);
    for (const v of c.stunts) if (!v.removed) g.vehicles.remove(v);
    if (c.hero && !c.hero.removed) g.traffic.despawn(c.hero);
    g.trailerFocus = null;
    g.time.hours = c.saved.hours; g.cutscene = c.saved.cutscene;
    g.cameraRig.setShot(null);
    if (c.music) { const m = c.music, t = g.audio.ctx.currentTime; m.gain.cancelScheduledValues(t); m.gain.setTargetAtTime(0, t, 0.12); setTimeout(() => m.disconnect(), 1500); }
    c.el.remove(); document.body.classList.remove('trailer-on');
    if (!silent) c.onEnd?.();
  }
  // ------------------------------------------------------------------ targets and set pieces
  target(at) {
    const g = this.g, W = g.world, C = g.challenges;
    let x, z, y = null, yaw = null;
    if (at.ch) { const p = C.at(at.ch); x = p.x; z = p.z; y = p.y > W.waterLevel() ? p.y : null; }
    else if (at.lm) { const l = LM[at.lm]; x = l.x; z = l.z; }
    else if (at.ramp != null) { const r = g.activities.ramps[at.ramp % g.activities.ramps.length]; x = r.x; z = r.z; y = r.ground; }
    else if (at.light != null) { const L = C.lights[at.light % C.lights.length]; x = L.x; z = L.z; y = L.y; }
    else if (at.poster != null) { const p = C.posters[at.poster % C.posters.length]; x = p.x; z = p.z; y = p.y; yaw = p.yaw; }
    else if (at.poi) { const p = W.pois.find(q => q.id === at.poi); x = p.x; z = p.z; }
    else { [x, z] = at.xz; }
    // a place out on the water (a fishing spot past the quay) is framed from the quay itself
    if ((at.ch || at.poi) && W.standAt(x, z).wet) { const q = W.quay(x, z); x = q.x; z = q.z; y = null; }
    if (y == null) y = W.standAt(x, z).y;
    return { x, y: Math.max(y, W.waterLevel()), z, yaw };
  }
  enterShot(i) {
    const g = this.g, c = this.cur, s = c.T.shots[i], T = this.target(s.at);
    c.idx = i; c.shot = { s, T, t0: c.plan.dur, start: this.shotStart(i) };
    Object.assign(c.shot, this.fitShot(c));
    g.trailerFocus = T;
    // traffic and people around the shot (the city only simulates around one focus at a time)
    for (let k = 0; k < (s.cars || 0); k++) g.traffic.trySpawn(T, 170, 25);
    for (let k = 0; k < 10; k++) g.peds.spawn(T);
    if (s.veh) {
      const [spec, paint, dx, dz, yaw] = s.veh;
      let x = T.x + (+dx || 0), z = T.z + (+dz || 0);
      if (dx === 'sea') { const w = g.world.nearestCell(T.x, T.z, true, 300, k => g.world.terrain.dLand[k] > 6); if (w) { x = w.x; z = w.z; } } // a boat on the nearest open water
      const key = `${spec}@${Math.round(x)},${Math.round(z)}`;
      if (!c.props.has(key)) c.props.set(key, g.vehicles.spawn(spec, x, z, yaw * D2R, { parked: true, paint, y: spec.startsWith('veh.boat') ? undefined : g.world.groundAt(x, z, T.y + 3).y }));
    }
    if (s.hero) {
      if (c.hero && !c.hero.removed) g.traffic.despawn(c.hero);
      c.hero = null;
      for (let k = 0; k < 12 && !c.hero; k++) {
        const v = g.traffic.trySpawn(T, k < 3 ? 60 : k < 6 ? 160 : 400, 0);
        if (v && v.kind !== 'car') { g.traffic.despawn(v); continue; } // the hero is a car, never a bike
        if (v) { v.setPaint('#b3121b'); c.hero = v; }
      }
    }
    if (s.stunt != null) {
      for (const v of c.stunts) if (!v.removed) g.vehicles.remove(v); // clear the landing zone of the last jump
      c.stunts = [];
      const r = g.activities.ramps[s.stunt % g.activities.ramps.length];
      const dx = r.end[0] - r.x, dz = r.end[1] - r.z, L = Math.hypot(dx, dz) || 1, fx = dx / L, fz = dz / L, back = 44, v0 = 27;
      const x = r.x - fx * back, z = r.z - fz * back;
      const v = g.vehicles.spawn('veh.amboola.monarch', x, z, Math.atan2(fx, fz), { paint: '#b3121b', y: g.world.groundAt(x, z, r.ground + 3).y });
      v.vel.set(fx * v0, 0, fz * v0); c.stunts.push(v);
    }
  }
  shotStart(i) { let t = LEAD; for (let k = 0; k < i; k++) t += this.cur.T.shots[k].dur; return t; }
  // ------------------------------------------------------------------ per tick
  update(dt) {
    const c = this.cur; if (!c) return;
    const I = this.g.input;
    if (!this.rec && (I.pressed('skip') || I.pressed('interact'))) { I.consume('skip'); I.consume('interact'); return this.finish(); }
    c.t += dt;
    for (const v of c.stunts) if (!v.removed) v.ctl.throttle = v.speed < 26 && c.t - c.shot.start < 1.8 ? 0.7 : 0; // hold its speed into the ramp, then let it fly
    if (c.t >= c.plan.dur) return this.finish();
    let i = 0; while (i < c.T.shots.length - 1 && c.t >= this.shotStart(i + 1)) i++;
    if (i !== c.idx) this.enterShot(i);
  }
  // camera position and aim for a shot at eased progress u (before the ground and line-of-sight corrections)
  pose(c, u) {
    const { s, T } = c.shot;
    let px, py, pz, lx = T.x, ly = T.y + (s.look ?? 2), lz = T.z;
    if (s.orbit) {
      const [r, h, a0, a1] = s.orbit, a = (a0 + (a1 - a0) * u) * D2R;
      px = T.x + Math.cos(a) * r; py = T.y + h; pz = T.z + Math.sin(a) * r;
    } else if (s.follow && c.hero && !c.hero.removed) {
      const v = c.hero, [back, up, side] = s.follow, fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
      px = v.pos.x - fx * back + fz * side; py = v.pos.y + up; pz = v.pos.z - fz * back - fx * side;
      lx = v.pos.x + fx * 10; ly = v.pos.y + 1; lz = v.pos.z + fz * 10;
    } else {
      const [a, b] = s.move || [[-30, 12, 30], [-20, 8, 20]];
      px = T.x + a[0] + (b[0] - a[0]) * u; py = T.y + a[1] + (b[1] - a[1]) * u; pz = T.z + a[2] + (b[2] - a[2]) * u;
    }
    // a stunt shot keeps the jumping car in frame (aim between the car and the ramp)
    const sv = s.stunt != null && c.stunts[c.stunts.length - 1];
    if (sv && !sv.removed) { lx = sv.pos.x * 0.75 + T.x * 0.25; ly = sv.pos.y * 0.75 + (T.y + (s.look ?? 2)) * 0.25 + 0.8; lz = sv.pos.z * 0.75 + T.z * 0.25; }
    const r = c.shot.rot || 0;
    if (r && !s.follow) { const dx = px - T.x, dz = pz - T.z, cs = Math.cos(r), sn = Math.sin(r); px = T.x + dx * cs - dz * sn; pz = T.z + dx * sn + dz * cs; }
    return { px, py, pz, lx, ly, lz };
  }
  // Fit a shot to the place: a close shot whose subject is hidden behind a building swings around it (the whole
  // camera move rotated about the subject) to the nearest clear side; a 'seaward' shot prefers a side out over the
  // water looking back at the shore. Only when no side is clear does it crane up. Constant for the shot, so the move
  // stays smooth.
  fitShot(c) {
    const s = c.shot.s, T = c.shot.T, W = this.g.world;
    if (s.follow) return { rot: 0, lift: 0 };
    const blocked = (p, L) => {
      const dx = p.lx - p.px, dz = p.lz - p.pz, d = Math.hypot(dx, dz);
      if (d > 220) return false; // wide shots look over the skyline on purpose
      const y0 = Math.max(p.py + L, W.groundAt(p.px, p.pz, 1e9).y + 1.6), n = Math.ceil(d / 3);
      for (let k = 1; k < n; k++) {
        const f = k / n; if (d * (1 - f) < 6) break; // the subject's own doorstep
        const y = y0 + (p.ly - y0) * f, x = p.px + dx * f, z = p.pz + dz * f;
        if (W.groundAt(x, z, 1e9).y > y + 0.5) return true;
      }
      return false;
    };
    // a poster is shot face on (either face of the board, whichever is clear)
    const US = [0, 0.5, 1], rots = T.yaw != null ? [-T.yaw, Math.PI - T.yaw] : [0, 45, -45, 90, -90, 135, -135, 180].map(r => r * D2R);
    let best = null;
    for (const r of rots) {
      c.shot.rot = r;
      let score = 0;
      for (const u of US) if (!blocked(this.pose(c, u), 0)) score += 2;
      if (s.seaward) {
        const p = this.pose(c, 0.5), dx = p.px - T.x, dz = p.pz - T.z, d = Math.hypot(dx, dz) || 1;
        if (W.standAt(p.px, p.pz).wet) score += 2;
        if (!W.standAt(T.x - dx / d * 60, T.z - dz / d * 60).wet) score += 2; // land behind the subject
      }
      if (!best || score > best.score) best = { score, rot: r };
    }
    c.shot.rot = best.rot;
    let lift = 0;
    for (const u of US) { const p = this.pose(c, u); while (lift < 60 && blocked(p, lift)) lift += 6; }
    return { rot: best.rot, lift };
  }
  // camera and overlay, every frame after the simulation
  frame() {
    const c = this.cur; if (!c) return;
    if (c.idx < 0) this.enterShot(0);
    const g = this.g, W = g.world, { s, T, start } = c.shot, cam = g.camera;
    const u = ease(Math.max(0, Math.min(1, (c.t - start) / s.dur)));
    let { px, py, pz, lx, ly, lz } = this.pose(c, u);
    py += c.shot.lift || 0;
    // never inside a building, under the ground or under water
    py = Math.max(py, W.groundAt(px, pz, 1e9).y + 1.6, W.waterLevel() + 1);
    cam.position.set(px, py, pz); cam.lookAt(lx, ly, lz);
    const fov = s.fov || 50; if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    g.cameraRig.pos?.copy?.(cam.position);
    W.terrainR?.warm?.(px, pz);
    this.paint();
  }
  // overlay opacities from trailer time
  paint() {
    const c = this.cur; if (!c) return;
    const t = c.t, P = c.plan, sh = c.shot;
    c.black.style.opacity = String(Math.max(1 - ramp(t, LEAD - 0.1, LEAD + 0.5), ramp(t, P.dur - 0.7, P.dur - 0.1)));
    const bar = (ramp(t, 0, 0.7) - ramp(t, P.dur - 0.6, P.dur)) * 11;
    for (const b of c.bars) b.style.height = bar.toFixed(2) + 'vh';
    let capA = 0;
    if (sh && sh.s.text && !sh.s.title) {
      const lt = t - sh.start; capA = ramp(lt, 0.25, 0.6) * (1 - ramp(lt, sh.s.dur - 0.45, sh.s.dur - 0.15));
      if (c.capT.textContent !== sh.s.text) c.capT.textContent = sh.s.text;
    }
    c.cap.style.opacity = capA.toFixed(3); c.cap.style.transform = `translateY(${((1 - capA) * 10).toFixed(1)}px)`;
    const ta = ramp(t, P.titleAt, P.titleAt + 0.45) * (1 - ramp(t, P.dur - 0.8, P.dur - 0.2));
    c.title.style.opacity = ta.toFixed(3); c.title.style.transform = `translate(-50%, -50%) scale(${(1.08 - 0.08 * ramp(t, P.titleAt, P.titleAt + 0.6)).toFixed(4)})`;
  }
}
