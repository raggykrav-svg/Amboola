// Terrain: a baked heightmap (8 m cells) of Dubai: the Gulf shore and the Palm from the Blender city, the canal, the
// Marina and the Burj lake carved out, flat city ground, beaches on the Gulf and dunes in the desert,
// then flattened under roads. Rendered as 256 m chunks with a near and a far level of detail.
import * as THREE from 'three';
import { WORLD, MAINLAND, ISLANDS, WATERWAYS, HILLS, SANDBAR, FLATS, URBAN, GROUND_Y } from '../../data/world/layout.js';
import { GROUNDS, KITS } from '../../data/world/kits.js';
import { clamp, lerp, smoothstep, fbm, valueNoise, segClosest } from '../core/math.js';

const R = WORLD.res;
export const CHUNK = 256;

export class Terrain {
  constructor(zones) {
    this.zones = zones;
    this.W = Math.round((WORLD.x1 - WORLD.x0) / R) + 1;
    this.H = Math.round((WORLD.z1 - WORLD.z0) / R) + 1;
    const N = this.W * this.H;
    this.h = new Float32Array(N);
    this.land = new Uint8Array(N);     // 1 land, 0 water
    this.dSea = new Float32Array(N);   // land cells: meters to nearest water
    this.dLand = new Float32Array(N);  // water cells: meters to nearest land
    this.kind = new Uint8Array(N);     // 0 sea, 1 river/canal water, 2 beach coast, 3 seawall coast, 4 marsh
    this.roadMask = new Uint8Array(N); // 1 = covered by a road ribbon (used for ground colors)
    this.tide = 0;                     // current sea level offset, set by the water system
    const t0 = performance.now();
    this._rasterLand();
    this._rasterWater();
    this._distances();
    this._heights();
    this._flats();
    this.bakeMs = performance.now() - t0;
  }
  idx(i, j) { return j * this.W + i; }
  cx(i) { return WORLD.x0 + i * R; }
  cz(j) { return WORLD.z0 + j * R; }

  _fillPoly(poly, val) {
    let zmin = Infinity, zmax = -Infinity;
    for (const p of poly) { zmin = Math.min(zmin, p[1]); zmax = Math.max(zmax, p[1]); }
    const j0 = Math.max(0, Math.floor((zmin - WORLD.z0) / R)), j1 = Math.min(this.H - 1, Math.ceil((zmax - WORLD.z0) / R));
    const xs = [];
    for (let j = j0; j <= j1; j++) {
      const z = this.cz(j); xs.length = 0;
      for (let a = 0, b = poly.length - 1; a < poly.length; b = a++) {
        const [xa, za] = poly[a], [xb, zb] = poly[b];
        if ((za > z) !== (zb > z)) xs.push(xa + ((z - za) / (zb - za)) * (xb - xa));
      }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const i0 = Math.max(0, Math.ceil((xs[k] - WORLD.x0) / R)), i1 = Math.min(this.W - 1, Math.floor((xs[k + 1] - WORLD.x0) / R));
        for (let i = i0; i <= i1; i++) this.land[this.idx(i, j)] = val;
      }
    }
  }
  _rasterLand() {
    this._fillPoly(MAINLAND, 1);
    this.islandBase = new Map();
    for (const isl of ISLANDS) this._fillPoly(isl.poly, 1);
    // the built-up city (ground color, flat land); everything else on land is desert or beach
    const keep = this.land; this.land = this.urban = new Uint8Array(this.W * this.H);
    this._fillPoly(URBAN, 1);
    this.land = keep;
  }
  _capsules(pts, rad, fn) {
    for (let s = 1; s < pts.length; s++) {
      const [ax, az] = pts[s - 1], [bx, bz] = pts[s];
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - rad - 40 - WORLD.x0) / R)), i1 = Math.min(this.W - 1, Math.ceil((Math.max(ax, bx) + rad + 40 - WORLD.x0) / R));
      const j0 = Math.max(0, Math.floor((Math.min(az, bz) - rad - 40 - WORLD.z0) / R)), j1 = Math.min(this.H - 1, Math.ceil((Math.max(az, bz) + rad + 40 - WORLD.z0) / R));
      const tmp = {};
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        segClosest(this.cx(i), this.cz(j), ax, az, bx, bz, tmp);
        fn(this.idx(i, j), tmp.d);
      }
    }
  }
  _rasterWater() {
    this.riverDist = new Float32Array(this.W * this.H).fill(1e9);
    this.riverWall = new Uint8Array(this.W * this.H);
    for (const w of WATERWAYS) {
      if (w.polys) { // a carved basin: fill its polygons with water and measure the banks for seawalls
        const keep = this.land, mask = new Uint8Array(this.W * this.H); this.land = mask;
        for (const poly of w.polys) this._fillPoly(poly, 1);
        this.land = keep;
        for (let k = 0; k < mask.length; k++) if (mask[k]) { this.land[k] = 0; this.kind[k] = 1; }
        for (const poly of w.polys) this._capsules([...poly, poly[0]], 0, (k, d) => { if (d < this.riverDist[k]) { this.riverDist[k] = d; this.riverWall[k] = 1; } });
        continue;
      }
      const rad = w.width / 2;
      this._capsules(w.pts, rad, (k, d) => {
        const e = d - rad;
        if (e < this.riverDist[k]) { this.riverDist[k] = e; this.riverWall[k] = w.wall ? 1 : 0; }
        if (d <= rad) { this.land[k] = 0; this.kind[k] = 1; }
      });
    }
    this.sandbar = new Float32Array(this.W * this.H).fill(-99);
    this._capsules(SANDBAR.pts, SANDBAR.width / 2, (k, d) => {
      if (d < SANDBAR.width / 2 + 30) {
        const v = SANDBAR.height - smoothstep(SANDBAR.width / 2, SANDBAR.width / 2 + 30, d) * 1.6;
        if (v > this.sandbar[k]) this.sandbar[k] = v;
      }
    });
  }
  // Two-pass chamfer distance transform: meters from land cells to water and from water cells to land.
  _distances() {
    const W = this.W, H = this.H, D = R * Math.SQRT2;
    const pass = (out, isSource) => {
      for (let k = 0; k < W * H; k++) out[k] = isSource(k) ? 0 : 1e9;
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const k = j * W + i; let v = out[k]; if (v === 0) continue;
        if (i > 0) v = Math.min(v, out[k - 1] + R);
        if (j > 0) { v = Math.min(v, out[k - W] + R); if (i > 0) v = Math.min(v, out[k - W - 1] + D); if (i < W - 1) v = Math.min(v, out[k - W + 1] + D); }
        out[k] = v;
      }
      for (let j = H - 1; j >= 0; j--) for (let i = W - 1; i >= 0; i--) {
        const k = j * W + i; let v = out[k]; if (v === 0) continue;
        if (i < W - 1) v = Math.min(v, out[k + 1] + R);
        if (j < H - 1) { v = Math.min(v, out[k + W] + R); if (i < W - 1) v = Math.min(v, out[k + W + 1] + D); if (i > 0) v = Math.min(v, out[k + W - 1] + D); }
        out[k] = v;
      }
    };
    pass(this.dSea, k => this.land[k] === 0);
    pass(this.dLand, k => this.land[k] === 1);
  }
  // Base land height: Dubai is flat; the desert south of the city rolls into low dunes.
  _base(x, z, k) {
    let h = GROUND_Y;
    if (!this.urban[k] && z > 2900) {
      const t = smoothstep(2950, 3600, z);
      h += t * (Math.pow(fbm(x / 420, z / 300, 4, 11), 1.5) * 9 + valueNoise(x / 60, z / 60, 5) * 0.6);
    }
    return h;
  }
  _heights() {
    const W = this.W, H = this.H;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i, x = this.cx(i), z = this.cz(j);
      if (this.land[k]) {
        const base = this._base(x, z, k);
        const d = this.dSea[k];
        let h;
        if (this.riverDist[k] < 24 && this.riverWall[k]) { h = base; this.kind[k] = 3; } // quays and seawalls
        else { const bw = 22; h = d < bw ? lerp(0.15, base, smoothstep(0, bw, d)) : base; this.kind[k] = d < bw ? 2 : 0; }
        this.h[k] = h;
      } else {
        const d = this.dLand[k];
        const depth = this.kind[k] === 1 ? 3.2 : Math.min(-WORLD.seaFloor, 0.6 + d * 0.03);
        let h = -depth;
        if (this.sandbar[k] > h) h = this.sandbar[k];
        this.h[k] = h;
      }
    }
  }
  _flats() {
    for (const f of FLATS) {
      const [x0, z0, x1, z1] = f.rect;
      let sum = 0, n = 0;
      for (let z = z0; z <= z1; z += R * 2) for (let x = x0; x <= x1; x += R * 2) if (this.isLandCell(x, z)) { sum += this.height(x, z); n++; }
      if (n) this.flattenRect(x0, z0, x1, z1, Math.max(1.8, sum / n), 70);
    }
  }
  // Blend terrain toward road deck heights (called by the road builder once roads exist).
  stampRoad(ax, az, ay, bx, bz, by, halfW, shoulder = 7) {
    const rad = halfW + shoulder;
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - rad - WORLD.x0) / R)), i1 = Math.min(this.W - 1, Math.ceil((Math.max(ax, bx) + rad - WORLD.x0) / R));
    const j0 = Math.max(0, Math.floor((Math.min(az, bz) - rad - WORLD.z0) / R)), j1 = Math.min(this.H - 1, Math.ceil((Math.max(az, bz) + rad - WORLD.z0) / R));
    const tmp = {};
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * this.W + i;
      segClosest(this.cx(i), this.cz(j), ax, az, bx, bz, tmp);
      if (tmp.d > rad) continue;
      const ry = lerp(ay, by, tmp.t) - 0.12;
      const w = 1 - smoothstep(halfW + 1.2, rad, tmp.d);
      if (!this.land[k] && ry > this.h[k] + 3) continue; // bridges: leave the water alone
      this.h[k] = lerp(this.h[k], ry, w);
      if (tmp.d < halfW + 0.5) this.roadMask[k] = 1;
    }
  }
  // Flatten a building lot or plaza.
  flattenRect(x0, z0, x1, z1, y, margin = 4) {
    const i0 = Math.max(0, Math.floor((x0 - margin - WORLD.x0) / R)), i1 = Math.min(this.W - 1, Math.ceil((x1 + margin - WORLD.x0) / R));
    const j0 = Math.max(0, Math.floor((z0 - margin - WORLD.z0) / R)), j1 = Math.min(this.H - 1, Math.ceil((z1 + margin - WORLD.z0) / R));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = this.cx(i), z = this.cz(j);
      const dx = Math.max(x0 - x, 0, x - x1), dz = Math.max(z0 - z, 0, z - z1);
      const w = 1 - smoothstep(0, margin, Math.hypot(dx, dz));
      const k = j * this.W + i;
      if (this.land[k]) this.h[k] = lerp(this.h[k], y, w);
    }
  }
  // Bilinear height (meters). Outside the baked area: open sea floor.
  height(x, z) {
    const fx = (x - WORLD.x0) / R, fz = (z - WORLD.z0) / R;
    const i = Math.floor(fx), j = Math.floor(fz);
    if (i < 0 || j < 0 || i >= this.W - 1 || j >= this.H - 1) return WORLD.seaFloor;
    const tx = fx - i, tz = fz - j, k = j * this.W + i, h = this.h;
    return lerp(lerp(h[k], h[k + 1], tx), lerp(h[k + this.W], h[k + this.W + 1], tx), tz);
  }
  normal(x, z, out = new THREE.Vector3()) {
    const e = 2;
    out.set(this.height(x - e, z) - this.height(x + e, z), 2 * e, this.height(x, z - e) - this.height(x, z + e));
    return out.normalize();
  }
  isLandCell(x, z) {
    const i = Math.round((x - WORLD.x0) / R), j = Math.round((z - WORLD.z0) / R);
    if (i < 0 || j < 0 || i >= this.W || j >= this.H) return false;
    return this.land[j * this.W + i] === 1;
  }
  // Water depth at a point for the current tide (positive = under water).
  waterDepth(x, z) { return this.tide - this.height(x, z); }
  coastDistance(x, z) {
    const i = Math.round((x - WORLD.x0) / R), j = Math.round((z - WORLD.z0) / R);
    if (i < 0 || j < 0 || i >= this.W || j >= this.H) return 1e9;
    const k = j * this.W + i;
    return this.land[k] ? this.dSea[k] : -this.dLand[k];
  }

  // ---------------------------------------------------------------- rendering
  groundColor(x, z, h, k, out) {
    const zone = this.zones.zoneAt(x, z);
    const C = this._cols || (this._cols = { urban: new THREE.Color('#a59d8f'), plaza: new THREE.Color('#b8ae9e'), lawn: new THREE.Color('#5f8a45'),
      sand: new THREE.Color('#d9bf8c'), dune: new THREE.Color('#e0c08a'), beach: new THREE.Color('#ead7a8'), wet: new THREE.Color('#b9a57a'), bed: new THREE.Color('#6f6a52') });
    const g = zone?.ground || 'sand';
    if (this.urban[k]) out.copy(g === 'lawn' ? C.lawn : g === 'plaza' ? C.plaza : g === 'sand' ? C.beach : C.urban);
    else out.copy(z > 2900 ? C.dune : C.sand);
    const n = valueNoise(x / 23, z / 23, 3) * 0.12 + valueNoise(x / 7, z / 7, 4) * 0.05 - 0.08;
    out.offsetHSL(0, 0, n);
    if (this.kind[k] === 2 && h < 2.2) out.lerp(C.beach, smoothstep(2.2, 1.2, h));
    if (h < 0.6) out.lerp(C.wet, smoothstep(0.6, -0.2, h) * 0.7);
    if (h < -0.4) out.lerp(C.bed, smoothstep(-0.4, -4, h));
    return out;
  }
  buildChunk(ci, cj, step, size = CHUNK) {
    const n = size / R / step; // quads per side
    const verts = (n + 1) * (n + 1);
    const pos = new Float32Array((verts + (n + 1) * 4) * 3);
    const col = new Float32Array((verts + (n + 1) * 4) * 3);
    const idx = [];
    const c = new THREE.Color();
    const i0 = ci * (size / R), j0 = cj * (size / R);
    let v = 0;
    const put = (i, j, yOff = 0) => {
      const ii = Math.min(this.W - 1, i), jj = Math.min(this.H - 1, j), k = jj * this.W + ii;
      const x = this.cx(i), z = this.cz(j), h = this.h[k];
      pos[v * 3] = x; pos[v * 3 + 1] = h + yOff; pos[v * 3 + 2] = z;
      this.groundColor(x, z, h, k, c);
      col[v * 3] = c.r; col[v * 3 + 1] = c.g; col[v * 3 + 2] = c.b;
      return v++;
    };
    for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) put(i0 + a * step, j0 + b * step);
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) {
      const p = b * (n + 1) + a;
      idx.push(p, p + n + 1, p + 1, p + 1, p + n + 1, p + n + 2);
    }
    // skirts hide cracks between levels of detail
    const edges = [[0, 0, 1, 0], [0, n, 1, 0], [0, 0, 0, 1], [n, 0, 0, 1]];
    for (const [sa, sb, da, db] of edges) {
      const base = v;
      for (let t = 0; t <= n; t++) put(i0 + (sa + da * t) * step, j0 + (sb + db * t) * step, -6);
      for (let t = 0; t < n; t++) {
        const top0 = (sb + db * t) * (n + 1) + (sa + da * t), top1 = (sb + db * (t + 1)) * (n + 1) + (sa + da * (t + 1));
        idx.push(top0, base + t, top1, top1, base + t, base + t + 1, top0, top1, base + t, top1, base + t + 1, base + t);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, v * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(col.subarray(0, v * 3), 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    // the skirts are two-sided (each triangle twice, opposite winding), so their face normals cancel to zero; a zero
    // normal becomes NaN in the shader, and the bloom pass spreads NaN pixels across the screen. Point them up.
    const nrm = g.attributes.normal;
    for (let k = verts; k < v; k++) if (nrm.getX(k) ** 2 + nrm.getY(k) ** 2 + nrm.getZ(k) ** 2 < 1e-6) nrm.setXYZ(k, 0, 1, 0);
    g.computeBoundingSphere();
    return g;
  }
  chunkStats(ci, cj, size = CHUNK) {
    let mn = Infinity, mx = -Infinity;
    const i0 = ci * (size / R), j0 = cj * (size / R), n = size / R;
    for (let j = j0; j <= Math.min(this.H - 1, j0 + n); j += 4) for (let i = i0; i <= Math.min(this.W - 1, i0 + n); i += 4) {
      const h = this.h[j * this.W + i]; if (h < mn) mn = h; if (h > mx) mx = h;
    }
    return { mn, mx };
  }
}

// Streams the terrain: coarse 512 m blocks everywhere that is not deep water, swapped for four detailed 256 m chunks
// as a whole block when the camera comes near; blocks lost in the fog are not drawn (a 20 km map in few draw calls).
const BLOCK = CHUNK * 2;
export class TerrainRenderer {
  constructor(terrain, scene, material) {
    this.t = terrain; this.scene = scene; this.mat = material;
    this.BW = Math.ceil((WORLD.x1 - WORLD.x0) / BLOCK); this.BH = Math.ceil((WORLD.z1 - WORLD.z0) / BLOCK);
    this.blocks = [];
    this.nearRadius = 700; this.farLimit = 1e9;
    for (let bj = 0; bj < this.BH; bj++) for (let bi = 0; bi < this.BW; bi++) {
      const s = terrain.chunkStats(bi, bj, BLOCK);
      if (s.mx < -5.5) continue;
      const far = new THREE.Mesh(terrain.buildChunk(bi, bj, 4, BLOCK), material);
      far.receiveShadow = true; far.matrixAutoUpdate = false; far.updateMatrix();
      scene.add(far);
      const subs = [0, 1, 2, 3].map(k => ({ ci: bi * 2 + (k & 1), cj: bj * 2 + (k >> 1), near: null }));
      this.blocks.push({ bi, bj, far, subs, cx: WORLD.x0 + (bi + 0.5) * BLOCK, cz: WORLD.z0 + (bj + 0.5) * BLOCK, detail: false });
    }
  }
  rebuildAll() {
    for (const b of this.blocks) {
      b.far.geometry.dispose(); b.far.geometry = this.t.buildChunk(b.bi, b.bj, 4, BLOCK);
      for (const s of b.subs) if (s.near) { s.near.geometry.dispose(); this.scene.remove(s.near); s.near = null; }
      b.detail = false;
    }
  }
  update(camX, camZ, budget = 2) {
    let built = 0;
    for (const b of this.blocks) {
      const d = Math.hypot(Math.max(Math.abs(b.cx - camX) - BLOCK / 2, 0), Math.max(Math.abs(b.cz - camZ) - BLOCK / 2, 0)); // to the block's edge
      if (d < this.nearRadius - BLOCK / 2 + 200) {
        for (const s of b.subs) if (!s.near && built < budget) {
          s.near = new THREE.Mesh(this.t.buildChunk(s.ci, s.cj, 1), this.mat);
          s.near.receiveShadow = true; s.near.matrixAutoUpdate = false; s.near.updateMatrix(); s.near.visible = false;
          this.scene.add(s.near); built++;
        }
        b.detail = b.subs.every(s => s.near);
      } else if (d > this.nearRadius + 200 && b.subs.some(s => s.near)) {
        for (const s of b.subs) if (s.near) { this.scene.remove(s.near); s.near.geometry.dispose(); s.near = null; }
        b.detail = false;
      }
      b.far.visible = !b.detail && d < this.farLimit;
      for (const s of b.subs) if (s.near) s.near.visible = b.detail;
    }
    return built;
  }
  // Build every near chunk around a point at once (used on load and teleports so the player never falls through).
  warm(x, z) { while (this.update(x, z, 64) > 0); }
}
