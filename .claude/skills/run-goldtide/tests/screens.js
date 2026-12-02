// Puts the game into a named visual state for a screenshot. Usage: set window.SCREEN before evaluating.
(async () => {
  const G = goldtide.game, c = () => G.player.char, s = window.SCREEN;
  const settle = async (n = 30) => { goldtide.step(1 / 60, n); await new Promise(r => setTimeout(r, 50)); };
  const closeAll = () => { G.phone.close(); G.mapView.close(); G.menus.closePause(); G.photo.close(); document.querySelectorAll('.modal').forEach(m => m.remove()); for (const k of [...G.flow.blockers]) if (k !== 'title') G.setBlock(k, false); };
  closeAll();
  if (s === 'drive') {
    G.time.hours = 17.6; goldtide.tp(-2700, 1600); await settle(10);
    const v = G.vehicles.spawn('veh.palmetto.pony', c().pos.x, c().pos.z, Math.PI, { owner: 'player', paint: '#c0392b' });
    G.player.enterVehicle(c(), v, 0); v.vel.set(0, 0, -18);
    for (let k = 0; k < 90; k++) { v.ctl.throttle = 0.7; G.step(1 / 60); }
    await settle(20);
  } else if (s === 'phone') { G.phone.open(); await settle(2); }
  else if (s === 'phone_story') { G.phone.open('missions'); await settle(2); }
  else if (s === 'phone_challenges') { G.phone.open('challenges'); await settle(2); }
  else if (s === 'map') { G.mapView.open(); G.mapView.zoom = 0.35; await settle(2); G.mapView.draw(); }
  else if (s === 'pause') { G.menus.pause('settings'); await settle(2); }
  else if (s === 'help') { G.menus.pause('help'); await settle(2); }
  else if (s === 'night') { if (c().vehicle) G.player.exitVehicle(c(), true); G.time.hours = 22.5; goldtide.tp(1200, -940); await settle(60); }
  else if (s === 'drive2') {
    if (c().vehicle) G.player.exitVehicle(c(), true);
    G.time.hours = 16.5; goldtide.tp(-4500, 700); await settle(10);
    const v = G.vehicles.spawn('veh.northstar.apex', c().pos.x, c().pos.z, Math.PI, { owner: 'player', paint: '#e8a33a' });
    G.player.enterVehicle(c(), v, 0); v.vel.set(0, 0, -22);
    for (let k = 0; k < 120; k++) { v.ctl.throttle = 0.6; G.step(1 / 60); if (k % 4 === 0) G.frame(4 / 60); }
  }
  else if (s === 'downtown') { if (c().vehicle) G.player.exitVehicle(c(), true); G.time.hours = 11; goldtide.tp(430, 1000); await settle(60); }
  else if (s === 'beach') { G.time.hours = 9; goldtide.tp(-4800, -1500); await settle(40); }
  else if (s === 'photo') { G.time.hours = 18.4; goldtide.tp(0, 1600); await settle(30); G.photo.open(); await settle(2); }
  else if (s === 'shop') { const p = G.world.pois.find(q => q.type === 'food'); goldtide.tp(p.x, p.z + 2); await settle(10); G.places.food(p); await settle(2); }
  return s + ' ready: ' + G.world.placeName(c().pos.x, c().pos.z);
})()
