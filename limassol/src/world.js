// Limassol: coast, old town, Molos promenade, the marina, the ports, Akrotiri,
// Germasogeia, Amathus and Kourion — plus the shops, the lights and the sea.
import * as THREE from 'three';
import { G, rand, pick, clamp, mulberry32 } from './state.js';
import { mat, mergeGeoms, makePalmGeometries, makeSignTexture, makePerson } from './models.js';

export const COAST = 810;
const ROADS_X = [-1800, -1400, -1000, -700, -400, -100, 200, 500, 800, 1100, 1400, 1700, 2000, 2300, 2600, 2900, 3100];
const ROADS_Z = [-600, -420, -240, -60, 120, 300, 470, 620, 700];
const ROAD_W = 13;
const MAP = { x0: -2600, x1: 3200, z0: -900, z1: 1600, w: 1000, h: 700 };

const PALETTE = {
  stucco: [0xf0e4cb, 0xf4ece0, 0xe8d7b8, 0xf6efe3],
  modern: [0xe9ece9, 0xdde4e6, 0xf1f0ea],
  hotel: [0xf3efe4, 0xe9e2d3],
  glass: [0x9fb6c4, 0xb6c7d1],
  port: [0xb7bec1, 0xc7ccce],
};

function tex(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

function facadeTexture(style, seed) {
  const rnd = mulberry32(seed);
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const x = c.getContext('2d');
  const e = document.createElement('canvas');
  e.width = 256; e.height = 256;
  const ex = e.getContext('2d');
  ex.fillStyle = '#000';
  ex.fillRect(0, 0, 256, 256);

  if (style === 'glass') {
    x.fillStyle = '#2c4a5c';
    x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        const lit = rnd() < 0.3;
        x.fillStyle = lit ? '#f2d7a0' : `rgb(${52 + rnd() * 40},${92 + rnd() * 45},${116 + rnd() * 45})`;
        x.fillRect(i * 64 + 3, j * 64 + 3, 58, 58);
        if (lit) { ex.fillStyle = '#ffd9a0'; ex.fillRect(i * 64 + 3, j * 64 + 3, 58, 58); }
      }
    }
    x.strokeStyle = '#1a2f3c';
    x.lineWidth = 5;
    for (let i = 0; i <= 4; i++) {
      x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, 256); x.stroke();
      x.beginPath(); x.moveTo(0, i * 64); x.lineTo(256, i * 64); x.stroke();
    }
  } else if (style === 'hotel') {
    x.fillStyle = '#efe8d8';
    x.fillRect(0, 0, 256, 256);
    for (let j = 0; j < 4; j++) {
      x.fillStyle = 'rgba(0,0,0,.08)';
      x.fillRect(0, j * 64 + 52, 256, 12);
      for (let i = 0; i < 4; i++) {
        const lit = rnd() < 0.3;
        x.fillStyle = lit ? '#ffe1a8' : '#2c3d48';
        x.fillRect(i * 64 + 12, j * 64 + 14, 40, 34);
        if (lit) { ex.fillStyle = '#ffd9a0'; ex.fillRect(i * 64 + 12, j * 64 + 14, 40, 34); }
        x.strokeStyle = '#b9b0a0';
        x.lineWidth = 3;
        x.strokeRect(i * 64 + 8, j * 64 + 40, 48, 12);
      }
    }
  } else if (style === 'port') {
    x.fillStyle = '#b7bec1';
    x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i += 10) {
      x.fillStyle = i % 20 === 0 ? 'rgba(0,0,0,.08)' : 'rgba(255,255,255,.06)';
      x.fillRect(i, 0, 5, 256);
    }
    for (let j = 0; j < 2; j++) {
      x.fillStyle = '#4a5a63';
      x.fillRect(0, j * 128 + 20, 256, 60);
      ex.fillStyle = 'rgba(255,214,150,.3)';
      ex.fillRect(0, j * 128 + 20, 256, 60);
    }
  } else {
    x.fillStyle = style === 'modern' ? '#e7eae6' : '#efe2c6';
    x.fillRect(0, 0, 256, 256);
    for (let j = 0; j < 4; j++) {
      for (let i = 0; i < 4; i++) {
        const lit = rnd() < 0.26;
        x.fillStyle = lit ? '#f7dca4' : '#31434d';
        x.fillRect(i * 64 + 16, j * 64 + 18, 32, 30);
        if (lit) { ex.fillStyle = '#ffd9a0'; ex.fillRect(i * 64 + 16, j * 64 + 18, 32, 30); }
        if (style === 'stucco') {
          x.fillStyle = '#8a7a62';
          x.fillRect(i * 64 + 10, j * 64 + 18, 5, 30);
          x.fillRect(i * 64 + 49, j * 64 + 18, 5, 30);
          x.fillStyle = 'rgba(0,0,0,.12)';
          x.fillRect(i * 64 + 6, j * 64 + 50, 52, 5);
        } else {
          x.strokeStyle = 'rgba(255,255,255,.5)';
          x.lineWidth = 2;
          x.strokeRect(i * 64 + 14, j * 64 + 16, 36, 34);
        }
      }
    }
  }
  return { map: tex(c), emissiveMap: tex(e) };
}

function scaleBoxUV(geo, su, sv) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
}

function boxMesh(w, h, d, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function cellKey(x, z) { return Math.floor(x / 100) + ',' + Math.floor(z / 100); }

function rayBox(o, d, c, max) {
  let tmin = 0;
  let tmax = max;
  const lo = [c.x - c.hw, 0, c.z - c.hd];
  const hi = [c.x + c.hw, c.h, c.z + c.hd];
  const oo = [o.x, o.y, o.z];
  const dd = [d.x, d.y, d.z];
  for (let a = 0; a < 3; a++) {
    if (Math.abs(dd[a]) < 1e-6) {
      if (oo[a] < lo[a] || oo[a] > hi[a]) return -1;
    } else {
      let t1 = (lo[a] - oo[a]) / dd[a];
      let t2 = (hi[a] - oo[a]) / dd[a];
      if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return -1;
    }
  }
  return tmin;
}

function radialTexture(inner, outer) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, inner);
  g.addColorStop(0.55, inner);
  g.addColorStop(1, outer);
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildWorld(scene) {
  const W = {
    scene,
    colliders: [],
    grid: new Map(),
    buildings: [],
    shops: [],
    routes: [],
    landmarks: [],
    coastZ: COAST,
    interior: null,
    timeName: 'sunset',
    facadeMats: [],
    lampMats: [],
    platformList: [
      { x0: 280, x1: 900, z0: 790, z1: 1010, y: 0.6 },
      { x0: -700, x1: 240, z0: 800, z1: 1080, y: 0.4 },
      { x0: -1900, x1: -900, z0: 850, z1: 1230, y: 0.4 },
    ],
  };
  G.world = W;

  W.districtAt = (x, z) => {
    if (x > 280 && x < 950 && z > 780) return 'Limassol Marina';
    if (x < -700 && z > 780) return 'Limassol Port';
    if (x > 2700) return 'Amathus';
    if (x > 1450) return 'Germasogeia';
    if (x < -700) return 'Zakaki';
    if (z > 700) return 'Molos Promenade';
    if (x < 100 && z > 350) return 'Old Town';
    return 'City Centre';
  };

  W.groundY = (x, z) => {
    for (const p of W.platformList) if (x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1) return p.y;
    return 0;
  };

  W.isWater = (x, z) => {
    if (x > -2580 && x < -1780 && z > 1120 && z < 1520) return true;
    if (z <= COAST) return false;
    for (const p of W.platformList) if (x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1) return false;
    return true;
  };

  W.addCollider = (x, z, hw, hd, h = 20) => {
    const c = { x, z, hw, hd, h };
    W.colliders.push(c);
    const key = cellKey(x, z);
    if (!W.grid.has(key)) W.grid.set(key, []);
    W.grid.get(key).push(c);
    return c;
  };

  W.collide = (x, z, r = 0.4) => {
    const cx = Math.floor(x / 100);
    const cz = Math.floor(z / 100);
    for (let i = cx - 1; i <= cx + 1; i++) {
      for (let j = cz - 1; j <= cz + 1; j++) {
        const list = W.grid.get(i + ',' + j);
        if (!list) continue;
        for (const c of list) {
          if (Math.abs(x - c.x) < c.hw + r && Math.abs(z - c.z) < c.hd + r) return c;
        }
      }
    }
    return null;
  };

  W.rayHit = (origin, dir, maxDist) => {
    let best = maxDist;
    const steps = Math.min(24, Math.ceil(maxDist / 80));
    const seen = new Set();
    for (let s = 0; s <= steps; s++) {
      const px = origin.x + dir.x * (s / steps) * maxDist;
      const pz = origin.z + dir.z * (s / steps) * maxDist;
      const gx = Math.floor(px / 100);
      const gz = Math.floor(pz / 100);
      for (let i = gx - 1; i <= gx + 1; i++) {
        for (let j = gz - 1; j <= gz + 1; j++) {
          const key = i + ',' + j;
          if (seen.has(key)) continue;
          seen.add(key);
          const list = W.grid.get(key);
          if (!list) continue;
          for (const c of list) {
            const t = rayBox(origin, dir, c, best);
            if (t >= 0 && t < best) best = t;
          }
        }
      }
    }
    return best;
  };

  W.districtAt = (x, z) => {
    if (x > 280 && x < 950 && z > 780) return 'Limassol Marina';
    if (x < -700 && z > 780) return 'Limassol Port';
    if (x > 2700) return 'Amathus';
    if (x > 1450) return 'Germasogeia';
    if (x < -700) return 'Zakaki';
    if (z > 700) return 'Molos Promenade';
    if (x < 100 && z > 350) return 'Old Town';
    return 'City Centre';
  };

  W.groundY = (x, z) => {
    for (const p of W.platformList) if (x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1) return p.y;
    return 0;
  };

  buildSky(W, scene);
  buildGround(W, scene);
  buildRoads(W, scene);
  buildCity(W, scene);
  buildShops(W, scene);
  buildLandmarks(W, scene);
  buildPalms(W, scene);
  buildInterior(W, scene);
  buildRoutes(W);
  bakeMap(W);

  W.tick = (dt) => {
    W.waterNormal.offset.x += dt * 0.004;
    W.waterNormal.offset.y += dt * 0.0022;
    W.clouds.forEach((c, i) => {
      c.position.x += dt * (1.4 + i * 0.12);
      if (c.position.x > 3000) c.position.x = -3000;
    });
    if (G.player) {
      const p = G.player.pos;
      W.sun.position.set(p.x + 220, 320, p.z + 140);
      W.sun.target.position.set(p.x, 0, p.z);
      W.sun.target.updateMatrixWorld();
    }
  };

  W.setTime = (name) => setTime(W, name);
  W.setTime(G.timeName);
  return W;
}

// ---------------------------------------------------------------- sky & light
function buildSky(W, scene) {
  const uniforms = {
    top: { value: new THREE.Color(0x2f5f8a) },
    bottom: { value: new THREE.Color(0xf3b07a) },
  };
  const m = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = clamp(normalize(vP).y * 1.6, 0.0, 1.0); gl_FragColor = vec4(mix(bottom, top, pow(h, 0.75)), 1.0); }',
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  W.sky = new THREE.Mesh(new THREE.SphereGeometry(4600, 24, 16), m);
  W.sky.frustumCulled = false;
  scene.add(W.sky);
  W.skyUniforms = uniforms;

  W.hemi = new THREE.HemisphereLight(0xbfd8e6, 0x6b5a44, 1.0);
  scene.add(W.hemi);
  W.ambient = new THREE.AmbientLight(0xffffff, 0.25);
  scene.add(W.ambient);

  W.sun = new THREE.DirectionalLight(0xffb26b, 2.4);
  W.sun.position.set(220, 320, 140);
  W.sun.castShadow = true;
  W.sun.shadow.mapSize.set(2048, 2048);
  W.sun.shadow.camera.near = 10;
  W.sun.shadow.camera.far = 900;
  W.sun.shadow.camera.left = -160;
  W.sun.shadow.camera.right = 160;
  W.sun.shadow.camera.top = 160;
  W.sun.shadow.camera.bottom = -160;
  W.sun.shadow.bias = -0.0004;
  scene.add(W.sun);
  scene.add(W.sun.target);

  W.sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: radialTexture('#fff3d0', '#ffb347'),
    transparent: true,
    depthWrite: false,
    fog: false,
  }));
  W.sunSprite.scale.set(420, 420, 1);
  W.sunSprite.position.set(-1200, 380, 2600);
  scene.add(W.sunSprite);

  W.clouds = [];
  const cloudMat = mat(0xf7f4ee, { rough: 1, transparent: true, opacity: 0.5, emissive: 0xffffff, ei: 0.05 });
  for (let i = 0; i < 14; i++) {
    const g = new THREE.Group();
    for (let k = 0; k < 4; k++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(rand(28, 60), 7, 5), cloudMat);
      s.position.set(rand(-60, 60), rand(-6, 6), rand(-30, 30));
      s.scale.y = 0.45;
      g.add(s);
    }
    g.position.set(rand(-2800, 2800), rand(230, 360), rand(-500, 1600));
    scene.add(g);
    W.clouds.push(g);
  }

  scene.fog = new THREE.Fog(0xd9a06a, 200, 1800);
}

function setTime(W, name) {
  W.timeName = name;
  G.timeName = name;
  const sky = W.skyUniforms || { top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() } };
  if (name === 'day') {
    sky.top.value.set(0x2f7cba); sky.bottom.value.set(0xd9edf4);
    W.hemi.color.set(0xd6ecff); W.hemi.groundColor.set(0x8a7a60); W.hemi.intensity = 1.1;
    W.sun.color.set(0xfff2d8); W.sun.intensity = 2.8;
    W.ambient.intensity = 0.35;
    W.scene.fog.color.set(0xcfe4ea);
    W.scene.fog.near = 260; W.scene.fog.far = 2400;
    W.sunSprite.position.set(600, 1500, 1800);
    W.sunSprite.material.color.set(0xfffbe8);
    W.sunSprite.scale.set(300, 300, 1);
  } else if (name === 'night') {
    sky.top.value.set(0x050b18); sky.bottom.value.set(0x1a3550);
    W.hemi.color.set(0x2b4a70); W.hemi.groundColor.set(0x0a1016); W.hemi.intensity = 0.45;
    W.sun.color.set(0x6f8fc4); W.sun.intensity = 0.35;
    W.ambient.intensity = 0.12;
    W.scene.fog.color.set(0x0b1724);
    W.scene.fog.near = 120; W.scene.fog.far = 1300;
    W.sunSprite.position.set(-900, 300, 2600);
    W.sunSprite.material.color.set(0xbfd4ff);
    W.sunSprite.scale.set(150, 150, 1);
  } else {
    sky.top.value.set(0x2f5f8a); sky.bottom.value.set(0xf3b07a);
    W.hemi.color.set(0xbfd8e6); W.hemi.groundColor.set(0x6b5a44); W.hemi.intensity = 1.0;
    W.sun.color.set(0xffb26b); W.sun.intensity = 2.4;
    W.ambient.intensity = 0.22;
    W.scene.fog.color.set(0xd9a06a);
    W.scene.fog.near = 200; W.scene.fog.far = 1800;
    W.sunSprite.position.set(-1200, 380, 2600);
    W.sunSprite.material.color.set(0xffffff);
    W.sunSprite.scale.set(420, 420, 1);
  }
  if (name === 'night') {
    sky.top.value.set(0x050b18); sky.bottom.value.set(0x1a3550);
    W.hemi.color.set(0x2b4a70); W.hemi.groundColor.set(0x0a1016); W.hemi.intensity = 0.45;
    W.sun.color.set(0x6f8fc4); W.sun.intensity = 0.35;
    W.ambient.intensity = 0.12;
    W.scene.fog.color.set(0x0b1724);
    W.scene.fog.near = 120; W.scene.fog.far = 1300;
    W.sunSprite.position.set(-900, 300, 2600);
    W.sunSprite.material.color.set(0xbfd4ff);
    W.sunSprite.scale.set(150, 150, 1);
  }
  const lit = name === 'night' ? 1.15 : name === 'sunset' ? 0.5 : 0.12;
  for (const m of W.facadeMats) m.emissiveIntensity = lit;
  for (const m of W.lampMats) m.emissiveIntensity = name === 'day' ? 0.05 : 1.6;
}

// ---------------------------------------------------------------- ground & sea
function buildGround(W, scene) {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(6200, 2000), mat(0x9c9a86, { rough: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(300, -0.03, -100);
  ground.receiveShadow = true;
  scene.add(ground);

  const beach = new THREE.Mesh(new THREE.PlaneGeometry(6400, 170), mat(0xd8c49a, { rough: 1 }));
  beach.rotation.x = -Math.PI / 2;
  beach.position.set(300, 0.02, 735);
  beach.receiveShadow = true;
  scene.add(beach);

  const prom = new THREE.Mesh(new THREE.PlaneGeometry(2350, 80), mat(0xd7d0c0, { rough: 0.95 }));
  prom.rotation.x = -Math.PI / 2;
  prom.position.set(320, 0.07, 742);
  prom.receiveShadow = true;
  scene.add(prom);

  const edge = boxMesh(2350, 0.3, 1.4, mat(0xe9e2d2), 320, 0.12, 782);
  scene.add(edge);

  // water with a gently moving normal map
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const x = c.getContext('2d');
  const img = x.createImageData(256, 256);
  for (let i = 0; i < 256 * 256; i++) {
    const px = i % 256;
    const py = Math.floor(i / 256);
    const nx = Math.sin(px * 0.19) * 0.5 + Math.sin(py * 0.11) * 0.5;
    const ny = Math.cos(py * 0.17) * 0.5 + Math.sin(px * 0.13) * 0.5;
    img.data[i * 4] = 128 + nx * 40;
    img.data[i * 4 + 1] = 128 + ny * 40;
    img.data[i * 4 + 2] = 245;
    img.data[i * 4 + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const normal = new THREE.CanvasTexture(c);
  normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
  normal.repeat.set(110, 110);

  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x0d5d70, roughness: 0.14, metalness: 0.55, normalMap: normal,
    normalScale: new THREE.Vector2(0.5, 0.5), transparent: true, opacity: 0.95,
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(9000, 5000), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(300, -0.06, 3300);
  water.receiveShadow = true;
  scene.add(water);
  W.water = water;
  W.waterNormal = new THREE.CanvasTexture(c);
  W.waterNormal.wrapS = W.waterNormal.wrapT = THREE.RepeatWrapping;
  W.waterNormal.repeat.set(90, 90);
  // use the same texture on the material
  waterMaterialFix(W);

  // Akrotiri salt lake
  const lake = new THREE.Mesh(new THREE.PlaneGeometry(820, 410), new THREE.MeshStandardMaterial({ color: 0xb9a9a0, roughness: 0.12, metalness: 0.4 }));
  lake.rotation.x = -Math.PI / 2;
  lake.position.set(-2180, 0.06, 1320);
  scene.add(lake);
  const pink = mat(0xf08ca0, { rough: 0.8 });
  for (let i = 0; i < 26; i++) {
    const f = new THREE.Group();
    f.add(boxMesh(0.5, 0.5, 0.7, pink, 0, 0.6, 0));
    f.add(boxMesh(0.06, 1.1, 0.06, pink, 0, 0.2, 0));
    f.position.set(-2400 + rand(0, 420), 0.1, 1180 + rand(0, 280));
    f.scale.setScalar(rand(0.8, 1.3));
    scene.add(f);
  }

  for (const p of W.platformList) {
    const g = boxMesh(p.x1 - p.x0, p.y + 1, p.z1 - p.z0, mat(0xa9a596, { rough: 0.9 }), (p.x0 + p.x1) / 2, (p.y - 1) / 2, (p.z0 + p.z1) / 2);
    scene.add(g);
  }
}

function waterMaterialFix(W) {
  if (W.water && W.water.material) {
    W.water.material.normalMap = W.waterNormal;
    W.water.material.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- roads
function buildRoads(W, scene) {
  const asphalt = mat(0x3a3b3d, { rough: 0.95 });
  const sideMat = mat(0xb8b2a4, { rough: 1 });
  const lineMat = mat(0xe8e6dc, { rough: 0.8 });
  const geos = [];
  const sides = [];
  const lines = [];

  const addRoad = (x1, z1, x2, z2) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    if (len < 1) return;
    const ang = Math.atan2(x2 - x1, z2 - z1);
    const g = new THREE.BoxGeometry(ROAD_W, 0.08, len);
    g.rotateY(ang);
    g.translate((x1 + x2) / 2, 0.04, (z1 + z2) / 2);
    geos.push(g);
    for (const s of [-1, 1]) {
      const sg = new THREE.BoxGeometry(3.4, 0.12, len);
      sg.rotateY(ang);
      sg.translate((x1 + x2) / 2 + Math.cos(ang) * s * (ROAD_W / 2 + 1.7), 0.06, (z1 + z2) / 2 - Math.sin(ang) * s * (ROAD_W / 2 + 1.7));
      sides.push(sg);
    }
    for (let t = 6; t < len - 6; t += 14) {
      const lg = new THREE.BoxGeometry(0.24, 0.03, 3.2);
      lg.rotateY(ang);
      const k = t / len;
      lg.translate(x1 + (x2 - x1) * k, 0.1, z1 + (z2 - z1) * k);
      lines.push(lg);
    }
  };

  for (const x of ROADS_X) addRoad(x, -700, x, 700);
  for (const z of ROADS_Z) addRoad(-1900, z, 3100, z);

  const roadMesh = new THREE.Mesh(mergeGeoms(geos), asphalt);
  roadMesh.receiveShadow = true;
  scene.add(roadMesh);
  const sideMesh = new THREE.Mesh(mergeGeoms(sides), sideMat);
  sideMesh.receiveShadow = true;
  scene.add(sideMesh);
  scene.add(new THREE.Mesh(mergeGeoms(lines), lineMat));
  W.roads = { x: ROADS_X, z: ROADS_Z, width: ROAD_W };
}

// ---------------------------------------------------------------- city blocks
function buildCity(W, scene) {
  const buckets = { stucco: [], modern: [], hotel: [], glass: [], port: [] };
  const mats = { stucco: [], modern: [], hotel: [], glass: [], port: [] };
  const roofs = [];
  const rnd = mulberry32(20261206);

  for (const style of Object.keys(buckets)) {
    const t = facadeTexture(style, 1000 + style.length * 37);
    for (const col of PALETTE[style]) {
      const m = new THREE.MeshStandardMaterial({
        map: t.map,
        emissiveMap: t.emissiveMap,
        emissive: 0xffc47a,
        emissiveIntensity: 0.3,
        color: col,
        roughness: style === 'glass' ? 0.25 : 0.85,
        metalness: style === 'glass' ? 0.45 : 0.05,
      });
      m.userData.style = style;
      mats[style].push(m);
      W.facadeMats.push(m);
    }
  }

  const addBuilding = (x, z, w, d, h, style, ci = 0) => {
    const g = new THREE.BoxGeometry(w, h, d);
    scaleBoxUV(g, Math.max(w, d) / 3.4, h / 3.2);
    g.translate(x, h / 2, z);
    const mi = ci % mats[style].length;
    if (!mats[style][mi].userData.geos) mats[style][mi].userData.geos = [];
    mats[style][mi].userData.geos.push(g);
    const roof = new THREE.BoxGeometry(w + 0.6, 0.5, d + 0.6);
    roof.translate(x, h + 0.2, z);
    roofs.push(roof);
    if (rnd() < 0.3) {
      const tank = new THREE.BoxGeometry(w * 0.22, 1.7, d * 0.22);
      tank.translate(x + rand(-w * 0.2, w * 0.2), h + 1.1, z + rand(-d * 0.2, d * 0.2));
      roofs.push(tank);
    }
    W.buildings.push({ x, z, w, d, h, style });
    W.addCollider(x, z, w / 2, d / 2, h);
  };

  for (let i = 0; i < ROADS_X.length - 1; i++) {
    for (let j = 0; j < ROADS_Z.length - 1; j++) {
      const x0 = ROADS_X[i] + ROAD_W / 2 + 8;
      const x1 = ROADS_X[i + 1] - ROAD_W / 2 - 8;
      const z0 = ROADS_Z[j] + ROAD_W / 2 + 8;
      const z1 = ROADS_Z[j + 1] - ROAD_W / 2 - 8;
      if (x1 - x0 < 26 || z1 - z0 < 26) continue;
      const cz = (z0 + z1) / 2;
      const cx = (x0 + x1) / 2;
      if (cz > 590) continue;
      const district = W.districtAt(cx, cz);
      let style = 'stucco';
      let hMin = 9;
      let hMax = 17;
      if (district === 'City Centre' || district === 'Old Town') { style = rnd() < 0.6 ? 'modern' : 'stucco'; hMin = 12; hMax = 36; }
      if (district === 'Germasogeia') { style = 'hotel'; hMin = 18; hMax = 58; }
      if (district === 'Zakaki') { style = 'modern'; hMin = 10; hMax = 22; }
      if (district === 'Amathus') { style = 'stucco'; hMin = 6; hMax = 12; }
      const count = (district === 'City Centre' || district === 'Old Town') ? 2 + Math.floor(rnd() * 2.2) : 1 + Math.floor(rnd() * 2.4);
      for (let k = 0; k < count; k++) {
        const w = Math.min(x1 - x0, rand(20, 46));
        const d = Math.min(z1 - z0, rand(18, 40));
        if (w < 8 || d < 8) continue;
        const lx = rand(x0 + w / 2, Math.max(x0 + w / 2, x1 - w / 2));
        const lz = rand(z0 + d / 2, Math.max(z0 + d / 2, z1 - d / 2));
        addBuilding(lx, lz, w, d, rand(hMin, hMax), style, Math.floor(rnd() * 4));
      }
    }
  }

  for (const style of Object.keys(buckets)) {
    for (const m of mats[style]) {
      if (!m.userData.geos || !m.userData.geos.length) continue;
      const merged = new THREE.Mesh(mergeGeoms(m.userData.geos), m);
      merged.castShadow = true;
      merged.receiveShadow = true;
      scene.add(merged);
      m.userData.geos = null;
    }
  }
  scene.add(new THREE.Mesh(mergeGeoms(roofs), mat(0xb9b2a2, { rough: 1 })));
}

// ---------------------------------------------------------------- shops
function buildShops(W, scene) {
  const spots = [
    [-300, 718, 0, 'SOUVLAKI EXPRESS', 'food'],
    [-120, 718, 0, 'PERIPTERO 24', 'food'],
    [90, 718, 0, 'GELATO', 'food'],
    [300, 718, 0, 'FISH TAVERNA', 'food'],
    [520, 718, 0, 'SOUVENIRS', 'shop'],
    [740, 718, 0, 'CAFE MOLOS', 'food'],
    [980, 718, 0, 'BAKERY', 'food'],
    [-520, 674, 0, 'PHARMACY', 'shop'],
    [-200, 674, 0, 'ELECTRONICS', 'shop'],
    [180, 674, 0, 'SUPERMARKET', 'shop'],
    [1300, 674, 0, 'PHONE SHOP', 'shop'],
    [1900, 674, 0, 'GUNS & AMMO', 'gun'],
    [2400, 674, 0, 'KIOSK', 'shop'],
    [-60, 452, 0, 'MEZE HOUSE', 'food'],
    [760, 452, 0, 'CAR RENTAL', 'shop'],
  ];
  for (const [x, z, yaw, name, kind] of spots) {
    if (W.collide(x, z, 4.4)) continue;
    makeShopFront(W, scene, x, z, yaw, name, kind);
  }
}

function makeShopFront(W, scene, x, z, yaw, name, kind) {
  const g = new THREE.Group();
  g.position.set(x, W.groundY(x, z), z);
  g.rotation.y = yaw;
  const wall = mat(pick([0xf2e6cd, 0xf6efe0, 0xe6d3b0]), { rough: 0.9 });
  g.add(boxMesh(7.2, 4.0, 3.6, wall, 0, 2.0, 0));
  g.add(boxMesh(5.6, 2.1, 0.12, mat(0x18323c, { rough: 0.1, metal: 0.7, transparent: true, opacity: 0.75 }), 0, 1.6, 1.82));
  const signTex = makeSignTexture(name, '#111820', '#f2b544', kind === 'gun' ? 'AMMO · ROCKETS' : 'OPEN');
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 1.5), new THREE.MeshBasicMaterial({ map: signTex, transparent: true }));
  sign.position.set(0, 3.35, 1.83);
  g.add(sign);
  const awn = boxMesh(6.7, 0.16, 1.3, mat(pick([0xc4552f, 0x2f7d4f, 0x2b5d8a]), { rough: 0.85 }), 0, 2.62, 2.15);
  awn.rotation.x = -0.22;
  g.add(awn);
  g.add(boxMesh(1.7, 2.5, 0.14, mat(0x2a1d15), 0, 1.25, 1.84));
  scene.add(g);
  W.addCollider(x, z, 2.2, 1.9, 4);
  const fx = x + Math.sin(yaw) * 3.4;
  const fz = z + Math.cos(yaw) * 3.4;
  W.shops.push({ x: fx, z: fz, name, kind, yaw, cool: 0 });
}

// ---------------------------------------------------------------- landmarks
function buildLandmarks(W, scene) {
  const stone = mat(0xcdbf9d, { rough: 0.95 });

  // Limassol Castle
  const cx = -160;
  const cz = 650;
  scene.add(boxMesh(26, 14, 22, stone, cx, 7, cz));
  for (const [dx, dz] of [[-13, -11], [13, -11], [-13, 11], [13, 11]]) {
    scene.add(boxMesh(3.6, 18, 3.6, stone, cx + dx, 9, cz + dz));
    scene.add(boxMesh(4.6, 1.2, 4.6, stone, cx + dx, 18.6, cz + dz));
  }
  for (let i = -11; i <= 11; i += 4.4) {
    scene.add(boxMesh(1.8, 1.8, 1.6, stone, cx + i, 15, cz - 11));
    scene.add(boxMesh(1.8, 1.8, 1.6, stone, cx + i, 15, cz + 11));
  }
  W.addCollider(cx, cz, 13, 11, 16);
  W.landmarks.push({ x: cx, z: cz, name: 'Limassol Castle' });

  // Molos sculpture
  const arc = new THREE.Mesh(new THREE.TorusGeometry(7, 0.8, 8, 24, Math.PI), mat(0xf4f1e8, { rough: 0.6 }));
  arc.position.set(430, 7.5, 750);
  arc.castShadow = true;
  scene.add(arc);
  scene.add(boxMesh(4, 0.8, 4, mat(0xdad4c6), 430, 0.4, 750));

  // Marina towers
  const glassMat = W.facadeMats.find((m) => m.userData.style === 'glass') || mat(0x9fb6c4, { rough: 0.3, metal: 0.5 });
  const towers = [[400, 880, 22, 64], [620, 910, 26, 92], [820, 870, 20, 76]];
  for (const [tx, tz, tw, th] of towers) {
    const geo = new THREE.BoxGeometry(tw, th, tw);
    scaleBoxUV(geo, tw / 3.4, th / 3.2);
    geo.translate(tx, th / 2 + 0.6, tz);
    const m = new THREE.Mesh(geo, glassMat);
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
    scene.add(boxMesh(tw + 1, 0.8, tw + 1, mat(0xdfe4e2), tx, 0.9, tz));
    W.addCollider(tx, tz, tw / 2, tw / 2, th);
  }
  for (let i = 0; i < 4; i++) {
    scene.add(boxMesh(150, 0.35, 3, mat(0xcbb894), 380 + i * 120, 0.8, 960));
    scene.add(boxMesh(150, 0.35, 3, mat(0xcbb894), 380 + i * 120, 0.8, 1000));
  }
  W.landmarks.push({ x: 620, z: 900, name: 'Limassol Marina' });

  // Old Port cranes and warehouses
  for (let i = 0; i < 4; i++) {
    const px = -620 + i * 200;
    const pz = 930;
    scene.add(boxMesh(1.6, 24, 1.6, mat(0xe0b13c, { rough: 0.8 }), px - 5, 12, pz));
    scene.add(boxMesh(1.6, 24, 1.6, mat(0xe0b13c, { rough: 0.8 }), px + 5, 12, pz));
    scene.add(boxMesh(30, 1.8, 1.8, mat(0xe0b13c, { rough: 0.8 }), px, 24, pz));
    W.addCollider(px, pz, 8, 2, 24);
  }
  for (const [wx, wz, ww] of [[-480, 1010, 60], [-150, 1030, 50], [120, 1000, 40]]) {
    scene.add(boxMesh(ww, 12, 26, mat(0xc3c8c9, { rough: 0.9 }), wx, 6.4, wz));
    scene.add(boxMesh(ww + 1, 0.8, 27, mat(0x8f9598), wx, 12.3, wz));
    W.addCollider(wx, wz, ww / 2, 13, 12);
  }
  W.landmarks.push({ x: -500, z: 960, name: 'Old Port' });

  // Amathus ruins
  for (let i = 0; i < 8; i++) {
    const px = 2860 + (i % 4) * 16;
    const pz = 740 + Math.floor(i / 4) * 18;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 9, 8), mat(0xd8ccb2, { rough: 0.95 }));
    col.position.set(px, 4.5, pz);
    col.castShadow = true;
    scene.add(col);
    scene.add(boxMesh(3.4, 0.8, 3.4, mat(0xcfc2a6), px, 0.4, pz));
    W.addCollider(px, pz, 1.4, 1.4, 9);
  }
  W.landmarks.push({ x: 2900, z: 750, name: 'Amathus ruins' });

  // New Port: container stacks
  const cCols = [0xb23a2a, 0x2b5d8a, 0xd9a441, 0x2f7d4f, 0x6a4c93];
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 4; c++) {
      const px = -1700 + c * 26;
      const pz = 950 + r * 34;
      const stack = r % 3 === 0 ? 2 : 1;
      for (let k = 0; k < stack; k++) {
        scene.add(boxMesh(12, 2.6, 12, mat(cCols[(r + c) % 5], { rough: 0.85 }), px, 1.7 + k * 2.7, pz));
      }
      W.addCollider(px, pz, 6, 6, 3);
    }
  }

  // Kourion on its cliff
  const cliff = new THREE.Mesh(new THREE.CylinderGeometry(70, 95, 24, 10), mat(0xb7a887, { rough: 1 }));
  cliff.position.set(-2300, 11, 1040);
  cliff.receiveShadow = true;
  scene.add(cliff);
  for (let i = 0; i < 6; i++) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 8, 8), mat(0xe4d9c2, { rough: 0.95 }));
    col.position.set(-2340 + (i % 3) * 12, 27, 1020 + Math.floor(i / 3) * 12);
    col.castShadow = true;
    scene.add(col);
  }
  W.addCollider(-2300, 1040, 70, 70, 24);
  W.landmarks.push({ x: -2300, z: 1040, name: 'Kourion' });

  // hills behind the city
  for (let i = 0; i < 8; i++) {
    const hill = new THREE.Mesh(new THREE.ConeGeometry(rand(180, 340), rand(90, 190), 7), mat(0x5f7355, { rough: 1 }));
    hill.position.set(-1800 + i * 520, 40, -1350 - rand(0, 400));
    scene.add(hill);
  }

  const signTex = makeSignTexture('LIMASSOL', '#0d1a1e', '#f7f0e2');
  const big = new THREE.Mesh(new THREE.PlaneGeometry(150, 36), new THREE.MeshBasicMaterial({ map: signTex, transparent: true }));
  big.position.set(-620, 130, -1050);
  scene.add(big);
}

function buildPalms(W, scene) {
  const { trunk, crown } = makePalmGeometries();
  const spots = [];
  for (let x = -700; x < 1460; x += 24) {
    spots.push([x + rand(-4, 4), 722 + rand(-2, 2)]);
    if (Math.random() < 0.6) spots.push([x + rand(-4, 4), 786 + rand(-2, 2)]);
  }
  for (let x = 1500; x < 2900; x += 30) spots.push([x, 706 + rand(-2, 2)]);
  for (let i = 0; i < 40; i++) spots.push([rand(-1800, 3000), rand(-600, 600)]);

  const t = new THREE.InstancedMesh(trunk, mat(0x7a6144, { rough: 1 }), spots.length);
  const c = new THREE.InstancedMesh(crown, mat(0x2f6b3f, { rough: 0.9 }), spots.length);
  t.castShadow = true;
  c.castShadow = true;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  spots.forEach(([x, z], i) => {
    const sc = rand(0.8, 1.25);
    p.set(x, W.groundY(x, z), z);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand(0, 6.28));
    s.set(sc, sc * rand(0.9, 1.15), sc);
    m.compose(p, q, s);
    t.setMatrixAt(i, m);
    c.setMatrixAt(i, m);
  });
  scene.add(t);
  scene.add(c);
  W.palms = spots;
}

function buildInterior(W, scene) {
  const g = new THREE.Group();
  const wall = mat(0xe8dfcb, { rough: 0.95 });
  const floorMesh = boxMesh(20, 0.2, 16, mat(0xc9bfa9, { rough: 0.9 }), 0, 0, 0);
  floorMesh.receiveShadow = true;
  g.add(floorMesh);
  g.add(boxMesh(20, 4, 0.4, wall, 0, 2, -8));
  g.add(boxMesh(20, 4, 0.4, wall, 0, 2, 8));
  g.add(boxMesh(0.4, 4, 16, wall, -10, 2, 0));
  g.add(boxMesh(0.4, 4, 16, wall, 10, 2, 0));
  g.add(boxMesh(20, 0.3, 16, mat(0xf2ead8, { rough: 1 }), 0, 4.1, 0));
  // counter and register
  g.add(boxMesh(9, 1.15, 1.3, mat(0x7a5238, { rough: 0.8 }), 0, 0.58, -6));
  g.add(boxMesh(9.2, 0.12, 1.5, mat(0xcaa87a, { rough: 0.7 }), 0, 1.2, -6));
  g.add(boxMesh(0.8, 0.45, 0.6, mat(0x2b2f33), 2.4, 1.5, -6));
  g.add(boxMesh(0.6, 0.25, 0.06, mat(0x9fe8c0, { emissive: 0x66ffb0, ei: 1.2 }), 2.4, 1.62, -5.66));
  // shelves and stock
  for (let i = 0; i < 4; i++) {
    g.add(boxMesh(0.8, 3, 7, mat(0xb0a58f, { rough: 0.9 }), -8.6, 1.5, 0));
  }
  for (let i = 0; i < 5; i++) {
    g.add(boxMesh(1.6, 0.25, 2.2, mat(0xd8d0bd), -8.6, 0.6 + i * 0.55, 0));
  }
  for (let i = 0; i < 6; i++) {
    g.add(boxMesh(1.2, 1.0, 1.2, mat(pick([0xc4552f, 0xd9a441, 0x2f7d4f]), { rough: 0.9 }), -2 + i * 1.6, 0.5, -3.5));
  }
  const clerk = makePerson({ shirt: 0x2f7d4f, pants: 0x22282f });
  clerk.group.position.set(-1.6, 0, -6.7);
  g.add(clerk.group);
  const signTex = makeSignTexture('LIMASSOL MINI MARKET', '#111820', '#f2b544', 'OPEN 24 HOURS');
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(11, 2.9), new THREE.MeshBasicMaterial({ map: signTex, transparent: true }));
  sign.position.set(0, 3.0, -7.7);
  g.add(sign);
  g.add(boxMesh(2.4, 2.6, 0.2, mat(0x2a1d15), 0, 1.3, 7.85));
  const l1 = new THREE.PointLight(0xffe6c0, 60, 34, 2);
  l1.position.set(0, 3.6, 0);
  g.add(l1);
  const l2 = new THREE.PointLight(0xffe6c0, 40, 30, 2);
  l2.position.set(4, 3.6, 4);
  g.add(l2);
  for (let i = 0; i < 3; i++) {
    g.add(boxMesh(5, 0.08, 1.2, mat(0xfff4dd, { emissive: 0xffe6c0, ei: 2 }), -6 + i * 6, 4.0, 0));
  }
  g.position.set(9000, 0, 9000);
  scene.add(g);
  W.interior = {
    group: g,
    spawn: { x: 9000, z: 9005.5 },
    register: { x: 9002.4, z: 8994.2 },
    door: { x: 9000, z: 9007.4 },
    bounds: { x0: 8991, x1: 9009, z0: 8993, z1: 9007 },
  };
}

function buildRoutes(W) {
  const rnd = mulberry32(7);
  for (let k = 0; k < 70; k++) {
    const i = 1 + Math.floor(rnd() * (ROADS_X.length - 2));
    const j = 1 + Math.floor(rnd() * (ROADS_Z.length - 2));
    const x0 = ROADS_X[i - 1];
    const x1 = ROADS_X[i];
    const z0 = ROADS_Z[j - 1];
    const z1 = ROADS_Z[j];
    if (z1 > 700) continue;
    W.routes.push([{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }]);
  }
}

function bakeMap(W) {
  const c = document.createElement('canvas');
  c.width = MAP.w;
  c.height = MAP.h;
  const x = c.getContext('2d');
  const X = (wx) => (wx - MAP.x0) / (MAP.x1 - MAP.x0) * MAP.w;
  const Z = (wz) => (wz - MAP.z0) / (MAP.z1 - MAP.z0) * MAP.h;
  x.fillStyle = '#c9bda1';
  x.fillRect(0, 0, MAP.w, MAP.h);
  x.fillStyle = '#1c6a7c';
  x.fillRect(0, Z(COAST), MAP.w, MAP.h - Z(COAST));
  x.fillStyle = '#9fb4b2';
  x.fillRect(X(-2580), Z(1120), X(-1780) - X(-2580), Z(1520) - Z(1120));
  x.fillStyle = '#a9a596';
  for (const p of W.platformList) x.fillRect(X(p.x0), Z(p.z0), X(p.x1) - X(p.x0), Z(p.z1) - Z(p.z0));
  x.strokeStyle = '#57575a';
  x.lineWidth = 3;
  for (const rx of ROADS_X) {
    x.beginPath(); x.moveTo(X(rx), Z(-700)); x.lineTo(X(rx), Z(700)); x.stroke();
  }
  for (const rz of ROADS_Z) {
    x.beginPath(); x.moveTo(X(-1900), Z(rz)); x.lineTo(X(3100), Z(rz)); x.stroke();
  }
  x.fillStyle = '#8b8578';
  for (const b of W.buildings) {
    x.fillRect(X(b.x - b.w / 2), Z(b.z - b.d / 2), Math.max(2, X(b.x + b.w / 2) - X(b.x - b.w / 2)), Math.max(2, Z(b.z + b.d / 2) - Z(b.z - b.d / 2)));
  }
  x.fillStyle = '#f2b544';
  for (const s of W.shops) x.fillRect(X(s.x) - 2, Z(s.z) - 2, 5, 5);
  x.fillStyle = '#e8a33a';
  for (const l of W.landmarks) {
    x.beginPath(); x.arc(X(l.x), Z(l.z), 4, 0, 6.283); x.fill();
  }
  W.map = { canvas: c, X, Z };
}
