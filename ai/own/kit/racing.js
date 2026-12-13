// The kit's racing game: a 3D road (drawn the way classic arcade racers draw it, one
// slice of road at a time), with traffic to dodge, coins, nitro, police and checkpoints.
// Copied into the game page as it is, so it uses only K and the kit's draw functions.

export function racing(K) {
  const SEG = 200;
  const ROAD = 2000;
  const LANES = 3;
  const CAM_H = 1000;
  const DEPTH = 1 / Math.tan((50 * Math.PI) / 180);
  const PLAYER_Z = CAM_H * DEPTH;
  const DRAW = K.SAFE ? 90 : 160;
  const MAX = 11000 * K.speed;
  const PALETTES = {
    day: { g1: '#5cc85a', g2: '#52bb51', r1: '#6f7178', r2: '#6a6c73', k1: '#e8473f', k2: '#f4f6ff', lane: '#f4f6ff', fog: '#c4ecff', side: 'tree' },
    night: { g1: '#1f4334', g2: '#1a392c', r1: '#2e3138', r2: '#2b2e35', k1: '#c43a3a', k2: '#cfd6e0', lane: '#e8edf5', fog: '#1d2b5e', side: 'lamp' },
    desert: { g1: '#e9bb6c', g2: '#e0b064', r1: '#7d6e5d', r2: '#786958', k1: '#ff8c1a', k2: '#fff1b8', lane: '#fff1b8', fog: '#ffe0a3', side: 'cactus' },
    snow: { g1: '#f4f8ff', g2: '#e7eff9', r1: '#8b96a6', r2: '#8691a1', k1: '#ff3b47', k2: '#ffffff', lane: '#ffffff', fog: '#e8f3ff', side: 'snowpine' },
    city: { g1: '#9aa0aa', g2: '#939aa4', r1: '#4b5058', r2: '#474c54', k1: '#ffd426', k2: '#2f333a', lane: '#ffd426', fog: '#9cc0e8', side: 'building' },
    neon: { g1: '#16063a', g2: '#1d0a48', r1: '#0d0326', r2: '#0b0221', k1: '#ff2bd6', k2: '#00f0ff', lane: '#00f0ff', fog: '#2c0a52', side: 'pylon' },
    forest: { g1: '#3e8a3a', g2: '#387f35', r1: '#5d6066', r2: '#595c62', k1: '#e8473f', k2: '#f4f6ff', lane: '#f4f6ff', fog: '#dff4d6', side: 'pine' },
    beach: { g1: '#f4d68a', g2: '#eccd80', r1: '#6f7178', r2: '#6a6c73', k1: '#2bc4f0', k2: '#ffffff', lane: '#ffffff', fog: '#fff2c2', side: 'palm' },
    retro: { g1: '#ff5fc8', g2: '#e64fb3', r1: '#2a1450', r2: '#25114a', k1: '#ffee33', k2: '#7d3cff', lane: '#ffee33', fog: '#3b1c66', side: 'pylon' },
  };
  const P = PALETTES[K.PLAN.theme] || PALETTES.day;
  const night = K.PLAN.theme === 'night' || K.PLAN.theme === 'neon' || K.PLAN.theme === 'retro';
  const slippery = K.PLAN.theme === 'snow';
  const TRAFFIC = ['car', 'car', 'sports car', 'truck', 'taxi', 'car', 'monster truck'];
  const TRAFFIC_COLORS = ['#ff3b47', '#2f80ff', '#2fd162', '#ffd426', '#f4f6ff', '#9d5cff', '#ff8c1a', '#2a2d36', '#c7cfdb'];

  let segs = [];
  let LEN = 0;
  let cars = [];
  let pos = 0;
  let x = 0;
  let vx = 0;
  let speed = 0;
  let nitro = 100;
  let shield = false;
  let hurtFor = 0;
  let timeLeft = 45;
  let dist = 0;
  let skyX = 0;
  let boosting = false;
  let sirenAt = 0;
  let W = K.W;
  let H = K.H;

  // ---------- The road ----------
  const easeIn = (a, b, p) => a + (b - a) * Math.pow(p, 2);
  const easeInOut = (a, b, p) => a + (b - a) * (-Math.cos(p * Math.PI) / 2 + 0.5);
  function addSeg(curve, y) {
    const i = segs.length;
    const lastY = i ? segs[i - 1].p2.y : 0;
    segs.push({ i, p1: { y: lastY, z: i * SEG }, p2: { y, z: (i + 1) * SEG }, curve, side: [], items: [], cars: [], s1: {}, s2: {}, clip: 0, gate: false });
  }
  function addRoad(enter, hold, leave, curve, hill) {
    const startY = segs.length ? segs[segs.length - 1].p2.y : 0;
    const endY = startY + hill * SEG;
    const total = enter + hold + leave;
    for (let n = 0; n < enter; n++) addSeg(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
    for (let n = 0; n < hold; n++) addSeg(curve, easeInOut(startY, endY, (enter + n) / total));
    for (let n = 0; n < leave; n++) addSeg(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  }
  function build() {
    segs = [];
    addRoad(30, 30, 30, 0, 0);
    for (let k = 0; k < 16; k++) {
      const n = 15 + Math.floor(K.rand() * 26);
      const curve = [0, 2, 3, 5][Math.floor(K.rand() * 4)] * (K.rand() < 0.5 ? -1 : 1);
      const hill = [0, 0, 20, 40, 60][Math.floor(K.rand() * 5)] * (K.rand() < 0.5 ? -1 : 1);
      addRoad(n, n, n, curve, hill);
    }
    addRoad(40, 40, 40, 0, -segs[segs.length - 1].p2.y / SEG);
    LEN = segs.length * SEG;
    // Things by the road, coins, pick-ups and checkpoints.
    for (let i = 20; i < segs.length; i += 4 + Math.floor(K.rand() * 6)) {
      const side = K.rand() < 0.5 ? -1 : 1;
      segs[i].side.push({ kind: P.side, off: side * (1.35 + K.rand() * 1.6), r: K.rand() });
      if (K.rand() < 0.4) segs[i].side.push({ kind: P.side, off: -side * (1.35 + K.rand() * 1.6), r: K.rand() });
    }
    for (let i = 60; i < segs.length - 20; i += 30 + Math.floor(K.rand() * 25)) {
      const lane = [-0.66, 0, 0.66][Math.floor(K.rand() * 3)];
      if (K.has('coins')) for (let k = 0; k < 5; k++) segs[i + k * 3].items.push({ kind: 'coin', off: lane });
      const r = K.rand();
      const at = segs[i + 22];
      if (!at) continue;
      if (K.has('nitro') && r < 0.35) at.items.push({ kind: 'nitro', off: [-0.66, 0, 0.66][Math.floor(K.rand() * 3)] });
      else if (K.has('shield') && r < 0.5) at.items.push({ kind: 'shield', off: [-0.66, 0, 0.66][Math.floor(K.rand() * 3)] });
      else if (K.startLives > 1 && r < 0.56) at.items.push({ kind: 'life', off: [-0.66, 0, 0.66][Math.floor(K.rand() * 3)] });
    }
    if (K.has('timer')) for (let i = 280; i < segs.length - 10; i += 280) segs[i].gate = true;
    // Traffic: the plan's number of cars, times nine around the whole road.
    cars = [];
    const n = Math.max(0, Math.round((K.PLAN.enemies || 0) * 9 * (0.55 + 0.45 * K.diff)));
    for (let k = 0; k < n; k++) {
      const police = K.has('police') && k % 4 === 1;
      cars.push({
        z: (30 + K.rand() * (segs.length - 60)) * SEG,
        off: [-0.66, 0, 0.66][Math.floor(K.rand() * 3)] + (K.rand() - 0.5) * 0.2,
        speed: MAX * (police ? 0.62 : 0.22 + K.rand() * 0.38) * (0.8 + 0.2 * K.diff),
        kind: police ? 'police car' : K.pick(TRAFFIC),
        color: police ? '#2a2d36' : K.pick(TRAFFIC_COLORS),
        police,
        rel: 1,
        bumped: 0,
      });
    }
  }
  const segAt = (z) => segs[Math.floor((((z % LEN) + LEN) % LEN) / SEG) % segs.length];
  const wrap = (z) => ((z % LEN) + LEN) % LEN;

  // ---------- Playing ----------
  function reset() {
    build();
    pos = 0;
    x = 0;
    vx = 0;
    speed = 0;
    nitro = 100;
    shield = false;
    hurtFor = 0;
    timeLeft = 45;
    dist = 0;
    if (K.has('timer')) K.banner('Reach the checkpoints!', 1.6);
  }
  function crash(car) {
    if (hurtFor > 0) return;
    hurtFor = 1.6;
    K.burst(W / 2, H - 60, '#ffd426', 26, 360, 0.8, 5);
    K.burst(W / 2, H - 60, '#ff8c1a', 14, 260, 0.6, 6);
    if (car) { car.bumped = 1; car.speed = Math.min(car.speed, speed * 0.9); }
    speed *= 0.3;
    if (shield) { shield = false; K.sfx('bounce'); K.pop(W / 2, H * 0.55, 'Shield saved you!', '#7fd0ff', 22); K.shake(8); return; }
    K.hurt();
  }
  function moveTraffic(dt, playing) {
    for (const s of segs) s.cars.length = 0;
    const me = pos + PLAYER_Z;
    for (const car of cars) {
      car.z = wrap(car.z + car.speed * dt);
      let rel = car.z - wrap(me);
      if (rel > LEN / 2) rel -= LEN;
      if (rel < -LEN / 2) rel += LEN;
      if (car.police && rel > 0 && rel < 50 * SEG) {
        car.off += Math.sign(x - car.off) * Math.min(Math.abs(x - car.off), 0.5 * dt * K.diff);
        car.off = Math.max(-0.8, Math.min(0.8, car.off));
        if (playing && K.time - sirenAt > 3 && rel < 25 * SEG) { sirenAt = K.time; K.sfx('siren'); }
      }
      if (playing && car.rel > 0 && rel <= 0 && rel > -SEG * 3 && !car.bumped) { K.add(5); K.pop(W / 2 + (car.off - x) * W * 0.3, H * 0.62, 'Overtake +5', '#ffffff', 18); }
      if (rel > SEG * 20) car.bumped = 0;
      car.rel = rel;
      segs[Math.floor(car.z / SEG) % segs.length].cars.push(car);
    }
  }
  function update(dt) {
    W = K.W;
    H = K.H;
    const pseg = segAt(pos + PLAYER_Z);
    const sp = speed / MAX;
    pos = wrap(pos + speed * dt);
    dist += speed * dt / 100;
    while (dist >= 10) { dist -= 10; K.add(1); }
    skyX += pseg.curve * sp * dt * 60;
    const steer = (K.held('left') ? -1 : 0) + (K.held('right') ? 1 : 0);
    if (slippery) { vx += steer * dt * 4.2 * Math.min(1, sp * 1.5); vx *= Math.pow(0.08, dt); x += vx * dt; }
    else x += steer * dt * 2.4 * Math.min(1, 0.35 + sp);
    x -= dt * 2 * sp * sp * pseg.curve * 0.32;
    boosting = K.has('nitro') && nitro > 0 && (K.held('action') || K.held('boost') || K.held('up')) && speed > MAX * 0.3;
    const top = MAX * (boosting ? 1.45 : 1);
    if (K.held('down')) speed -= MAX * 1.3 * dt;
    else if (speed < top) speed += (MAX / 3.2) * dt * (boosting ? 2 : 1);
    else speed -= (MAX / 2.5) * dt;
    if (boosting) { nitro = Math.max(0, nitro - dt * 30); if (Math.random() < 0.05) K.sfx('nitro'); }
    if (Math.abs(x) > 1.08) {
      if (speed > MAX / 4) speed -= MAX * 0.9 * dt;
      if (Math.random() < 0.2) K.shake(2);
      for (const sp2 of pseg.side) {
        if (Math.abs(sp2.off - x) < 0.35 && hurtFor <= 0) { speed = MAX * 0.12; x = Math.sign(x) * 1.05; vx = 0; K.shake(10); K.sfx('hit'); K.burst(W / 2, H - 70, '#c7a26b', 16, 220, 0.6, 5); }
      }
    }
    x = Math.max(-2.3, Math.min(2.3, x));
    speed = Math.max(0, Math.min(top, speed));
    if (hurtFor > 0) hurtFor -= dt;
    moveTraffic(dt, true);
    // Hitting a car, and picking things up, on the slice of road the car is on.
    for (const s of [pseg, segs[(pseg.i + 1) % segs.length]]) {
      for (const car of s.cars) {
        if (Math.abs(car.off - x) < 0.22 && speed > car.speed && Math.abs(car.rel) < SEG * 1.2) { crash(car); if (K.state !== 'play') return; }
      }
      for (let k = s.items.length - 1; k >= 0; k--) {
        const it = s.items[k];
        if (it.taken || Math.abs(it.off - x) > 0.3) continue;
        it.taken = true;
        if (it.kind === 'coin') { K.add(10, W / 2, H * 0.6); K.sfx('coin'); }
        else if (it.kind === 'nitro') { nitro = Math.min(100, nitro + 45); K.sfx('power'); K.pop(W / 2, H * 0.55, 'Nitro!', '#ffb02e', 26); }
        else if (it.kind === 'shield') { shield = true; K.sfx('power'); K.pop(W / 2, H * 0.55, 'Shield!', '#7fd0ff', 26); }
        else if (it.kind === 'life') { K.gainLife(); K.sfx('power'); K.pop(W / 2, H * 0.55, '+1 life', '#ff5fb0', 26); }
      }
      if (s.gate && !s.passed) { s.passed = true; timeLeft += 18; K.sfx('level'); K.banner('Checkpoint! +18 s', 1.2); }
    }
    if (pos < SEG * 3) for (const s of segs) { s.passed = false; for (const it of s.items) it.taken = false; }
    if (K.has('timer')) {
      timeLeft -= dt;
      if (timeLeft <= 0) { timeLeft = 0; K.over(); return; }
    }
    K.engine(true, Math.min(1.3, speed / MAX));
    const kmh = Math.round((speed / MAX) * 240 * K.speed);
    K.hud({ info: `${kmh} km/h${K.has('timer') ? ` · ${Math.ceil(timeLeft)} s` : ''}` });
  }
  function idle(dt) {
    if (!segs.length) build();
    W = K.W;
    H = K.H;
    speed = MAX * 0.45;
    pos = wrap(pos + speed * dt);
    skyX += segAt(pos + PLAYER_Z).curve * 0.45 * dt * 60;
    x = Math.sin(K.time * 0.7) * 0.35;
    moveTraffic(dt, false);
  }

  // ---------- Drawing ----------
  function proj(s, p, camX, camY, camZ) {
    s.cz = p.z - camZ;
    s.scale = DEPTH / s.cz;
    s.x = W / 2 - s.scale * camX * W / 2;
    s.y = H / 2 - s.scale * (p.y - camY) * H / 2;
    s.w = s.scale * ROAD * W / 2;
  }
  function quad(c, x1, y1, w1, x2, y2, w2, col) {
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(x1 - w1, y1);
    c.lineTo(x2 - w2, y2);
    c.lineTo(x2 + w2, y2);
    c.lineTo(x1 + w1, y1);
    c.closePath();
    c.fill();
  }
  function drawProp(c, kind, px, py, sc, r) {
    const u = sc * W / 2;
    const h = (kind === 'building' ? 3600 + r * 3000 : kind === 'lamp' || kind === 'pylon' ? 2400 : kind === 'cactus' ? 1400 : 2200 + r * 900) * u;
    if (h < 2 || py < 0 || h > H * 2.2) return;
    if (kind === 'tree') {
      c.fillStyle = '#6b4a2e'; c.fillRect(px - h * 0.05, py - h * 0.45, h * 0.1, h * 0.45);
      c.fillStyle = r > 0.5 ? '#2f8f3a' : '#3fa447';
      c.beginPath(); c.arc(px, py - h * 0.62, h * 0.3, 0, 6.29); c.fill();
      c.beginPath(); c.arc(px - h * 0.15, py - h * 0.5, h * 0.2, 0, 6.29); c.fill();
    } else if (kind === 'pine' || kind === 'snowpine') {
      c.fillStyle = '#5b3d22'; c.fillRect(px - h * 0.04, py - h * 0.2, h * 0.08, h * 0.2);
      c.fillStyle = kind === 'snowpine' ? '#3f6b55' : '#2c6b2a';
      for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(px, py - h * (1 - k * 0.22)); c.lineTo(px + h * (0.2 + k * 0.07), py - h * (0.45 - k * 0.15)); c.lineTo(px - h * (0.2 + k * 0.07), py - h * (0.45 - k * 0.15)); c.fill(); }
      if (kind === 'snowpine') { c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(px, py - h); c.lineTo(px + h * 0.09, py - h * 0.8); c.lineTo(px - h * 0.09, py - h * 0.8); c.fill(); }
    } else if (kind === 'cactus') {
      c.fillStyle = '#3f8a3a';
      K.rr(c, px - h * 0.08, py - h, h * 0.16, h, h * 0.08); c.fill();
      K.rr(c, px - h * 0.3, py - h * 0.7, h * 0.12, h * 0.35, h * 0.06); c.fill();
      K.rr(c, px + h * 0.18, py - h * 0.85, h * 0.12, h * 0.4, h * 0.06); c.fill();
      c.fillRect(px - h * 0.3, py - h * 0.42, h * 0.3, h * 0.08); c.fillRect(px, py - h * 0.5, h * 0.3, h * 0.08);
    } else if (kind === 'palm') {
      c.strokeStyle = '#7a5230'; c.lineWidth = Math.max(1, h * 0.06);
      c.beginPath(); c.moveTo(px, py); c.quadraticCurveTo(px + h * 0.2, py - h * 0.5, px + h * 0.1, py - h); c.stroke();
      c.fillStyle = '#2f9e4f';
      for (let k = 0; k < 5; k++) { c.beginPath(); c.ellipse(px + h * 0.1 + Math.cos(k * 1.26) * h * 0.22, py - h + Math.sin(k * 1.26) * h * 0.06, h * 0.26, h * 0.07, k * 1.26, 0, 6.29); c.fill(); }
    } else if (kind === 'lamp') {
      c.fillStyle = '#3a3d46'; c.fillRect(px - h * 0.02, py - h, h * 0.04, h);
      c.fillRect(px - h * 0.02, py - h, h * 0.25 * Math.sign(-px + W / 2 || 1), h * 0.03);
      const lx = px + h * 0.23 * Math.sign(-px + W / 2 || 1);
      c.fillStyle = '#fff3b0'; c.beginPath(); c.arc(lx, py - h * 0.96, h * 0.04, 0, 6.29); c.fill();
      if (!K.SAFE) { c.fillStyle = 'rgba(255,240,170,0.14)'; c.beginPath(); c.arc(lx, py - h * 0.96, h * 0.09, 0, 6.29); c.fill(); }
    } else if (kind === 'pylon') {
      const col = r > 0.5 ? '#ff2bd6' : '#00f0ff';
      K.glow(c, col, 14);
      c.fillStyle = col; c.fillRect(px - h * 0.03, py - h, h * 0.06, h);
      c.fillRect(px - h * 0.12, py - h, h * 0.24, h * 0.04);
      K.noGlow(c);
    } else if (kind === 'building') {
      const bw = h * 0.45;
      c.fillStyle = r > 0.5 ? '#3f4a63' : '#4c4560';
      c.fillRect(px - bw / 2, py - h, bw, h);
      c.fillStyle = 'rgba(255,225,120,0.6)';
      const step = Math.max(3, bw / 6);
      if (step > 4) for (let wy = py - h + step; wy < py - step; wy += step * 1.4) for (let wx = px - bw / 2 + step * 0.6; wx < px + bw / 2 - step * 0.6; wx += step * 1.3) if (K.hash(wx + wy * 3 + r * 99) > 0.4) c.fillRect(wx, wy, step * 0.6, step * 0.7);
    }
  }
  function draw(c) {
    W = K.W;
    H = K.H;
    if (!segs.length) build();
    K.backdrop(c, skyX * 4, true, H * 0.52);
    const base = segAt(pos);
    const bp = (pos % SEG) / SEG;
    const pseg = segAt(pos + PLAYER_Z);
    const pp = ((pos + PLAYER_Z) % SEG) / SEG;
    const py = pseg.p1.y + (pseg.p2.y - pseg.p1.y) * pp;
    let maxy = H;
    let xx = 0;
    let dx = -(base.curve * bp);
    const shown = [];
    for (let n = 0; n < DRAW; n++) {
      const seg = segs[(base.i + n) % segs.length];
      const camZ = pos - (seg.i < base.i ? LEN : 0);
      proj(seg.s1, seg.p1, x * ROAD - xx, py + CAM_H, camZ);
      proj(seg.s2, seg.p2, x * ROAD - xx - dx, py + CAM_H, camZ);
      xx += dx;
      dx += seg.curve;
      seg.clip = maxy;
      shown.push(seg);
      if (seg.s1.cz <= DEPTH || seg.s2.y >= seg.s1.y || seg.s2.y >= maxy) continue;
      const a = seg.s1;
      const b = seg.s2;
      const alt = Math.floor(seg.i / 3) % 2;
      c.fillStyle = alt ? P.g1 : P.g2;
      c.fillRect(0, b.y, W, a.y - b.y + 1);
      quad(c, a.x, a.y, a.w * 1.14, b.x, b.y, b.w * 1.14, alt ? P.k1 : P.k2);
      quad(c, a.x, a.y, a.w, b.x, b.y, b.w, alt ? P.r1 : P.r2);
      if (alt) {
        for (let ln = 1; ln < LANES; ln++) {
          const f = -1 + (ln * 2) / LANES;
          quad(c, a.x + a.w * f, a.y, a.w / 40, b.x + b.w * f, b.y, b.w / 40, P.lane);
        }
      }
      if (seg.gate) quad(c, a.x, a.y, a.w, b.x, b.y, b.w, 'rgba(255,255,255,0.85)');
      const fog = n / DRAW;
      if (fog > 0.45) {
        c.globalAlpha = Math.min(0.92, (fog - 0.45) * 1.9);
        c.fillStyle = P.fog;
        c.fillRect(0, b.y, W, a.y - b.y + 1);
        c.globalAlpha = 1;
      }
      maxy = b.y;
    }
    // Things on and by the road, from far to near.
    for (let n = shown.length - 1; n > 0; n--) {
      const seg = shown[n];
      if (seg.s1.cz <= DEPTH) continue;
      const sc = seg.s1.scale;
      const clipNeeded = seg.clip < H;
      if (clipNeeded) { c.save(); c.beginPath(); c.rect(0, 0, W, seg.clip); c.clip(); }
      for (const p of seg.side) drawProp(c, p.kind, seg.s1.x + sc * p.off * ROAD * W / 2, seg.s1.y, sc, p.r);
      for (const it of seg.items) {
        if (it.taken) continue;
        const ix = seg.s1.x + sc * it.off * ROAD * W / 2;
        const size = sc * W / 2 * 180;
        if (size < 1.5) continue;
        if (it.kind === 'coin') drawCoin(c, ix, seg.s1.y - size * 1.6, size, K.time);
        else drawPower(c, K, it.kind, ix, seg.s1.y - size * 1.8, size * 1.2, K.time);
      }
      for (const car of seg.cars) {
        const pct = (car.z % SEG) / SEG;
        const s1 = seg.s1;
        const s2 = seg.s2;
        const cs = s1.scale + (s2.scale - s1.scale) * pct;
        const cx = s1.x + (s2.x - s1.x) * pct + cs * car.off * ROAD * W / 2;
        const cy = s1.y + (s2.y - s1.y) * pct;
        const cw = cs * W / 2 * 400;
        if (cw > 2) drawCar(c, K, car.kind, cx, cy, cw, car.color, K.time, { night });
      }
      if (seg.gate && !seg.passed && seg.s1.w > 8) {
        const gw = seg.s1.w * 1.2;
        const gh = gw * 0.5;
        c.fillStyle = '#2a2d36';
        c.fillRect(seg.s1.x - gw, seg.s1.y - gh, gw * 0.04, gh);
        c.fillRect(seg.s1.x + gw * 0.96, seg.s1.y - gh, gw * 0.04, gh);
        c.fillStyle = K.T.accent || '#ffd426';
        c.fillRect(seg.s1.x - gw, seg.s1.y - gh, gw * 2, gh * 0.22);
        if (gh * 0.15 > 6) K.text(c, 'CHECKPOINT', seg.s1.x, seg.s1.y - gh * 0.89, Math.round(gh * 0.15), '#16171c');
      }
      if (clipNeeded) c.restore();
    }
    // Your car.
    const carW = Math.max(110, Math.min(230, W * 0.2));
    const bump = Math.abs(x) > 1.08 ? Math.sin(K.time * 60) * 2 : Math.sin(K.time * 30) * (speed / MAX) * 0.8;
    const steer = (K.held('left') ? -1 : 0) + (K.held('right') ? 1 : 0);
    c.save();
    c.translate(W / 2, H - 16 + bump);
    c.rotate(steer * 0.04);
    if (hurtFor > 0 && Math.floor(K.time * 12) % 2) c.globalAlpha = 0.4;
    drawCar(c, K, K.PLAN.player, 0, 0, carW, K.color, K.time, { brake: K.held('down'), nitro: boosting, night });
    c.restore();
    if (shield) {
      c.strokeStyle = 'rgba(120,200,255,0.8)';
      c.lineWidth = 4;
      c.beginPath(); c.ellipse(W / 2, H - 16 - carW * 0.3, carW * 0.62, carW * 0.42, 0, 0, 6.29); c.stroke();
    }
    if (night && !K.SAFE) {
      const g = c.createRadialGradient(W / 2, H, H * 0.15, W / 2, H * 0.7, H * 0.85);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,12,0.45)');
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
    }
    if (boosting && !K.SAFE) {
      c.strokeStyle = 'rgba(255,255,255,0.35)';
      c.lineWidth = 2;
      c.beginPath();
      for (let k = 0; k < 14; k++) {
        const a = K.hash(k + Math.floor(K.time * 20)) * Math.PI * 2;
        const r1 = H * (0.25 + K.hash(k * 3.3) * 0.2);
        c.moveTo(W / 2 + Math.cos(a) * r1, H / 2 + Math.sin(a) * r1 * 0.6);
        c.lineTo(W / 2 + Math.cos(a) * r1 * 1.8, H / 2 + Math.sin(a) * r1 * 1.1);
      }
      c.stroke();
    }
    if (K.has('nitro') && K.state !== 'menu') {
      const bw = Math.min(180, W * 0.3);
      c.fillStyle = 'rgba(0,0,0,0.35)';
      K.rr(c, 16, H - 34, bw, 16, 8); c.fill();
      c.fillStyle = boosting ? '#4fd2ff' : '#ff8c1a';
      K.rr(c, 18, H - 32, (bw - 4) * nitro / 100, 12, 6); c.fill();
      K.text(c, 'NITRO', 16 + bw / 2, H - 26, 11, '#ffffff');
    }
    K.drawFx(c);
  }

  return {
    controls: { left: ['left', 'right'], right: K.has('nitro') ? [['down', 'Brake'], ['action', 'Nitro']] : [['down', 'Brake']] },
    help: [
      '← → or A D: steer',
      '↓ or S: brake',
      ...(K.has('nitro') ? ['Hold Space: nitro boost'] : []),
      'Dodge the traffic' + (K.has('coins') ? ', grab the coins' : '') + (K.has('timer') ? ', reach each checkpoint in time' : ''),
    ],
    reset,
    update,
    idle,
    draw,
  };
}
