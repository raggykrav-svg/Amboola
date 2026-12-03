// GameBootstrap (doc 7.3.1): renderer, services, world, systems, fixed-timestep loop, debug handle.
// ?test=1 pauses the page loop: drive it with goldtide.step(dt, n) and goldtide.render() (headless tests).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { EventBus } from './core/events.js';
import { RandomService } from './core/rng.js';
import { TimeService } from './core/time.js';
import { ConfigService } from './core/config.js';
import { Input } from './core/input.js';
import { SaveService } from './core/save.js';
import { t } from './core/i18n.js';
import { World } from './world/world.js';
import { WeatherService } from './world/weather.js';
import { QUALITY, autoQuality } from '../data/tunables/quality.js';
import { damp } from './core/math.js';

export const VERSION = '0.3.1';
const params = new URLSearchParams(location.search);
const TEST = params.has('test');
const DT = 1 / 60;

class Game {
  constructor() {
    this.canvas = document.getElementById('gl');
    this.events = new EventBus();
    this.config = new ConfigService(this.events);
    this.rand = new RandomService(Number(params.get('seed')) || 20261201);
    this.time = new TimeService(this.events);
    this.save = new SaveService(this.events);
    this.input = new Input(this.canvas, this.config);
    this.version = VERSION;
    this.simTime = 0;
    this.paused = false;
    this.systems = [];      // objects with update(dt) in simulation order
    this.frameHooks = [];   // objects with frame(dt, alpha) after the simulation, before render
    const qname = params.get('q') || (this.config.get('quality') === 'auto' ? autoQuality() : this.config.get('quality'));
    this.quality = QUALITY[qname] || QUALITY.mid;
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: this.quality.antialias, powerPreference: 'high-performance', preserveDrawingBuffer: TEST });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.quality.pixelRatio));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = this.quality.shadows !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(this.config.get('fovFoot'), 1, 0.15, 12000);
    this.camera.position.set(-300, 60, 300);
    this.resize();
    addEventListener('resize', () => this.resize());
  }
  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    if (this.composer) { this.composer.setSize(w, h); this.bloom.setSize(w, h); }
  }
  async boot() {
    const bar = document.getElementById('load-bar'), step = document.getElementById('load-step');
    const progress = (p, key) => { bar.style.width = (p * 100).toFixed(0) + '%'; step.textContent = t(key); };
    this.weather = new WeatherService(this.events, this.rand.stream('atmosphere'), this.time);
    this.world = new World(this);
    await this.world.build(progress);
    this.world.sky.setShadowQuality(this.quality.shadows);
    this.world.sky.drawDistance = this.quality.drawDistance;
    if (this.quality.bloom) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.55, 0.6, 0.92);
      this.composer.addPass(this.bloom);
      this.composer.addPass(new OutputPass());
      this.resize();
    }
    // systems register themselves in later modules (player, vehicles, AI, missions, UI...)
    const { installSystems } = await import('./systems.js');
    await installSystems(this, params);
    document.getElementById('loading').classList.add('hidden');
    this.ready = true;
    this.events.emit('game:ready');
    window.goldtide = this.debugHandle();
    if (!TEST) this.loop();
  }
  // ------------------------------------------------------------------ loop
  step(dt = DT) {
    this.input.poll();
    if (!this.paused) {
      this.simTime += dt;
      this.time.update(dt);
      this.weather.update(dt, this.config.get('reducedFlash'));
      for (const s of this.systems) s.update(dt);
    }
    for (const s of this.uiSystems || []) s.update(dt);
  }
  frame(dt) {
    for (const h of this.frameHooks) h.frame(dt);
    const cam = this.camera.position;
    this.world.update(dt, this.simTime, cam, this.time, this.weather, this.quality);
    if (this.bloom) this.bloom.strength = 0.18 + this.world.night * 0.55 + this.weather.cur.storm * 0.1;
  }
  render() {
    if (this.composer) this.composer.render(); else this.renderer.render(this.scene, this.camera);
  }
  loop() {
    let acc = 0, last = performance.now(), fpsT = 0, fpsN = 0;
    const fpsEl = document.getElementById('fps');
    const tick = now => {
      requestAnimationFrame(tick);
      let dt = Math.min(0.1, (now - last) / 1000); last = now;
      acc += dt;
      let n = 0;
      while (acc >= DT && n < 5) { this.step(DT); acc -= DT; n++; }
      if (n === 5) acc = 0;
      this.alpha = acc / DT;
      this.frame(dt);
      this.render();
      fpsN++; fpsT += dt;
      if (fpsT > 0.5) {
        if (this.config.get('showFps')) { fpsEl.classList.remove('hidden'); fpsEl.textContent = `${Math.round(fpsN / fpsT)} fps · ${this.renderer.info.render.calls} calls`; }
        else fpsEl.classList.add('hidden');
        fpsN = 0; fpsT = 0;
      }
    };
    requestAnimationFrame(tick);
  }
  debugHandle() {
    const g = this;
    return {
      game: g, THREE,
      step(dt = DT, n = 1) { for (let i = 0; i < n; i++) g.step(dt); g.frame(dt * n); },
      render() { g.frame(0); g.render(); },
      tp(x, z, y) { g.events.emit('debug:teleport', { x, z, y }); },
      time(h) { g.time.hours = h; g.time._lastHour = Math.floor(h); },
      weather(id) { g.weather.set(id, true); },
    };
  }
}

window.__gtStarted = true; // the loading guard in index.html stops waiting
const game = new Game();
game.boot().then(() => { window.__gtReady = true; }).catch(err => {
  console.error(err);
  if (window.__gtFail) window.__gtFail(t('load.error', { msg: err.message }));
  else { const step = document.getElementById('load-step'); if (step) step.textContent = t('load.error', { msg: err.message }); }
});
export default game;
