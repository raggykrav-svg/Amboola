// The game kit's engine: what every MEGAcode game from Amboola 1.3 and 1.5 shares.
// kit.js copies this function's code into each game page as it is (with toString),
// so it must not use anything from outside itself. In the page it runs as
//   runtime(PLAN, SAFE, makeGame)
// PLAN: the build plan (game, title, player, color, theme, speed, difficulty, enemies,
// extras, lives). SAFE: fewer effects and no sound, for a rebuild after a problem.
// makeGame(K) makes the game from the kit K below and returns
//   { controls, help, reset(), update(dt), draw(ctx), idle?(dt), resize?() }.

export function runtime(PLAN, SAFE, makeGame) {
  'use strict';
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  let W = 800;
  let H = 600;

  // ---------- Randomness ----------
  function mulberry(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  let rand = mulberry(Date.now() % 100000);
  const rnd = (a, b) => a + rand() * (b - a);
  const pickOne = (list) => list[Math.floor(rand() * list.length)];
  const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  // ---------- Colors and themes ----------
  const COLORS = {
    red: '#ff3b47', blue: '#2f80ff', green: '#2fd162', yellow: '#ffd426', orange: '#ff8c1a', purple: '#9d5cff',
    pink: '#ff5fb0', white: '#f4f6ff', black: '#2a2d36', gold: '#ffc72e', silver: '#c7cfdb', cyan: '#1fd5f0',
  };
  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    const f = (v) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
    return '#' + ((1 << 24) | (f(n >> 16) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).slice(1);
  }
  const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
  const THEMES = {
    day: { sky: ['#4fb6ff', '#c4ecff'], ground: '#58c85a', ground2: '#3c9e46', dirt: '#9a6b3f', accent: '#ffd426', fx: 'clouds', far: '#8fd18a', near: '#6cbf62' },
    night: { sky: ['#060a22', '#1d2b5e'], ground: '#23493a', ground2: '#173327', dirt: '#3a2d29', accent: '#ffe27a', fx: 'night', dark: true, far: '#16235a', near: '#0f1838' },
    desert: { sky: ['#ff9f5a', '#ffe0a3'], ground: '#e9bb6c', ground2: '#cf9a4b', dirt: '#b77d3c', accent: '#fff1b8', fx: 'desert', far: '#f0b673', near: '#dc9d55' },
    snow: { sky: ['#8cb8e6', '#e8f3ff'], ground: '#f7fbff', ground2: '#cfe0f2', dirt: '#9fb4cc', accent: '#5fd0ff', fx: 'snow', far: '#c6d9ee', near: '#e3eefa' },
    city: { sky: ['#3d5f99', '#9cc0e8'], ground: '#5b616d', ground2: '#41464f', dirt: '#2f333a', accent: '#ffd426', fx: 'city', far: '#4a5f86', near: '#2f3c58' },
    neon: { sky: ['#07011c', '#2c0a52'], ground: '#140533', ground2: '#ff2bd6', dirt: '#1d0a3d', accent: '#00f0ff', fx: 'grid', dark: true, glow: true, far: '#3a0d6b', near: '#22073f' },
    forest: { sky: ['#7fcbc0', '#dff4d6'], ground: '#418c3c', ground2: '#2d6a2b', dirt: '#6b4a2e', accent: '#ffe08a', fx: 'forest', far: '#5f9e6e', near: '#2f6b3f' },
    beach: { sky: ['#43bdf5', '#fff2c2'], ground: '#f4d68a', ground2: '#e2bd68', dirt: '#c99a52', accent: '#2bc4f0', fx: 'beach', far: '#2aa7e0', near: '#59c3ef' },
    retro: { sky: ['#120a2b', '#3b1c66'], ground: '#ff5fc8', ground2: '#7d3cff', dirt: '#2a1450', accent: '#ffee33', fx: 'grid', dark: true, pixel: true, far: '#4b2384', near: '#2c1352' },
    jungle: { sky: ['#4fb37a', '#d6f5c0'], ground: '#2f7f34', ground2: '#1e5c24', dirt: '#5e4127', accent: '#ffd23f', fx: 'jungle', far: '#3f8f57', near: '#21633a' },
    lava: { sky: ['#1f0303', '#7d1708'], ground: '#3b1b13', ground2: '#ff5a1f', dirt: '#2a120c', accent: '#ffb02e', fx: 'lava', dark: true, glow: true, far: '#4a130b', near: '#2a0b06' },
    candy: { sky: ['#ff9ed6', '#fff0fa'], ground: '#ff6fc0', ground2: '#ffd0ec', dirt: '#b95ad0', accent: '#46d9ef', fx: 'candy', far: '#ffc2e6', near: '#ff9fd6' },
    space: { sky: ['#01020a', '#0c0f33'], ground: '#2b2f4a', ground2: '#1b1e33', dirt: '#141627', accent: '#7af0ff', fx: 'space', dark: true, far: '#1b2050', near: '#121638' },
    castle: { sky: ['#5f72a3', '#c7d2ec'], ground: '#6f7382', ground2: '#50535f', dirt: '#3b3d46', accent: '#ffd36b', fx: 'castle', far: '#7a86a8', near: '#555d78' },
    ocean: { sky: ['#032d5c', '#1f8fe0'], ground: '#e5c78c', ground2: '#c9a768', dirt: '#a8874e', accent: '#7ff7ff', fx: 'ocean', dark: true, far: '#0b4f8a', near: '#08406f' },
    dungeon: { sky: ['#0b0910', '#221b2b'], ground: '#3d3448', ground2: '#2b2434', dirt: '#1c1724', accent: '#ffb347', fx: 'dungeon', dark: true, far: '#1f1a27', near: '#15111b' },
    animals: { sky: ['#8ed8a0', '#f3fbe6'], accent: '#ff9d3d', fx: 'clouds' },
    food: { sky: ['#ffc27a', '#fff3dd'], accent: '#ff5f5f', fx: 'candy' },
    sports: { sky: ['#3fa34d', '#9fe39a'], accent: '#ffffff', fx: 'clouds' },
    emoji: { sky: ['#ffd84d', '#fff6cc'], accent: '#ff7a2f', fx: 'candy' },
  };
  const T = Object.assign({ ground: '#58c85a', ground2: '#3c9e46', dirt: '#9a6b3f', far: '#8fd18a', near: '#6cbf62', dark: false }, THEMES[PLAN.theme] || THEMES.day);
  T.ink = T.dark ? '#ffffff' : '#17223a';
  const SPEED = { slow: 0.75, normal: 1, fast: 1.3 }[PLAN.speed] || 1;
  const DIFF = { easy: 0.7, normal: 1, hard: 1.4 }[PLAN.difficulty] || 1;
  const has = (x) => PLAN.extras.includes(x);
  const START_LIVES = Math.max(1, Math.min(9, PLAN.lives || (has('lives') ? 3 : 1)));

  // ---------- Drawing helpers ----------
  function rr(c, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  function glow(c, color, blur) {
    if (SAFE || !T.glow) return;
    c.shadowColor = color;
    c.shadowBlur = blur;
  }
  const noGlow = (c) => { c.shadowBlur = 0; };
  function text(c, str, x, y, size, color, align = 'center') {
    c.font = `900 ${size}px ${T.pixel ? '"Courier New", monospace' : 'system-ui, -apple-system, "Segoe UI", sans-serif'}`;
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.lineWidth = Math.max(3, size / 6);
    c.strokeStyle = 'rgba(0,0,0,0.45)';
    c.strokeText(str, x, y);
    c.fillStyle = color;
    c.fillText(str, x, y);
  }

  // ---------- The backdrop: sky and the theme's world, with parallax ----------
  const R = mulberry(PLAN.title.length * 977 + 13);
  const stars = Array.from({ length: 150 }, () => ({ x: R(), y: R(), s: R() * 1.7 + 0.5, p: R() * 6.28 }));
  const flakes = Array.from({ length: SAFE ? 30 : 90 }, () => ({ x: R(), y: R(), s: R() * 2.6 + 1, v: R() * 0.6 + 0.4 }));
  const clouds = Array.from({ length: 7 }, () => ({ x: R(), y: R() * 0.35 + 0.05, s: R() * 0.6 + 0.7 }));
  let skyGrad = null;
  let skyFor = '';
  function sky(c) {
    if (skyFor !== `${W}x${H}`) {
      skyGrad = c.createLinearGradient(0, 0, 0, H);
      skyGrad.addColorStop(0, T.sky[0]);
      skyGrad.addColorStop(1, T.sky[1]);
      skyFor = `${W}x${H}`;
    }
    c.fillStyle = skyGrad;
    c.fillRect(0, 0, W, H);
  }
  function hills(c, sx, k, y0, amp, color, freq = 0.004, phase = 0) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, H);
    for (let x = 0; x <= W + 24; x += 24) {
      const wx = x + sx * k;
      c.lineTo(x, y0 - amp * (0.55 + 0.45 * Math.sin(wx * freq + phase) * Math.cos(wx * freq * 0.37 + phase * 2)));
    }
    c.lineTo(W + 24, H);
    c.closePath();
    c.fill();
  }
  // Things that repeat along the way (buildings, trees): one every `gap` pixels, scrolled by k.
  function row(c, sx, k, gap, fn) {
    const off = sx * k;
    const first = Math.floor(off / gap) - 1;
    for (let i = first; i < first + W / gap + 3; i++) fn(i * gap - off, hash(i * 7.3 + gap), i);
  }
  function cloud(c, x, y, s, color) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, 26 * s, 0, 6.29);
    c.arc(x + 30 * s, y - 12 * s, 32 * s, 0, 6.29);
    c.arc(x + 64 * s, y, 24 * s, 0, 6.29);
    c.rect(x, y, 64 * s, 22 * s);
    c.fill();
  }
  function pine(c, x, base, h, color) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(x, base - h);
    c.lineTo(x + h * 0.36, base);
    c.lineTo(x - h * 0.36, base);
    c.closePath();
    c.fill();
  }
  function starField(c, sx, maxY) {
    for (const s of stars) {
      const x = (((s.x * W - sx * 0.02 * s.s) % W) + W) % W;
      c.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(time * 1.3 + s.p));
      c.fillStyle = '#ffffff';
      c.fillRect(x, s.y * maxY, s.s, s.s);
    }
    c.globalAlpha = 1;
  }
  // side: a side view with a horizon (platformer, runner, flappy); otherwise a plain
  // backdrop for games seen from above. ground: where the horizon is.
  function backdrop(c, sx = 0, side = true, ground = H * 0.72) {
    sky(c);
    const fx = T.fx;
    if (T.dark) starField(c, sx, side ? ground : H);
    if (!side) { ambient(c, sx); return; }
    const g = ground;
    if (fx === 'clouds' || fx === 'castle') {
      c.fillStyle = 'rgba(255,240,170,0.9)';
      c.beginPath(); c.arc(W * 0.82, H * 0.16, 34, 0, 6.29); c.fill();
      for (const cl of clouds) cloud(c, ((((cl.x * (W + 300)) - sx * 0.08 * cl.s) % (W + 300)) + W + 300) % (W + 300) - 150, cl.y * H, cl.s, 'rgba(255,255,255,0.85)');
      if (fx === 'castle') {
        row(c, sx, 0.18, 260, (x, r) => {
          c.fillStyle = T.far;
          const h = 120 + r * 90;
          c.fillRect(x, g - h, 70, h);
          for (let k = 0; k < 4; k++) c.fillRect(x - 6 + k * 22, g - h - 14, 12, 14);
          c.beginPath(); c.moveTo(x - 8, g - h - 14); c.lineTo(x + 35, g - h - 70 - r * 30); c.lineTo(x + 78, g - h - 14); c.fill();
        });
      }
      hills(c, sx, 0.15, g - 40, 90, T.far, 0.003, 1);
      hills(c, sx, 0.35, g + 10, 60, T.near, 0.005, 2);
    } else if (fx === 'night') {
      c.fillStyle = '#f4f1d0';
      c.beginPath(); c.arc(W * 0.8, H * 0.17, 30, 0, 6.29); c.fill();
      c.fillStyle = T.sky[0];
      c.beginPath(); c.arc(W * 0.8 + 12, H * 0.17 - 8, 26, 0, 6.29); c.fill();
      hills(c, sx, 0.12, g - 50, 100, T.far, 0.003, 1);
      row(c, sx, 0.3, 90, (x, r) => pine(c, x, g + 6, 60 + r * 50, T.near));
    } else if (fx === 'desert') {
      c.fillStyle = 'rgba(255,245,200,0.95)';
      c.beginPath(); c.arc(W * 0.7, g - 70, 60, 0, 6.29); c.fill();
      hills(c, sx, 0.12, g - 20, 70, T.far, 0.002, 3);
      row(c, sx, 0.3, 170, (x, r) => {
        if (r < 0.4) return;
        c.fillStyle = '#4f8a3a';
        const h = 40 + r * 40;
        rr(c, x, g - h, 12, h, 6); c.fill();
        rr(c, x - 12, g - h * 0.7, 10, h * 0.35, 5); c.fill();
        rr(c, x + 14, g - h * 0.8, 10, h * 0.3, 5); c.fill();
      });
      hills(c, sx, 0.4, g + 12, 40, T.near, 0.004, 1);
    } else if (fx === 'snow') {
      hills(c, sx, 0.12, g - 50, 110, T.far, 0.003, 1);
      row(c, sx, 0.3, 70, (x, r) => { pine(c, x, g + 4, 50 + r * 50, '#3f6b55'); pine(c, x, g - 14 - r * 22, 18 + r * 14, '#ffffff'); });
      hills(c, sx, 0.4, g + 14, 40, T.near, 0.005, 2);
    } else if (fx === 'city') {
      row(c, sx, 0.15, 70, (x, r) => { c.fillStyle = T.far; c.fillRect(x, g - 80 - r * 150, 62, 200 + r * 150); });
      row(c, sx, 0.35, 95, (x, r, i) => {
        const h = 90 + r * 170;
        c.fillStyle = T.near;
        c.fillRect(x, g - h, 80, h + 40);
        c.fillStyle = 'rgba(255,225,120,0.55)';
        for (let wy = g - h + 12; wy < g - 10; wy += 18) for (let wx = x + 8; wx < x + 72; wx += 16) if (hash(wx * 3.1 + wy + i) > 0.45) c.fillRect(wx, wy, 8, 9);
      });
    } else if (fx === 'grid') {
      const sunY = g - 60;
      const grad = c.createLinearGradient(0, sunY - 90, 0, sunY + 90);
      grad.addColorStop(0, '#ffe066'); grad.addColorStop(1, '#ff2bd6');
      c.fillStyle = grad;
      c.beginPath(); c.arc(W / 2, sunY, 90, Math.PI, 0); c.fill();
      c.fillStyle = T.sky[1];
      for (let k = 0; k < 5; k++) c.fillRect(W / 2 - 95, sunY - 40 + k * 9, 190, 2 + k);
      hills(c, sx, 0.1, g, 70, T.far, 0.006, 1);
      c.fillStyle = T.ground;
      c.fillRect(0, g, W, H - g);
      c.strokeStyle = rgba(T.accent, 0.5);
      c.lineWidth = 1;
      c.beginPath();
      for (let k = -12; k <= 12; k++) { c.moveTo(W / 2 + k * 30, g); c.lineTo(W / 2 + k * 260 - (sx * 0.5 % 260), H); }
      for (let k = 0; k < 10; k++) { const y = g + Math.pow(k / 10, 2) * (H - g) + ((time * 30) % 12) * (k / 10); c.moveTo(0, y); c.lineTo(W, y); }
      c.stroke();
    } else if (fx === 'forest') {
      hills(c, sx, 0.1, g - 50, 80, T.far, 0.003, 1);
      row(c, sx, 0.22, 46, (x, r) => pine(c, x, g - 10, 70 + r * 60, shade(T.far, -0.25)));
      row(c, sx, 0.42, 64, (x, r) => pine(c, x, g + 10, 90 + r * 70, T.near));
    } else if (fx === 'beach') {
      c.fillStyle = 'rgba(255,250,215,0.95)';
      c.beginPath(); c.arc(W * 0.25, g - 90, 46, 0, 6.29); c.fill();
      for (const cl of clouds.slice(0, 4)) cloud(c, ((((cl.x * (W + 300)) - sx * 0.05) % (W + 300)) + W + 300) % (W + 300) - 150, cl.y * H * 0.7, cl.s * 0.8, 'rgba(255,255,255,0.8)');
      c.fillStyle = T.far;
      c.fillRect(0, g - 60, W, 60);
      c.fillStyle = 'rgba(255,255,255,0.5)';
      for (let k = 0; k < 6; k++) c.fillRect(((k * 190 - sx * 0.2 + time * 20) % (W + 200) + W + 200) % (W + 200) - 100, g - 50 + k * 8, 60, 2);
      row(c, sx, 0.4, 220, (x, r) => {
        if (r < 0.35) return;
        c.strokeStyle = '#7a5230'; c.lineWidth = 8;
        c.beginPath(); c.moveTo(x, g + 10); c.quadraticCurveTo(x + 18, g - 50, x + 8, g - 110); c.stroke();
        c.fillStyle = '#2f9e4f';
        for (let k = 0; k < 5; k++) { c.beginPath(); c.ellipse(x + 8 + Math.cos(k * 1.3) * 26, g - 110 + Math.sin(k * 1.3) * 8, 32, 9, k * 1.3, 0, 6.29); c.fill(); }
      });
    } else if (fx === 'jungle') {
      hills(c, sx, 0.12, g - 60, 90, T.far, 0.004, 1);
      row(c, sx, 0.3, 80, (x, r) => {
        c.fillStyle = '#5b3d22'; c.fillRect(x + 18, g - 90 - r * 40, 10, 140);
        c.fillStyle = T.near;
        c.beginPath(); c.arc(x + 23, g - 100 - r * 40, 40 + r * 18, 0, 6.29); c.fill();
      });
      c.strokeStyle = '#2f6b2c'; c.lineWidth = 4;
      row(c, sx, 0.5, 120, (x, r) => { c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + 14, 40 + r * 60, x, 60 + r * 120); c.stroke(); });
    } else if (fx === 'lava') {
      row(c, sx, 0.12, 380, (x, r) => {
        const h = 150 + r * 120;
        c.fillStyle = T.far;
        c.beginPath(); c.moveTo(x - 160, g + 10); c.lineTo(x - 26, g - h); c.lineTo(x + 26, g - h); c.lineTo(x + 160, g + 10); c.fill();
        c.fillStyle = 'rgba(255,110,30,0.85)';
        c.beginPath(); c.moveTo(x - 26, g - h); c.lineTo(x - 12, g - h + 40); c.lineTo(x, g - h + 12); c.lineTo(x + 14, g - h + 55); c.lineTo(x + 26, g - h); c.fill();
      });
      hills(c, sx, 0.35, g + 14, 46, T.near, 0.005, 2);
    } else if (fx === 'candy') {
      hills(c, sx, 0.14, g - 30, 80, T.far, 0.004, 1);
      row(c, sx, 0.32, 150, (x, r) => {
        c.fillStyle = '#ffffff'; c.fillRect(x + 22, g - 70 - r * 40, 6, 90);
        c.fillStyle = ['#ff4f9a', '#46d9ef', '#ffd426', '#9d5cff'][Math.floor(r * 4)];
        c.beginPath(); c.arc(x + 25, g - 80 - r * 40, 22 + r * 10, 0, 6.29); c.fill();
        c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 4;
        c.beginPath(); c.arc(x + 25, g - 80 - r * 40, 11 + r * 5, 0, 5); c.stroke();
      });
      hills(c, sx, 0.4, g + 14, 40, T.near, 0.005, 2);
    } else if (fx === 'space') {
      c.fillStyle = '#c56cf0';
      c.beginPath(); c.arc(W * 0.78 - sx * 0.01, H * 0.22, 46, 0, 6.29); c.fill();
      c.strokeStyle = 'rgba(255,220,255,0.7)'; c.lineWidth = 5;
      c.beginPath(); c.ellipse(W * 0.78 - sx * 0.01, H * 0.22, 78, 16, -0.3, 0, 6.29); c.stroke();
      hills(c, sx, 0.15, g, 50, T.far, 0.006, 1);
    } else if (fx === 'ocean') {
      c.fillStyle = 'rgba(255,255,255,0.06)';
      for (let k = 0; k < 5; k++) { c.beginPath(); c.moveTo(W * (0.1 + k * 0.22) + Math.sin(time * 0.5 + k) * 30, 0); c.lineTo(W * (0.18 + k * 0.22), 0); c.lineTo(W * (0.05 + k * 0.22), g); c.lineTo(W * (-0.05 + k * 0.22), g); c.fill(); }
      row(c, sx, 0.3, 60, (x, r) => {
        c.strokeStyle = r > 0.5 ? '#1f9e6a' : '#2fbf7c'; c.lineWidth = 6;
        c.beginPath(); c.moveTo(x, g + 10);
        for (let k = 1; k <= 5; k++) c.lineTo(x + Math.sin(time * 1.5 + k + r * 6) * 8, g + 10 - k * (14 + r * 12));
        c.stroke();
      });
    } else if (fx === 'dungeon') {
      c.fillStyle = T.far;
      for (let y = 0; y < g; y += 26) for (let k = -1; k < W / 52 + 2; k++) {
        const x = k * 52 + ((y / 26) % 2) * 26 - ((sx * 0.3) % 52);
        c.fillRect(x + 2, y + 2, 48, 22);
      }
      row(c, sx, 0.3, 260, (x) => {
        const fl = 0.7 + 0.3 * Math.sin(time * 9 + x);
        const gr = c.createRadialGradient(x, g - 120, 4, x, g - 120, 90);
        gr.addColorStop(0, `rgba(255,180,80,${0.45 * fl})`); gr.addColorStop(1, 'rgba(255,180,80,0)');
        c.fillStyle = gr; c.fillRect(x - 90, g - 210, 180, 180);
        c.fillStyle = '#6b4a2e'; c.fillRect(x - 3, g - 120, 6, 22);
        c.fillStyle = '#ffb347'; c.beginPath(); c.ellipse(x, g - 126, 6, 10 * fl, 0, 0, 6.29); c.fill();
      });
    }
    ambient(c, sx);
  }
  // Weather and floating things, over the backdrop.
  function ambient(c, sx) {
    const fx = T.fx;
    if (fx === 'snow') {
      c.fillStyle = 'rgba(255,255,255,0.9)';
      for (const f of flakes) {
        const x = ((((f.x * W + Math.sin(time + f.y * 9) * 24 - sx * 0.2) % W) + W) % W);
        const y = (f.y * H + time * 50 * f.v) % H;
        c.beginPath(); c.arc(x, y, f.s, 0, 6.29); c.fill();
      }
    } else if (fx === 'ocean' || fx === 'lava' || fx === 'dungeon') {
      for (const f of flakes) {
        const x = ((((f.x * W + Math.sin(time * 0.8 + f.y * 9) * 18 - sx * 0.15) % W) + W) % W);
        const y = H - ((f.y * H + time * (fx === 'dungeon' ? 8 : 40) * f.v) % H);
        if (fx === 'ocean') { c.strokeStyle = 'rgba(200,245,255,0.5)'; c.lineWidth = 1; c.beginPath(); c.arc(x, y, f.s + 1, 0, 6.29); c.stroke(); }
        else { c.fillStyle = fx === 'lava' ? `rgba(255,${120 + Math.floor(f.v * 100)},40,${0.4 + f.v * 0.5})` : 'rgba(255,220,160,0.18)'; c.fillRect(x, y, f.s, f.s); }
      }
    } else if (fx === 'candy') {
      const cols = ['#ff4f9a', '#46d9ef', '#ffd426', '#9d5cff', '#ffffff'];
      for (let k = 0; k < flakes.length / 2; k++) {
        const f = flakes[k];
        const x = ((((f.x * W - sx * 0.2) % W) + W) % W);
        const y = (f.y * H + time * 30 * f.v) % H;
        c.save(); c.translate(x, y); c.rotate(time + k); c.fillStyle = cols[k % 5]; c.fillRect(-4, -1.5, 8, 3); c.restore();
      }
    }
  }

  // ---------- Particles, floating numbers, shaking ----------
  const parts = [];
  const pops = [];
  let shakeA = 0;
  function burst(x, y, color, n = 14, speed = 180, life = 0.7, size = 4, gravity = 260) {
    if (SAFE) n = Math.min(n, 4);
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2;
      const s = speed * (0.25 + rand() * 0.75);
      parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: life * (0.6 + rand() * 0.4), max: life, size: size * (0.6 + rand() * 0.8), color, g: gravity });
    }
    if (parts.length > 700) parts.splice(0, parts.length - 700);
  }
  function pop(x, y, str, color = '#ffffff', size = 22) { pops.push({ x, y, str, color, size, life: 0.9 }); }
  function shake(a = 8) { if (!SAFE) shakeA = Math.max(shakeA, a); }
  function updateFx(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life -= dt;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    for (let i = pops.length - 1; i >= 0; i--) {
      pops[i].life -= dt;
      pops[i].y -= 40 * dt;
      if (pops[i].life <= 0) pops.splice(i, 1);
    }
    shakeA *= Math.pow(0.02, dt);
  }
  function drawFx(c) {
    for (const p of parts) {
      c.globalAlpha = Math.max(0, Math.min(1, p.life / p.max * 1.4));
      c.fillStyle = p.color;
      c.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    c.globalAlpha = 1;
    for (const p of pops) {
      c.globalAlpha = Math.min(1, p.life * 2.5);
      text(c, p.str, p.x, p.y, p.size, p.color);
    }
    c.globalAlpha = 1;
  }

  // ---------- Sound (made on the spot, no files) ----------
  let actx = null;
  let master = null;
  let muted = SAFE;
  let hum = null;
  function unlockAudio() {
    if (SAFE) return;
    try {
      if (!actx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        actx = new AC();
        master = actx.createGain();
        master.gain.value = 0.55;
        master.connect(actx.destination);
      }
      if (actx.state === 'suspended') actx.resume().catch(() => {});
    } catch (e) { actx = null; }
  }
  const live = () => actx && !muted && actx.state === 'running';
  function tone(f1, f2, dur, type = 'square', vol = 0.12, delay = 0) {
    if (!live()) return;
    const t = actx.currentTime + delay;
    const o = actx.createOscillator();
    const g = actx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f1, t);
    if (f2 !== f1) o.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  let noiseBuf = null;
  function noise(dur, vol = 0.2, freq = 1200, delay = 0) {
    if (!live()) return;
    if (!noiseBuf) {
      noiseBuf = actx.createBuffer(1, actx.sampleRate, actx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = actx.currentTime + delay;
    const s = actx.createBufferSource();
    const f = actx.createBiquadFilter();
    const g = actx.createGain();
    s.buffer = noiseBuf;
    f.type = 'lowpass';
    f.frequency.setValueAtTime(freq, t);
    f.frequency.exponentialRampToValueAtTime(80, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t);
    s.stop(t + dur + 0.05);
  }
  const notes = (list, gap, type = 'square', vol = 0.09, len = 0.12) => list.forEach((f, i) => tone(f, f, len, type, vol, i * gap));
  const SOUNDS = {
    coin: () => notes([988, 1319], 0.07, 'square', 0.07, 0.1),
    jump: () => tone(320, 700, 0.16, 'square', 0.07),
    flap: () => tone(480, 760, 0.08, 'triangle', 0.1),
    hit: () => { noise(0.3, 0.3, 1000); tone(180, 60, 0.3, 'sawtooth', 0.1); },
    boom: () => { noise(0.6, 0.4, 700); tone(110, 35, 0.5, 'sawtooth', 0.12); },
    shoot: () => tone(900, 240, 0.08, 'square', 0.035),
    laser: () => tone(1600, 300, 0.12, 'sawtooth', 0.04),
    power: () => notes([523, 659, 784, 1047], 0.06, 'square', 0.07, 0.1),
    level: () => notes([392, 523, 659, 784, 1047], 0.09, 'triangle', 0.12, 0.16),
    over: () => notes([392, 330, 262, 196], 0.17, 'triangle', 0.13, 0.22),
    win: () => notes([523, 659, 784, 1047, 784, 1047, 1319], 0.1, 'triangle', 0.12, 0.18),
    click: () => tone(660, 660, 0.05, 'square', 0.05),
    bounce: () => tone(520, 520, 0.05, 'square', 0.06),
    eat: () => tone(520, 900, 0.09, 'square', 0.07),
    brick: () => { const f = 600 + Math.random() * 400; tone(f, f * 1.5, 0.07, 'square', 0.06); },
    nitro: () => noise(0.7, 0.14, 3000),
    flip: () => tone(700, 900, 0.05, 'triangle', 0.08),
    match: () => notes([659, 988], 0.08, 'triangle', 0.1, 0.14),
    siren: () => notes([880, 660, 880, 660], 0.18, 'sine', 0.05, 0.17),
  };
  function sfx(name) { try { SOUNDS[name] && SOUNDS[name](); } catch (e) { /* sound is a bonus */ } }
  // A steady engine sound (racing): on, and how high it sounds (0 to 1).
  function engine(on, pitch = 0) {
    try {
      if (!on || !live()) {
        if (hum) hum.g.gain.setTargetAtTime(0, actx.currentTime, 0.05);
        return;
      }
      if (!hum) {
        const o = actx.createOscillator();
        const f = actx.createBiquadFilter();
        const g = actx.createGain();
        o.type = 'sawtooth';
        f.type = 'lowpass';
        f.frequency.value = 700;
        g.gain.value = 0;
        o.connect(f); f.connect(g); g.connect(master);
        o.start();
        hum = { o, g };
      }
      hum.o.frequency.setTargetAtTime(45 + pitch * 150, actx.currentTime, 0.08);
      hum.g.gain.setTargetAtTime(0.045, actx.currentTime, 0.1);
    } catch (e) { /* sound is a bonus */ }
  }

  // ---------- Controls: keyboard, touch buttons, taps and swipes ----------
  const KEYS = {
    ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'up', w: 'up', W: 'up',
    ArrowDown: 'down', s: 'down', S: 'down', ' ': 'action', Spacebar: 'action', Enter: 'enter', b: 'bomb', B: 'bomb', x: 'bomb', X: 'bomb',
    Shift: 'boost',
  };
  const held = new Set();
  const hit = new Set();
  const press = (k) => { if (!held.has(k)) hit.add(k); held.add(k); };
  const release = (k) => held.delete(k);
  addEventListener('keydown', (e) => {
    unlockAudio();
    if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') { e.preventDefault(); togglePause(); return; }
    if (e.key === 'm' || e.key === 'M') { toggleSound(); return; }
    const k = KEYS[e.key];
    if (!k) return;
    e.preventDefault();
    if (state !== 'play') {
      if ((k === 'enter' || k === 'action') && !e.repeat) {
        if (state === 'pause') togglePause();
        else if (state === 'menu' || ((state === 'over' || state === 'won') && performance.now() - endedAt > 900)) start();
      }
      return;
    }
    press(k);
  });
  addEventListener('keyup', (e) => { const k = KEYS[e.key]; if (k) release(k); });
  const pointer = { x: 0, y: 0, down: false, moved: false, sx: 0, sy: 0 };
  let touchUi = matchMedia('(pointer: coarse)').matches;
  const local = (e) => { pointer.x = e.clientX; pointer.y = e.clientY; };
  canvas.addEventListener('pointerdown', (e) => {
    unlockAudio();
    if (e.pointerType === 'touch' && !touchUi) { touchUi = true; showPad(); }
    local(e);
    pointer.down = true;
    pointer.moved = true;
    pointer.sx = e.clientX;
    pointer.sy = e.clientY;
    if (state === 'play') { hit.add('tap'); held.add('tap'); game.tap && game.tap(pointer.x, pointer.y); }
  });
  addEventListener('pointermove', (e) => {
    local(e);
    pointer.moved = true;
    if (!pointer.down || state !== 'play') return;
    const dx = e.clientX - pointer.sx;
    const dy = e.clientY - pointer.sy;
    if (Math.hypot(dx, dy) > 30) {
      hit.add(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
      hit.add('swipe');
      pointer.sx = e.clientX;
      pointer.sy = e.clientY;
    }
  });
  const up = () => { pointer.down = false; held.delete('tap'); };
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  const LABELS = { left: '◀', right: '▶', up: '▲', down: '▼', action: '●', bomb: 'B', boost: '»' };
  function makePad() {
    const pad = $('pad');
    pad.innerHTML = '';
    for (const side of ['left', 'right']) {
      const box = document.createElement('div');
      box.className = 'pad-' + side;
      for (const item of (game.controls && game.controls[side]) || []) {
        const [name, label] = Array.isArray(item) ? item : [item, LABELS[item] || item];
        const b = document.createElement('button');
        b.className = 'pb' + (label.length > 2 ? ' word' : '');
        b.textContent = label;
        b.setAttribute('aria-label', name);
        const on = (e) => { e.preventDefault(); unlockAudio(); b.classList.add('on'); press(name); try { b.setPointerCapture(e.pointerId); } catch (err) { /* fine */ } };
        const off = (e) => { e.preventDefault(); b.classList.remove('on'); release(name); };
        b.addEventListener('pointerdown', on);
        b.addEventListener('pointerup', off);
        b.addEventListener('pointercancel', off);
        b.addEventListener('lostpointercapture', off);
        box.appendChild(b);
      }
      pad.appendChild(box);
    }
  }
  const showPad = () => $('pad').classList.toggle('show', touchUi && state === 'play');

  // ---------- Screens, the HUD and the best score ----------
  const BEST_KEY = 'amboola-kit:' + PLAN.game + ':' + PLAN.title;
  let best = 0;
  try { best = Number(localStorage.getItem(BEST_KEY)) || 0; } catch (e) { /* no saving here */ }
  const hudNow = {};
  function hud(o) {
    for (const k in o) {
      if (hudNow[k] === o[k]) continue;
      hudNow[k] = o[k];
      const el = $('h-' + k);
      if (el) { el.textContent = o[k]; el.hidden = o[k] === ''; }
    }
  }
  const hearts = () => (START_LIVES > 1 ? '♥'.repeat(Math.max(0, K.lives)) : '');
  let bannerTimer = 0;
  function banner(str, sec = 1.4) {
    const b = $('banner');
    b.textContent = str;
    b.classList.add('show');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => b.classList.remove('show'), sec * 1000);
  }
  function screen(kind) {
    const s = $('screen');
    if (!kind) { s.classList.remove('show'); return; }
    const newBest = K.score > 0 && K.score >= best;
    const set = (id, v) => { const el = $(id); el.textContent = v; el.hidden = !v; };
    if (kind === 'menu') {
      set('s-kicker', 'Amboola MEGAcode');
      set('s-title', PLAN.title);
      set('s-text', '');
      set('s-play', 'Play');
    } else if (kind === 'pause') {
      set('s-kicker', 'Paused');
      set('s-title', PLAN.title);
      set('s-text', `Score ${K.score}`);
      set('s-play', 'Continue');
    } else {
      set('s-kicker', kind === 'won' ? 'You win!' : 'Game over');
      set('s-title', `${K.score} points`);
      set('s-text', newBest ? 'New best score!' : `Best: ${best}`);
      set('s-play', 'Play again');
    }
    $('s-help').hidden = kind !== 'menu' && kind !== 'pause';
    $('s-best').textContent = kind === 'menu' && best ? `Best: ${best}` : '';
    s.classList.add('show');
  }
  function saveBest() {
    if (K.score <= best) return;
    best = K.score;
    try { localStorage.setItem(BEST_KEY, String(best)); } catch (e) { /* no saving here */ }
    hud({ best: `Best ${best}` });
  }

  // ---------- Game states ----------
  let state = 'menu';
  let endedAt = 0;
  let time = 0;
  function start() {
    if (state === 'play') return;
    if (state === 'pause') { togglePause(); return; }
    unlockAudio();
    rand = mulberry((Date.now() ^ (Math.random() * 1e9)) >>> 0);
    K.score = 0;
    K.lives = START_LIVES;
    K.level = 1;
    parts.length = 0;
    pops.length = 0;
    held.clear();
    hit.clear();
    game.reset();
    state = 'play';
    screen(null);
    showPad();
    hud({ score: '0', lives: hearts(), best: best ? `Best ${best}` : '' });
    $('b-pause').hidden = false;
    sfx('click');
  }
  function end(kind) {
    if (state !== 'play') return;
    state = kind;
    endedAt = performance.now();
    engine(false);
    saveBest();
    showPad();
    $('b-pause').hidden = true;
    sfx(kind === 'won' ? 'win' : 'over');
    if (kind === 'won') for (let k = 0; k < 6; k++) burst(W * (0.2 + k * 0.12), H * 0.4, pickOne(['#ffd426', '#ff4f9a', '#46d9ef', '#2fd162']), 20, 320, 1.6, 6);
    setTimeout(() => { if (state === kind) screen(kind); }, 900);
  }
  function togglePause() {
    if (state === 'play') { state = 'pause'; engine(false); held.clear(); screen('pause'); showPad(); }
    else if (state === 'pause') { state = 'play'; screen(null); showPad(); }
  }
  function toggleSound() {
    if (SAFE) return;
    muted = !muted;
    if (muted) engine(false);
    $('b-sound').textContent = muted ? '🔇' : '🔊';
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') togglePause(); });

  // ---------- The kit the game is made from ----------
  const K = {
    PLAN, SAFE, ctx, T, COLORS, shade, rgba, rnd, pick: pickOne, hash, has,
    rand: () => rand(),
    color: COLORS[PLAN.color] || COLORS.red,
    speed: SPEED,
    diff: DIFF,
    get W() { return W; },
    get H() { return H; },
    get time() { return time; },
    get state() { return state; },
    held: (k) => held.has(k),
    pressed(k) { if (hit.has(k)) { hit.delete(k); return true; } return false; },
    pointer,
    sfx, engine, burst, pop, shake, backdrop, sky, hills, drawFx, rr, glow, noGlow, text, banner,
    score: 0,
    lives: 1,
    level: 1,
    startLives: START_LIVES,
    get best() { return best; },
    add(n, x, y, color) {
      K.score += n;
      hud({ score: String(K.score) });
      if (x !== undefined) pop(x, y, `+${n}`, color || '#ffe27a');
    },
    // Loses a life. True when that was the last one (the game is over).
    hurt() {
      K.lives -= 1;
      hud({ lives: hearts() });
      sfx('hit');
      shake(14);
      if (K.lives <= 0) { end('over'); return true; }
      return false;
    },
    gainLife() { K.lives = Math.min(9, K.lives + 1); hud({ lives: hearts() }); },
    over: () => end('over'),
    won: () => end('won'),
    levelUp() { K.level += 1; sfx('level'); banner(`Level ${K.level}`); },
    hud,
  };

  const game = makeGame(K);

  // ---------- Size and the main loop ----------
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = Math.max(320, window.innerWidth);
    H = Math.max(320, window.innerHeight);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = !T.pixel;
    if (game.resize) game.resize();
  }
  addEventListener('resize', resize);
  resize();
  makePad();
  $('s-play').addEventListener('click', () => { unlockAudio(); start(); });
  $('b-pause').addEventListener('click', (e) => { e.stopPropagation(); togglePause(); });
  $('b-sound').addEventListener('click', (e) => { e.stopPropagation(); unlockAudio(); toggleSound(); });
  if (SAFE) $('b-sound').hidden = true;
  const help = $('s-help');
  for (const line of game.help || []) { const li = document.createElement('li'); li.textContent = line; help.appendChild(li); }
  const li = document.createElement('li');
  li.textContent = 'P: pause · M: sound';
  li.className = 'small';
  help.appendChild(li);
  screen('menu');
  if (game.idle) game.idle(0);
  let last = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = last ? Math.min(0.05, Math.max(0, (now - last) / 1000)) : 1 / 60;
    last = now;
    if (state !== 'pause') {
      time += dt;
      if (state === 'play') {
        const steps = dt > 0.021 ? 2 : 1;
        for (let i = 0; i < steps && state === 'play'; i++) game.update(dt / steps);
      } else if (game.idle) game.idle(dt);
      updateFx(dt);
    }
    hit.clear();
    ctx.save();
    if (shakeA > 0.4) ctx.translate((rand() - 0.5) * shakeA, (rand() - 0.5) * shakeA);
    game.draw(ctx);
    ctx.restore();
  }
  requestAnimationFrame(frame);
}
