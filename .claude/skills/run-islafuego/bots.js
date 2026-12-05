// Bots that play ISLA FUEGO's challenges by themselves, for calibrating medals and catching regressions.
// Load in the driver with {"eval": "@.claude/skills/run-islafuego/bots.js"}, then e.g.
//   {"eval": "JSON.stringify(botRoute('lagoon', 40, {boost: true}))"}
// Each bot starts its challenge (skipping the talking), plays it with the car autopilot (v.auto) or scripted input
// (isla.input.bot), ends it and returns a small JSON-able report: time, medal level (3 gold .. 0 none) and details.
window.toGo = (id) => {
  const C = isla.game.challenges;
  isla.challenge(id);
  let n = 0;
  while (C.run && C.run.phase !== 'go' && n < 4000) {
    if (C.run.phase === 'intro') { isla.game.ui.clearTalk(); C.run.introT = 99; }
    isla.step(1 / 60, 5); n += 5;
  }
  return C.run;
};
// drive the route with the autopilot at 'speed' m/s; boost lets the car go past its normal top speed
window.botRoute = (id, speed, opts = {}) => {
  const C = isla.game.challenges, g = isla.game;
  const R = toGo(id);
  if (!R) return { id, err: 'no run' };
  const v = R.car;
  const path = opts.path ? opts.path(R) : R.routeSrc;
  let bi = 0, bd = 1e9;
  path.slice(0, 40).forEach((q, i) => { const d = Math.hypot(q[0] - v.p.x, q[2] - v.p.z); if (d < bd) { bd = d; bi = i; } });
  let L = 0; for (let i = 1; i < path.length; i++) L += Math.hypot(path[i][0] - path[i - 1][0], path[i][2] - path[i - 1][2]);
  v.auto = { path, i: bi, speed, loop: !!opts.loop, boost: !!opts.boost };
  const t0 = performance.now();
  let steps = 0, crashes = 0, tows = 0;
  const off = g.on ? null : null;
  const lis = (type) => { if (type === 'crash') crashes++; if (type === 'unstuck' || type === 'flood' || type === 'lava') tows++; };
  g.events.push(lis);
  let stuck = 0, lastP = { x: v.p.x, z: v.p.z };
  while (C.run === R && R.phase === 'go' && steps < (opts.maxT || 600) * 60) {
    if (opts.boost) v.ctl.boost = true;
    isla.step(1 / 60, 30); steps += 30;
    if (!v.auto) v.auto = { path, i: bi, speed, loop: !!opts.loop, boost: !!opts.boost };
    // stuck detector: tow if we have not moved for 4 s
    if (steps % 240 === 0) {
      const m = Math.hypot(v.p.x - lastP.x, v.p.z - lastP.z);
      if (m < 3) { stuck++; g.unstuck(); }
      lastP = { x: v.p.x, z: v.p.z };
    }
  }
  g.events.splice(g.events.indexOf(lis), 1);
  const res = { id, speed, L: Math.round(L), avg: +(L / R.t).toFixed(1), t: +R.t.toFixed(1), phase: R.phase, ri: R.ri, rings: R.rings && R.rings.length, crashes, tows, stuck, ms: Math.round(performance.now() - t0), level: R.result ? R.result.level : null, p: [Math.round(v.p.x), Math.round(v.p.z)] };
  if (C.run) C.end();
  isla.menus.closeAll();
  return res;
};
// on foot: run at a moving target, press use when close
window.footChase = (R, list, maxT = 200) => {
  const C = isla.game.challenges, g = isla.game, P = g.player;
  let steps = 0;
  while (C.run === R && R.phase === 'go' && steps < maxT * 60) {
    const left = list().filter(d => !d.tagged);
    if (!left.length) { isla.step(1 / 60, 6); steps += 6; continue; }
    let best = null, bd = 1e9;
    for (const d of left) { const dd = Math.hypot(d.p.x - P.p.x, d.p.z - P.p.z); if (dd < bd) { bd = dd; best = d; } }
    g.cam.yaw = Math.atan2(best.p.x - P.p.x, best.p.z - P.p.z);
    // blocked by a wall? side-step for a moment
    window._fc = window._fc || { x: P.p.x, z: P.p.z, t: 0, side: 0, dt: 0 };
    const F = window._fc;
    F.t += 3;
    if (F.t >= 60) { if (F.side === 0 && Math.hypot(P.p.x - F.x, P.p.z - F.z) < 2.5 && bd > 3) { F.side = Math.random() < 0.5 ? -1 : 1; F.dt = 75; } F.x = P.p.x; F.z = P.p.z; F.t = 0; }
    if (F.dt > 0) { F.dt -= 3; if (F.dt <= 0) F.side = 0; }
    isla.input.bot = { move: { x: F.side, y: F.side ? 0.25 : (bd < 1.2 ? 0 : 1) }, hold: new Set(['sprint']), tap: new Set(bd < 2.6 ? ['use'] : []) };
    isla.step(1 / 60, 3); steps += 3;
  }
  isla.input.bot = null;
};
window.botFoot = (id, getList) => {
  const C = isla.game.challenges;
  const R = toGo(id);
  footChase(R, () => getList(R));
  const res = { id, t: +R.t.toFixed(1), phase: R.phase, got: R.got, level: R.result ? R.result.level : null };
  if (C.run) C.end();
  isla.menus.closeAll();
  return res;
};
// drive through points in nearest-neighbour order with the autopilot (straight lines)
window.botPoints = (id, getPts, speed = 24, opts = {}) => {
  const C = isla.game.challenges, g = isla.game;
  const R = toGo(id);
  const v = R.car;
  let steps = 0, stuck = 0, lastP = { x: v.p.x, z: v.p.z };
  while (C.run === R && R.phase === 'go' && steps < 300 * 60) {
    const pts = getPts(R).filter(p => !p.got);
    if (!pts.length) { isla.step(1 / 60, 6); steps += 6; continue; }
    let best = null, bd = 1e9;
    for (const p of pts) { const d = Math.hypot(p.x - v.p.x, p.z - v.p.z); if (d < bd) { bd = d; best = p; } }
    const path = [[v.p.x, v.p.y, v.p.z], [best.x, best.y, best.z], [best.x + Math.sin(v.yaw) * 30, best.y, best.z + Math.cos(v.yaw) * 30]];
    v.auto = { path, i: 0, speed, loop: false, boost: !!opts.boost };
    isla.step(1 / 60, 6); steps += 6;
    if (steps % 240 < 6) {
      const m = Math.hypot(v.p.x - lastP.x, v.p.z - lastP.z);
      if (m < 3) { stuck++; v.place(v.p.x - Math.sin(v.yaw) * 6, v.p.y + 1, v.p.z - Math.cos(v.yaw) * 6, v.yaw + 1.2); }
      lastP = { x: v.p.x, z: v.p.z };
    }
  }
  v.auto = null;
  const res = { id, t: +R.t.toFixed(1), phase: R.phase, got: R.got, stuck, level: R.result ? R.result.level : null };
  if (C.run) C.end();
  isla.menus.closeAll();
  return res;
};
window.botWelcome = (speed = 30, boost = true) => {
  const C = isla.game.challenges, g = isla.game, P = g.player;
  const R = toGo('welcome');
  const v = R.car;
  let steps = 0;
  const step = (n = 6) => { isla.step(1 / 60, n); steps += n; };
  while (R.step === 0 && steps < 60 * 60) {
    const dx = v.p.x - P.p.x, dz = v.p.z - P.p.z, d = Math.hypot(dx, dz);
    g.cam.yaw = Math.atan2(dx, dz);
    isla.input.bot = { move: { x: 0, y: 1 }, hold: new Set(['sprint']), tap: new Set(d < 3.2 ? ['use'] : []) };
    step(3);
  }
  isla.input.bot = null;
  const tWalk = +R.t.toFixed(1);
  v.auto = { path: R.routeSrc, i: 0, speed, loop: false, boost };
  while (R.step === 1 && steps < 200 * 60) step(6);
  const tA = +R.t.toFixed(1);
  v.auto = null;
  let honks = 0;
  while (R.step === 2 && steps < 230 * 60) { isla.input.bot = { tap: new Set(['horn']), hold: new Set() }; honks++; step(30); }
  isla.input.bot = null;
  v.auto = { path: R.routeSrc, i: 0, speed, loop: false, boost };
  while (C.run === R && R.phase === 'go' && steps < 300 * 60) step(6);
  v.auto = null;
  const res = { id: 'welcome', tWalk, tA, honks, t: +R.t.toFixed(1), phase: R.phase, step: R.step, level: R.result ? R.result.level : null, intro: isla.game.progress.d.intro };
  if (C.run) C.end();
  isla.menus.closeAll();
  return res;
};
window.botTour = (speed = 14) => {
  const C = isla.game.challenges, g = isla.game;
  const R = toGo('tour');
  const v = R.car;
  const path = R.routeSrc;
  v.auto = { path, i: 0, speed, loop: false };
  let steps = 0, log = [];
  const lis = (type, d) => { if (type === 'crash' && d && d.v === v) log.push('crash ' + d.speed.toFixed(1)); };
  g.events.push(lis);
  let lastHappy = R.happy;
  while (C.run === R && R.phase === 'go' && steps < 330 * 60) {
    const s = R.stops.find(s => !s.done && !s.missed && Math.hypot(s.x - v.p.x, s.z - v.p.z) < 30);
    if (!v.auto) v.auto = { path, i: 0, speed, loop: false };
    v.auto.speed = s ? (Math.hypot(s.x - v.p.x, s.z - v.p.z) < 9 ? 0 : 6) : speed;
    isla.step(1 / 60, 6); steps += 6;
    if (R.happy < lastHappy - 0.5) { log.push(`${R.t.toFixed(0)}s happy ${lastHappy.toFixed(0)}→${R.happy.toFixed(0)} spd ${v.speedKmh.toFixed(0)}`); }
    lastHappy = R.happy;
  }
  g.events.splice(g.events.indexOf(lis), 1);
  v.auto = null;
  const res = { id: 'tour', speed, t: +R.t.toFixed(1), phase: R.phase, happy: Math.round(R.happy), stops: R.stops.map(s => s.done ? 'ok' : s.missed ? 'missed' : '-').join(','), level: R.result ? R.result.level : null, log: log.slice(0, 14) };
  if (C.run) C.end();
  isla.menus.closeAll();
  return res;
};
window.botFeed = (speed = 24) => {
  const C = isla.game.challenges, g = isla.game, W = g.world;
  const R = toGo('feed');
  const v = R.car, gm = W.gates.predator.mid;
  let steps = 0, honks = 0;
  v.auto = { path: [[v.p.x, v.p.y, v.p.z], [gm.x + 10, gm.y, gm.z], [gm.x - 12, gm.y, gm.z], [R.feed.x, R.feed.y, R.feed.z], [R.feed.x - 20, R.feed.y, R.feed.z]], i: 0, speed, loop: false, boost: true };
  while (R.step === 0 && C.run === R && steps < 140 * 60) {
    if (Math.hypot(v.p.x - R.feed.x, v.p.z - R.feed.z) < 18) { v.auto.speed = 0; isla.input.bot = { tap: new Set(['horn']), hold: new Set() }; honks++; }
    isla.step(1 / 60, 6); steps += 6; isla.input.bot = null;
  }
  const tDrop = +R.t.toFixed(1);
  v.auto = { path: [[v.p.x, v.p.y, v.p.z], [gm.x - 14, gm.y, gm.z], [gm.x + 14, gm.y, gm.z], [gm.x + 60, gm.y, gm.z]], i: 0, speed, loop: false, boost: true };
  while (C.run === R && R.phase === 'go' && steps < 150 * 60) { isla.step(1 / 60, 6); steps += 6; }
  v.auto = null;
  const rex = R.rex;
  const res = { id: 'feed', tDrop, honks, t: +R.t.toFixed(1), phase: R.phase, level: R.result ? R.result.level : null, gate: [Math.round(gm.x), Math.round(gm.z)], feed: [Math.round(R.feed.x), Math.round(R.feed.z)], car: [Math.round(v.p.x), Math.round(v.p.z)], rex: rex ? [Math.round(rex.p.x), Math.round(rex.p.z), rex.state] : null };
  if (C.run) C.end();
  isla.menus.closeAll();
  return res;
};
window.botBowl = (speed = 30, aim = 0) => {
  const C = isla.game.challenges, g = isla.game;
  const R = toGo('bowling');
  const v = R.car, B = C.bowl;
  const go = () => { v.auto = { path: [[B.start.x, B.start.y, B.start.z], [B.head.x + aim, B.head.y, B.head.z], [B.head.x + B.dx * 40, B.head.y, B.head.z + B.dz * 40]], i: 0, speed, loop: false, boost: true }; };
  go();
  let steps = 0, roll = 1, d1 = null;
  while (C.run === R && R.phase === 'go' && steps < 60 * 60) {
    isla.step(1 / 60, 6); steps += 6;
    if (R.roll !== roll) { d1 = 10 - B.pins.filter(p => p.state === 'up').length; roll = R.roll; go(); }
  }
  v.auto = null;
  const res = { id: 'bowling', t: +R.t.toFixed(1), roll1: d1, value: R.result && R.result.value, level: R.result ? R.result.level : null };
  if (C.run) C.end();
  isla.menus.closeAll();
  return res;
};
window.botAir = (speed = 34) => {
  const C = isla.game.challenges, g = isla.game, S = C.stunt;
  const R = toGo('air');
  const v = R.car;
  const path = [];
  for (let k = 0; k < 64; k++) { const a = 0.4 - 0.9 + k / 64 * Math.PI * 2; path.push([S.cx + Math.cos(a) * 46, 0, S.cz + Math.sin(a) * 46]); }
  v.auto = { path, i: 0, speed, loop: true, boost: true };
  let steps = 0, lands = [];
  const lis = (type, d) => { if (type === 'land' && d && d.v === v) lands.push(+d.air.toFixed(1)); };
  g.events.push(lis);
  while (C.run === R && R.phase === 'go' && steps < 70 * 60) { if (!v.auto) v.auto = { path, i: 0, speed, loop: true, boost: true }; isla.step(1 / 60, 6); steps += 6; }
  g.events.splice(g.events.indexOf(lis), 1);
  v.auto = null;
  const res = { id: 'air', air: +R.air.toFixed(1), lands, level: R.result ? R.result.level : null, value: R.result && R.result.value };
  if (C.run) C.end();
  isla.menus.closeAll();
  return res;
};
window.botDisco = () => {
  const C = isla.game.challenges, g = isla.game, D = g.dinos, P = g.player;
  const R = toGo('disco');
  const v = R.car, h = D.herds.valley;
  v.auto = { path: [[v.p.x, v.p.y, v.p.z], [h.x, 0, h.z], [h.x + 30, 0, h.z]], i: 0, speed: 22, loop: false };
  let steps = 0;
  while (C.run === R && R.phase === 'go' && Math.hypot(v.p.x - h.x, v.p.z - h.z) > 30 && steps < 60 * 60) { isla.step(1 / 60, 6); steps += 6; }
  v.auto = null;
  const tArrive = +R.t.toFixed(1);
  for (let k = 0; k < 40 && P.vehicle; k++) { isla.input.bot = { tap: new Set(['use']), hold: new Set() }; isla.step(1 / 60, 6); }
  isla.input.bot = { tap: new Set(['emote']), hold: new Set() }; isla.step(1 / 60, 2);
  let samples = [];
  while (C.run === R && R.phase === 'go' && steps < 130 * 60) {
    isla.step(1 / 60, 30); steps += 30;
    if (P.emote !== 'dance') { isla.input.bot = { tap: new Set(['emote']), hold: new Set() }; }
    else isla.input.bot = null;
    if (steps % 600 < 30) samples.push(R.best);
  }
  isla.input.bot = null;
  const res = { id: 'disco', tArrive, best: R.best, samples, level: R.result ? R.result.level : null, t: +R.t.toFixed(1) };
  if (C.run) C.end();
  isla.menus.closeAll();
  return res;
};
window.botSafari = () => {
  const C = isla.game.challenges, g = isla.game, D = g.dinos, P = g.player, M = isla.menus;
  const R = toGo('safari');
  const v = R.car;
  const shots = [];
  for (const key of ['longneck', 'trike', 'stego', 'raptor', 'ankylo']) {
    if (R.kinds.size >= 4 || C.run !== R) break;
    const d = D.list.find(x => x.key === key && x.mesh.visible && !x.baby);
    if (!d) { shots.push(key + ': none'); continue; }
    const back = key === 'longneck' ? 28 : 12;
    v.place(d.p.x + back, g.world.groundAt(d.p.x + back, d.p.z).y + 0.5, d.p.z, -Math.PI / 2);
    isla.step(1 / 60, 30);
    M.togglePhoto();
    const cam = g.cam;
    isla.step(1 / 60, 2);
    // put the crosshair on the middle of the dinosaur (photo pitch: + looks down)
    const e = g.camera.position, cy = d.p.y + d.height * 0.5, hd = Math.hypot(d.p.x - e.x, d.p.z - e.z);
    cam.photo.yaw = Math.atan2(d.p.x - e.x, d.p.z - e.z); cam.photo.pitch = Math.atan2(e.y - cy, hd); cam.photo.fov = 40;
    isla.step(1 / 60, 4);
    M.snap();
    shots.push(key + ': ' + [...R.kinds].join('/'));
    M.togglePhoto();
    isla.step(1 / 60, 30);
  }
  const res = { id: 'safari', kinds: R.kinds.size, phase: R.phase, shots, level: R.result ? R.result.level : null };
  if (C.run) C.end();
  M.closeAll();
  return res;
};
'ISLA FUEGO bots ready';
