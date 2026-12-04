// Sky dome, sun/moon lighting, fog and a reflection environment map, all driven by the clock and the weather.
// Palette (doc 2.10): noon white-hot, dusk mango and violet, night teal + sodium orange + magenta signage.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/math.js';

const KEYS = [ // hour, zenith, horizon, sun color, sun intensity, ambient sky, ambient ground, fog
  [0, '#060b18', '#132238', '#9fb4d9', 0.12, '#2b3d62', '#161a24', '#152338'],
  [4.8, '#0a1224', '#1f2a44', '#a8b8d8', 0.1, '#2c3b5e', '#171a22', '#1c2840'],
  [5.8, '#2a3460', '#e0876a', '#ffb27a', 0.6, '#5a5f86', '#3a3030', '#c98c7c'],
  [6.8, '#4f86c6', '#f6c99a', '#ffd8a8', 1.6, '#8fb0d8', '#6a5a48', '#e8c8a8'],
  [9, '#3d7fd0', '#cfe3f2', '#fff4e2', 2.3, '#a9c9ee', '#8a7a62', '#d9e6ee'],
  [12.5, '#3a7fd6', '#d6e6f2', '#fffaf0', 2.6, '#b9d4f2', '#9a8a70', '#e6eef2'],
  [16.5, '#4380cc', '#d8e2e6', '#fff0d6', 2.4, '#aac6e6', '#8f7d62', '#e0e4e2'],
  [18.4, '#5a5fa8', '#f3a467', '#ffb066', 2.0, '#b89ab8', '#7a5a46', '#f0b088'],
  [19.3, '#3c3473', '#d9667a', '#ff7a4a', 0.8, '#8a6a9a', '#4a3a40', '#c26a7a'],
  [20.2, '#151c3a', '#3b3360', '#8f90c8', 0.2, '#3e4470', '#1e1e28', '#2c2a4a'],
  [24, '#060b18', '#132238', '#9fb4d9', 0.12, '#2b3d62', '#161a24', '#152338'],
].map(k => [k[0], new THREE.Color(k[1]), new THREE.Color(k[2]), new THREE.Color(k[3]), k[4], new THREE.Color(k[5]), new THREE.Color(k[6]), new THREE.Color(k[7])]);

function sample(h, out) {
  let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] <= h) i++;
  const a = KEYS[i], b = KEYS[i + 1], t = clamp((h - a[0]) / (b[0] - a[0]), 0, 1);
  for (let k = 1; k < 8; k++) {
    if (k === 4) out[k] = lerp(a[k], b[k], t);
    else out[k].copy(a[k]).lerp(b[k], t);
  }
  return out;
}

const SKY_VS = `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }`;
const SKY_FS = `
uniform vec3 zenith, horizon, sunColor, sunDir, moonDir; uniform float cloud, night, time, storm, haze;
varying vec3 vDir;
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float s=0.0,a=0.5; for(int i=0;i<5;i++){ s+=a*vn(p); p*=2.03; a*=0.5; } return s; }
void main(){
  vec3 d = normalize(vDir);
  float y = max(d.y, 0.0);
  vec3 col = mix(horizon, zenith, pow(y, 0.55));
  col = mix(col, horizon, haze * (1.0 - y) * 0.6);
  float sd = max(dot(d, sunDir), 0.0);
  col += sunColor * (pow(sd, 6.0) * 0.25 + pow(sd, 64.0) * 0.6) * (1.0 - storm * 0.8);
  col += sunColor * smoothstep(0.9993, 0.9997, sd) * 6.0 * (1.0 - cloud * 0.8) * step(0.0, sunDir.y + 0.02);
  // stars and moon
  // stars only above the horizon: below it d.y + 0.25 reaches zero and the division makes NaN pixels, which the
  // bloom pass then smears across the whole screen
  if (night > 0.01 && d.y > 0.0) {
    vec2 sp = d.xz / (d.y + 0.25) * 180.0;
    float st = step(0.9965, h21(floor(sp))) * (0.5 + 0.5 * sin(time * 2.0 + h21(floor(sp) + 3.0) * 30.0));
    col += vec3(st) * night * (1.0 - cloud) * y * 1.4;
    float md = max(dot(d, moonDir), 0.0);
    col += vec3(0.9, 0.92, 1.0) * (smoothstep(0.9990, 0.9994, md) * 1.6 + pow(md, 40.0) * 0.08) * night * (1.0 - cloud * 0.7);
  }
  // clouds: a moving layer projected on the dome
  if (d.y > 0.0) {
    vec2 cp = d.xz / (d.y + 0.12) * 1.6 + vec2(time * 0.006, time * 0.002);
    float n = fbm(cp);
    float c = smoothstep(1.0 - cloud * 0.9 - 0.05, 1.0 - cloud * 0.9 + 0.35, n) * smoothstep(0.0, 0.2, d.y);
    vec3 cloudLit = mix(horizon * 1.05, vec3(1.0), 0.55 * (1.0 - night)) + sunColor * pow(sd, 3.0) * 0.4;
    vec3 cloudDark = mix(zenith, vec3(0.25, 0.27, 0.3), 0.5 + storm * 0.4);
    vec3 cc = mix(cloudLit, cloudDark, clamp(storm * 0.9 + (n - 0.5) * 0.8, 0.0, 1.0));
    col = mix(col, cc * (1.0 - night * 0.75), c * 0.92);
  }
  col = mix(col, horizon, smoothstep(0.08, -0.05, d.y));
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Sky {
  constructor(renderer, scene) {
    this.renderer = renderer; this.scene = scene;
    this.u = {
      zenith: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, sunColor: { value: new THREE.Color() },
      sunDir: { value: new THREE.Vector3(0, 1, 0) }, moonDir: { value: new THREE.Vector3(0, 1, 0) }, cloud: { value: 0.3 },
      night: { value: 0 }, time: { value: 0 }, storm: { value: 0 }, haze: { value: 0 },
    };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(9000, 32, 16), new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false, fog: false }));
    this.dome.frustumCulled = false; this.dome.renderOrder = -10;
    scene.add(this.dome);
    this.sun = new THREE.DirectionalLight('#ffffff', 3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.00025; this.sun.shadow.normalBias = 0.6;
    const sc = this.sun.shadow.camera; sc.left = -90; sc.right = 90; sc.top = 90; sc.bottom = -90; sc.near = 1; sc.far = 900;
    scene.add(this.sun); scene.add(this.sun.target);
    this.hemi = new THREE.HemisphereLight('#bcd', '#654', 1.0); scene.add(this.hemi);
    scene.fog = new THREE.Fog('#dde6ee', 200, 2600);
    this.pal = [0, new THREE.Color(), new THREE.Color(), new THREE.Color(), 0, new THREE.Color(), new THREE.Color(), new THREE.Color()];
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.envScene = new THREE.Scene();
    this.envDome = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), this.dome.material);
    this.envScene.add(this.envDome);
    this.envTarget = null; this.lastEnvHour = -99; this.lastEnvCloud = -1;
    this.drawDistance = 2600;
    this.night = 0;
  }
  // weather: { cloud, storm, haze, fogDensity, darken } from the weather system
  update(hours, weather, camPos, timeSec) {
    if (camPos) this.dome.position.set(camPos.x, 0, camPos.z); // the dome travels with the camera (Dubai is 20 km wide)
    const p = sample(hours, this.pal);
    const t = (hours - 6.4) / 13.2;
    const el = Math.sin(Math.PI * clamp(t, -0.15, 1.15));
    const sunDir = new THREE.Vector3(Math.cos(Math.PI * t), el * 1.15, 0.32).normalize();
    const moonDir = new THREE.Vector3(-sunDir.x, Math.abs(sunDir.y) * 0.8 + 0.15, -0.25).normalize();
    const night = clamp(1 - smoothstep(-0.12, 0.12, sunDir.y), 0, 1);
    this.night = night;
    const storm = weather.storm, cloud = weather.cloud;
    const dark = 1 - storm * 0.55 - cloud * 0.18;
    this.u.zenith.value.copy(p[1]).multiplyScalar(dark); this.u.horizon.value.copy(p[2]).lerp(new THREE.Color('#9aa3aa'), storm * 0.6).multiplyScalar(lerp(1, 0.75, storm));
    this.u.sunColor.value.copy(p[3]); this.u.sunDir.value.copy(sunDir); this.u.moonDir.value.copy(moonDir);
    this.u.cloud.value = cloud; this.u.storm.value = storm; this.u.night.value = night; this.u.time.value = timeSec; this.u.haze.value = weather.haze;
    // lights
    const sunUp = sunDir.y > -0.02;
    const L = sunUp ? sunDir : moonDir;
    this.sun.color.copy(sunUp ? p[3] : new THREE.Color('#8fa6d8'));
    this.sun.intensity = (sunUp ? p[4] * smoothstep(-0.02, 0.12, sunDir.y) : 0.25 * night) * (1 - cloud * 0.45 - storm * 0.4);
    this.sun.position.copy(camPos).addScaledVector(L, 400);
    this.sun.target.position.copy(camPos);
    this.hemi.color.copy(p[5]).multiplyScalar(dark); this.hemi.groundColor.copy(p[6]);
    this.hemi.intensity = lerp(0.85, 0.8, night) * (1 + cloud * 0.3);
    const fog = this.scene.fog;
    fog.color.copy(p[7]).lerp(new THREE.Color('#8a949c'), storm * 0.7).lerp(this.u.horizon.value, 0.35);
    const far = this.drawDistance * lerp(1, 0.32, weather.fogDensity) * lerp(1, 0.6, storm) * lerp(1, 0.8, weather.haze);
    fog.far = far; fog.near = Math.min(far * 0.12, 420);
    this.renderer.toneMappingExposure = lerp(0.88, 1.2, night) * weather.exposure;
    // refresh reflections every game half hour or when the weather moves
    if (Math.abs(hours - this.lastEnvHour) > 0.5 || Math.abs(cloud - this.lastEnvCloud) > 0.15) this.refreshEnv(hours, cloud);
    return { sunDir, night };
  }
  refreshEnv(hours, cloud) {
    this.lastEnvHour = hours; this.lastEnvCloud = cloud;
    const old = this.envTarget;
    this.envTarget = this.pmrem.fromScene(this.envScene, 0, 0.1, 200);
    this.scene.environment = this.envTarget.texture;
    if (old) old.dispose();
  }
  setShadowQuality(q) {
    const size = q === 'high' ? 2048 : q === 'mid' ? 1024 : 512;
    this.sun.castShadow = q !== 'low';
    if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    this.sun.shadow.mapSize.set(size, size);
    const r = q === 'high' ? 110 : 80; const sc = this.sun.shadow.camera;
    sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.updateProjectionMatrix();
  }
}
