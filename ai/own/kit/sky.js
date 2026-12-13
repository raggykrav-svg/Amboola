// The kit's flying games: a space shooter and a flying game (tap to fly through
// gaps). Copied into the game page as they are, so they use only K and the kit's
// draw functions.

export function shooter(K) {
  const theme = K.PLAN.theme;
  const LEVELS = K.has('levels') ? 3 : 0;
  const ALIEN_COLORS = ['#2fd162', '#ff5fb0', '#ffd426', '#22d3ee', '#ff8c1a', '#9d5cff'];
  const BOSS_COLORS = ['#ff3b47', '#9d5cff', '#ff8c1a', '#2fd162'];
  const POOL = [];
  if (K.has('powerups')) POOL.push('rapid', 'multi');
  if (K.has('shield') || K.has('powerups')) POOL.push('shield');
  if (K.has('lasers')) POOL.push('laser', 'laser');
  if (K.has('bombs')) POOL.push('bomb');
  if (K.startLives > 1) POOL.push('life');
  const bg = Array.from({ length: 120 }, () => ({ x: K.rand(), y: K.rand(), z: 0.25 + K.rand() * 0.75, p: K.rand() * 6.28 }));
  let S = 44;
  let ship = null;
  let bullets = [];
  let shots = [];
  let aliens = [];
  let items = [];
  let boss = null;
  let wave = 0;
  let pending = 0;
  let fireT = 0;
  let fireN = 0;
  let rapid = 0;
  let multi = 0;
  let laser = 0;
  let laserSound = 0;
  let shield = false;
  let bombs = 0;
  let flash = 0;
  let scroll = 0;
  let diveT = 0;
  let formCols = 6;

  function layout() { S = Math.max(34, Math.min(60, Math.min(K.W, K.H) / 12)); }
  function reset() {
    layout();
    ship = { x: K.W / 2, y: K.H - S * 1.6, inv: 0 };
    bullets = [];
    shots = [];
    aliens = [];
    items = [];
    boss = null;
    wave = 0;
    pending = 0.7;
    fireT = 0;
    rapid = 0;
    multi = 0;
    laser = 0;
    shield = K.has('shield');
    bombs = K.has('bombs') ? 2 : 0;
    flash = 0;
    diveT = 2.5;
  }
  function slotPos(a) {
    const gap = Math.min(S * 1.35, (K.W - S * 2) / formCols);
    const room = Math.max(0, (K.W - gap * formCols) / 2 - S * 0.5);
    const sway = Math.sin(K.time * 0.7) * Math.min(K.W * 0.12, room);
    return { x: K.W / 2 + sway + a.slot[0] * gap, y: K.H * 0.08 + S * 0.8 + a.slot[1] * S * 1.05 + Math.sin(K.time * 2 + a.slot[0]) * 4 };
  }
  function startWave() {
    wave += 1;
    shots = [];
    if (LEVELS && Math.ceil(wave / 3) > K.level) K.levelUp();
    if (K.has('boss') && wave % 3 === 0) {
      const hp = Math.round((50 + wave * 12) * (0.7 + 0.3 * K.diff));
      const n = Math.floor(wave / 3);
      boss = { x: K.W / 2, y: -S * 3, hp, max: hp, t: 0, fire: 1.5, kind: n % 4, color: BOSS_COLORS[n % BOSS_COLORS.length], hitT: 0 };
      K.banner('Boss!', 1.8);
      K.sfx('siren');
      return;
    }
    const n = Math.max(4, Math.min(36, Math.round(K.PLAN.enemies * (0.75 + 0.25 * wave) * (0.75 + 0.25 * K.diff))));
    formCols = Math.max(3, Math.min(Math.floor((K.W - S * 2) / (S * 1.1)), Math.ceil(Math.sqrt(n * 2.2))));
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / formCols);
      const inRow = Math.min(formCols, n - r * formCols);
      aliens.push({
        slot: [(i % formCols) - (inRow - 1) / 2, r],
        x: K.rand() < 0.5 ? -S : K.W + S,
        y: K.H * (0.05 + K.rand() * 0.3),
        kind: (r + wave) % 4,
        color: ALIEN_COLORS[(r + wave) % ALIEN_COLORS.length],
        hp: r === 0 && wave >= 3 ? 2 : 1,
        state: 'enter',
        delay: i * 0.06,
        fire: 1.5 + K.rand() * 4,
        vx: 0,
        vy: 0,
        t: 0,
        hit: 0,
      });
    }
    K.banner(LEVELS ? `Level ${K.level} · Wave ${((wave - 1) % 3) + 1}` : `Wave ${wave}`);
  }
  function shoot(x, y, aimed, speed = 1) {
    if (shots.length > 8 + wave * 2) return;
    const v = K.H * 0.4 * (0.85 + 0.15 * K.diff) * speed;
    let vx = 0;
    let vy = v;
    if (aimed) {
      const d = Math.hypot(ship.x - x, ship.y - y) || 1;
      vx = ((ship.x - x) / d) * v;
      vy = Math.max(v * 0.4, ((ship.y - y) / d) * v);
    }
    shots.push({ x, y, vx, vy, r: 5 });
  }
  function hitAlien(a, dmg) {
    if (a.dead) return;
    a.hp -= dmg;
    a.hit = 0.08;
    if (a.hp > 0) return;
    a.dead = true;
    K.add((a.kind + 1) * 10 * (a.state === 'dive' ? 2 : 1), a.x, a.y - S * 0.4);
    K.burst(a.x, a.y, a.color, 16, 220, 0.6, 5, 0);
    K.sfx('brick');
    if (POOL.length && K.rand() < 0.1) items.push({ x: a.x, y: a.y, kind: POOL[Math.floor(K.rand() * POOL.length)] });
  }
  function hitBoss(dmg) {
    if (!boss) return;
    boss.hp -= dmg;
    boss.hitT = 0.06;
    if (boss.hp > 0) return;
    K.add(500 * Math.max(1, Math.floor(wave / 3)), boss.x, boss.y - S * 2, '#ff5fb0');
    for (let k = 0; k < 5; k++) K.burst(boss.x + (K.rand() - 0.5) * S * 3, boss.y + (K.rand() - 0.5) * S * 2, k % 2 ? boss.color : '#ffd426', 24, 380, 1.1, 6, 0);
    K.shake(22);
    K.sfx('boom');
    K.banner('Boss beaten!');
    if (POOL.length) items.push({ x: boss.x, y: boss.y, kind: POOL[Math.floor(K.rand() * POOL.length)] });
    boss = null;
    shots = [];
  }
  function playerHit() {
    if (ship.inv > 0) return;
    if (shield) {
      shield = false;
      ship.inv = 1;
      K.sfx('bounce');
      K.burst(ship.x, ship.y, '#7fd0ff', 18, 240, 0.6, 4, 0);
      return;
    }
    K.burst(ship.x, ship.y, K.color, 26, 300, 0.9, 5, 0);
    K.sfx('boom');
    if (K.hurt()) return;
    ship.inv = 2.2;
    rapid = 0;
    multi = 0;
    laser = 0;
  }
  function update(dt) {
    layout();
    scroll += dt * K.H * 0.12 * K.speed;
    // Moving: keys, or drag with a finger or the mouse (the ship stays above the finger).
    const sp = Math.max(K.W, K.H) * 0.55 * Math.sqrt(K.speed);
    ship.x += ((K.held('right') ? 1 : 0) - (K.held('left') ? 1 : 0)) * sp * dt;
    ship.y += ((K.held('down') ? 1 : 0) - (K.held('up') ? 1 : 0)) * sp * dt;
    if (K.pointer.down) {
      const k = Math.min(1, dt * 16);
      ship.x += (K.pointer.x - ship.x) * k;
      ship.y += (K.pointer.y - S * 1.3 - ship.y) * k;
    }
    ship.x = Math.max(S * 0.6, Math.min(K.W - S * 0.6, ship.x));
    ship.y = Math.max(K.H * 0.35, Math.min(K.H - S * 0.8, ship.y));
    ship.inv = Math.max(0, ship.inv - dt);
    rapid = Math.max(0, rapid - dt);
    multi = Math.max(0, multi - dt);
    laser = Math.max(0, laser - dt);
    flash = Math.max(0, flash - dt);
    // Firing by itself.
    if (laser > 0) {
      for (const a of aliens) if (Math.abs(a.x - ship.x) < S * 0.5 && a.y < ship.y) hitAlien(a, dt * 9);
      if (boss && Math.abs(boss.x - ship.x) < S * 1.3) hitBoss(dt * 22);
      laserSound -= dt;
      if (laserSound <= 0) { laserSound = 0.3; K.sfx('laser'); }
    } else {
      fireT -= dt;
      if (fireT <= 0) {
        fireT = rapid > 0 ? 0.1 : 0.19;
        const vy = -K.H * 1.3;
        bullets.push({ x: ship.x, y: ship.y - S * 0.5, vx: 0, vy });
        if (multi > 0) {
          bullets.push({ x: ship.x - S * 0.3, y: ship.y - S * 0.2, vx: -K.H * 0.22, vy });
          bullets.push({ x: ship.x + S * 0.3, y: ship.y - S * 0.2, vx: K.H * 0.22, vy });
        }
        if (fireN++ % 2 === 0) K.sfx('shoot');
      }
    }
    if (K.pressed('bomb') && bombs > 0) {
      bombs -= 1;
      flash = 0.5;
      for (const a of aliens) if (a.y > -S) hitAlien(a, 5);
      if (boss) hitBoss(Math.ceil(boss.max * 0.12));
      shots = [];
      K.shake(16);
      K.sfx('boom');
    }
    // Waves.
    if (pending > 0) {
      pending -= dt;
      if (pending <= 0) { pending = 0; startWave(); }
    } else if (!boss && aliens.length === 0) {
      if (LEVELS && wave >= LEVELS * 3) { K.won(); return; }
      K.add(25 * wave, K.W / 2, K.H * 0.45, '#7dff9a');
      K.sfx('level');
      pending = 1.6;
    }
    // Aliens: fly in, sway in formation, and now and then one dives at you.
    diveT -= dt * K.diff;
    if (diveT <= 0) {
      diveT = Math.max(0.7, 3.2 - wave * 0.18);
      const ready = aliens.filter((a) => a.state === 'form');
      if (ready.length) {
        const a = ready[Math.floor(K.rand() * ready.length)];
        a.state = 'dive';
        a.vy = -K.H * 0.2;
        a.vx = 0;
        a.fire = 0.4;
      }
    }
    for (const a of aliens) {
      a.t += dt;
      a.hit = Math.max(0, a.hit - dt);
      if (a.state === 'enter') {
        if (a.t < a.delay) continue;
        const p = slotPos(a);
        const k = Math.min(1, dt * 3.2);
        a.x += (p.x - a.x) * k;
        a.y += (p.y - a.y) * k;
        if (Math.abs(p.x - a.x) + Math.abs(p.y - a.y) < 6) a.state = 'form';
      } else if (a.state === 'form') {
        const p = slotPos(a);
        a.x = p.x;
        a.y = p.y;
      } else {
        a.vy = Math.min(a.vy + K.H * 0.6 * dt, K.H * 0.55 * K.speed);
        a.vx += (Math.sign(ship.x - a.x) * K.W * 0.5 - a.vx) * Math.min(1, dt * 1.1);
        a.x += a.vx * dt;
        a.y += a.vy * dt;
        if (a.y > K.H + S) { a.y = -S; a.state = 'enter'; a.t = a.delay; }
      }
      a.fire -= dt * (0.45 + 0.1 * wave) * K.diff;
      if (a.fire <= 0 && a.state !== 'enter' && a.y > 0) {
        a.fire = 2.5 + K.rand() * 5;
        shoot(a.x, a.y + S * 0.3, a.state === 'dive');
      }
      if (a.state === 'dive' && Math.abs(a.x - ship.x) < S * 0.6 && Math.abs(a.y - ship.y) < S * 0.6) { hitAlien(a, 99); playerHit(); if (K.state !== 'play') return; }
    }
    // The boss.
    if (boss) {
      boss.t += dt;
      boss.hitT = Math.max(0, boss.hitT - dt);
      if (boss.y < K.H * 0.2) boss.y += K.H * 0.25 * dt;
      else {
        boss.x = K.W / 2 + Math.sin(boss.t * 0.7) * K.W * 0.3;
        boss.fire -= dt * K.diff;
        if (boss.fire <= 0) {
          const angry = boss.hp < boss.max / 2;
          boss.fire = angry ? 0.9 : 1.4;
          const n = angry ? 7 : 5;
          for (let k = 0; k < n; k++) {
            const ang = Math.PI / 2 + (k - (n - 1) / 2) * 0.22;
            shots.push({ x: boss.x, y: boss.y + S, vx: Math.cos(ang) * K.H * 0.35, vy: Math.sin(ang) * K.H * 0.35, r: 7 });
          }
          if (angry) shoot(boss.x, boss.y + S, true, 1.3);
          K.sfx('laser');
        }
      }
    }
    // Your bullets.
    for (const b of bullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (boss && Math.abs(b.x - boss.x) < S * 1.4 && Math.abs(b.y - boss.y) < S * 1.2) { b.gone = true; hitBoss(1); K.burst(b.x, b.y, '#ffffff', 3, 90, 0.2, 3, 0); continue; }
      for (const a of aliens) {
        if (!a.dead && Math.abs(b.x - a.x) < S * 0.42 && Math.abs(b.y - a.y) < S * 0.42) { b.gone = true; hitAlien(a, 1); break; }
      }
    }
    bullets = bullets.filter((b) => !b.gone && b.y > -20 && b.x > -20 && b.x < K.W + 20);
    aliens = aliens.filter((a) => !a.dead);
    // Their shots.
    for (const s of shots) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (Math.abs(s.x - ship.x) < S * 0.3 + s.r && Math.abs(s.y - ship.y) < S * 0.3 + s.r) { s.gone = true; playerHit(); if (K.state !== 'play') return; }
    }
    shots = shots.filter((s) => !s.gone && s.y < K.H + 20 && s.x > -20 && s.x < K.W + 20);
    // Pick-ups.
    for (const it of items) {
      it.y += K.H * 0.16 * dt;
      if (Math.abs(it.x - ship.x) < S * 0.7 && Math.abs(it.y - ship.y) < S * 0.7) {
        it.gone = true;
        K.sfx('power');
        const name = { rapid: 'Rapid fire!', multi: 'Triple shot!', laser: 'Laser!', shield: 'Shield!', bomb: '+1 bomb', life: '+1 life' }[it.kind];
        K.pop(ship.x, ship.y - S, name, '#ffffff');
        if (it.kind === 'rapid') rapid = 10;
        else if (it.kind === 'multi') multi = 12;
        else if (it.kind === 'laser') laser = 6;
        else if (it.kind === 'shield') shield = true;
        else if (it.kind === 'bomb') bombs += 1;
        else K.gainLife();
      }
    }
    items = items.filter((it) => !it.gone && it.y < K.H + 30);
    const info = [];
    if (LEVELS) info.push(`Level ${K.level}`);
    info.push(`Wave ${Math.max(1, wave)}`);
    if (K.has('bombs')) info.push(`💣 ${bombs}`);
    K.hud({ info: info.join(' · ') });
  }
  function idle(dt) {
    layout();
    scroll += dt * K.H * 0.12;
    if (!ship) ship = { x: K.W / 2, y: K.H - S * 1.6, inv: 0 };
  }
  // The world behind: falling stars, or bubbles and kelp, or lava walls.
  function scene(c) {
    const W = K.W;
    const H = K.H;
    K.sky(c);
    if (theme === 'ocean') {
      c.fillStyle = 'rgba(255,255,255,0.05)';
      for (let k = 0; k < 5; k++) {
        const x = W * (0.1 + k * 0.22) + Math.sin(K.time * 0.4 + k) * 40;
        c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 60, 0); c.lineTo(x - 40, H); c.lineTo(x - 120, H); c.fill();
      }
      c.strokeStyle = 'rgba(200,245,255,0.45)';
      c.lineWidth = 1.5;
      for (const b of bg) {
        const y = H + 10 - ((b.y * H + scroll * (0.6 + b.z)) % (H + 20));
        c.beginPath(); c.arc(b.x * W + Math.sin(K.time * 2 + b.p) * 6, y, 1.5 + b.z * 3, 0, 6.29); c.stroke();
      }
      c.lineWidth = 7;
      c.lineCap = 'round';
      for (let k = 0; k < 6; k++) {
        const x = k < 3 ? 12 + k * 20 : W - 12 - (k - 3) * 20;
        c.strokeStyle = k % 2 ? '#1f9e6a' : '#2fbf7c';
        c.beginPath();
        c.moveTo(x, H + 10);
        for (let j = 1; j <= 8; j++) c.lineTo(x + Math.sin(K.time * 1.4 + j * 0.8 + k) * 9, H + 10 - j * H * (0.04 + (k % 3) * 0.012));
        c.stroke();
      }
      return;
    }
    if (theme === 'lava') {
      for (const b of bg) {
        const y = H - ((b.y * H + scroll * (0.8 + b.z)) % H);
        c.fillStyle = `rgba(255,${110 + Math.floor(b.z * 110)},40,${0.35 + 0.5 * Math.abs(Math.sin(K.time * 3 + b.p))})`;
        c.fillRect(b.x * W + Math.sin(K.time + b.p) * 10, y, 2 + b.z * 2, 2 + b.z * 2);
      }
      const seg = 50;
      const dist = scroll * 0.9;
      const first = Math.floor(dist / seg);
      for (const side of [0, 1]) {
        c.fillStyle = '#2a0b06';
        c.beginPath();
        c.moveTo(side ? W : 0, -seg);
        for (let i = -1; i <= H / seg + 2; i++) {
          const n = first - i;
          const w = 22 + K.hash(n * 3.7 + side * 91) * 46;
          c.lineTo(side ? W - w : w, i * seg + (dist % seg));
        }
        c.lineTo(side ? W : 0, H + seg);
        c.fill();
        c.strokeStyle = 'rgba(255,100,30,0.75)';
        c.lineWidth = 2;
        c.beginPath();
        for (let i = -1; i <= H / seg + 2; i++) {
          const n = first - i;
          if (K.hash(n * 5.1 + side) < 0.5) continue;
          const y = i * seg + (dist % seg);
          const x = side ? W - 10 - K.hash(n) * 14 : 10 + K.hash(n) * 14;
          c.moveTo(x, y); c.lineTo(x + (side ? -6 : 6), y + 14); c.lineTo(x, y + 26);
        }
        c.stroke();
      }
      return;
    }
    if (theme === 'neon' || theme === 'retro') {
      c.strokeStyle = K.rgba(K.T.accent, 0.12);
      c.lineWidth = 1;
      c.beginPath();
      for (let y = (scroll * 0.8) % 60; y < H; y += 60) { c.moveTo(0, y); c.lineTo(W, y); }
      for (let x = (W / 2) % 60; x < W; x += 60) { c.moveTo(x, 0); c.lineTo(x, H); }
      c.stroke();
    }
    if (theme === 'space') {
      const y = ((scroll * 0.12) % (H + 500)) - 250;
      c.fillStyle = '#c56cf0';
      c.beginPath(); c.arc(W * 0.78, y, 56, 0, 6.29); c.fill();
      c.fillStyle = 'rgba(0,0,0,0.18)';
      c.beginPath(); c.arc(W * 0.78 + 14, y + 10, 50, 0, 6.29); c.fill();
      c.strokeStyle = 'rgba(255,220,255,0.6)';
      c.lineWidth = 5;
      c.beginPath(); c.ellipse(W * 0.78, y, 92, 18, -0.3, 0, 6.29); c.stroke();
    }
    for (const s of bg) {
      const y = (s.y * H + scroll * s.z * 2.2) % H;
      c.globalAlpha = 0.3 + s.z * 0.7;
      c.fillStyle = theme === 'retro' ? (s.p > 3 ? '#ff5fc8' : '#ffffff') : '#ffffff';
      const size = theme === 'retro' ? 3 : s.z * 2.4;
      c.fillRect(s.x * W, y, size, size * (theme === 'retro' ? 1 : 1 + s.z * 2.5));
    }
    c.globalAlpha = 1;
  }
  function draw(c) {
    layout();
    scene(c);
    for (const it of items) drawPower(c, K, it.kind, it.x, it.y, S * 0.38, K.time);
    for (const a of aliens) {
      if (a.hit > 0) c.globalAlpha = 0.6;
      drawAlien(c, K, a.kind, a.x, a.y, S * 0.95, a.hit > 0 ? '#ffffff' : a.color, K.time);
      c.globalAlpha = 1;
    }
    if (boss) {
      drawAlien(c, K, boss.kind, boss.x, boss.y, S * 3.6, boss.hitT > 0 ? '#ffffff' : boss.color, K.time * 0.6);
      const bw = Math.min(K.W * 0.5, 420);
      K.rr(c, K.W / 2 - bw / 2, 58, bw, 12, 6); c.fillStyle = 'rgba(0,0,0,0.45)'; c.fill();
      K.rr(c, K.W / 2 - bw / 2, 58, bw * Math.max(0, boss.hp / boss.max), 12, 6); c.fillStyle = boss.color; c.fill();
    }
    for (const s of shots) {
      c.fillStyle = s.r > 5 ? 'rgba(255,80,120,0.35)' : 'rgba(255,120,60,0.3)';
      c.beginPath(); c.arc(s.x, s.y, s.r * 2, 0, 6.29); c.fill();
      c.fillStyle = s.r > 5 ? '#ff5f8a' : '#ffb02e';
      c.beginPath(); c.arc(s.x, s.y, s.r, 0, 6.29); c.fill();
      c.fillStyle = '#fff3d0';
      c.beginPath(); c.arc(s.x, s.y, s.r * 0.45, 0, 6.29); c.fill();
    }
    c.fillStyle = rapid > 0 ? '#ffd426' : '#7af0ff';
    for (const b of bullets) { K.rr(c, b.x - 2.5, b.y - 9, 5, 18, 2.5); c.fill(); }
    if (ship && K.state === 'play' && laser > 0) {
      const w = S * 0.22 * (0.8 + 0.2 * Math.sin(K.time * 40));
      c.fillStyle = 'rgba(255,60,90,0.35)';
      c.fillRect(ship.x - w * 1.8, 0, w * 3.6, ship.y - S * 0.4);
      c.fillStyle = '#ff6b8a';
      c.fillRect(ship.x - w / 2, 0, w, ship.y - S * 0.4);
      c.fillStyle = '#ffffff';
      c.fillRect(ship.x - w / 6, 0, w / 3, ship.y - S * 0.4);
    }
    if (ship && K.state !== 'over') {
      const blink = ship.inv > 0 && Math.floor(K.time * 14) % 2;
      if (!blink) drawShip(c, K, K.PLAN.player, ship.x, ship.y + (K.state === 'menu' ? Math.sin(K.time * 2) * 6 : 0), S, K.color, K.time);
      if (shield) {
        c.strokeStyle = `rgba(120,200,255,${0.6 + 0.3 * Math.sin(K.time * 6)})`;
        c.lineWidth = 3;
        c.beginPath(); c.arc(ship.x, ship.y, S * 0.8, 0, 6.29); c.stroke();
      }
    }
    K.drawFx(c);
    if (flash > 0) { c.fillStyle = `rgba(255,255,255,${flash})`; c.fillRect(0, 0, K.W, K.H); }
  }

  return {
    controls: { left: ['left', 'right'], right: K.has('bombs') ? [['bomb', 'Bomb']] : [] },
    help: [
      'Arrow keys / WASD, or drag: fly',
      'Your ship shoots by itself',
      K.has('bombs') ? 'B: bomb (clears the screen)' : '',
      LEVELS ? 'Clear all 3 levels to win' : 'Survive as many waves as you can',
    ].filter(Boolean),
    reset,
    update,
    idle,
    resize: layout,
    draw,
  };
}

export function flappy(K) {
  const theme = K.PLAN.theme;
  const GRAV = 38;
  const FLAP = 11.5;
  let U = 40;
  let groundY = 0;
  let px = 0;
  let py = 0;
  let vy = 0;
  let cols = [];
  let coins = [];
  let items = [];
  let scroll = 0;
  let waiting = true;
  let inv = 0;
  let shield = false;
  let passed = 0;

  function layout() {
    U = Math.min(K.H / 12, K.W / 7);
    groundY = K.H - U * 1.2;
    px = Math.max(U * 2.5, K.W * 0.28);
  }
  function reset() {
    layout();
    py = K.H * 0.45;
    vy = 0;
    cols = [];
    coins = [];
    items = [];
    waiting = true;
    inv = 0;
    shield = false;
    passed = 0;
  }
  const spacing = () => U * (5.6 - 0.5 * K.diff);
  function addCol(x) {
    const gap = U * Math.max(3.1, (4.5 - passed * 0.03) * (1.15 - 0.15 * K.diff));
    const minY = U * 1.2 + gap / 2;
    const maxY = groundY - U * 1.2 - gap / 2;
    const prev = cols.length ? cols[cols.length - 1].cy : K.H * 0.45;
    const cy = Math.max(minY, Math.min(maxY, prev + (K.rand() * 2 - 1) * U * 4.2));
    cols.push({ x, cy, gap, w: U * 1.9, passed: false, seed: K.rand() });
    if (K.has('coins') && K.rand() < 0.7) coins.push({ x: x + U * 0.95, y: cy });
    const r = K.rand();
    const ix = x + U * 0.95 + spacing() / 2;
    const iy = U * 2 + K.rand() * (groundY - U * 4);
    if (r < 0.1 && K.has('shield') && !shield) items.push({ x: ix, y: iy, kind: 'shield' });
    else if (r < 0.15 && K.startLives > 1) items.push({ x: ix, y: iy, kind: 'life' });
    else if (K.has('coins') && r < 0.45) for (let k = 0; k < 3; k++) coins.push({ x: ix + (k - 1) * U * 0.8, y: iy });
  }
  function circleHits(x0, y0, x1, y1) {
    const r = U * 0.36;
    const cx = Math.max(x0, Math.min(px, x1));
    const cy = Math.max(y0, Math.min(py, y1));
    return (px - cx) ** 2 + (py - cy) ** 2 < r * r;
  }
  function crash(col) {
    if (inv > 0) return;
    if (shield) {
      shield = false;
      inv = 1.2;
      K.sfx('bounce');
      K.burst(px, py, '#7fd0ff', 18, 240, 0.6, 4, 0);
      return;
    }
    K.burst(px, py, K.color, 18, 260, 0.6, 5);
    if (K.hurt()) { vy = -FLAP * U * 0.5; return; }
    inv = 1.6;
    if (col) py = col.cy;
    vy = -FLAP * U * 0.4;
  }
  function update(dt) {
    layout();
    const flap = K.pressed('action') || K.pressed('up') || K.pressed('tap');
    if (waiting) {
      py = K.H * 0.45 + Math.sin(K.time * 5) * U * 0.3;
      scroll += U * 3 * dt;
      if (!flap) return;
      waiting = false;
      addCol(K.W + U * 2);
    }
    if (flap) { vy = -FLAP * U; K.sfx('flap'); }
    vy = Math.min(16 * U, vy + GRAV * U * dt);
    py += vy * dt;
    if (py < U * 0.4) { py = U * 0.4; vy = Math.max(0, vy); }
    const speed = U * 3.6 * K.speed * (1 + Math.min(0.35, passed * 0.01));
    const step = speed * dt;
    scroll += step;
    inv = Math.max(0, inv - dt);
    for (const col of cols) {
      col.x -= step;
      if (!col.passed && col.x + col.w < px) {
        col.passed = true;
        passed += 1;
        K.add(10);
        K.sfx('coin');
      }
      const x0 = col.x - col.w * 0.05;
      const x1 = col.x + col.w * 1.05;
      if (circleHits(x0, -100, x1, col.cy - col.gap / 2) || circleHits(x0, col.cy + col.gap / 2, x1, groundY)) { crash(col); if (K.state !== 'play') return; }
    }
    const last = cols[cols.length - 1];
    if (last && last.x < K.W + U * 2 - spacing()) addCol(last.x + spacing());
    cols = cols.filter((col) => col.x + col.w > -U);
    if (py > groundY - U * 0.4) {
      py = groundY - U * 0.4;
      crash(null);
      if (K.state !== 'play') return;
      vy = -FLAP * U * 0.8;
    }
    for (const co of coins) {
      co.x -= step;
      if (!co.taken && Math.hypot(co.x - px, co.y - py) < U * 0.7) { co.taken = true; K.add(5); K.sfx('coin'); K.burst(co.x, co.y, '#ffd426', 6, 90, 0.35, 3, 0); }
    }
    coins = coins.filter((co) => !co.taken && co.x > -U);
    for (const it of items) {
      it.x -= step;
      if (!it.taken && Math.hypot(it.x - px, it.y - py) < U * 0.8) {
        it.taken = true;
        K.sfx('power');
        if (it.kind === 'shield') shield = true;
        else K.gainLife();
        K.pop(px, py - U, it.kind === 'shield' ? 'Shield!' : '+1 life', '#ffffff');
      }
    }
    items = items.filter((it) => !it.taken && it.x > -U);
    K.hud({ info: '' });
  }
  function idle(dt) {
    layout();
    if (K.state === 'menu') {
      if (!py) py = K.H * 0.45;
      py = K.H * 0.45 + Math.sin(K.time * 5) * U * 0.3;
      scroll += U * 3 * dt;
    } else if (K.state === 'over') {
      vy = Math.min(16 * U, vy + GRAV * U * dt);
      py = Math.min(groundY - U * 0.4, py + vy * dt);
    }
  }
  // One column from y0 to y1; down: the gap is below it (a top column).
  function column(c, col, y0, y1, down) {
    const x = col.x;
    const w = col.w;
    const end = down ? y1 : y0;
    const h = y1 - y0;
    if (h <= 0) return;
    if (theme === 'day' || !theme) {
      c.fillStyle = '#3fbf4a'; c.fillRect(x, y0, w, h);
      c.fillStyle = '#7be07f'; c.fillRect(x + w * 0.14, y0, w * 0.16, h);
      c.fillStyle = '#2a8a33'; c.fillRect(x + w * 0.74, y0, w * 0.14, h);
      const ly = down ? end - U * 0.75 : end;
      c.fillStyle = '#3fbf4a'; c.fillRect(x - w * 0.08, ly, w * 1.16, U * 0.75);
      c.fillStyle = '#7be07f'; c.fillRect(x + w * 0.06, ly, w * 0.16, U * 0.75);
      c.fillStyle = '#2a8a33'; c.fillRect(x + w * 0.8, ly, w * 0.14, U * 0.75);
      c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 2;
      c.strokeRect(x - w * 0.08, ly, w * 1.16, U * 0.75);
      c.strokeRect(x, y0, w, h);
    } else if (theme === 'night') {
      c.fillStyle = '#4a5577'; c.fillRect(x, y0, w, h);
      c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 2;
      c.beginPath();
      for (let y = end; down ? y > y0 : y < y1; y += down ? -U * 0.5 : U * 0.5) {
        c.moveTo(x, y); c.lineTo(x + w, y);
        const off = Math.round(Math.abs(y - end) / (U * 0.5)) % 2 ? w * 0.5 : w * 0.25;
        c.moveTo(x + off, y); c.lineTo(x + off, y + (down ? -U * 0.5 : U * 0.5));
      }
      c.stroke();
      const ly = down ? end - U * 0.4 : end;
      c.fillStyle = '#6b7699'; c.fillRect(x - w * 0.1, ly, w * 1.2, U * 0.4);
      const gy = down ? end + U * 0.35 : end - U * 0.35;
      c.fillStyle = 'rgba(255,220,120,0.25)'; c.beginPath(); c.arc(x + w / 2, gy, U * 0.6, 0, 6.29); c.fill();
      c.fillStyle = '#ffe27a'; c.beginPath(); c.arc(x + w / 2, gy, U * 0.18, 0, 6.29); c.fill();
    } else if (theme === 'city') {
      if (down) {
        c.fillStyle = '#f2a33a'; c.fillRect(x + w * 0.2, y0, w * 0.6, h);
        c.strokeStyle = '#b8741f'; c.lineWidth = 3;
        c.beginPath();
        for (let y = y0; y < y1 - U * 0.5; y += U * 0.6) { c.moveTo(x + w * 0.2, y); c.lineTo(x + w * 0.8, y + U * 0.6); c.moveTo(x + w * 0.8, y); c.lineTo(x + w * 0.2, y + U * 0.6); }
        c.stroke();
        c.fillStyle = '#2a2d36'; c.fillRect(x, end - U * 0.6, w, U * 0.6);
        c.fillStyle = '#ffd426'; for (let k = 0; k < 4; k++) c.fillRect(x + k * w * 0.27, end - U * 0.6, w * 0.13, U * 0.6);
      } else {
        const cols2 = ['#3d4a66', '#4b3d66', '#2f5564'];
        c.fillStyle = cols2[Math.floor(col.seed * 3)]; c.fillRect(x, y0, w, h);
        c.fillStyle = 'rgba(255,225,120,0.75)';
        for (let y = y0 + U * 0.4; y < y1 - U * 0.3; y += U * 0.55) for (let k = 0; k < 3; k++) if (K.hash(Math.floor(y) * 0.37 + k + col.seed * 99) > 0.4) c.fillRect(x + w * (0.12 + k * 0.29), y, w * 0.18, U * 0.28);
        c.fillStyle = '#2a2d36'; c.fillRect(x - w * 0.05, y0, w * 1.1, U * 0.25);
        c.fillRect(x + w * 0.7, y0 - U * 0.7, 3, U * 0.7);
        c.fillStyle = Math.sin(K.time * 4) > 0 ? '#ff3b47' : '#5a1016'; c.beginPath(); c.arc(x + w * 0.7 + 1.5, y0 - U * 0.7, 3, 0, 6.29); c.fill();
      }
    } else if (theme === 'space') {
      const r = w * 0.55;
      for (let y = end, k = 0; down ? y > y0 - r : y < y1 + r; y += down ? -r * 1.3 : r * 1.3, k++) {
        const ox = (K.hash(k * 3.3 + col.seed * 77) - 0.5) * w * 0.25;
        const rr = r * (0.85 + K.hash(k * 1.7 + col.seed * 31) * 0.3);
        const cy = down ? y - rr : y + rr;
        c.fillStyle = '#7b7f95'; c.beginPath(); c.arc(x + w / 2 + ox, cy, rr, 0, 6.29); c.fill();
        c.fillStyle = '#5d6176'; c.beginPath(); c.arc(x + w / 2 + ox + rr * 0.3, cy - rr * 0.2, rr * 0.28, 0, 6.29); c.arc(x + w / 2 + ox - rr * 0.35, cy + rr * 0.3, rr * 0.18, 0, 6.29); c.fill();
      }
    } else if (theme === 'candy') {
      c.save();
      c.beginPath(); c.rect(x + w * 0.1, y0, w * 0.8, h); c.clip();
      c.fillStyle = '#ffffff'; c.fillRect(x, y0, w, h);
      c.fillStyle = '#ff3b6b';
      for (let y = y0 - w; y < y1 + w; y += U * 0.7) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y - w * 0.6); c.lineTo(x + w, y - w * 0.6 + U * 0.3); c.lineTo(x, y + U * 0.3); c.fill(); }
      c.restore();
      c.fillStyle = '#ff6fc0';
      c.beginPath(); c.ellipse(x + w / 2, end, w * 0.62, U * 0.45, 0, 0, 6.29); c.fill();
      const cols2 = ['#46d9ef', '#ffd426', '#ffffff', '#9d5cff'];
      for (let k = 0; k < 6; k++) { c.fillStyle = cols2[k % 4]; c.fillRect(x + w * (0.1 + k * 0.14), end - U * 0.12 + (k % 2) * U * 0.15, 4, 2); }
    } else if (theme === 'ocean') {
      c.fillStyle = '#335c7a'; K.rr(c, x, y0 - (down ? U : 0), w, h + U, w * 0.4); c.fill();
      c.fillStyle = '#284a63'; c.fillRect(x + w * 0.65, y0, w * 0.2, h);
      const cols2 = ['#ff7f6e', '#ffb347', '#ff5fb0'];
      for (let k = 0; k < 5; k++) { c.fillStyle = cols2[k % 3]; c.beginPath(); c.arc(x + w * (0.1 + k * 0.2), end + (down ? -1 : 1) * U * 0.1, U * (0.18 + (k % 2) * 0.1), 0, 6.29); c.fill(); }
      c.strokeStyle = '#2fbf7c'; c.lineWidth = 4; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x + w * 0.3, end); for (let j = 1; j <= 4; j++) c.lineTo(x + w * 0.3 + Math.sin(K.time * 2 + j) * 5, end + (down ? 1 : -1) * j * U * 0.25); c.stroke();
    } else {
      c.fillStyle = '#7a5230'; c.fillRect(x + w * 0.2, y0, w * 0.6, h);
      c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 2;
      c.beginPath(); for (let y = y0 + U * 0.3; y < y1; y += U * 0.8) { c.moveTo(x + w * 0.3, y); c.lineTo(x + w * 0.45, y + U * 0.3); } c.stroke();
      const cy = down ? end - U * 0.2 : end + U * 0.2;
      for (const [ox, oy, r, color] of [[0.15, 0, 0.55, '#2d6a2b'], [0.85, 0, 0.55, '#2d6a2b'], [0.5, down ? 0.1 : -0.25, 0.7, '#3fa34d']]) {
        c.fillStyle = color; c.beginPath(); c.arc(x + w * ox, cy + oy * U, w * r, 0, 6.29); c.fill();
      }
    }
  }
  function draw(c) {
    layout();
    K.backdrop(c, scroll, true, groundY);
    for (const col of cols) {
      if (col.x > K.W + U || col.x + col.w < -U) continue;
      column(c, col, 0, col.cy - col.gap / 2, true);
      column(c, col, col.cy + col.gap / 2, groundY, false);
    }
    c.fillStyle = K.T.ground;
    c.fillRect(0, groundY, K.W, K.H - groundY);
    c.fillStyle = K.shade(K.T.ground, -0.12);
    const off = scroll % (U * 1.2);
    for (let x = -off; x < K.W + U; x += U * 1.2) { c.beginPath(); c.moveTo(x, groundY + U * 0.25); c.lineTo(x + U * 0.6, groundY + U * 0.25); c.lineTo(x + U * 0.3, groundY + U * 0.5); c.fill(); }
    c.fillStyle = K.shade(K.T.ground, 0.2);
    c.fillRect(0, groundY, K.W, 3);
    for (const co of coins) drawCoin(c, co.x, co.y, U * 0.32, K.time);
    for (const it of items) drawPower(c, K, it.kind, it.x, it.y, U * 0.45, K.time);
    const tilt = waiting || K.state === 'menu' ? 0 : Math.max(-0.5, Math.min(1.1, (vy / (FLAP * U)) * 0.7));
    if (!(inv > 0 && Math.floor(K.time * 14) % 2)) drawFlyer(c, K, K.PLAN.player, px, py, U * 1.15, K.color, K.time, tilt);
    if (shield) {
      c.strokeStyle = `rgba(120,200,255,${0.6 + 0.3 * Math.sin(K.time * 6)})`;
      c.lineWidth = 3;
      c.beginPath(); c.arc(px, py, U * 0.85, 0, 6.29); c.stroke();
    }
    K.drawFx(c);
    if (waiting && K.state === 'play') K.text(c, 'Tap or press Space to fly', K.W / 2, K.H * 0.28, Math.max(18, Math.round(U * 0.55)), '#ffffff');
  }

  return {
    controls: { left: [], right: [] },
    help: ['Space, ↑ or tap: flap', 'Fly through the gaps', K.has('coins') ? 'Grab the coins on the way' : ''].filter(Boolean),
    reset,
    update,
    idle,
    resize: layout,
    draw,
  };
}
