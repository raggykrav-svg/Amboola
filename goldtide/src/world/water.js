// Ocean, bay, canals and the Reach channels: one big plane at sea level + tide (doc 3.7).
// The shader reads a baked depth texture: turquoise shallows, deep blue offshore, foam where water meets land.
import * as THREE from 'three';
import { WORLD } from '../../data/world/layout.js';
import { waterNormalTexture } from './textures.js';
import { clamp } from '../core/math.js';

const VS = `
varying vec3 vWorld; varying vec2 vDepthUv;
uniform vec4 depthRect;
#include <fog_pars_vertex>
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vDepthUv = (wp.xz - depthRect.xy) / depthRect.zw;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FS = `
uniform sampler2D normalMap, depthMap; uniform vec3 sunDir, sunColor, skyColor, horizonColor; uniform float time, night, storm, wetLights;
uniform vec3 shallow, deep;
varying vec3 vWorld; varying vec2 vDepthUv;
#include <fog_pars_fragment>
void main(){
  float depth = texture2D(depthMap, vDepthUv).r * 25.5;
  vec2 uv1 = vWorld.xz * 0.018 + vec2(time * 0.010, time * 0.006);
  vec2 uv2 = vWorld.xz * 0.043 + vec2(-time * 0.013, time * 0.011);
  vec3 n1 = texture2D(normalMap, uv1).rgb * 2.0 - 1.0, n2 = texture2D(normalMap, uv2).rgb * 2.0 - 1.0;
  vec3 n = normalize(vec3(n1.x + n2.x, 2.2 - storm * 1.2, n1.y + n2.y));
  vec3 V = normalize(cameraPosition - vWorld);
  float fres = pow(1.0 - max(dot(n, V), 0.0), 4.0) * 0.85 + 0.06;
  float sh = smoothstep(0.0, 6.0, depth);
  vec3 body = mix(shallow, deep, sh);
  body = mix(body, vec3(0.18, 0.22, 0.2), storm * 0.5);
  body *= mix(1.0, 0.16, night);
  vec3 refl = mix(horizonColor, skyColor, 0.35);
  vec3 col = mix(body, refl, fres);
  vec3 H = normalize(sunDir + V);
  float spec = pow(max(dot(n, H), 0.0), 220.0) * 2.4 * (1.0 - storm);
  col += sunColor * spec * step(0.0, sunDir.y);
  float foam = (1.0 - smoothstep(0.05, 0.6, depth)) * (0.55 + 0.45 * sin(time * 1.7 + vWorld.x * 0.11 + vWorld.z * 0.07));
  col = mix(col, vec3(0.92, 0.95, 0.95) * mix(1.0, 0.25, night), clamp(foam, 0.0, 1.0) * 0.55);
  float alpha = mix(0.55, 0.96, smoothstep(0.0, 2.5, depth));
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

export class Water {
  constructor(scene, terrain) {
    this.terrain = terrain;
    // depth texture: 32 m texels, depth below mean sea level in 0.1 m units (0..25.5)
    const res = 32, W = Math.ceil((WORLD.x1 - WORLD.x0) / res), H = Math.ceil((WORLD.z1 - WORLD.z0) / res);
    const data = new Uint8Array(W * H * 4);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const h = terrain.height(WORLD.x0 + i * res, WORLD.z0 + j * res);
      const d = clamp(-h * 10, 0, 255), k = (j * W + i) * 4;
      data[k] = d; data[k + 1] = d; data[k + 2] = d; data[k + 3] = 255;
    }
    const dt = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
    dt.magFilter = THREE.LinearFilter; dt.minFilter = THREE.LinearFilter; dt.needsUpdate = true;
    this.uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      normalMap: { value: waterNormalTexture() }, depthMap: { value: dt },
      depthRect: { value: new THREE.Vector4(WORLD.x0, WORLD.z0, W * res, H * res) },
      sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunColor: { value: new THREE.Color('#fff') },
      skyColor: { value: new THREE.Color('#6fa0d8') }, horizonColor: { value: new THREE.Color('#cfe3f2') },
      time: { value: 0 }, night: { value: 0 }, storm: { value: 0 }, wetLights: { value: 0 },
      shallow: { value: new THREE.Color('#3fc7c0') }, deep: { value: new THREE.Color('#0d3f6e') },
    }]);
    this.uniforms.normalMap.value = waterNormalTexture();
    this.uniforms.depthMap.value = dt;
    const mat = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VS, fragmentShader: FS, transparent: true, fog: true, depthWrite: true });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(40000, 40000, 1, 1).rotateX(-Math.PI / 2), mat);
    this.mesh.position.set((WORLD.x0 + WORLD.x1) / 2, 0, (WORLD.z0 + WORLD.z1) / 2);
    this.mesh.renderOrder = 1; this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.level = 0;
  }
  // Tide: a semi-diurnal cycle (12.4 h) of +-0.55 m, plus king-tide boost from the weather.
  tideAt(totalHours, kingBoost = 0) { return Math.sin((totalHours / 12.42) * Math.PI * 2) * 0.55 + kingBoost; }
  update(time, sky, weather, totalHours) {
    this.level = this.tideAt(totalHours, weather.kingTide);
    this.terrain.tide = this.level;
    this.mesh.position.y = this.level;
    const u = this.uniforms;
    u.time.value = time; u.sunDir.value.copy(sky.u.sunDir.value); u.sunColor.value.copy(sky.u.sunColor.value);
    u.skyColor.value.copy(sky.u.zenith.value); u.horizonColor.value.copy(sky.u.horizon.value);
    u.night.value = sky.night; u.storm.value = weather.storm;
  }
  // Wave height for floating objects (matches the look, not a physics ocean).
  surfaceAt(x, z, t, storm = 0) {
    const a = 0.12 + storm * 0.5;
    return this.level + Math.sin(x * 0.05 + t * 1.1) * a * 0.6 + Math.sin(z * 0.07 - t * 0.9) * a * 0.4;
  }
}
