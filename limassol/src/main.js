// LIMASSOL HEAT — boot, input and the main loop.
import * as THREE from 'three';
import { G, loadPrefs, savePrefs, clamp } from './state.js';
import { buildWorld } from './world.js';
import { Player } from './player.js';
import { initVehicles, updateVehicles, spawnPolice } from './vehicles.js';
import { updatePeds, spawnPed } from './people.js';
import { shoot, updateCombat, updateFx, explode, registerPoliceSpawner } from './combat.js';
import { CHALLENGES, startChallenge, stopChallenge, updateChallenge, loadDone } from './missions.js';
import { initUI, updateHUD, showTitle, hideLoading, togglePause, setChallengeList, openModal, closeAll, refreshChallengeList } from './ui.js';
import { initAudio, play, setSound, updateAudio } from './audio.js';

const canvas = document.getElementById('gl');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 6500);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });

G.scene = scene;
G.camera = camera;
G.renderer = renderer;

renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
scene.add(camera);

loadPrefs();
loadDone();

G.world = buildWorld(scene);
G.player = new Player();
initVehicles();
registerPoliceSpawner(spawnPolice);

for (let i = 0; i < 12; i++) {
  const a = Math.random() * Math.PI * 2;
  const r = 18 + Math.random() * 60;
  spawnPed(G.player.pos.x + Math.cos(a) * r, G.player.pos.z + Math.sin(a) * r);
}

initUI({
  onPlay: playGame,
  onResume: () => pause(false),
  onTitle: goTitle,
  onQuitChallenge: () => {
    stopChallenge();
    pause(false);
  },
  onChallenge: (id) => {
    if (G.mode !== 'play') playGame();
    startChallenge(id);
    refreshChallengeList();
  },
  onQuality: applyQuality,
  onSound: (on) => { setSound(on); savePrefs(); },
  onShoot: () => shoot(),
  onAction: (k) => {
    if (k === 'F') G.player.actionF();
    else if (k === 'X') G.player.actionX();
  },
});
setChallengeList(CHALLENGES);

applyQuality();
initAudio();
hideLoading();
showTitle(true);
G.mode = 'title';
camera.position.set(300, 90, 1120);
camera.lookAt(420, 20, 700);

let titleT = 0;

// ---------------------------------------------------------------- input
function playGame() {
  initAudio();
  G.mode = 'play';
  G.paused = false;
  closeAll();
  showTitle(false);
  G.flags.banner = { title: 'LIMASSOL HEAT', sub: 'Molos Promenade · press F to steal a car', t: G.time };
  G.flags.toast = { text: 'WASD to move · click to lock the mouse · F to steal', t: G.time };
  canvas.focus();
  requestLock();
}

function pause(on) {
  if (G.mode !== 'play') return;
  G.paused = on;
  togglePause(on);
  if (on) document.exitPointerLock && document.exitPointerLock();
  else requestLock();
}

function goTitle() {
  stopChallenge(true);
  G.paused = false;
  G.mode = 'title';
  showTitle(true);
  document.exitPointerLock && document.exitPointerLock();
  savePrefs();
}

function requestLock() {
  if (G.touch) return;
  try {
    const p = canvas.requestPointerLock();
    if (p && typeof p.catch === 'function') p.catch(() => { /* the browser may refuse */ });
  } catch (e) { /* ignore */ }
}

canvas.addEventListener('click', () => {
  if (G.mode !== 'play' || G.paused) return;
  if (document.pointerLockElement !== canvas && !G.touch) { requestLock(); return; }
  shoot();
});

document.addEventListener('pointerlockchange', () => {
  G.locked = document.pointerLockElement === canvas;
});

document.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement === canvas) {
    G.mouse.dx += e.movementX;
    G.mouse.dy += e.movementY;
  }
});

window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(code)) e.preventDefault();
  if (G.keys[code]) return;
  G.keys[code] = true;

  if (G.mode === 'title') {
    if (code === 'Enter' || code === 'Space') playGame();
    return;
  }
  if (code === 'Escape') {
    if (G.paused) pause(false);
    else if (document.querySelector('#mMap') && !document.querySelector('#mMap').classList.contains('hidden')) closeAll();
    else pause(true);
    return;
  }
  if (G.paused) return;
  const P = G.player;
  if (code === 'KeyF') P.actionF();
  else if (code === 'KeyX') P.actionX();
  else if (code === 'KeyE') P.actionE();
  else if (code === 'KeyR') { G.ammo.rocket = 4; G.flags.toast = { text: 'Rockets reloaded', t: G.time }; }
  else if (code === 'Digit1') { G.weapon = 'pistol'; P.setWeapon('pistol'); }
  else if (code === 'Digit2') { G.weapon = 'rifle'; P.setWeapon('rifle'); }
  else if (code === 'Digit3') { G.weapon = 'rocket'; P.setWeapon('rocket'); }
  else if (code === 'KeyN') {
    const order = ['sunset', 'day', 'night'];
    const next = order[(order.indexOf(G.timeName) + 1) % order.length];
    G.world.setTime(next);
    savePrefs();
  } else if (code === 'KeyM') openModal('#mMap');
  else if (code === 'KeyC') G.camFar = !G.camFar;
});

window.addEventListener('keyup', (e) => { G.keys[e.code] = false; });
window.addEventListener('blur', () => { G.keys = Object.create(null); });

// touch look on the canvas
let lookTouch = null;
canvas.addEventListener('touchstart', (e) => {
  if (G.mode !== 'play') return;
  const t = e.changedTouches[0];
  lookTouch = { id: t.identifier, x: t.clientX, y: t.clientY };
}, { passive: true });
canvas.addEventListener('touchmove', (e) => {
  if (!lookTouch) return;
  for (const t of e.changedTouches) {
    if (t.identifier !== lookTouch.id) continue;
    G.mouse.dx += (t.clientX - lookTouch.x) * 1.6;
    G.mouse.dy += (t.clientY - lookTouch.y) * 1.6;
    lookTouch.x = t.clientX;
    lookTouch.y = t.clientY;
  }
}, { passive: true });
canvas.addEventListener('touchend', () => { lookTouch = null; });

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------------------------------------------------------------- quality
function applyQuality() {
  const q = G.quality;
  const dpr = window.devicePixelRatio || 1;
  renderer.setPixelRatio(q === 'low' ? 1 : Math.min(dpr, q === 'ultra' ? 2 : 1.5));
  const shadows = q !== 'low';
  renderer.shadowMap.enabled = shadows;
  if (G.world) {
    G.world.sun.castShadow = shadows;
    const size = q === 'ultra' ? 4096 : q === 'high' ? 2048 : 1024;
    if (G.world.sun.shadow.mapSize.x !== size) {
      G.world.sun.shadow.mapSize.set(size, size);
      if (G.world.sun.shadow.map) {
        G.world.sun.shadow.map.dispose();
        G.world.sun.shadow.map = null;
      }
    }
    scene.fog.far = q === 'low' ? 1200 : q === 'ultra' ? 2400 : 1800;
  }
  savePrefs();
}

// ---------------------------------------------------------------- airstrikes
let lastStrike = -1;
function handleStrikes() {
  if (G.flags.airstrike && G.flags.airstrike.t !== lastStrike) {
    lastStrike = G.flags.airstrike.t;
    explode(new THREE.Vector3(G.flags.airstrike.x, 1, G.flags.airstrike.z), 9, 45);
    play('boom');
  }
}

// ---------------------------------------------------------------- loop
const clock = new THREE.Clock();
let saveTimer = 0;

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, clock.getDelta());
  G.time += dt;

  if (G.mode === 'title') {
    titleT += dt * 0.06;
    camera.position.set(300 + Math.cos(titleT) * 240, 95 + Math.sin(titleT * 0.7) * 20, 1080 + Math.sin(titleT) * 150);
    camera.lookAt(430, 25, 700);
    G.world.tick(dt);
    renderer.render(scene, camera);
    return;
  }

  if (!G.paused) {
    G.player.update(dt);
    updateVehicles(dt);
    updatePeds(dt);
    updateCombat(dt);
    updateChallenge(dt);
    updateFx(dt);
    handleStrikes();
    G.world.tick(dt);
    updateAudio(G.player.vehicle ? G.player.vehicle.speedKmh : 0, !!G.player.vehicle);
    saveTimer += dt;
    if (saveTimer > 20) { saveTimer = 0; savePrefs(); }
  }

  updateHUD(dt);
  renderer.render(scene, camera);
}

frame();

// debug hook for automated checks
window.__limassol = {
  G, startChallenge, stopChallenge, playGame, applyQuality, shoot, spawnPed, explode,
  step: (dt = 0.05) => {
    G.time += dt;
    G.player.update(dt);
    updateVehicles(dt);
    updatePeds(dt);
    updateCombat(dt);
    updateChallenge(dt);
    updateFx(dt);
    G.world.tick(dt);
  },
};
