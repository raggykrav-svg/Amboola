// Amboola's 3D kit: realistic-looking 3D games in a few lines (Three.js r169, in ../vendor/three).
// Amboola 4.5 writes its 3D games with it: the kit does the hard parts that make a game look
// real (a sky with a sun, light and soft shadows, reflections, fog, textured ground and roads,
// a detailed car, a person, a plane, trees, buildings and mountains), and the game's own code says what
// happens. Every program that imports it gets an import map from the app (app.js: importMapFor),
// so 'three' and 'amboola3d' are the app's own copies, in Run, in the test and in a download.
//
//   import { Game, THREE } from 'amboola3d';
//   const game = new Game({ title: 'Desert Racer', sky: 'sunset', ground: 'sand', help: 'Arrows to drive' });
//   game.road({ length: 3000 });
//   const car = game.car({ color: 'red' });
//   game.drive(car);
//   game.follow(car);
//   game.trees({ count: 120 });
//   const coins = game.coins({ count: 30 });
//   game.collect(car, coins, () => game.addScore(1));
//   game.timer(60, () => game.over('Time is up!'));
//
// The game shows a start screen with a Start button; its code in onUpdate runs while it's
// played; over() and win() show the end with Play again. Everything is in metres and seconds:
// a car is 4.5 m long, and it drives along -z (forward) at the start.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export { THREE };

// ---------- Looks ----------
// sun: how high (degrees) and where it is; light: the sun's color and strength; fill: the
// sky's soft light; haze: the fog's color, also the horizon.
const SKIES = {
  day: { sun: [40, 160], turbidity: 4, rayleigh: 1.2, light: ['#fff3e2', 4.2], fill: ['#c4dcff', '#6b5a44', 1.5], haze: '#c6d6e8', exposure: 0.62, fog: [250, 2200] },
  sunset: { sun: [7, 200], turbidity: 8, rayleigh: 2.6, light: ['#ffb27a', 4.2], fill: ['#ffc39a', '#4a3a36', 1.4], haze: '#e9b089', exposure: 0.62, fog: [180, 1700] },
  night: { sun: [-8, 200], turbidity: 2, rayleigh: 0.4, light: ['#a9bbff', 0.9], fill: ['#34406a', '#14141c', 0.9], haze: '#0c1020', exposure: 0.8, fog: [80, 900], night: true },
  cloudy: { sun: [30, 140], turbidity: 16, rayleigh: 0.8, light: ['#f2f2f2', 2.4], fill: ['#d4d9e0', '#66696b', 1.9], haze: '#b9bec4', exposure: 0.62, fog: [120, 1300] },
};
// The ground's colors (from, to), how rough it is, and how big its pattern is.
const GROUNDS = {
  grass: { colors: ['#4c7a2a', '#86ad4c'], rough: 0.95, bumps: 0.25 },
  sand: { colors: ['#c9a46e', '#e8cf9e'], rough: 0.92, bumps: 0.2 },
  snow: { colors: ['#dbe3eb', '#f8fbfd'], rough: 0.75, bumps: 0.15 },
  dirt: { colors: ['#5e4a35', '#8f7556'], rough: 0.98, bumps: 0.3 },
  rock: { colors: ['#67635d', '#9a958c'], rough: 0.9, bumps: 0.35 },
  city: { colors: ['#7a7a76', '#9a9994'], rough: 0.85, bumps: 0.1 },
};
// Big soft patches (lighter and darker), so the ground doesn't look like one tile over and over.
const patches = (x, z) => 0.82 + 0.1 * Math.sin(x * 0.011 + 1.3) * Math.sin(z * 0.013 + 0.4)
  + 0.07 * Math.sin(x * 0.031 + z * 0.023 + 2.1) + 0.05 * Math.sin(z * 0.057 - x * 0.041);
const colorOf = (c, fallback = '#cccccc') => {
  try { return new THREE.Color(c ?? fallback); } catch { return new THREE.Color(fallback); }
};
const rand = (a, b) => a + Math.random() * (b - a);
const at3 = (at, y = 0) => (Array.isArray(at) ? new THREE.Vector3(at[0] || 0, at[1] ?? y, at[2] || 0) : at?.isVector3 ? at.clone() : new THREE.Vector3(0, y, 0));

// A tiling texture of soft noise from two colors (the ground, the road, bark, walls).
// grids: how many bumps across the texture, from big to small (small ones only, for a texture
// that repeats many times, so no big shape shows over and over).
function noiseTexture(from, to, { size = 256, scale = 24, lines = null, seed = 1, grids = null } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const a = colorOf(from), b = colorOf(to);
  const img = g.createImageData(size, size);
  // Value noise that wraps at the edges, in a few octaves.
  let s = seed * 9301 + 49297;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const grid = (n) => Array.from({ length: n * n }, rnd);
  const octaves = (grids || [8, 16, scale, 64]).map((n, i) => [grid(n), n, [0.5, 0.25, 0.15, 0.1][i] ?? 0.08]);
  const sample = ([v, n], x, y) => {
    const fx = (x / size) * n, fy = (y / size) * n;
    const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    const q = (i, j) => v[((j % n) + n) % n * n + (((i % n) + n) % n)];
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    return (q(x0, y0) * (1 - sx) + q(x0 + 1, y0) * sx) * (1 - sy) + (q(x0, y0 + 1) * (1 - sx) + q(x0 + 1, y0 + 1) * sx) * sy;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let v = 0;
      for (const o of octaves) v += sample(o, x, y) * o[2];
      v = Math.min(1, Math.max(0, (v - 0.2) / 0.8));
      const i = (y * size + x) * 4;
      img.data[i] = (a.r + (b.r - a.r) * v) * 255;
      img.data[i + 1] = (a.g + (b.g - a.g) * v) * 255;
      img.data[i + 2] = (a.b + (b.b - a.b) * v) * 255;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  if (lines) lines(g, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Windows on a building's walls, some lit (for the night).
function windowsTexture(wall, lit) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = wall;
  g.fillRect(0, 0, 128, 256);
  const glow = document.createElement('canvas');
  glow.width = 128;
  glow.height = 256;
  const k = glow.getContext('2d');
  k.fillStyle = '#000';
  k.fillRect(0, 0, 128, 256);
  for (let y = 8; y < 256; y += 32) {
    for (let x = 8; x < 128; x += 30) {
      const on = Math.random() < lit;
      g.fillStyle = on ? '#ffd9a0' : `rgb(${30 + Math.random() * 30},${45 + Math.random() * 30},${60 + Math.random() * 40})`;
      g.fillRect(x, y, 20, 20);
      if (on) {
        k.fillStyle = '#ffcf8a';
        k.fillRect(x, y, 20, 20);
      }
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const emissive = new THREE.CanvasTexture(glow);
  emissive.colorSpace = THREE.SRGBColorSpace;
  emissive.wrapS = emissive.wrapT = THREE.RepeatWrapping;
  return { map, emissive };
}

// ---------- The page around the game: start, score, messages, the end, touch buttons ----------
const CSS = `
html,body{margin:0;height:100%;overflow:hidden;background:#000;touch-action:none;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
canvas.a3d{display:block;width:100vw;height:100vh}
.a3d-hud{position:fixed;inset:0;pointer-events:none;color:#fff;text-shadow:0 2px 6px rgba(0,0,0,.7)}
.a3d-hud .tl,.a3d-hud .tr,.a3d-hud .br{position:absolute;font-weight:700;font-size:22px}
.a3d-hud .tl{left:18px;top:14px}.a3d-hud .tr{right:18px;top:14px}.a3d-hud .br{right:18px;bottom:16px;font-size:30px}
.a3d-msg{position:absolute;left:0;right:0;top:38%;text-align:center;font-size:44px;font-weight:800;opacity:0;transition:opacity .3s}
.a3d-screen{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:radial-gradient(ellipse at center,rgba(0,0,0,.35),rgba(0,0,0,.75));color:#fff;text-align:center;padding:20px}
.a3d-screen h1{margin:0;font-size:clamp(32px,7vw,64px);letter-spacing:1px;text-shadow:0 4px 18px rgba(0,0,0,.6)}
.a3d-screen p{margin:0;font-size:18px;opacity:.9;max-width:560px}
.a3d-screen button{pointer-events:auto;font-size:24px;font-weight:700;padding:14px 44px;border:0;border-radius:40px;background:#e23b3b;color:#fff;cursor:pointer;box-shadow:0 6px 24px rgba(226,59,59,.5)}
.a3d-touch{position:fixed;bottom:18px;display:flex;gap:12px;pointer-events:auto}
.a3d-touch.l{left:18px}.a3d-touch.r{right:18px;bottom:70px}
.a3d-touch button{width:68px;height:68px;border-radius:50%;border:2px solid rgba(255,255,255,.6);background:rgba(0,0,0,.35);color:#fff;font-size:26px;touch-action:none}
`;
// Other words for the skies and grounds ('sunny' is 'day', 'desert' is 'sand').
const SKY_WORDS = { day: /sun(ny)?|clear|blue|noon|morning|bright|summer/, sunset: /sunrise|dusk|dawn|evening|golden|orange/, night: /dark|moon|stars?|midnight/, cloudy: /cloud|overcast|grey|gray|rain|storm|fog/ };
const GROUND_WORDS = { sand: /desert|beach|dune|canyon/, snow: /ice|icy|winter|frozen/, dirt: /mud|earth|soil|track/, rock: /stone|mountain|cliff|moon|mars/, city: /road|street|asphalt|concrete|town|urban/, grass: /field|meadow|forest|park|green|hill/ };
// One mountain's height (metres) at x, z, the same shape as its mesh: a peak with ridges and
// an uneven foot. m: { x, z, r (how far its foot reaches), h (how high), s (6 random numbers) }.
function mountainHeight(m, x, z) {
  const u = (x - m.x) / m.r, v = (z - m.z) / m.r;
  const a = Math.atan2(v, u);
  const base = 1 - Math.hypot(u, v) * (1 + 0.12 * Math.sin(3 * a + m.s[0]) + 0.06 * Math.sin(5 * a + m.s[1]));
  if (base <= 0) return 0;
  const ridges = 0.1 * Math.sin(u * 7 + m.s[2]) * Math.sin(v * 6 + m.s[3]) + 0.05 * Math.sin(u * 15 + v * 11 + m.s[4]);
  return Math.max(0, base ** 1.6 + ridges * base) * m.h;
}
function nameOf(word, names, words, fallback) {
  const w = String(word ?? '').toLowerCase().trim();
  if (Object.hasOwn(names, w)) return w;
  return Object.keys(words).find((k) => words[k].test(w)) ?? fallback;
}
const KEYS = {
  left: ['arrowleft', 'a', 'keya'],
  right: ['arrowright', 'd', 'keyd'],
  up: ['arrowup', 'w', 'keyw'],
  down: ['arrowdown', 's', 'keys'],
  jump: [' ', 'space'],
  boost: ['shift', 'shiftleft', 'shiftright'],
};

export class Game {
  constructor(opts = {}) {
    this.opts = { title: 'My 3D Game', help: 'Arrows or WASD to move', sky: 'day', ground: 'grass', ...opts };
    this.opts.sky = nameOf(this.opts.sky, SKIES, SKY_WORDS, 'day');
    // 'none': no ground at all, so a person who misses a platform falls (walk's fallY).
    if (this.opts.ground !== 'none') this.opts.ground = nameOf(this.opts.ground, GROUNDS, GROUND_WORDS, 'grass');
    this.look = SKIES[this.opts.sky];
    this.state = 'start'; // 'start', 'playing', then 'over'
    this.time = 0;
    this.score = 0;
    this.keys = new Set();
    this.updates = [];
    this.movers = []; // controllers that run each frame while playing (drive, walk, fly)
    this.spinners = []; // coins and rings that turn
    this.solids = []; // boxes a person can stand on and bump into
    this.obstacles = []; // { x, z, r, h }: trees, buildings, rocks a car bumps into
    this.made = { trees: [], rocks: [], buildings: [], boxes: [], coins: [], rings: [], checkpoints: [], mountains: [] }; // for hits(car, game.rocks)
    this.roads = []; // road centre lines, for "on the road"
    this.bursts = [];
    this.target = null; // what the camera and the sun's shadows follow
    this.controlled = null; // the player: the one thing the keys control, the first given to drive, walk or fly
    this.clock = new THREE.Clock();
    window.amboolaGame = this; // for the console, and the app's checks

    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);

    // Renderer: filmic colors, soft shadows, and pixels for sharp edges on a phone too.
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = this.look.exposure;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.className = 'a3d';
    document.body.appendChild(renderer.domElement);
    this.renderer = renderer;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 5000);
    this.camera.position.set(0, 4, 10);
    this.baseFov = 60;
    this.makeSky();
    this.makeGround();
    // Mountains all round when the game asks for them: mountains: true, or a ground, sky or
    // title that says mountains (or hills).
    const says = `${opts.ground || ''} ${opts.sky || ''} ${opts.title || ''}`;
    const high = /mountain|alp|peak|summit|valley|canyon/i.test(says);
    if (this.opts.mountains ?? (high || /hill/i.test(says))) this.mountains({ hills: !high && /hill/i.test(says) });
    this.makeScreens();

    // Bloom (things that glow) at night, where lights matter most.
    if (this.opts.bloom ?? this.look.night) {
      this.composer = new EffectComposer(renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.8, 0.5, 0.82));
      this.composer.addPass(new OutputPass());
    }

    addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
      this.composer?.setSize(window.innerWidth, window.innerHeight);
    });
    addEventListener('keydown', (e) => {
      this.keys.add(String(e.key).toLowerCase());
      this.keys.add(String(e.code).toLowerCase());
      if (/^(arrow|space| )/i.test(e.key) || e.code === 'Space') e.preventDefault();
      if (this.state === 'start' && (e.key === 'Enter' || e.code === 'Space')) this.play();
    });
    addEventListener('keyup', (e) => {
      this.keys.delete(String(e.key).toLowerCase());
      this.keys.delete(String(e.code).toLowerCase());
    });
    addEventListener('blur', () => this.keys.clear());

    renderer.setAnimationLoop(() => this.frame());
  }

  // ---------- Sky, sun and ground ----------
  makeSky() {
    const L = this.look;
    const sky = new Sky();
    sky.scale.setScalar(20000);
    const u = sky.material.uniforms;
    u.turbidity.value = L.turbidity;
    u.rayleigh.value = L.rayleigh;
    u.mieCoefficient.value = 0.005;
    u.mieDirectionalG.value = 0.8;
    const sun = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - L.sun[0]), THREE.MathUtils.degToRad(L.sun[1]));
    u.sunPosition.value.copy(sun);
    this.scene.add(sky);
    this.sky = sky;
    this.sunDir = sun.clone().normalize();
    // Reflections and soft light from the sky itself, on paint, glass and metal.
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const env = new THREE.Scene();
    env.add(sky.clone());
    this.scene.environment = pmrem.fromScene(env).texture;
    this.scene.environmentIntensity = L.night ? 0.25 : 1;
    pmrem.dispose();
    if (L.night) this.scene.background = new THREE.Color('#05070d');

    this.scene.fog = new THREE.Fog(colorOf(L.haze), L.fog[0], L.fog[1]);
    const light = new THREE.DirectionalLight(colorOf(L.light[0]), L.light[1]);
    const toLight = (L.night ? new THREE.Vector3(0.3, 0.8, 0.2) : this.sunDir.clone()).normalize();
    light.position.copy(toLight).multiplyScalar(120);
    light.castShadow = true;
    light.shadow.mapSize.set(2048, 2048);
    const s = light.shadow.camera;
    s.left = s.bottom = -70;
    s.right = s.top = 70;
    s.near = 1;
    s.far = 400;
    light.shadow.bias = -0.0004;
    light.shadow.normalBias = 0.03;
    this.scene.add(light, light.target);
    this.sun = light;
    this.toLight = toLight;
    this.scene.add(new THREE.HemisphereLight(colorOf(L.fill[0]), colorOf(L.fill[1]), L.fill[2]));
    if (L.night) this.makeStars();
  }

  makeStars() {
    const n = 1500;
    const p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3().setFromSphericalCoords(3000, Math.acos(Math.random() * 0.95), Math.random() * Math.PI * 2);
      p.set([v.x, v.y, v.z], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const stars = new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffffff', size: 2.2, sizeAttenuation: false, fog: false }));
    this.scene.add(stars);
  }

  makeGround() {
    if (this.opts.ground === 'none') return;
    const G = GROUNDS[this.opts.ground];
    const map = noiseTexture(G.colors[0], G.colors[1], { seed: 3, size: 512, grids: [32, 64, 128, 256] });
    map.repeat.set(400, 400);
    const bump = noiseTexture('#000000', '#ffffff', { seed: 7, grids: [32, 64, 128] });
    bump.colorSpace = THREE.NoColorSpace;
    bump.repeat.set(300, 300);
    const geo = new THREE.PlaneGeometry(6000, 6000, 150, 150);
    const pos = geo.attributes.position;
    const shade = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const v = patches(pos.getX(i), pos.getY(i));
      shade.set([v, v * (0.98 + 0.04 * Math.sin(pos.getX(i) * 0.02)), v], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(shade, 3));
    const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: G.bumps, roughness: G.rough, metalness: 0, vertexColors: true }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);
    this.ground = ground;
  }

  makeScreens() {
    const hud = document.createElement('div');
    hud.className = 'a3d-hud';
    hud.innerHTML = '<div class="tl"></div><div class="tr"></div><div class="br"></div><div class="a3d-msg"></div>';
    document.body.appendChild(hud);
    this.hud = { tl: hud.querySelector('.tl'), tr: hud.querySelector('.tr'), br: hud.querySelector('.br'), msg: hud.querySelector('.a3d-msg') };
    this.screen = this.showScreen(this.opts.title, this.opts.help, 'Start', () => this.play());
    // Touch buttons on phones and tablets.
    if (matchMedia('(pointer: coarse)').matches) {
      const pad = (cls, list) => {
        const d = document.createElement('div');
        d.className = `a3d-touch ${cls}`;
        for (const [label, key] of list) {
          const b = document.createElement('button');
          b.textContent = label;
          const on = (e) => { e.preventDefault(); this.keys.add(key); };
          const off = (e) => { e.preventDefault(); this.keys.delete(key); };
          b.addEventListener('pointerdown', on);
          b.addEventListener('pointerup', off);
          b.addEventListener('pointerleave', off);
          b.addEventListener('pointercancel', off);
          d.appendChild(b);
        }
        document.body.appendChild(d);
      };
      pad('l', [['◀', 'arrowleft'], ['▶', 'arrowright']]);
      pad('r', [['▼', 'arrowdown'], ['▲', 'arrowup'], ['⤒', ' ']]);
    }
  }

  showScreen(title, text, button, onClick) {
    const s = document.createElement('div');
    s.className = 'a3d-screen';
    const h = document.createElement('h1');
    h.textContent = title;
    const p = document.createElement('p');
    p.textContent = text || '';
    const b = document.createElement('button');
    b.textContent = button;
    b.addEventListener('click', onClick);
    s.append(h, p, b);
    document.body.appendChild(s);
    return s;
  }

  // ---------- Playing ----------
  // Start playing (the Start button, Enter or Space on the start screen).
  play() {
    if (this.state !== 'start') return;
    this.state = 'playing';
    this.screen?.remove();
    this.screen = null;
    this.startSound();
    for (const fn of this.starts || []) fn();
    this.controlFirst();
  }
  // A game that made a car, a person or a plane but never gave it the keys (drive, walk or fly):
  // the kit does, at Start. Not when the game's own rules read the keys: it may move it itself.
  controlFirst() {
    const t = this.target;
    if (this.controlled || !t || this.updates.some((fn) => /\.key\s*\(/.test(String(fn)))) return;
    const how = t.userData.wheels ? 'drive' : t.userData.limbs ? 'walk' : t.userData.prop ? 'fly' : null;
    if (!how) return;
    console.warn(`Amboola's 3D kit: the game never called game.${how}(), so the kit did, to give the player the keys.`);
    this[how](t);
  }
  start() { this.play(); }
  onStart(fn) { (this.starts ||= []).push(fn); }
  // fn(dt, time) runs every frame while the game is played: the game's own rules.
  onUpdate(fn) { this.updates.push(fn); }
  // true while a key or touch button is held: 'left', 'right', 'up', 'down', 'jump', 'boost',
  // or any key's name ('e', 'enter').
  key(name) {
    const n = String(name).toLowerCase();
    return (KEYS[n] || [n]).some((k) => this.keys.has(k));
  }
  addScore(n = 1) { this.score += n; this.setText('tl', `Score: ${this.score}`); }
  setScore(n) { this.score = n; this.setText('tl', `Score: ${this.score}`); }
  // Text in a corner: 'tl' (top left), 'tr' (top right) or 'br' (bottom right).
  setText(where, text) { if (this.hud[where]) this.hud[where].textContent = text; }
  message(text, seconds = 2) {
    const m = this.hud.msg;
    m.textContent = text;
    m.style.opacity = '1';
    clearTimeout(this.msgTimer);
    this.msgTimer = setTimeout(() => { m.style.opacity = '0'; }, seconds * 1000);
  }
  // A countdown in the top right; onEnd runs when it reaches 0.
  timer(seconds, onEnd) {
    let left = seconds;
    this.setText('tr', `Time: ${Math.ceil(left)}`);
    this.onUpdate((dt) => {
      if (left <= 0) return;
      left -= dt;
      this.setText('tr', `Time: ${Math.max(0, Math.ceil(left))}`);
      if (left <= 0) onEnd?.();
    });
  }
  over(text = 'Game over') { this.end(text, '#e23b3b'); }
  win(text = 'You win!') { this.end(text, '#2fae5a'); }
  end(text, color) {
    if (this.state === 'over') return;
    this.state = 'over';
    this.stopSound();
    const s = this.showScreen(text, `Score: ${this.score}`, 'Play again', () => location.reload());
    s.querySelector('button').style.background = color;
    this.screen = s;
  }

  // ---------- Things in the world ----------
  add(obj) { this.scene.add(obj); return obj; }
  // A box (a crate, a wall, a platform): size [width, height, depth], at [x, y, z] (its bottom
  // centre), color, metal 0..1, rough 0..1, glow (a color that shines). solid: a person can
  // stand on it and bumps into it (true by default); a car bumps into it too.
  box({ size = [2, 2, 2], at = [0, 0, 0], color = '#a0a0a0', metal = 0, rough = 0.6, glow = null, solid = true } = {}) {
    const [w, h, d] = size;
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) * 0.06), this.material({ color, metal, rough, glow }));
    const p = at3(at);
    m.position.set(p.x, p.y + h / 2, p.z);
    m.castShadow = m.receiveShadow = true;
    this.scene.add(m);
    if (solid) {
      this.solids.push(m);
      this.obstacles.push({ x: p.x, z: p.z, r: Math.max(w, d) * 0.55, h: p.y + h, obj: m });
    }
    this.made.boxes.push(m);
    return m;
  }
  ball({ radius = 1, at = [0, 1, 0], color = '#d33', metal = 0.1, rough = 0.4, glow = null } = {}) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 20), this.material({ color, metal, rough, glow }));
    m.position.copy(at3(at, radius));
    m.castShadow = m.receiveShadow = true;
    this.scene.add(m);
    return m;
  }
  material({ color = '#a0a0a0', metal = 0, rough = 0.6, glow = null } = {}) {
    return new THREE.MeshStandardMaterial({ color: colorOf(color), metalness: metal, roughness: rough, emissive: glow ? colorOf(glow) : new THREE.Color(0), emissiveIntensity: glow ? 2 : 0 });
  }

  // A road: straight along -z from the start ('straight', length metres), or a closed track
  // ('loop', about size metres across) that a car can drive round and round. It has asphalt,
  // white edge lines and a dashed middle line. Returns { length, width, points }.
  road({ shape = 'straight', length = 2000, size = 500, width = 14 } = {}) {
    let pts;
    let closed = false;
    if (shape !== 'straight' && /loop|track|oval|circ|ring|round|race/i.test(String(shape))) {
      closed = true;
      const r = size / 2;
      pts = [];
      for (let i = 0; i < 64; i++) {
        const a = (i / 64) * Math.PI * 2;
        // An oval with a long side through the start, driven towards -z.
        pts.push(new THREE.Vector3(r * 0.6 - Math.cos(a) * r * 0.6, 0, -Math.sin(a) * r));
      }
    } else {
      pts = [new THREE.Vector3(0, 0, 60), new THREE.Vector3(0, 0, -length)];
    }
    const curve = new THREE.CatmullRomCurve3(pts, closed, 'centripetal');
    const total = curve.getLength();
    const steps = Math.max(2, Math.ceil(total / 4));
    const pos = [];
    const uv = [];
    const index = [];
    const centre = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const p = curve.getPointAt(t % 1 || (closed ? 0 : t));
      const tan = curve.getTangentAt(closed ? t % 1 : t);
      const side = new THREE.Vector3(-tan.z, 0, tan.x).normalize().multiplyScalar(width / 2);
      pos.push(p.x - side.x, 0.03, p.z - side.z, p.x + side.x, 0.03, p.z + side.z);
      const v = (t * total) / width;
      uv.push(0, v, 1, v);
      centre.push(p.clone());
      if (i < steps) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(index);
    geo.computeVertexNormals();
    const map = noiseTexture('#3c3c3f', '#56565a', {
      seed: 11,
      scale: 64,
      lines: (g, s) => {
        g.fillStyle = '#e8e8e8';
        g.fillRect(s * 0.03, 0, s * 0.025, s);
        g.fillRect(s * 0.945, 0, s * 0.025, s);
        g.fillStyle = '#f2d36b';
        g.fillRect(s * 0.49, 0, s * 0.02, s * 0.45);
      },
    });
    map.wrapS = THREE.ClampToEdgeWrapping;
    const road = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, roughness: 0.75, metalness: 0.02 }));
    road.receiveShadow = true;
    this.scene.add(road);
    const info = { length: total, width, points: centre, closed, mesh: road };
    this.roads.push(info);
    this.clearWay();
    return info;
  }
  // How far (metres) a point is from the middle of the nearest road (Infinity with no road).
  roadDistance(p) {
    let best = Infinity;
    for (const r of this.roads) {
      for (let i = 0; i < r.points.length; i += 2) {
        const q = r.points[i];
        const d = Math.hypot(p.x - q.x, p.z - q.z);
        if (d < best) best = d;
      }
    }
    return best;
  }
  onRoad(p) { return this.roads.some((r) => this.roadDistance(p) <= r.width / 2 + 0.5); }
  // A spot for something: random in the area, at least `clear` metres from roads and the start.
  spot(area, clear = 6) {
    for (let k = 0; k < 40; k++) {
      const p = new THREE.Vector3(rand(-area / 2, area / 2), 0, rand(-area / 2, area / 2));
      const roadW = this.roads[0]?.width || 0;
      if (this.roadDistance(p) > roadW / 2 + clear && p.length() > 15 && !this.heightAt(p.x, p.z)) return p;
    }
    return new THREE.Vector3(rand(-area / 2, area / 2), 0, rand(-area / 2, area / 2));
  }

  // Trees, scattered over area metres (never on a road): trunks with bark and leafy crowns.
  trees({ count = 120, area = 700, kind = 'leafy' } = {}) {
    count = Math.min(count, 1500);
    const pine = kind === 'pine' || this.opts.ground === 'snow';
    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.35, 1, 7);
    trunkGeo.translate(0, 0.5, 0);
    const crownGeo = pine ? new THREE.ConeGeometry(1.6, 4.2, 14, 4) : new THREE.IcosahedronGeometry(1.9, 3);
    crownGeo.translate(0, pine ? 2.1 : 1.2, 0);
    // Lumps, so the crowns aren't perfect shapes, and darker underneath, where less light gets in.
    const cp = crownGeo.attributes.position;
    const tint = new Float32Array(cp.count * 3);
    for (let i = 0; i < cp.count; i++) {
      const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i);
      const f = 1 + Math.sin(x * 3.1 + z * 2.3) * 0.09 + Math.cos(y * 4.7 + x) * 0.07 + Math.sin(z * 5.3 - y * 2.9) * 0.05;
      cp.setXYZ(i, x * f, pine ? y : 1.2 + (y - 1.2) * f, z * f);
      const light = 0.55 + 0.45 * Math.min(1, Math.max(0, (y - (pine ? 0 : -0.4)) / (pine ? 4.2 : 3.4)));
      tint.set([light, light, light], i * 3);
    }
    crownGeo.setAttribute('color', new THREE.BufferAttribute(tint, 3));
    crownGeo.computeVertexNormals();
    const bark = new THREE.MeshStandardMaterial({ map: noiseTexture('#3b2a1c', '#6a4e33', { seed: 5, scale: 32 }), roughness: 0.95 });
    const leaves = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, vertexColors: true });
    const trunks = new THREE.InstancedMesh(trunkGeo, bark, count);
    const crowns = new THREE.InstancedMesh(crownGeo, leaves, count);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const shades = pine ? ['#1e3d24', '#2a4a2c', '#234430'] : ['#2f5f22', '#3d7a2a', '#4f8a2f', '#5b7f26'];
    const mine = [];
    for (let i = 0; i < count; i++) {
      const p = this.spot(area);
      const s = rand(0.8, 1.6);
      const h = rand(2.5, 4.5) * s;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * Math.PI * 2);
      m.compose(p, q, new THREE.Vector3(s, h, s));
      trunks.setMatrixAt(i, m);
      m.compose(new THREE.Vector3(p.x, h * 0.85, p.z), q, new THREE.Vector3(s * 1.3, s * 1.3, s * 1.3));
      crowns.setMatrixAt(i, m);
      crowns.setColorAt(i, colorOf(shades[i % shades.length]).multiplyScalar(rand(0.85, 1.15)));
      mine.push({ x: p.x, z: p.z, r: 0.6 * s, h: h + 4 * s });
    }
    this.obstacles.push(...mine);
    this.made.trees.push(...mine);
    for (const t of [trunks, crowns]) {
      t.castShadow = true;
      t.receiveShadow = true;
      t.userData.obstacles = mine;
      this.scene.add(t);
    }
    return crowns;
  }

  // Rocks and boulders.
  rocks({ count = 40, area = 600 } = {}) {
    count = Math.min(count, 800);
    const geo = new THREE.IcosahedronGeometry(1, 2);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(p, i);
      v.multiplyScalar(1 + (Math.sin(v.x * 5.3) * Math.cos(v.z * 4.1) + Math.sin(v.y * 6.7)) * 0.12);
      p.setXYZ(i, v.x, v.y * 0.7, v.z);
    }
    geo.computeVertexNormals();
    const rocks = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ map: noiseTexture('#5a5752', '#8f8a82', { seed: 9 }), roughness: 0.92 }), count);
    const m = new THREE.Matrix4();
    const mine = [];
    for (let i = 0; i < count; i++) {
      const at = this.spot(area);
      const s = rand(0.5, 2.6);
      m.compose(new THREE.Vector3(at.x, s * 0.25, at.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rand(0, 3), rand(0, 3), rand(0, 3))), new THREE.Vector3(s, s, s));
      rocks.setMatrixAt(i, m);
      mine.push({ x: at.x, z: at.z, r: s * 0.9, h: s });
    }
    this.obstacles.push(...mine);
    this.made.rocks.push(...mine);
    rocks.userData.obstacles = mine;
    rocks.castShadow = rocks.receiveShadow = true;
    this.scene.add(rocks);
    return rocks;
  }

  // Buildings with windows (lit at night), in rows along the road when there is one.
  buildings({ count = 40, area = 700, height = [12, 70] } = {}) {
    count = Math.min(count, 400);
    const group = new THREE.Group();
    const walls = ['#8d8a84', '#6f7378', '#a0968a', '#5d6066', '#b3aca2'];
    const lit = this.look.night ? 0.45 : 0.08;
    const looks = walls.map((w) => windowsTexture(w, lit));
    const road = this.roads[0];
    const mine = [];
    for (let i = 0; i < count; i++) {
      const w = rand(12, 26), d = rand(12, 26), h = rand(height[0], height[1]);
      let p;
      if (road && i < count * 0.8) {
        const c = road.points[Math.floor(Math.random() * road.points.length)];
        const next = road.points[Math.min(road.points.length - 1, road.points.indexOf(c) + 1)] || c;
        const dir = new THREE.Vector3().subVectors(next, c).setY(0).normalize();
        const side = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar((Math.random() < 0.5 ? -1 : 1) * (road.width / 2 + 8 + Math.max(w, d) / 2 + rand(0, 10)));
        p = c.clone().add(side);
        if (this.roadDistance(p) < road.width / 2 + Math.max(w, d) / 2 + 4) continue;
      } else {
        p = this.spot(area, 20);
      }
      const k = looks[i % looks.length];
      const map = k.map.clone();
      const emissiveMap = k.emissive.clone();
      for (const t of [map, emissiveMap]) {
        t.needsUpdate = true;
        t.repeat.set(Math.max(1, Math.round(w / 6)), Math.max(1, Math.round(h / 6)));
      }
      const mat = new THREE.MeshStandardMaterial({ map, emissiveMap, emissive: new THREE.Color(this.look.night ? '#ffd6a0' : '#000000'), emissiveIntensity: this.look.night ? 1.4 : 0, roughness: 0.7, metalness: 0.15 });
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      b.position.set(p.x, h / 2, p.z);
      b.rotation.y = Math.round(Math.random()) * Math.PI / 2;
      b.castShadow = b.receiveShadow = true;
      group.add(b);
      mine.push({ x: p.x, z: p.z, r: Math.max(w, d) * 0.6, h, obj: b });
    }
    this.obstacles.push(...mine);
    this.made.buildings.push(...mine);
    group.userData.obstacles = mine;
    this.scene.add(group);
    return group;
  }

  // Gold coins to collect: along the road when there is one, else around. Returns them.
  coins({ count = 20, area = 300, height = 1.2 } = {}) {
    const geo = new THREE.CylinderGeometry(0.55, 0.55, 0.12, 32);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ color: '#ffc53d', metalness: 1, roughness: 0.25, emissive: new THREE.Color('#6b4a00'), emissiveIntensity: 0.6 });
    const list = [];
    const road = this.roads[0];
    for (let i = 0; i < count; i++) {
      const c = new THREE.Mesh(geo, mat);
      if (road) {
        const q = road.points[Math.floor(((i + 1) / (count + 1)) * (road.points.length - 1))];
        c.position.set(q.x + rand(-road.width / 3, road.width / 3), height, q.z);
      } else {
        const p = this.spot(area, 0);
        c.position.set(p.x, height, p.z);
      }
      c.castShadow = true;
      this.scene.add(c);
      this.spinners.push(c);
      list.push(c);
    }
    this.made.coins.push(...list);
    return list;
  }
  // Rings to fly or drive through, in a line ahead. Returns them.
  rings({ count = 15, gap = 60, height = [8, 30], size = 6 } = {}) {
    const geo = new THREE.TorusGeometry(size, 0.4, 16, 48);
    const mat = new THREE.MeshStandardMaterial({ color: '#ffb02e', emissive: new THREE.Color('#ff7a00'), emissiveIntensity: 1.2, metalness: 0.6, roughness: 0.3 });
    const list = [];
    for (let i = 0; i < count; i++) {
      const r = new THREE.Mesh(geo, mat);
      r.position.set(rand(-25, 25), rand(height[0], height[1]), -(i + 1) * gap);
      r.userData.radius = size;
      r.castShadow = true;
      this.scene.add(r);
      list.push(r);
    }
    this.made.rings.push(...list);
    this.clearWay();
    return list;
  }

  // Checkpoints: glowing gates to drive through, along the road in order (or straight ahead,
  // with no road). A list, like coins: game.collect(car, gates, (gate) => { ... }).
  checkpoints({ count = 10, color = '#35d0ff' } = {}) {
    count = Math.max(1, Math.min(count, 60));
    const road = this.roads[0];
    const width = road?.width || 14;
    const glow = new THREE.MeshStandardMaterial({ color: colorOf(color), emissive: colorOf(color), emissiveIntensity: 1.4, roughness: 0.4 });
    const post = new THREE.MeshStandardMaterial({ color: '#d8d8d8', metalness: 0.8, roughness: 0.3 });
    // Where along the road: points at even steps of its length (a loop's last one near the start).
    const along = (k) => {
      if (!road) return { at: new THREE.Vector3(Math.sin(k * 1.7) * 6, 0, -(k + 1) * 90), dir: new THREE.Vector3(0, 0, -1) };
      const pts = road.points;
      const steps = [0];
      for (let i = 1; i < pts.length; i++) steps.push(steps[i - 1] + pts[i].distanceTo(pts[i - 1]));
      const want = ((k + 1) / (count + 1)) * steps.at(-1);
      let i = steps.findIndex((d) => d >= want);
      i = Math.max(1, i < 0 ? pts.length - 1 : i);
      const t = (want - steps[i - 1]) / Math.max(0.001, steps[i] - steps[i - 1]);
      return { at: pts[i - 1].clone().lerp(pts[i], t).setY(0), dir: pts[i].clone().sub(pts[i - 1]).setY(0).normalize() };
    };
    const list = [];
    for (let k = 0; k < count; k++) {
      const { at, dir } = along(k);
      const gate = new THREE.Group();
      const half = width / 2 + 1;
      for (const x of [-half, half]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 6, 12), post);
        p.position.set(x, 3, 0);
        p.castShadow = true;
        gate.add(p);
      }
      const banner = new THREE.Mesh(new THREE.BoxGeometry(half * 2 + 0.6, 1.1, 0.3), glow);
      banner.position.y = 6;
      banner.castShadow = true;
      gate.add(banner);
      gate.position.copy(at);
      gate.rotation.y = Math.atan2(-dir.x, -dir.z);
      gate.userData.radius = width / 2 + 2;
      this.scene.add(gate);
      list.push(gate);
    }
    this.made.checkpoints.push(...list);
    return list;
  }

  // ---------- Mountains ----------
  // Big mountains far away all round, in the haze: rock with snow on top (red rock in a desert,
  // all snow on snow), or green hills with hills: true. Cars and people stop at their feet, and
  // a plane that touches one crashes. They keep out of the way of roads and rings.
  mountains({ count = 16, distance = [550, 1100], height = null, hills = false, snow = null } = {}) {
    for (const m of [...this.made.mountains]) this.dropMountain(m);
    count = Math.max(0, Math.min(count, 40));
    height ||= hills ? [35, 110] : [150, 380];
    const ground = this.opts.ground;
    const looks = hills ? { low: '#3f6b24', high: '#6f9a43', snow: false }
      : ground === 'sand' ? { low: '#b5784a', high: '#94532f', snow: false }
      : ground === 'snow' ? { low: '#7a7e85', high: '#6a6d73', snow: 0.25 }
      : { low: ground === 'grass' ? '#556a3c' : '#6b6760', high: '#8a847b', snow: 0.6 };
    if (snow === false) looks.snow = false;
    else if (snow === true && !looks.snow) looks.snow = 0.6;
    const low = colorOf(looks.low), high = colorOf(looks.high), white = colorOf('#f3f6f9');
    // Rock grain, the same light-and-dark noise as the ground's, over the colors below.
    const grain = noiseTexture('#a9a9a9', '#ffffff', { seed: 11, grids: [8, 16, 32, 64] });
    grain.repeat.set(6, 6);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: grain, roughness: 0.95, metalness: 0 });
    // Soft noise from a few waves at odd angles (no stripes).
    const soft = (x, z, k) => (Math.sin(x * 0.021 + z * 0.013 + k) + Math.sin(x * -0.017 + z * 0.029 + 2 * k) + Math.sin(x * 0.047 - z * 0.039 + 3 * k)) / 3;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rand(-0.12, 0.12);
      const d = rand(distance[0], distance[1]);
      // Its foot never comes near the start: no wider than about half its distance.
      const r = Math.min(rand(height[0], height[1]) * rand(1.8, 2.6), d * 0.55);
      const m = { x: Math.cos(a) * d, z: Math.sin(a) * d, h: Math.min(rand(height[0], height[1]), r / 1.7), r, s: Array.from({ length: 6 }, () => rand(0, 6.28)) };
      if (!this.outOfTheWay(m)) continue;
      const n = 72, span = 1.3;
      const geo = new THREE.PlaneGeometry(m.r * span * 2, m.r * span * 2, n, n);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position;
      for (let k = 0; k < pos.count; k++) {
        const y = mountainHeight(m, pos.getX(k) + m.x, pos.getZ(k) + m.z);
        pos.setY(k, y > 0 ? y : -4); // the flat part round it stays under the ground
      }
      geo.computeVertexNormals();
      const normal = geo.attributes.normal;
      const colors = new Float32Array(pos.count * 3);
      const c = new THREE.Color();
      for (let k = 0; k < pos.count; k++) {
        const x = pos.getX(k), z = pos.getZ(k);
        const t = Math.max(0, pos.getY(k)) / m.h;
        const flat = normal.getY(k); // 1 on flat land, less on steep rock
        const wobble = 0.08 * soft(x, z, m.s[5]);
        // Low and gentle: the low color (grass or sand); high or steep: bare rock.
        c.copy(low).lerp(high, Math.min(1, Math.max(0, t * 1.5 + (0.85 - flat) * 1.5 + wobble)));
        // Snow where it's high and not too steep to hold it.
        if (looks.snow !== false) {
          const cover = (t - looks.snow - wobble) * 6 + (flat - 0.6) * 2.5;
          if (cover > 0) c.lerp(white, Math.min(1, cover));
        }
        const shade = 0.9 + 0.08 * soft(x * 2.3, z * 2.3, m.s[4]);
        colors.set([c.r * shade, c.g * shade, c.b * shade], k * 3);
      }
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(m.x, 0, m.z);
      mesh.userData.mountain = m;
      this.scene.add(mesh);
      m.mesh = mesh;
      this.made.mountains.push(m);
    }
    return this.made.mountains.map((m) => m.mesh);
  }
  // Is a mountain on a road, or in the way of rings to fly through?
  inTheWay(m) {
    const reach = m.r * 1.3;
    if (this.roads.length && this.roadDistance(m) < reach + (this.roads[0].width || 14)) return true;
    return this.made.rings.some((r) => Math.hypot(r.position.x - m.x, r.position.z - m.z) < reach + 20);
  }
  // Out of the way of roads and rings, farther off if need be; false if it can't be.
  outOfTheWay(m) {
    const x = m.x, z = m.z;
    for (const k of [1, 1.6, 2.3]) {
      m.x = x * k; m.z = z * k;
      if (!this.inTheWay(m)) { m.mesh?.position.set(m.x, 0, m.z); return true; }
    }
    return false;
  }
  clearWay() { for (const m of [...this.made.mountains]) if (this.inTheWay(m) && !this.outOfTheWay(m)) this.dropMountain(m); }
  dropMountain(m) {
    this.scene.remove(m.mesh);
    m.mesh.geometry.dispose();
    this.made.mountains.splice(this.made.mountains.indexOf(m), 1);
  }
  // How high the land is at x, z: 0, or a mountain's slope.
  heightAt(x, z) {
    let best = 0;
    for (const m of this.made.mountains) {
      if (Math.abs(x - m.x) < m.r * 1.3 && Math.abs(z - m.z) < m.r * 1.3) best = Math.max(best, mountainHeight(m, x, z));
    }
    return best;
  }

  // ---------- A car ----------
  // A car with shiny paint, glass, chrome wheels and lights. kind: 'sports' (low, with a wing),
  // 'suv' or 'police'. It faces -z.
  car({ color = '#c81d25', at = [0, 0, 0], kind = 'sports' } = {}) {
    const car = new THREE.Group();
    const tall = kind === 'suv';
    const paint = new THREE.MeshPhysicalMaterial({ color: colorOf(kind === 'police' ? '#f4f4f4' : color), metalness: 0.7, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.04 });
    const glass = new THREE.MeshPhysicalMaterial({ color: '#0d1420', metalness: 0.9, roughness: 0.05, clearcoat: 1 });
    const black = new THREE.MeshStandardMaterial({ color: '#111111', roughness: 0.6, metalness: 0.3 });
    const chrome = new THREE.MeshStandardMaterial({ color: '#d8d8d8', metalness: 1, roughness: 0.18 });
    const rubber = new THREE.MeshStandardMaterial({ color: '#151515', roughness: 0.92 });
    const H = tall ? 0.95 : 0.62; // body height
    const lift = tall ? 0.55 : 0.32; // how high the body sits
    const body = new THREE.Mesh(new RoundedBoxGeometry(1.95, H, 4.5, 4, 0.22), paint);
    body.position.y = lift + H / 2;
    const cabin = new THREE.Mesh(new RoundedBoxGeometry(1.62, tall ? 0.8 : 0.58, tall ? 2.6 : 2.1, 4, 0.2), glass);
    cabin.position.set(0, lift + H + (tall ? 0.38 : 0.26), tall ? 0.2 : 0.25);
    const roof = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.08, tall ? 2.2 : 1.5, 2, 0.04), paint);
    roof.position.set(0, cabin.position.y + (tall ? 0.42 : 0.3), cabin.position.z + 0.05);
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.22, 0.05), black);
    grille.position.set(0, lift + 0.28, -2.26);
    car.add(body, cabin, roof, grille);
    for (const x of [-0.68, 0.68]) {
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.13, 0.06), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff6dd', emissiveIntensity: 2.5 }));
      head.position.set(x, lift + H * 0.62, -2.24);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.06), new THREE.MeshStandardMaterial({ color: '#6b0000', emissive: '#ff1a1a', emissiveIntensity: 1.6 }));
      tail.position.set(x, lift + H * 0.66, 2.24);
      const mirror = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.14, 0.12, 2, 0.04), paint);
      mirror.position.set(x * 1.52, lift + H + 0.12, -0.7);
      car.add(head, tail, mirror);
    }
    if (kind === 'sports') {
      const wing = new THREE.Mesh(new RoundedBoxGeometry(1.8, 0.06, 0.38, 2, 0.02), black);
      wing.position.set(0, lift + H + 0.32, 2.05);
      const legs = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.3, 0.08), black);
      legs.position.set(0, lift + H + 0.16, 2.05);
      car.add(wing, legs);
    }
    if (kind === 'police') {
      const bar = new THREE.Mesh(new RoundedBoxGeometry(1.1, 0.14, 0.3, 2, 0.05), new THREE.MeshStandardMaterial({ color: '#2233ff', emissive: '#3355ff', emissiveIntensity: 3 }));
      bar.position.set(0, roof.position.y + 0.1, roof.position.z);
      car.add(bar);
      car.userData.siren = bar;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.97, 0.18, 2.6), new THREE.MeshStandardMaterial({ color: '#10204a', metalness: 0.5, roughness: 0.35 }));
      stripe.position.set(0, lift + H * 0.5, 0.2);
      car.add(stripe);
    }
    // At night the headlights light the road ahead.
    if (this.look.night) {
      const beam = new THREE.SpotLight('#fff2d6', 2500, 140, 0.42, 0.55, 1.6);
      beam.position.set(0, lift + H * 0.6, -2.3);
      beam.target.position.set(0, 0, -30);
      car.add(beam, beam.target);
    }
    // Wheels: tyre, chrome rim and five spokes; the front two turn with the steering.
    const R = tall ? 0.46 : 0.36;
    car.userData.wheels = [];
    for (const [x, z, front] of [[-0.88, -1.42, true], [0.88, -1.42, true], [-0.88, 1.42, false], [0.88, 1.42, false]]) {
      const steer = new THREE.Group();
      steer.position.set(x, R, z);
      const spin = new THREE.Group();
      const tyre = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.3, 28), rubber);
      tyre.rotation.z = Math.PI / 2;
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.66, R * 0.66, 0.31, 20), chrome);
      rim.rotation.z = Math.PI / 2;
      spin.add(tyre, rim);
      for (let k = 0; k < 5; k++) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.33, R * 1.15, 0.06), black);
        spoke.rotation.x = (k / 5) * Math.PI;
        spoke.position.x = x < 0 ? -0.16 : 0.16;
        spin.add(spoke);
      }
      steer.add(spin);
      car.add(steer);
      car.userData.wheels.push({ steer, spin, front, R });
    }
    car.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    car.position.copy(at3(at));
    car.userData.radius = 2.3;
    car.userData.middle = 0.7; // how high its middle is
    this.scene.add(car);
    if (!this.target) this.target = car;
    return car;
  }

  // Drive a car with the arrows or WASD (and touch buttons): up to speed, steering that tightens
  // at speed, grip that lets go a little in hard turns (Space: handbrake, to drift), slower off the
  // road, and bumps into trees, rocks, buildings and boxes. top: top speed in km/h.
  // drive, walk and fly control the thing they're given (or a new car, person or plane), and return it.
  // A game has one player: the first thing given to one of them. Later calls are left out (a
  // second player would move with the same keys, and the camera would follow it instead).
  takes(thing, how) {
    if (!this.controlled) { this.controlled = thing; return true; }
    console.warn(`Amboola's 3D kit: game.${how}() was left out, because the keys already control the player (the first thing given to drive, walk or fly).`);
    return false;
  }
  drive(car, { top = 220, accel = 9, grip = 7 } = {}) {
    if (!car?.isObject3D) car = this.car();
    if (!this.takes(car, 'drive')) return car;
    const d = { speed: 0, steer: 0, heading: car.rotation.y, vel: new THREE.Vector3(), crashed: 0 };
    car.userData.drive = d;
    const max = top / 3.6;
    this.target = car;
    this.movers.push((dt) => {
      const gas = this.key('up') ? 1 : 0;
      const brake = this.key('down') ? 1 : 0;
      const turn = (this.key('left') ? 1 : 0) - (this.key('right') ? 1 : 0);
      const off = this.roads.length && !this.onRoad(car.position);
      const limit = off ? max * 0.45 : max;
      const fwd = new THREE.Vector3(-Math.sin(d.heading), 0, -Math.cos(d.heading));
      let along = d.vel.dot(fwd);
      const side = d.vel.clone().sub(fwd.clone().multiplyScalar(along));
      along += gas * accel * (1 - Math.max(0, along) / limit) * dt * 2.2;
      if (brake) along -= (along > 0 ? 28 : 7) * dt;
      along -= along * (off ? 0.9 : 0.12) * dt;
      along = Math.max(-12, along);
      // Steering: the bicycle model (2.7 m between the axles), less lock at speed.
      const lock = 0.55 / (1 + Math.abs(along) / 22);
      d.steer += (turn * lock - d.steer) * Math.min(1, dt * 8);
      d.heading += (along / 2.7) * Math.tan(d.steer) * dt;
      const hand = this.key('jump');
      const g = hand ? grip * 0.18 : grip * (1 - Math.min(0.6, Math.abs(along) / max * 0.5));
      side.multiplyScalar(Math.exp(-g * dt));
      const nf = new THREE.Vector3(-Math.sin(d.heading), 0, -Math.cos(d.heading));
      d.vel.copy(nf.multiplyScalar(along)).add(side);
      const was = car.position.clone();
      car.position.addScaledVector(d.vel, dt);
      // Bumps: a mountain's foot (it can still drive off a slope it was put on), then trees,
      // rocks, buildings and boxes.
      const up = this.made.mountains.length ? this.heightAt(car.position.x, car.position.z) : 0;
      if (up > 1.5 && up > this.heightAt(was.x, was.z)) {
        car.position.x = was.x;
        car.position.z = was.z;
        if (d.vel.length() > 6 && this.time - d.crashed > 0.6) {
          d.crashed = this.time;
          this.burst(car.position.clone().setY(0.8), '#ffd38a');
          for (const fn of this.crashes || []) fn(d.vel.length() * 3.6);
        }
        d.vel.multiplyScalar(-0.25);
      }
      for (const o of this.obstacles) {
        const dx = car.position.x - o.x, dz = car.position.z - o.z;
        const dist = Math.hypot(dx, dz);
        if (dist < o.r + 1.4 && dist > 0.0001) {
          const push = (o.r + 1.4 - dist) / dist;
          car.position.x += dx * push;
          car.position.z += dz * push;
          if (d.vel.length() > 6 && this.time - d.crashed > 0.6) {
            d.crashed = this.time;
            this.burst(car.position.clone().setY(0.8), '#ffd38a');
            for (const fn of this.crashes || []) fn(d.vel.length() * 3.6);
          }
          d.vel.multiplyScalar(-0.25);
        }
      }
      d.speed = d.vel.length() * Math.sign(along || 1);
      car.rotation.y = d.heading;
      // The body leans in turns and dips when braking; the wheels roll and turn.
      const body = car.children[0];
      body.rotation.z = THREE.MathUtils.lerp(body.rotation.z, -d.steer * Math.min(1, Math.abs(along) / 30) * 0.12, 0.1);
      body.rotation.x = THREE.MathUtils.lerp(body.rotation.x, (brake ? -0.03 : 0) + gas * 0.015, 0.1);
      for (const w of car.userData.wheels || []) {
        w.spin.rotation.x -= (along * dt) / w.R;
        if (w.front) w.steer.rotation.y = d.steer;
      }
      if (car.userData.siren) car.userData.siren.material.emissive.set(Math.floor(this.time * 4) % 2 ? '#ff2222' : '#2244ff');
      this.setText('br', `${Math.round(Math.abs(along) * 3.6)} km/h`);
      this.engine?.frequency.setTargetAtTime(38 + Math.abs(along) * 2.6, this.audio.currentTime, 0.05);
    });
    return car;
  }
  // fn(speed in km/h) when the car bumps into something.
  onCrash(fn) { (this.crashes ||= []).push(fn); }

  // ---------- A person ----------
  // A person with arms and legs that swing as they walk. Walk with walk().
  player({ color = '#2b6cd4', skin = '#e0ac82', at = [0, 0, 0] } = {}) {
    const p = new THREE.Group();
    const cloth = new THREE.MeshStandardMaterial({ color: colorOf(color), roughness: 0.8 });
    const pants = new THREE.MeshStandardMaterial({ color: '#2a2e36', roughness: 0.85 });
    const skinM = new THREE.MeshStandardMaterial({ color: colorOf(skin), roughness: 0.6 });
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.5, 6, 14), cloth);
    torso.position.y = 1.18;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 16), skinM);
    head.position.y = 1.72;
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.21, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#2b1d14', roughness: 0.9 }));
    hair.position.y = 1.74;
    p.add(torso, head, hair);
    const limb = (mat, len, r, x, y) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, y, 0);
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 10), mat);
      m.position.y = -len / 2 - r;
      pivot.add(m);
      p.add(pivot);
      return pivot;
    };
    p.userData.limbs = [limb(cloth, 0.42, 0.08, -0.38, 1.42), limb(cloth, 0.42, 0.08, 0.38, 1.42), limb(pants, 0.56, 0.11, -0.14, 0.84), limb(pants, 0.56, 0.11, 0.14, 0.84)];
    p.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    p.position.copy(at3(at));
    p.userData.radius = 0.6;
    p.userData.middle = 1;
    this.scene.add(p);
    if (!this.target) this.target = p;
    return p;
  }
  // Walk and run (Shift) with the arrows or WASD: left and right turn, up and down go; Space
  // jumps. It stands on boxes (platforms) and falls off their edges; onFall runs below fallY.
  walk(person, { speed = 5, jump = 7.5, fallY = -20, onFall = null } = {}) {
    if (!person?.isObject3D) person = this.player();
    if (!this.takes(person, 'walk')) return person;
    const w = { vy: 0, onGround: true, heading: person.rotation.y, phase: 0 };
    person.userData.walk = w;
    this.target = person;
    this.movers.push((dt) => {
      const turn = (this.key('left') ? 1 : 0) - (this.key('right') ? 1 : 0);
      const go = (this.key('up') ? 1 : 0) - (this.key('down') ? 0.6 : 0);
      w.heading += turn * 2.6 * dt;
      const v = speed * (this.key('boost') ? 1.8 : 1) * go;
      const fwd = new THREE.Vector3(-Math.sin(w.heading), 0, -Math.cos(w.heading));
      const next = person.position.clone().addScaledVector(fwd, v * dt);
      // Walls: a box's sides stop a person below its top.
      const feet = person.position.y;
      const blocked = this.solids.some((b) => {
        const bb = new THREE.Box3().setFromObject(b);
        return next.x > bb.min.x - 0.3 && next.x < bb.max.x + 0.3 && next.z > bb.min.z - 0.3 && next.z < bb.max.z + 0.3 && feet < bb.max.y - 0.35 && feet + 1.7 > bb.min.y;
      });
      const rise = this.made.mountains.length ? this.heightAt(next.x, next.z) : 0;
      const steep = rise > 1 && rise > this.heightAt(person.position.x, person.position.z);
      if (!blocked && !steep) person.position.x = next.x, person.position.z = next.z;
      if (this.key('jump') && w.onGround) { w.vy = jump; w.onGround = false; this.beep(520, 0.08); }
      w.vy -= 20 * dt;
      person.position.y += w.vy * dt;
      // What's under the feet: the ground, or the top of a box.
      let floor = 0;
      for (const b of this.solids) {
        const bb = new THREE.Box3().setFromObject(b);
        if (person.position.x > bb.min.x - 0.25 && person.position.x < bb.max.x + 0.25 && person.position.z > bb.min.z - 0.25 && person.position.z < bb.max.z + 0.25 && feet >= bb.max.y - 0.35) floor = Math.max(floor, bb.max.y);
      }
      const holes = this.opts.ground === 'none';
      if (holes) floor = floor || -Infinity;
      if (person.position.y <= floor && w.vy <= 0) { person.position.y = floor; w.vy = 0; w.onGround = true; } else if (person.position.y > floor + 0.05) w.onGround = false;
      if (person.position.y < fallY) { onFall ? onFall() : this.over('You fell!'); }
      person.rotation.y = w.heading;
      w.phase += Math.abs(v) * dt * 2.2;
      const swing = w.onGround ? Math.sin(w.phase) * Math.min(1, Math.abs(v) / speed) * 0.7 : 0.5;
      const [la, ra, ll, rl] = person.userData.limbs || [];
      if (rl) { la.rotation.x = swing; ra.rotation.x = -swing; ll.rotation.x = -swing; rl.rotation.x = swing; }
    });
    return person;
  }

  // ---------- A plane ----------
  plane({ color = '#e8e8e8', at = [0, 20, 0] } = {}) {
    const p = new THREE.Group();
    const paint = new THREE.MeshPhysicalMaterial({ color: colorOf(color), metalness: 0.6, roughness: 0.3, clearcoat: 1 });
    const trim = new THREE.MeshStandardMaterial({ color: '#c81d25', metalness: 0.4, roughness: 0.4 });
    const glass = new THREE.MeshPhysicalMaterial({ color: '#0d1420', metalness: 0.9, roughness: 0.05 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 5, 8, 18), paint);
    body.rotation.x = Math.PI / 2;
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), glass);
    canopy.scale.set(0.9, 0.8, 1.8);
    canopy.position.set(0, 0.35, -1.2);
    const wing = new THREE.Mesh(new RoundedBoxGeometry(9, 0.14, 1.5, 2, 0.06), paint);
    wing.position.set(0, -0.1, -0.3);
    const tips = new THREE.Mesh(new THREE.BoxGeometry(9.05, 0.15, 0.4), trim);
    tips.position.set(0, -0.1, 0.2);
    const tail = new THREE.Mesh(new RoundedBoxGeometry(3.2, 0.1, 0.9, 2, 0.04), paint);
    tail.position.set(0, 0.1, 2.7);
    const fin = new THREE.Mesh(new RoundedBoxGeometry(0.1, 1.3, 1, 2, 0.04), trim);
    fin.position.set(0, 0.75, 2.75);
    const prop = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 0.05), new THREE.MeshStandardMaterial({ color: '#222', roughness: 0.5 }));
    prop.position.z = -3.15;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.5, 16), trim);
    nose.rotation.x = -Math.PI / 2;
    nose.position.z = -3.15;
    p.add(body, canopy, wing, tips, tail, fin, prop, nose);
    p.userData.prop = prop;
    p.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    p.position.copy(at3(at, 20));
    p.userData.radius = 3;
    this.scene.add(p);
    if (!this.target) this.target = p;
    return p;
  }
  // Fly a plane: always forward; up and down pitch, left and right bank and turn; Shift goes
  // faster. speed: km/h, like drive's top. Touching the ground or a mountain runs onCrash (or
  // ends the game).
  fly(plane, { speed = 160, onCrash = null } = {}) {
    speed = Math.max(40, Math.min(+speed || 160, 1200)) / 3.6;
    if (!plane?.isObject3D) plane = this.plane();
    if (!this.takes(plane, 'fly')) return plane;
    const f = { pitch: 0, roll: 0, yaw: plane.rotation.y, speed };
    plane.userData.fly = f;
    this.target = plane;
    plane.rotation.order = 'YXZ';
    this.movers.push((dt) => {
      const turn = (this.key('left') ? 1 : 0) - (this.key('right') ? 1 : 0);
      const climb = (this.key('up') ? 1 : 0) - (this.key('down') ? 1 : 0);
      f.roll += (turn * 0.7 - f.roll) * Math.min(1, dt * 3);
      f.pitch += (climb * 0.45 - f.pitch) * Math.min(1, dt * 2.5);
      f.yaw += f.roll * 0.9 * dt;
      f.speed += ((this.key('boost') ? speed * 1.6 : speed) - f.speed) * dt;
      const dir = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(f.pitch, f.yaw, 0, 'YXZ'));
      plane.position.addScaledVector(dir, f.speed * dt);
      plane.rotation.set(f.pitch, f.yaw, f.roll);
      if (plane.userData.prop) plane.userData.prop.rotation.z += dt * 40;
      this.setText('br', `${Math.round(f.speed * 3.6)} km/h · ${Math.round(plane.position.y)} m`);
      this.engine?.frequency.setTargetAtTime(60 + f.speed, this.audio.currentTime, 0.1);
      const floor = this.made.mountains.length ? this.heightAt(plane.position.x, plane.position.z) : 0;
      if (plane.position.y < floor + 1) {
        plane.position.y = floor + 1;
        this.burst(plane.position.clone(), '#ff8a3d');
        onCrash ? onCrash() : this.over('You crashed!');
      }
    });
    return plane;
  }

  // ---------- Camera ----------
  // A camera behind and above what's played, looking ahead, that catches up smoothly; it
  // widens a little at speed.
  follow(obj, { distance = null, height = null } = {}) {
    this.target = obj;
    this.followOpts = { distance, height };
  }
  updateCamera(dt) {
    const t = this.target;
    if (!t) return;
    const person = Boolean(t.userData.walk);
    const plane = Boolean(t.userData.fly);
    const dist = this.followOpts?.distance ?? (person ? 5.5 : plane ? 14 : 8.5);
    const up = this.followOpts?.height ?? (person ? 2.6 : plane ? 4 : 3.1);
    const yaw = t.userData.drive?.heading ?? t.userData.walk?.heading ?? t.userData.fly?.yaw ?? t.rotation.y;
    const back = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)).multiplyScalar(dist);
    const want = t.position.clone().add(back).add(new THREE.Vector3(0, up, 0));
    if (this.state !== 'playing') {
      // Before it starts: a slow turn around the scene.
      const a = this.time * 0.15;
      want.copy(t.position).add(new THREE.Vector3(Math.sin(a) * dist * 1.3, up * 1.4, Math.cos(a) * dist * 1.3));
    }
    const k = 1 - Math.exp(-dt * (this.state === 'playing' ? 6 : 2));
    this.camera.position.lerp(want, this.camStarted ? k : 1);
    this.camStarted = true;
    if (this.camera.position.y < 0.6) this.camera.position.y = 0.6;
    const look = t.position.clone().add(new THREE.Vector3(0, person ? 1.4 : 1, 0)).addScaledVector(new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)), person ? 2 : 4);
    this.camera.lookAt(look);
    const fast = Math.abs(t.userData.drive?.speed || t.userData.fly?.speed || 0);
    const fov = this.baseFov + Math.min(14, fast * 0.18);
    if (Math.abs(this.camera.fov - fov) > 0.05) {
      this.camera.fov += (fov - this.camera.fov) * k;
      this.camera.updateProjectionMatrix();
    }
  }

  // ---------- Rules: touching, collecting, sparks, sound ----------
  // true when two things touch (their sizes come from userData.radius or their bounds).
  // Whether a touches b. Each may be a thing, a point ({ x, y, z }), a list of things, what
  // game.trees(), game.rocks() or game.buildings() made, or those themselves: hits(car, game.rocks).
  // With a function instead of extra, fn(thing) runs each time a starts touching b:
  // game.hits(car, game.rocks, () => game.over('You crashed!')).
  hits(a, b, extra = 0) {
    if (typeof extra === 'function') {
      const fn = extra;
      let was = null;
      this.onUpdate(() => {
        const now = this.touching(a, b, 0);
        if (now && now !== was) fn(now);
        was = now;
      });
      return false;
    }
    return Boolean(this.touching(a, b, +extra || 0));
  }
  // The many things x stands for, or [x].
  listOf(x) {
    if (typeof x === 'function') {
      const kind = Object.keys(this.made).find((k) => this[k] === x || (k === 'boxes' && this.box === x));
      return kind ? this.made[kind] : [];
    }
    if (Array.isArray(x)) return x;
    if (x?.userData?.obstacles) return x.userData.obstacles;
    return x ? [x] : [];
  }
  // What of b that a touches (or null).
  touching(a, b, extra = 0) {
    if (!a || !b) return null;
    const as = this.listOf(a);
    if (as.length !== 1 || as[0] !== a) {
      for (const x of as) { const t = this.touching(x, b, extra); if (t) return t; }
      return null;
    }
    const bs = this.listOf(b);
    if (bs.length !== 1 || bs[0] !== b) {
      for (const x of bs) { const t = this.touching(a, x, extra); if (t) return t; }
      return null;
    }
    if (a.visible === false || b.visible === false || b.userData?.taken) return null;
    const thing = (o) => o.isObject3D === true;
    const r = (o) => !thing(o) ? 0.5 : o.userData.radius ?? (o.userData.radius = new THREE.Box3().setFromObject(o).getBoundingSphere(new THREE.Sphere()).radius || 1);
    const at = (o, out) => {
      if (thing(o)) { o.getWorldPosition(out).y += o.userData.middle || 0; return out; }
      const p = o.position ?? o;
      return out.set(+p.x || 0, +p.y || 0, +p.z || 0);
    };
    const pa = at(a, new THREE.Vector3());
    const hill = b.userData?.mountain || (Array.isArray(b.s) ? b : null);
    if (hill) { // a mountain: under its slope
      const feet = pa.y - (thing(a) ? a.userData.middle || 0 : 0);
      return mountainHeight(hill, pa.x, pa.z) > feet - 0.5 - extra ? b : null;
    }
    if (!thing(b) && typeof b.r === 'number') { // a tree, rock, building or box: { x, z, r, h }
      const feet = pa.y - (thing(a) ? a.userData.middle || 0 : 0);
      const near = Math.hypot(pa.x - b.x, pa.z - b.z) < b.r + Math.max(0.8, r(a) * 0.7) + extra;
      return near && (b.h === undefined || feet < b.h) ? b : null;
    }
    return pa.distanceTo(at(b, new THREE.Vector3())) < r(a) + r(b) * 0.6 + extra ? b : null;
  }
  // When who touches one of things: it disappears with a sparkle, and fn(thing) runs.
  // things may be a list, one thing, or game.coins or game.rings: all of them.
  collect(who, things, fn) {
    this.onUpdate(() => {
      for (const t of [...this.listOf(things)]) {
        if (t.isObject3D && t.visible !== false && !t.userData.taken && this.hits(who, t)) {
          t.userData.taken = true;
          t.visible = false;
          this.burst(t.position.clone(), '#ffd54a');
          this.beep(880, 0.1);
          fn?.(t);
        }
      }
    });
  }
  // A burst of sparks at a point (a crash, a coin).
  burst(at, color = '#ffd54a', count = 40) {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const vel = [];
    for (let i = 0; i < count; i++) {
      pos.set([at.x, at.y, at.z], i * 3);
      vel.push(new THREE.Vector3(rand(-1, 1), rand(0.3, 1.5), rand(-1, 1)).multiplyScalar(rand(3, 9)));
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: colorOf(color), size: 0.25, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.scene.add(pts);
    this.bursts.push({ pts, vel, life: 1 });
  }
  startSound() {
    try {
      this.audio = new (window.AudioContext || window.webkitAudioContext)();
      const o = this.audio.createOscillator();
      const f = this.audio.createBiquadFilter();
      const g = this.audio.createGain();
      o.type = 'sawtooth';
      o.frequency.value = 40;
      f.type = 'lowpass';
      f.frequency.value = 500;
      g.gain.value = this.movers.length && (this.target?.userData.drive || this.target?.userData.fly) ? 0.05 : 0;
      o.connect(f).connect(g).connect(this.audio.destination);
      o.start();
      this.engine = o.frequency ? o : null;
      this.engineGain = g;
    } catch { this.audio = null; }
  }
  stopSound() { try { this.engineGain?.gain.setTargetAtTime(0, this.audio.currentTime, 0.1); } catch { /* no sound */ } }
  beep(freq = 660, seconds = 0.12) {
    if (!this.audio) return;
    try {
      const o = this.audio.createOscillator();
      const g = this.audio.createGain();
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.08, this.audio.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, this.audio.currentTime + seconds);
      o.connect(g).connect(this.audio.destination);
      o.start();
      o.stop(this.audio.currentTime + seconds);
    } catch { /* no sound */ }
  }

  // ---------- Each frame ----------
  frame() {
    const dt = Math.min(0.05, this.clock.getDelta());
    this.time += dt;
    if (this.state === 'playing') {
      for (const m of this.movers) m(dt);
      for (const fn of this.updates) {
        try { fn(dt, this.time); } catch (e) { this.updates.length = 0; throw e; }
      }
    }
    for (const s of this.spinners) s.rotation.y += dt * 2;
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.life -= dt;
      const p = b.pts.geometry.attributes.position;
      for (let k = 0; k < b.vel.length; k++) {
        b.vel[k].y -= 9.8 * dt;
        p.setXYZ(k, p.getX(k) + b.vel[k].x * dt, Math.max(0.05, p.getY(k) + b.vel[k].y * dt), p.getZ(k) + b.vel[k].z * dt);
      }
      p.needsUpdate = true;
      b.pts.material.opacity = Math.max(0, b.life);
      if (b.life <= 0) {
        this.scene.remove(b.pts);
        b.pts.geometry.dispose();
        this.bursts.splice(i, 1);
      }
    }
    this.updateCamera(dt);
    // The sun's shadows follow what's played.
    const c = this.target ? this.target.position : this.camera.position;
    this.sun.target.position.copy(c);
    this.sun.position.copy(c).addScaledVector(this.toLight, 150);
    if (this.composer) this.composer.render(); else this.renderer.render(this.scene, this.camera);
  }
}
