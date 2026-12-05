// ISLA FUEGO: boot, the main loop and the debug handle (window.isla).
import * as THREE from 'three';
import { World } from './world.js';
import { Input } from './input.js';
import { Game } from './game.js';
import { clamp, $, R } from './util.js';

const params = new URLSearchParams(location.search);
export const TEST = params.has('test');

const QUALITY = {
  low: { name: 'Low', pixelRatio: 1, antialias: false, shadows: false, shadowSize: 1024, shadowRange: 60, treeShadows: false, vegRange: 0.55, vegDensity: 0.5, fogNear: 500, fogFar: 4200, terrainStride: 2, bloom: false, maxDinos: 40 },
  medium: { name: 'Medium', pixelRatio: 1.5, antialias: true, shadows: true, shadowSize: 1024, shadowRange: 70, treeShadows: false, vegRange: 0.8, vegDensity: 0.8, fogNear: 700, fogFar: 6000, terrainStride: 1, bloom: false, maxDinos: 70 },
  high: { name: 'High', pixelRatio: 2, antialias: true, shadows: true, shadowSize: 2048, shadowRange: 90, treeShadows: true, vegRange: 1.1, vegDensity: 1, fogNear: 900, fogFar: 8000, terrainStride: 1, bloom: false, maxDinos: 100 },
};
export function pickQuality(saved) {
  const q = params.get('q') || saved;
  if (QUALITY[q]) return q;
  const mobile = matchMedia('(pointer: coarse)').matches;
  return mobile ? 'low' : 'medium';
}

const LOAD_JOKES = [
  'Counting the dinosaurs… 1, 2, 3, lots.', 'Teaching the Rex to use a napkin…', 'Polishing the volcano…', 'Untangling the electric fence…',
  'Reminding FUEGO-9000 that 2 + 2 is not "dinosaur"…', 'Inflating the tour car tyres…', 'Hiding the golden eggs…', 'Asking the Longneck to duck…',
];

export async function boot() {
  const settings = loadSettings();
  const qName = pickQuality(settings.quality);
  const quality = { ...QUALITY[qName], key: qName };
  const canvas = $('#gl');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: quality.antialias, powerPreference: 'high-performance', preserveDrawingBuffer: TEST });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality.pixelRatio));
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = !!quality.shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.3, 32000);
  const input = new Input(canvas);
  const ctx = { renderer, scene, camera, quality, settings, params, TEST, input, QUALITY };
  addEventListener('resize', () => {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  });

  const fill = $('#load-fill'), step = $('#load-step');
  $('#load-joke').textContent = LOAD_JOKES[Math.floor(Math.random() * LOAD_JOKES.length)];
  const progress = (msg, f) => { step.textContent = msg; fill.style.width = Math.round(f * 100) + '%'; };

  const world = new World(ctx);
  ctx.world = world;
  await world.load(progress);
  const game = new Game(ctx);
  ctx.game = game;
  await game.load(progress);
  progress('Waking up the dinosaurs…', 0.9);

  // title camera: a slow orbit around the island
  game.orbit = { a: 0.9, r: 2600, h: 900 };
  world.updateVegetation(camera, true);

  progress('Ready', 1);
  $('#loading').classList.add('fade');
  setTimeout(() => $('#loading').classList.add('hidden'), 700);
  showTitle(game);

  let last = performance.now();
  game.paused = TEST;
  const frame = (dt) => {
    input.update(dt);
    if (game.state === 'title') {
      const o = game.orbit; o.a += dt * 0.02;
      camera.position.set(Math.cos(o.a) * o.r, o.h, Math.sin(o.a) * o.r);
      camera.lookAt(-200, 120, -150);
    }
    const gdt = dt * (game.glitch?.timeScale || 1);
    game.update(gdt);
    world.update(gdt, camera);
    world.followShadow(game.state === 'play' ? game.player.p : camera.position);
  };
  const render = () => renderer.render(scene, camera);
  const loop = (now) => {
    const dt = clamp((now - last) / 1000, 0, 0.1); last = now;
    if (!game.paused) { frame(dt); render(); }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);

  window.isla = {
    game, world, THREE, camera, scene, renderer, input,
    step(dt = 1 / 60, n = 1) { for (let i = 0; i < n; i++) frame(dt); },
    render() { frame(0); render(); return renderer.info.render; },
    look(px, py, pz, tx, ty, tz) { game.state = game.state === 'title' ? 'look' : game.state; game.cam.shot([px, py, pz], [px, py, pz], [tx, ty, tz], 1e9); camera.position.set(px, py, pz); camera.lookAt(tx, ty, tz); world.updateVegetation(camera, true); },
    unlook() { game.cam.cine = null; if (game.state === 'look') game.state = 'title'; },
    // tests: start playing at a spot without the tutorial
    play(where = 'dock') { $('#title').classList.add('hidden'); $('#hud').classList.remove('hidden'); game.progress.d.intro = true; game.begin(); game.spawnAt(where); },
    challenge(id) { $('#title').classList.add('hidden'); $('#hud').classList.remove('hidden'); game.challenges.start(id); },
    bot(b) { input.bot = b ? { tap: new Set(), hold: new Set(), ...b } : null; },
  };
}

function showTitle(game) {
  $('#title').classList.remove('hidden');
  $('#title-menu').addEventListener('click', e => {
    const b = e.target.closest('button[data-a]');
    if (!b) return;
    if (b.dataset.a === 'play' || b.dataset.a === 'free') {
      $('#title').classList.add('hidden');
      $('#hud').classList.remove('hidden');
      game.start(b.dataset.a);
    }
  });
}

function loadSettings() {
  try { return JSON.parse(localStorage.getItem('islafuego.settings') || '{}'); } catch (e) { return {}; }
}
