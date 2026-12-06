// HUD, minimap, menus and the touch controls.
import { G, clamp } from './state.js';

let challengeList = [];
let lastToastTime = -1;
let textTimer = 0;
let mapTimer = 0;

const q = (s) => document.querySelector(s);

export function fmtMoney(n) {
  return '$' + Math.max(0, Math.round(n)).toLocaleString('en-US');
}

const handlers = {};

export function initUI(h) {
  Object.assign(handlers, h || {});
  buildStars();
  wire();
}

function buildStars() {
  const s = document.querySelector('#stars');
  if (!s) return;
  s.innerHTML = '';
  for (let i = 0; i < 5; i++) s.appendChild(document.createElement('i'));
}

function wire() {
  const $ = (s) => document.querySelector(s);
  $('#btnPlay').addEventListener('click', () => handlers.onPlay && handlers.onPlay());
  $('#btnChallenges').addEventListener('click', () => { refreshChallengeList(); openModal('#mChallenges'); });
  $('#btnSettings').addEventListener('click', () => openModal('#mSettings'));
  $('#btnControls').addEventListener('click', () => openModal('#mControls'));
  $('#btnResume').addEventListener('click', () => { closeAll(); if (handlers.onResume) handlers.onResume(); });
  $('#btnPauseControls').addEventListener('click', () => openModal('#mControls'));
  $('#btnQuitChal').addEventListener('click', () => { closeAll(); if (handlers.onQuitChallenge) handlers.onQuitChallenge(); });
  $('#btnTitle').addEventListener('click', () => { closeAll(); if (handlers.onTitle) handlers.onTitle(); });
  document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closeAll));

  const seg = (sel, fn) => {
    const root = document.querySelector(sel);
    if (!root) return;
    root.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      fn(b);
    });
  };
  seg('#segQuality', (b) => {
    G.quality = b.dataset.q;
    markSeg('#segQuality', 'data-q', G.quality);
    if (handlers.onQuality) handlers.onQuality();
  });
  seg('#segTime', (b) => {
    G.world.setTime(b.dataset.t);
    markSeg('#segTime', 'data-t', b.dataset.t);
  });
  seg('#segSound', (b) => {
    if (handlers.onSound) handlers.onSound(b.dataset.s === 'on');
    markSeg('#segSound', 'data-s', b.dataset.s);
  });
  seg('#segCrowd', (b) => {
    G.crowd = b.dataset.c;
    markSeg('#segCrowd', 'data-c', G.crowd);
  });

  if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
    G.touch = true;
    document.querySelector('#touch').classList.add('on');
    setupTouch();
  }

  markSeg('#segQuality', 'data-q', G.quality);
  markSeg('#segTime', 'data-t', G.timeName);
  markSeg('#segSound', 'data-s', G.sound ? 'on' : 'off');
  markSeg('#segCrowd', 'data-c', G.crowd);
}

function markSeg(sel, attr, val) {
  const root = document.querySelector(sel);
  if (!root) return;
  root.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.getAttribute(attr) === val));
}

export function openModal(sel) {
  document.querySelectorAll('.modal').forEach((m) => { if (m.id !== 'wasted') m.classList.add('hidden'); });
  const m = document.querySelector(sel);
  if (m) m.classList.remove('hidden');
  if (sel === '#mMap') drawBigMap();
}

export function closeAll() {
  document.querySelectorAll('.modal').forEach((m) => { if (m.id !== 'wasted') m.classList.add('hidden'); });
}

export function setChallengeList(list) {
  challengeList = list || [];
  refreshChallengeList();
}

export function refreshChallengeList() {
  const list = document.querySelector('#chalList');
  if (!list) return;
  list.innerHTML = '';
  for (const c of challengeList) {
    const done = !!(G.flags.done && G.flags.done[c.id]);
    const b = document.createElement('button');
    b.className = 'chal' + (done ? ' done' : '');
    b.innerHTML = `<span class="ico">${c.icon}</span><b>${c.name}</b><span>${c.desc}</span>`;
    b.addEventListener('click', () => {
      closeAll();
      if (handlers.onChallenge) handlers.onChallenge(c.id);
    });
    list.appendChild(b);
  }
}

export function showTitle(show) {
  const t = document.querySelector('#title');
  const hud = document.querySelector('#hud');
  if (t) t.classList.toggle('hidden', !show);
  if (hud) hud.classList.toggle('on', !show);
  const tm = document.querySelector('#titleMoney');
  if (tm) tm.textContent = money(G.money);
}

export function hideLoading() {
  const l = document.querySelector('#loading');
  if (l) l.classList.add('hidden');
}

export function togglePause(show) {
  const m = document.querySelector('#mPause');
  if (!m) return;
  m.classList.toggle('hidden', !show);
  const q = document.querySelector('#btnQuitChal');
  if (q) q.style.display = G.challenge ? '' : 'none';
}

export function money(n) {
  return '$' + Math.max(0, Math.round(n)).toLocaleString('en-US');
}

export function updateHUD(dt) {
  const P = G.player;
  if (!P) return;
  textTimer += dt;
  mapTimer += dt;

  if (textTimer > 0.1) {
    textTimer = 0;
    const stars = document.querySelector('#stars');
    if (stars) {
      for (let i = 0; i < stars.children.length; i++) stars.children[i].classList.toggle('on', i < G.wanted);
      stars.classList.toggle('flash', !!(G.flags.wantedFlash && G.time - G.flags.wantedFlash < 0.5));
    }
    setText('#place', G.interior ? G.interior.shop.name : G.world.districtAt(P.pos.x, P.pos.z));
    const mEl = document.querySelector('#money');
    if (mEl) mEl.innerHTML = `${money(G.money)} <small>CASH</small>`;
    setText('#wname', G.weapon === 'rocket' ? 'Rockets' : G.weapon === 'rifle' ? 'Rifle' : 'Pistol');
    setText('#ammo', G.weapon === 'rocket' ? String(G.ammo.rocket) : '∞');

    const obj = document.querySelector('#objective');
    if (obj) {
      if (G.objective && G.mode === 'play') { obj.innerHTML = G.objective; obj.classList.remove('hidden'); }
      else obj.classList.add('hidden');
    }
    const pr = document.querySelector('#prompt');
    if (pr) {
      if (G.prompt && G.mode === 'play' && !P.dead) { pr.innerHTML = G.prompt; pr.style.display = 'flex'; }
      else pr.style.display = 'none';
    }
    const cross = document.querySelector('#cross');
    if (cross) cross.style.display = G.mode === 'play' && !P.vehicle && !G.interior && !P.dead ? 'block' : 'none';

    const speedo = document.querySelector('#speedo');
    if (speedo) {
      if (P.vehicle) {
        speedo.style.display = 'flex';
        speedo.innerHTML = `<b>${Math.round(P.vehicle.speedKmh)}</b><small>KM/H</small>`;
        setText('#vehname', P.vehicle.name);
      } else {
        speedo.style.display = 'none';
        setText('#vehname', P.swim ? 'Swimming' : '');
      }
    }
    const hb = document.querySelector('#health i');
    if (hb) hb.style.width = `${Math.max(0, Math.min(100, P.health))}%`;

    const rob = document.querySelector('#rob');
    if (rob) {
      rob.classList.toggle('on', !!G.rob);
      if (G.rob) {
        const fill = document.querySelector('#robfill');
        if (fill) fill.style.width = `${Math.min(100, (G.rob.t / G.rob.dur) * 100)}%`;
      }
    }

    const wasted = document.querySelector('#wasted');
    if (wasted) wasted.classList.toggle('hidden', !P.dead);

    const banner = document.querySelector('#banner');
    if (banner) {
      if (G.flags.banner && G.time - G.flags.banner.t < 4.5) {
        banner.querySelector('b').textContent = G.flags.banner.title;
        banner.querySelector('span').textContent = G.flags.banner.sub || '';
        banner.classList.add('on');
      } else banner.classList.remove('on');
    }

    if (G.flags.toast && G.flags.toast.t !== lastToastTime) {
      lastToastTime = G.flags.toast.t;
      const t = document.querySelector('#toast');
      if (t) {
        const d = document.createElement('div');
        d.textContent = G.flags.toast.text;
        t.appendChild(d);
        setTimeout(() => d.remove(), 3200);
      }
    }

    const hurt = document.querySelector('#hurt');
    if (hurt) hurt.classList.toggle('on', G.hurt > 0.25);
  }

  if (mapTimer > 0.08) {
    mapTimer = 0;
    drawMinimap();
  }
}

function setText(sel, text) {
  const el = document.querySelector(sel);
  if (el && el.textContent !== text) el.textContent = text;
}

function drawMinimap() {
  const c = document.querySelector('#minimap');
  if (!c || !G.player || !G.world) return;
  const ctx = c.getContext('2d');
  const W = c.width;
  const H = c.height;
  const cx = W / 2;
  const cy = H / 2;
  const P = G.player;
  const R = 210;
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, W / 2 - 2, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#0a1a1f';
  ctx.fillRect(0, 0, W, H);
  const map = G.world.map;
  if (map) {
    const sx = map.X(P.pos.x - R);
    const sy = map.Z(P.pos.z - R);
    const sw = map.X(P.pos.x + R) - sx;
    const sh = map.Z(P.pos.z + R) - sy;
    if (sw > 0 && sh > 0) {
      try { ctx.drawImage(map.canvas, sx, sy, sw, sh, 0, 0, W, H); } catch (e) { /* not ready */ }
    }
  }
  const k = (W / 2) / R;
  for (const v of G.vehicles) {
    if (v.kind === 'cargo') continue;
    const dx = v.pos.x - P.pos.x;
    const dz = v.pos.z - P.pos.z;
    if (Math.hypot(dx, dz) > R) continue;
    ctx.fillStyle = v === P.vehicle ? '#ffd27a' : v.police ? '#ff4a3d' : 'rgba(247,240,226,.85)';
    ctx.beginPath();
    ctx.arc(cx + dx * k, cy + dz * k, v.police ? 3.2 : 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of G.world.shops) {
    const dx = s.x - P.pos.x;
    const dz = s.z - P.pos.z;
    if (Math.hypot(dx, dz) > R) continue;
    ctx.fillStyle = '#f2b544';
    ctx.fillRect(cx + dx * k - 2, cy + dz * k - 2, 4, 4);
  }
  for (const m of G.markers) {
    const dx = m.position.x - P.pos.x;
    const dz = m.position.z - P.pos.z;
    if (Math.hypot(dx, dz) > R) continue;
    ctx.fillStyle = '#4fd1c5';
    ctx.beginPath();
    ctx.arc(cx + dx * k, cy + dz * k, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.PI - P.camYaw);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(5.5, 6);
  ctx.lineTo(0, 3);
  ctx.lineTo(-5.5, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore();
  ctx.strokeStyle = 'rgba(247,240,226,.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, W / 2 - 1, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(247,240,226,.8)';
  ctx.font = 'bold 11px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', cx, 14);
}

function drawBigMap() {
  const c = document.querySelector('#bigmap');
  if (!c || !G.world || !G.world.map) return;
  const ctx = c.getContext('2d');
  const map = G.world.map;
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.drawImage(map.canvas, 0, 0, c.width, c.height);
  const toX = (wx) => (wx + 2600) / 5800 * c.width;
  const toZ = (wz) => (wz + 900) / 2500 * c.height;
  for (const s of G.world.shops) {
    ctx.fillStyle = '#f2b544';
    ctx.beginPath();
    ctx.arc(toX(s.x), toZ(s.z), 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.font = '12px Inter, sans-serif';
  for (const l of G.world.landmarks) {
    ctx.fillStyle = 'rgba(247,240,226,.9)';
    ctx.beginPath();
    ctx.arc(toX(l.x), toZ(l.z), 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(247,240,226,.75)';
    ctx.fillText(l.name, toX(l.x) + 6, toZ(l.z) - 6);
  }
  const P = G.player;
  if (P) {
    ctx.fillStyle = '#ff5a3c';
    ctx.beginPath();
    ctx.arc(toX(P.pos.x), toZ(P.pos.z), 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function setupTouch() {
  const stick = document.querySelector('#stick');
  const knob = stick.querySelector('i');
  let id = null;
  const setVec = (dx, dy) => {
    G.touchMove = { x: dx, y: dy };
    knob.style.transform = `translate(${dx * 34}px, ${dy * 34}px)`;
  };
  const handle = (t) => {
    const r = stick.getBoundingClientRect();
    setVec(clamp((t.clientX - r.left - r.width / 2) / (r.width / 2), -1, 1), clamp((t.clientY - r.top - r.height / 2) / (r.height / 2), -1, 1));
  };
  stick.addEventListener('touchstart', (e) => {
    const t = e.changedTouches[0];
    id = t.identifier;
    handle(t);
  }, { passive: true });
  stick.addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) if (t.identifier === id) handle(t);
  }, { passive: true });
  const stop = () => { id = null; setVec(0, 0); };
  stick.addEventListener('touchend', stop);
  stick.addEventListener('touchcancel', stop);

  document.querySelectorAll('#tbtns button').forEach((b) => {
    b.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const k = b.dataset.k;
      if (k === 'shoot') { if (handlers.onShoot) handlers.onShoot(); }
      else if (k === 'Space') G.keys.Space = true;
      else if (handlers.onAction) handlers.onAction(k);
    }, { passive: false });
    b.addEventListener('touchend', () => { G.keys.Space = false; });
  });
}
