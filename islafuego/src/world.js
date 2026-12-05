// The island: terrain, roads, park buildings, plants, water, lava, smoke and sky, built from the exported
// Blender files (assets/island, assets/parks, assets/world), plus the ground and collision queries every
// moving thing uses. Game axes: x east, y up, z south (blender y = -z).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, smoothstep, SpatialHash, segDist, rng, noise2, fbm2 } from './util.js';

const ASSET = './assets/';
let gltfLoader = null;
export function loader() {
  if (!gltfLoader) {
    const draco = new DRACOLoader();
    draco.setDecoderPath('./vendor/three/examples/jsm/libs/draco/gltf/');
    gltfLoader = new GLTFLoader();
    gltfLoader.setDRACOLoader(draco);
  }
  return gltfLoader;
}
export const loadGLB = url => new Promise((res, rej) => loader().load(url, g => res(g), undefined, rej));
const loadBin = async url => { const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); return r.arrayBuffer(); };
const loadJSON = async url => { const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); };

// parks.blend gives every building a box collider, but the Visitor Centre's glass hall and its fountain are
// six-sided: their boxes stuck out past the slanted sides (invisible walls, and only a 1 m slit beside each
// wing) and fell short at the hall's two points. These are their real outlines, measured from the meshes, in
// the box's own frame (x across, z along, metres from its centre); 'cols' are the entrance canopy's columns
// (x, z, half-width, height). They are used only while the box keeps the size it had when they were measured
// ('h'); a box that was changed in Blender stays a box.
const OUTLINES = {
  COL_vc_hall: {
    h: [26, 23], pts: [[0, -26], [22.5, -13], [22.5, 13], [0, 26], [-22.5, 13], [-22.5, -13]],
    cols: [[-10, 29, 0.5, 9], [10, 29, 0.5, 9], [-10, 37, 0.5, 9], [10, 37, 0.5, 9]],
  },
  COL_vc_fountain: { h: [9, 9], pts: [[0, -9], [7.8, -4.5], [7.8, 4.5], [0, 9], [-7.8, 4.5], [-7.8, -4.5]] },
};

// ------------------------------------------------------------------ shared textures
function noiseTexture(size = 256, seed = 7) {
  const data = new Uint8Array(size * size * 4);
  const R = rng(seed);
  const off = [R() * 100, R() * 100, R() * 100, R() * 100];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4;
    // tileable: sample noise on a torus-ish wrap by blending
    for (let c = 0; c < 4; c++) {
      const f = [4, 8, 16, 32][c];
      const u = x / size * f, v = y / size * f;
      // periodic value noise: wrap lattice coordinates by f
      const n = periodicFbm(u + off[c], v + off[c], f);
      data[i + c] = clamp(Math.round(n * 255), 0, 255);
    }
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
function periodicNoise(x, y, p) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const w = (a) => ((a % p) + p) % p;
  const h = (a, b) => { let k = Math.imul(w(a), 374761393) + Math.imul(w(b), 668265263); k = Math.imul(k ^ (k >>> 13), 1274126177); return ((k ^ (k >>> 16)) >>> 0) / 4294967296; };
  const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function periodicFbm(x, y, p) {
  let s = 0, a = 0.5, f = 1, n = 0;
  for (let o = 0; o < 4; o++) { s += a * periodicNoise(x * f, y * f, p * f); n += a; f *= 2; a *= 0.5; }
  return s / n;
}

// ------------------------------------------------------------------ the world
export class World {
  constructor(ctx) {
    this.ctx = ctx;                     // { scene, renderer, quality }
    this.scene = ctx.scene;
    this.time = 0;
    this.groundCache = { y: 0, nx: 0, ny: 1, nz: 0, kind: 'terrain', onRoad: false };
    this.boxes = []; this.walls = []; this.polys = []; this.trunks = new SpatialHash(24);
    this.colHash = new SpatialHash(32);
    this.surfHash = new SpatialHash(16);
    this.waterHash = new SpatialHash(24);
    this.lavaHash = new SpatialHash(24);
    this.roadHash = new SpatialHash(32);
    this.updaters = [];
    this.uniforms = {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(-0.68, 0.62, -0.39).normalize() },
      uSunColor: { value: new THREE.Color(1.0, 0.94, 0.85) },
      uHorizon: { value: new THREE.Color('#c6ecf7') },
      uZenith: { value: new THREE.Color('#1f6fd0') },
      uNoise: { value: noiseTexture() },
      uGlitch: { value: 0 },
    };
  }

  async load(progress = () => {}) {
    const q = this.ctx.quality;
    progress('Reading the island…', 0.05);
    const [terrainBuf, island, parks, worldInfo] = await Promise.all([
      loadBin(ASSET + 'island/terrain.bin'), loadJSON(ASSET + 'island/island.json'),
      loadJSON(ASSET + 'parks/parks.json'), loadJSON(ASSET + 'world/world.json'),
    ]);
    this.island = island; this.parksInfo = parks; this.info = worldInfo;
    this.markers = { ...island.markers, ...parks.markers };
    if (worldInfo.sun) this.uniforms.uSunDir.value.fromArray(worldInfo.sun.dir).normalize();
    this.parseTerrain(terrainBuf);
    this.addColliders(parks);
    this.addSurfaces(island, parks);
    this.markPlatforms();
    this.indexRoads(island.roads);
    progress('Shaping the ground…', 0.15);
    this.buildSky();
    this.buildLights();
    this.buildTerrainMesh();
    this.buildOcean();
    progress('Loading roads, water and the volcano…', 0.25);
    const [roads, water, volcano] = await Promise.all([
      loadGLB(ASSET + 'island/roads.glb'), loadGLB(ASSET + 'island/water.glb'), loadGLB(ASSET + 'island/volcano.glb'),
    ]);
    this.setupRoads(roads.scene);
    this.setupWater(water.scene);
    this.setupVolcano(volcano.scene);
    progress('Building the park…', 0.45);
    const park = await loadGLB(ASSET + 'parks/parks.glb');
    this.setupPark(park.scene);
    this.cutRoadGaps(park.scene);
    progress('Growing the jungle…', 0.6);
    const [vegGlb, vegBuf] = await Promise.all([loadGLB(ASSET + 'island/veg.glb'), loadBin(ASSET + 'island/veg.bin')]);
    this.setupVegetation(vegGlb.scene, vegBuf);
    progress('Island ready', 0.7);
  }

  // ---------------------------------------------------------------- terrain data
  parseTerrain(buf) {
    const dv = new DataView(buf);
    const magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
    if (magic !== 'IFT2') throw new Error('terrain.bin: unexpected format ' + magic);
    const NF = dv.getUint32(4, true), NC = dv.getUint32(8, true);
    const size = dv.getFloat32(12, true), origin = dv.getFloat32(16, true);
    const hmin = dv.getFloat32(20, true), hs = dv.getFloat32(24, true);
    const q = new Uint16Array(buf, 28, NF * NF);
    const H = new Float32Array(NF * NF);
    for (let i = 0; i < H.length; i++) H[i] = hmin + q[i] * hs;
    const cOff = 28 + NF * NF * 2;
    const C = new Uint8Array(buf, cOff, NC * NC * 3);
    this.T = { NF, NC, size, origin, step: size / (NF - 1), cstep: size / (NC - 1), H, C };
  }
  // height of the terrain triangles at (x, z); each cell is split from its north-west to its south-east corner
  terrainH(x, z) {
    const T = this.T;
    let gx = (x - T.origin) / T.step, gz = (z - T.origin) / T.step;
    const n = T.NF - 1;
    if (gx < 0 || gz < 0 || gx > n || gz > n) return -60;
    let i = Math.floor(gx), j = Math.floor(gz);
    if (i >= n) i = n - 1; if (j >= n) j = n - 1;
    const u = gx - i, v = gz - j, H = T.H, NF = T.NF, k = j * NF + i;
    const h00 = H[k], h10 = H[k + 1], h01 = H[k + NF], h11 = H[k + NF + 1];
    if (u >= v) return h00 + (h10 - h00) * u + (h11 - h10) * v;
    return h00 + (h11 - h01) * u + (h01 - h00) * v;
  }
  terrainNormal(x, z, out = new THREE.Vector3()) {
    const T = this.T;
    let gx = (x - T.origin) / T.step, gz = (z - T.origin) / T.step;
    const n = T.NF - 1;
    if (gx < 0 || gz < 0 || gx > n || gz > n) return out.set(0, 1, 0);
    let i = Math.floor(gx), j = Math.floor(gz);
    if (i >= n) i = n - 1; if (j >= n) j = n - 1;
    const u = gx - i, v = gz - j, H = T.H, NF = T.NF, k = j * NF + i, s = T.step;
    const h00 = H[k], h10 = H[k + 1], h01 = H[k + NF], h11 = H[k + NF + 1];
    let dx, dz;
    if (u >= v) { dx = (h10 - h00) / s; dz = (h11 - h10) / s; } else { dx = (h11 - h01) / s; dz = (h01 - h00) / s; }
    return out.set(-dx, 1, -dz).normalize();
  }
  // a smoother normal for looks (vertex normals)
  gridNormal(i, j, out) {
    const T = this.T, NF = T.NF, H = T.H;
    const i0 = Math.max(0, i - 1), i1 = Math.min(NF - 1, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(NF - 1, j + 1);
    const dx = (H[j * NF + i1] - H[j * NF + i0]) / ((i1 - i0) * T.step);
    const dz = (H[j1 * NF + i] - H[j0 * NF + i]) / ((j1 - j0) * T.step);
    return out.set(-dx, 1, -dz).normalize();
  }
  // boxes with a floor on top (the helipad, decks) are platforms: you can step, roll or drive up onto them
  markPlatforms() {
    for (const b of this.boxes) {
      const top = b.y + b.hy;
      const g = this.groundAt(b.x, b.z, top + 0.5);
      if (g.kind !== 'terrain' && Math.abs(g.y - top) < 0.45 && b.hy < 1.5) b.platform = true;
    }
  }
  // flatten the ground under park floors that sit on it (plaza, helipad pad), so nothing pokes through
  flattenUnder(tris) {
    const T = this.T;
    for (const t of tris) {
      const xs = t.map(p => p[0]), zs = t.map(p => p[2]);
      const i0 = Math.max(0, Math.floor((Math.min(...xs) - T.origin) / T.step) - 1), i1 = Math.min(T.NF - 1, Math.ceil((Math.max(...xs) - T.origin) / T.step) + 1);
      const j0 = Math.max(0, Math.floor((Math.min(...zs) - T.origin) / T.step) - 1), j1 = Math.min(T.NF - 1, Math.ceil((Math.max(...zs) - T.origin) / T.step) + 1);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = T.origin + i * T.step, z = T.origin + j * T.step;
        const h = triHeight(t, x, z, 2.5);
        if (h === null) continue;
        const k = j * T.NF + i;
        T.H[k] = Math.min(T.H[k], h - 0.08);
      }
    }
  }

  // ---------------------------------------------------------------- colliders, surfaces, roads
  addColliders(parks) {
    for (const b of parks.boxes) {
      const c = Math.cos(b.yaw), s = Math.sin(b.yaw);
      // game yaw: blender rotates x toward y (north); in game, north is -z, so the box's local x axis is (c, -s)
      const box = { name: b.name, x: b.c[0], y: b.c[1], z: b.c[2], hx: b.h[0], hy: b.h[1], hz: b.h[2], ax: c, az: -s, bx: s, bz: c, on: true, kind: 'box' };
      box.r = Math.hypot(box.hx, box.hz);
      const o = OUTLINES[b.name];
      if (o && Math.abs(box.hx - o.h[0]) < 0.6 && Math.abs(box.hz - o.h[1]) < 0.6) {
        const W = (lx, lz) => [box.x + lx * box.ax + lz * box.bx, box.z + lx * box.az + lz * box.bz];
        const y0 = box.y - box.hy;
        this.addPoly(b.name, o.pts.map(([lx, lz]) => W(lx, lz)), y0, box.y + box.hy);
        for (const [lx, lz, w, h] of o.cols || []) this.addPoly(b.name + '_column', [[-w, -w], [w, -w], [w, w], [-w, w]].map(([u, v]) => W(lx + u, lz + v)), y0, y0 + h);
        continue;
      }
      this.boxes.push(box);
      this.colHash.insert(box, box.x, box.z, box.r);
    }
    for (const w of parks.walls) {
      const wall = { name: w.name, ax: w.a[0], az: w.a[1], bx: w.b[0], bz: w.b[1], y0: w.y0, y1: w.y1, on: true, kind: 'wall' };
      this.walls.push(wall);
      const mx = (wall.ax + wall.bx) / 2, mz = (wall.az + wall.bz) / 2;
      this.colHash.insert(wall, mx, mz, Math.hypot(wall.bx - wall.ax, wall.bz - wall.az) / 2 + 1);
    }
  }
  // a solid convex outline [[x, z], …] from y0 to y1: walls all round, and anything inside is pushed out
  addPoly(name, pts, y0, y1) {
    let x = 0, z = 0, area = 0;
    pts.forEach(([px, pz], i) => { const [qx, qz] = pts[(i + 1) % pts.length]; x += px / pts.length; z += pz / pts.length; area += px * qz - qx * pz; });
    const r = Math.max(...pts.map(([px, pz]) => Math.hypot(px - x, pz - z)));
    const poly = { name, pts, sgn: Math.sign(area) || 1, x, z, r, y0, y1, on: true, kind: 'poly' };
    this.polys.push(poly);
    this.colHash.insert(poly, x, z, r + 0.5);
  }
  addSurfaces(island, parks) {
    const add = (tri, kind) => {
      const xs = tri.map(p => p[0]), zs = tri.map(p => p[2]);
      const it = { tri, kind, minY: Math.min(...tri.map(p => p[1])), maxY: Math.max(...tri.map(p => p[1])) };
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
      this.surfHash.insert(it, cx, cz, Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) / 2 + 0.5);
    };
    for (const t of island.decks) add(t, 'deck');
    const ground = [];
    for (const f of parks.floors) {
      for (const t of f.tris) add(t, f.name);
      // floors that lie on the ground: flatten the terrain under them
      const ys = f.tris.flat().map(p => p[1]);
      const y = ys.reduce((a, b) => a + b, 0) / ys.length;
      const c = f.tris.flat();
      const cx = c.reduce((a, p) => a + p[0], 0) / c.length, cz = c.reduce((a, p) => a + p[2], 0) / c.length;
      const th = this.terrainH(cx, cz);
      if (Math.abs(th - y) < 4 && !/dock/.test(f.name)) ground.push(...f.tris);
    }
    this.flattenUnder(ground);
  }
  indexRoads(roads) {
    this.roads = roads;
    for (const r of roads) {
      const P = r.pts;
      r.segs = [];
      for (let k = 0; k < P.length - 1; k++) {
        const a = P[k], b = P[k + 1];
        if (Math.hypot(a[0] - b[0], a[2] - b[2]) > 20) continue;
        const s = { road: r, k, ax: a[0], az: a[2], ay: a[1], bx: b[0], bz: b[2], by: b[1], hw: r.w / 2 };
        r.segs.push(s);
        this.roadHash.insert(s, (s.ax + s.bx) / 2, (s.az + s.bz) / 2, Math.hypot(s.bx - s.ax, s.bz - s.az) / 2 + 6);
      }
    }
  }
  // nearest road: { d, seg, t, x, z, y }
  nearestRoad(x, z, maxD = 40, expand = true) {
    let best = null;
    const list = this.roadHash.query(x, z, maxD, this._rq || (this._rq = []));
    for (const s of list) {
      const r = segDist(x, z, s.ax, s.az, s.bx, s.bz);
      if (r.d <= maxD && (!best || r.d < best.d)) best = { d: r.d, seg: s, t: r.t, x: r.qx, z: r.qz, y: lerp(s.ay, s.by, r.t), road: s.road };
    }
    if (!best && expand && maxD < 600) return this.nearestRoad(x, z, maxD * 3, true);
    return best;
  }
  onRoad(x, z) {
    const list = this.roadHash.query(x, z, 8, this._rq2 || (this._rq2 = []));
    for (const s of list) if (segDist(x, z, s.ax, s.az, s.bx, s.bz).d < s.hw + 0.6) return true;
    return false;
  }

  // the highest ground at (x, z) that is not above yRef + step: terrain, bridge decks, park floors
  groundAt(x, z, yRef = 1e9, step = 1.2) {
    const g = this.groundCache;
    let y = this.terrainH(x, z), kind = 'terrain', tri = null;
    const list = this.surfHash.query(x, z, 0, this._sq || (this._sq = []));
    for (const s of list) {
      if (s.minY > yRef + step) continue;
      const h = triHeight(s.tri, x, z, 0);
      if (h !== null && h > y && h <= yRef + step) { y = h; kind = s.kind; tri = s.tri; }
    }
    g.y = y; g.kind = kind;
    if (tri) { const n = triNormal(tri); g.nx = n[0]; g.ny = n[1]; g.nz = n[2]; }
    else { const n = this.terrainNormal(x, z, this._tn || (this._tn = new THREE.Vector3())); g.nx = n.x; g.ny = n.y; g.nz = n.z; }
    return g;
  }
  // the water surface at (x, z): the sea (0), a river or the crater lake; -1e9 when there is none
  waterAt(x, z) {
    let w = -1e9;
    const list = this.waterHash.query(x, z, 0, this._wq || (this._wq = []));
    for (const s of list) { const h = triHeight(s.tri, x, z, 0.3); if (h !== null && h > w) w = h; }
    if (w < 0 && this.terrainH(x, z) < 0.4) w = 0;
    return w;
  }

  // the lava surface at (x, z) (crater lake and the flows down the volcano); -1e9 when there is none
  lavaAt(x, z) {
    let w = -1e9;
    const list = this.lavaHash.query(x, z, 0, this._lq || (this._lq = []));
    for (const s of list) { const h = triHeight(s.tri, x, z, 0.5); if (h !== null && h > w) w = h; }
    return w;
  }
  // index a mesh's triangles (world space) in a spatial hash
  addTris(o, hash) {
    o.updateMatrixWorld(true);
    const g = o.geometry, P = g.attributes.position, I = g.index;
    const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
    const n = I ? I.count : P.count;
    for (let k = 0; k < n; k += 3) {
      const ia = I ? I.getX(k) : k, ib = I ? I.getX(k + 1) : k + 1, ic = I ? I.getX(k + 2) : k + 2;
      A.fromBufferAttribute(P, ia).applyMatrix4(o.matrixWorld); B.fromBufferAttribute(P, ib).applyMatrix4(o.matrixWorld); C.fromBufferAttribute(P, ic).applyMatrix4(o.matrixWorld);
      const tri = [[A.x, A.y, A.z], [B.x, B.y, B.z], [C.x, C.y, C.z]];
      const x0 = Math.min(A.x, B.x, C.x), x1 = Math.max(A.x, B.x, C.x), z0 = Math.min(A.z, B.z, C.z), z1 = Math.max(A.z, B.z, C.z);
      hash.insert({ tri }, (x0 + x1) / 2, (z0 + z1) / 2, Math.max(x1 - x0, z1 - z0) / 2 + 0.5);
    }
  }

  // push a vertical cylinder (x, z, r, from y0 to y1) out of the static colliders; returns the total push
  collide(x, z, r, y0, y1, out = { x: 0, z: 0, hit: false, nx: 0, nz: 0, what: null }) {
    out.x = 0; out.z = 0; out.hit = false; out.what = null;
    const list = this.colHash.query(x, z, r + 2, this._cq || (this._cq = []));
    let px = x, pz = z;
    for (const c of list) {
      if (!c.on) continue;
      if (c.kind === 'box') {
        if (y1 < c.y - c.hy || y0 > c.y + c.hy) continue;
        if (c.platform && y0 + 0.8 > c.y + c.hy) continue;     // low enough to step up onto it
        const dx = px - c.x, dz = pz - c.z;
        const lx = dx * c.ax + dz * c.az, lz = dx * c.bx + dz * c.bz;
        const cx = clamp(lx, -c.hx, c.hx), cz = clamp(lz, -c.hz, c.hz);
        let ex = lx - cx, ez = lz - cz;
        let d = Math.hypot(ex, ez);
        if (d >= r) continue;
        let nx, nz, pen;
        if (d > 1e-4) { nx = ex / d; nz = ez / d; pen = r - d; }
        else {
          // centre inside the box: leave by the nearest face
          const fx = c.hx - Math.abs(lx), fz = c.hz - Math.abs(lz);
          if (fx < fz) { nx = Math.sign(lx) || 1; nz = 0; pen = fx + r; } else { nx = 0; nz = Math.sign(lz) || 1; pen = fz + r; }
        }
        const wx = nx * c.ax + nz * c.bx, wz = nx * c.az + nz * c.bz;
        px += wx * pen; pz += wz * pen;
        out.hit = true; out.nx = wx; out.nz = wz; out.what = c;
      } else if (c.kind === 'poly') {
        if (y1 < c.y0 || y0 > c.y1) continue;
        // nearest edge, and are we inside (left of every edge, for the outline's winding)?
        const P = c.pts, n = P.length;
        let bd = 1e9, qx = 0, qz = 0, inside = true;
        for (let i = 0; i < n; i++) {
          const a = P[i], b = P[(i + 1) % n];
          if (((b[0] - a[0]) * (pz - a[1]) - (b[1] - a[1]) * (px - a[0])) * c.sgn < 0) inside = false;
          const s = segDist(px, pz, a[0], a[1], b[0], b[1]);
          if (s.d < bd) { bd = s.d; qx = s.qx; qz = s.qz; }
        }
        if (!inside && bd >= r) continue;
        let nx = px - qx, nz = pz - qz;
        const L = Math.hypot(nx, nz);
        if (L > 1e-4) { nx /= L; nz /= L; if (inside) { nx = -nx; nz = -nz; } }
        else { nx = px - c.x; nz = pz - c.z; const L2 = Math.hypot(nx, nz) || 1; nx /= L2; nz /= L2; }
        const pen = inside ? bd + r : r - bd;
        px += nx * pen; pz += nz * pen;
        out.hit = true; out.nx = nx; out.nz = nz; out.what = c;
      } else {
        if (y1 < c.y0 || y0 > c.y1) continue;
        const s = segDist(px, pz, c.ax, c.az, c.bx, c.bz);
        if (s.d >= r) continue;
        let nx = (px - s.qx) / (s.d || 1), nz = (pz - s.qz) / (s.d || 1);
        if (s.d < 1e-4) { nx = -(c.bz - c.az); nz = c.bx - c.ax; const L = Math.hypot(nx, nz) || 1; nx /= L; nz /= L; }
        const pen = r - s.d;
        px += nx * pen; pz += nz * pen;
        out.hit = true; out.nx = nx; out.nz = nz; out.what = c;
      }
    }
    const tl = this.trunks.query(px, pz, r + 3, this._tq || (this._tq = []));
    for (const t of tl) {
      if (y1 < t.y || y0 > t.y + t.h) continue;
      const dx = px - t.x, dz = pz - t.z, d = Math.hypot(dx, dz), m = r + t.r;
      if (d >= m) continue;
      const nx = d > 1e-4 ? dx / d : 1, nz = d > 1e-4 ? dz / d : 0;
      px += nx * (m - d); pz += nz * (m - d);
      out.hit = true; out.nx = nx; out.nz = nz; out.what = t;
    }
    out.x = px - x; out.z = pz - z;
    return out;
  }

  // ---------------------------------------------------------------- sky and light
  buildSky() {
    const u = this.uniforms;
    const geo = new THREE.SphereGeometry(30000, 32, 16);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uSunDir: u.uSunDir, uHorizon: u.uHorizon, uZenith: u.uZenith, uTime: u.uTime, uNoise: u.uNoise, uGlitch: u.uGlitch },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`,
      fragmentShader: `
        uniform vec3 uSunDir; uniform vec3 uHorizon; uniform vec3 uZenith; uniform float uTime; uniform sampler2D uNoise; uniform float uGlitch;
        varying vec3 vDir;
        void main(){
          vec3 d = normalize(vDir);
          float h = clamp(d.y, -0.2, 1.0);
          vec3 col = mix(uHorizon, uZenith, pow(max(h, 0.0), 0.42));
          col = mix(col, uHorizon * 0.92, smoothstep(0.0, -0.2, h));
          float sd = max(dot(d, normalize(uSunDir)), 0.0);
          col += vec3(1.0, 0.85, 0.6) * (pow(sd, 8.0) * 0.25 + pow(sd, 64.0) * 0.5);
          col += vec3(1.0, 0.97, 0.9) * smoothstep(0.9993, 0.9997, sd) * 6.0;
          // clouds on a flat layer
          if (d.y > 0.02) {
            vec2 cp = d.xz / (d.y + 0.08) * 0.22 + vec2(uTime * 0.0025, uTime * 0.001);
            float n = texture2D(uNoise, cp).r * 0.6 + texture2D(uNoise, cp * 2.7).g * 0.3 + texture2D(uNoise, cp * 6.1).b * 0.1;
            float c = smoothstep(0.58, 0.8, n) * smoothstep(0.02, 0.25, d.y);
            vec3 cc = mix(vec3(0.82, 0.86, 0.9), vec3(1.0), smoothstep(0.55, 0.85, n)) + vec3(0.25, 0.18, 0.1) * pow(sd, 6.0);
            col = mix(col, cc, c * 0.85);
          }
          if (uGlitch > 0.0) { col = mix(col, col.brg, uGlitch * step(0.5, fract(d.y * 40.0 + uTime))); }
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(geo, mat);
    this.sky.renderOrder = -10;
    this.sky.frustumCulled = false;
    this.scene.add(this.sky);
    const q = this.ctx.quality;
    this.scene.fog = new THREE.Fog(u.uHorizon.value.clone(), q.fogNear, q.fogFar);
  }
  buildLights() {
    const q = this.ctx.quality;
    const hemi = new THREE.HemisphereLight(0xcfeeff, 0x6a5a3a, 1.15);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff1dc, 3.1);
    sun.position.copy(this.uniforms.uSunDir.value).multiplyScalar(400);
    this.scene.add(sun); this.scene.add(sun.target);
    if (q.shadows) {
      sun.castShadow = true;
      sun.shadow.mapSize.set(q.shadowSize, q.shadowSize);
      const S = q.shadowRange;
      Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 10, far: 1200 });
      sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04;
    }
    this.sun = sun; this.hemi = hemi;
  }
  // keep the sun's shadow box around the camera's target
  followShadow(target) {
    const s = this.sun;
    const d = this.uniforms.uSunDir.value;
    const snap = 4;
    const tx = Math.round(target.x / snap) * snap, tz = Math.round(target.z / snap) * snap;
    s.target.position.set(tx, target.y, tz);
    s.position.set(tx + d.x * 500, target.y + d.y * 500, tz + d.z * 500);
  }

  // ---------------------------------------------------------------- terrain mesh
  buildTerrainMesh() {
    const T = this.T, q = this.ctx.quality;
    const stride = q.terrainStride;       // 1: every 6.6 m vertex; 2: every 13 m (low)
    const CH = 64;                        // cells per chunk (in fine cells)
    const n = T.NF - 1;
    const tmp = new THREE.Vector3();
    const mat = this.terrainMaterial();
    this.terrainMat = mat;
    this.terrainChunks = [];
    const toLin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    const colAt = (x, z, out) => {
      // bilinear over the coarse colour grid
      const gx = clamp((x - T.origin) / T.cstep, 0, T.NC - 1.001), gz = clamp((z - T.origin) / T.cstep, 0, T.NC - 1.001);
      const i = Math.floor(gx), j = Math.floor(gz), u = gx - i, v = gz - j;
      for (let c = 0; c < 3; c++) {
        const a = T.C[(j * T.NC + i) * 3 + c], b = T.C[(j * T.NC + i + 1) * 3 + c];
        const d = T.C[((j + 1) * T.NC + i) * 3 + c], e = T.C[((j + 1) * T.NC + i + 1) * 3 + c];
        out[c] = toLin(lerp(lerp(a, b, u), lerp(d, e, u), v));
      }
      return out;
    };
    const rgb = [0, 0, 0];
    for (let cj = 0; cj < n; cj += CH) for (let ci = 0; ci < n; ci += CH) {
      const cells = Math.min(CH, n - ci, n - cj) / stride;
      const vs = cells + 1;
      const pos = new Float32Array(vs * vs * 3), nrm = new Float32Array(vs * vs * 3), col = new Float32Array(vs * vs * 3);
      let skipChunk = true;
      for (let j = 0; j < vs; j++) for (let i = 0; i < vs; i++) {
        const gi = ci + i * stride, gj = cj + j * stride;
        const k = (j * vs + i) * 3;
        const x = T.origin + gi * T.step, z = T.origin + gj * T.step, y = T.H[gj * T.NF + gi];
        if (y > -18) skipChunk = false;
        pos[k] = x; pos[k + 1] = y; pos[k + 2] = z;
        this.gridNormal(gi, gj, tmp);
        nrm[k] = tmp.x; nrm[k + 1] = tmp.y; nrm[k + 2] = tmp.z;
        colAt(x, z, rgb);
        col[k] = rgb[0]; col[k + 1] = rgb[1]; col[k + 2] = rgb[2];
      }
      if (skipChunk) continue;         // deep sea floor: hidden by the ocean
      const idx = [];
      for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) {
        const a = j * vs + i, b = a + 1, c = a + vs, d = c + 1;
        idx.push(a, c, d, a, d, b);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.setIndex(idx);
      g.computeBoundingSphere(); g.computeBoundingBox();
      const m = new THREE.Mesh(g, mat);
      m.receiveShadow = !!q.shadows;
      m.matrixAutoUpdate = false;
      m.name = 'terrain';
      this.scene.add(m);
      this.terrainChunks.push(m);
    }
  }
  terrainMaterial() {
    const u = this.uniforms;
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, metalness: 0 });
    mat.onBeforeCompile = sh => {
      sh.uniforms.uNoise = u.uNoise; sh.uniforms.uTime = u.uTime;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWPos; varying vec3 vWNrm;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz; vWNrm = normalize(mat3(modelMatrix) * objectNormal);');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWPos; varying vec3 vWNrm; uniform sampler2D uNoise; uniform float uTime;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          {
            float n1 = texture2D(uNoise, vWPos.xz * 0.0021).r;
            float n2 = texture2D(uNoise, vWPos.xz * 0.019).g;
            float n3 = texture2D(uNoise, vWPos.xz * 0.11).b;
            float n4 = texture2D(uNoise, vWPos.xz * 0.43).a;
            vec3 col = diffuseColor.rgb;
            float lum = dot(col, vec3(0.3, 0.55, 0.15));
            // grass: patches of lighter and darker green
            col *= 0.78 + 0.5 * n1 * 0.6 + 0.22 * n2 + 0.16 * n3;
            col = mix(col, col * vec3(1.08, 1.04, 0.78), smoothstep(0.55, 0.75, n2) * 0.5);
            // steep slopes: basalt rock
            float slope = 1.0 - clamp(vWNrm.y, 0.0, 1.0);
            float rock = smoothstep(0.3, 0.5, slope + (n2 - 0.5) * 0.18);
            vec3 rockCol = mix(vec3(0.055, 0.047, 0.043), vec3(0.16, 0.14, 0.12), n3) * (0.8 + 0.4 * n4);
            col = mix(col, rockCol, rock * 0.85);
            // beach sand and wet sand near the sea
            float sand = 1.0 - smoothstep(1.4, 3.6, vWPos.y + (n2 - 0.5) * 2.2);
            vec3 sandCol = vec3(0.78, 0.66, 0.45) * (0.9 + 0.18 * n4);
            col = mix(col, sandCol, sand * (1.0 - rock) * 0.9);
            float wet = 1.0 - smoothstep(-0.1, 0.8, vWPos.y);
            col *= mix(1.0, 0.6, wet);
            diffuseColor.rgb = col;
          }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          {
            float e = 0.6;
            float hx = texture2D(uNoise, (vWPos.xz + vec2(e, 0.0)) * 0.11).b - texture2D(uNoise, (vWPos.xz - vec2(e, 0.0)) * 0.11).b;
            float hz = texture2D(uNoise, (vWPos.xz + vec2(0.0, e)) * 0.11).b - texture2D(uNoise, (vWPos.xz - vec2(0.0, e)) * 0.11).b;
            vec3 bump = normalize(vec3(-hx * 1.6, 1.0, -hz * 1.6));
            vec3 wn = normalize(vWNrm + vec3(bump.x, 0.0, bump.z));
            normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz);
          }`);
    };
    return mat;
  }

  // ---------------------------------------------------------------- ocean
  buildOcean() {
    const T = this.T, u = this.uniforms;
    // terrain heights as a texture so the sea knows how deep it is (half floats filter in WebGL2)
    const N = T.NF;
    const hd = new Uint16Array(N * N);
    for (let i = 0; i < N * N; i++) hd[i] = THREE.DataUtils.toHalfFloat(clamp(T.H[i], -60, 60));
    const ht = new THREE.DataTexture(hd, N, N, THREE.RedFormat, THREE.HalfFloatType);
    ht.magFilter = ht.minFilter = THREE.LinearFilter; ht.needsUpdate = true;
    this.heightTex = ht;
    const mat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]),
      vertexShader: `
        varying vec3 vWPos;
        #include <fog_pars_vertex>
        void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vWPos = wp.xyz; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
        }`,
      fragmentShader: `
        uniform float uTime; uniform vec3 uSunDir; uniform vec3 uSunColor; uniform vec3 uHorizon; uniform vec3 uZenith;
        uniform sampler2D uNoise; uniform sampler2D uHeight; uniform vec2 uOrigin; uniform float uSize;
        varying vec3 vWPos;
        #include <fog_pars_fragment>
        float wav(vec2 p){ return texture2D(uNoise, p).r; }
        void main(){
          vec2 uv = (vWPos.xz - uOrigin) / uSize;
          float ground = -60.0;
          if (uv.x > 0.0 && uv.y > 0.0 && uv.x < 1.0 && uv.y < 1.0) ground = texture2D(uHeight, uv).r;
          float depth = max(0.0, vWPos.y - ground);
          vec2 p = vWPos.xz;
          float t = uTime;
          vec2 p1 = p * 0.021 + vec2(t * 0.011, t * 0.007);
          vec2 p2 = p * 0.057 + vec2(-t * 0.016, t * 0.012);
          vec2 p3 = p * 0.19 + vec2(t * 0.03, -t * 0.025);
          float e = 0.004;
          float hx = (wav(p1 + vec2(e,0.)) - wav(p1 - vec2(e,0.))) * 1.0 + (wav(p2 + vec2(e,0.)) - wav(p2 - vec2(e,0.))) * 0.7 + (wav(p3 + vec2(e,0.)) - wav(p3 - vec2(e,0.))) * 0.35;
          float hz = (wav(p1 + vec2(0.,e)) - wav(p1 - vec2(0.,e))) * 1.0 + (wav(p2 + vec2(0.,e)) - wav(p2 - vec2(0.,e))) * 0.7 + (wav(p3 + vec2(0.,e)) - wav(p3 - vec2(0.,e))) * 0.35;
          vec3 n = normalize(vec3(-hx * 9.0, 1.0, -hz * 9.0));
          vec3 V = normalize(cameraPosition - vWPos);
          vec3 shallow = vec3(0.16, 0.78, 0.74), mid = vec3(0.03, 0.47, 0.6), deep = vec3(0.01, 0.16, 0.34);
          vec3 col = mix(shallow, mid, 1.0 - exp(-depth * 0.35));
          col = mix(col, deep, 1.0 - exp(-depth * 0.045));
          float fres = pow(1.0 - max(dot(n, V), 0.0), 4.0);
          vec3 sky = mix(uHorizon, uZenith, 0.35);
          col = mix(col, sky, fres * 0.65);
          vec3 L = normalize(uSunDir);
          float spec = pow(max(dot(reflect(-L, n), V), 0.0), 180.0);
          col += uSunColor * spec * 2.2;
          // surf on the beach
          float foamN = texture2D(uNoise, p * 0.09 + vec2(t * 0.02, 0.0)).g;
          float band = sin(depth * 9.0 - t * 1.6 + foamN * 6.0) * 0.5 + 0.5;
          float foam = (1.0 - smoothstep(0.0, 0.7, depth)) * (0.55 + 0.45 * band);
          foam += (1.0 - smoothstep(0.6, 1.8, depth)) * smoothstep(0.75, 0.95, band) * 0.35;
          col = mix(col, vec3(0.95, 0.97, 0.95), clamp(foam * smoothstep(0.35, 0.7, foamN + 0.3), 0.0, 0.9));
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
      fog: true,
    });
    Object.assign(mat.uniforms, {
      uTime: u.uTime, uSunDir: u.uSunDir, uSunColor: u.uSunColor, uHorizon: u.uHorizon, uZenith: u.uZenith, uNoise: u.uNoise,
      uHeight: { value: ht }, uOrigin: { value: new THREE.Vector2(T.origin, T.origin) }, uSize: { value: T.size },
    });
    // dense near the island, coarse far away
    const g = new THREE.PlaneGeometry(60000, 60000, 1, 1);
    g.rotateX(-Math.PI / 2);
    const sea = new THREE.Mesh(g, mat);
    sea.name = 'ocean';
    this.scene.add(sea);
    this.ocean = sea;
  }

  // ---------------------------------------------------------------- roads, water, volcano
  setupRoads(root) {
    const q = this.ctx.quality;
    root.traverse(o => {
      if (!o.isMesh) return;
      const m = o.material;
      if (/ROAD_/.test(o.name) || /MAT_road/.test(m.name)) {
        m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -4;
        m.roughness = 0.86;
        if (m.map) { m.map.anisotropy = 8; }
      }
      if (/RAIL/.test(o.name)) { m.metalness = 0.8; m.roughness = 0.35; }
      o.receiveShadow = !!q.shadows;
      o.castShadow = /BRIDGES/.test(o.name) && !!q.shadows;
    });
    this.scene.add(root);
    this.roadsRoot = root;
  }
  setupWater(root) {
    const u = this.uniforms;
    const mat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]),
      vertexShader: `varying vec3 vWPos; varying vec2 vUv;
        #include <fog_pars_vertex>
        void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position,1.0); vWPos = wp.xyz; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
        }`,
      fragmentShader: `uniform float uTime; uniform sampler2D uNoise; uniform vec3 uSunDir; uniform vec3 uHorizon; uniform vec3 uZenith; uniform vec3 uTint;
        varying vec3 vWPos; varying vec2 vUv;
        #include <fog_pars_fragment>
        void main(){
          vec2 p = vWPos.xz * 0.08;
          float a = texture2D(uNoise, p + vec2(0.0, uTime * 0.06)).r, b = texture2D(uNoise, p * 2.3 - vec2(uTime * 0.05, 0.0)).g;
          vec3 n = normalize(vec3((a - 0.5) * 0.6, 1.0, (b - 0.5) * 0.6));
          vec3 V = normalize(cameraPosition - vWPos);
          float fres = pow(1.0 - max(dot(n, V), 0.0), 3.0);
          vec3 col = mix(uTint, mix(uHorizon, uZenith, 0.4), fres * 0.6);
          col += pow(max(dot(reflect(-normalize(uSunDir), n), V), 0.0), 90.0) * 1.4;
          col += smoothstep(0.7, 0.9, a * b * 2.0) * 0.12;
          gl_FragColor = vec4(col, 0.9);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
      transparent: true, fog: true, depthWrite: true,
      side: THREE.DoubleSide,     // some river pieces were modelled upside down: show them from both sides
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    });
    Object.assign(mat.uniforms, { uTime: u.uTime, uNoise: u.uNoise, uSunDir: u.uSunDir, uHorizon: u.uHorizon, uZenith: u.uZenith, uTint: { value: new THREE.Color(0.05, 0.3, 0.27) } });
    const lake = mat.clone();
    lake.uniforms = { ...mat.uniforms, uTint: { value: new THREE.Color(0.03, 0.32, 0.38) } };
    root.updateMatrixWorld(true);
    root.traverse(o => {
      if (!o.isMesh) return;
      o.material = /crater/i.test(o.name) ? lake : mat;
      // water surface triangles for swimming and splashing
      const g = o.geometry, P = g.attributes.position, I = g.index;
      const v = (k, t) => t.fromBufferAttribute(P, k).applyMatrix4(o.matrixWorld);
      const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
      const n = I ? I.count : P.count;
      for (let k = 0; k < n; k += 3) {
        const ia = I ? I.getX(k) : k, ib = I ? I.getX(k + 1) : k + 1, ic = I ? I.getX(k + 2) : k + 2;
        v(ia, A); v(ib, B); v(ic, C);
        const tri = [[A.x, A.y, A.z], [B.x, B.y, B.z], [C.x, C.y, C.z]];
        const xs = [A.x, B.x, C.x], zs = [A.z, B.z, C.z];
        const it = { tri };
        this.waterHash.insert(it, (Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2, Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) / 2 + 0.5);
      }
    });
    this.scene.add(root);
    this.waterRoot = root;
  }
  setupVolcano(root) {
    const u = this.uniforms;
    const lavaMat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]),
      vertexShader: `varying vec3 vWPos;
        #include <fog_pars_vertex>
        void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vWPos = wp.xyz; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
        }`,
      fragmentShader: `uniform float uTime; uniform sampler2D uNoise; uniform float uHot;
        varying vec3 vWPos;
        #include <fog_pars_fragment>
        void main(){
          vec2 p = vWPos.xz * 0.012;
          vec2 w = vec2(texture2D(uNoise, p * 0.7 + uTime * 0.004).r, texture2D(uNoise, p * 0.7 - uTime * 0.003).g) - 0.5;
          float n = texture2D(uNoise, p + w * 0.35 + vec2(0.0, uTime * 0.006)).r;
          float m = texture2D(uNoise, p * 3.1 + w * 0.2 - vec2(uTime * 0.01, 0.0)).g;
          float crust = smoothstep(0.42, 0.62, n * 0.7 + m * 0.45);
          vec3 hot = mix(vec3(1.0, 0.22, 0.02), vec3(1.0, 0.5, 0.08), m) * (0.9 + 0.35 * sin(uTime * 1.7 + n * 12.0)) * uHot;
          vec3 col = mix(hot, vec3(0.07, 0.03, 0.025) + hot * 0.04, crust);
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
      fog: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3,
    });
    Object.assign(lavaMat.uniforms, { uTime: u.uTime, uNoise: u.uNoise, uHot: { value: 1.0 } });
    this.lavaMat = lavaMat;
    let smokeTex = null;
    root.traverse(o => {
      if (!o.isMesh) return;
      if (/LAVA/.test(o.name)) { o.material = lavaMat; this.addTris(o, this.lavaHash); return; }
      if (/SMOKE/.test(o.name)) {
        smokeTex = smokeTex || o.material.map;
        const glow = /glow/.test(o.name), steam = /steam/.test(o.name);
        const m = new THREE.ShaderMaterial({
          uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]),
          vertexShader: `varying vec2 vUv; varying vec3 vWPos;
            #include <fog_pars_vertex>
            void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position,1.0); vWPos = wp.xyz; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
            #include <fog_vertex>
            }`,
          fragmentShader: `uniform sampler2D uMap; uniform float uTime; uniform vec3 uCol; uniform float uAlpha; uniform float uSpeed;
            varying vec2 vUv; varying vec3 vWPos;
            #include <fog_pars_fragment>
            void main(){
              vec2 uv = vUv + vec2(sin(uTime * 0.05 + vWPos.y * 0.003) * 0.03, -uTime * uSpeed);
              vec4 t = texture2D(uMap, uv);
              float edge = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x) * smoothstep(0.0, 0.1, vUv.y) * smoothstep(1.0, 0.9, vUv.y);
              float a = t.a * uAlpha * edge;
              if (a < 0.01) discard;
              gl_FragColor = vec4(uCol * (0.75 + 0.35 * t.r), a);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
              #ifdef USE_FOG
                float fogF = smoothstep(fogNear * 2.0, fogFar * 3.0, vFogDepth) * 0.6;
                gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogF);
              #endif
            }`,
          transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
          blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending,
        });
        Object.assign(m.uniforms, {
          uMap: { value: o.material.map }, uTime: u.uTime,
          uCol: { value: glow ? new THREE.Color(1.0, 0.35, 0.08) : steam ? new THREE.Color(0.9, 0.9, 0.9) : new THREE.Color(0.3, 0.28, 0.27) },
          uAlpha: { value: glow ? 0.5 : steam ? 0.55 : 0.85 }, uSpeed: { value: steam ? 0.02 : 0.008 },
        });
        o.material = m;
        o.renderOrder = 5;
      }
    });
    this.scene.add(root);
    this.volcanoRoot = root;
    // the lava glow of Monte Fuego
    const g = this.island.lights?.[0];
    if (g) {
      const pl = new THREE.PointLight(0xff6020, 30000, 700, 1.6);
      pl.position.fromArray(g.p);
      this.scene.add(pl);
      this.lavaLight = pl;
    }
  }

  // ---------------------------------------------------------------- the park
  setupPark(root) {
    const q = this.ctx.quality;
    root.updateMatrixWorld(true);
    this.park = root;
    this.blinkMats = []; this.flameMats = [];
    const gates = {};
    const matSwap = new Map();
    root.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = !!q.shadows; o.receiveShadow = !!q.shadows;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m, i) => {
        const n = m.name || '';
        if (/warn_red|warn_amber/.test(n)) {
          if (!matSwap.has(m)) {
            const mm = m.clone(); mm.emissive = m.color.clone(); mm.emissiveIntensity = 1.5; matSwap.set(m, mm); this.blinkMats.push(mm);
          }
        } else if (/brazier_flame/.test(n)) {
          if (!matSwap.has(m)) { const mm = m.clone(); mm.emissive = new THREE.Color(1, 0.45, 0.1); mm.emissiveIntensity = 2.5; matSwap.set(m, mm); this.flameMats.push(mm); }
        } else if (/glass_building/.test(n)) {
          m.transparent = true; m.opacity = 0.55; m.roughness = 0.08; m.metalness = 0.3; m.depthWrite = false;
        } else if (/water_(fountain|pond)/.test(n)) {
          m.color.set(/pond/.test(n) ? '#2d7a68' : '#3aa6b8'); m.roughness = 0.05; m.metalness = 0.1;
          m.polygonOffset = true; m.polygonOffsetFactor = -1;
        } else if (/sign|emblem|decal|helipad/.test(n) && m.map) {
          m.map.anisotropy = 8; m.emissive = new THREE.Color(1, 1, 1); m.emissiveMap = m.map; m.emissiveIntensity = 0.15;
        }
      });
      if (Array.isArray(o.material)) o.material = o.material.map(m => matSwap.get(m) || m);
      else if (matSwap.has(o.material)) o.material = matSwap.get(o.material);
      const gm = o.name.match(/^GATE_(\w+?)_(leaf|door)_([LR])/);
      if (gm) (gates[gm[1]] = gates[gm[1]] || []).push(o);
    });
    // gates: each leaf swings about its outer edge (the end farthest from the gate's middle)
    this.gates = {};
    const box = new THREE.Box3(), c = new THREE.Vector3(), sz = new THREE.Vector3();
    for (const [name, leaves] of Object.entries(gates)) {
      const all = new THREE.Box3();
      leaves.forEach(l => all.union(box.setFromObject(l)));
      const mid = all.getCenter(new THREE.Vector3());
      const g = { name, leaves: [], open: 0, target: 0, colliders: [] };
      for (const l of leaves) {
        box.setFromObject(l); box.getCenter(c); box.getSize(sz);
        // long horizontal axis of the leaf
        const along = new THREE.Vector3(c.x - mid.x, 0, c.z - mid.z);
        if (along.lengthSq() < 1e-4) along.set(1, 0, 0);
        along.normalize();
        const half = Math.max(sz.x, sz.z) / 2;
        const hinge = new THREE.Vector3(c.x + along.x * half, box.min.y, c.z + along.z * half);
        const pivot = new THREE.Object3D();
        pivot.position.copy(hinge);
        root.add(pivot);
        pivot.updateMatrixWorld(true);
        pivot.attach(l);
        const side = /_L$/.test(l.name) ? 1 : -1;
        g.leaves.push({ pivot, side });
      }
      const colName = name === 'entrance' ? 'COL_entrance_doors' : `COL_gate_${name}_leaves`;
      g.colliders = this.boxes.filter(b => b.name === colName);
      g.mid = mid;
      this.gates[name] = g;
    }
    this.scene.add(root);
  }
  // The tour road runs through the raptor pen and along a corner of the valley fence. Where a road crosses a fence,
  // open a drive-through gap: switch off the fence colliders there and remove the fence pieces that stand on the road.
  cutRoadGaps(root) {
    const cross = (a, b, c, d) => {
      const r = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]);
      if (Math.abs(r) < 1e-9) return false;
      const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / r;
      const u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / r;
      return t >= 0 && t <= 1 && u >= 0 && u <= 1;
    };
    const pairs = new Map();     // fence name -> roads that cross it
    for (const w of this.walls) {
      const m = w.name.match(/^COL_fence_(\w+)/);
      if (!m) continue;
      for (const rd of this.roads) {
        for (const sg of rd.segs) {
          if (cross([sg.ax, sg.az], [sg.bx, sg.bz], [w.ax, w.az], [w.bx, w.bz])) {
            if (!pairs.has(m[1])) pairs.set(m[1], new Set());
            pairs.get(m[1]).add(rd);
            break;
          }
        }
      }
    }
    if (!pairs.size) return;
    const near = (roads, x, z, extra) => {
      for (const rd of roads) for (const sg of rd.segs) {
        if (Math.abs((sg.ax + sg.bx) / 2 - x) > 30 || Math.abs((sg.az + sg.bz) / 2 - z) > 30) continue;
        if (segDist(x, z, sg.ax, sg.az, sg.bx, sg.bz).d < sg.hw + extra) return true;
      }
      return false;
    };
    this.roadGaps = [];
    for (const [fence, roads] of pairs) {
      // colliders: any fence piece that comes close to the road is switched off
      for (const w of this.walls) {
        if (!w.name.startsWith('COL_fence_' + fence)) continue;
        let hit = false;
        for (let k = 0; k <= 6 && !hit; k++) { const f = k / 6; hit = near(roads, lerp(w.ax, w.bx, f), lerp(w.az, w.bz, f), 1.6); }
        if (hit) { w.on = false; w.gap = true; this.roadGaps.push({ fence, x: (w.ax + w.bx) / 2, z: (w.az + w.bz) / 2 }); }
      }
      // the visible fence: drop the triangles standing on the road
      root.traverse(o => {
        if (!o.isMesh || !o.name.startsWith('FENCE_' + fence)) return;
        o.updateMatrixWorld(true);
        const g = o.geometry, P = g.attributes.position;
        if (!g.index) return;
        const I = g.index.array, keep = [];
        const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
        for (let k = 0; k < I.length; k += 3) {
          A.fromBufferAttribute(P, I[k]).applyMatrix4(o.matrixWorld);
          B.fromBufferAttribute(P, I[k + 1]).applyMatrix4(o.matrixWorld);
          C.fromBufferAttribute(P, I[k + 2]).applyMatrix4(o.matrixWorld);
          const cx = (A.x + B.x + C.x) / 3, cz = (A.z + B.z + C.z) / 3;
          if (near(roads, cx, cz, 1.2)) continue;
          keep.push(I[k], I[k + 1], I[k + 2]);
        }
        if (keep.length < I.length) { g.setIndex(keep); g.computeBoundingSphere(); }
      });
    }
  }
  setGate(name, open) {
    const g = this.gates[name];
    if (g) g.target = open ? 1 : 0;
  }
  updateGates(dt) {
    for (const g of Object.values(this.gates)) {
      if (g.open === g.target) continue;
      const sp = g.name === 'entrance' ? 0.22 : 0.45;
      g.open = g.target > g.open ? Math.min(g.target, g.open + dt * sp) : Math.max(g.target, g.open - dt * sp);
      const e = g.open * g.open * (3 - 2 * g.open);
      for (const l of g.leaves) l.pivot.rotation.y = l.side * e * Math.PI * 0.5 * (g.name === 'entrance' ? -1 : -1);
      for (const c of g.colliders) c.on = g.open < 0.35;
    }
  }

  // ---------------------------------------------------------------- plants and rocks
  setupVegetation(root, buf) {
    const q = this.ctx.quality;
    root.updateMatrixWorld(true);
    const kinds = ['VEG_palm', 'VEG_giant_tree', 'VEG_tree_fern', 'VEG_cycad', 'VEG_fern', 'VEG_bush', 'VEG_grass_tuft', 'VEG_rock', 'VEG_basalt_boulder'];
    const range = { VEG_palm: 1100, VEG_giant_tree: 1500, VEG_tree_fern: 520, VEG_cycad: 380, VEG_fern: 220, VEG_bush: 300, VEG_grass_tuft: 120, VEG_rock: 420, VEG_basalt_boulder: 700 };
    const trunkR = { VEG_palm: 0.45, VEG_giant_tree: 1.6, VEG_tree_fern: 0.35, VEG_rock: 1.25, VEG_basalt_boulder: 1.3 };
    const sway = { VEG_palm: 1, VEG_giant_tree: 0.35, VEG_tree_fern: 0.8, VEG_cycad: 0.5, VEG_fern: 0.9, VEG_bush: 0.5, VEG_grass_tuft: 1, VEG_rock: 0, VEG_basalt_boulder: 0 };
    // one merged geometry per kind, the material colours baked into vertex colours
    const geos = {};
    for (const k of kinds) {
      const src = root.getObjectByName(k);
      if (!src) continue;
      const parts = [];
      src.updateMatrixWorld(true);
      src.traverse(o => {
        if (!o.isMesh) return;
        const g = o.geometry.clone();
        g.applyMatrix4(o.matrixWorld);
        const col = (o.material.color || new THREE.Color(0.2, 0.5, 0.2)).clone();
        const n = g.attributes.position.count;
        const ca = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) { ca[i * 3] = col.r; ca[i * 3 + 1] = col.g; ca[i * 3 + 2] = col.b; }
        g.setAttribute('color', new THREE.BufferAttribute(ca, 3));
        for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(a)) g.deleteAttribute(a);
        parts.push(g.index ? g.toNonIndexed() : g);
      });
      if (!parts.length) continue;
      const geo = mergeGeometries(parts, false);
      geo.computeBoundingBox();
      geos[k] = geo;
    }
    const dv = new DataView(buf);
    const nk = dv.getUint32(4, true);
    let off = 8;
    const keep = (k, x, z) => {
      // no plants on the roads or inside the park's buildings, pads and fences
      const r = this.nearestRoad(x, z, 16, false);
      const clear = (k === 'VEG_giant_tree' ? 10 : k === 'VEG_palm' ? 6.5 : 6) + (r ? r.seg.hw : 4);
      if (r && r.d < clear) return false;
      const list = this.colHash.query(x, z, 3, this._vq || (this._vq = []));
      for (const c of list) {
        if (c.kind === 'box') {
          const dx = x - c.x, dz = z - c.z;
          if (Math.abs(dx * c.ax + dz * c.az) < c.hx + 4 && Math.abs(dx * c.bx + dz * c.bz) < c.hz + 4) return false;
        } else if (segDist(x, z, c.ax, c.az, c.bx, c.bz).d < (k === 'VEG_giant_tree' ? 9 : 3)) return false;
      }
      if (this.surfHash.query(x, z, 2, this._vq2 || (this._vq2 = [])).length) return false;
      return true;
    };
    this.veg = [];
    const shrink = q.vegDensity;
    const dens = new Float32Array(this.T.NC * this.T.NC);
    const DW = { VEG_giant_tree: 2.2, VEG_palm: 0.8, VEG_tree_fern: 0.9, VEG_cycad: 0.5, VEG_fern: 0.35, VEG_bush: 0.45, VEG_grass_tuft: 0.1 };
    const shrinkOf = k => (/giant|palm|boulder/.test(k) ? 1 : shrink);
    const R = rng(99);
    const dummy = new THREE.Object3D();
    for (let kk = 0; kk < nk; kk++) {
      const ki = dv.getUint32(off, true), cnt = dv.getUint32(off + 4, true); off += 8;
      const k = kinds[ki];
      const rows = [];
      for (let i = 0; i < cnt; i++, off += 20) {
        const x = dv.getFloat32(off, true), z = dv.getFloat32(off + 8, true);
        const yaw = dv.getFloat32(off + 12, true), s = dv.getFloat32(off + 16, true);
        if (R() > shrink && !/giant|palm|boulder/.test(k)) continue;
        const y = this.terrainH(x, z);
        if (y < (k === 'VEG_palm' ? 0.6 : 1.2)) continue;
        if (this.waterAt(x, z) > y + 0.2) continue;
        if (!keep(k, x, z)) continue;
        rows.push([x, y - 0.15 * s, z, yaw, s]);
        // how much plant cover each coarse cell has: the ground under the jungle is darker and greener
        const ci = Math.round((x - this.T.origin) / this.T.cstep), cj = Math.round((z - this.T.origin) / this.T.cstep);
        if (ci >= 0 && cj >= 0 && ci < this.T.NC && cj < this.T.NC) dens[cj * this.T.NC + ci] += (DW[k] || 0.3) * s / shrinkOf(k);
        if (trunkR[k]) this.trunks.insert({ trunk: true, x, z, y: y - 1, h: (geos[k]?.boundingBox.max.y || 4) * s, r: trunkR[k] * s, kind: k }, x, z, trunkR[k] * s);
      }
      if (!geos[k] || !rows.length) continue;
      // cells of 128 m holding ready-made matrices
      const cells = new Map();
      for (const r of rows) {
        const key = Math.floor(r[0] / 128) + ',' + Math.floor(r[2] / 128);
        let c = cells.get(key);
        if (!c) { c = { cx: (Math.floor(r[0] / 128) + 0.5) * 128, cz: (Math.floor(r[2] / 128) + 0.5) * 128, m: [] }; cells.set(key, c); }
        dummy.position.set(r[0], r[1], r[2]); dummy.rotation.set(0, r[3], 0); dummy.scale.setScalar(r[4]); dummy.updateMatrix();
        c.m.push(...dummy.matrix.elements);
      }
      const cellList = [...cells.values()].map(c => ({ ...c, m: new Float32Array(c.m) }));
      const mat = this.vegMaterial(sway[k] || 0);
      const im = new THREE.InstancedMesh(geos[k], mat, rows.length);
      im.count = 0;
      im.frustumCulled = false;
      im.castShadow = !!q.shadows && q.treeShadows && /giant|palm|tree_fern|boulder/.test(k);
      im.receiveShadow = !!q.shadows;
      im.name = k;
      this.scene.add(im);
      this.veg.push({ kind: k, im, cells: cellList, range: range[k] * q.vegRange, total: rows.length });
    }
    this._vegAt = null;
    this.shadeForest(dens);
  }
  shadeForest(dens) {
    const T = this.T, N = T.NC;
    // blur twice, then darken the vertex colours of the terrain chunks
    let a = dens, b = new Float32Array(N * N);
    for (let pass = 0; pass < 2; pass++) {
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        let s = 0, w = 0;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
          const ii = i + di, jj = j + dj;
          if (ii < 0 || jj < 0 || ii >= N || jj >= N) continue;
          const k = (di === 0 && dj === 0) ? 2 : 1;
          s += a[jj * N + ii] * k; w += k;
        }
        b[j * N + i] = s / w;
      }
      [a, b] = [b, a];
    }
    this.forest = a;
    for (const m of this.terrainChunks) {
      const P = m.geometry.attributes.position, C = m.geometry.attributes.color;
      for (let i = 0; i < P.count; i++) {
        const gi = clamp(Math.round((P.getX(i) - T.origin) / T.cstep), 0, N - 1), gj = clamp(Math.round((P.getZ(i) - T.origin) / T.cstep), 0, N - 1);
        const d = clamp(a[gj * N + gi] / 2.2, 0, 1);
        if (d <= 0.01) continue;
        C.setXYZ(i, C.getX(i) * (1 - 0.45 * d), C.getY(i) * (1 - 0.25 * d), C.getZ(i) * (1 - 0.5 * d));
      }
      C.needsUpdate = true;
    }
  }
  vegMaterial(sway) {
    const u = this.uniforms;
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, side: THREE.DoubleSide });
    if (sway > 0) {
      m.onBeforeCompile = sh => {
        sh.uniforms.uTime = u.uTime;
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
          .replace('#include <begin_vertex>', `#include <begin_vertex>
            {
              vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
              float h = max(position.y, 0.0);
              float s = ${sway.toFixed(2)} * 0.012 * h * h / (1.0 + h * 0.12);
              transformed.x += sin(uTime * 1.3 + ip.x * 0.11 + ip.z * 0.07) * s;
              transformed.z += cos(uTime * 1.1 + ip.z * 0.13) * s * 0.7;
            }`);
      };
    }
    return m;
  }
  // take the plants out of a circle (the stunt park); the caller switches their colliders off
  hideVegetation(cx, cz, r) {
    for (const v of this.veg) {
      for (const c of v.cells) {
        if (Math.abs(c.cx - cx) > 64 + r || Math.abs(c.cz - cz) > 64 + r) continue;
        const keep = [];
        for (let i = 0; i < c.m.length; i += 16) {
          if (Math.hypot(c.m[i + 12] - cx, c.m[i + 14] - cz) < r) continue;
          for (let k = 0; k < 16; k++) keep.push(c.m[i + k]);
        }
        if (keep.length !== c.m.length) c.m = new Float32Array(keep);
      }
    }
    this._vegAt = null;
  }
  updateVegetation(cam, force = false) {
    const p = cam.position;
    if (!force && this._vegAt && Math.hypot(p.x - this._vegAt.x, p.z - this._vegAt.z) < 24 && Math.abs(p.y - this._vegAt.y) < 40) return;
    this._vegAt = { x: p.x, y: p.y, z: p.z };
    // seen from high up (title screen, map), plants further away count
    const lift = clamp((p.y - this.terrainH(p.x, p.z) - 60) / 500, 0, 1);
    for (const v of this.veg) {
      const big = /giant|palm|boulder/.test(v.kind);
      const range = big ? v.range + lift * 6000 : v.range * (1 + lift * 0.8);
      const arr = v.im.instanceMatrix.array;
      let n = 0;
      for (const c of v.cells) {
        if (Math.hypot(c.cx - p.x, c.cz - p.z) > range + 90) continue;
        arr.set(c.m, n * 16);
        n += c.m.length / 16;
      }
      v.im.count = n;
      v.im.instanceMatrix.needsUpdate = true;
    }
  }

  update(dt, cam) {
    this.time += dt;
    {
      const q = this.ctx.quality, f = this.scene.fog;
      const alt = clamp((cam.position.y - 80) / 900, 0, 1);
      f.near = lerp(q.fogNear, 6000, alt); f.far = lerp(q.fogFar, 16000, alt);
    }
    this.uniforms.uTime.value = this.time;
    this.sky.position.copy(cam.position);
    this.ocean.position.set(Math.round(cam.position.x / 100) * 100, 0, Math.round(cam.position.z / 100) * 100);
    this.updateVegetation(cam);
    this.updateGates(dt);
    const blink = (Math.sin(this.time * 4) > 0) ? 1.8 : 0.25;
    for (const m of this.blinkMats) m.emissiveIntensity = this.fenceOff ? 0.05 : blink;
    for (const m of this.flameMats) m.emissiveIntensity = 2.2 + Math.sin(this.time * 13) * 0.5 + Math.sin(this.time * 7.3) * 0.4;
    for (const f of this.updaters) f(dt);
  }
}

// height of a triangle [[x,y,z]x3] at (x, z), or null outside (with a small margin)
export function triHeight(t, x, z, margin = 0) {
  const [a, b, c] = t;
  const v0x = b[0] - a[0], v0z = b[2] - a[2], v1x = c[0] - a[0], v1z = c[2] - a[2], v2x = x - a[0], v2z = z - a[2];
  const den = v0x * v1z - v1x * v0z;
  if (Math.abs(den) < 1e-9) return null;
  const v = (v2x * v1z - v1x * v2z) / den, w = (v0x * v2z - v2x * v0z) / den, u = 1 - v - w;
  if (margin <= 0) { if (u < -1e-4 || v < -1e-4 || w < -1e-4) return null; }
  else {
    // inside, or within margin metres of the triangle
    const L = Math.max(Math.hypot(v0x, v0z), Math.hypot(v1x, v1z), 1);
    const m = margin / L;
    if (u < -m || v < -m || w < -m) return null;
  }
  return a[1] * u + b[1] * v + c[1] * w;
}
function triNormal(t) {
  const [a, b, c] = t;
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
  const L = Math.hypot(nx, ny, nz) || 1;
  return [nx / L, ny / L, nz / L];
}
