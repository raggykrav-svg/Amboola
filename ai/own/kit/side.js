// The kit's side-view games: a platformer and an endless runner. Copied into the
// game page as they are, so they use only K and the kit's draw functions.

export function platformer(K) {
  const ROWS = 14;
  const G = 40;
  const JUMP = 16;
  const RUN = 7.5 * K.speed;
  const LEVELS = K.has('levels') ? 3 : 1;
  const theme = K.PLAN.theme;
  const FOE_COLORS = { day: '#9b5a2f', night: '#7a4bd1', jungle: '#b5462f', snow: '#5a7fb0', lava: '#d1452a', candy: '#7a3cff', space: '#2fd162', castle: '#7b4a8f', forest: '#8a4b2a', retro: '#ff3b47' };
  const foeColor = FOE_COLORS[theme] || '#9b5a2f';
  let TILE = 40;
  let map = [];
  let COLS = 0;
  let coins = [];
  let foes = [];
  let items = [];
  let pl = null;
  let camX = 0;
  let flagX = 0;
  let timeLeft = 0;
  let boss = null;
  let bumps = [];
  let built = 0;
  let celebrate = 0;

  const solidAt = (c, r) => {
    if (c < 0 || c >= COLS - 2) return true;
    if (r < 0 || r >= ROWS) return false;
    const t = map[r][c];
    return t >= 1 && t <= 4;
  };
  function build(level) {
    COLS = 80 + level * 30;
    map = Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
    coins = [];
    foes = [];
    items = [];
    bumps = [];
    boss = null;
    const arena = K.has('boss') && level === LEVELS ? 24 : 0;
    let col = 0;
    let top = ROWS - 2;
    const ground = [];
    while (col < COLS) {
      const start = col < 2;
      const end = col >= COLS - 16 - arena;
      const len = start ? 14 : end ? COLS - col : 4 + Math.floor(K.rand() * 9);
      if (!start && !end) top = Math.max(ROWS - 4, Math.min(ROWS - 2, top + [-1, 0, 0, 1][Math.floor(K.rand() * 4)]));
      if (end) top = ROWS - 2;
      for (let c = col; c < Math.min(COLS, col + len); c++) {
        for (let r = top; r < ROWS; r++) map[r][c] = 1;
        ground.push([c, top]);
      }
      col += len;
      if (col < COLS - 18 - arena && K.rand() < 0.5 + level * 0.08) {
        const gap = 2 + Math.floor(K.rand() * Math.min(3, 1 + level));
        if (theme === 'lava') for (let c = col; c < col + gap; c++) map[ROWS - 1][c] = 6;
        if (K.has('coins')) for (let k = 0; k < gap + 2; k++) coins.push({ x: col - 1 + k + 0.5, y: top - 2.4 - Math.sin((k / (gap + 1)) * Math.PI) * 1.6 });
        col += gap;
      }
    }
    // Floating platforms, bricks and ? boxes, with coins over them.
    for (let c = 16; c < COLS - 20 - arena; c += 7 + Math.floor(K.rand() * 6)) {
      const g = ground.find((p) => p[0] === c);
      const base = g ? g[1] : ROWS - 2;
      const r = base - 4;
      const len = 3 + Math.floor(K.rand() * 3);
      const kind = K.rand();
      for (let k = 0; k < len; k++) {
        if (c + k >= COLS) break;
        if (kind < 0.45) map[r][c + k] = 5;
        else map[r][c + k] = k === Math.floor(len / 2) ? 3 : 2;
      }
      if (K.has('coins')) for (let k = 0; k < len; k++) coins.push({ x: c + k + 0.5, y: r - 0.6 });
    }
    // Enemies on the ground, away from the start.
    const count = Math.round(K.PLAN.enemies * (0.9 + 0.35 * level) * (0.6 + 0.4 * K.diff));
    const spots = ground.filter((p) => p[0] > 18 && p[0] < COLS - 16 - arena);
    for (let k = 0; k < count && spots.length; k++) {
      const p = spots[Math.floor(K.rand() * spots.length)];
      foes.push({ x: p[0] + 0.5, y: p[1], vx: (K.rand() < 0.5 ? -1 : 1) * 1.6 * (0.8 + 0.2 * K.diff) * K.speed, vy: 0, w: 0.8, h: 0.8, alive: true, squash: 0 });
    }
    if (arena) {
      boss = { x: COLS - 12, y: ROWS - 2, vx: 0, vy: 0, w: 2.2, h: 2.1, alive: true, hp: 3, inv: 0, timer: 1.5, squash: 0, boss: true };
      foes.push(boss);
    }
    flagX = COLS - 5;
    timeLeft = 150;
    built = level;
  }
  function spawn() {
    pl = { x: 3, y: ROWS - 2, vx: 0, vy: 0, w: 0.62, h: 0.92, onGround: false, coyote: 0, buffer: 0, jumps: 0, face: 1, inv: 0, star: 0, safeX: 3, extraJump: 0 };
    camX = 0;
  }
  function move(b, dt) {
    b.hitWall = false;
    b.x += b.vx * dt;
    const r0 = Math.floor(b.y - b.h + 0.01);
    const r1 = Math.floor(b.y - 0.01);
    if (b.vx > 0) {
      const c = Math.floor(b.x + b.w / 2);
      for (let r = r0; r <= r1; r++) if (solidAt(c, r)) { b.x = c - b.w / 2 - 0.001; b.vx = 0; b.hitWall = true; break; }
    } else if (b.vx < 0) {
      const c = Math.floor(b.x - b.w / 2);
      for (let r = r0; r <= r1; r++) if (solidAt(c, r)) { b.x = c + 1 + b.w / 2 + 0.001; b.vx = 0; b.hitWall = true; break; }
    }
    const before = b.y;
    b.y += b.vy * dt;
    b.onGround = false;
    b.bonk = null;
    const c0 = Math.floor(b.x - b.w / 2 + 0.01);
    const c1 = Math.floor(b.x + b.w / 2 - 0.01);
    if (b.vy >= 0) {
      const r = Math.floor(b.y);
      for (let c = c0; c <= c1; c++) {
        const oneWay = map[r] && map[r][c] === 5 && before <= r + 0.02;
        if (solidAt(c, r) || oneWay) { b.y = r; b.vy = 0; b.onGround = true; break; }
      }
    } else {
      const r = Math.floor(b.y - b.h);
      for (let c = c0; c <= c1; c++) if (solidAt(c, r)) { b.y = r + 1 + b.h; b.vy = 0; b.bonk = [c, r]; break; }
    }
  }
  const overlap = (a, b) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 && a.y - a.h < b.y && b.y - b.h < a.y;

  function reset() {
    build(1);
    spawn();
    celebrate = 0;
  }
  function hurt() {
    if (pl.inv > 0 || pl.star > 0) return;
    K.burst(pl.x * TILE, (pl.y - 0.5) * TILE, '#ffffff', 14, 200, 0.5, 4);
    if (K.hurt()) return;
    pl.inv = 1.6;
    pl.vy = -9;
    pl.vx = -pl.face * 6;
  }
  function update(dt) {
    if (celebrate > 0) {
      celebrate -= dt;
      pl.vx = 0;
      if (celebrate <= 0) {
        if (K.level < LEVELS) { K.levelUp(); build(K.level); spawn(); }
        else K.won();
      }
      return;
    }
    const dir = (K.held('right') ? 1 : 0) - (K.held('left') ? 1 : 0);
    if (dir) pl.face = dir;
    pl.vx += (dir * RUN - pl.vx) * Math.min(1, dt * (pl.onGround ? 14 : 6));
    if (K.pressed('action') || K.pressed('up')) pl.buffer = 0.14;
    pl.buffer -= dt;
    pl.coyote = pl.onGround ? 0.1 : pl.coyote - dt;
    if (pl.onGround) pl.jumps = 0;
    const canDouble = (K.has('double jump') || pl.extraJump > 0) && pl.jumps < 2;
    if (pl.buffer > 0 && (pl.coyote > 0 || canDouble)) {
      pl.vy = -JUMP * (pl.coyote > 0 ? 1 : 0.88);
      pl.jumps = pl.coyote > 0 ? 1 : 2;
      pl.buffer = 0;
      pl.coyote = 0;
      K.sfx('jump');
      if (pl.jumps === 2) K.burst(pl.x * TILE, pl.y * TILE, '#ffffff', 8, 120, 0.4, 3, 0);
    }
    if (!(K.held('action') || K.held('up')) && pl.vy < -JUMP * 0.45) pl.vy = -JUMP * 0.45;
    pl.vy = Math.min(22, pl.vy + G * dt);
    move(pl, dt);
    if (pl.bonk) {
      const [c, r] = pl.bonk;
      const t = map[r][c];
      bumps.push({ c, r, t: 0.2 });
      if (t === 3) {
        map[r][c] = 4;
        if (K.has('powerups') && K.rand() < 0.5) items.push({ x: c + 0.5, y: r, vy: -6, vx: 2.5, kind: K.startLives > 1 && K.rand() < 0.35 ? 'life' : K.has('double jump') ? 'star' : K.rand() < 0.5 ? 'star' : 'jump' });
        else { K.add(10, (c + 0.5) * TILE, (r - 0.5) * TILE); K.sfx('coin'); }
        K.sfx('bounce');
      } else if (t === 2) {
        map[r][c] = 0;
        K.burst((c + 0.5) * TILE, (r + 0.5) * TILE, K.T.dirt, 12, 220, 0.6, 6);
        K.add(5);
        K.sfx('brick');
      }
    }
    if (pl.onGround && solidAt(Math.floor(pl.x), Math.floor(pl.y))) pl.safeX = pl.x;
    pl.inv = Math.max(0, pl.inv - dt);
    pl.star = Math.max(0, pl.star - dt);
    pl.extraJump = Math.max(0, pl.extraJump - dt);
    if (pl.y > ROWS + 1.5) {
      K.sfx('hit');
      if (K.hurt()) return;
      pl.x = pl.safeX - pl.face * 1.5;
      pl.y = 2;
      pl.vy = 0;
      pl.inv = 1.6;
      for (let r = 0; r < ROWS; r++) if (solidAt(Math.floor(pl.x), r)) { pl.y = r; break; }
    }
    for (const f of foes) {
      if (!f.alive) { f.squash += dt; continue; }
      if (f.boss) {
        f.timer -= dt;
        f.inv = Math.max(0, f.inv - dt);
        const near = Math.abs(pl.x - f.x) < 16;
        if (near && f.timer <= 0 && f.onGround) { f.vy = -14; f.vx = Math.sign(pl.x - f.x) * (4.5 + (3 - f.hp) * 1.5) * K.speed; f.timer = 0.9 + K.rand() * 1.1; K.shake(4); }
        if (f.onGround) f.vx *= Math.pow(0.02, dt);
      } else if (f.onGround) {
        const front = Math.floor(f.x + Math.sign(f.vx) * (f.w / 2 + 0.05));
        if (f.hitWall || !solidAt(front, Math.floor(f.y + 0.1))) f.vx = -f.vx || 1.6;
      }
      f.vy = Math.min(22, f.vy + G * dt);
      const vx = f.vx;
      move(f, dt);
      if (f.hitWall && !f.boss) f.vx = -vx;
      if (f.y > ROWS + 2) f.alive = false;
      if (!overlap(pl, f)) continue;
      if (pl.star > 0 && !f.boss) { f.alive = false; K.add(50, f.x * TILE, (f.y - 1) * TILE); K.burst(f.x * TILE, (f.y - 0.4) * TILE, foeColor, 16, 240); K.sfx('hit'); continue; }
      if (pl.vy > 0 && pl.y - 0.2 < f.y - f.h * 0.5) {
        pl.vy = -JUMP * 0.65;
        if (f.boss) {
          if (f.inv > 0) continue;
          f.hp -= 1;
          f.inv = 1;
          K.shake(10);
          K.sfx('hit');
          if (f.hp <= 0) { f.alive = false; K.add(500, f.x * TILE, (f.y - 2.4) * TILE, '#ff5fb0'); K.burst(f.x * TILE, (f.y - 1) * TILE, foeColor, 50, 420, 1.2, 7); K.banner('Boss beaten!'); K.sfx('level'); }
        } else {
          f.alive = false;
          K.add(50, f.x * TILE, (f.y - 1) * TILE);
          K.burst(f.x * TILE, (f.y - 0.3) * TILE, foeColor, 10, 160, 0.5, 4);
          K.sfx('bounce');
        }
      } else hurt();
      if (K.state !== 'play') return;
    }
    for (const co of coins) {
      if (!co.taken && Math.abs(co.x - pl.x) < 0.6 && co.y > pl.y - pl.h - 0.4 && co.y < pl.y + 0.3) {
        co.taken = true;
        K.add(10);
        K.sfx('coin');
        K.burst(co.x * TILE, co.y * TILE, '#ffd426', 6, 90, 0.35, 3, 0);
      }
    }
    for (const it of items) {
      if (it.taken) continue;
      it.vy = Math.min(14, it.vy + G * 0.6 * dt);
      const b = { x: it.x, y: it.y, vx: it.vx, vy: it.vy, w: 0.7, h: 0.7 };
      move(b, dt);
      it.x = b.x; it.y = b.y; it.vy = b.vy;
      it.vx = b.hitWall ? -it.vx : it.vx;
      if (overlap(pl, b)) {
        it.taken = true;
        K.sfx('power');
        if (it.kind === 'star') { pl.star = 8; K.pop(pl.x * TILE, (pl.y - 1.6) * TILE, 'Star power!', '#ffd426'); }
        else if (it.kind === 'life') { K.gainLife(); K.pop(pl.x * TILE, (pl.y - 1.6) * TILE, '+1 life', '#ff5fb0'); }
        else { pl.extraJump = 15; K.pop(pl.x * TILE, (pl.y - 1.6) * TILE, 'Double jump!', '#9d5cff'); }
      }
    }
    for (const b of bumps) b.t -= dt;
    bumps = bumps.filter((b) => b.t > 0);
    if (K.has('timer')) {
      timeLeft -= dt;
      if (timeLeft <= 0) { timeLeft = 60; hurt(); K.banner('Time up!'); if (K.state !== 'play') return; }
    }
    if (pl.x >= flagX && !(boss && boss.alive)) {
      celebrate = 1.6;
      const bonus = 100 + (K.has('timer') ? Math.floor(timeLeft) * 5 : 0);
      K.add(bonus, flagX * TILE, (ROWS - 6) * TILE, '#7dff9a');
      K.sfx('level');
      for (let k = 0; k < 4; k++) K.burst(flagX * TILE, (ROWS - 7) * TILE, ['#ffd426', '#ff4f9a', '#46d9ef', '#2fd162'][k], 16, 300, 1.2, 5);
    }
    const want = pl.x * TILE - K.W * 0.4;
    camX += (Math.max(0, Math.min(COLS * TILE - K.W, want)) - camX) * Math.min(1, dt * 8);
    K.hud({ info: `${LEVELS > 1 ? `Level ${K.level}` : ''}${K.has('timer') ? `${LEVELS > 1 ? ' · ' : ''}${Math.ceil(timeLeft)} s` : ''}` });
  }
  function idle() {
    if (!built) { build(1); spawn(); }
  }
  function resize() { TILE = K.H / ROWS; }

  function drawTile(c, t, x, y, s, above, col, row) {
    if (t === 1) {
      c.fillStyle = K.T.dirt;
      c.fillRect(x, y, s + 1, s + 1);
      c.fillStyle = K.shade(K.T.dirt, -0.18);
      if ((col + row) % 2 === 0) c.fillRect(x + s * 0.2, y + s * 0.55, s * 0.18, s * 0.12);
      else c.fillRect(x + s * 0.6, y + s * 0.3, s * 0.14, s * 0.12);
      if (!above) {
        c.fillStyle = K.T.ground;
        c.fillRect(x, y, s + 1, s * 0.32);
        c.fillStyle = K.shade(K.T.ground, -0.15);
        c.fillRect(x, y + s * 0.26, s + 1, s * 0.08);
        if (theme === 'candy') { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x + s * 0.3, y + s * 0.3, s * 0.1, 0, 6.29); c.arc(x + s * 0.75, y + s * 0.32, s * 0.08, 0, 6.29); c.fill(); }
        if (theme === 'lava') { c.fillStyle = '#ff5a1f'; c.fillRect(x + s * 0.2, y + s * 0.3, s * 0.05, s * 0.4); }
      }
    } else if (t === 2) {
      c.fillStyle = theme === 'candy' ? '#ff9fd6' : theme === 'space' ? '#5b6382' : theme === 'snow' ? '#a9c8ea' : '#c0643b';
      c.fillRect(x, y, s, s);
      c.strokeStyle = 'rgba(0,0,0,0.25)';
      c.lineWidth = 2;
      c.strokeRect(x + 1, y + 1, s - 2, s - 2);
      c.beginPath();
      c.moveTo(x, y + s / 2); c.lineTo(x + s, y + s / 2);
      c.moveTo(x + s / 2, y); c.lineTo(x + s / 2, y + s / 2);
      c.moveTo(x + s / 4, y + s / 2); c.lineTo(x + s / 4, y + s);
      c.moveTo(x + s * 0.75, y + s / 2); c.lineTo(x + s * 0.75, y + s);
      c.stroke();
    } else if (t === 3 || t === 4) {
      c.fillStyle = t === 3 ? K.T.accent || '#ffd426' : K.shade(K.T.dirt, -0.2);
      K.rr(c, x + 1, y + 1, s - 2, s - 2, s * 0.15); c.fill();
      c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 2; c.stroke();
      if (t === 3) K.text(c, '?', x + s / 2, y + s / 2 + 1, Math.round(s * 0.6), '#ffffff');
    } else if (t === 5) {
      c.fillStyle = theme === 'candy' ? '#ffffff' : theme === 'space' ? '#7b84a8' : theme === 'snow' ? '#dff1ff' : '#a0703f';
      K.rr(c, x, y, s + 1, s * 0.35, s * 0.12); c.fill();
      c.fillStyle = 'rgba(0,0,0,0.18)';
      c.fillRect(x, y + s * 0.26, s + 1, s * 0.09);
    } else if (t === 6) {
      c.fillStyle = '#ff5a1f';
      c.fillRect(x, y + s * 0.3, s + 1, s * 0.7);
      c.fillStyle = '#ffb02e';
      c.fillRect(x, y + s * 0.3 + Math.sin(K.time * 4 + col) * 3, s + 1, s * 0.12);
    }
  }
  function draw(c) {
    TILE = K.H / ROWS;
    if (!built) { build(1); spawn(); }
    const s = TILE;
    K.backdrop(c, camX, true, K.H - s * 3);
    c.save();
    c.translate(-Math.round(camX), 0);
    const first = Math.max(0, Math.floor(camX / s) - 1);
    const last = Math.min(COLS - 1, Math.ceil((camX + K.W) / s) + 1);
    for (let r = 0; r < ROWS; r++) {
      for (let col = first; col <= last; col++) {
        const t = map[r][col];
        if (!t) continue;
        const bump = bumps.find((b) => b.c === col && b.r === r);
        drawTile(c, t, col * s, r * s - (bump ? Math.sin(bump.t * 15) * s * 0.25 : 0), s, r > 0 && map[r - 1][col] >= 1 && map[r - 1][col] <= 4, col, r);
      }
    }
    // The flag at the end.
    const fx = flagX * s;
    const fy = (ROWS - 2) * s;
    c.fillStyle = '#e8edf5';
    c.fillRect(fx - 3, fy - s * 6, 6, s * 6);
    c.beginPath(); c.arc(fx, fy - s * 6, 7, 0, 6.29); c.fillStyle = '#ffd426'; c.fill();
    const wave = Math.sin(K.time * 6) * 6;
    c.beginPath();
    c.moveTo(fx + 3, fy - s * 5.8 + (celebrate > 0 ? s * 3 : 0));
    c.quadraticCurveTo(fx + s * 0.9, fy - s * 5.6 + wave + (celebrate > 0 ? s * 3 : 0), fx + s * 1.6, fy - s * 5.3 + (celebrate > 0 ? s * 3 : 0));
    c.lineTo(fx + 3, fy - s * 4.8 + (celebrate > 0 ? s * 3 : 0));
    c.fillStyle = boss && boss.alive ? '#7b8494' : K.color;
    c.fill();
    for (const co of coins) if (!co.taken && co.x * s > camX - s && co.x * s < camX + K.W + s) drawCoin(c, co.x * s, co.y * s, s * 0.3, K.time);
    for (const it of items) if (!it.taken) drawPower(c, K, it.kind, it.x * s, (it.y - 0.4) * s, s * 0.4, K.time);
    for (const f of foes) {
      if (!f.alive && f.squash > 0.5) continue;
      const fw = f.w * s;
      const fh = f.h * s * (f.alive ? 1 + Math.sin(K.time * 10 + f.x) * 0.05 : Math.max(0.15, 1 - f.squash * 3));
      const x = f.x * s;
      const y = f.y * s;
      if (f.boss && f.inv > 0 && Math.floor(K.time * 14) % 2) c.globalAlpha = 0.5;
      c.fillStyle = foeColor;
      c.beginPath();
      c.moveTo(x - fw / 2, y);
      c.quadraticCurveTo(x - fw / 2, y - fh, x, y - fh);
      c.quadraticCurveTo(x + fw / 2, y - fh, x + fw / 2, y);
      c.closePath();
      c.fill();
      c.fillStyle = K.shade(foeColor, -0.35);
      c.fillRect(x - fw * 0.42, y - fh * 0.12, fw * 0.3, fh * 0.12);
      c.fillRect(x + fw * 0.12, y - fh * 0.12, fw * 0.3, fh * 0.12);
      const look = Math.sign(pl.x - f.x) * fw * 0.04;
      for (const ex of [-0.17, 0.17]) {
        c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x + ex * fw, y - fh * 0.55, fw * 0.12, 0, 6.29); c.fill();
        c.fillStyle = '#16161d'; c.beginPath(); c.arc(x + ex * fw + look, y - fh * 0.53, fw * 0.06, 0, 6.29); c.fill();
      }
      c.strokeStyle = '#16161d'; c.lineWidth = Math.max(2, fw * 0.05);
      c.beginPath(); c.moveTo(x - fw * 0.3, y - fh * 0.75); c.lineTo(x - fw * 0.08, y - fh * 0.66); c.moveTo(x + fw * 0.3, y - fh * 0.75); c.lineTo(x + fw * 0.08, y - fh * 0.66); c.stroke();
      if (f.boss) {
        c.fillStyle = '#ffd426';
        c.beginPath();
        c.moveTo(x - fw * 0.3, y - fh * 0.95); c.lineTo(x - fw * 0.3, y - fh * 1.2); c.lineTo(x - fw * 0.15, y - fh * 1.05); c.lineTo(x, y - fh * 1.25); c.lineTo(x + fw * 0.15, y - fh * 1.05); c.lineTo(x + fw * 0.3, y - fh * 1.2); c.lineTo(x + fw * 0.3, y - fh * 0.95);
        c.fill();
        for (let k = 0; k < 3; k++) { c.fillStyle = k < f.hp ? '#ff5f7a' : 'rgba(0,0,0,0.3)'; c.beginPath(); c.arc(x - s * 0.5 + k * s * 0.5, y - fh * 1.45, s * 0.16, 0, 6.29); c.fill(); }
      }
      c.globalAlpha = 1;
    }
    const pose = celebrate > 0 ? 'jump' : !pl.onGround ? 'jump' : Math.abs(pl.vx) > 0.6 ? 'run' : 'idle';
    if (pl.star > 0 && !K.SAFE) { c.fillStyle = `hsla(${(K.time * 600) % 360},100%,60%,0.35)`; c.beginPath(); c.arc(pl.x * s, (pl.y - 0.5) * s, s * 0.9, 0, 6.29); c.fill(); }
    drawCritter(c, K, K.PLAN.player, pl.x * s, pl.y * s, s * 1.1, K.color, pl.face, K.time, pl.inv > 0 ? 'hurt' : pose);
    K.drawFx(c);
    c.restore();
  }

  return {
    controls: { left: ['left', 'right'], right: [['action', 'Jump']] },
    help: ['← → or A D: run', 'Space or ↑: jump' + (K.has('double jump') ? ' (twice for a double jump)' : ''), 'Jump on enemies, reach the flag' + (LEVELS > 1 ? `, finish all ${LEVELS} levels` : '')],
    reset,
    update,
    idle,
    resize,
    draw,
  };
}

export function runner(K) {
  const theme = K.PLAN.theme;
  const GROUND_KINDS = { desert: 'cactus', city: 'cone', jungle: 'log', snow: 'snowman', lava: 'rock', day: 'crate', night: 'crate' };
  const FLY_KINDS = { desert: 'bird', city: 'drone', jungle: 'bird', snow: 'bird', lava: 'fireball', day: 'bird', night: 'bat' };
  let U = 40;
  let GY = 400;
  let X = 120;
  let pl = null;
  let obs = [];
  let coins = [];
  let items = [];
  let speed = 0;
  let dist = 0;
  let meters = 0;
  let spawnIn = 0;
  let scroll = 0;
  let shield = false;
  let magnet = 0;
  let duckFor = 0;

  function layout() {
    U = Math.min(K.H / 11, K.W / 12);
    GY = K.H * 0.8;
    X = Math.max(U * 2.5, K.W * 0.2);
  }
  function reset() {
    layout();
    pl = { y: 0, vy: 0, onGround: true, jumps: 0, inv: 0 };
    obs = [];
    coins = [];
    items = [];
    speed = 8 * K.speed;
    dist = 0;
    meters = 0;
    spawnIn = 1.2;
    shield = false;
    magnet = 0;
    duckFor = 0;
  }
  function spawn() {
    const x = K.W / U + 2;
    const fly = dist > 120 && K.rand() < 0.28;
    if (fly) {
      const high = K.rand() < 0.5;
      obs.push({ x, y: high ? 1.9 : 1.25, w: 0.9, h: 0.6, fly: true, kind: FLY_KINDS[theme] || 'bird' });
    } else {
      const big = K.rand() < 0.35 + Math.min(0.3, dist / 3000);
      const w = big ? 0.9 : 0.7;
      const h = big ? 1.5 : 1.05;
      obs.push({ x, y: 0, w, h, fly: false, kind: GROUND_KINDS[theme] || 'crate' });
      if (big && K.rand() < 0.3 * K.diff && dist > 300) obs.push({ x: x + 1, y: 0, w: 0.7, h: 1.05, fly: false, kind: GROUND_KINDS[theme] || 'crate' });
    }
    if (K.has('coins') && K.rand() < 0.6) for (let k = 0; k < 5; k++) coins.push({ x: x + (fly ? 3 : -0.3) + k * 0.7 - 1.4, y: fly ? 0.6 : 1.8 + Math.sin((k / 4) * Math.PI) * 1.2 });
    const r = K.rand();
    if (r < 0.06 && K.has('shield') && !shield) items.push({ x: x + 4, y: 1.6, kind: 'shield' });
    else if (r < 0.12 && K.has('magnet')) items.push({ x: x + 4, y: 1.6, kind: 'magnet' });
    else if (r < 0.15 && K.startLives > 1) items.push({ x: x + 4, y: 1.6, kind: 'life' });
    const density = Math.max(0.4, (K.PLAN.enemies || 5) / 5) * K.diff;
    spawnIn = Math.max(0.75, (1.1 + K.rand() * 1.3) / density) * Math.max(0.55, 8 / Math.max(8, speed / K.speed));
  }
  function update(dt) {
    layout();
    speed = Math.min(19 * K.speed, (8 + dist / 160) * K.speed);
    const step = speed * dt;
    dist += step;
    scroll += step * U;
    meters += step;
    while (meters >= 2) { meters -= 2; K.add(1); }
    if (K.pressed('action') || K.pressed('up') || K.pressed('tap')) {
      if (pl.onGround) { pl.vy = 17; pl.onGround = false; pl.jumps = 1; K.sfx('jump'); }
      else if (K.has('double jump') && pl.jumps < 2) { pl.vy = 15; pl.jumps = 2; K.sfx('jump'); K.burst(X, GY - pl.y * U, '#ffffff', 8, 120, 0.4, 3, 0); }
    }
    if (K.pressed('down') || K.pressed('swipe')) duckFor = 0.55;
    duckFor -= dt;
    const ducking = K.held('down') || duckFor > 0;
    if (!pl.onGround) {
      pl.vy -= (ducking ? 110 : 52) * dt;
      pl.y += pl.vy * dt;
      if (pl.y <= 0) { pl.y = 0; pl.vy = 0; pl.onGround = true; pl.jumps = 0; }
    }
    pl.inv = Math.max(0, pl.inv - dt);
    magnet = Math.max(0, magnet - dt);
    spawnIn -= dt;
    if (spawnIn <= 0) spawn();
    const px = X / U;
    const ph = ducking && pl.onGround ? 0.85 : 1.55;
    for (const o of obs) {
      o.x -= step;
      if (o.hit) continue;
      const sx = o.w * 0.38;
      if (Math.abs(o.x - px) < sx + 0.3 && pl.y < o.y + o.h * 0.85 && pl.y + ph > o.y + 0.12) {
        o.hit = true;
        if (pl.inv > 0) continue;
        if (shield) { shield = false; K.sfx('bounce'); K.pop(X, GY - 2.5 * U, 'Shield!', '#7fd0ff'); K.burst(o.x * U, GY - (o.y + 0.5) * U, '#7fd0ff', 16, 220); continue; }
        K.burst(X, GY - U, '#ffffff', 16, 260, 0.6, 5);
        if (K.hurt()) return;
        pl.inv = 1.8;
      }
    }
    obs = obs.filter((o) => o.x > -3);
    for (const co of coins) {
      co.x -= step;
      if (co.taken) continue;
      if (magnet > 0 && Math.abs(co.x - px) < 5) { co.x += (px - co.x) * Math.min(1, dt * 8); co.y += (pl.y + 0.8 - co.y) * Math.min(1, dt * 8); }
      if (Math.abs(co.x - px) < 0.55 && co.y > pl.y - 0.2 && co.y < pl.y + ph + 0.3) { co.taken = true; K.add(5); K.sfx('coin'); K.burst(co.x * U, GY - co.y * U, '#ffd426', 5, 80, 0.3, 3, 0); }
    }
    coins = coins.filter((co) => co.x > -2 && !co.taken);
    for (const it of items) {
      it.x -= step;
      if (!it.taken && Math.abs(it.x - px) < 0.7 && it.y > pl.y - 0.4 && it.y < pl.y + ph + 0.5) {
        it.taken = true;
        K.sfx('power');
        if (it.kind === 'shield') shield = true;
        else if (it.kind === 'magnet') magnet = 10;
        else K.gainLife();
        K.pop(X, GY - 2.6 * U, it.kind === 'shield' ? 'Shield!' : it.kind === 'magnet' ? 'Coin magnet!' : '+1 life', '#ffffff');
      }
    }
    items = items.filter((it) => it.x > -2 && !it.taken);
    K.hud({ info: `${Math.floor(dist / 2)} m` });
  }
  function idle(dt) {
    layout();
    scroll += 5 * U * dt;
    if (!pl) reset();
  }
  function drawObstacle(c, o) {
    const x = o.x * U;
    const base = GY - o.y * U;
    const w = o.w * U;
    const h = o.h * U;
    const k = o.kind;
    if (k === 'cactus') {
      c.fillStyle = '#3f8a3a';
      K.rr(c, x - w * 0.18, base - h, w * 0.36, h, w * 0.18); c.fill();
      K.rr(c, x - w * 0.5, base - h * 0.75, w * 0.22, h * 0.4, w * 0.11); c.fill();
      K.rr(c, x + w * 0.28, base - h * 0.85, w * 0.22, h * 0.45, w * 0.11); c.fill();
      c.fillRect(x - w * 0.5, base - h * 0.42, w * 0.4, w * 0.16); c.fillRect(x + w * 0.1, base - h * 0.5, w * 0.4, w * 0.16);
    } else if (k === 'cone') {
      c.fillStyle = '#ff8c1a'; c.beginPath(); c.moveTo(x, base - h); c.lineTo(x + w * 0.45, base); c.lineTo(x - w * 0.45, base); c.fill();
      c.fillStyle = '#ffffff'; c.fillRect(x - w * 0.22, base - h * 0.55, w * 0.44, h * 0.12);
      c.fillStyle = '#2a2d36'; c.fillRect(x - w * 0.55, base - h * 0.08, w * 1.1, h * 0.08);
    } else if (k === 'log') {
      c.fillStyle = '#7a5230'; K.rr(c, x - w / 2, base - h, w, h, w * 0.2); c.fill();
      c.fillStyle = '#a8743f'; c.beginPath(); c.ellipse(x, base - h + w * 0.2, w * 0.4, w * 0.18, 0, 0, 6.29); c.fill();
      c.fillStyle = '#2f7f34'; c.beginPath(); c.arc(x + w * 0.2, base - h * 0.6, w * 0.15, 0, 6.29); c.fill();
    } else if (k === 'snowman') {
      c.fillStyle = '#ffffff';
      c.beginPath(); c.arc(x, base - h * 0.28, w * 0.5, 0, 6.29); c.fill();
      c.beginPath(); c.arc(x, base - h * 0.72, w * 0.34, 0, 6.29); c.fill();
      c.fillStyle = '#16161d'; c.fillRect(x - w * 0.12, base - h * 0.8, w * 0.06, w * 0.06); c.fillRect(x + w * 0.06, base - h * 0.8, w * 0.06, w * 0.06);
      c.fillStyle = '#ff8c1a'; c.beginPath(); c.moveTo(x, base - h * 0.72); c.lineTo(x - w * 0.35, base - h * 0.69); c.lineTo(x, base - h * 0.66); c.fill();
      c.fillStyle = '#d61f2a'; c.fillRect(x - w * 0.3, base - h * 0.55, w * 0.6, w * 0.1);
    } else if (k === 'rock') {
      c.fillStyle = '#4a2b22'; c.beginPath(); c.moveTo(x - w / 2, base); c.lineTo(x - w * 0.35, base - h * 0.8); c.lineTo(x + w * 0.1, base - h); c.lineTo(x + w / 2, base - h * 0.5); c.lineTo(x + w / 2, base); c.fill();
      c.fillStyle = '#ff5a1f'; c.fillRect(x - w * 0.1, base - h * 0.7, w * 0.08, h * 0.5);
    } else if (k === 'crate') {
      c.fillStyle = '#b07a3f'; c.fillRect(x - w / 2, base - h, w, h);
      c.strokeStyle = '#7a5230'; c.lineWidth = Math.max(2, w * 0.08); c.strokeRect(x - w / 2 + 2, base - h + 2, w - 4, h - 4);
      c.beginPath(); c.moveTo(x - w / 2 + 3, base - h + 3); c.lineTo(x + w / 2 - 3, base - 3); c.stroke();
    } else if (k === 'fireball') {
      const r = w * 0.4;
      c.fillStyle = 'rgba(255,90,31,0.5)'; c.beginPath(); c.arc(x + r * 0.6, base - h / 2, r * 1.3, 0, 6.29); c.fill();
      c.fillStyle = '#ffb02e'; c.beginPath(); c.arc(x, base - h / 2, r, 0, 6.29); c.fill();
      c.fillStyle = '#fff3b0'; c.beginPath(); c.arc(x - r * 0.2, base - h / 2, r * 0.5, 0, 6.29); c.fill();
    } else if (k === 'drone') {
      c.fillStyle = '#2a2d36'; K.rr(c, x - w * 0.3, base - h * 0.7, w * 0.6, h * 0.5, 4); c.fill();
      c.fillRect(x - w * 0.6, base - h * 0.85, w * 1.2, h * 0.1);
      c.fillStyle = 'rgba(200,210,230,0.7)';
      for (const sx of [-0.6, 0.6]) c.fillRect(x + sx * w - w * 0.25 * Math.abs(Math.sin(K.time * 40)), base - h * 0.95, w * 0.5 * Math.abs(Math.sin(K.time * 40)), h * 0.08);
      c.fillStyle = Math.sin(K.time * 8) > 0 ? '#ff3b47' : '#5a1016'; c.beginPath(); c.arc(x, base - h * 0.45, w * 0.08, 0, 6.29); c.fill();
    } else {
      // Flying things come at the player, so they face left.
      c.save();
      c.translate(x, base - h / 2);
      c.scale(-1, 1);
      drawFlyer(c, K, k === 'bat' ? 'bat' : 'bird', 0, 0, w * 1.2, k === 'bat' ? '#8a5fc0' : '#e8473f', K.time, 0);
      c.restore();
    }
  }
  function draw(c) {
    layout();
    K.backdrop(c, scroll, true, GY);
    c.fillStyle = K.T.ground;
    c.fillRect(0, GY, K.W, K.H - GY);
    c.fillStyle = K.shade(K.T.ground, -0.15);
    const off = scroll % (U * 2);
    for (let x = -off; x < K.W; x += U * 2) c.fillRect(x, GY + U * 0.3, U, U * 0.12);
    c.fillStyle = K.T.dirt;
    c.fillRect(0, GY + U * 0.8, K.W, K.H - GY);
    c.fillStyle = K.shade(K.T.ground, 0.15);
    c.fillRect(0, GY, K.W, 3);
    if (!pl) return;
    for (const co of coins) drawCoin(c, co.x * U, GY - co.y * U, U * 0.26, K.time);
    for (const it of items) drawPower(c, K, it.kind, it.x * U, GY - it.y * U, U * 0.38, K.time);
    for (const o of obs) drawObstacle(c, o);
    const ducking = (K.held('down') || duckFor > 0) && pl.onGround && K.state === 'play';
    const pose = !pl.onGround ? 'jump' : ducking ? 'duck' : K.state === 'play' ? 'run' : 'idle';
    c.fillStyle = 'rgba(0,0,0,0.22)';
    c.beginPath(); c.ellipse(X, GY + 2, U * 0.5 / (1 + pl.y * 0.3), U * 0.12, 0, 0, 6.29); c.fill();
    drawCritter(c, K, K.PLAN.player, X, GY - pl.y * U, U * 1.6, K.color, 1, K.time, pl.inv > 0 ? (pl.onGround ? 'hurt' : 'jump') : pose);
    if (shield) { c.strokeStyle = 'rgba(120,200,255,0.85)'; c.lineWidth = 3; c.beginPath(); c.arc(X, GY - pl.y * U - U * 0.8, U * 1.1, 0, 6.29); c.stroke(); }
    if (magnet > 0) { c.strokeStyle = 'rgba(255,80,90,0.5)'; c.lineWidth = 2; c.beginPath(); c.arc(X, GY - pl.y * U - U * 0.8, U * (1.3 + Math.sin(K.time * 8) * 0.1), 0, 6.29); c.stroke(); }
    K.drawFx(c);
  }

  return {
    controls: { left: [['down', 'Duck']], right: [['action', 'Jump']] },
    help: ['Space, ↑ or tap: jump' + (K.has('double jump') ? ' (again in the air: double jump)' : ''), '↓ or S: duck under things that fly', 'Run as far as you can'],
    reset,
    update,
    idle,
    resize: layout,
    draw,
  };
}
