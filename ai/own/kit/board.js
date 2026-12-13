// The kit's games seen from above: snake, brick breaker, pong, a maze and a memory
// game. Copied into the game page as they are, so they use only K and the kit's draw
// functions (and the page itself, for a few things like extra keys).

export function snake(K) {
  const kind = K.PLAN.player;
  const theme = K.PLAN.theme;
  const BOARD = {
    day: ['#a8e06a', '#9cd65e'], night: ['#1d2b4a', '#1a2643'], neon: ['#120428', '#170733'], retro: ['#1b0f33', '#22143f'],
    jungle: ['#4f9a3c', '#478f35'], candy: ['#ffe0f1', '#ffd3ea'], space: ['#0d1030', '#111538'],
  }[theme] || ['#a8e06a', '#9cd65e'];
  const DIRS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
  let cols = 20;
  let rows = 14;
  let cell = 30;
  let ox = 0;
  let oy = 0;
  let body = [];
  let prev = [];
  let dir = [1, 0];
  let queue = [];
  let acc = 0;
  let interval = 0.14;
  let grow = 0;
  let food = null;
  let gold = null;
  let goldT = 0;
  let walls = new Set();

  function layout() {
    cell = Math.max(8, Math.floor(Math.min((K.W - 24) / cols, (K.H - 96) / rows)));
    ox = Math.floor((K.W - cols * cell) / 2);
    oy = Math.floor(64 + (K.H - 72 - rows * cell) / 2);
  }
  const free = (x, y) => !walls.has(x + ',' + y) && !body.some((p) => p.x === x && p.y === y) && !(food && food.x === x && food.y === y) && !(gold && gold.x === x && gold.y === y);
  function freeCell() {
    for (let k = 0; k < 800; k++) {
      const x = Math.floor(K.rand() * cols);
      const y = Math.floor(K.rand() * rows);
      if (free(x, y)) return { x, y };
    }
    return null;
  }
  function spawnSnake() {
    const cx = Math.floor(cols / 2) - 2;
    const cy = Math.floor(rows / 2);
    body = [];
    for (let i = 0; i < 4; i++) body.push({ x: cx - i, y: cy });
    prev = body.map((p) => ({ x: p.x, y: p.y }));
    dir = [1, 0];
    queue = [];
    acc = 0;
    grow = 0;
  }
  function reset() {
    if (K.W >= K.H) { rows = 15; cols = Math.max(14, Math.min(30, Math.round((rows * (K.W - 24)) / (K.H - 96)))); }
    else { cols = 14; rows = Math.max(14, Math.min(26, Math.round((cols * (K.H - 96)) / (K.W - 24)))); }
    layout();
    walls = new Set();
    spawnSnake();
    if (K.has('walls')) {
      const cy = Math.floor(rows / 2);
      for (let k = 0; k < 4; k++) {
        const across = K.rand() < 0.5;
        const len = 3 + Math.floor(K.rand() * 3);
        const x0 = 2 + Math.floor(K.rand() * (cols - 4 - (across ? len : 0)));
        const y0 = 2 + Math.floor(K.rand() * (rows - 4 - (across ? 0 : len)));
        for (let i = 0; i < len; i++) {
          const x = x0 + (across ? i : 0);
          const y = y0 + (across ? 0 : i);
          if (Math.abs(y - cy) > 1) walls.add(x + ',' + y);
        }
      }
    }
    interval = 0.14 / K.speed;
    food = null;
    gold = null;
    goldT = 8 + K.rand() * 8;
    food = freeCell();
  }
  function crash() {
    const h = body[0];
    K.burst(ox + (h.x + 0.5) * cell, oy + (h.y + 0.5) * cell, K.color, 24, 260, 0.7, 5, 0);
    if (K.hurt()) return;
    spawnSnake();
  }
  function eat(at, points) {
    const x = ox + (at.x + 0.5) * cell;
    const y = oy + (at.y + 0.5) * cell;
    K.add(points, x, y - cell * 0.4, points > 10 ? '#ffd426' : undefined);
    K.burst(x, y, points > 10 ? '#ffd426' : '#ff3b47', 12, 160, 0.45, 4, 0);
    K.sfx(points > 10 ? 'power' : 'eat');
    if (K.has('speed up')) interval = Math.max(0.055, interval * 0.97);
  }
  function update(dt) {
    layout();
    for (const name in DIRS) {
      if (!K.pressed(name)) continue;
      const d = DIRS[name];
      const last = queue.length ? queue[queue.length - 1] : dir;
      if ((last[0] === -d[0] && last[1] === -d[1]) || (last[0] === d[0] && last[1] === d[1])) continue;
      if (queue.length < 3) queue.push(d);
    }
    if (gold) { gold.t -= dt; if (gold.t <= 0) gold = null; }
    else if (K.has('golden apples')) {
      goldT -= dt;
      if (goldT <= 0) { goldT = 10 + K.rand() * 10; const c = freeCell(); if (c) gold = { x: c.x, y: c.y, t: 6 }; }
    }
    acc += dt;
    if (acc < interval) return;
    acc = Math.min(acc - interval, interval);
    if (queue.length) dir = queue.shift();
    let nx = body[0].x + dir[0];
    let ny = body[0].y + dir[1];
    if (!K.has('walls')) { nx = (nx + cols) % cols; ny = (ny + rows) % rows; }
    const hitWall = nx < 0 || ny < 0 || nx >= cols || ny >= rows || walls.has(nx + ',' + ny);
    const hitSelf = body.some((p, i) => p.x === nx && p.y === ny && (i < body.length - 1 || grow > 0));
    if (hitWall || hitSelf) { crash(); return; }
    prev = body.map((p) => ({ x: p.x, y: p.y }));
    body.unshift({ x: nx, y: ny });
    if (grow > 0) grow -= 1;
    else body.pop();
    if (food && nx === food.x && ny === food.y) { eat(food, 10); grow += 1; food = null; food = freeCell(); }
    if (gold && nx === gold.x && ny === gold.y) { eat(gold, 50); grow += 3; gold = null; }
    if (kind === 'train' && !K.SAFE && K.rand() < 0.5) K.burst(ox + (nx + 0.5) * cell, oy + (ny + 0.2) * cell, 'rgba(240,240,240,0.7)', 2, 30, 0.8, cell * 0.25, -40);
    if (body.length >= cols * rows - walls.size) K.won();
    K.hud({ info: `Length ${body.length}` });
  }
  function idle() {
    if (!body.length) reset();
  }
  function apple(c, x, y, r, golden) {
    c.fillStyle = golden ? '#ffc72e' : '#ff3b47';
    c.beginPath(); c.arc(x - r * 0.35, y, r * 0.75, 0, 6.29); c.arc(x + r * 0.35, y, r * 0.75, 0, 6.29); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.55)';
    c.beginPath(); c.arc(x - r * 0.45, y - r * 0.3, r * 0.22, 0, 6.29); c.fill();
    c.strokeStyle = '#6b4a2e'; c.lineWidth = Math.max(2, r * 0.18);
    c.beginPath(); c.moveTo(x, y - r * 0.55); c.lineTo(x + r * 0.1, y - r * 1.05); c.stroke();
    c.fillStyle = '#2fbf4a';
    c.beginPath(); c.ellipse(x + r * 0.38, y - r * 0.92, r * 0.34, r * 0.16, -0.5, 0, 6.29); c.fill();
  }
  function draw(c) {
    layout();
    K.backdrop(c, 0, false);
    const bw = cols * cell;
    const bh = rows * cell;
    c.fillStyle = 'rgba(0,0,0,0.28)';
    K.rr(c, ox - 7, oy - 7, bw + 14, bh + 14, 12); c.fill();
    const lines = theme === 'neon' || theme === 'retro';
    c.fillStyle = BOARD[0];
    c.fillRect(ox, oy, bw, bh);
    if (lines) {
      c.strokeStyle = K.rgba(K.T.accent, 0.12);
      c.lineWidth = 1;
      c.beginPath();
      for (let x = 0; x <= cols; x++) { c.moveTo(ox + x * cell, oy); c.lineTo(ox + x * cell, oy + bh); }
      for (let y = 0; y <= rows; y++) { c.moveTo(ox, oy + y * cell); c.lineTo(ox + bw, oy + y * cell); }
      c.stroke();
    } else {
      c.fillStyle = BOARD[1];
      for (let y = 0; y < rows; y++) for (let x = (y % 2); x < cols; x += 2) c.fillRect(ox + x * cell, oy + y * cell, cell, cell);
    }
    if (K.has('walls')) {
      c.strokeStyle = K.T.dark ? K.T.accent : '#6b4a2e';
      c.lineWidth = 4;
      K.glow(c, K.T.accent, 12);
      K.rr(c, ox - 3, oy - 3, bw + 6, bh + 6, 6); c.stroke();
      c.fillStyle = K.T.dark ? K.shade(K.T.accent, -0.35) : '#8a6a4a';
      for (const w of walls) {
        const [x, y] = w.split(',').map(Number);
        K.rr(c, ox + x * cell + 1, oy + y * cell + 1, cell - 2, cell - 2, cell * 0.2); c.fill();
      }
      K.noGlow(c);
    }
    if (food) apple(c, ox + (food.x + 0.5) * cell, oy + (food.y + 0.55) * cell, cell * 0.42, false);
    if (gold && (gold.t > 2 || Math.floor(K.time * 8) % 2)) {
      const gx = ox + (gold.x + 0.5) * cell;
      const gy = oy + (gold.y + 0.55) * cell;
      c.fillStyle = 'rgba(255,215,60,0.3)';
      c.beginPath(); c.arc(gx, gy, cell * (0.7 + 0.1 * Math.sin(K.time * 8)), 0, 6.29); c.fill();
      apple(c, gx, gy, cell * 0.45, true);
    }
    if (!body.length) return;
    // The snake, sliding smoothly between squares.
    const t = K.state === 'play' ? Math.min(1, acc / interval) : 1;
    const pts = body.map((p, i) => {
      const f = prev[Math.min(i, prev.length - 1)] || p;
      if (Math.abs(f.x - p.x) > 1 || Math.abs(f.y - p.y) > 1) return { x: ox + (p.x + 0.5) * cell, y: oy + (p.y + 0.5) * cell };
      return { x: ox + (f.x + (p.x - f.x) * t + 0.5) * cell, y: oy + (f.y + (p.y - f.y) * t + 0.5) * cell };
    });
    const dark = K.shade(K.color, -0.3);
    const light = K.shade(K.color, 0.35);
    K.glow(c, K.color, 14);
    if (kind === 'train') {
      for (let i = pts.length - 1; i >= 1; i--) {
        const p = pts[i];
        const q = pts[i - 1];
        if (Math.hypot(p.x - q.x, p.y - q.y) < cell * 1.5) { c.strokeStyle = '#2a2d36'; c.lineWidth = cell * 0.12; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); c.stroke(); }
        c.fillStyle = i % 2 ? K.color : light;
        K.rr(c, p.x - cell * 0.4, p.y - cell * 0.4, cell * 0.8, cell * 0.8, cell * 0.15); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.6)';
        c.fillRect(p.x - cell * 0.25, p.y - cell * 0.25, cell * 0.5, cell * 0.18);
      }
    } else if (kind === 'worm') {
      for (let i = pts.length - 1; i >= 1; i--) {
        const p = pts[i];
        c.fillStyle = i % 2 ? '#ff9fb8' : '#ff8aa8';
        c.beginPath(); c.arc(p.x, p.y, cell * (0.42 - (i / pts.length) * 0.08), 0, 6.29); c.fill();
        c.strokeStyle = 'rgba(160,50,80,0.35)'; c.lineWidth = 2;
        c.beginPath(); c.arc(p.x, p.y, cell * 0.25, 0, 6.29); c.stroke();
      }
    } else {
      c.lineCap = 'round';
      c.lineJoin = 'round';
      for (let i = pts.length - 1; i >= 1; i--) {
        const p = pts[i];
        const q = pts[i - 1];
        if (Math.hypot(p.x - q.x, p.y - q.y) > cell * 1.5) continue;
        c.strokeStyle = i % 2 ? K.color : K.shade(K.color, -0.12);
        c.lineWidth = cell * (0.78 - (i / pts.length) * 0.22);
        c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); c.stroke();
        if (kind === 'dragon' && i % 2 === 0) {
          c.fillStyle = '#ffd426';
          c.beginPath(); c.arc(p.x, p.y, cell * 0.12, 0, 6.29); c.fill();
        } else if (i % 3 === 0) {
          c.fillStyle = dark;
          c.beginPath(); c.arc(p.x, p.y, cell * 0.1, 0, 6.29); c.fill();
        }
      }
    }
    K.noGlow(c);
    // The head, looking where it's going.
    const h = pts[0];
    const d = queue.length && K.state === 'play' && t > 0.8 ? queue[0] : dir;
    c.save();
    c.translate(h.x, h.y);
    c.rotate(Math.atan2(d[1], d[0]));
    if (kind === 'train') {
      c.fillStyle = K.shade(K.color, -0.15);
      K.rr(c, -cell * 0.45, -cell * 0.42, cell * 0.9, cell * 0.84, cell * 0.18); c.fill();
      c.fillStyle = '#2a2d36';
      c.fillRect(cell * 0.05, -cell * 0.12, cell * 0.28, cell * 0.24);
      c.fillStyle = '#ffe27a';
      c.beginPath(); c.arc(cell * 0.42, 0, cell * 0.12, 0, 6.29); c.fill();
    } else {
      c.fillStyle = kind === 'worm' ? '#ff8aa8' : K.color;
      c.beginPath(); c.ellipse(cell * 0.05, 0, cell * 0.5, cell * 0.44, 0, 0, 6.29); c.fill();
      if (kind === 'dragon') {
        c.fillStyle = '#ffd426';
        for (const s of [-1, 1]) { c.beginPath(); c.moveTo(-cell * 0.2, s * cell * 0.3); c.lineTo(-cell * 0.55, s * cell * 0.55); c.lineTo(-cell * 0.05, s * cell * 0.4); c.fill(); }
      }
      for (const s of [-1, 1]) {
        c.fillStyle = '#ffffff'; c.beginPath(); c.arc(cell * 0.15, s * cell * 0.2, cell * 0.14, 0, 6.29); c.fill();
        c.fillStyle = '#16161d'; c.beginPath(); c.arc(cell * 0.2, s * cell * 0.2, cell * 0.07, 0, 6.29); c.fill();
      }
      if (kind !== 'worm' && Math.sin(K.time * 5) > 0.75) {
        c.strokeStyle = kind === 'dragon' ? '#ff8c1a' : '#ff3b47'; c.lineWidth = Math.max(2, cell * 0.07);
        c.beginPath(); c.moveTo(cell * 0.5, 0); c.lineTo(cell * 0.78, 0); c.lineTo(cell * 0.9, -cell * 0.08); c.moveTo(cell * 0.78, 0); c.lineTo(cell * 0.9, cell * 0.08); c.stroke();
      }
    }
    c.restore();
    K.drawFx(c);
  }

  return {
    controls: { left: ['left', 'right'], right: ['up', 'down'] },
    help: ['Arrow keys / WASD or swipe: turn', 'Eat the apples to grow' + (K.has('golden apples') ? ' (golden ones give more)' : ''), K.has('walls') ? 'Don\'t hit the walls or yourself' : 'Don\'t bite yourself'],
    reset,
    update,
    idle,
    resize: layout,
    draw,
  };
}

export function breakout(K) {
  const theme = K.PLAN.theme;
  const LEVELS = K.has('levels') ? 3 : 1;
  const PALETTES = {
    neon: ['#ff2bd6', '#ff6b3d', '#ffe066', '#7dff6b', '#00f0ff', '#9d5cff'],
    space: ['#ff5f7a', '#ffb347', '#ffe27a', '#7af0ff', '#8a9bff', '#c56cf0'],
    candy: ['#ff4f9a', '#ff9fd6', '#ffd426', '#46d9ef', '#9d5cff', '#7dffb0'],
    retro: ['#ff3b47', '#ff8c1a', '#ffee33', '#2fd162', '#2f80ff', '#9d5cff'],
    ocean: ['#ff7f6e', '#ffb347', '#fff1b8', '#7ff7ff', '#2bc4f0', '#5b8cff'],
    night: ['#ff6b8a', '#ffb06b', '#ffe27a', '#8affc1', '#7ab8ff', '#b48aff'],
  };
  const colors = PALETTES[theme] || PALETTES.neon;
  const POOL = [];
  if (K.has('powerups')) POOL.push('wide', 'slow');
  if (K.has('multiball') || K.has('powerups')) POOL.push('multi');
  if (K.has('lasers')) POOL.push('laser', 'laser');
  if (K.startLives > 1) POOL.push('life');
  const TOP = 56;
  let COLS = 10;
  let bricks = [];
  let balls = [];
  let items = [];
  let bolts = [];
  let paddle = null;
  let wide = 0;
  let slow = 0;
  let laser = 0;
  let fireT = 0;
  let lastPX = 0;
  let speedUp = 1;
  let serveT = 0;
  let clearT = 0;

  const baseSpeed = () => Math.max(300, Math.min(560, K.H * 0.72)) * K.speed * (0.9 + 0.1 * K.diff);
  function brickRect(b) {
    const bw = Math.min(96, (K.W - 40) / COLS);
    const bh = Math.max(16, Math.min(30, bw * 0.4));
    const x0 = (K.W - bw * COLS) / 2;
    return { x: x0 + b.c * bw + 2, y: TOP + 34 + b.r * (bh + 4), w: bw - 4, h: bh };
  }
  function build(level) {
    COLS = K.W < 560 ? 8 : 10;
    bricks = [];
    const add = (c, r, hp) => bricks.push({ c, r, hp, max: hp, color: colors[r % colors.length] });
    if (level === 1) {
      const rows = LEVELS === 1 ? 6 : 5;
      for (let r = 0; r < rows; r++) for (let c = 0; c < COLS; c++) add(c, r, r === 0 && K.diff >= 1 ? 2 : 1);
    } else if (level === 2) {
      for (let r = 0; r < 7; r++) for (let c = 0; c < COLS; c++) if (Math.abs(c - (COLS - 1) / 2) <= 7 - r - 0.5 && Math.abs(c - (COLS - 1) / 2) >= r * 0.5 - 1) add(c, r, r < 2 ? 2 : 1);
    } else {
      for (let r = 0; r < 7; r++) for (let c = 0; c < COLS; c++) if ((c + r) % 2 === 0 || r === 3) add(c, r, r === 3 ? 3 : r < 2 ? 2 : 1);
    }
  }
  function serve() {
    balls = [{ x: paddle.x, y: paddle.y - 18, vx: 0, vy: 0, r: 8, stuck: true, trail: [] }];
    serveT = 4;
  }
  function reset() {
    paddle = { x: K.W / 2, y: K.H - 46, w: Math.max(90, Math.min(160, K.W * 0.15)) };
    lastPX = K.pointer.x;
    items = [];
    bolts = [];
    wide = 0;
    slow = 0;
    laser = 0;
    speedUp = 1;
    clearT = 0;
    build(1);
    serve();
  }
  function launch(b) {
    const ang = (K.rand() - 0.5) * 0.9;
    const s = baseSpeed();
    b.vx = Math.sin(ang) * s;
    b.vy = -Math.cos(ang) * s;
    b.stuck = false;
  }
  function hitBrick(b, i) {
    b.hp -= 1;
    const r = brickRect(b);
    if (b.hp > 0) { K.sfx('bounce'); K.burst(r.x + r.w / 2, r.y + r.h / 2, '#ffffff', 4, 80, 0.3, 3, 0); return; }
    bricks.splice(i, 1);
    K.add(10 * b.max, r.x + r.w / 2, r.y);
    K.burst(r.x + r.w / 2, r.y + r.h / 2, b.color, 14, 220, 0.6, 5);
    K.sfx('brick');
    if (POOL.length && K.rand() < 0.13) items.push({ x: r.x + r.w / 2, y: r.y + r.h / 2, kind: POOL[Math.floor(K.rand() * POOL.length)] });
  }
  function update(dt) {
    paddle.y = K.H - 46;
    const pw = paddle.w * (wide > 0 ? 1.5 : 1);
    if (K.pointer.x !== lastPX) { paddle.x += (K.pointer.x - paddle.x) * Math.min(1, dt * 25); if (Math.abs(K.pointer.x - paddle.x) < 1) lastPX = K.pointer.x; }
    const dirX = (K.held('right') ? 1 : 0) - (K.held('left') ? 1 : 0);
    if (dirX) { paddle.x += dirX * Math.max(520, K.W * 1.1) * dt; lastPX = K.pointer.x; }
    paddle.x = Math.max(pw / 2, Math.min(K.W - pw / 2, paddle.x));
    wide = Math.max(0, wide - dt);
    slow = Math.max(0, slow - dt);
    laser = Math.max(0, laser - dt);
    if (clearT > 0) {
      clearT -= dt;
      if (clearT <= 0) {
        if (K.level >= LEVELS) { K.won(); return; }
        K.levelUp();
        build(K.level);
        items = [];
        bolts = [];
        serve();
      }
      return;
    }
    const launchNow = K.pressed('action') || K.pressed('up') || K.pressed('tap') || K.pressed('enter');
    serveT -= dt;
    for (const b of balls) if (b.stuck && (launchNow || serveT <= 0)) { launch(b); K.sfx('jump'); }
    if (laser > 0) {
      fireT -= dt;
      if (fireT <= 0) { fireT = 0.33; bolts.push({ x: paddle.x - pw * 0.4, y: paddle.y - 10 }, { x: paddle.x + pw * 0.4, y: paddle.y - 10 }); K.sfx('laser'); }
    }
    for (const bo of bolts) {
      bo.y -= K.H * 1.1 * dt;
      for (let i = 0; i < bricks.length; i++) {
        const r = brickRect(bricks[i]);
        if (bo.x > r.x && bo.x < r.x + r.w && bo.y > r.y && bo.y < r.y + r.h) { bo.gone = true; hitBrick(bricks[i], i); break; }
      }
    }
    bolts = bolts.filter((bo) => !bo.gone && bo.y > TOP);
    const mul = slow > 0 ? 0.7 : 1;
    for (const b of balls) {
      if (b.stuck) { b.x = paddle.x; b.y = paddle.y - 18; continue; }
      const steps = Math.max(1, Math.ceil((Math.hypot(b.vx, b.vy) * mul * dt) / (b.r * 0.7)));
      for (let s = 0; s < steps; s++) {
        b.x += (b.vx * mul * dt) / steps;
        b.y += (b.vy * mul * dt) / steps;
        if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); K.sfx('click'); }
        if (b.x > K.W - b.r) { b.x = K.W - b.r; b.vx = -Math.abs(b.vx); K.sfx('click'); }
        if (b.y < TOP + b.r) { b.y = TOP + b.r; b.vy = Math.abs(b.vy); K.sfx('click'); }
        if (b.vy > 0 && b.y + b.r >= paddle.y - 7 && b.y - b.r <= paddle.y + 7 && Math.abs(b.x - paddle.x) <= pw / 2 + b.r) {
          const rel = Math.max(-1, Math.min(1, (b.x - paddle.x) / (pw / 2)));
          speedUp = Math.min(1.45, speedUp + 0.02);
          const sp = baseSpeed() * speedUp;
          b.vx = Math.sin(rel * 1.05) * sp;
          b.vy = -Math.cos(rel * 1.05) * sp;
          b.y = paddle.y - 7 - b.r;
          K.sfx('bounce');
        }
        for (let i = 0; i < bricks.length; i++) {
          const r = brickRect(bricks[i]);
          const cx = Math.max(r.x, Math.min(b.x, r.x + r.w));
          const cy = Math.max(r.y, Math.min(b.y, r.y + r.h));
          if ((b.x - cx) ** 2 + (b.y - cy) ** 2 > b.r * b.r) continue;
          const ovX = r.w / 2 + b.r - Math.abs(b.x - (r.x + r.w / 2));
          const ovY = r.h / 2 + b.r - Math.abs(b.y - (r.y + r.h / 2));
          if (ovX < ovY) { b.vx = b.x < r.x + r.w / 2 ? -Math.abs(b.vx) : Math.abs(b.vx); b.x += b.vx > 0 ? ovX : -ovX; }
          else { b.vy = b.y < r.y + r.h / 2 ? -Math.abs(b.vy) : Math.abs(b.vy); b.y += b.vy > 0 ? ovY : -ovY; }
          hitBrick(bricks[i], i);
          break;
        }
      }
      if (Math.abs(b.vy) < baseSpeed() * 0.2) b.vy = (b.vy < 0 ? -1 : 1) * baseSpeed() * 0.2;
      if (!K.SAFE) { b.trail.push({ x: b.x, y: b.y }); if (b.trail.length > 8) b.trail.shift(); }
      if (b.y > K.H + b.r) b.gone = true;
    }
    balls = balls.filter((b) => !b.gone);
    if (!balls.length) {
      K.burst(paddle.x, paddle.y, K.color, 16, 220, 0.6, 4);
      if (K.hurt()) return;
      wide = 0;
      laser = 0;
      speedUp = 1;
      serve();
    }
    for (const it of items) {
      it.y += K.H * 0.24 * dt;
      if (it.y > paddle.y - 16 && it.y < paddle.y + 16 && Math.abs(it.x - paddle.x) < pw / 2 + 12) {
        it.gone = true;
        K.sfx('power');
        K.pop(paddle.x, paddle.y - 30, { wide: 'Wide paddle!', slow: 'Slow ball', multi: 'Multi ball!', laser: 'Lasers!', life: '+1 life' }[it.kind], '#ffffff');
        if (it.kind === 'wide') wide = 12;
        else if (it.kind === 'slow') slow = 10;
        else if (it.kind === 'laser') laser = 8;
        else if (it.kind === 'life') K.gainLife();
        else {
          const src = balls.find((b) => !b.stuck) || balls[0];
          for (const a of [-0.5, 0.5]) {
            const s = Math.hypot(src.vx, src.vy) || baseSpeed();
            balls.push({ x: src.x, y: src.y, vx: Math.sin(a) * s, vy: -Math.cos(a) * s, r: 8, stuck: false, trail: [] });
          }
        }
      }
    }
    items = items.filter((it) => !it.gone && it.y < K.H + 20);
    if (!bricks.length && clearT <= 0) {
      clearT = 1.4;
      K.add(100 * K.level, K.W / 2, K.H / 2, '#7dff9a');
      K.sfx('level');
      for (const b of balls) { b.vx = 0; b.vy = 0; b.stuck = true; }
    }
    K.hud({ info: LEVELS > 1 ? `Level ${K.level}` : '' });
  }
  function idle() {
    if (!paddle) reset();
  }
  function draw(c) {
    K.backdrop(c, 0, false);
    c.fillStyle = K.rgba(K.T.accent, 0.25);
    c.fillRect(0, TOP - 2, K.W, 2);
    for (const b of bricks) {
      const r = brickRect(b);
      K.glow(c, b.color, 12);
      c.fillStyle = b.color;
      K.rr(c, r.x, r.y, r.w, r.h, Math.min(6, r.h * 0.3)); c.fill();
      K.noGlow(c);
      c.fillStyle = 'rgba(255,255,255,0.35)';
      c.fillRect(r.x + 4, r.y + 3, r.w - 8, r.h * 0.22);
      c.fillStyle = 'rgba(0,0,0,0.22)';
      c.fillRect(r.x + 3, r.y + r.h * 0.78, r.w - 6, r.h * 0.18);
      if (b.max > 1) {
        c.fillStyle = 'rgba(0,0,0,0.25)';
        for (let k = 0; k < b.hp; k++) { c.beginPath(); c.arc(r.x + r.w / 2 + (k - (b.hp - 1) / 2) * 9, r.y + r.h / 2, 2.6, 0, 6.29); c.fill(); }
      }
    }
    for (const it of items) drawPower(c, K, it.kind, it.x, it.y, 14, K.time);
    c.fillStyle = '#ff5f7a';
    for (const bo of bolts) c.fillRect(bo.x - 2, bo.y - 8, 4, 14);
    if (paddle) {
      const pw = paddle.w * (wide > 0 ? 1.5 : 1);
      K.glow(c, K.color, 16);
      c.fillStyle = K.color;
      K.rr(c, paddle.x - pw / 2, paddle.y - 8, pw, 16, 8); c.fill();
      K.noGlow(c);
      c.fillStyle = 'rgba(255,255,255,0.45)';
      K.rr(c, paddle.x - pw / 2 + 6, paddle.y - 6, pw - 12, 4, 2); c.fill();
      if (laser > 0) { c.fillStyle = '#2a2d36'; c.fillRect(paddle.x - pw * 0.4 - 3, paddle.y - 16, 6, 9); c.fillRect(paddle.x + pw * 0.4 - 3, paddle.y - 16, 6, 9); }
    }
    for (const b of balls) {
      b.trail.forEach((p, i) => { c.fillStyle = K.rgba(K.T.accent || '#ffffff', (i / b.trail.length) * 0.35); c.beginPath(); c.arc(p.x, p.y, b.r * (i / b.trail.length), 0, 6.29); c.fill(); });
      K.glow(c, '#ffffff', 14);
      c.fillStyle = '#ffffff';
      c.beginPath(); c.arc(b.x, b.y, b.r, 0, 6.29); c.fill();
      K.noGlow(c);
    }
    K.drawFx(c);
    if (K.state === 'play' && balls.some((b) => b.stuck) && clearT <= 0) K.text(c, 'Space or tap to launch', K.W / 2, K.H * 0.62, 20, '#ffffff');
  }

  return {
    controls: { left: ['left', 'right'], right: [['action', 'Go']] },
    help: ['← → or the mouse / your finger: move', 'Space or tap: launch the ball', LEVELS > 1 ? 'Break all the bricks in 3 levels' : 'Break all the bricks'],
    reset,
    update,
    idle,
    draw,
  };
}

export function pong(K) {
  const TWO = K.has('two players');
  const WIN = 7;
  const own = new Set();
  addEventListener('keydown', (e) => own.add(String(e.key).toLowerCase()));
  addEventListener('keyup', (e) => own.delete(String(e.key).toLowerCase()));
  addEventListener('blur', () => own.clear());
  const RIGHT_COLOR = K.PLAN.color === 'white' ? '#ff5f7a' : '#f4f6ff';
  let L = null;
  let R = null;
  let balls = [];
  let items = [];
  let scoreL = 0;
  let scoreR = 0;
  let serveT = 0;
  let serveDir = 1;
  let itemT = 0;
  let aiT = 0;
  let aiY = 0;
  let slow = 0;

  const top = () => 64;
  const ballSpeed = () => Math.max(300, Math.min(520, K.W * 0.5)) * K.speed;
  function place() {
    if (!L) return;
    L.x = Math.max(24, K.W * 0.04);
    R.x = K.W - Math.max(24, K.W * 0.04);
  }
  function reset() {
    const h = Math.max(70, (K.H - 64) * 0.2);
    L = { x: 30, y: K.H / 2, h, wide: 0 };
    R = { x: K.W - 30, y: K.H / 2, h, wide: 0 };
    place();
    balls = [];
    items = [];
    scoreL = 0;
    scoreR = 0;
    serveT = 1;
    serveDir = K.rand() < 0.5 ? -1 : 1;
    itemT = 8;
    aiY = K.H / 2;
    slow = 0;
  }
  function serve() {
    const ang = (K.rand() - 0.5) * 0.8;
    balls = [{ x: K.W / 2, y: (top() + K.H) / 2, vx: Math.cos(ang) * ballSpeed() * serveDir, vy: Math.sin(ang) * ballSpeed(), r: 9, last: null, trail: [] }];
  }
  function point(left) {
    if (left) scoreL += 1;
    else scoreR += 1;
    K.sfx(left || TWO ? 'coin' : 'hit');
    K.shake(8);
    if (left && !TWO) K.add(100, K.W / 2, K.H / 2, '#7dff9a');
    serveDir = left ? 1 : -1;
    balls = [];
    serveT = 1.1;
    if (scoreL >= WIN || scoreR >= WIN) {
      if (TWO) { K.banner(scoreL >= WIN ? 'Left player wins!' : 'Right player wins!', 3); K.won(); }
      else if (scoreL >= WIN) K.won();
      else K.over();
      return;
    }
    K.banner(TWO ? `${scoreL} : ${scoreR}` : left ? 'Point!' : 'Computer scores', 1);
  }
  function movePaddle(p, dir, dt) {
    const h = p.h * (p.wide > 0 ? 1.5 : 1);
    p.y += dir * Math.max(420, K.H * 1.1) * dt;
    p.y = Math.max(top() + h / 2, Math.min(K.H - h / 2, p.y));
  }
  function predict(b, x) {
    if (b.vx <= 0) return (top() + K.H) / 2;
    const t = (x - b.x) / b.vx;
    const lo = top() + b.r;
    const span = K.H - b.r - lo;
    let y = b.y + b.vy * t - lo;
    y = ((y % (2 * span)) + 2 * span) % (2 * span);
    return lo + (y > span ? 2 * span - y : y);
  }
  function update(dt) {
    place();
    L.wide = Math.max(0, L.wide - dt);
    R.wide = Math.max(0, R.wide - dt);
    slow = Math.max(0, slow - dt);
    // The left paddle: you (W/S in two-player mode, or any up/down key alone).
    let dl = 0;
    if (TWO) dl = (own.has('s') ? 1 : 0) - (own.has('w') ? 1 : 0);
    else dl = (K.held('down') ? 1 : 0) - (K.held('up') ? 1 : 0);
    if (dl) movePaddle(L, dl, dt);
    if (K.pointer.down && (!TWO || K.pointer.x < K.W / 2)) L.y += (K.pointer.y - L.y) * Math.min(1, dt * 18);
    if (TWO) {
      const dr = (own.has('arrowdown') ? 1 : 0) - (own.has('arrowup') ? 1 : 0);
      if (dr) movePaddle(R, dr, dt);
      if (K.pointer.down && K.pointer.x >= K.W / 2) R.y += (K.pointer.y - R.y) * Math.min(1, dt * 18);
    } else {
      aiT -= dt;
      if (aiT <= 0) {
        aiT = 0.12;
        const b = balls.slice().sort((a, b2) => b2.x - a.x)[0];
        const err = (1 - Math.min(0.92, 0.5 * K.diff)) * R.h * 0.9;
        aiY = b ? predict(b, R.x) + (K.rand() - 0.5) * err : (top() + K.H) / 2;
      }
      const max = K.H * (0.55 + 0.25 * K.diff) * dt;
      R.y += Math.max(-max, Math.min(max, aiY - R.y));
    }
    for (const p of [L, R]) { const h = p.h * (p.wide > 0 ? 1.5 : 1); p.y = Math.max(top() + h / 2, Math.min(K.H - h / 2, p.y)); }
    if (!balls.length) {
      serveT -= dt;
      if (serveT <= 0) serve();
    }
    const mul = slow > 0 ? 0.7 : 1;
    for (const b of balls) {
      b.x += b.vx * mul * dt;
      b.y += b.vy * mul * dt;
      if (b.y < top() + b.r) { b.y = top() + b.r; b.vy = Math.abs(b.vy); K.sfx('click'); }
      if (b.y > K.H - b.r) { b.y = K.H - b.r; b.vy = -Math.abs(b.vy); K.sfx('click'); }
      for (const p of [L, R]) {
        const h = p.h * (p.wide > 0 ? 1.5 : 1);
        const comingIn = p === L ? b.vx < 0 : b.vx > 0;
        if (comingIn && Math.abs(b.x - p.x) < 7 + b.r && Math.abs(b.y - p.y) < h / 2 + b.r) {
          const rel = Math.max(-1, Math.min(1, (b.y - p.y) / (h / 2)));
          const s = Math.min(ballSpeed() * 2, Math.hypot(b.vx, b.vy) * 1.05);
          b.vx = Math.cos(rel * 0.95) * s * (p === L ? 1 : -1);
          b.vy = Math.sin(rel * 0.95) * s;
          b.x = p.x + (p === L ? 1 : -1) * (7 + b.r);
          b.last = p;
          K.sfx('bounce');
          K.burst(b.x, b.y, p === L ? K.color : RIGHT_COLOR, 6, 120, 0.3, 3, 0);
          if (p === L && !TWO) K.add(10);
        }
      }
      if (!K.SAFE) { b.trail.push({ x: b.x, y: b.y }); if (b.trail.length > 10) b.trail.shift(); }
      for (const it of items) {
        if (!it.gone && Math.hypot(b.x - it.x, b.y - it.y) < 24 && b.last) {
          it.gone = true;
          K.sfx('power');
          K.pop(it.x, it.y - 20, { wide: 'Big paddle!', multi: 'Two balls!', slow: 'Slow ball' }[it.kind], '#ffffff');
          if (it.kind === 'wide') b.last.wide = 10;
          else if (it.kind === 'slow') slow = 6;
          else if (balls.length < 3) balls.push({ x: b.x, y: b.y, vx: b.vx, vy: -b.vy || 120, r: 9, last: b.last, trail: [] });
        }
      }
      if (b.x < -b.r || b.x > K.W + b.r) { point(b.x > K.W / 2); break; }
    }
    items = items.filter((it) => !it.gone);
    if (K.has('powerups')) {
      itemT -= dt;
      if (itemT <= 0 && items.length < 2) {
        itemT = 8 + K.rand() * 6;
        items.push({ x: K.W / 2 + (K.rand() - 0.5) * K.W * 0.25, y: top() + 40 + K.rand() * (K.H - top() - 80), kind: ['wide', 'multi', 'slow'][Math.floor(K.rand() * 3)] });
      }
    }
    K.hud({ info: `First to ${WIN}` });
  }
  function idle() {
    if (!L) reset();
    place();
  }
  function draw(c) {
    K.backdrop(c, 0, false);
    const t = top();
    c.strokeStyle = K.rgba(K.T.accent || '#ffffff', 0.35);
    c.lineWidth = 4;
    c.setLineDash([14, 14]);
    c.beginPath(); c.moveTo(K.W / 2, t); c.lineTo(K.W / 2, K.H); c.stroke();
    c.setLineDash([]);
    c.fillStyle = K.rgba(K.T.accent || '#ffffff', 0.25);
    c.fillRect(0, t - 3, K.W, 3);
    const size = Math.max(40, Math.min(76, K.H * 0.12));
    K.text(c, String(scoreL), K.W / 2 - size * 1.2, t + size * 0.8, size, K.rgba('#ffffff', 0.8));
    K.text(c, String(scoreR), K.W / 2 + size * 1.2, t + size * 0.8, size, K.rgba('#ffffff', 0.8));
    if (!TWO) {
      K.text(c, 'You', K.W / 2 - size * 1.2, t + size * 1.55, 14, K.rgba('#ffffff', 0.6));
      K.text(c, 'Computer', K.W / 2 + size * 1.2, t + size * 1.55, 14, K.rgba('#ffffff', 0.6));
    }
    for (const it of items) drawPower(c, K, it.kind, it.x, it.y, 18, K.time);
    if (L) {
      for (const [p, col] of [[L, K.color], [R, RIGHT_COLOR]]) {
        const h = p.h * (p.wide > 0 ? 1.5 : 1);
        K.glow(c, col, 18);
        c.fillStyle = col;
        K.rr(c, p.x - 7, p.y - h / 2, 14, h, 7); c.fill();
        K.noGlow(c);
      }
    }
    for (const b of balls) {
      b.trail.forEach((p, i) => { c.fillStyle = K.rgba('#ffffff', (i / b.trail.length) * 0.3); c.beginPath(); c.arc(p.x, p.y, b.r * (i / b.trail.length), 0, 6.29); c.fill(); });
      K.glow(c, '#ffffff', 16);
      c.fillStyle = '#ffffff';
      c.beginPath(); c.arc(b.x, b.y, b.r, 0, 6.29); c.fill();
      K.noGlow(c);
    }
    K.drawFx(c);
  }

  return {
    controls: TWO ? { left: [], right: [] } : { left: [], right: ['up', 'down'] },
    help: TWO
      ? ['Left player: W and S', 'Right player: ↑ and ↓ (or drag on your half)', `First to ${WIN} points wins`]
      : ['↑ ↓ or W S, or drag: move your paddle (left)', `Beat the computer: first to ${WIN} points`],
    reset,
    update,
    idle,
    resize: place,
    draw,
  };
}

export function maze(K) {
  const theme = K.PLAN.theme;
  const LEVELS = K.has('levels') ? 3 : 1;
  const STYLE = {
    dungeon: { floor: '#2a2333', wall: '#5b4f6b', top: '#7a6c8f', dark: true },
    neon: { floor: '#0b0420', wall: '#1d0a3d', top: '#ff2bd6', line: '#00f0ff' },
    forest: { floor: '#cdb47c', wall: '#2f7a34', top: '#47a84d' },
    space: { floor: '#151933', wall: '#4a5070', top: '#8a93b8' },
    candy: { floor: '#fff0f8', wall: '#ff6fc0', top: '#ffffff' },
    retro: { floor: '#05030f', wall: '#0b0b3a', top: '#2f3cff', line: '#7d86ff' },
  }[theme] || { floor: '#2a2333', wall: '#5b4f6b', top: '#7a6c8f', dark: true };
  const GHOST_COLORS = ['#ff5f7a', '#46d9ef', '#ffb347', '#b06bff', '#7dff9a'];
  const STEPS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
  let grid = [];
  let GW = 0;
  let GH = 0;
  let tile = 32;
  let ox = 0;
  let oy = 0;
  let pl = null;
  let ghosts = [];
  let coins = [];
  let keys = [];
  let keysGot = 0;
  let exit = null;
  let timeLeft = 0;
  let inv = 0;
  let lastKey = '';
  let auto = null;
  let distMap = null;
  let distFrom = '';
  let done = 0;

  const open = (x, y) => y >= 0 && y < GH && x >= 0 && x < GW && grid[y][x] === 0;
  function layout() {
    if (!GW) return;
    tile = Math.max(10, Math.floor(Math.min((K.W - 20) / GW, (K.H - 80) / GH)));
    ox = Math.floor((K.W - GW * tile) / 2);
    oy = Math.floor(64 + (K.H - 72 - GH * tile) / 2);
  }
  function bfs(sx, sy) {
    const d = grid.map((row) => row.map(() => -1));
    const q = [[sx, sy]];
    d[sy][sx] = 0;
    for (let i = 0; i < q.length; i++) {
      const [x, y] = q[i];
      for (const s of Object.values(STEPS)) {
        const nx = x + s[0];
        const ny = y + s[1];
        if (open(nx, ny) && d[ny][nx] < 0) { d[ny][nx] = d[y][x] + 1; q.push([nx, ny]); }
      }
    }
    return d;
  }
  function build(level) {
    const portrait = K.H > K.W * 1.15;
    let cw = 9 + (level - 1) * 2;
    let ch = 6 + (level - 1);
    if (portrait) { const t = cw; cw = ch; ch = t; }
    GW = cw * 2 + 1;
    GH = ch * 2 + 1;
    grid = Array.from({ length: GH }, () => new Array(GW).fill(1));
    const seen = Array.from({ length: ch }, () => new Array(cw).fill(false));
    const stack = [[0, 0]];
    seen[0][0] = true;
    grid[1][1] = 0;
    while (stack.length) {
      const [cx, cy] = stack[stack.length - 1];
      const next = Object.values(STEPS).map((s) => [cx + s[0], cy + s[1]]).filter(([x, y]) => x >= 0 && y >= 0 && x < cw && y < ch && !seen[y][x]);
      if (!next.length) { stack.pop(); continue; }
      const [nx, ny] = next[Math.floor(K.rand() * next.length)];
      seen[ny][nx] = true;
      grid[ny * 2 + 1][nx * 2 + 1] = 0;
      grid[cy + ny + 1][cx + nx + 1] = 0;
      stack.push([nx, ny]);
    }
    // A few extra openings, so there's more than one way around a ghost.
    for (let y = 1; y < GH - 1; y++) {
      for (let x = 1; x < GW - 1; x++) {
        if (grid[y][x] !== 1 || K.rand() > 0.11) continue;
        if ((x % 2 === 0 && y % 2 === 1 && grid[y][x - 1] === 0 && grid[y][x + 1] === 0) || (x % 2 === 1 && y % 2 === 0 && grid[y - 1][x] === 0 && grid[y + 1][x] === 0)) grid[y][x] = 0;
      }
    }
    exit = { x: GW - 1, y: GH - 2 };
    grid[exit.y][exit.x] = 0;
    layout();
    pl = { x: 1, y: 1, tx: 1, ty: 1, face: 1, moving: false };
    const d = bfs(1, 1);
    const floors = [];
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if (grid[y][x] === 0 && !(x === exit.x && y === exit.y)) floors.push([x, y, d[y][x]]);
    const far = floors.filter((f) => f[2] > 8);
    keys = [];
    keysGot = 0;
    if (K.has('keys')) {
      const ends = far.filter(([x, y]) => Object.values(STEPS).filter((s) => open(x + s[0], y + s[1])).length === 1);
      const pool = (ends.length >= 3 ? ends : far).slice();
      for (let k = 0; k < 1 + level && pool.length; k++) { const i = Math.floor(K.rand() * pool.length); keys.push({ x: pool[i][0], y: pool[i][1] }); pool.splice(i, 1); }
    }
    coins = [];
    if (K.has('coins')) for (const [x, y, dist] of floors) if (dist > 1 && K.rand() < 0.3 && !keys.some((k) => k.x === x && k.y === y)) coins.push({ x, y });
    ghosts = [];
    const n = K.PLAN.enemies > 0 ? Math.max(1, Math.round(K.PLAN.enemies * (0.8 + 0.2 * level))) : 0;
    const spots = floors.filter((f) => f[2] > 10);
    for (let k = 0; k < n && spots.length; k++) {
      const s = spots[Math.floor(K.rand() * spots.length)];
      ghosts.push({ x: s[0], y: s[1], tx: s[0], ty: s[1], dir: [0, 0], home: [s[0], s[1]], color: GHOST_COLORS[k % GHOST_COLORS.length] });
    }
    timeLeft = 60 + level * 25;
    distMap = null;
    distFrom = '';
    done = 0;
  }
  function reset() {
    inv = 0;
    auto = null;
    build(1);
  }
  const doorOpen = () => keys.length === 0;
  function wanted() {
    const order = [];
    if (lastKey && K.held(lastKey)) order.push(lastKey);
    for (const name in STEPS) if (K.held(name) && name !== lastKey) order.push(name);
    if (auto) order.push(auto);
    return order;
  }
  function update(dt) {
    layout();
    for (const name in STEPS) if (K.pressed(name)) { lastKey = name; if (!K.held(name)) auto = name; else auto = null; }
    if (done > 0) {
      done -= dt;
      if (done <= 0) {
        if (K.level >= LEVELS) { K.won(); return; }
        K.levelUp();
        build(K.level);
      }
      return;
    }
    inv = Math.max(0, inv - dt);
    if (K.has('timer')) {
      timeLeft -= dt;
      if (timeLeft <= 0) {
        timeLeft = 30;
        K.banner('Time up!');
        if (K.hurt()) return;
      }
    }
    // You: from square to square, smoothly.
    const sp = 5.2 * Math.sqrt(K.speed) * dt;
    if (!pl.moving) {
      for (const name of wanted()) {
        const s = STEPS[name];
        const nx = pl.x + s[0];
        const ny = pl.y + s[1];
        const locked = nx === exit.x && ny === exit.y && !doorOpen();
        if (open(nx, ny) && !locked) { pl.tx = nx; pl.ty = ny; pl.moving = true; if (s[0]) pl.face = s[0]; break; }
        if (name === auto) auto = null;
      }
    }
    if (pl.moving) {
      const want = wanted()[0];
      if (want) {
        const s = STEPS[want];
        const back = [Math.round(pl.tx - Math.sign(pl.tx - pl.x) * 1), Math.round(pl.ty - Math.sign(pl.ty - pl.y) * 1)];
        if (s[0] === -Math.sign(pl.tx - pl.x) && s[0] !== 0) { pl.tx = back[0]; if (s[0]) pl.face = s[0]; }
        else if (s[1] === -Math.sign(pl.ty - pl.y) && s[1] !== 0) pl.ty = back[1];
      }
      const dx = pl.tx - pl.x;
      const dy = pl.ty - pl.y;
      const d = Math.hypot(dx, dy);
      if (d <= sp) { pl.x = pl.tx; pl.y = pl.ty; pl.moving = false; arrive(); if (K.state !== 'play' || done > 0) return; }
      else { pl.x += (dx / d) * sp; pl.y += (dy / d) * sp; }
    }
    // Ghosts: they wander, and the closer you are the more they come after you.
    const here = Math.round(pl.x) + ',' + Math.round(pl.y);
    if (here !== distFrom) { distMap = bfs(Math.round(pl.x), Math.round(pl.y)); distFrom = here; }
    const gs = (2.6 + 0.35 * K.level) * (0.8 + 0.2 * K.diff) * Math.sqrt(K.speed) * dt;
    for (const g of ghosts) {
      const dx = g.tx - g.x;
      const dy = g.ty - g.y;
      const d = Math.hypot(dx, dy);
      if (d > gs) { g.x += (dx / d) * gs; g.y += (dy / d) * gs; }
      else {
        g.x = g.tx;
        g.y = g.ty;
        const options = Object.values(STEPS).filter((s) => open(g.x + s[0], g.y + s[1]) && !(g.x + s[0] === exit.x && g.y + s[1] === exit.y));
        const ahead = options.filter((s) => !(s[0] === -g.dir[0] && s[1] === -g.dir[1]));
        const choices = ahead.length ? ahead : options;
        const near = distMap && distMap[g.y][g.x] >= 0 && distMap[g.y][g.x] < 14;
        let pickS = choices[Math.floor(K.rand() * choices.length)];
        if (near && K.rand() < Math.min(0.85, 0.35 + 0.2 * K.diff + 0.05 * K.level)) {
          pickS = choices.slice().sort((a, b) => distMap[g.y + a[1]][g.x + a[0]] - distMap[g.y + b[1]][g.x + b[0]])[0];
        }
        if (pickS) { g.dir = pickS; g.tx = g.x + pickS[0]; g.ty = g.y + pickS[1]; }
      }
      if (inv <= 0 && Math.hypot(g.x - pl.x, g.y - pl.y) < 0.6) {
        K.burst(ox + (pl.x + 0.5) * tile, oy + (pl.y + 0.5) * tile, K.color, 20, 220, 0.6, 4, 0);
        if (K.hurt()) return;
        inv = 2;
        pl = { x: 1, y: 1, tx: 1, ty: 1, face: 1, moving: false };
        for (const g2 of ghosts) if (Math.hypot(g2.x - 1, g2.y - 1) < 7) { g2.x = g2.home[0]; g2.y = g2.home[1]; g2.tx = g2.x; g2.ty = g2.y; }
        break;
      }
    }
    const info = [];
    if (LEVELS > 1) info.push(`Level ${K.level}`);
    if (K.has('keys')) info.push(`🔑 ${keysGot}/${keysGot + keys.length}`);
    if (K.has('timer')) info.push(`${Math.ceil(timeLeft)} s`);
    K.hud({ info: info.join(' · ') });
  }
  function arrive() {
    const ci = coins.findIndex((co) => co.x === pl.x && co.y === pl.y);
    if (ci >= 0) { coins.splice(ci, 1); K.add(5); K.sfx('coin'); }
    const ki = keys.findIndex((k) => k.x === pl.x && k.y === pl.y);
    if (ki >= 0) {
      keys.splice(ki, 1);
      keysGot += 1;
      K.sfx('power');
      K.pop(ox + (pl.x + 0.5) * tile, oy + pl.y * tile, keys.length ? `Key! ${keys.length} more` : 'The door is open!', '#ffc72e');
      if (!keys.length) K.sfx('level');
    }
    if (pl.x === exit.x && pl.y === exit.y) {
      done = 1.2;
      K.add(100 * K.level + (K.has('timer') ? Math.ceil(timeLeft) * 2 : 0), ox + exit.x * tile, oy + exit.y * tile, '#7dff9a');
      K.sfx('level');
      K.burst(ox + (exit.x + 0.5) * tile, oy + (exit.y + 0.5) * tile, '#7dff9a', 30, 260, 1, 5, 0);
    }
  }
  function idle() {
    if (!GW) reset();
  }
  function drawGhost(c, g) {
    const x = ox + (g.x + 0.5) * tile;
    const y = oy + (g.y + 0.5) * tile;
    const r = tile * 0.4;
    K.glow(c, g.color, 14);
    c.fillStyle = g.color;
    c.beginPath();
    c.arc(x, y - r * 0.15, r, Math.PI, 0);
    c.lineTo(x + r, y + r * 0.8);
    for (let k = 0; k < 4; k++) c.lineTo(x + r - (k + 0.5) * (r / 2), y + r * (0.5 + 0.3 * Math.sin(K.time * 10 + k * 2 + g.home[0])) + (k % 2 ? 0 : r * 0.2));
    c.lineTo(x - r, y + r * 0.8);
    c.closePath();
    c.fill();
    K.noGlow(c);
    const lx = Math.sign(pl.x - g.x) * r * 0.12;
    const ly = Math.sign(pl.y - g.y) * r * 0.12;
    for (const s of [-1, 1]) {
      c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(x + s * r * 0.35, y - r * 0.2, r * 0.24, r * 0.3, 0, 0, 6.29); c.fill();
      c.fillStyle = '#16205a'; c.beginPath(); c.arc(x + s * r * 0.35 + lx, y - r * 0.18 + ly, r * 0.12, 0, 6.29); c.fill();
    }
  }
  function draw(c) {
    layout();
    K.backdrop(c, 0, false);
    if (!GW) return;
    c.fillStyle = STYLE.floor;
    c.fillRect(ox, oy, GW * tile, GH * tile);
    for (let y = 0; y < GH; y++) {
      for (let x = 0; x < GW; x++) {
        if (grid[y][x] !== 1) continue;
        const px = ox + x * tile;
        const py = oy + y * tile;
        c.fillStyle = STYLE.wall;
        c.fillRect(px, py, tile + 0.5, tile + 0.5);
        if (STYLE.line) {
          c.strokeStyle = STYLE.line;
          c.lineWidth = 2;
          K.glow(c, STYLE.line, 8);
          c.beginPath();
          if (open(x, y - 1)) { c.moveTo(px, py + 2); c.lineTo(px + tile, py + 2); }
          if (open(x, y + 1)) { c.moveTo(px, py + tile - 2); c.lineTo(px + tile, py + tile - 2); }
          if (open(x - 1, y)) { c.moveTo(px + 2, py); c.lineTo(px + 2, py + tile); }
          if (open(x + 1, y)) { c.moveTo(px + tile - 2, py); c.lineTo(px + tile - 2, py + tile); }
          c.stroke();
          K.noGlow(c);
        } else {
          if (open(x, y + 1)) { c.fillStyle = K.shade(STYLE.wall, -0.3); c.fillRect(px, py + tile * 0.72, tile + 0.5, tile * 0.28 + 0.5); }
          c.fillStyle = STYLE.top;
          c.fillRect(px, py, tile + 0.5, tile * (open(x, y + 1) ? 0.72 : 1) + 0.5);
          if (theme === 'forest') {
            c.fillStyle = '#2f7a34';
            c.beginPath(); c.arc(px + tile * 0.3, py + tile * 0.3, tile * 0.12, 0, 6.29); c.arc(px + tile * 0.7, py + tile * 0.55, tile * 0.1, 0, 6.29); c.fill();
          } else if (theme === 'candy') {
            c.fillStyle = '#ff6fc0';
            if (open(x, y + 1)) { c.beginPath(); c.arc(px + tile * 0.3, py + tile * 0.72, tile * 0.1, 0, Math.PI); c.arc(px + tile * 0.72, py + tile * 0.72, tile * 0.08, 0, Math.PI); c.fill(); }
          } else if (theme === 'space') {
            c.fillStyle = 'rgba(255,255,255,0.35)';
            c.fillRect(px + 3, py + 3, 2, 2); c.fillRect(px + tile - 5, py + 3, 2, 2);
          } else {
            c.strokeStyle = 'rgba(0,0,0,0.22)'; c.lineWidth = 1;
            c.strokeRect(px + 0.5, py + 0.5, tile * 0.5, tile * 0.36);
            c.strokeRect(px + tile * 0.5 + 0.5, py + tile * 0.36 + 0.5, tile * 0.5 - 1, tile * 0.36);
          }
        }
      }
    }
    // The way out.
    const ex = ox + exit.x * tile;
    const ey = oy + exit.y * tile;
    if (doorOpen()) {
      const gr = c.createRadialGradient(ex + tile / 2, ey + tile / 2, 2, ex + tile / 2, ey + tile / 2, tile * 0.8);
      gr.addColorStop(0, 'rgba(160,255,190,0.95)'); gr.addColorStop(1, 'rgba(60,220,120,0)');
      c.fillStyle = gr; c.fillRect(ex - tile * 0.3, ey - tile * 0.3, tile * 1.6, tile * 1.6);
    } else {
      c.fillStyle = '#8a5a2e'; c.fillRect(ex, ey, tile, tile);
      c.fillStyle = '#ffc72e'; c.beginPath(); c.arc(ex + tile / 2, ey + tile * 0.45, tile * 0.13, 0, 6.29); c.fill();
      c.fillRect(ex + tile * 0.45, ey + tile * 0.45, tile * 0.1, tile * 0.25);
    }
    for (const co of coins) drawCoin(c, ox + (co.x + 0.5) * tile, oy + (co.y + 0.5) * tile, tile * 0.18, K.time);
    for (const k of keys) drawPower(c, K, 'key', ox + (k.x + 0.5) * tile, oy + (k.y + 0.5) * tile, tile * 0.36, K.time);
    for (const g of ghosts) drawGhost(c, g);
    if (pl && !(inv > 0 && Math.floor(K.time * 12) % 2)) {
      drawCritter(c, K, K.PLAN.player, ox + (pl.x + 0.5) * tile, oy + (pl.y + 0.5) * tile + tile * 0.38, tile * 0.82, K.color, pl.face, K.time, pl.moving ? 'run' : 'idle');
    }
    if (STYLE.dark && pl && !K.SAFE) {
      const px = ox + (pl.x + 0.5) * tile;
      const py = oy + (pl.y + 0.5) * tile;
      const flick = 1 + Math.sin(K.time * 11) * 0.03 + Math.sin(K.time * 7.3) * 0.03;
      const r0 = tile * (K.diff < 1 ? 3 : 2.2) * flick;
      const gr = c.createRadialGradient(px, py, r0 * 0.4, px, py, r0 * 2.4);
      gr.addColorStop(0, 'rgba(10,6,16,0)');
      gr.addColorStop(0.45, 'rgba(10,6,16,0.55)');
      gr.addColorStop(1, 'rgba(10,6,16,0.94)');
      c.fillStyle = gr;
      c.fillRect(0, 0, K.W, K.H);
      c.fillStyle = 'rgba(255,170,80,0.06)';
      c.beginPath(); c.arc(px, py, r0, 0, 6.29); c.fill();
    }
    K.drawFx(c);
  }

  return {
    controls: { left: ['left', 'right'], right: ['up', 'down'] },
    help: [
      'Arrow keys / WASD or swipe: walk',
      K.has('keys') ? 'Find the keys to open the door, then get out' : 'Find the way out (bottom right)',
      K.PLAN.enemies > 0 ? 'Keep away from the ghosts' : '',
      LEVELS > 1 ? 'Escape 3 mazes to win' : '',
    ].filter(Boolean),
    reset,
    update,
    idle,
    resize: layout,
    draw,
  };
}

export function memory(K) {
  const theme = K.PLAN.theme;
  const LEVELS = K.has('levels') ? 3 : 1;
  const FACES = {
    animals: ['🐶', '🐱', '🐭', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯', '🦁', '🐮', '🐷', '🐸', '🐵', '🐔', '🐧'],
    space: ['🚀', '🌍', '🌙', '⭐', '🪐', '☄️', '👽', '🛸', '🌞', '🔭', '🛰️', '🌌'],
    food: ['🍎', '🍕', '🍔', '🍟', '🍩', '🍪', '🍓', '🍉', '🍇', '🍌', '🌮', '🍦', '🧁', '🍒', '🥕', '🍿'],
    sports: ['⚽', '🏀', '🏈', '⚾', '🎾', '🏐', '🏓', '🥊', '⛳', '🏒', '🎳', '🏆', '🥇', '🛹'],
    emoji: ['😀', '😂', '😍', '😎', '🤩', '😜', '🤔', '😴', '🥳', '😇', '🤖', '👻', '🤠', '😱', '🥶', '🙃'],
  };
  const SHAPES = ['circle', 'square', 'triangle', 'star', 'diamond', 'heart', 'hex', 'ring', 'cross', 'bolt', 'moon', 'drop'];
  const NEON = ['#ff2bd6', '#00f0ff', '#7dff6b', '#ffe066', '#ff6b3d', '#9d5cff', '#ff5f7a', '#46d9ef', '#ffd426', '#2fd162', '#ff8c1a', '#c56cf0'];
  // Emoji need a color emoji font; without one the cards get shapes instead.
  function emojiWorks() {
    try {
      const t = document.createElement('canvas');
      t.width = 24;
      t.height = 24;
      const x = t.getContext('2d');
      x.font = '18px sans-serif';
      x.textBaseline = 'top';
      x.fillText('🐶', 0, 2);
      const d = x.getImageData(0, 0, 24, 24).data;
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 0 && (Math.abs(d[i] - d[i + 1]) > 24 || Math.abs(d[i + 1] - d[i + 2]) > 24)) return true;
    } catch (e) { /* no canvas reading here */ }
    return false;
  }
  const useEmoji = theme !== 'neon' && FACES[theme] && emojiWorks();
  const faceCount = useEmoji ? FACES[theme].length : SHAPES.length;
  let cards = [];
  let cols = 4;
  let rows = 4;
  let openNow = [];
  let lock = 0;
  let cursor = 0;
  let keyboard = false;
  let moves = 0;
  let combo = 0;
  let timeLeft = 0;
  let elapsed = 0;
  let done = 0;
  let cw = 80;
  let ch = 104;
  let gap = 12;
  let ox = 0;
  let oy = 0;

  function sizeFor(level) {
    const pairs = LEVELS === 1 ? 8 : [6, 8, 10][level - 1];
    let c = pairs === 6 ? 4 : pairs === 8 ? 4 : 5;
    let r = (pairs * 2) / c;
    if (K.W > K.H * 1.3 && pairs === 6) { c = 4; r = 3; }
    if (K.H > K.W * 1.15) { const t = c; c = r; r = t; }
    return [c, r, pairs];
  }
  function layout() {
    gap = Math.max(8, Math.min(16, K.W * 0.015));
    cw = Math.min((K.W - 32 - gap * (cols - 1)) / cols, ((K.H - 96 - gap * (rows - 1)) / rows) / 1.3);
    ch = cw * 1.3;
    ox = (K.W - cols * cw - (cols - 1) * gap) / 2;
    oy = 70 + (K.H - 78 - rows * ch - (rows - 1) * gap) / 2;
  }
  function build(level) {
    const [c, r, pairs] = sizeFor(level);
    cols = c;
    rows = r;
    const pool = Array.from({ length: faceCount }, (_, i) => i);
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(K.rand() * (i + 1)); const t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
    const faces = pool.slice(0, pairs).flatMap((f) => [f, f]);
    for (let i = faces.length - 1; i > 0; i--) { const j = Math.floor(K.rand() * (i + 1)); const t = faces[i]; faces[i] = faces[j]; faces[j] = t; }
    cards = faces.map((face, i) => ({ face, i, flip: 0, target: 0, matched: false, pop: 0, shake: 0 }));
    openNow = [];
    lock = 0;
    cursor = 0;
    timeLeft = 30 + pairs * 6;
    elapsed = 0;
    done = 0;
    layout();
  }
  function reset() {
    moves = 0;
    combo = 0;
    keyboard = false;
    build(1);
  }
  function choose(card) {
    if (!card || lock > 0 || done > 0 || card.matched || card.target === 1) return;
    card.target = 1;
    openNow.push(card);
    K.sfx('flip');
    if (openNow.length < 2) return;
    moves += 1;
    const [a, b] = openNow;
    if (a.face === b.face) {
      a.matched = true;
      b.matched = true;
      a.pop = 1;
      b.pop = 1;
      combo += 1;
      const pts = 50 + 25 * (combo - 1);
      const p = center(b);
      K.add(pts, p.x, p.y - ch * 0.4, combo > 1 ? '#ffd426' : undefined);
      for (const card2 of [a, b]) { const q = center(card2); K.burst(q.x, q.y, NEON[card2.face % NEON.length], 14, 200, 0.6, 4, 0); }
      K.sfx('match');
      openNow = [];
      if (cards.every((cd) => cd.matched)) {
        done = 1.5;
        const bonus = K.has('timer') ? Math.ceil(timeLeft) * 5 : Math.max(0, Math.round(300 - elapsed * 3));
        if (bonus) K.add(bonus, K.W / 2, K.H / 2, '#7dff9a');
        K.sfx('level');
      }
    } else {
      combo = 0;
      lock = 0.85;
    }
  }
  function center(card) {
    const col = card.i % cols;
    const row = Math.floor(card.i / cols);
    return { x: ox + col * (cw + gap) + cw / 2, y: oy + row * (ch + gap) + ch / 2 };
  }
  function tap(x, y) {
    if (K.state !== 'play') return;
    keyboard = false;
    for (const card of cards) {
      const p = center(card);
      if (Math.abs(x - p.x) < cw / 2 && Math.abs(y - p.y) < ch / 2) { choose(card); return; }
    }
  }
  function update(dt) {
    layout();
    const moveBy = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
    for (const name in moveBy) {
      if (!K.pressed(name)) continue;
      keyboard = true;
      const col = Math.max(0, Math.min(cols - 1, (cursor % cols) + moveBy[name][0]));
      const row = Math.max(0, Math.min(rows - 1, Math.floor(cursor / cols) + moveBy[name][1]));
      cursor = row * cols + col;
    }
    if (K.pressed('action') || K.pressed('enter')) { keyboard = true; choose(cards[cursor]); }
    for (const card of cards) {
      card.flip += Math.sign(card.target - card.flip) * Math.min(Math.abs(card.target - card.flip), dt * 5);
      card.pop = Math.max(0, card.pop - dt * 2);
      card.shake = Math.max(0, card.shake - dt * 3);
    }
    if (lock > 0) {
      lock -= dt;
      if (lock <= 0) { for (const card of openNow) { card.target = 0; card.shake = 1; } openNow = []; }
    }
    if (done > 0) {
      done -= dt;
      if (done <= 0) {
        if (K.level >= LEVELS) { K.won(); return; }
        K.levelUp();
        build(K.level);
      }
      return;
    }
    elapsed += dt;
    if (K.has('timer')) {
      timeLeft -= dt;
      if (timeLeft <= 0) { timeLeft = 0; K.banner('Time up!'); K.over(); return; }
    }
    const info = [`Moves ${moves}`, K.has('timer') ? `${Math.ceil(timeLeft)} s` : `${Math.floor(elapsed)} s`];
    if (LEVELS > 1) info.unshift(`Level ${K.level}`);
    K.hud({ info: info.join(' · ') });
  }
  function idle() {
    if (!cards.length) reset();
  }
  function shape(c, kind, x, y, r, color) {
    c.fillStyle = color;
    c.strokeStyle = color;
    c.lineWidth = r * 0.22;
    c.lineJoin = 'round';
    K.glow(c, color, 16);
    c.beginPath();
    if (kind === 'circle') { c.arc(x, y, r, 0, 6.29); c.fill(); }
    else if (kind === 'square') { K.rr(c, x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7, r * 0.25); c.fill(); }
    else if (kind === 'triangle') { c.moveTo(x, y - r); c.lineTo(x + r, y + r * 0.8); c.lineTo(x - r, y + r * 0.8); c.closePath(); c.fill(); }
    else if (kind === 'star') { for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5; const rr = k % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.closePath(); c.fill(); }
    else if (kind === 'diamond') { c.moveTo(x, y - r); c.lineTo(x + r * 0.7, y); c.lineTo(x, y + r); c.lineTo(x - r * 0.7, y); c.closePath(); c.fill(); }
    else if (kind === 'heart') { c.moveTo(x, y + r * 0.8); c.bezierCurveTo(x - r * 1.5, y - r * 0.2, x - r * 0.5, y - r * 1.2, x, y - r * 0.35); c.bezierCurveTo(x + r * 0.5, y - r * 1.2, x + r * 1.5, y - r * 0.2, x, y + r * 0.8); c.fill(); }
    else if (kind === 'hex') { for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath(); c.fill(); }
    else if (kind === 'ring') { c.arc(x, y, r * 0.75, 0, 6.29); c.stroke(); }
    else if (kind === 'cross') { c.lineWidth = r * 0.45; c.lineCap = 'round'; c.moveTo(x - r * 0.7, y - r * 0.7); c.lineTo(x + r * 0.7, y + r * 0.7); c.moveTo(x + r * 0.7, y - r * 0.7); c.lineTo(x - r * 0.7, y + r * 0.7); c.stroke(); }
    else if (kind === 'bolt') { c.moveTo(x + r * 0.2, y - r); c.lineTo(x - r * 0.6, y + r * 0.15); c.lineTo(x - r * 0.05, y + r * 0.15); c.lineTo(x - r * 0.25, y + r); c.lineTo(x + r * 0.6, y - r * 0.2); c.lineTo(x + r * 0.05, y - r * 0.2); c.closePath(); c.fill(); }
    else if (kind === 'moon') { c.arc(x, y, r, 0.6, 5.7); c.arc(x + r * 0.45, y, r * 0.75, 5.2, 1.1, true); c.closePath(); c.fill(); }
    else { c.moveTo(x, y - r); c.quadraticCurveTo(x + r, y + r * 0.1, x, y + r); c.quadraticCurveTo(x - r, y + r * 0.1, x, y - r); c.fill(); }
    K.noGlow(c);
  }
  function draw(c) {
    layout();
    K.backdrop(c, 0, false);
    const dark = K.T.dark;
    for (const card of cards) {
      const p = center(card);
      const sx = Math.abs(Math.cos(card.flip * Math.PI));
      const front = card.flip > 0.5;
      const pop = 1 + Math.sin(card.pop * Math.PI) * 0.08;
      const shake = Math.sin(card.shake * 20) * card.shake * 5;
      c.save();
      c.translate(p.x + shake, p.y);
      c.scale(Math.max(0.02, sx) * pop, pop);
      c.fillStyle = 'rgba(0,0,0,0.22)';
      K.rr(c, -cw / 2 + 3, -ch / 2 + 5, cw, ch, cw * 0.12); c.fill();
      if (front) {
        c.fillStyle = dark ? '#1b1636' : '#ffffff';
        K.rr(c, -cw / 2, -ch / 2, cw, ch, cw * 0.12); c.fill();
        if (card.matched) { c.strokeStyle = '#7dff9a'; c.lineWidth = 3; c.stroke(); }
        if (useEmoji) {
          c.font = `${Math.round(cw * 0.56)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(FACES[theme][card.face], 0, ch * 0.03);
        } else shape(c, SHAPES[card.face % SHAPES.length], 0, 0, cw * 0.28, NEON[card.face % NEON.length]);
      } else {
        c.fillStyle = K.color;
        K.rr(c, -cw / 2, -ch / 2, cw, ch, cw * 0.12); c.fill();
        c.save();
        K.rr(c, -cw / 2 + 6, -ch / 2 + 6, cw - 12, ch - 12, cw * 0.08); c.clip();
        c.strokeStyle = 'rgba(255,255,255,0.18)';
        c.lineWidth = cw * 0.07;
        c.beginPath();
        for (let k = -6; k <= 6; k++) { c.moveTo(k * cw * 0.22 - ch, -ch); c.lineTo(k * cw * 0.22 + ch, ch); }
        c.stroke();
        c.restore();
        c.strokeStyle = 'rgba(255,255,255,0.6)';
        c.lineWidth = 2;
        K.rr(c, -cw / 2 + 6, -ch / 2 + 6, cw - 12, ch - 12, cw * 0.08); c.stroke();
        K.text(c, 'A', 0, 0, Math.round(cw * 0.36), 'rgba(255,255,255,0.9)');
      }
      c.restore();
      if (keyboard && card.i === cursor && K.state === 'play') {
        c.strokeStyle = '#ffd426';
        c.lineWidth = 4;
        K.rr(c, p.x - cw / 2 - 5, p.y - ch / 2 - 5, cw + 10, ch + 10, cw * 0.14); c.stroke();
      }
    }
    K.drawFx(c);
  }

  return {
    controls: { left: [], right: [] },
    help: ['Click or tap a card to turn it over', 'Arrow keys and Space work too', 'Find all the pairs' + (K.has('timer') ? ' before the time runs out' : ''), LEVELS > 1 ? '3 levels, each with more cards' : ''].filter(Boolean),
    reset,
    update,
    idle,
    tap,
    resize: layout,
    draw,
  };
}
