// Mission autopilot for headless smoke tests: plays whatever step is active by teleporting, skipping lines,
// picking the first choice, knocking out hostiles, and clicking through modals. Reports progress and failures.
(() => {
  const G = goldtide.game, M = G.missions;
  const log = [];
  const AP = window.autopilot = { log, choice: 0, fails: [], completed: [], stuck: 0, lastKey: '' };
  const tpChar = (c, x, z) => { const p = G.world.findGround(x, z, 12); c.pos.set(p.x, p.y, p.z); c.prevPos.copy(c.pos); c.vel.set(0, 0, 0); };
  const tpVeh = (v, x, z, yaw) => { const p = G.world.findGround(x, z, 12); v.pos.set(p.x, p.y + 0.3, p.z); v.prevPos.copy(v.pos); v.vel.set(0, 0, 0); if (yaw !== undefined) v.yaw = yaw; };
  const tpPlayer = (x, z) => { const c = G.player.char; if (c.vehicle) tpVeh(c.vehicle, x, z); else tpChar(c, x, z); };
  const pressKey = code => { G.input.keys.add(code); setTimeout(() => G.input.keys.delete(code), 0); AP._release = code; };
  const anyCar = () => {
    const c = G.player.char;
    if (c.vehicle) return c.vehicle;
    const v = G.vehicles.spawn('veh.duro.sandspit', c.pos.x + 4, c.pos.z, 0, { owner: 'player' });
    G.player.enterVehicle(c, v, 0); return v;
  };
  AP.system = {
    update() {
      if (AP._release) { G.input.keys.delete(AP._release); AP._release = null; }
      // modals: debrief continue / notices / fail sheet
      const ok = document.querySelector('.modal [data-a=ok]');
      if (ok) { ok.click(); return; }
      const fail = document.querySelector('.modal.fail, .modal .fail');
      if (fail) { const reason = fail.querySelector('p')?.textContent; AP.fails.push({ id: M._lastFailed?.id, reason, step: AP.lastKey }); (fail.querySelector('[data-a=cp]') || fail.querySelector('[data-a=re]')).click(); return; }
      if (G.mapView.isOpen) { AP.mapFocus = (AP.mapFocus || 0) + (G.mapView.focused ? 1 : 0); G.mapView.close(); }
      if (G.dialogue.convo) { AP.talks = (AP.talks || 0) + 1; G.dialogue.advance(); return; }
      if (G.dialogue.choiceEl) { G.dialogue.pick(Math.min(AP.choice, G.dialogue.choiceN - 1)); return; }
      if (G.dialogue.cur) G.dialogue.lineT = 0;
      const m = M.active;
      if (!m && !G.uiBlock && AP.autoStart !== false) {
        AP.idle = (AP.idle || 0) + 1;
        const next = M.available()[0];
        if (next && AP.idle > 30) {
          AP.idle = 0;
          const c = G.player.char, p = M.pos(next.start);
          if (c.vehicle) G.player.exitVehicle(c, true);
          if (next.lead && c.id !== next.lead) { G.player.setActive(next.lead); }
          const cc = G.player.char; tpChar(cc, p.x, p.z);
          G.wanted.clear('autopilot');
          if (!M.start(next.id)) log.push('START FAILED ' + next.id);
        }
        return;
      }
      if (!m || !m.step || m.failed) return;
      const s = m.step, st = m.st, c = G.player.char;
      const key = m.def.id + '#' + m.i + ':' + s.type;
      if (key !== AP.lastKey) { AP.lastKey = key; AP.stepT = 0; log.push(key); }
      AP.stepT = (AP.stepT || 0) + 1 / 60;
      if (m.stealth) m.stealth.sus = 0;
      if (G.wanted.level && s.type !== 'lose_wanted' && !m.def.fail?.some(f => f.type === 'wanted')) G.wanted.clear('autopilot');
      c.health = c.maxHealth;
      const P = {};
      switch (s.type) {
        case 'goto': {
          M.pos(s.at, P);
          if (s.veh && c.vehicle !== M.veh(s.veh)) { const v = M.veh(s.veh); if (v) { if (c.vehicle) G.player.exitVehicle(c, true); G.player.enterVehicle(c, v, 0); } }
          if (s.inVehicle && !c.vehicle) anyCar();
          if (s.onFoot && c.vehicle) G.player.exitVehicle(c, true);
          if (s.with) { const n = M.npc(s.with); if (n && !(n.vehicle && n.vehicle === c.vehicle)) { if (c.vehicle) G.player.enterVehicle(n, c.vehicle, Math.max(1, G.player.freeSeat(c.vehicle))); else tpChar(n, P.x + 1.5, P.z); } }
          if (AP.stepT > 0.2) tpPlayer(P.x, P.z);
          break;
        }
        case 'enter_vehicle': { const v = M.veh(s.veh); if (v && c.vehicle !== v) { if (c.vehicle) G.player.exitVehicle(c, true); G.player.enterVehicle(c, v, 0); } else if (!v) anyCar(); break; }
        case 'exit_vehicle': if (c.vehicle) G.player.exitVehicle(c, true); break;
        case 'talk': if (st.approach) { const n = M.npc(s.npc); if (n) tpPlayer(n.pos.x + 2.5, n.pos.z); } break;
        case 'need_car': anyCar(); break;
        // story-job arrival: drop the car 20 m short of the target, then let the scene play (or skip it with AP.skipArrive)
        case 'arrive': {
          const n = M.npc(s.npc); if (!n) break;
          if (!c.vehicle && !st.phase) anyCar();
          if (!st.placed && c.vehicle) { st.placed = true; const v = c.vehicle, a = Math.atan2(v.pos.x - n.pos.x, v.pos.z - n.pos.z) || 0; tpVeh(v, n.pos.x + Math.sin(a) * 20, n.pos.z + Math.cos(a) * 20, a + Math.PI); v.vel.set(-Math.sin(a) * 6, 0, -Math.cos(a) * 6); }
          (AP.phases = AP.phases || {})[m.def.id] = [...new Set([...(AP.phases[m.def.id] || []), st.phase || 'drive'])];
          if (AP.skipArrive && st.phase && st.phase !== 'drive') pressKey('Space');
          break;
        }
        case 'interact': if (AP.stepT > 0.2) st.done = true; break;
        case 'photo': {
          M.pos(s.at, P);
          if (c.vehicle) G.player.exitVehicle(c, true);
          if (Math.hypot(P.x - c.pos.x, P.z - c.pos.z) > (s.maxDist || 25) * 0.6) tpChar(c, P.x + 6, P.z + 6);
          G.camera.position.set(c.pos.x, c.pos.y + 1.6, c.pos.z); G.camera.lookAt(P.x, P.y + 1, P.z); G.camera.updateMatrixWorld();
          if (AP.stepT > 0.3) pressKey('KeyK');
          break;
        }
        case 'record': { const n = M.npc(s.npc); if (n) { if (c.vehicle) G.player.exitVehicle(c, true); if (Math.hypot(n.pos.x - c.pos.x, n.pos.z - c.pos.z) > s.maxDist * 0.3) tpChar(c, n.pos.x + 3, n.pos.z + 3); } break; }
        case 'escort': {
          const n = M.npc(s.npc); M.pos(s.to, P);
          if (n && !n.vehicle && c.vehicle) G.player.enterVehicle(n, c.vehicle, Math.max(1, G.player.freeSeat(c.vehicle)));
          if (n && !c.vehicle) tpChar(n, c.pos.x + 1.5, c.pos.z);
          if (AP.stepT > 0.3) { if (c.vehicle) tpVeh(c.vehicle, P.x, P.z); else { tpChar(c, P.x, P.z); if (n && !n.vehicle) tpChar(n, P.x + 1.5, P.z); } }
          break;
        }
        case 'chase': { const n = M.npc(s.npc); if (n && AP.stepT > 0.5) { if (n.vehicle) { n.vehicle.vel.set(0, 0, 0); n.vehicle.ctl.throttle = 0; tpChar(c, n.vehicle.pos.x + 4, n.vehicle.pos.z); if (c.vehicle) G.player.exitVehicle(c, true); } else n.knockT = 1.2; } break; }
        case 'fight': if (AP.stepT > 0.5) for (const id of st.ids || []) { const n = M.npc(id); if (n && n.alive && !n.downed) n.hurt(9999, 'bullet', c); } break;
        case 'require_tag': c.tags = c.tags || new Set(); c.tags.add(s.tag); break;
        case 'lose_wanted': G.wanted.clear('autopilot'); break;
        case 'tail': { const n = M.npc(s.npc); if (n) { const p = n.vehicle ? n.vehicle.pos : n.pos; if (AP.stepT > 1) n.arrived = true; const me = c.vehicle || c; const d = Math.hypot(p.x - me.pos.x, p.z - me.pos.z); if (d > 60 || d < 20) { if (c.vehicle) tpVeh(c.vehicle, p.x + 40, p.z); else tpChar(c, p.x + 40, p.z); } } break; }
        case 'lose_tail': for (const id of s.npcs || []) { const n = M.npc(id); if (n) { if (n.vehicle) tpVeh(n.vehicle, n.vehicle.pos.x + 900, n.vehicle.pos.z); else tpChar(n, n.pos.x + 900, n.pos.z); } } break;
        case 'wait_until': if (s.npcArrived) { const n = M.npc(s.npcArrived); if (n && AP.stepT > 1) { n.arrived = true; if (n.goal) tpChar(n, n.goal.x, n.goal.z); } } if (s.near) { const n = M.npc(s.near.npc); if (n) tpPlayer(n.pos.x + 1, n.pos.z); } break;
        case 'race': {
          if (st.count > 0 || !st.path) break;
          const me = st.racers[0]; if (!me.v) break;
          const gi = st.gates[me.gate % st.gates.length], gp = st.path[gi];
          const nx = st.path[Math.min(st.path.length - 1, gi + 1)];
          tpVeh(me.v, gp[0], gp[1], Math.atan2(nx[0] - gp[0], nx[1] - gp[1]));
          break;
        }
      }
      // long waits: skip mission timers that are only flavor
      if (s.type === 'wait' && AP.stepT > 1) st.t = s.seconds;
      if (AP.stepT > 90 && !AP.stuckLogged?.[key]) { (AP.stuckLogged = AP.stuckLogged || {})[key] = 1; AP.stuck++; log.push('STUCK ' + key + ' ' + JSON.stringify({ st: Object.fromEntries(Object.entries(st).filter(([k, v]) => typeof v !== 'object' || v === null)) })); }
    },
  };
  G.uiSystems.push(AP.system);
  G.events.on('mission:complete', e => AP.completed.push(e.id));
  // run n seconds of game time, rendering-free, letting timers fire
  AP.run = async (seconds, until) => {
    const ticks = Math.round(seconds * 60);
    for (let k = 0; k < ticks; k++) {
      G.step(1 / 60);
      if (k % 6 === 0) G.frame(0.1);
      if (k % 120 === 0) await new Promise(r => setTimeout(r, 0));
      if (until && until()) break;
    }
    return { completed: AP.completed.slice(), fails: AP.fails.slice(), active: M.active?.def.id, step: AP.lastKey, stuck: AP.stuck };
  };
  return 'autopilot ready';
})()
