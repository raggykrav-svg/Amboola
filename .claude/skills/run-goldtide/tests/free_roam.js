// Free roam checks: saves, activities, collectibles, jobs, events. Uses the autopilot for races.
(async () => {
  const G = goldtide.game, A = G.activities, M = G.missions, out = {};
  autopilot.autoStart = false;
  const c0 = () => G.player.char;
  const tp = (x, z) => goldtide.tp(x, z);
  const run = s => autopilot.run(s);
  out.start = { cash: G.economy.cash, partner: G.flags.get('partner_unlocked'), done: [...M.done], avail: M.available().map(d => d.id) };
  // ---- save and load
  G.time.hours = 12;
  tp(-235, 140); await run(0.5);
  G.saveGame(1);
  const savedCash = G.economy.cash, savedPos = [c0().pos.x, c0().pos.z];
  G.economy.earn(1000, 'test'); tp(1500, 300); await run(0.5);
  G.loadGame(1); await run(0.5);
  out.save = { slots: G.save.list().filter(s => !s.empty).map(s => s.slot), cashRestored: G.economy.cash === savedCash, posErr: Math.round(Math.hypot(c0().pos.x - savedPos[0], c0().pos.z - savedPos[1])) };
  // ---- Night Line street race (autopilot drives through the gates)
  G.time.hours = 23; G.time._lastHour = 23;
  const { RACES } = await import('./data/activities/activities_data.js');
  const R = RACES[0];
  tp(R.from[0], R.from[1]); await run(0.3);
  const car = G.vehicles.spawn('veh.duro.sandspit', c0().pos.x + 3, c0().pos.z, 0, { owner: 'player' });
  G.player.enterVehicle(c0(), car, 0);
  const cashR = G.economy.cash;
  A.startRace('westyard_shakedown');
  out.raceStarted = M.active?.def.id;
  await autopilot.run(240, () => !M.active);
  out.race = { won: [...A.racesWon], net: G.economy.cash - cashR, fails: autopilot.fails.length };
  // ---- taxi shift
  if (c0().vehicle) G.player.exitVehicle(c0(), true);
  G.time.hours = 14;
  tp(900, 300); await run(0.3);
  const taxi = G.vehicles.spawn('veh.taxi.bay', c0().pos.x + 3, c0().pos.z, 0, { owner: 'player' });
  G.player.enterVehicle(c0(), taxi, 0); await run(0.2);
  A.startTaxi(); await run(0.2);
  const tj = A.job;
  out.taxiPhase0 = tj?.phase;
  if (tj?.fare) {
    const f = tj.fare;
    taxi.pos.set(f.pos.x + 3, f.pos.y + 0.3, f.pos.z); taxi.prevPos.copy(taxi.pos); taxi.vel.set(0, 0, 0);
    await run(0.5);
    out.taxiPhase1 = A.job?.phase;
    if (A.job?.dest) { const d = A.job.dest, gp = G.world.findGround(d.x, d.z, 10); taxi.pos.set(gp.x, gp.y + 0.3, gp.z); taxi.prevPos.copy(taxi.pos); taxi.vel.set(0, 0, 0); await run(0.5); }
  }
  out.taxi = { fares: A.fares, job: A.job?.phase };
  A.endJob(); G.player.exitVehicle(c0(), true); await run(0.3);
  // ---- courier
  const store = G.world.pois.find(p => p.type === 'store');
  tp(store.x, store.z + 3); await run(0.3);
  A.startCourier(store);
  const dest = A.job?.dest;
  if (dest) { tp(dest.x, dest.z); await run(0.5); }
  out.courier = { deliveries: A.deliveries, job: A.job?.kind || null };
  // ---- fishing
  const pier = A.piers[0];
  tp(pier.x, pier.z); await run(0.3);
  A.startFishing(); const F = A.fishing;
  if (F) { F.t = 0; await run(0.1); if (A.fishing) { A.fishing.phase = 'reel'; A.fishing.t = 3; A.fishing.taps = 7; await run(0.1); } }
  out.fish = { fish: A.fish, active: !!A.fishing };
  // ---- collectibles
  const tk = A.tokenList[0]; tp(tk.x, tk.z); await run(0.5);
  const cat = A.catList[0]; A.collectCat(cat);
  out.collect = { tokens: A.tokens.size, cats: A.cats.size };
  // ---- random event director
  G.time.hours = 21; A.eventCool = 0; tp(-2700, 1000); await run(0.2);
  out.event = A.event ? 'spawned' : 'none (conditions)';
  for (let k = 0; k < 12 && !A.event; k++) { A.eventCool = 0; await run(0.1); }
  out.event2 = A.event ? 'spawned' : 'none';
  // ---- stunt jump: launch a car up the first ramp
  const r = A.ramps[0];
  const fx = Math.sin(r.yaw), fz = Math.cos(r.yaw);
  const sx = r.x - fx * 40, sz = r.z - fz * 40;
  tp(sx, sz); await run(0.2);
  const jc = G.vehicles.spawn('veh.duro.sandspit', sx, sz, r.yaw, { owner: 'player' });
  G.player.enterVehicle(c0(), jc, 0);
  jc.yaw = r.yaw; jc.vel.set(fx * 32, 0, fz * 32);
  let maxY = 0;
  for (let k = 0; k < 360; k++) { jc.ctl.throttle = 1; jc.ctl.steer = 0; G.step(1 / 60); if (k % 6 === 0) G.frame(0.1); maxY = Math.max(maxY, jc.pos.y - r.ground); if (A.jumpsDone.size) break; }
  out.jump = { done: A.jumpsDone.size, maxAir: maxY.toFixed(1), speed: Math.round(jc.speed) };
  return JSON.stringify(out, null, 1);
})()
