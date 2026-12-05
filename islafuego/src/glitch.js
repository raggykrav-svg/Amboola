// FUEGO-9000, the park computer, glitches every now and then: moon gravity, big heads, a dino disco, 144p…
// Each glitch drops a glitch cube somewhere ahead of you. Drive or walk into it to fix things and earn a glitch token.
// Nothing here can hurt you or break your game: every effect switches itself off again.
import * as THREE from 'three';
import { clamp, rng, TAU } from './util.js';
import { beam } from './props.js';

const R = rng(9000);

const SIZE_SWAP = { compy: 4.5, raptor: 2.2, rex: 0.28, trike: 0.5, stego: 1.8, ankylo: 2.2, longneck: 0.3, ptero: 3 };

export const EFFECTS = {
  moon: {
    name: 'MOON GRAVITY', icon: '🌙',
    say: ['Oops! I set the gravity to "Moon". Enjoy your floaty day!', 'Gravity.exe has stopped working. Please hold on to something.'],
    on(G) { G.grav = 0.34; }, off(G) { G.grav = 1; },
  },
  bighead: {
    name: 'BIG HEAD MODE', icon: '🤯',
    say: ['I accidentally downloaded BIGGER HEADS. Your head is now 260% head.', 'Big head mode: ON. Everyone looks very clever now.'],
    on(G, g) { g.player.parts.head.scale.setScalar(2.6); for (const d of g.dinos.list) d.b.head.scale.setScalar(1.9); },
    off(G, g) { g.player.parts.head.scale.setScalar(1); for (const d of g.dinos.list) d.b.head.scale.setScalar(1); },
  },
  swap: {
    name: 'SIZE SWAP', icon: '🔀',
    say: ['I swapped the dinosaur sizes. Big Rex is now… adorable.', 'Size settings scrambled! The Compies are HUGE. They are very proud.'],
    on(G, g) { for (const d of g.dinos.list) d.setSize(SIZE_SWAP[d.key] || 1); },
    off(G, g) { for (const d of g.dinos.list) d.setSize(1); },
  },
  reverse: {
    name: 'LEFT IS RIGHT', icon: '🔄',
    say: ['Left is right and right is left. Do not panic. I am panicking.', 'I installed the steering wheel upside down. Sorry!'],
    on(G) { G.reverse = true; }, off(G) { G.reverse = false; },
  },
  disco: {
    name: 'DISCO MODE', icon: '🪩',
    say: ['DISCO PROTOCOL ACTIVATED. Everybody dance!', 'I found a song. It is the only song. Dance, dinosaurs, dance!'],
    on(G, g) { g.dinos.discoAll = true; g.audio?.music('disco'); G.skySave(); },
    tick(G, g, dt) {
      const u = g.world.uniforms, t = g.t;
      u.uZenith.value.setHSL((t * 0.25) % 1, 0.8, 0.32); u.uHorizon.value.setHSL((t * 0.25 + 0.45) % 1, 0.9, 0.72);
      if (g.scene.fog) g.scene.fog.color.copy(u.uHorizon.value);
    },
    off(G, g) { g.dinos.discoAll = false; g.audio?.music('play'); G.skyRestore(); },
  },
  pixel: {
    name: '144p MODE', icon: '📺',
    say: ['I am streaming the island in 144p to save money.', 'Pixels are expensive. I sold most of them.'],
    on(G, g) { g.renderer.setPixelRatio(0.16); g.renderer.domElement.style.imageRendering = 'pixelated'; },
    off(G, g) { const q = g.ctx.quality; g.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.pixelRatio)); g.renderer.domElement.style.imageRendering = ''; },
  },
  rainbow: {
    name: 'RAINBOW CARS', icon: '🌈',
    say: ['All cars have been painted rainbow. You\'re welcome.', 'I spilled the paint. All of it. On every car.'],
    on(G, g) { G.paints = new Map(); for (const v of g.vehicles.list) { G.paints.set(v, v.paint || 'stock'); v.setPaint('rainbow'); } },
    off(G, g) { for (const [v, p] of G.paints || []) v.setPaint(p); G.paints = null; },
  },
  bouncy: {
    name: 'BOUNCY CASTLE', icon: '🦘',
    say: ['I replaced the ground with trampolines. Boing!', 'Floor.material = "jelly". Hmm. That was a mistake.'],
    on(G, g) { G.bouncy = true; g.dinos.bouncy = true; }, off(G, g) { G.bouncy = false; g.dinos.bouncy = false; },
    tick(G, g, dt) {
      G.bounceT = (G.bounceT || 0) - dt;
      if (G.bounceT > 0) return;
      G.bounceT = 0.25;
      for (const v of g.vehicles.list) if (!v.sleep && v.contacts > 0 && v.airT === 0 && (v.bounceNext || 0) < g.t) { v.v.y += 5.5; v.bounceNext = g.t + 1.1; if (v === g.player.vehicle) g.audio?.sfx('boing'); }
      const P = g.player;
      if (!P.vehicle && P.onGround && P.state === 'ground') { P.v.y = 8.5; P.onGround = false; P.state = 'air'; g.audio?.sfx('boing'); }
    },
  },
  slowmo: {
    name: 'SLOW-MO', icon: '🐢',
    say: ['Time is running at half speed. Like my Wi-Fi.', 'I pressed the slow-motion button. Everything is very… dramatic… now.'],
    on(G) { G.timeScale = 0.45; }, off(G) { G.timeScale = 1; },
  },
  wireframe: {
    name: 'NO TEXTURES', icon: '🕸',
    say: ['Oops, I forgot to load the textures. The island is now a drawing.', 'Error: colours not found. Using lines instead.'],
    on(G, g) {
      G.wire = [];
      g.scene.traverse(o => {
        if (!o.isMesh || o === g.world.sky || o.userData.noWire) return;
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m && !m.wireframe && !G.wire.includes(m)) { m.wireframe = true; G.wire.push(m); }
      });
    },
    off(G) { for (const m of G.wire || []) m.wireframe = false; G.wire = null; },
  },
  tiny: {
    name: 'POCKET RANGER', icon: '🤏',
    say: ['You have been shrunk to pocket size. Mind the Compies.', 'Ranger.size = 0.35. Oops. Typo.'],
    on(G, g) { g.player.root.scale.setScalar(0.35); }, off(G, g) { g.player.root.scale.setScalar(1); },
  },
  chickens: {
    name: 'CHICKEN SOUNDS', icon: '🐔',
    say: ['All dinosaur sounds have been replaced with chickens. Bawk.', 'Sound library corrupted. Restoring from backup: "farm_animals.zip".'],
    on(G) { G.chickens = true; }, off(G) { G.chickens = false; },
  },
  fisheye: {
    name: 'FISH-EYE LENS', icon: '🐟',
    say: ['I installed a fish-eye lens on the whole island. Blub.', 'Field of view set to "yes".'],
    on(G) { G.fovMul = 1.75; }, off(G) { G.fovMul = 1; },
  },
};
const FIXED = [
  'Thank you, human. That was definitely a feature, not a bug.', 'Glitch fixed. I will now pretend that never happened.',
  'Systems normal. Please do not tell Chief Ranger Lola.', 'Repaired! I owe you one glitch token. Here it is.',
  'Phew. My circuits are blushing.', 'Fixed! I have added you to my list of favourite humans. It is a short list.',
];
const TIMEOUT = ['I rebooted myself. Nobody saw anything.', 'Glitch expired. Like milk. Do not ask.', 'Turned it off and on again. Classic.'];

export class Glitch {
  constructor(game) {
    this.game = game;
    this.grav = 1; this.fovMul = 1; this.timeScale = 1; this.reverse = false; this.bouncy = false; this.chickens = false;
    this.active = null;       // { key, t, max, cube }
    this.effect = null;       // the running effect key
    this.timer = 45;
    this.bar = document.getElementById('glitchbar');
    this.on = true;           // free-roam glitches (settings can switch them off)
  }

  // ---------------------------------------------------------------- effects
  apply(key) {
    if (this.effect) this.clearEffect();
    const E = EFFECTS[key];
    this.effect = key;
    try { E.on(this, this.game); } catch (e) { console.error(e); }
    this.game.world.uniforms.uGlitch.value = 1; this.flickT = 0.8;
    this.game.audio?.sfx('glitch');
  }
  clearEffect() {
    if (!this.effect) return;
    try { EFFECTS[this.effect].off(this, this.game); } catch (e) { console.error(e); }
    this.effect = null;
  }
  skySave() { const u = this.game.world.uniforms; this.sky = { z: u.uZenith.value.clone(), h: u.uHorizon.value.clone(), f: this.game.scene.fog?.color.clone() }; }
  skyRestore() { const u = this.game.world.uniforms, s = this.sky; if (!s) return; u.uZenith.value.copy(s.z); u.uHorizon.value.copy(s.h); if (s.f && this.game.scene.fog) this.game.scene.fog.color.copy(s.f); this.sky = null; }

  // ---------------------------------------------------------------- free-roam glitch events
  begin(key) {
    const g = this.game;
    const keys = Object.keys(EFFECTS).filter(k => k !== this.lastKey && (g.ctx.TEST || k !== 'pixel' || true));
    key = key || keys[Math.floor(R() * keys.length)];
    this.lastKey = key;
    this.apply(key);
    const E = EFFECTS[key];
    const spot = this.findSpot();
    const cube = this.makeCube(spot.x, spot.y, spot.z);
    g.scene.add(cube.g);
    this.active = { key, t: 0, max: 60, cube };
    g.ui.toast(`⚠ GLITCH: ${E.name} ${E.icon}`, 'glitch', 3);
    g.ui.say('FUEGO-9000', '🤖', E.say[Math.floor(R() * E.say.length)] + ' <i>Find the glitch cube to fix me!</i>');
    g.emit('glitch', key);
  }
  fix() {
    const g = this.game, A = this.active;
    if (!A) return;
    const c = A.cube;
    g.fx?.glitch(c.x, c.y + 1.5, c.z); g.fx?.confetti(c.x, c.y + 1.5, c.z);
    g.audio?.sfx('fixed');
    this.stop(true);
    g.progress.d.glitches++; g.progress.save();
    g.ui.toast(`GLITCH FIXED! 👾 +1 token (${g.progress.d.glitches})`, 'good', 3);
    g.ui.say('FUEGO-9000', '🤖', FIXED[Math.floor(R() * FIXED.length)]);
    for (const u of g.progress.newUnlocks()) g.ui.toast(`🎁 Unlocked: <b>${g.menus?.itemName?.(u.type, u.id) || u.id}</b>! (Ranger Locker)`, 'good', 4);
    g.emit('glitchfixed', g.progress.d.glitches);
    this.timer = 70 + R() * 50;
  }
  stop(silent = false) {
    const A = this.active;
    this.clearEffect();
    if (A) { A.cube.g.removeFromParent(); this.active = null; }
    this.bar.classList.add('hidden');
    this.game.world.uniforms.uGlitch.value = 0;
    if (!silent && A) this.game.ui.say('FUEGO-9000', '🤖', TIMEOUT[Math.floor(R() * TIMEOUT.length)]);
  }
  // the Glitch Storm challenge: a new random effect every few seconds
  storm() {
    const keys = Object.keys(EFFECTS).filter(k => k !== this.effect && k !== 'slowmo');
    const key = keys[Math.floor(R() * keys.length)];
    this.apply(key);
    this.game.ui.toast(`⚠ ${EFFECTS[key].name} ${EFFECTS[key].icon}`, 'glitch', 2.4);
  }

  // somewhere ahead of the ranger, on a road if possible, never inside a paddock or in water
  findSpot() {
    const g = this.game, W = g.world, P = g.player, D = g.dinos;
    const p = P.vehicle ? P.vehicle.p : P.p;
    const yaw = P.vehicle ? P.vehicle.yaw : g.cam.yaw;
    const okAt = (x, z) => {
      if (!D.okGround(x, z)) return false;
      for (const f of ['raptor', 'predator', 'herbivore']) if (D.inFence(f, x, z) && !D.inFence(f, p.x, p.z)) return false;
      return Math.abs(x) < 2000 && Math.abs(z) < 2000;
    };
    for (const dist of [120, 90, 150, 70, 180, 50]) {
      for (const da of [0, 0.4, -0.4, 0.8, -0.8, 1.4, -1.4, Math.PI]) {
        const x = p.x + Math.sin(yaw + da) * dist, z = p.z + Math.cos(yaw + da) * dist;
        const r = W.nearestRoad(x, z, 50, false);
        const tx = r ? r.x : x, tz = r ? r.z : z;
        if (!okAt(tx, tz)) continue;
        return { x: tx, y: W.groundAt(tx, tz).y, z: tz };
      }
    }
    return { x: p.x + 12, y: W.groundAt(p.x + 12, p.z).y, z: p.z };
  }
  makeCube(x, y, z) {
    const g = new THREE.Group(); g.position.set(x, y, z);
    const core = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.7, 1.7), new THREE.MeshBasicMaterial({ color: '#ff3df2' }));
    core.userData.noWire = true;
    const inner = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.0, 1.0), new THREE.MeshBasicMaterial({ color: '#3df2ff' }));
    inner.userData.noWire = true;
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(2.3, 2.3, 2.3)), new THREE.LineBasicMaterial({ color: '#ffffff' }));
    const spin = new THREE.Group(); spin.position.y = 2; spin.add(core, inner, edges); g.add(spin);
    g.add(beam('#ff3df2', 70, 1.4, 0.7));
    return { g, spin, core, inner, x, y, z, t: R() * 10, got: false };
  }
  animCube(c, dt) {
    c.t += dt;
    c.spin.rotation.set(c.t * 1.3, c.t * 1.9, 0);
    c.spin.position.y = 2 + Math.sin(c.t * 2.4) * 0.3;
    // jitter like a broken video
    const j = Math.sin(c.t * 37) > 0.85;
    c.spin.position.x = j ? (R() - 0.5) * 0.5 : 0;
    c.core.material.color.set(j ? '#3df2ff' : '#ff3df2');
    c.inner.scale.setScalar(0.8 + Math.abs(Math.sin(c.t * 5)) * 0.5);
  }

  update(dt) {
    const g = this.game;
    if (this.flickT > 0) { this.flickT -= dt; g.world.uniforms.uGlitch.value = this.flickT > 0 ? (Math.sin(g.t * 50) > 0 ? 1 : 0.3) : (this.active ? 0.15 : 0); }
    if (this.effect && EFFECTS[this.effect].tick) EFFECTS[this.effect].tick(this, g, dt);
    const A = this.active;
    if (A) {
      A.t += dt;
      this.animCube(A.cube, dt);
      const P = g.player, p = P.vehicle ? P.vehicle.p : P.p, c = A.cube;
      const d = Math.hypot(p.x - c.x, p.z - c.z);
      if (d < (P.vehicle ? 4.8 : 2.6) && Math.abs(p.y - c.y) < 5) { this.fix(); return; }
      const E = EFFECTS[A.key];
      this.bar.classList.remove('hidden');
      this.bar.innerHTML = `⚠ ${E.name} ${E.icon} · glitch cube ${Math.round(d)} m · ${Math.ceil(A.max - A.t)} s`;
      if (A.t > A.max) { this.stop(false); this.timer = 60 + R() * 40; }
      return;
    }
    // a new glitch now and then, in free roam only
    const free = g.state === 'play' && !g.challenges?.run && !g.paused && !g.menus?.open && g.progress.d.intro && this.on;
    if (!free) return;
    this.timer -= dt;
    if (this.timer <= 0 && !g.ui.talking && !g.player.vehicle?.auto) this.begin();
  }
}
