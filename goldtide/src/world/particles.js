// Particles: pooled camera-facing quads in two instanced meshes (normal and additive). Smoke, fire, sparks,
// dust, splashes, muzzle flashes, explosion flashes and tracers. Pooled so a firefight never allocates.
import * as THREE from 'three';

function puffTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

const TYPES = {
  smoke: { life: [2.2, 3.5], size: [1.2, 4.5], color: '#6d6a66', alpha: 0.5, rise: 1.6, add: false, drag: 0.6 },
  blacksmoke: { life: [2.5, 4.5], size: [1.6, 6], color: '#26231f', alpha: 0.65, rise: 2.4, add: false, drag: 0.5 },
  dust: { life: [0.8, 1.6], size: [0.6, 2.4], color: '#b8a888', alpha: 0.35, rise: 0.3, add: false, drag: 2 },
  splash: { life: [0.5, 1.0], size: [0.4, 1.6], color: '#e8f4f6', alpha: 0.6, rise: -2, add: false, drag: 1, gravity: 9 },
  spray: { life: [0.3, 0.6], size: [0.3, 1.2], color: '#f0f8fa', alpha: 0.45, rise: 0, add: false, drag: 2, gravity: 6 },
  fire: { life: [0.4, 0.8], size: [0.9, 0.3], color: '#ff9a3a', alpha: 0.9, rise: 2.6, add: true, drag: 1 },
  spark: { life: [0.15, 0.4], size: [0.12, 0.05], color: '#ffd27a', alpha: 1, rise: 0, add: true, drag: 0.5, gravity: 12 },
  flash: { life: [0.05, 0.08], size: [0.7, 0.9], color: '#ffd9a0', alpha: 1, rise: 0, add: true, drag: 0 },
  boom: { life: [0.25, 0.4], size: [3, 9], color: '#ffb35a', alpha: 1, rise: 1, add: true, drag: 0 },
  blood: { life: [0.3, 0.6], size: [0.25, 0.5], color: '#7a1010', alpha: 0.8, rise: 0, add: false, drag: 1, gravity: 9 },
  debris: { life: [0.8, 1.4], size: [0.25, 0.2], color: '#3a3836', alpha: 1, rise: 0, add: false, drag: 0.3, gravity: 14 },
  rainsplash: { life: [0.2, 0.3], size: [0.15, 0.35], color: '#cfdbe3', alpha: 0.4, rise: 0, add: false, drag: 0 },
  leaf: { life: [2, 3], size: [0.2, 0.2], color: '#6b8a45', alpha: 1, rise: -0.5, add: false, drag: 1 },
};

export class Particles {
  constructor(scene, max = 1400) {
    this.max = max;
    const tex = puffTexture();
    const mk = additive => new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: null } }]),
      vertexShader: `attribute float aAlpha; varying float vA; varying vec2 vUv; varying vec3 vC;
        #include <fog_pars_vertex>
        void main(){ vUv = uv; vA = aAlpha; vC = instanceColor; vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
        }`,
      fragmentShader: `uniform sampler2D map; varying float vA; varying vec2 vUv; varying vec3 vC;
        #include <fog_pars_fragment>
        void main(){ vec4 t = texture2D(map, vUv); gl_FragColor = vec4(vC, t.a * vA);
        #include <fog_fragment>
        }`,
      transparent: true, depthWrite: false, fog: !additive, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    const geo = new THREE.PlaneGeometry(1, 1);
    this.norm = new THREE.InstancedMesh(geo, mk(false), max);
    this.add = new THREE.InstancedMesh(geo, mk(true), max);
    for (const m of [this.norm, this.add]) {
      m.material.uniforms.map.value = tex;
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
      m.geometry = geo.clone();
      m.geometry.setAttribute('aAlpha', new THREE.InstancedBufferAttribute(new Float32Array(max), 1));
      m.frustumCulled = false; m.count = 0; m.renderOrder = 6; scene.add(m);
    }
    this.p = [];
    this.free = [];
    this.tracers = [];
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(200 * 6), 3));
    this.tracerMesh = new THREE.LineSegments(tg, new THREE.LineBasicMaterial({ color: '#ffe3a0', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.tracerMesh.frustumCulled = false; scene.add(this.tracerMesh);
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.s = new THREE.Vector3(); this.v = new THREE.Vector3(); this.c = new THREE.Color();
    this.reduceGore = true;
  }
  emit(type, x, y, z, n = 1, spread = 0.5, vel = null) {
    const T = TYPES[type]; if (!T) return;
    if (type === 'blood' && this.reduceGore) return;
    for (let i = 0; i < n; i++) {
      if (this.p.length >= this.max * 1.8) { this.p.shift(); }
      const life = T.life[0] + Math.random() * (T.life[1] - T.life[0]);
      this.p.push({
        T, x: x + (Math.random() - 0.5) * spread, y: y + (Math.random() - 0.5) * spread * 0.5, z: z + (Math.random() - 0.5) * spread,
        vx: (vel ? vel[0] : 0) + (Math.random() - 0.5) * spread * 3, vy: (vel ? vel[1] : 0) + T.rise + Math.random() * 0.5, vz: (vel ? vel[2] : 0) + (Math.random() - 0.5) * spread * 3,
        t: 0, life, rot: Math.random() * 6.28,
      });
    }
  }
  tracer(ax, ay, az, bx, by, bz) { if (this.tracers.length < 200) this.tracers.push([ax, ay, az, bx, by, bz, 0.06]); }
  explosion(x, y, z, scale = 1) {
    this.emit('boom', x, y + 1, z, 6, 2 * scale);
    this.emit('fire', x, y + 0.5, z, 24, 3 * scale, [0, 3, 0]);
    this.emit('blacksmoke', x, y + 1.5, z, 14, 3 * scale);
    this.emit('debris', x, y + 0.5, z, 18, 1, [0, 7, 0]);
    this.emit('spark', x, y + 0.5, z, 30, 1, [0, 6, 0]);
  }
  update(dt, cam) {
    this.q.copy(cam.quaternion);
    let nN = 0, nA = 0;
    const alive = [];
    for (const p of this.p) {
      p.t += dt;
      if (p.t >= p.life) continue;
      const k = p.t / p.life, T = p.T;
      p.vx *= 1 - T.drag * dt; p.vz *= 1 - T.drag * dt;
      p.vy -= (T.gravity || 0) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      alive.push(p);
      const size = T.size[0] + (T.size[1] - T.size[0]) * k;
      const a = T.alpha * (k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85);
      const mesh = T.add ? this.add : this.norm;
      const idx = T.add ? nA++ : nN++;
      if (idx >= this.max) continue;
      this.s.set(size, size, size);
      this.v.set(p.x, p.y, p.z);
      this.m.compose(this.v, this.q, this.s);
      mesh.setMatrixAt(idx, this.m);
      this.c.set(T.color);
      if (T.add) this.c.multiplyScalar(1.6);
      mesh.setColorAt(idx, this.c);
      mesh.geometry.attributes.aAlpha.setX(idx, Math.max(0, a));
    }
    this.p = alive;
    this.norm.count = Math.min(nN, this.max); this.add.count = Math.min(nA, this.max);
    for (const m of [this.norm, this.add]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; m.geometry.attributes.aAlpha.needsUpdate = true; }
    // tracers
    const pos = this.tracerMesh.geometry.attributes.position;
    let n = 0;
    this.tracers = this.tracers.filter(t => (t[6] -= dt) > 0);
    for (const t of this.tracers) { pos.setXYZ(n * 2, t[0], t[1], t[2]); pos.setXYZ(n * 2 + 1, t[3], t[4], t[5]); n++; }
    this.tracerMesh.geometry.setDrawRange(0, n * 2); pos.needsUpdate = true;
  }
}
