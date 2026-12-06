// Particles: hearts, stars, dust, splashes, sneeze clouds, Zzz, confetti and glitch sparks.
// All particles live in one THREE.Points object with a small texture atlas, so they cost one draw call.
import * as THREE from 'three';
import { clamp } from './util.js';

const TILES = ['puff', 'heart', 'star', 'z', 'drop', 'leaf', 'glitch', 'spark'];

function atlas() {
  const S = 64, cv = document.createElement('canvas');
  cv.width = S * TILES.length; cv.height = S;
  const g = cv.getContext('2d');
  TILES.forEach((t, i) => {
    const x = i * S + S / 2, y = S / 2;
    g.save(); g.translate(x, y);
    if (t === 'puff') {
      const gr = g.createRadialGradient(0, 0, 2, 0, 0, 30); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.6, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 30, 0, 7); g.fill();
    } else if (t === 'heart') {
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, 22); g.bezierCurveTo(-34, -2, -18, -30, 0, -12); g.bezierCurveTo(18, -30, 34, -2, 0, 22); g.fill();
    } else if (t === 'star') {
      g.fillStyle = '#fff'; g.beginPath();
      for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, r = k % 2 ? 11 : 27; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      g.fill();
    } else if (t === 'z') {
      g.fillStyle = '#fff'; g.font = '900 46px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Z', 0, 2);
    } else if (t === 'drop') {
      g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 6, 14, 0, 7); g.fill(); g.beginPath(); g.moveTo(-13, 3); g.lineTo(0, -24); g.lineTo(13, 3); g.fill();
    } else if (t === 'leaf') {
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, 0, 10, 24, 0.5, 0, 7); g.fill();
    } else if (t === 'glitch') {
      g.fillStyle = '#fff'; g.fillRect(-20, -20, 40, 40); g.clearRect(-12, -12, 10, 10); g.clearRect(4, 2, 12, 9);
    } else if (t === 'spark') {
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 28); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 28, 0, 7); g.fill();
    }
    g.restore();
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class FX {
  constructor(game, max = 900) {
    this.game = game; this.max = max;
    this.n = 0;
    this.P = [];   // particle records
    const geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 4); this.siz = new Float32Array(max); this.til = new Float32Array(max); this.rot = new Float32Array(max);
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('size', new THREE.BufferAttribute(this.siz, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('tile', new THREE.BufferAttribute(this.til, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('rot', new THREE.BufferAttribute(this.rot, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setDrawRange(0, 0);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: atlas() }, uScale: { value: 600 }, uTiles: { value: TILES.length } },
      vertexShader: `attribute float size; attribute vec4 color; attribute float tile; attribute float rot;
        varying vec4 vCol; varying float vTile; varying float vRot; uniform float uScale;
        void main(){ vCol = color; vTile = tile; vRot = rot; vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(size * uScale / max(0.5, -mv.z), 1.0, 256.0); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D uMap; uniform float uTiles; varying vec4 vCol; varying float vTile; varying float vRot;
        void main(){ vec2 p = gl_PointCoord - 0.5; float c = cos(vRot), s = sin(vRot); p = vec2(c*p.x - s*p.y, s*p.x + c*p.y) + 0.5;
          if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) discard;
          vec4 t = texture2D(uMap, vec2((vTile + p.x) / uTiles, 1.0 - p.y));
          float a = t.a * vCol.a; if (a < 0.02) discard;
          gl_FragColor = vec4(vCol.rgb * t.rgb, a);
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 8;
    game.scene.add(this.points);
    this.tmpC = new THREE.Color();
  }

  emit(o) {
    if (this.P.length >= this.max) this.P.shift();
    this.tmpC.set(o.color || '#ffffff');
    this.P.push({
      x: o.x, y: o.y, z: o.z, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0,
      g: o.g ?? 0, drag: o.drag ?? 0.5, life: o.life || 1, age: 0, s0: o.size || 1, s1: o.size1 ?? o.size ?? 1,
      r: this.tmpC.r, gg: this.tmpC.g, b: this.tmpC.b, a: o.alpha ?? 1, tile: TILES.indexOf(o.tile || 'puff'), rot: o.rot || 0, vr: o.vr || 0,
      fade: o.fade ?? 0.6,
    });
  }
  burst(n, o, spread = 1, up = 1) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * spread;
      this.emit({ ...o, vx: (o.vx || 0) + Math.cos(a) * r, vz: (o.vz || 0) + Math.sin(a) * r, vy: (o.vy || 0) + Math.random() * up, rot: Math.random() * 6, life: (o.life || 1) * (0.7 + Math.random() * 0.6) });
    }
  }
  hearts(x, y, z) { this.burst(8, { x, y, z, tile: 'heart', color: '#ff4d8d', size: 0.7, size1: 1.1, life: 1.6, g: -1.2, drag: 1.5, vy: 1.5 }, 1.6, 1.5); }
  stars(x, y, z) { this.burst(10, { x, y, z, tile: 'star', color: '#ffe14a', size: 0.5, size1: 0.2, life: 0.9, g: 4, drag: 2, vy: 3 }, 3.5, 2); }
  dust(x, y, z, amt = 1, color = '#cdb99a') { this.burst(Math.ceil(4 * amt), { x, y: y + 0.3, z, tile: 'puff', color, size: 1.0 * amt, size1: 2.6 * amt, life: 1.3, alpha: 0.55, drag: 2, vy: 0.6 }, 1.4, 0.8); }
  splash(x, y, z, amt = 1) { this.burst(Math.ceil(14 * amt), { x, y: y + 0.1, z, tile: 'drop', color: '#d8f6ff', size: 0.35, size1: 0.2, life: 0.9, g: 14, drag: 0.3, vy: 5 * amt }, 3.5 * amt, 3); this.burst(4, { x, y, z, tile: 'puff', color: '#ffffff', size: 1.5 * amt, size1: 3.5 * amt, life: 0.9, alpha: 0.5, drag: 2 }, 1, 0.5); }
  bonk(x, y, z, speed) { if (speed > 6) this.stars(x, y, z); this.dust(x, y - 1, z, clamp(speed / 12, 0.4, 1.4), '#d9c7a0'); }
  sneeze(x, y, z, yaw) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    for (let i = 0; i < 26; i++) this.emit({ x, y, z, vx: fx * (8 + Math.random() * 10) + (Math.random() - 0.5) * 4, vy: (Math.random() - 0.3) * 4, vz: fz * (8 + Math.random() * 10) + (Math.random() - 0.5) * 4, tile: 'puff', color: i % 3 ? '#b9f07a' : '#e6ffd0', size: 1.2, size1: 4, life: 1.6, alpha: 0.75, drag: 1.6, g: 1.5 });
  }
  zzz(x, y, z) { this.emit({ x, y, z, vx: 0.3, vy: 0.8, vz: 0.2, tile: 'z', color: '#ffffff', size: 0.5, size1: 1.0, life: 2.2, drag: 0.2 }); }
  confetti(x, y, z) {
    const cols = ['#ff4d6d', '#ffd23f', '#3fd0ff', '#7dff6a', '#ff8a1d', '#c77dff'];
    for (let i = 0; i < 60; i++) { const a = Math.random() * 6.28, r = 2 + Math.random() * 6; this.emit({ x, y, z, vx: Math.cos(a) * r, vy: 6 + Math.random() * 8, vz: Math.sin(a) * r, tile: Math.random() < 0.5 ? 'leaf' : 'glitch', color: cols[i % cols.length], size: 0.35, life: 2.4, g: 9, drag: 1.2, vr: (Math.random() - 0.5) * 12 }); }
  }
  glitch(x, y, z, n = 18) {
    for (let i = 0; i < n; i++) this.emit({ x: x + (Math.random() - 0.5) * 2, y: y + Math.random() * 2, z: z + (Math.random() - 0.5) * 2, vx: (Math.random() - 0.5) * 4, vy: Math.random() * 3, vz: (Math.random() - 0.5) * 4, tile: 'glitch', color: Math.random() < 0.5 ? '#ff2bd6' : '#22f0ff', size: 0.3 + Math.random() * 0.4, life: 0.8, drag: 2, fade: 0.2 });
  }
  sparkle(x, y, z, color = '#ffe680') { this.burst(12, { x, y, z, tile: 'spark', color, size: 0.6, size1: 0.1, life: 0.8, drag: 2, g: -0.5 }, 2.5, 2); }
  leaves(x, y, z) { this.burst(10, { x, y, z, tile: 'leaf', color: '#4f9a3a', size: 0.35, life: 2.2, g: 3, drag: 2.5, vr: 3 }, 3, 1); }
  shakeTree(t) { if (t) this.leaves(t.x, t.y + Math.min(t.h, 9), t.z); }

  update(dt) {
    const P = this.P;
    let w = 0;
    for (let i = 0; i < P.length; i++) {
      const p = P[i];
      p.age += dt;
      if (p.age >= p.life) continue;
      const k = Math.exp(-p.drag * dt);
      p.vx *= k; p.vy = p.vy * k - p.g * dt; p.vz *= k;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.rot += p.vr * dt;
      const f = p.age / p.life;
      P[w++] = p;
    }
    P.length = w;
    const n = Math.min(P.length, this.max);
    for (let i = 0; i < n; i++) {
      const p = P[i], f = p.age / p.life;
      this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
      const a = f > 1 - p.fade ? (1 - f) / p.fade : 1;
      this.col[i * 4] = p.r; this.col[i * 4 + 1] = p.gg; this.col[i * 4 + 2] = p.b; this.col[i * 4 + 3] = p.a * Math.min(1, a) * Math.min(1, p.age * 12);
      this.siz[i] = p.s0 + (p.s1 - p.s0) * f; this.til[i] = p.tile; this.rot[i] = p.rot;
    }
    const g = this.points.geometry;
    g.setDrawRange(0, n);
    for (const k of ['position', 'color', 'size', 'tile', 'rot']) g.attributes[k].needsUpdate = true;
    this.points.material.uniforms.uScale.value = this.game.renderer.domElement.height * 0.5 / Math.tan(this.game.camera.fov * Math.PI / 360);
  }
}
