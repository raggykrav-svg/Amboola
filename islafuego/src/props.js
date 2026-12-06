// Props for challenges and free roam: light beams, emoji badges, checkpoint rings, eggs, giant bowling pins,
// stunt ramps, a giant dino-burger and tourists for the tour car. All built from code, no extra files.
import * as THREE from 'three';
import { TAU } from './util.js';

export const beamTime = { value: 0 };

// a soft column of light that can be seen from far away
export function beamMaterial(color, strength = 0.6) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uTime: beamTime, uK: { value: strength } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uColor; uniform float uTime; uniform float uK; varying vec2 vUv;
      void main(){
        float a = pow(1.0 - vUv.y, 1.6) * (0.7 + 0.3 * sin(vUv.y * 24.0 - uTime * 3.0));
        a *= smoothstep(0.0, 0.03, vUv.y) * uK;
        gl_FragColor = vec4(uColor * a, a);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
}
export function beam(color, h = 60, r = 1.6, strength = 0.6) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 20, 1, true), beamMaterial(color, strength));
  m.geometry.translate(0, h / 2, 0);
  m.renderOrder = 6; m.frustumCulled = true;
  return m;
}

// a round badge with an emoji, for sprites (beacons, map icons)
const badgeCache = new Map();
export function badgeTexture(emoji, ring = '#f06a1c', bg = '#fff6e2') {
  const key = emoji + ring + bg;
  if (badgeCache.has(key)) return badgeCache.get(key);
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 7, 0, TAU); g.fillStyle = bg; g.fill();
  g.lineWidth = 10; g.strokeStyle = ring; g.stroke();
  g.font = '68px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","Twemoji Mozilla",sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(emoji, S / 2, S / 2 + 5);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  badgeCache.set(key, t);
  return t;
}
export function badgeSprite(emoji, ring, size = 6) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTexture(emoji, ring), transparent: true, depthWrite: false }));
  s.scale.setScalar(size); s.renderOrder = 7;
  return s;
}
// a text label sprite (FINISH, STOP 2…)
export function labelSprite(text, color = '#fff6e2', bg = 'rgba(15,95,90,.9)', h = 2.2) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  const font = '900 64px Nunito, system-ui, sans-serif';
  g.font = font;
  const w = Math.ceil(g.measureText(text).width) + 56;
  c.width = w; c.height = 100;
  g.font = font; g.fillStyle = bg;
  const r = 26; g.beginPath(); g.moveTo(r, 4); g.arcTo(w - 4, 4, w - 4, 96, r); g.arcTo(w - 4, 96, 4, 96, r); g.arcTo(4, 96, 4, 4, r); g.arcTo(4, 4, w - 4, 4, r); g.fill();
  g.lineWidth = 6; g.strokeStyle = color; g.stroke();
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, 54);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
  s.scale.set(h * w / 100, h, 1); s.renderOrder = 7;
  return s;
}

// ---------------------------------------------------------------- checkpoint ring
const ringGeo = {};
export function ring(r, finish = false) {
  const k = r.toFixed(1);
  const geo = ringGeo[k] || (ringGeo[k] = new THREE.TorusGeometry(r, 0.42, 10, 48));
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: finish ? '#ffd23f' : '#ff7a1f', transparent: true, opacity: 0.95, depthWrite: false });
  const t = new THREE.Mesh(geo, mat); g.add(t);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(r - 0.3, 40), new THREE.MeshBasicMaterial({ color: finish ? '#fff3a0' : '#ffb070', transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }));
  g.add(disc);
  if (finish) { const l = labelSprite('FINISH', '#1d2220', '#ffd23f', 2.4); l.position.y = r + 2; g.add(l); }
  g.userData = { torus: t, disc, mat };
  return g;
}

// ---------------------------------------------------------------- eggs
export function eggGeometry(h = 0.9, r = 0.33, seg = 20) {
  const pts = [];
  for (let i = 0; i <= 18; i++) {
    const a = i / 18 * Math.PI;
    const y = -Math.cos(a);                       // -1 bottom .. 1 top
    const rad = Math.sin(a) * r * (1 - 0.16 * y);  // a bit narrower at the top
    pts.push(new THREE.Vector2(Math.max(rad, 0.0005), (y + 1) / 2 * h));
  }
  return new THREE.LatheGeometry(pts, seg);
}
let goldMat = null;
export function goldenEgg() {
  goldMat = goldMat || new THREE.MeshStandardMaterial({ color: '#ffc72e', metalness: 0.55, roughness: 0.25, emissive: '#7a4a00', emissiveIntensity: 0.55 });
  const m = new THREE.Mesh(eggGeometry(0.95, 0.36), goldMat);
  m.castShadow = true;
  return m;
}
const spotTex = {};
export function spottedEgg(base = '#cfe9b0', spot = '#5c8a3a') {
  const k = base + spot;
  if (!spotTex[k]) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 64;
    const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 128, 64);
    g.fillStyle = spot;
    let s = 7;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 26; i++) { g.beginPath(); g.ellipse(rnd() * 128, 6 + rnd() * 52, 2 + rnd() * 5, 2 + rnd() * 4, rnd() * 3, 0, TAU); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping;
    spotTex[k] = new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, emissive: base, emissiveIntensity: 0.12 });
  }
  const m = new THREE.Mesh(eggGeometry(1.2, 0.48), spotTex[k]);
  m.castShadow = true;
  return m;
}

// ---------------------------------------------------------------- giant bowling pin (with worried eyes)
let pinGeo = null, pinMat = null, eyeW = null, eyeB = null;
export function bowlingPin() {
  if (!pinGeo) {
    const P = [[0, 0], [0.3, 0], [0.42, 0.18], [0.52, 0.62], [0.5, 0.95], [0.4, 1.3], [0.27, 1.62], [0.21, 1.82], [0.24, 2.0], [0.28, 2.22], [0.25, 2.42], [0.15, 2.58], [0.0, 2.64]];
    pinGeo = new THREE.LatheGeometry(P.map(([r, y]) => new THREE.Vector2(r * 1.15, y)), 18);
    const pos = pinGeo.attributes.position, col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const red = (y > 1.5 && y < 1.6) || (y > 1.68 && y < 1.76);
      col[i * 3] = red ? 0.85 : 0.97; col[i * 3 + 1] = red ? 0.12 : 0.96; col[i * 3 + 2] = red ? 0.1 : 0.93;
    }
    pinGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    pinGeo.computeVertexNormals();
    pinMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35 });
    eyeW = new THREE.MeshBasicMaterial({ color: '#ffffff' }); eyeB = new THREE.MeshBasicMaterial({ color: '#111111' });
  }
  const g = new THREE.Group();
  const body = new THREE.Mesh(pinGeo, pinMat); body.castShadow = true; g.add(body);
  for (const s of [1, -1]) {
    const w = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), eyeW); w.position.set(0.1 * s, 2.24, 0.24); w.scale.z = 0.5; g.add(w);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), eyeB); b.position.set(0.1 * s, 2.24, 0.29); g.add(b);
  }
  return g;
}

// ---------------------------------------------------------------- stunt ramp
let rampMats = null;
function stripes(a, b, w = 128, h = 128, n = 8, diag = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b;
  const s = w / n;
  for (let i = -n; i < n * 2; i += 2) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s + s, 0); g.lineTo(i * s + s + (diag ? h : 0), h); g.lineTo(i * s + (diag ? h : 0), h); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function arrows() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const g = c.getContext('2d'); g.fillStyle = '#e8641c'; g.fillRect(0, 0, 128, 256);
  g.fillStyle = '#fff3d6';
  for (let k = 0; k < 3; k++) { const y = 30 + k * 80; g.beginPath(); g.moveTo(24, y + 50); g.lineTo(64, y); g.lineTo(104, y + 50); g.lineTo(84, y + 50); g.lineTo(64, y + 26); g.lineTo(44, y + 50); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// corners: bottom y at the four corners (start-left, start-right, end-left, end-right) so the ramp sits on the terrain
export function rampMesh(L, W, H, yBase = [0, 0, 0, 0]) {
  if (!rampMats) {
    rampMats = [
      new THREE.MeshStandardMaterial({ map: arrows(), roughness: 0.7 }),
      new THREE.MeshStandardMaterial({ map: stripes('#ffcf2e', '#1d2220', 256, 64, 10), roughness: 0.6 }),
    ];
  }
  const hw = W / 2;
  // local frame: x across, z along (0 at the low edge, L at the high edge)
  const v = [
    [-hw, yBase[0], 0], [hw, yBase[1], 0], [-hw, yBase[2], L], [hw, yBase[3], L],                // bottom
    [-hw, yBase[2] + H, L], [hw, yBase[3] + H, L],                                                 // top edge
  ];
  const pos = [], uv = [], groups = [];
  const tri = (a, b, c, ua, ub, uc) => { pos.push(...v[a], ...v[b], ...v[c]); uv.push(...ua, ...ub, ...uc); };
  // top slope (material 0): 0,1,5,4
  tri(0, 5, 1, [0, 0], [1, 1], [1, 0]); tri(0, 4, 5, [0, 0], [0, 1], [1, 1]);
  groups.push([0, 6, 0]);
  // sides and back (material 1)
  tri(0, 2, 4, [0, 0], [L / 3, 0], [L / 3, H / 3]);            // left
  tri(1, 5, 3, [0, 0], [L / 3, H / 3], [L / 3, 0]);            // right
  tri(2, 3, 5, [0, 0], [W / 3, 0], [W / 3, H / 3]); tri(2, 5, 4, [0, 0], [W / 3, H / 3], [0, H / 3]);   // back
  groups.push([6, 12, 1]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  for (const [s, c, m] of groups) geo.addGroup(s, c, m);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, rampMats);
  mesh.castShadow = true; mesh.receiveShadow = true;
  // the slope triangles, in local space, for the ground lookups
  mesh.userData.top = [[v[0], v[5], v[1]], [v[0], v[4], v[5]]];
  return mesh;
}

// ---------------------------------------------------------------- a giant dino-burger for Big Rex
export function burger() {
  const g = new THREE.Group();
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, ...o });
  const bun = M('#d99a45'), patty = M('#5a2e16'), cheese = M('#ffcc2a'), lettuce = M('#5fbf3a'), tomato = M('#e0402a'), seed = M('#fff6d8');
  const add = (geo, m, y, s = [1, 1, 1]) => { const o = new THREE.Mesh(geo, m); o.position.y = y; o.scale.set(...s); o.castShadow = true; g.add(o); return o; };
  add(new THREE.CylinderGeometry(1.0, 0.92, 0.32, 24), bun, 0.16);
  add(new THREE.CylinderGeometry(1.08, 1.08, 0.3, 24), patty, 0.46);
  const ch = add(new THREE.BoxGeometry(1.75, 0.06, 1.75), cheese, 0.63); ch.rotation.y = 0.5;
  add(new THREE.CylinderGeometry(1.14, 1.14, 0.08, 14), lettuce, 0.7);
  add(new THREE.CylinderGeometry(0.95, 0.95, 0.1, 18), tomato, 0.78);
  add(new THREE.SphereGeometry(1.02, 24, 12, 0, TAU, 0, Math.PI / 2), bun, 0.83, [1, 0.62, 1]);
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4, r = 0.25 + (i % 4) * 0.17;
    const s = add(new THREE.SphereGeometry(0.05, 6, 4), seed, 0, [1, 0.5, 1.6]);
    const y = 0.83 + Math.sqrt(Math.max(0, 1 - (r / 1.02) ** 2)) * 1.02 * 0.62;
    s.position.set(Math.cos(a) * r, y + 0.01, Math.sin(a) * r); s.rotation.y = a;
  }
  return g;
}

// ---------------------------------------------------------------- a seated tourist (feet at the origin, facing +z)
const SHIRTS = ['#ff6f91', '#4fb3ff', '#ffd23f', '#8ee34a', '#c084fc', '#ff9b3d'];
export function tourist(i = 0) {
  const g = new THREE.Group();
  const M = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 });
  const skin = M(['#f2c19a', '#c98d62', '#8a5a3a', '#f5d0b5'][i % 4]), shirt = M(SHIRTS[i % SHIRTS.length]), pants = M('#3b4a6b');
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.3, 4, 10), shirt); torso.position.set(0, 1.25, -0.02); g.add(torso);
  const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.42), pants); thigh.position.set(0, 0.95, 0.18); g.add(thigh);
  const shin = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.5, 0.14), pants); shin.position.set(0, 0.68, 0.38); g.add(shin);
  const head = new THREE.Group(); head.position.set(0, 1.68, 0); g.add(head);
  head.add(new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), skin));
  for (const s of [1, -1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), M('#111')); e.position.set(0.06 * s, 0.03, 0.15); head.add(e); }
  if (i % 3 === 0) { // sun hat
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 18), M('#f3e2b0')); b.position.y = 0.12; head.add(b);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.14, 14), M('#f3e2b0')); c.position.y = 0.2; head.add(c);
  } else if (i % 3 === 1) { // cap
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.175, 12, 6, 0, TAU, 0, 1.3), M(SHIRTS[(i + 2) % 6])); c.position.y = 0.03; head.add(c);
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 0.16), M(SHIRTS[(i + 2) % 6])); v.position.set(0, 0.07, 0.2); head.add(v);
  }
  // a camera around the neck
  const cam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.08), M('#222')); cam.position.set(0, 1.2, 0.2); g.add(cam);
  const arms = new THREE.Group(); arms.position.set(0, 1.45, 0); g.add(arms);
  for (const s of [1, -1]) { const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.32, 3, 8), shirt); a.position.set(0.25 * s, -0.12, 0.08); a.rotation.x = -0.6; arms.add(a); }
  g.userData = { head, arms };
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
