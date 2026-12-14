// Al Qudra Airport: walking up from Airfield Road fills its 7 stands with planes; getting into the jet is an aircraft
// theft (two stars, the airport alarm), radar keeps the police search on the plane, the jet takes off down the runway
// and climbs (hold sprint for throttle, W to climb), the crew is hidden inside, and the stand gets a new plane.
(() => {
  const G = goldtide.game, c = G.player.char, A = G.airport, out = {};
  if (c.vehicle) G.player.exitVehicle(c, true);
  G.wanted.clear('test');
  const p0 = G.world.findGround(-8700, 4250, 12); c.pos.set(p0.x, p0.y, p0.z); c.prevPos.copy(c.pos); G.world.terrainR.warm(p0.x, p0.z);
  goldtide.step(1 / 60, 90);
  out.stands = A.slots.filter(s => s.v && !s.v.removed).length;
  const s = A.slots[0], v = s.v, p = G.world.findGround(s.x + 4, s.z, 12); c.pos.set(p.x, p.y, p.z); c.prevPos.copy(c.pos);
  G.player.tryEnter(c, false); goldtide.step(1 / 60, 30);
  out.entered = c.vehicle === v; out.wanted = G.wanted.level;
  const gy = G.world.groundAt(-9350, 4450, 50).y; v.pos.set(-9350, gy, 4450); v.prevPos.copy(v.pos); v.yaw = Math.PI / 2;
  const K = G.input.keys;
  K.add('ShiftLeft'); for (let i = 0; i < 8; i++) goldtide.step(1 / 60, 60);
  out.takeoffKmh = Math.round(v.speedPlane * 3.6);
  K.add('KeyW'); for (let i = 0; i < 6; i++) goldtide.step(1 / 60, 60); K.delete('KeyW');
  for (let i = 0; i < 6; i++) goldtide.step(1 / 60, 60); K.delete('ShiftLeft');
  out.alt = Math.round(v.pos.y - G.world.groundAt(v.pos.x, v.pos.z, 9999).y); out.kmh = Math.round(v.speedPlane * 3.6);
  out.wantedAfter = G.wanted.level;
  for (let i = 0; i < 3; i++) goldtide.step(1 / 60, 60);
  out.replaced = !!s.v && s.v !== v && !s.v.removed;
  out.ok = out.stands === 7 && out.entered && out.wanted >= 2 && out.alt > 150 && out.wantedAfter >= 2 && out.replaced;
  return JSON.stringify(out);
})()
