// WeatherService: a state machine over the presets in data/world/weather_tuning.js with visible transitions
// (doc 3.8: clouds build, wind rises, first drops, then the squall). Simulation values are separate from the visuals.
import * as THREE from 'three';
import { WEATHER_TUNING } from '../../data/world/weather_tuning.js';
import { WEATHER_PRESETS } from '../../data/catalog/weather_presets.js';
import { clamp, lerp, approach } from '../core/math.js';

const FIELDS = ['cloud', 'rain', 'storm', 'haze', 'fog', 'wind', 'grip', 'exposure', 'kingTide'];

export class WeatherService {
  constructor(events, rng, time) {
    this.events = events; this.rng = rng; this.time = time;
    this.cur = {}; this.target = {};
    for (const f of FIELDS) this.cur[f] = this.target[f] = f === 'grip' || f === 'exposure' ? 1 : 0;
    this.wet = 0; this.preset = 'weather.partly_cloudy'; this.blendRate = 1 / 120;
    this.forecast = [];
    this.untilHours = 0;
    this.lightning = 0; this.nextBolt = 5;
    this.locked = null; // a mission may request weather
    this.names = new Map(WEATHER_PRESETS.map(p => [p.id, p.name.replace(/^Weather Preset:\s*/, '')]));
    this.set('weather.partly_cloudy', true);
  }
  name(id = this.preset) { return this.names.get(id) || id; }
  tuning(id = this.preset) { return WEATHER_TUNING[id]; }
  get spanClosed() { return !!WEATHER_TUNING[this.preset]?.spanClose && this.cur.storm > 0.45; }
  get airGrounded() { return WEATHER_TUNING[this.preset]?.air === false && (this.cur.storm > 0.5 || this.cur.haze > 0.8); }
  get grip() { return this.cur.grip * lerp(1, 0.92, this.wet); }
  set(id, instant = false) {
    const T = WEATHER_TUNING[id]; if (!T) return;
    const prev = this.preset;
    this.preset = id;
    for (const f of FIELDS) this.target[f] = T[f] ?? (f === 'grip' || f === 'exposure' ? 1 : 0);
    this.blendRate = 1 / (T.blend || 120);
    const dur = this.rng.range(T.dur[0], T.dur[1]);
    this.untilHours = this.time.totalHours + dur;
    if (T.wetStart) this.wet = Math.max(this.wet, T.wetStart);
    if (instant) { for (const f of FIELDS) this.cur[f] = this.target[f]; this.wet = T.rain > 0.2 ? 0.8 : this.wet; }
    this._plan();
    if (prev !== id) this.events.emit('weather:changed', { id, prev, name: this.name(id) });
  }
  lock(id) { this.locked = id; if (id) this.set(id); }
  _pick(hour) {
    const opts = [];
    for (const [id, T] of Object.entries(WEATHER_TUNING)) {
      if (!T.weight) continue;
      const [a, b] = T.hours;
      const inWin = a <= b ? hour >= a && hour < b : hour >= a || hour < b;
      if (!inWin) continue;
      let w = T.weight;
      if (id === this.preset) w *= 0.3;
      if ((this.preset === 'weather.squall' || this.preset === 'weather.thunder_storm') && id === 'weather.post_storm') w = 6;
      opts.push([id, w]);
    }
    if (this.preset === 'weather.squall' || this.preset === 'weather.thunder_storm') opts.push(['weather.post_storm', 6]);
    if (this.preset === 'weather.sea_breeze_clouds' && hour > 13 && hour < 19) opts.push(['weather.squall', 4]);
    return opts.length ? this.rng.weighted(opts) : 'weather.partly_cloudy';
  }
  _plan() {
    this.forecast = [];
    let h = this.untilHours, cur = this.preset;
    const save = this.preset;
    for (let i = 0; i < 3; i++) {
      this.preset = cur;
      const next = this._pick(h % 24);
      this.forecast.push({ id: next, atHours: h, name: this.name(next) });
      const T = WEATHER_TUNING[next];
      h += (T.dur[0] + T.dur[1]) / 2; cur = next;
    }
    this.preset = save;
  }
  update(dt, reducedFlash) {
    if (!this.locked && this.time.totalHours >= this.untilHours) {
      const next = this.forecast[0]?.id || this._pick(this.time.hours);
      this.set(next);
    }
    const k = Math.min(1, dt * this.blendRate * 3);
    for (const f of FIELDS) this.cur[f] = lerp(this.cur[f], this.target[f], k);
    // rain wets fast, sun dries slowly (faster at noon)
    const dry = 0.004 + (this.time.nightFactor() < 0.5 ? 0.006 : 0);
    this.wet = this.cur.rain > 0.15 ? approach(this.wet, 1, dt * 0.05 * this.cur.rain) : approach(this.wet, 0, dt * dry);
    // lightning
    this.lightning = Math.max(0, this.lightning - dt * 4);
    if (WEATHER_TUNING[this.preset]?.lightning && this.cur.storm > 0.7) {
      this.nextBolt -= dt;
      if (this.nextBolt <= 0) {
        this.nextBolt = this.rng.range(6, 22);
        this.lightning = reducedFlash ? 0.35 : 1;
        this.events.emit('weather:lightning', { delay: this.rng.range(0.4, 3.5) });
      }
    }
  }
  // Values the sky and water read every frame.
  visual() {
    return { cloud: this.cur.cloud, storm: this.cur.storm, haze: this.cur.haze, fogDensity: this.cur.fog, exposure: this.cur.exposure * (1 + this.lightning * 0.9), kingTide: this.cur.kingTide };
  }
  save() { return { preset: this.preset, wet: this.wet, until: this.untilHours }; }
  load(s) { if (s) { this.set(s.preset || 'weather.partly_cloudy', true); this.wet = s.wet || 0; this.untilHours = s.until || this.untilHours; } }
}

// GPU rain: streaks live in a box around the camera and fall in the vertex shader (one draw call, no CPU work).
export class RainRenderer {
  constructor(scene, count = 6000) {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 2 * 3), seed = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      const x = Math.random(), y = Math.random(), z = Math.random(), s = Math.random();
      pos.set([x, y, z, x, y, z], i * 6); seed[i * 2] = 0; seed[i * 2 + 1] = 1; void s;
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('tip', new THREE.BufferAttribute(seed, 1));
    this.u = { time: { value: 0 }, center: { value: new THREE.Vector3() }, wind: { value: new THREE.Vector2(0.2, 0.1) }, amount: { value: 0 }, color: { value: new THREE.Color('#c9d6e0') } };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: `attribute float tip; uniform float time, amount; uniform vec3 center; uniform vec2 wind; varying float vA;
        void main(){ vec3 p = position; float box = 60.0; float speed = 22.0 + p.x * 6.0;
          float y = mod(p.y * box - time * speed, box);
          vec3 w = vec3(mod(p.x * box + time * wind.x * 9.0 - center.x, box) - box * 0.5, y - box * 0.35, mod(p.z * box + time * wind.y * 9.0 - center.z, box) - box * 0.5);
          w.xz += center.xz; w.y += center.y;
          w += tip * vec3(wind.x * 0.4, -1.1, wind.y * 0.4);
          vA = step(p.z, amount) * (1.0 - tip * 0.6);
          gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
      fragmentShader: `uniform vec3 color; varying float vA; void main(){ if (vA < 0.01) discard; gl_FragColor = vec4(color, 0.28 * vA); }`,
    });
    this.mesh = new THREE.LineSegments(g, mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
    scene.add(this.mesh);
  }
  update(time, cam, weather, night) {
    this.u.time.value = time; this.u.center.value.copy(cam);
    this.u.amount.value = weather.cur.rain;
    this.u.wind.value.set(weather.cur.wind * 0.8, weather.cur.wind * 0.3);
    this.u.color.value.set(night > 0.5 ? '#7d8fa3' : '#c9d6e0');
    this.mesh.visible = weather.cur.rain > 0.02;
  }
}
