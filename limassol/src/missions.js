// Challenges: races, heists, the air raid and the tank battle.
import * as THREE from 'three';
import { G, rand, pick, dist2, money } from './state.js';
import { spawnVehicle, nearestVehicle } from './vehicles.js';
import { spawnPed } from './people.js';
import { addWanted } from './combat.js';

export const CHALLENGES = [
  {
    id: 'molos', icon: '🏁', name: 'Molos Sprint',
    desc: 'Race down the seafront from the Old Port to the Marina. Eight gates, one clock.',
    reward: 900,
  },
  {
    id: 'steal', icon: '🚗', name: 'Five-Finger Discount',
    desc: 'Steal five cars in four minutes. Drivers count too — pull them out and go.',
    reward: 1200,
  },
  {
    id: 'shops', icon: '🏪', name: 'Periptero Panic',
    desc: 'Rob three shops in five minutes and get away before the police box you in.',
    reward: 1500,
  },
  {
    id: 'harbour', icon: '⛵', name: 'Harbour Hop',
    desc: 'Swim or drive to the marina, steal a boat and reach the marker out at sea.',
    reward: 1300,
  },
  {
    id: 'sky', icon: '✈️', name: 'Sky Pirate',
    desc: 'Board the cargo ship, steal the plane on its deck, and fly through three rings.',
    reward: 2500,
  },
  {
    id: 'tanks', icon: '🪖', name: 'Tank Trouble',
    desc: 'The army is rolling down Makarios Avenue. Steal a tank or blow two of them up.',
    reward: 2200,
  },
  {
    id: 'airraid', icon: '💥', name: 'Amathus Air Raid',
    desc: 'Planes are strafing the coast road. Shoot two down or survive the raid.',
    reward: 2600,
  },
  {
    id: 'kick', icon: '🦵', name: 'Kickabout',
    desc: 'Pull five drivers out of their cars and kick them onto the road. Pure chaos.',
    reward: 800,
  },
];

let active = null;

function marker(x, z, color = 0xf2b544) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.CylinderGeometry(4, 4, 0.4, 24),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.2, transparent: true, opacity: 0.85 }),
  );
  ring.position.y = 0.3;
  g.add(ring);
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 2.4, 40, 12, 1, true),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }),
  );
  beam.position.y = 20;
  g.add(beam);
  g.position.set(x, G.world.groundY(x, z), z);
  G.scene.add(g);
  G.markers.push(g);
  return g;
}

function clearMarkers() {
  for (const m of G.markers) G.scene.remove(m);
  G.markers.length = 0;
}

function objective(text) {
  G.objective = text;
}

function finish(win, text) {
  const c = active;
  if (!c) return;
  clearMarkers();
  if (win) {
    G.money += c.def.reward;
    G.flags.banner = { title: 'CHALLENGE COMPLETE', sub: `${c.def.name} · +${money(c.def.reward)}`, t: G.time };
    G.flags.toast = { text: `${c.def.name} complete · +${money(c.def.reward)}`, t: G.time };
    G.flags.done = G.flags.done || {};
    G.flags.done[c.def.id] = true;
    saveDone();
  } else {
    G.flags.banner = { title: text || 'CHALLENGE FAILED', sub: c.def.name, t: G.time };
  }
  G.challenge = null;
  active = null;
  G.objective = null;
}

function saveDone() {
  try { localStorage.setItem('limassol-heat-done', JSON.stringify(G.flags.done)); } catch (e) { /* ignore */ }
}

export function loadDone() {
  try { G.flags.done = JSON.parse(localStorage.getItem('limassol-heat-done') || '{}'); } catch (e) { G.flags.done = {}; }
}

export function startChallenge(id) {
  const def = CHALLENGES.find((c) => c.id === id);
  if (!def || !G.player) return;
  stopChallenge(true);
  clearMarkers();
  G.wanted = 0;
  const P = G.player;
  if (P.vehicle) P.vehicle.exit(P);
  P.ship = null;

  active = { def, t: 0, data: {} };
  G.challenge = active;
  G.flags.banner = { title: def.name, sub: def.desc, t: G.time };

  if (id === 'molos') {
    P.pos.set(-700, 0, 742);
    P.camYaw = Math.PI / 2;
    const gates = [];
    for (let i = 0; i < 8; i++) {
      gates.push(marker(-520 + i * 190, 742, 0xf2b544));
    }
    active.data = { gates, idx: 0, time: 0 };
    objective('Molos Sprint · reach the marina — <b>0/8</b> gates');
  } else if (id === 'steal') {
    active.data = { start: G.stats.stolen, time: 240 };
    objective('Five-Finger Discount · steal 5 cars in 4:00 — <b>0/5</b>');
  } else if (id === 'shops') {
    active.data = { start: G.stats.robbed, time: 300 };
    objective('Periptero Panic · rob 3 shops in 5:00 — <b>0/3</b>');
  } else if (id === 'harbour') {
    active.data = { time: 0 };
    active.data.goal = marker(620, 1180, 0x4fd1c5);
    objective('Harbour Hop · steal a boat at the marina and reach the marker');
  } else if (id === 'sky') {
    active.data = { rings: [], idx: 0 };
    const ship = G.vehicles.find((v) => v.kind === 'cargo');
    active.data.ship = ship;
    for (let i = 0; i < 3; i++) {
      const r = marker(700 + i * 260, 900 + i * 40, 0x8ecbff);
      r.position.y = 60 + i * 12;
      active.data.rings.push(r);
    }
    objective('Sky Pirate · board the cargo ship, steal the plane, fly the 3 rings');
  } else if (id === 'tanks') {
    active.data = { tanks: [], time: 0 };
    for (let i = 0; i < 2; i++) {
      const v = spawnVehicle('tank', -60 + i * 90, 320 + i * 40, 0.1, {});
      v.chase = true;
      v.army = true;
      active.data.tanks.push(v);
    }
    objective('Tank Trouble · destroy 2 tanks with rockets');
  } else if (id === 'airraid') {
    active.data = { planes: [], time: 0, bombs: 0 };
    for (let i = 0; i < 2; i++) {
      const p = spawnVehicle('jet', 400 + i * 300, 1200, 0, {});
      p.chase = true;
      p.air = true;
      p.alt = 90;
      p.pos.y = 90;
      active.data.planes.push(p);
    }
    objective('Amathus Air Raid · shoot down 2 planes or survive 90 s');
  } else if (id === 'kick') {
    active.data = { start: G.stats.kicked, time: 300 };
    objective('Kickabout · pull drivers out and kick 5 of them — <b>0/5</b>');
  }
}

export function stopChallenge(silent) {
  if (!active) return;
  clearMarkers();
  if (!silent) G.flags.banner = { title: 'CHALLENGE ABANDONED', sub: active.def.name, t: G.time };
  G.challenge = null;
  active = null;
  G.objective = null;
  for (const v of G.vehicles) if (v.army) { v.army = false; v.chase = false; }
}

export function updateChallenge(dt) {
  if (!active) return;
  const P = G.player;
  if (!P) return;
  active.t += dt;
  const d = active.data;
  const id = active.def.id;

  if (id === 'molos') {
    d.time += dt;
    const gate = d.gates[d.idx];
    if (gate) {
      if (dist2(P.pos.x, P.pos.z, gate.position.x, gate.position.z) < 16) {
        d.idx++;
        d.gates[d.idx - 1].visible = false;
        G.flags.toast = { text: `Gate ${d.idx}/8 · ${d.time.toFixed(1)}s`, t: G.time };
        if (d.idx >= 8) {
          finish(true);
          return;
        }
      }
      objective(`Molos Sprint · gate <b>${d.idx + 1}/8</b> · ${d.time.toFixed(1)}s`);
    }
    return;
  }

  if (id === 'steal') {
    const n = Math.min(5, G.stats.stolen - d.start);
    objective(`Five-Finger Discount · steal 5 cars in ${fmt(d.time - active.t)} — <b>${n}/5</b>`);
    if (n >= 5) { finish(true); return; }
    if (active.t > d.time) { finish(false, 'TIME UP'); return; }
  }

  if (id === 'molos') {
    const g = d.gates[d.idx];
    if (g) {
      if (dist2(P.pos.x, P.pos.z, g.position.x, g.position.z) < 16) {
        G.scene.remove(g);
        d.idx++;
        G.flags.toast = { text: `Gate ${d.idx}/8 · ${active.t.toFixed(1)}s`, t: G.time };
        if (d.idx >= 8) { finish(true); return; }
      }
    }
    objective(`Molos Sprint · ${fmt(active.t)} · <b>${d.idx}/8</b> gates`);
  }

  if (id === 'shops') {
    const n = Math.min(3, G.stats.robbed - d.start);
    objective(`Periptero Panic · rob 3 shops in ${fmt(d.time - active.t)} — <b>${n}/3</b>`);
    if (n >= 3) { finish(true); return; }
    if (active.t > d.time) { finish(false, 'TIME UP'); return; }
  }

  if (id === 'harbour') {
    const d2 = dist2(P.pos.x, P.pos.z, 620, 1180);
    if (d2 < 18) { finish(true); return; }
    objective(`Harbour Hop · reach the marker <b>${Math.round(d2)} m</b> — a boat helps`);
    if (d2 < 22) { finish(true); return; }
  }

  if (id === 'sky') {
    const plane = G.vehicles.find((v) => v.kind === 'plane' && v.isPlayer);
    if (plane) {
      const ring = d.rings[d.idx];
      if (ring) {
        const dd = dist2(plane.pos.x, plane.pos.z, ring.position.x, ring.position.z);
        if (dd < 40 && Math.abs(plane.pos.y - ring.position.y) < 30) {
          G.scene.remove(ring);
          d.idx++;
          G.flags.toast = { text: `Ring ${d.idx}/3`, t: G.time };
          if (d.idx >= 3) { finish(true); return; }
        }
      }
      objective(`Sky Pirate · fly through the rings — <b>${d.idx}/3</b>`);
    } else if (P.ship) {
      objective('Sky Pirate · walk to the plane on the deck and press <b>F</b>');
    } else {
      objective('Sky Pirate · board the cargo ship out past the marina');
    }
  }

  if (id === 'tanks') {
    const left = d.tanks.filter((v) => !v.wrecked).length;
    objective(`Tank Trouble · destroy 2 tanks — <b>${2 - left}/2</b>`);
    if (left === 0) { finish(true); return; }
    for (const t of d.tanks) {
      if (!t.wrecked && !t.chase) t.chase = true;
    }
  }

  if (id === 'airraid') {
    const down = d.planes.filter((p) => p.wrecked).length;
    objective(`Amathus Air Raid · shoot down the planes — <b>${down}/2</b> · survive ${fmt(90 - active.t)}`);
    if (down >= 2) { finish(true); return; }
    if (active.t > 90) { finish(true); return; }
    for (const p of d.planes) {
      if (p.wrecked) continue;
      p.pos.y = Math.max(60, p.pos.y);
      p.speed = Math.max(45, p.speed);
      if (Math.random() < dt * 0.6) {
        // strafe the road near the player with a small explosion
        const x = P.pos.x + rand(-40, 40);
        const z = P.pos.z + rand(-40, 40);
        G.flags.airstrike = { x, z, t: G.time };
      }
    }
  }

  if (id === 'kick') {
    const n = Math.min(5, G.stats.kicked - d.start);
    objective(`Kickabout · kick 5 drivers — <b>${n}/5</b>`);
    if (n >= 5) { finish(true); return; }
    if (active.t > d.time) { finish(false, 'TIME UP'); return; }
  }
}

function fmt(s) {
  s = Math.max(0, Math.floor(s));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
