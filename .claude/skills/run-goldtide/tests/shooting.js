// Shooting tests in the real game: tires on a moving traffic car, bodywork until it explodes, people by gun.
(async () => {
  const G = goldtide.game, THREE = goldtide.THREE, c = G.player.char, R = G.world.roads, out = {};
  goldtide.time(14); goldtide.weather('weather.clear_mild');
  G.wanted.enabled = false; c.maxHealth = c.health = 1e6;
  const run = async n => { for (let k = 0; k < n; k++) { G.step(1 / 60); if (k % 120 === 0) await new Promise(r => setTimeout(r, 0)); } };
  const shootAt = (w, target) => {
    c.arsenal.give(w); c.arsenal.select(w); c.arsenal.cool = 0; c.arsenal.reloadT = 0; c.arsenal.entry.mag = 99;
    const o = new THREE.Vector3(c.pos.x, c.pos.y + 1.5, c.pos.z), d = target.clone().sub(o).normalize();
    c.aiming = true; c.recoil = 0; return G.combat.fire(c, o, d, { spreadMul: 0 });
  };
  const e = R.edges.filter(e => e.name === 'Sheikh Zayed Road').sort((a, b) => b.len - a.len)[0];
  // 1) a traffic car at speed: shoot its front right tire
  {
    const p = R.pointOnEdge(e, 200, e.laneW * 0.5);
    goldtide.tp(p.x + 30, p.z + 30); await run(30);
    G.traffic.target = 0; for (const v of [...G.traffic.cars]) G.traffic.despawn(v);
    const before = G.traffic.cars.size;
    G.traffic.target = 1; G.traffic.spawnT = 0;
    let v = null;
    for (let k = 0; k < 600 && !v; k++) { await run(1); v = [...G.traffic.cars][0]; }
    if (!v) { out.tire = 'no traffic car'; } else {
      G.traffic.target = 0;
      await run(240); // get moving
      const sp0 = v.speed, hp0 = v.health;
      // stand beside it and shoot the front right tire
      const [fx, fz] = v.fwd(), rx = Math.cos(v.yaw), rz = -Math.sin(v.yaw), hw = v.dims.wid * 0.42, hl = v.dims.wb / 2;
      const wp = new THREE.Vector3(v.pos.x + fx * hl + rx * hw, v.pos.y + (v.dims.wr || 0.34), v.pos.z + fz * hl + rz * hw);
      c.pos.set(wp.x + rx * 6, v.pos.y, wp.z + rz * 6); c.prevPos.copy(c.pos);
      const hit = shootAt('wpn.pistol_c', wp);
      const st = { hitWheel: hit?.vehicle === v, flats: v.flats.map(Number).join(''), speedKmh: Math.round(sp0 * 3.6), healthLost: Math.round(hp0 - v.health), yaw0: v.yaw };
      const track = [];
      for (let s = 0; s < 8; s++) { await run(60); track.push({ s: s + 1, kmh: Math.round(v.speed * 3.6), fire: +v.fire.toFixed(1), destroyed: v.destroyed, driverIn: v.driver?.vehicle === v, drv: v.driver ? (v.driver === c ? 'player' : v.driver.kind) : null, ctl: [v.ctl.throttle, v.ctl.brake].join('/'), ai: !!v.ai, inCars: G.traffic.cars.has(v), gr: v.grounded, slope: +v.pitch.toFixed(3) }); }
      st.track = track; st.turned = +Math.abs(Math.atan2(Math.sin(v.yaw - st.yaw0), Math.cos(v.yaw - st.yaw0))).toFixed(2);
      st.exploded = v.destroyed; st.fire = v.fire;
      out.tire = st;
    }
  }
  // 2) a parked car's bodywork with a pistol until it explodes
  {
    for (const v of [...G.vehicles.list]) if (v !== c.vehicle) G.vehicles.remove(v);
    const p = R.pointOnEdge(e, 600, e.laneW * 0.5);
    goldtide.tp(p.x + 10, p.z); await run(5);
    const v = G.vehicles.spawn('veh.hypercar', p.x, p.z, 0, {});
    await run(5);
    c.pos.set(p.x + 10, v.pos.y, p.z); c.prevPos.copy(c.pos);
    let shots = 0, onFireAt = null, boomAt = null, t = 0;
    for (let k = 0; k < 60 * 30 && !v.destroyed; k++) {
      if (k % 10 === 0 && shots < 200) { shootAt('wpn.pistol_c', new THREE.Vector3(v.pos.x, v.pos.y + 0.9, v.pos.z)); shots++; if (v.fire > 0 && onFireAt === null) onFireAt = shots; }
      G.step(1 / 60); t += 1 / 60; if (v.destroyed) boomAt = +t.toFixed(1);
    }
    out.carBody = { gun: 'pistol_c', shotsToFire: onFireAt, secondsToExplode: boomAt, exploded: v.destroyed };
  }
  // 3) people: how many body shots each gun needs
  {
    const P = G.peds, res = {};
    for (const w of ['wpn.pistol_b', 'wpn.pistol_c', 'wpn.pistol_rev_big', 'wpn.smg_a', 'wpn.sg_pump', 'wpn.rifle_akish', 'wpn.sniper']) {
      const target = G.player.spawnNpc ? null : null;
      const ped = P.make(c.pos.x + 8, c.pos.z, c.pos.y, { state: "walk" });
      const a = ped || [...G.actors.list].find(x => x !== c && x.alive && !x.vehicle && x !== G.player.other && Math.hypot(x.pos.x - c.pos.x, x.pos.z - c.pos.z) < 80);
      if (!a) { res[w] = 'no person'; continue; }
      a.pos.set(c.pos.x + 8, c.pos.y, c.pos.z); a.prevPos?.copy(a.pos); a.health = a.maxHealth; a.armor = 0; a.alive = true;
      G.actors.rebuild();
      let n = 0;
      while (a.alive && n < 30) { a.pos.set(c.pos.x + 8, c.pos.y, c.pos.z); G.actors.rebuild(); shootAt(w, new THREE.Vector3(a.pos.x, a.pos.y + 1.1, a.pos.z)); n++; G.step(1 / 60); }
      res[w] = { shots: n, killed: !a.alive, hp: a.maxHealth };
    }
    out.people = res;
  }
  return JSON.stringify(out);
})()
