// Drive the hypercar and the bike along the longest roads at speed; count air time and bumps.
(async () => {
  const G = goldtide.game, c = G.player.char, R = G.world.roads, K = G.input.keys, out = [];
  G.traffic.target = 0; G.peds.target = 0; let ej = 0; G.events.on('vehicle:eject', () => ej++); G.events.on('vehicle:impact', e => { if (e.v === G.player.char.vehicle) window.lastImpact = { s: +e.speed.toFixed(1), col: e.collider?.tag || (e.other ? 'veh' : '?') }; });
  const edges = R.edges.filter(e => e.len > 400).sort((a, b) => b.len - a.len);
  const pick = [...new Set(edges.map(e => e.name))].slice(0, window.NROADS || 6).map(n => edges.find(e => e.name === n));
  for (const spec of (window.SPECS || ['veh.northstar.apex', 'veh.motogp'])) for (const e of pick) {
    if (c.vehicle) G.player.exitVehicle(c, true);
    for (const v of [...G.vehicles.list]) G.vehicles.remove(v);
    const p = R.pointOnEdge(e, 20, e.laneW * 0.5); const p2 = R.pointOnEdge(e, 30, e.laneW * 0.5); p.ang = Math.atan2(p2.x - p.x, p2.z - p.z);
    goldtide.tp(p.x, p.z); goldtide.step(1 / 60, 3);
    const v = G.vehicles.spawn(spec, p.x, p.z, p.ang, { owner: 'player' });
    G.player.enterVehicle(c, v, 0); v.health = 1e9; const st0 = { drv: v.driver === c, kind: v.kind, len: Math.round(e.len) };
    const st = { spec: v.spec.name, road: e.name, air: 0, hops: 0, maxAir: 0, maxVy: 0, maxStep: 0, maxPitchRate: 0, dist: 0, top: 0 };
    let wasG = true, prevY = v.pos.y, prevP = v.pitch, s0 = null;
    for (let k = 0; k < 60 * 25; k++) {
      const n = R.nearestEdge(v.pos.x, v.pos.z, 80, x => x === e);
      if (!n) { st.lost = k; break; } if (n.s > e.len - 40) { st.end = k; break; }
      if (s0 === null) s0 = n.s;
      K.delete('KeyA'); K.delete('KeyD');
      const t = R.pointOnEdge(e, n.s + 25, e.laneW * 0.5); const want = Math.atan2(t.x - v.pos.x, t.z - v.pos.z);
      let err = Math.atan2(Math.sin(want - v.yaw), Math.cos(want - v.yaw));
      if (err > 0.03) K.add('KeyA'); else if (err < -0.03) K.add('KeyD');
      if (v.speed < (window.VMAX || 99)) K.add('KeyW'); else K.delete('KeyW');
      G.step(1 / 60); if (k % 240 === 0) await new Promise(r => setTimeout(r, 0));
      if (!v.grounded) { st.air += 1 / 60; st.maxAir = Math.max(st.maxAir, v.airTime); if (wasG) st.hops++; }
      wasG = v.grounded;
      st.maxVy = Math.max(st.maxVy, Math.abs(v.vy));
      st.maxStep = Math.max(st.maxStep, Math.abs(v.pos.y - prevY) - Math.abs(v.vel.length()) * 0 ); prevY = v.pos.y;
      st.maxPitchRate = Math.max(st.maxPitchRate, Math.abs(v.pitch - prevP) * 60); prevP = v.pitch;
      st.dist = Math.abs(n.s - s0); st.top = Math.max(st.top, Math.round(v.speed * 3.6));
    }
    for (const k of ['KeyW', 'KeyA', 'KeyD']) K.delete(k);
    Object.assign(st, st0, { onIt: c.vehicle === v, ej, imp: window.lastImpact, hp: Math.round(c.health), alive: c.alive, vhp: Math.round(v.health), endK: st.end, lostK: st.lost }); for (const k in st) if (typeof st[k] === 'number') st[k] = +st[k].toFixed(2);
    out.push(st);
  }
  return JSON.stringify(out);
})()
