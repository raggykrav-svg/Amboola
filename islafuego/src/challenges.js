// Challenges: 15 missions with bronze, silver and gold medals, the glowing beacons that start them, the golden
// eggs hidden around the island, the stunt park and the giant bowling pins on the helipad.
import * as THREE from 'three';
import { buildHat } from './player.js';
import { clamp, lerp, damp, angleDiff, rng, fmtTime, TAU } from './util.js';
import { beam, badgeSprite, labelSprite, ring, goldenEgg, spottedEgg, bowlingPin, rampMesh, burger, tourist, beamTime } from './props.js';

export const MEDALS = ['', '🥉', '🥈', '🥇'];
const CAST = {
  lola: ['Chief Ranger Lola', '👒'],
  fuego: ['FUEGO-9000', '🤖'],
  bones: ['Professor Bones', '🧓'],
  tourist: ['Tourists', '📸'],
};

// ------------------------------------------------------------------ the missions
// start(W, C) -> { x, y, z, yaw }; medal: lower times are better ('time') or higher scores ('score')
const DEFS = [
  {
    id: 'welcome', icon: '🛻', name: 'Welcome Aboard', tags: ['kid'],
    blurb: 'Your first day! Hop in the jeep at the ferry dock, drive up to the park gate and honk to open it.',
    start: (W) => { const m = W.markers.SPAWN_PLAYER_dock; return { x: m.p[0], y: m.p[1], z: m.p[2], yaw: Math.PI }; },
    medal: { kind: 'time', g: 62, s: 85, b: 170 }, limit: 240,
    intro: [['lola', 'Welcome to <b>Isla Fuego</b>, new ranger! I\'m Chief Ranger Lola.'], ['lola', 'Your jeep is parked by the road. Hop in and drive up to the park gate!'], ['fuego', 'HELLO NEW HUMAN. I AM FUEGO-9000, THE PARK COMPUTER. EVERYTHING IS 100% UNDER CONTROL. *bzzt*']],
    setup(R, C) {
      const v = C.game.vehicles.get('jeep_dock');
      if (v) { C.game.home(v); v.auto = null; }
      R.car = v;
      C.game.world.setGate('entrance', false);
      C.gateHold = true;
      const main = C.road('main');
      const gi = C.nearestIndex(main.pts, C.game.world.gates.entrance.mid);
      R.legA = C.addRoute(R, main.pts.slice(12, gi - 5), 70, { finish: false });
      R.legB = main.pts.slice(gi + 6);
      R.step = 0;
    },
    tick(R, C) {
      const P = C.game.player, W = C.game.world;
      if (R.step === 0) {
        C.obj('Hop in the jeep', `Walk to the jeep and press ${C.key('use')}`);
        C.target(R.car.p.x, R.car.p.y + 3, R.car.p.z);
        if (P.vehicle === R.car) { R.step = 1; C.say('lola', 'Lovely! Follow the orange rings up the hill.'); }
      } else if (R.step === 1) {
        C.obj('Drive to the park gate', 'Follow the rings', C.routeProgress(R));
        if (C.tickRoute(R)) { R.step = 2; C.say('lola', `The gate is closed. Give it a friendly honk! ${C.key('horn')}`); }
      } else if (R.step === 2) {
        const g = W.gates.entrance;
        C.obj('Open the gate', `Honk the horn ${C.key('horn')}`);
        C.target(g.mid.x, g.mid.y + 6, g.mid.z);
        if (g.target > 0) { R.step = 3; C.addRoute(R, R.legB, 70, { finish: true }); C.say('fuego', 'GATE OPENED. PLEASE DO NOT LET THE DINOSAURS OUT. OR IN. OR ANYWHERE.'); }
      } else if (R.step === 3) {
        C.obj('Drive to the Visitor Centre', 'Follow the rings to the finish', C.routeProgress(R));
        if (C.tickRoute(R)) C.finish(true, R.t);
      }
    },
    event(R, C, type) {
      if (type === 'horn' && R.step === 2) {
        const g = C.game.world.gates.entrance, v = C.game.player.vehicle;
        if (v && Math.hypot(v.p.x - g.mid.x, v.p.z - g.mid.z) < 80) C.game.world.setGate('entrance', true);
        else C.toast('Get closer to the gate and honk!');
      }
    },
    cleanup(R, C) { C.gateHold = false; C.progress.d.intro = true; C.progress.save(); },
    done: ['lola', 'Welcome to the team, Ranger! The whole island is yours. Look for the glowing beacons: each one is a challenge.'],
  },
  {
    id: 'hats', icon: '🎩', name: 'Hat Snatchers', tags: ['kid'],
    blurb: 'Four cheeky Compies raided the gift shop and ran off wearing the hats! Catch them and grab the hats back.',
    start: (W) => { const m = W.markers.SPAWN_PLAYER_visitor_centre; return { x: m.p[0], y: m.p[1], z: m.p[2] - 4, yaw: Math.PI }; },
    medal: { kind: 'time', g: 40, s: 70, b: 150 }, limit: 180, foot: true,
    intro: [['lola', 'Uh oh. The Compies raided the gift shop again!'], ['lola', `Catch each thief and press ${'{use}'} to grab the hat. They get tired after running, so keep chasing!`]],
    setup(R, C) {
      const D = C.game.dinos, W = C.game.world, st = R.st, rnd = rng(42);
      const free = (x, z) => { const y = W.groundAt(x, z).y; return D.okGround(x, z) && !W.collide(x, z, 1.2, y + 0.2, y + 1.5, {}).hit; };
      D.noSteal = true;
      R.thieves = [];
      const hats = ['party', 'cowboy', 'chef', 'crown'];
      // one thief at each corner of the Visitor Centre: two out front, two hiding behind it
      const cx = st.x, cz = st.z - 40;
      for (let i = 0; i < 4; i++) {
        let x = st.x, z = st.z;
        for (let k = 0; k < 30; k++) { const a = (i + 0.5) / 4 * TAU + (rnd() - 0.5) * 1.2, r = 34 + rnd() * 26; x = cx + Math.cos(a) * r; z = cz + Math.sin(a) * r; if (free(x, z)) break; }
        const d = D.spawn('compy', x, z, { radius: 50, scale: 1.25 });
        d.name = 'Compy thief'; d.leash = { x: cx, z: cz, r: 75 };
        const hat = buildHat(hats[i]); hat.scale.setScalar(0.8); hat.position.set(0, 0.18, 0.02);
        d.b.head.add(hat); d.giftHat = hat; d.hatName = hats[i];
        d.ctl = thiefBrain;
        d.tagPrompt = 'Grab the hat!';
        d.onTag = (dd) => {
          dd.onTag = null; dd.tagged = true;
          dd.b.head.remove(dd.giftHat);
          R.got++;
          C.game.fx?.confetti(dd.p.x, dd.p.y + 1, dd.p.z);
          C.game.audio?.sfx('pop');
          C.toast(`Got the ${dd.hatName} hat! ${R.got}/4`, 'good');
          dd.setState('dance', 3);
        };
        R.thieves.push(d); R.dinos.push(d);
      }
      R.got = 0;
    },
    tick(R, C) {
      C.obj('Catch the hat thieves', `Get close and press ${C.key('use')}`, R.got / 4);
      const left = R.thieves.filter(d => !d.tagged);
      const P = C.game.player;
      let best = null, bd = 1e9;
      for (const d of left) { const dd = Math.hypot(d.p.x - P.p.x, d.p.z - P.p.z); if (dd < bd) { bd = dd; best = d; } }
      if (best) C.target(best.p.x, best.p.y + 2, best.p.z, true); else C.target(null);
      if (R.got >= 4) C.finish(true, R.t);
    },
    cleanup(R, C) { C.game.dinos.noSteal = false; },
    done: ['lola', 'All the hats are back in the shop. The Compies say sorry. They do not mean it.'],
  },
  {
    id: 'eggs', icon: '🥚', name: 'Runaway Eggs', tags: ['kid'],
    blurb: 'A clumsy Longneck kicked over the nest! Collect the 8 dino eggs in the valley before they hatch.',
    start: () => ({ x: -38, y: 0, z: -470, yaw: Math.PI / 2 }), car: 'jeep_ranger',
    medal: { kind: 'time', g: 80, s: 115, b: 175 }, limit: 180,
    intro: [['bones', 'Professor Bones here. Eight eggs rolled out of the nest and they are about to hatch!'], ['bones', 'Drive through the valley gate and bring them all back. Gently! Well… quickly is fine.']],
    setup(R, C) {
      C.game.world.setGate('herbivore', true);
      const D = C.game.dinos, rnd = rng(1207);
      const pts = [];
      for (let k = 0; k < 400 && pts.length < 8; k++) {
        const x = 30 + rnd() * 330, z = -700 + rnd() * 360;
        if (!D.okGround(x, z) || !D.inFence('herbivore', x, z)) continue;
        let edge = false;
        for (const [ox, oz] of [[12, 0], [-12, 0], [0, 12], [0, -12]]) if (!D.inFence('herbivore', x + ox, z + oz)) edge = true;
        if (edge || pts.some(p => Math.hypot(p[0] - x, p[1] - z) < 45)) continue;
        pts.push([x, z]);
      }
      const COLS = [['#cfe9b0', '#5c8a3a'], ['#ffe0b0', '#d0702a'], ['#d8e8ff', '#3a6ab0'], ['#ffd6e8', '#c0407a']];
      R.eggs = pts.map(([x, z], i) => {
        const y = C.game.world.groundAt(x, z).y;
        const g = new THREE.Group(); g.position.set(x, y, z);
        const e = spottedEgg(...COLS[i % 4]); g.add(e);
        const b = beam('#9dff6a', 26, 1.1, 0.5); g.add(b);
        C.prop(R, g);
        return { g, e, x, y, z, got: false, ph: i };
      });
      R.got = 0;
    },
    tick(R, C, dt) {
      C.obj('Collect the runaway eggs', `${R.got}/8 eggs · they hatch at ${fmtTime(R.def.limit)}!`, R.got / 8);
      const p = C.game.player.vehicle ? C.game.player.vehicle.p : C.game.player.p;
      let best = null, bd = 1e9;
      for (const e of R.eggs) {
        if (e.got) continue;
        e.ph += dt;
        e.e.rotation.z = Math.sin(e.ph * 7) * (R.t > R.def.limit - 30 ? 0.35 : 0.12);    // wobble harder when they are about to hatch
        const d = Math.hypot(p.x - e.x, p.z - e.z);
        if (d < 4.2 && Math.abs(p.y - e.y) < 4) {
          e.got = true; e.g.visible = false; R.got++;
          C.game.fx?.confetti(e.x, e.y + 1, e.z); C.game.audio?.sfx('egg');
          C.toast(`🥚 Egg ${R.got}/8`, 'good', 1.6);
        } else if (d < bd) { bd = d; best = e; }
      }
      if (best) C.target(best.x, best.y + 3, best.z, true); else C.target(null);
      if (R.got >= 8) C.finish(true, R.t);
    },
    timeout(R, C) {
      for (const e of R.eggs) if (!e.got) C.game.fx?.burst(14, { x: e.x, y: e.y + 1, z: e.z, tile: 'star', color: '#ffe14a' }, 2, 3);
      return 'The eggs hatched! Baby dinos everywhere! 🐣';
    },
    cleanup(R, C) { C.closeGateLater('herbivore'); },
    done: ['bones', 'All eight eggs safe and sound! Mama Trike sends you a big, slobbery thank you.'],
  },
  {
    id: 'safari', icon: '📸', name: 'Photo Safari', tags: ['kid'],
    blurb: 'The park magazine needs pictures! Photograph 4 different kinds of dinosaur.',
    start: () => ({ x: -38, y: 0, z: -478, yaw: Math.PI / 2 }), car: 'suv_tour',
    medal: { kind: 'time', g: 70, s: 110, b: 220 }, limit: 240,
    intro: [['bones', 'The park magazine needs new photos of our dinosaurs. Four different kinds, please!'], ['bones', `Press ${'{photo}'} for the camera, zoom with the mouse wheel and snap with ${'{snap}'}. The Raptor Pen is just south of the valley.`]],
    setup(R, C) { C.game.world.setGate('herbivore', true); R.kinds = new Set(); },
    tick(R, C) {
      C.obj('Photograph 4 kinds of dinosaur', `${C.key('photo')} camera · ${R.kinds.size}/4: ${[...R.kinds].map(k => C.speciesName(k)).join(', ') || 'none yet'}`, R.kinds.size / 4);
      if (R.kinds.size >= 4) C.finish(true, R.t);
    },
    event(R, C, type, data) {
      if (type === 'photo' && data && data.main && !R.kinds.has(data.main)) {
        R.kinds.add(data.main);
        C.toast(`New for the magazine: ${C.speciesName(data.main)}! ${R.kinds.size}/4`, 'good');
      }
    },
    cleanup(R, C) { C.closeGateLater('herbivore'); },
    done: ['bones', 'Wonderful pictures! The Raptor one is a bit blurry, but Raptors are like that.'],
  },
  {
    id: 'lagoon', icon: '🏁', name: 'Lagoon Rally',
    blurb: 'Race the ranger jeep along the lagoon road through every checkpoint. Use the handbrake for the hairpins!',
    start: (W, C) => C.pose(C.road('lagoon').pts, 1), car: 'jeep_ranger',
    medal: { kind: 'time', g: 38, s: 46, b: 70 }, limit: 120,
    intro: [['lola', 'Rally time! Every ring along the lagoon road, as fast as you can.'], ['fuego', 'I HAVE CALCULATED YOUR CHANCE OF WINNING. IT IS… YES.']],
    setup(R, C) { C.addRoute(R, C.road('lagoon').pts.slice(4), 65, { finish: true }); },
    tick(R, C) { C.obj('Lagoon Rally', 'Drive through every ring', C.routeProgress(R)); if (C.tickRoute(R)) C.finish(true, R.t); },
    done: ['lola', 'Now THAT is how a ranger drives!'],
  },
  {
    id: 'beach', icon: '🔮', name: 'Beach Ball Blast',
    blurb: 'Roll the Bubble Orb down the west beach road. It bounces, it floats, it\'s a big glass ball. What could go wrong?',
    start: (W, C) => C.pose(C.road('west_beach').pts, 1), car: 'orb_ride',
    medal: { kind: 'time', g: 80, s: 92, b: 130 }, limit: 180,
    intro: [['lola', 'The Bubble Orb needs a test drive. Roll it all the way down to the west beach!'], ['fuego', 'THE ORB IS 100% UNBREAKABLE. PROBABLY. PLEASE DO NOT TEST THAT.']],
    setup(R, C) { C.addRoute(R, C.road('west_beach').pts.slice(5), 75, { finish: true }); },
    tick(R, C) { C.obj('Beach Ball Blast', 'Roll through every ring', C.routeProgress(R)); if (C.tickRoute(R)) C.finish(true, R.t); },
    done: ['lola', 'The orb survived. And so did you! Good job.'],
  },
  {
    id: 'volcano', icon: '🌋', name: 'Volcano Hill Climb',
    blurb: 'Blast up the twisty road to the volcano lookout. Mind the edges, the view is great but the drop is greater.',
    start: (W, C) => C.pose(C.road('lookout').pts, 1), car: 'jeep_ranger',
    medal: { kind: 'time', g: 21, s: 27, b: 45 }, limit: 90,
    intro: [['lola', 'Up to the volcano lookout, quick as you can!'], ['fuego', 'MONTE FUEGO IS SLEEPING. PLEASE DO NOT HONK. *honk*']],
    setup(R, C) { C.addRoute(R, C.road('lookout').pts.slice(4), 55, { finish: true }); },
    tick(R, C) { C.obj('Volcano Hill Climb', 'Race up to the lookout', C.routeProgress(R)); if (C.tickRoute(R)) C.finish(true, R.t); },
    done: ['lola', 'What a view! The volcano says hi. Hopefully only hi.'],
  },
  {
    id: 'tour', icon: '🚐', name: 'Smooth Operator', tags: ['funny'],
    blurb: 'Drive four tourists around the park in the tour car. Stop at the viewpoints, don\'t crash and don\'t spill their coffee!',
    start: (W, C) => C.pose(W.island.rail, 0, 4), car: 'suv_tour',
    medal: { kind: 'score', g: 85, s: 65, b: 40, unit: '% happy' }, limit: 330,
    intro: [['lola', 'Four VERY important tourists. Drive them along the tour road and stop at each viewpoint for photos.'], ['tourist', '"Is this the dinosaur park? Is it safe? Are there snacks?"'], ['lola', 'No autopilot today: they want a real ranger. Smooth driving keeps them happy!']],
    setup(R, C) {
      const rail = C.game.world.island.rail;
      R.happy = 100; R.cool = {}; R.stops = [];
      C.addRoute(R, rail.slice(4, 300), 80, { finish: true });
      const stops = [[112, 'Predator Tower', 'Wave at Big Rex!'], [205, 'Raptor Gate', 'Look, Raptors!'], [262, 'Raptor Pen', 'Windows up!']];
      for (const [i, name, say] of stops) {
        const p = rail[i];
        const g = new THREE.Group(); g.position.set(p[0], p[1], p[2]);
        const b = beam('#4fd1ff', 18, 4.5, 0.35); g.add(b);
        const l = labelSprite(`📸 ${name.toUpperCase()}`, '#fff6e2', 'rgba(20,110,160,.92)', 2.2); l.position.y = 7; g.add(l);
        C.prop(R, g);
        R.stops.push({ x: p[0], y: p[1], z: p[2], i, name, say, done: false, missed: false, held: 0, g });
      }
      // the tourists ride in the back
      const v = R.car;
      R.people = [];
      ['SEAT_2L', 'SEAT_2R', 'SEAT_3L', 'SEAT_3R'].forEach((n, k) => {
        const seat = v.nodes[n] || v.seats[k + 2];
        if (!seat) return;
        const t = tourist(k), qi = seat.quaternion.clone().invert();
        t.quaternion.copy(qi); t.position.set(0, -0.95, -0.05).applyQuaternion(qi);
        seat.add(t); R.people.push(t);
      });
      R.noTour = true;
    },
    tick(R, C, dt) {
      const v = R.car, g = C.game;
      if (g.player.vehicle !== v) { C.obj('Get back in the tour car!', 'The tourists are waiting', R.happy / 100); R.happy -= dt * 2; }
      else {
        // tourists love smooth, slow driving and seeing dinosaurs
        const sp = v.speedKmh, lat = Math.abs(v.yawRate * Math.hypot(v.v.x, v.v.z));
        R.prevV = R.prevV ?? sp;
        const dec0 = (R.prevV - sp) / 3.6 / Math.max(dt, 1e-3); R.prevV = sp;
        const dec = R.dec = (R.dec || 0) + (dec0 - (R.dec || 0)) * Math.min(1, dt * 6);
        const moan = (key, k, text) => { if ((R.cool[key] || 0) < R.t) { R.cool[key] = R.t + k; R.happy -= 0; C.toast(text, 'bad', 2.2); return true; } return false; };
        if (sp > 62) { R.happy -= dt * 3; moan('fast', 6, R.pick(['"Too fast! My hat!"', '"Is this a race?!"', '"I can see my life flashing!"'])); }
        if (lat > 7.5 && sp > 15) { R.happy -= dt * 6; moan('turn', 5, R.pick(['"Wheee— no, not wheee!"', '"My coffee!!"', '"I\'m going to be sick…"'])); }
        if (dec > 9 && sp > 5) { R.happy -= dt * 14; moan('brake', 4, R.pick(['"Ow, my nose!"', '"Who taught you to brake?!"'])); }
        if (!g.world.onRoad(v.p.x, v.p.z) && sp > 8) { R.happy -= dt * 2; moan('road', 7, R.pick(['"Bumpy! Is this the road?"', '"I paid for a ROAD tour!"'])); }
        if (sp < 3 && !R.stops.some(s => !s.done && Math.hypot(s.x - v.p.x, s.z - v.p.z) < 14)) { R.idle = (R.idle || 0) + dt; if (R.idle > 8) { R.idle = 0; R.happy -= 3; C.toast(R.pick(['"Are we there yet?"', '"Why did we stop? Is it a Rex?"', '"Zzzz…"']), 'bad'); } }
        else R.idle = 0;
        // viewpoint stops
        for (const s of R.stops) {
          if (s.done || s.missed) continue;
          const d = Math.hypot(s.x - v.p.x, s.z - v.p.z);
          if (d < 14) {
            if (sp < 4) { s.held += dt; C.obj(`📸 ${s.name}`, 'Hold still… the tourists are taking photos', s.held / 2.5); }
            if (s.held > 2.5) {
              s.done = true; s.g.visible = false; R.happy += 8;
              C.toast(`📸 Click click! "${s.say}" +8% happy`, 'good', 2.6);
              g.audio?.sfx('shutter');
              R.people.forEach(t => (t.userData.cheer = 1.5));
            }
          } else if (C.ringIndex(R) > Math.floor(C.routeIndexOf(R, s.i)) + 1 && !s.done) {
            s.missed = true; s.g.visible = false; R.happy -= 15; C.toast(`"We wanted a photo at the ${s.name}!" -15%`, 'bad', 3);
          }
        }
        if (!R.stops.some(s => !s.done && Math.hypot(s.x - v.p.x, s.z - v.p.z) < 14 && v.speedKmh < 4)) C.obj('Smooth Operator', `Happy tourists: <b>${Math.round(R.happy)}%</b> · stop at the 📸 viewpoints`, R.happy / 100);
      }
      R.happy = clamp(R.happy, 0, 100);
      // the tourists bob their heads; happy ones wave
      for (const t of R.people) {
        const u = t.userData; u.cheer = Math.max(0, (u.cheer || 0) - dt);
        u.head.rotation.z = Math.sin(R.t * 2 + t.id) * 0.08; u.arms.rotation.x = u.cheer > 0 ? -2.2 + Math.sin(R.t * 18) * 0.3 : 0;
      }
      if (R.happy <= 0) { C.finish(false, 0, 'The tourists got out and walked. 🚶'); return; }
      if (C.tickRoute(R)) C.finish(true, Math.round(R.happy));
    },
    event(R, C, type, data) {
      if (type === 'crash' && data && data.v === R.car && data.speed > 4) { R.happy -= 12; C.toast(R.pick(['"AAAH! Was that a tree?!"', '"I want my money back!"', '"My latte!!"']), 'bad'); }
      if (type === 'land' && data && data.v === R.car && data.air > 0.4) { R.happy -= 8; C.toast('"Did we just FLY?!"', 'bad'); }
      if (type === 'horn' && data === R.car) {
        const d = C.game.dinos.nearest(R.car.p.x, R.car.p.z, x => x.mesh.visible);
        if (d && Math.hypot(d.p.x - R.car.p.x, d.p.z - R.car.p.z) < 45 && (R.cool.honk || 0) < R.t) { R.cool.honk = R.t + 8; R.happy += 4; C.toast(`"Oooh, a ${d.name}!" +4%`, 'good'); }
      }
    },
    cleanup(R) { for (const t of R.people || []) t.removeFromParent(); },
    resultText: (v) => `${v}% happy tourists`,
    done: ['tourist', '"Best. Tour. EVER! Five stars!" (One of them gave four. He wanted more Rex.)'],
  },
  {
    id: 'feed', icon: '🍔', name: 'Rex\'s Lunch', tags: ['hard'],
    blurb: 'Deliver a giant dino-burger to Big Rex\'s feeding hill in the Rhino Truck, then get out before he wants dessert.',
    start: () => ({ x: -338, y: 0, z: 60, yaw: -Math.PI / 2 }), car: 'truck_armored',
    medal: { kind: 'time', g: 48, s: 66, b: 110 }, limit: 150,
    intro: [['lola', 'Big Rex is HANGRY. Drive the giant burger up to his feeding hill and honk to drop it.'], ['fuego', 'BIG REX CAN SMELL THE BURGER. BIG REX IS RUNNING. GOOD LUCK, HUMAN!']],
    setup(R, C) {
      const W = C.game.world, v = R.car;
      W.setGate('predator', true);
      const b = burger(); b.scale.setScalar(0.9);
      b.position.set(0, v.bodyY1 + 0.05, -0.6);
      v.root.add(b); R.burger = b;
      R.feed = C.feedSpot();
      const fx = new THREE.Group(); fx.position.set(R.feed.x, R.feed.y, R.feed.z); fx.add(beam('#ff9b3d', 30, 4, 0.5)); C.prop(R, fx); R.feedFx = fx;
      R.rex = C.game.dinos.byName('Big Rex');
      R.step = 0;
      if (R.rex) R.dinos.push(R.rex), (R.rex.ctl = (d) => {
        if (R.step === 0) { d.setState('chase', 1); return true; }
        // lunch time
        const dx = R.feed.x - d.p.x, dz = R.feed.z - d.p.z;
        if (Math.hypot(dx, dz) > 5) { d.target = { x: R.feed.x - dx * 0.1, z: R.feed.z - dz * 0.1 }; d.setState('walk', 2); d.want = d.runV * 0.9; }
        else { d.setState('graze', 3); if (!R.eating) { R.eating = true; C.game.audio?.dino('rex', 'happy', d.p); } }
        return true;
      });
    },
    tick(R, C) {
      const v = R.car, W = C.game.world;
      if (R.step === 0) {
        const d = Math.hypot(v.p.x - R.feed.x, v.p.z - R.feed.z);
        C.obj('Deliver the burger', d < 22 ? `Honk ${C.key('horn')} to drop it!` : 'Drive to the feeding hill (orange beam)');
        C.target(R.feed.x, R.feed.y + 4, R.feed.z);
      } else if (R.step === 1) {
        C.obj('Get out of the paddock!', 'Back through the gate before Rex wants dessert');
        const g = W.gates.predator;
        C.target(g.mid.x + 8, g.mid.y + 4, g.mid.z);
        if (R.drop) {   // the burger falls off the truck
          const b = R.drop; b.v -= 18 * C.dt; b.o.position.y = Math.max(b.y, b.o.position.y + b.v * C.dt); b.o.rotation.z += C.dt * 2;
          if (b.o.position.y <= b.y) R.drop = null;
        }
        if (v.p.x > -372 && !C.game.dinos.inFence('predator', v.p.x, v.p.z)) C.finish(true, R.t);
      }
    },
    event(R, C, type, data) {
      if (type === 'horn' && R.step === 0 && data === R.car) {
        const v = R.car;
        if (Math.hypot(v.p.x - R.feed.x, v.p.z - R.feed.z) > 22) { C.toast('Not here! Drive to the orange beam.'); return; }
        R.step = 1;
        const b = R.burger; v.root.remove(b);
        b.position.set(R.feed.x, v.p.y + v.bodyY1 + 0.5, R.feed.z);
        C.prop(R, b); R.feedFx.visible = false;
        R.drop = { o: b, v: 3, y: R.feed.y };
        C.game.audio?.sfx('boing');
        C.toast('🍔 LUNCH IS SERVED!', 'good', 2.4);
        C.say('lola', 'Now get out of there!');
      }
    },
    cleanup(R, C) {
      if (R.burger && R.burger.parent === R.car.root) R.car.root.remove(R.burger);
      C.closeGateLater('predator');
    },
    done: ['lola', 'Big Rex is a happy Rex. He says "ROAR". That means thank you. Probably.'],
  },
  {
    id: 'bowling', icon: '🎳', name: 'Helipad Bowling', tags: ['kid', 'funny'],
    blurb: 'Someone put giant bowling pins on the helipad. Roll the Bubble Orb into them! Two rolls to knock down all ten.',
    start: (W, C) => C.bowl.start, car: 'orb_ride',
    medal: { kind: 'score', g: 10, s: 8, b: 5, unit: 'pins' }, limit: 60,
    intro: [['fuego', 'I HAVE INSTALLED BOWLING ON THE HELIPAD. THE HELICOPTER WILL HAVE TO LAND SOMEWHERE ELSE.'], ['lola', 'Two rolls. Knock down as many pins as you can!']],
    setup(R, C) { C.resetPins(); R.roll = 1; R.rollT = 0; R.passed = false; },
    tick(R, C, dt) {
      const v = R.car, B = C.bowl;
      const down = C.pinsDown();
      C.obj(`Roll ${R.roll} of 2`, `${down}/10 pins down`, down / 10);
      C.target(B.head.x, B.head.y + 5, B.head.z);
      R.rollT += dt;
      const along = (v.p.x - B.start.x) * B.dx + (v.p.z - B.start.z) * B.dz;
      if (along > B.len + 14) R.passed = true;
      const still = Math.hypot(v.v.x, v.v.z) < 0.6 && R.rollT > 3;
      if (R.passed || still || R.rollT > 22) {
        R.stillT = (R.stillT || 0) + dt;
        if (R.stillT < 1.5) return;
        R.stillT = 0;
        if (down === 10) { C.banner(R.roll === 1 ? 'STRIKE!' : 'SPARE!', R.roll === 1 ? 'All ten in one roll! 🎳' : 'Cleaned them up!'); C.finish(true, 10); return; }
        if (R.roll === 2) { C.finish(true, down); return; }
        R.roll = 2; R.rollT = 0; R.passed = false;
        C.toast(`${down} down! Roll 2…`, '', 2);
        C.clearFallenPins();
        C.placeCar(v, B.start);
      } else R.stillT = 0;
    },
    cleanup(R, C) { C.resetPins(); },
    resultText: (v) => `${v} / 10 pins`,
    done: ['fuego', 'BOWLING SCORE CALCULATED. YOU ARE NOW THE ISLAND BOWLING CHAMPION. THERE WAS NO ONE ELSE.'],
  },
  {
    id: 'air', icon: '🚀', name: 'Big Air Show', tags: ['funny'],
    blurb: 'The stunt park on the east plains has four ramps. Fly as much as you can in 60 seconds!',
    start: (W, C) => C.stunt.start, car: 'jeep_ranger',
    medal: { kind: 'score', g: 9, s: 6, b: 3, unit: 's of air' }, limit: 60, countdown: true,
    intro: [['lola', 'The crowd wants AIR TIME! Hit the ramps and stay in the air as long as you can.'], ['fuego', 'GRAVITY IS SET TO NORMAL. FOR NOW. *bzzt*']],
    setup(R) { R.air = 0; },
    tick(R, C, dt) {
      const v = R.car;
      if (v.airT > 0.25 && C.game.player.vehicle === v) R.air += dt;
      C.obj('Big Air Show', `Total air time: <b>${R.air.toFixed(1)} s</b>`, Math.min(1, R.air / R.def.medal.g));
      let best = null, bd = 1e9;
      for (const r of C.stunt.ramps) { const d = Math.hypot(r.x - v.p.x, r.z - v.p.z); const fwd = (r.x - v.p.x) * Math.sin(v.yaw) + (r.z - v.p.z) * Math.cos(v.yaw); if (fwd > 8 && d < bd) { bd = d; best = r; } }
      if (best) C.target(best.x, best.y + 6, best.z); else C.target(null);
    },
    timeout(R) { return null; },
    value: (R) => Math.round(R.air * 10) / 10,
    resultText: (v) => `${v.toFixed(1)} s of air time`,
    done: ['lola', 'The crowd goes wild! Well, three Compies and a confused Stego. But still!'],
  },
  {
    id: 'raptors', icon: '🦖', name: 'Raptor Tag', tags: ['hard'],
    blurb: 'The Raptors want to play tag! They\'re faster than you, but they can\'t resist dancing. Sneak up and tag all four.',
    start: () => ({ x: -103, y: 0, z: -298, yaw: Math.PI }), foot: true,
    medal: { kind: 'time', g: 48, s: 80, b: 160 }, limit: 180,
    intro: [['bones', 'Raptors are very clever and VERY fast. But they love to dance. When one starts dancing, it forgets about you!'], ['bones', `Sneak up and press ${'{use}'} to tag it. All four, please.`]],
    setup(R, C) {
      C.game.world.setGate('raptor', true);
      R.raps = C.game.dinos.list.filter(d => d.key === 'raptor' && d.home.fence === 'raptor').slice(0, 4);
      R.got = 0;
      for (const d of R.raps) {
        R.dinos.push(d);
        d.ctl = raptorBrain;
        d.tagPrompt = 'Tag the Raptor!';
        d.onTag = (dd) => {
          dd.onTag = null; dd.tagged = true; R.got++;
          C.game.fx?.hearts(dd.p.x, dd.p.y + 1.8, dd.p.z);
          C.game.audio?.dino('raptor', 'happy', dd.p);
          C.toast(`Tagged! ${R.got}/4 🦖`, 'good');
          dd.setState('sit', 99);
        };
      }
    },
    tick(R, C) {
      C.obj('Raptor Tag', `Tag the Raptors when they dance · ${C.key('use')}`, R.got / 4);
      const P = C.game.player;
      let best = null, bd = 1e9;
      for (const d of R.raps) { if (d.tagged) continue; const dd = Math.hypot(d.p.x - P.p.x, d.p.z - P.p.z); if (dd < bd) { bd = dd; best = d; } }
      if (best) C.target(best.p.x, best.p.y + 3, best.p.z, true); else C.target(null);
      if (R.got >= 4) C.finish(true, R.t);
    },
    cleanup(R, C) { C.closeGateLater('raptor'); for (const d of R.raps || []) { d.tagged = false; d.onTag = null; } },
    done: ['bones', 'Remarkable! The Raptors want a rematch. They always want a rematch.'],
  },
  {
    id: 'disco', icon: '🪩', name: 'Dino Disco', tags: ['kid', 'funny'],
    blurb: 'FUEGO-9000 is playing disco music in the valley. Find the herd and dance! How many dinos can you get dancing at once?',
    start: () => ({ x: -38, y: 0, z: -462, yaw: Math.PI / 2 }), car: 'jeep_ranger',
    medal: { kind: 'score', g: 7, s: 5, b: 3, unit: 'dancers' }, limit: 150, countdown: true,
    intro: [['fuego', 'DISCO PROTOCOL ACTIVATED. I HAVE LOADED 1 (ONE) SONG.'], ['lola', `Find the herd in the valley, hop out and dance with ${'{emote}'}! The more dinos dance at once, the better.`]],
    setup(R, C) { C.game.world.setGate('herbivore', true); R.best = 0; C.game.dinos.danceR = 42; C.game.dinos.discoPull = 120; C.game.audio?.music('disco'); },
    tick(R, C) {
      const D = C.game.dinos, P = C.game.player;
      let n = 0;
      for (const d of D.list) if (d.state === 'dance' && d.mesh.visible && Math.hypot(d.p.x - P.p.x, d.p.z - P.p.z) < 50) n++;
      if (n > R.best) { R.best = n; if (n >= 2) C.toast(`${n} dinos dancing! 🪩`, 'good', 1.6, 'disco', 0.5); }
      C.obj('Dino Disco', `Dancing now: <b>${n}</b> · best: <b>${R.best}</b> · press ${C.key('emote')} to dance`, Math.min(1, R.best / R.def.medal.g));
      const h = D.herds.valley;
      if (h && n < 2) C.target(h.x, C.game.world.groundAt(h.x, h.z).y + 8, h.z); else C.target(null);
      if (R.best >= R.def.medal.g + 2) C.finish(true, R.best);
    },
    timeout() { return null; },
    value: (R) => R.best,
    cleanup(R, C) { C.game.dinos.danceR = 32; C.game.dinos.discoPull = 0; C.game.audio?.music('play'); C.closeGateLater('herbivore'); },
    resultText: (v) => `${v} dinos dancing at once`,
    done: ['fuego', 'DISCO PROTOCOL COMPLETE. THE LONGNECK WOULD LIKE TO KNOW THE NAME OF THE SONG.'],
  },
  {
    id: 'storm', icon: '👾', name: 'Glitch Storm', tags: ['glitch'],
    blurb: 'FUEGO-9000 is having a meltdown! Fix all 8 glitch cubes around the Visitor Centre while the island goes bonkers.',
    start: (W, C) => C.pose(C.road('control').pts.slice().reverse(), 2), car: 'jeep_ranger',
    medal: { kind: 'time', g: 95, s: 130, b: 190 }, limit: 240,
    intro: [['fuego', 'ERROR. ERROR. EVERYTHING IS FINE. ERROR. I MAY HAVE PRESSED ALL THE BUTTONS.'], ['lola', 'FUEGO is glitching the whole park! Drive into the 8 glitch cubes to fix it. Expect… weirdness.']],
    setup(R, C) {
      const W = C.game.world, rnd = rng(9001);
      const pool = [];
      for (const n of ['control', 'helipad', 'plaza_j1']) pool.push(...C.road(n).pts);
      pool.push(...C.road('main').pts.slice(-55));
      const pts = [];
      for (let k = 0; k < 600 && pts.length < 8; k++) {
        const p = pool[Math.floor(rnd() * pool.length)];
        if (pts.some(q => Math.hypot(q[0] - p[0], q[2] - p[2]) < 55)) continue;
        if (Math.hypot(p[0] - R.st.x, p[2] - R.st.z) < 40) continue;
        pts.push(p);
      }
      R.cubes = pts.map(p => { const c = C.game.glitch.makeCube(p[0], p[1], p[2]); C.prop(R, c.g); return c; });
      R.got = 0; R.fx = 0; R.next = 3;
    },
    tick(R, C, dt) {
      const p = C.game.player.vehicle ? C.game.player.vehicle.p : C.game.player.p;
      let best = null, bd = 1e9;
      for (const c of R.cubes) {
        if (c.got) continue;
        C.game.glitch.animCube(c, dt);
        const d = Math.hypot(p.x - c.x, p.z - c.z);
        if (d < 4.5 && Math.abs(p.y - c.y) < 5) {
          c.got = true; c.g.visible = false; R.got++;
          C.game.fx?.glitch(c.x, c.y + 1.5, c.z); C.game.fx?.confetti(c.x, c.y + 1.5, c.z);
          C.game.audio?.sfx('fixed');
          C.toast(`👾 Glitch fixed! ${R.got}/8`, 'good', 1.6);
        } else if (d < bd) { bd = d; best = c; }
      }
      if (best) C.target(best.x, best.y + 4, best.z); else C.target(null);
      C.obj('Glitch Storm', `${R.got}/8 glitch cubes fixed`, R.got / 8);
      // a new glitch every few seconds
      R.next -= dt;
      if (R.next <= 0) { R.next = 12; C.game.glitch.storm(); }
      if (R.got >= 8) C.finish(true, R.t);
    },
    cleanup(R, C) { C.game.glitch.stop(true); },
    done: ['fuego', 'SYSTEMS RESTORED. I FEEL MUCH BETTER. I WOULD LIKE TO APOLOGISE TO THE LONGNECK WHO IS STILL TINY.'],
  },
  {
    id: 'grand', icon: '🏆', name: 'The Grand Tour', tags: ['hard'],
    blurb: 'The whole tour loop, all four kilometres, flat out. The ultimate ranger test.',
    start: (W, C) => C.pose(W.island.rail, 2, 4), car: 'jeep_ranger',
    medal: { kind: 'time', g: 145, s: 175, b: 260 }, limit: 420,
    intro: [['lola', 'The Grand Tour: the whole loop around the park. Valley, Raptors, Predators, everything!'], ['fuego', 'TOUR LENGTH: 3.9 KILOMETRES. SNACKS RECOMMENDED: 4.']],
    setup(R, C) { const rail = C.game.world.island.rail; C.addRoute(R, rail.slice(6).concat(rail.slice(0, 3)), 110, { finish: true }); },
    tick(R, C) { C.obj('The Grand Tour', 'Every ring around the loop', C.routeProgress(R)); if (C.tickRoute(R)) C.finish(true, R.t); },
    done: ['lola', 'You did the whole Grand Tour! You are officially a LEGEND ranger.'],
  },
];

// Compy thieves: run when you come close, get tired, then tease you with a little dance
function thiefBrain(d, dist, pp) {
  if (d.tagged) { if (d.stateT <= 0) d.setState('dance', 2); return true; }
  if (d.state === 'flee' && d.stateT > 0) { d.runT = (d.runT || 0) + 0.3; if (d.runT > 3.2) { d.setState('idle', 1.7); d.runT = 0; } return true; }
  if (d.state === 'idle' && d.stateT > 0) return true;      // panting
  if (dist < 8) { d.flee(pp, 1.8 + Math.random(), 0.82); return true; }
  if (d.stateT <= 0) { d.setState(Math.random() < 0.6 ? 'dance' : 'idle', 1.2 + Math.random() * 1.5); d.wantYaw = Math.atan2(pp.x - d.p.x, pp.z - d.p.z); }
  return true;
}
// Raptor tag: run fast, but while a raptor dances it does not notice you
function raptorBrain(d, dist, pp) {
  if (d.tagged) { if (d.state !== 'sit') d.setState('sit', 99); return true; }
  if (d.state === 'dance' && d.stateT > 0) return true;
  if (d.state === 'flee' && d.stateT > 0) return true;
  if (!d.game.player.vehicle && dist < 12) { d.flee(pp, 1.6 + Math.random() * 1.2, 0.78); d.danceNext = Math.random() < 0.55; return true; }
  if (d.danceNext || (dist < 26 && d.stateT <= 0 && Math.random() < 0.15)) { d.danceNext = false; d.setState('dance', 2.1 + Math.random() * 0.9); d.wantYaw = Math.atan2(pp.x - d.p.x, pp.z - d.p.z); return true; }
  if (dist > 26 && d.stateT <= 0) { d.setState('curious', 2); return true; }
  if (d.stateT <= 0) d.setState('idle', 0.8);
  return true;
}

// ------------------------------------------------------------------ the challenge runner
export class Challenges {
  constructor(game) {
    this.game = game; this.world = game.world;
    this.defs = DEFS;
    this.run = null;
    this.dt = 1 / 60;
    this.beacons = [];
    this.eggs = [];
    this.gateHold = false;
    this.gateTimers = {};
    this.group = new THREE.Group(); this.group.name = 'challenges';
    game.scene.add(this.group);
    // the waypoint arrow
    const arrow = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.2, 4), new THREE.MeshBasicMaterial({ color: '#ffb02e', depthWrite: false, transparent: true, opacity: 0.95 }));
    cone.rotation.x = Math.PI; arrow.add(cone);
    arrow.visible = false; this.group.add(arrow);
    this.arrow = arrow;
  }
  get progress() { return this.game.progress; }
  key(a) { return this.game.ui.key(a); }

  load() {
    this.buildStuntPark();
    this.buildBowling();
    this.buildBeacons();
    this.buildGoldenEggs();
    this.game.on((type, data) => this.onEvent(type, data));
  }

  // ---------------------------------------------------------------- road helpers
  road(name) { return this.world.roads.find(r => r.name === name); }
  nearestIndex(pts, p) { let bi = 0, bd = 1e9; pts.forEach((q, i) => { const d = Math.hypot(q[0] - p.x, q[2] - p.z); if (d < bd) { bd = d; bi = i; } }); return bi; }
  pose(pts, i, ahead = 3) {
    const a = pts[i], b = pts[Math.min(pts.length - 1, i + ahead)];
    return { x: a[0], y: a[1], z: a[2], yaw: Math.atan2(b[0] - a[0], b[2] - a[2]) };
  }
  speciesName(k) { return this.game.dinos?.protos && this.game.dinos.list.find(d => d.key === k)?.sp.name || k; }

  // ---------------------------------------------------------------- beacons that start challenges
  buildBeacons() {
    for (const def of this.defs) {
      const st = def.start(this.world, this);
      const y = this.world.groundAt(st.x, st.z, (st.y || 0) + 3).y;
      const g = new THREE.Group(); g.position.set(st.x, y, st.z);
      const col = def.tags?.includes('glitch') ? '#ff3df2' : def.tags?.includes('hard') ? '#ff5a3a' : '#ffb02e';
      g.add(beam(col, 70, 2.4, 0.55));
      const s = badgeSprite(def.icon, col, 5); s.position.y = 6; g.add(s);
      const base = new THREE.Mesh(new THREE.RingGeometry(3.2, 4, 40), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide }));
      base.rotation.x = -Math.PI / 2; base.position.y = 0.15; g.add(base);
      this.group.add(g);
      this.beacons.push({ def, g, s, base, x: st.x, y, z: st.z });
    }
  }
  // ---------------------------------------------------------------- golden eggs (30 hidden collectibles)
  buildGoldenEggs() {
    const W = this.world, M = W.markers, D = this.game.dinos, rnd = rng(3030);
    const at = (n, dx = 0, dz = 0) => { const m = M[n]; return m ? [m.p[0] + dx, m.p[2] + dz] : null; };
    const spots = [
      [136, 1890, 6], at('PARK_Entrance', -16, 14), at('SITE_visitor_centre', 0, -42), at('PARK_Helipad', -18, -20), at('SITE_control', 26, -14),
      at('SPAWN_DINO_RAPTOR_3', 0, -12), at('MARK_predator_feed_drop', 18, 10), at('SPAWN_DINO_HERD_CENTER'), at('SITE_tower_valley', 10, 8), at('SITE_tower_lookout', 14, 10),
      at('SITE_tower_predator', 12, -10), [-700, -560, 40], [900, -740, 40], [-1000, 590, 40], at('SPAWN_DINO_WILD_BEACH_W', 60, 40),
      [748, 707, 30], at('SPAWN_DINO_WILD_NORTH'), at('SPAWN_DINO_WILD_CLIFFTOP'), at('SPAWN_DINO_WILD_JUNGLE_S'), at('SPAWN_DINO_WILD_JUNGLE_W'),
      [this.stunt.cx, this.stunt.cz, 4], at('SPAWN_DINO_WILD_PLAINS_E2'), at('SPAWN_DINO_WILD_SOMBRA'), at('SPAWN_DINO_WILD_VIEJO'), [-1048, 1249, 30],
      [597, -82, 30], [279, -792, 30], [1100, 400, 80], [600, 1150, 80], [-560, 980, 60],
    ];
    const ok = (x, z) => {
      if (!D.okGround(x, z)) return false;
      const g = W.groundAt(x, z);
      if (g.ny < 0.8 || W.waterAt(x, z) > g.y - 0.4) return false;
      const c = W.collide(x, z, 1.2, g.y + 0.2, g.y + 2, {});
      return !c.hit;
    };
    spots.forEach((s, i) => {
      if (!s) return;
      const [ax, az, r = 25] = s;
      let x = ax, z = az;
      for (let k = 0; k < 40; k++) {
        const a = rnd() * TAU, d = k === 0 ? 0 : Math.sqrt(rnd()) * r;
        const tx = ax + Math.cos(a) * d, tz = az + Math.sin(a) * d;
        if (ok(tx, tz)) { x = tx; z = tz; break; }
      }
      const y = W.groundAt(x, z, 1e9).y;
      const m = goldenEgg(); m.position.set(x, y + 0.6, z);
      this.group.add(m);
      const got = this.progress.d.eggs.includes(i);
      m.visible = !got;
      this.eggs.push({ i, m, x, y, z, got, ph: i * 1.3 });
    });
  }
  // ---------------------------------------------------------------- the stunt park on the east plains
  buildStuntPark() {
    const W = this.world;
    const cx = 720, cz = 160, R = 46;
    this.stunt = { cx, cz, ramps: [] };
    const sizes = [[13, 7, 2.4], [16, 7.5, 3.6], [13, 7, 2.4], [17, 8, 4.2]];
    for (let k = 0; k < 4; k++) {
      const a = k / 4 * TAU + 0.4;
      const yaw = Math.atan2(-Math.sin(a), Math.cos(a));      // driving anticlockwise around the park
      const [L, Wd, H] = sizes[k];
      // the ramp is centred on the circle; its low edge is L/2 behind
      const fx = Math.sin(yaw), fz = Math.cos(yaw), lx = Math.cos(yaw), lz = -Math.sin(yaw);
      const mx = cx + Math.cos(a) * R, mz = cz + Math.sin(a) * R;
      const x0 = mx - fx * L / 2, z0 = mz - fz * L / 2;
      const corner = (u, w) => [x0 + lx * u + fx * w, z0 + lz * u + fz * w];
      const c = [corner(-Wd / 2, 0), corner(Wd / 2, 0), corner(-Wd / 2, L), corner(Wd / 2, L)].map(([x, z]) => W.terrainH(x, z));
      const base = Math.min(...c) - 0.15;
      const mesh = rampMesh(L, Wd, H, c.map(y => y - base));
      mesh.position.set(x0, base, z0); mesh.rotation.y = yaw;
      this.group.add(mesh);
      mesh.updateMatrixWorld(true);
      // ground lookups: the slope becomes a surface; the sides and the back become walls
      for (const t of mesh.userData.top) {
        const tri = t.map(p => new THREE.Vector3(...p).applyMatrix4(mesh.matrixWorld).toArray());
        const xs = tri.map(p => p[0]), zs = tri.map(p => p[2]);
        const it = { tri, kind: 'ramp', minY: Math.min(...tri.map(p => p[1])), maxY: Math.max(...tri.map(p => p[1])) };
        W.surfHash.insert(it, (Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2, Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) / 2 + 0.5);
      }
      const wall = (u0, w0, u1, w1, h) => {
        const [ax, az] = corner(u0, w0), [bx, bz] = corner(u1, w1);
        const wl = { name: 'RAMP_' + k, ax, az, bx, bz, y0: base - 1, y1: base + h, on: true, kind: 'wall' };
        W.walls.push(wl);
        W.colHash.insert(wl, (ax + bx) / 2, (az + bz) / 2, Math.hypot(bx - ax, bz - az) / 2 + 1);
      };
      const top = Math.max(...c) - base + H;
      // the sides are low rails in steps, each just under the slope: cars beside the ramp bump into them,
      // cars on the ramp drive over them; the tall back stops anyone driving into the ramp from behind
      const lo = Math.min(...c) - base;
      for (let q = 0; q < 4; q++) {
        const u0 = L * (0.3 + q * 0.175), u1 = L * (0.3 + (q + 1) * 0.175);
        const h = lo + H * (u0 / L) - 0.35;
        if (h > 0.4) { wall(-Wd / 2, u0, -Wd / 2, u1, h); wall(Wd / 2, u0, Wd / 2, u1, h); }
      }
      wall(-Wd / 2, L, Wd / 2, L, top);
      this.stunt.ramps.push({ x: mx, y: base + H, z: mz, yaw, mesh });
      // trees standing in the way go
    }
    // a sign
    const sign = labelSprite('🚀 FUEGO STUNT PARK', '#fff6e2', 'rgba(232,100,28,.95)', 3.2);
    sign.position.set(cx, W.terrainH(cx, cz) + 7, cz);
    this.group.add(sign);
    // the start: on the circle, a quarter turn before the first ramp
    const a = 0.4 - 0.9;
    const sx = cx + Math.cos(a) * R, sz = cz + Math.sin(a) * R;
    this.stunt.start = { x: sx, y: W.terrainH(sx, sz), z: sz, yaw: Math.atan2(-Math.sin(a), Math.cos(a)) };
    // clear trees out of the park
    this.clearTrees(cx, cz, R + 22);
  }
  clearTrees(cx, cz, r) {
    const W = this.world;
    const list = W.trunks.query(cx, cz, r, []);
    for (const t of list) if (Math.hypot(t.x - cx, t.z - cz) < r) { t.h = -1; t.y = -1e6; }    // collider off
    W.hideVegetation?.(cx, cz, r);
  }
  // ---------------------------------------------------------------- giant bowling pins on the helipad
  buildBowling() {
    const W = this.world, hp = this.road('helipad').pts;
    const end = hp[hp.length - 1], prev = hp[hp.length - 8];
    let dx = end[0] - prev[0], dz = end[2] - prev[2];
    const L = Math.hypot(dx, dz); dx /= L; dz /= L;
    const lx = dz, lz = -dx;
    const head = { x: end[0] + dx * 6, z: end[2] + dz * 6 };
    head.y = W.groundAt(head.x, head.z).y;
    const pins = [];
    for (let row = 0; row < 4; row++) for (let k = 0; k <= row; k++) {
      const u = (k - row / 2) * 2.7, w = row * 2.5;
      const x = head.x + dx * w + lx * u, z = head.z + dz * w + lz * u;
      const y = W.groundAt(x, z, head.y + 5).y;
      const m = bowlingPin(); m.position.set(x, y, z); m.rotation.y = Math.atan2(-dx, -dz);
      this.group.add(m);
      pins.push({ m, hx: x, hy: y, hz: z, x, y, z, vx: 0, vz: 0, state: 'up', tilt: 0, dir: 0, spin: 0, face: Math.atan2(-dx, -dz), t: 0 });
    }
    const sx = head.x - dx * 62, sz = head.z - dz * 62;
    this.bowl = { pins, head, dx, dz, len: 62 + 8, start: { x: sx, y: W.groundAt(sx, sz).y, z: sz, yaw: Math.atan2(dx, dz) }, lastHit: -99 };
  }
  pinsDown() { return this.bowl.pins.filter(p => p.state !== 'up').length; }
  resetPins() {
    for (const p of this.bowl.pins) { p.x = p.hx; p.y = p.hy; p.z = p.hz; p.vx = p.vz = 0; p.state = 'up'; p.tilt = 0; p.spin = 0; p.m.visible = true; this.syncPin(p); }
  }
  clearFallenPins() { for (const p of this.bowl.pins) if (p.state !== 'up') { p.m.visible = false; p.state = 'gone'; } }
  knockPin(p, vx, vz, sound = true) {
    if (p.state !== 'up') return;
    const sp = Math.hypot(vx, vz);
    p.state = 'fall'; p.t = 0;
    p.vx = vx * 0.9 + (Math.random() - 0.5) * 2; p.vz = vz * 0.9 + (Math.random() - 0.5) * 2;
    p.dir = Math.atan2(p.vx, p.vz) + (Math.random() - 0.5) * 0.8;
    p.spinV = (Math.random() - 0.5) * 5; p.tiltV = 1.5 + sp * 0.12;
    this.bowl.lastHit = this.game.t;
    if (sound) this.game.audio?.sfx('pin');
  }
  syncPin(p) {
    const m = p.m;
    m.position.set(p.x, p.y + Math.sin(p.tilt) * 0.5, p.z);
    // tip over toward 'dir', then spin a little on the ground
    const ax = Math.cos(p.dir), az = -Math.sin(p.dir);
    m.quaternion.setFromAxisAngle(_ax.set(ax, 0, az), p.tilt);
    _q.setFromAxisAngle(_ax.set(0, 1, 0), p.face + p.spin);
    m.quaternion.multiply(_q);
  }
  updatePins(dt) {
    const B = this.bowl, cam = this.game.camera.position;
    if (Math.hypot(cam.x - B.head.x, cam.z - B.head.z) > 300 && !this.run) return;
    for (const p of B.pins) {
      if (p.state === 'gone') continue;
      if (p.state === 'up') {
        for (const v of this.game.vehicles.list) {
          if (v.sleep) continue;
          const vs = Math.hypot(v.v.x, v.v.z);
          if (v.spec.type === 'orb') {
            const d = Math.hypot(v.p.x - p.x, v.p.z - p.z);
            if (d < v.R + 0.6 && v.p.y < p.y + 2.6 && v.p.y + 2 * v.R > p.y && vs > 0.8) { this.knockPin(p, v.v.x * 1.1, v.v.z * 1.1); v.v.x *= 0.95; v.v.z *= 0.95; break; }
          } else if (Math.hypot(v.p.x - p.x, v.p.z - p.z) < v.radius + 1) {
            const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
            for (const c of v.circles) { if (Math.hypot(v.p.x + fx * c.z - p.x, v.p.z + fz * c.z - p.z) < c.r + 0.6 && vs > 0.8) { this.knockPin(p, v.v.x * 1.1, v.v.z * 1.1); break; } }
          }
        }
        // the ranger can kick them over too
        const P = this.game.player;
        if (!P.vehicle && Math.hypot(P.p.x - p.x, P.p.z - p.z) < 0.95 && P.speed > 3) this.knockPin(p, P.v.x * 0.8, P.v.z * 0.8);
        if (p.state === 'up') continue;
      }
      // falling and sliding pins knock their neighbours
      p.t += dt;
      p.x += p.vx * dt; p.z += p.vz * dt;
      const fr = Math.exp(-(p.state === 'down' ? 2.6 : 0.8) * dt);
      p.vx *= fr; p.vz *= fr;
      p.spin += (p.spinV || 0) * dt; p.spinV *= Math.exp(-1.5 * dt);
      if (p.state === 'fall') { p.tiltV += 9 * dt; p.tilt += p.tiltV * dt; if (p.tilt >= Math.PI / 2) { p.tilt = Math.PI / 2; p.state = 'down'; this.game.audio?.sfx('thud'); } }
      p.y = damp(p.y, this.world.groundAt(p.x, p.z, p.y + 3).y, 10, dt);
      const sp = Math.hypot(p.vx, p.vz);
      if (sp > 1.2) for (const o of B.pins) if (o.state === 'up' && Math.hypot(o.x - (p.x + Math.sin(p.dir) * Math.sin(p.tilt) * 1.3), o.z - (p.z + Math.cos(p.dir) * Math.sin(p.tilt) * 1.3)) < 1.25) this.knockPin(o, p.vx, p.vz);
      this.syncPin(p);
    }
    // in free roam the pins stand back up after a while
    if (!this.run && this.pinsDown() > 0 && this.game.t - B.lastHit > 25) {
      const P = this.game.player.p;
      if (Math.hypot(P.x - B.head.x, P.z - B.head.z) > 40) this.resetPins();
    }
  }

  // ---------------------------------------------------------------- starting and stopping
  start(id) {
    const def = this.defs.find(d => d.id === id);
    if (!def) return;
    const g = this.game, P = g.player;
    if (this.run) this.cleanup();
    g.glitch?.stop(true);
    g.menus?.closeAll?.();
    g.ui.clearTalk();
    if (g.state !== 'play') g.begin?.();
    const st = def.start(this.world, this);
    st.y = this.world.groundAt(st.x, st.z, (st.y || 0) + 3).y;
    const R = this.run = { def, st, t: 0, phase: 'intro', props: [], dinos: [], car: null, step: 0, rings: null, ri: 0, pick: a => a[Math.floor(Math.random() * a.length)] };
    // move parked cars off the start line
    for (const v of g.vehicles.list) if (v !== P.vehicle && !v.driver && Math.hypot(v.p.x - st.x, v.p.z - st.z) < 9) g.home(v);
    if (def.car) {
      let v = P.vehicle && P.vehicle.kind === def.car ? P.vehicle : null;
      if (!v) {
        if (P.vehicle) g.exitVehicle(true);
        v = g.vehicles.get('chal_' + def.car) || g.vehicles.spawn(def.car, st.x, st.y, st.z, st.yaw, 'chal_' + def.car);
      }
      this.placeCar(v, st);
      if (P.vehicle !== v) g.enterVehicle(v, true);
      R.car = v;
    } else {
      if (P.vehicle) { const old = P.vehicle; g.exitVehicle(true); if (Math.hypot(old.p.x - st.x, old.p.z - st.z) < 12) g.home(old); }
      P.teleport(st.x, st.y + 0.2, st.z, st.yaw);
      g.cam.mode = 'foot'; g.cam.yaw = st.yaw; g.cam.pitch = 0.2;
    }
    g.cam.snap();
    for (const b of this.beacons) b.g.visible = false;
    def.setup?.(R, this);
    if (R.car && def.id !== 'welcome') R.car.auto = null;
    // talk, then 3-2-1-GO
    for (const [who, text] of def.intro || []) this.say(who, text.replace(/\{(\w+)\}/g, (m, a) => this.key(a)));
    this.game.input.enabled = false;
    R.introT = 0;
    this.game.ui.banner(def.name.toUpperCase(), def.blurb, 3.4);
    g.audio?.sfx('start');
    g.emit('challenge', def.id);
  }
  placeCar(v, st) {
    v.auto = null;
    v.place(st.x, st.y + 0.4, st.z, st.yaw);
    v.v.set(0, 0, 0); v.yawRate = 0;
    this.game.cam.chaseYaw = st.yaw; this.game.cam.snap();
  }
  restart() { if (this.run) { const id = this.run.def.id; this.cleanup(); this.start(id); } }
  quit() { if (!this.run) return; this.cleanup(); this.game.ui.toast('Challenge cancelled', '', 2); }
  cleanup() {
    const R = this.run; if (!R) return;
    try { R.def.cleanup?.(R, this); } catch (e) { console.error(e); }
    for (const o of R.props) o.removeFromParent();
    for (const r of R.rings || []) r.g.removeFromParent();
    for (const d of R.dinos) {
      d.ctl = null; d.onTag = null; d.tagged = false; d.leash = null;
      if (d.giftHat) { d.giftHat.removeFromParent(); d.giftHat = null; }
      if (d.name === 'Compy thief') this.game.dinos.remove(d);
      else if (d.state === 'sit' || d.state === 'chase') d.setState('idle', 1);
    }
    this.run = null;
    this.target(null);
    this.game.ui.objective(null); this.game.ui.timer(null);
    this.game.input.enabled = true;
    for (const b of this.beacons) b.g.visible = true;
  }
  finish(ok, value, msg) {
    const R = this.run; if (!R || R.phase === 'end') return;
    R.phase = 'end';
    const def = R.def, m = def.medal;
    const lower = m.kind === 'time';
    let level = 0;
    if (ok) level = lower ? (value <= m.g ? 3 : value <= m.s ? 2 : value <= m.b ? 1 : 0) : (value >= m.g ? 3 : value >= m.s ? 2 : value >= m.b ? 1 : 0);
    const res = this.progress.award(def.id, level, value, lower);
    const text = def.resultText ? def.resultText(value) : fmtTime(value);
    this.game.audio?.sfx(level > 0 ? 'fanfare' : 'fail');
    if (level > 0) { const p = this.game.player.p; this.game.fx?.confetti(p.x, p.y + 2, p.z); }
    this.game.emit('challengeDone', { id: def.id, level });
    this.game.input.enabled = false;
    R.result = { def, ok, level, value, text, msg, prev: res.prev, newBest: res.newBest, best: res.best, lower };
    setTimeout(() => {
      if (this.run !== R) return;
      if (this.game.menus) this.game.menus.results(R.result);
      else { this.game.ui.banner(level ? MEDALS[level] + ' ' + text : 'TRY AGAIN', msg || '', 4); setTimeout(() => this.end(), 3000); }
    }, 1100);
  }
  // called when the results screen closes
  end(next = null) {
    const R = this.run;
    const done = R && R.result && R.result.level > 0 ? R.def.done : null;
    this.cleanup();
    if (done) this.say(done[0], done[1]);
    const news = this.progress.newUnlocks();
    for (const u of news) this.game.ui.toast(`🎁 Unlocked: ${u.type === 'hat' ? 'hat' : 'paint job'} <b>${this.game.menus?.itemName?.(u.type, u.id) || u.id}</b>! (Ranger Locker)`, 'good', 4);
    if (next) setTimeout(() => this.start(next), 50);
  }

  // ---------------------------------------------------------------- shared helpers for the missions
  say(who, text) { const c = CAST[who] || [who, '💬']; this.game.ui.say(c[0], c[1], text); }
  toast(text, kind = '', dur = 2.4, key, cool) { this.game.ui.toast(text, kind, dur, key, cool); }
  banner(a, b) { this.game.ui.banner(a, b, 2.6); }
  obj(title, desc, prog = null) {
    const R = this.run; if (!R) return;
    const m = R.def.medal;
    const goal = m.kind === 'time' ? `🥇 ${fmtTime(m.g)} · 🥈 ${fmtTime(m.s)} · 🥉 ${fmtTime(m.b)}` : `🥇 ${m.g} · 🥈 ${m.s} · 🥉 ${m.b} ${m.unit || ''}`;
    this.game.ui.objective(`${R.def.icon} ${title}`, `${desc}<div class="goal">${goal}</div>`, prog);
  }
  target(x, y, z, small = false) {
    if (x === null || x === undefined) { this.targetP = null; this.arrow.visible = false; return; }
    this.targetP = { x, y, z };
    this.arrow.visible = true; this.arrow.position.set(x, y + Math.sin(this.game.t * 3) * 0.4 + (small ? 0 : 1), z);
    this.arrow.scale.setScalar(small ? 0.7 : 1.4);
    this.arrow.rotation.y += 0.05;
  }
  prop(R, o) { this.group.add(o); R.props.push(o); return o; }
  // rings along a path, about every 'every' metres
  addRoute(R, pts, every = 70, { finish = true } = {}) {
    for (const r of R.rings || []) r.g.removeFromParent();
    const out = [];
    let acc = every * 0.6;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      acc += Math.hypot(b[0] - a[0], b[2] - a[2]);
      const last = i === pts.length - 1;
      if (acc >= every || last) {
        acc = 0;
        const yaw = Math.atan2(b[0] - a[0], b[2] - a[2]);
        out.push({ x: b[0], y: b[1], z: b[2], yaw, src: i, fin: last && finish });
      }
    }
    if (out.length > 1 && Math.hypot(out[out.length - 1].x - out[out.length - 2].x, out[out.length - 1].z - out[out.length - 2].z) < every * 0.4) out.splice(out.length - 2, 1);
    const rr = 6.2;
    for (const c of out) {
      const g = ring(rr, c.fin);
      g.position.set(c.x, c.y + rr * 0.78, c.z); g.rotation.y = c.yaw;
      g.visible = false;
      this.group.add(g);
      c.g = g;
    }
    R.rings = out; R.ri = 0; R.routeSrc = pts;
    return out;
  }
  routeProgress(R) { return R.rings ? R.ri / R.rings.length : 0; }
  ringIndex(R) { return R.ri; }
  routeIndexOf(R, railIndex) {
    // which ring comes after rail point 'railIndex' (for the tour viewpoints)
    const pts = R.routeSrc, src = this.game.world.island.rail[railIndex];
    let k = this.nearestIndex(pts, { x: src[0], z: src[2] });
    for (let i = 0; i < R.rings.length; i++) if (R.rings[i].src >= k) return i;
    return R.rings.length;
  }
  tickRoute(R) {
    const rs = R.rings; if (!rs) return false;
    const P = this.game.player, p = P.vehicle ? P.vehicle.p : P.p;
    const c = rs[R.ri];
    if (c) {
      const d = Math.hypot(p.x - c.x, p.z - c.z);
      // passed when close to the ring, or already past its plane while close to the road
      const fwd = (p.x - c.x) * Math.sin(c.yaw) + (p.z - c.z) * Math.cos(c.yaw);
      if (d < 7.5 || (fwd > 0 && fwd < 12 && d < 13)) {
        c.g.visible = false; R.ri++;
        this.game.audio?.sfx(R.ri === rs.length ? 'finish' : 'ring');
        if (R.ri === rs.length) return true;
      }
    }
    for (let i = 0; i < rs.length; i++) {
      const g = rs[i].g, k = i - R.ri;
      g.visible = k >= 0 && k <= 2;
      if (!g.visible) continue;
      const u = g.userData;
      u.mat.opacity = k === 0 ? 0.95 : k === 1 ? 0.45 : 0.2;
      const s = k === 0 ? 1 + Math.sin(this.game.t * 6) * 0.04 : 1;
      g.scale.setScalar(s);
    }
    const n = rs[R.ri];
    if (n) this.target(n.x, n.y + 14, n.z);
    return false;
  }
  closeGateLater(name) { this.gateTimers[name] = 3; }
  // Rex's feeding crane stands in a steep stretch of the river, where no truck can climb:
  // find dry, gentle ground next to it, well inside the paddock, to park and drop the burger
  feedSpot() {
    const W = this.game.world, D = this.game.dinos;
    const m = W.markers.MARK_predator_feed_drop, mx = m.p[0], mz = m.p[2];
    if (this._feed) return this._feed;
    const wet = (x, z) => W.waterAt(x, z) > W.terrainH(x, z) - 0.3;
    let best = null, bestS = 1e9;
    for (let r = 6; r <= 34; r += 4) {
      for (let k = 0; k < 32; k++) {
        const a = k / 32 * Math.PI * 2, x = mx + Math.cos(a) * r, z = mz + Math.sin(a) * r;
        if (!D.inFence('predator', x, z)) continue;
        let ok = true, grade = 0;
        const h0 = W.terrainH(x, z);
        for (const [ox, oz] of [[6, 0], [-6, 0], [0, 6], [0, -6], [4, 4], [-4, -4], [4, -4], [-4, 4]]) {
          if (!D.inFence('predator', x + ox, z + oz) || wet(x + ox, z + oz)) { ok = false; break; }
          grade = Math.max(grade, Math.abs(W.terrainH(x + ox, z + oz) - h0) / Math.hypot(ox, oz));
        }
        if (!ok || wet(x, z) || grade > 0.42) continue;
        const s = r + grade * 70;
        if (s < bestS) { bestS = s; best = { x, z }; }
      }
    }
    if (!best) best = { x: mx, z: mz };
    return (this._feed = { x: best.x, y: W.groundAt(best.x, best.z).y, z: best.z });
  }

  // ---------------------------------------------------------------- every frame
  update(dt) {
    this.dt = dt;
    beamTime.value += dt;
    const g = this.game, R = this.run;
    this.updatePins(dt);
    // golden eggs spin and sparkle; walk or drive into them
    const P = g.player, pp = P.vehicle ? P.vehicle.p : P.p;
    for (const e of this.eggs) {
      if (e.got) continue;
      const d = Math.hypot(pp.x - e.x, pp.z - e.z);
      if (d > 220) continue;
      e.ph += dt;
      e.m.rotation.y += dt * 1.6; e.m.position.y = e.y + 0.6 + Math.sin(e.ph * 2) * 0.15;
      if (d < 50 && Math.random() < dt * 3) g.fx?.sparkle(e.x, e.y + 1, e.z);
      if (g.state === 'play' && d < (P.vehicle ? 4 : 2.2) && Math.abs(pp.y - e.y) < 3.5) this.collectEgg(e);
    }
    // beacons: float, and offer the challenge when you are close
    this.near = null;
    if (!R && g.state === 'play') {
      for (const b of this.beacons) {
        const d = Math.hypot(pp.x - b.x, pp.z - b.z);
        const k = clamp(d * 0.012, 1, 9);
        b.s.scale.setScalar(5 * k); b.s.position.y = 6 + 3 * (k - 1) + Math.sin(g.t * 2 + b.x) * 0.4;
        b.base.rotation.z += dt * 0.6;
        b.g.visible = d < 2600;
        if (d < 9 && Math.abs(pp.y - b.y) < 6) this.near = b;
      }
    }
    // gates closing after a challenge (not in the middle of the next one: a quick retry keeps its gate open)
    for (const [n, t] of Object.entries(this.gateTimers)) { this.gateTimers[n] = t - dt; if (t - dt <= 0) { delete this.gateTimers[n]; if (!R) g.autoGate?.(n); } }
    if (!R) return;
    const def = R.def;
    if (R.phase === 'intro') {
      R.introT += dt;
      // wait for the talking (or a skip), then count down
      if ((!g.ui.talking && R.introT > 1.2) || g.input.pressed('skip') || g.input.pressed('use')) {
        if (g.ui.talking) g.ui.clearTalk();
        R.phase = 'count'; R.count = 3.99; R.lastCount = 4;
      }
    } else if (R.phase === 'count') {
      R.count -= dt;
      const n = Math.ceil(R.count);
      if (n !== R.lastCount) {
        R.lastCount = n;
        if (n > 0) { g.ui.banner(String(n), '', 0.9); g.audio?.sfx('beep'); }
        else { g.ui.banner('GO!', '', 1); g.audio?.sfx('go'); R.phase = 'go'; g.input.enabled = true; }
      }
      if (def.tick && R.phase === 'count' && R.st && !def.foot && !def.car) def.tick(R, this, 0);
    } else if (R.phase === 'go') {
      R.t += dt;
      try { def.tick?.(R, this, dt); } catch (e) { console.error(e); }
      if (R.phase !== 'go') return;
      const remain = def.limit - R.t;
      if (def.countdown) g.ui.timer(Math.max(0, remain), remain < 10);
      else g.ui.timer(R.t, remain < 15);
      if (remain <= 0) {
        const msg = def.timeout ? def.timeout(R, this) : 'Time\'s up!';
        if (def.value) this.finish(true, def.value(R), msg);
        else this.finish(false, R.t, msg);
      }
    }
  }
  collectEgg(e) {
    const g = this.game;
    e.got = true; e.m.visible = false;
    if (!this.progress.d.eggs.includes(e.i)) this.progress.d.eggs.push(e.i);
    this.progress.save();
    const n = this.progress.d.eggs.length;
    g.fx?.confetti(e.x, e.y + 1, e.z);
    g.audio?.sfx('egg');
    g.ui.toast(`🥚 GOLDEN EGG! ${n}/30`, 'good', 2.6);
    if (n === 1) this.say('bones', 'A golden egg! There are 30 hidden all over the island. Find them all for a very special paint job!');
    if (n === 30) this.say('bones', 'ALL THIRTY GOLDEN EGGS! You are the greatest egg hunter in history. Probably.');
    for (const u of this.progress.newUnlocks()) g.ui.toast(`🎁 Unlocked: <b>${g.menus?.itemName?.(u.type, u.id) || u.id}</b>!`, 'good', 4);
    g.emit('egg', n);
  }
  // offered in free roam by the beacon you are standing in
  interactable() {
    const b = this.near;
    if (!b) return null;
    const def = b.def, m = this.progress.medal(def.id);
    return { prompt: `${this.key('use')} Start <b>${def.icon} ${def.name}</b> ${m ? MEDALS[m] : ''}`, act: () => this.start(def.id) };
  }
  onEvent(type, data) {
    const R = this.run;
    if (!R || R.phase !== 'go') return;
    try { R.def.event?.(R, this, type, data); } catch (e) { console.error(e); }
  }
}
const _ax = new THREE.Vector3(), _q = new THREE.Quaternion();
