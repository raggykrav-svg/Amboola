// Buildings and street furniture for every district kit (data/world/kits.js), plus countryside fill
// (pine flatwoods, mangroves, ranches). Everything is deterministic from the district id.
import * as THREE from 'three';
import { ZONES } from '../../data/world/layout.js';
import { KITS } from '../../data/world/kits.js';
import { Batcher } from './batcher.js';
import { facadeTextures, storefrontTexture, storefrontNight, roofTexture, neonAtlas, NEON_WORDS, billboardAtlas, BILLBOARDS } from './textures.js';
import { Rng, hashString } from '../core/rng.js';
import { segClosest, valueNoise, fbm, clamp } from '../core/math.js';

const col = new THREE.Color();

export class CityBuilder {
  constructor(world) {
    this.w = world; this.T = world.terrain; this.net = world.roads; this.colliders = world.colliders; this.props = world.props;
    this.B = new Batcher();
    this.mats = {};
    this.buildings = [];        // {x, z, hx, hz, ang, y0, y1, zone, kit, id}
    this.doors = [];            // street doors for interiors and pedestrian targets
    this.blocked = [];          // reserved rectangles (landmarks, interiors) that the generator must not fill
  }
  reserve(x0, z0, x1, z1) { this.blocked.push([x0, z0, x1, z1]); }
  isReserved(x, z, r = 0) {
    for (const [x0, z0, x1, z1] of this.blocked) if (x > x0 - r && x < x1 + r && z > z0 - r && z < z1 + r) return true;
    return false;
  }
  // Distance from (x, z) to the nearest road surface edge (negative = on the road).
  roadClearance(x, z, r) {
    let best = 1e9; const tmp = {};
    for (const s of this.net.segsNear(x, z)) {
      segClosest(x, z, s.ax, s.az, s.bx, s.bz, tmp);
      const d = tmp.d - s.halfW - (s.side || 0) - r;
      if (d < best) best = d;
    }
    // also check neighbor cells for large footprints
    if (r > 20) for (const [dx, dz] of [[64, 0], [-64, 0], [0, 64], [0, -64]]) for (const s of this.net.segsNear(x + dx, z + dz)) {
      segClosest(x, z, s.ax, s.az, s.bx, s.bz, tmp);
      const d = tmp.d - s.halfW - (s.side || 0) - r;
      if (d < best) best = d;
    }
    return best;
  }
  footprintOK(x, z, hx, hz, ang, margin = 1.5) {
    const r = Math.hypot(hx, hz);
    if (this.isReserved(x, z, r * 0.7)) return false;
    // corners and center must be dry land
    const c = Math.cos(ang), s = Math.sin(ang);
    const pts = [[0, 0], [hx, hz], [-hx, hz], [hx, -hz], [-hx, -hz], [hx, 0], [-hx, 0], [0, hz], [0, -hz]];
    let mn = 1e9, mx = -1e9;
    for (const [lx, lz] of pts) {
      const px = x + lx * c + lz * s, pz = z - lx * s + lz * c;
      if (!this.T.isLandCell(px, pz)) return false;
      const h = this.T.height(px, pz); if (h < 1.0) return false;
      mn = Math.min(mn, h); mx = Math.max(mx, h);
    }
    if (mx - mn > Math.max(5, r * 0.35)) return false;
    // keep off every road: test the rectangle against road segments (sample the rectangle edges)
    const tmp = {};
    const cand = new Set();
    for (const [lx, lz] of pts) { const px = x + lx * c + lz * s, pz = z - lx * s + lz * c; for (const sg of this.net.segsNear(px, pz)) cand.add(sg); }
    for (const sg of cand) {
      const reach = sg.halfW + (sg.side || 0) + margin;
      // distance from segment to rectangle: sample along the segment
      const n = Math.max(2, Math.ceil(Math.hypot(sg.bx - sg.ax, sg.bz - sg.az) / 3));
      for (let k = 0; k <= n; k++) {
        const qx = sg.ax + (sg.bx - sg.ax) * (k / n), qz = sg.az + (sg.bz - sg.az) * (k / n);
        const dx = qx - x, dz = qz - z;
        const lx = dx * c - dz * s, lz = dx * s + dz * c;
        const ex = Math.max(Math.abs(lx) - hx, 0), ez = Math.max(Math.abs(lz) - hz, 0);
        if (Math.hypot(ex, ez) < reach) return false;
      }
      void tmp;
    }
    return { mn, mx };
  }
  mat(key) { return key; }

  // ------------------------------------------------------------------ one building
  addBuilding(x, z, hx, hz, ang, height, kit, rng, zone, opts = {}) {
    const fp = this.footprintOK(x, z, hx, hz, ang, opts.margin ?? 1.2);
    if (!fp) return null;
    const y0 = fp.mn - 1.2, base = fp.mx;
    const top = base + height;
    const facade = opts.facade || kit.facade;
    const tint = col.set(rng.pick(kit.colors)).clone();
    const fac = facadeTextures(facade);
    const spec = fac.spec;
    const facKey = 'fac_' + facade;
    if (!this.mats[facKey]) this.mats[facKey] = new THREE.MeshStandardMaterial({ map: fac.day, emissiveMap: fac.night, emissive: '#ffffff', emissiveIntensity: 0, vertexColors: true, roughness: spec.glassy ? 0.35 : 0.88, metalness: spec.glassy ? 0.25 : 0 });
    const uOff = rng.int(0, spec.cols) / spec.cols, vOff = rng.int(0, spec.rows) / spec.rows;
    const store = opts.store ?? (kit.fill === 'perimeter' && height > 6.5 && !['house', 'villa', 'motel'].includes(facade));
    const storeH = 4.4;
    const b = this.B.buf(facKey, x, z);
    if (store) {
      if (!this.mats.store) this.mats.store = new THREE.MeshStandardMaterial({ map: storefrontTexture(), emissiveMap: storefrontNight(), emissive: '#ffffff', emissiveIntensity: 0, vertexColors: true, roughness: 0.6 });
      const sb = this.B.buf('store', x, z);
      this.B.box(sb, x, z, y0, base + storeH, hx, hz, ang, tint, { tileW: 16, tileH: storeH + (base - y0), faces: 'nsew', uOff: rng.int(0, 3) / 4 });
      this.B.box(b, x, z, base + storeH, top, hx, hz, ang, tint, { tileW: spec.tileW, tileH: spec.tileH, faces: 'nsew', uOff, vOff });
    } else {
      this.B.box(b, x, z, y0, top, hx, hz, ang, tint, { tileW: spec.tileW, tileH: spec.tileH, faces: 'nsew', uOff, vOff: vOff - (base - y0) / spec.tileH });
    }
    // roof
    const roofKind = kit.roof === 'hip' ? (rng.next() < 0.6 ? 'tile' : 'shingle') : (facade === 'corrugated' || facade === 'storefront' || facade === 'wood' ? 'tin' : 'flat');
    const rk = 'roof_' + roofKind;
    if (!this.mats[rk]) this.mats[rk] = new THREE.MeshStandardMaterial({ map: roofTexture(roofKind), roughness: 0.92, vertexColors: true });
    const rb = this.B.buf(rk, x, z);
    if (kit.roof === 'hip') this.hipRoof(rb, x, z, top, hx, hz, ang, Math.min(hx, hz) * 0.55);
    else {
      this.B.box(rb, x, z, top - 0.01, top, hx, hz, ang, col.set('#ffffff'), { faces: 't', roofTile: 8 });
      // parapet
      if (height > 8) this.B.box(b, x, z, top, top + 0.9, hx, hz, ang, tint, { tileW: spec.tileW, tileH: spec.tileH, faces: 'nsew', vOff: 0.95 });
    }
    this.colliders.addBox(x, z, hx, hz, ang, y0, top + (kit.roof === 'hip' ? Math.min(hx, hz) * 0.55 : 0.9), 'building', { walkableTop: kit.roof !== 'hip' });
    const rec = { x, z, hx, hz, ang, y0, base, top, kit: zone.kit, zone: zone.id, store };
    this.buildings.push(rec);
    // rooftop clutter
    if (kit.roof !== 'hip' && height > 6) {
      const n = Math.min(4, Math.floor((hx * hz) / 90));
      for (let i = 0; i < n; i++) if (rng.next() < 0.7) this.props.add('ac', x + rng.range(-hx + 2, hx - 2), top, z + rng.range(-hz + 2, hz - 2), ang, 1);
      if (kit.tank && rng.next() < kit.tank) this.props.add('watertank', x + rng.range(-hx * 0.5, hx * 0.5), top, z + rng.range(-hz * 0.5, hz * 0.5), 0, 1);
    }
    return rec;
  }
  hipRoof(b, x, z, y, hx, hz, ang, h) {
    const c = Math.cos(ang), s = Math.sin(ang);
    const P = (lx, lz, yy) => [x + lx * c + lz * s, yy, z - lx * s + lz * c];
    const o = 0.6; // eave overhang
    const A = P(-hx - o, -hz - o, y), B = P(hx + o, -hz - o, y), C = P(hx + o, hz + o, y), D = P(-hx - o, hz + o, y);
    const ridge = hx > hz ? [P(-hx + hz, 0, y + h), P(hx - hz, 0, y + h)] : [P(0, -hz + hx, y + h), P(0, hz - hx, y + h)];
    const white = col.set('#ffffff');
    const uv = [0, 0, 4, 0, 4, 2, 0, 2];
    if (hx > hz) {
      this.B.quad(b, B, A, ridge[0], ridge[1], uv, white);
      this.B.quad(b, D, C, ridge[1], ridge[0], uv, white);
      this.B.tri(b, A, D, ridge[0], [0, 0, 2, 0, 1, 1.5], white);
      this.B.tri(b, C, B, ridge[1], [0, 0, 2, 0, 1, 1.5], white);
    } else {
      this.B.quad(b, A, D, ridge[1], ridge[0], uv, white);
      this.B.quad(b, C, B, ridge[0], ridge[1], uv, white);
      this.B.tri(b, B, A, ridge[0], [0, 0, 2, 0, 1, 1.5], white);
      this.B.tri(b, D, C, ridge[1], [0, 0, 2, 0, 1, 1.5], white);
    }
  }
  // Neon blade sign sticking out of a wall at (x, y, z), facing along the wall normal (nx, nz).
  neonSign(x, y, z, nx, nz, rng, word) {
    const atlas = neonAtlas();
    if (!this.mats.neon) this.mats.neon = new THREE.MeshStandardMaterial({ map: atlas.tex, emissiveMap: atlas.tex, emissive: '#ffffff', emissiveIntensity: 0.7, roughness: 0.4, side: THREE.DoubleSide });
    const i = word !== undefined ? NEON_WORDS.indexOf(word) : rng.int(0, NEON_WORDS.length - 1);
    const N = atlas.n, u0 = (i % N) / N, v1 = 1 - Math.floor(i / N) / N, u1 = u0 + 1 / N, v0 = v1 - 1 / N;
    const w = 3.2, h = 1.6, out = 1.9;
    // blade: perpendicular to the wall, centered `out` from it
    const cx = x + nx * out, cz = z + nz * out;
    const tx = nx, tz = nz; // blade runs along the normal
    const b = this.B.buf('neon', cx, cz);
    const A = [cx - tx * w / 2, y - h / 2, cz - tz * w / 2], Bp = [cx + tx * w / 2, y - h / 2, cz + tz * w / 2];
    const C = [cx + tx * w / 2, y + h / 2, cz + tz * w / 2], D = [cx - tx * w / 2, y + h / 2, cz - tz * w / 2];
    this.B.quad(b, A, Bp, C, D, [u0, v0, u1, v0, u1, v1, u0, v1], null);
    this.B.quad(b, Bp, A, D, C, [u0, v0, u1, v0, u1, v1, u0, v1], null);
  }
  flatSign(x, y, z, nx, nz, rng, word, w = 6, h = 1.4) {
    const atlas = neonAtlas();
    if (!this.mats.neon) this.mats.neon = new THREE.MeshStandardMaterial({ map: atlas.tex, emissiveMap: atlas.tex, emissive: '#ffffff', emissiveIntensity: 0.7, roughness: 0.4, side: THREE.DoubleSide });
    const i = word !== undefined ? Math.max(0, NEON_WORDS.indexOf(word)) : rng.int(0, NEON_WORDS.length - 1);
    const N = atlas.n, u0 = (i % N) / N, v1 = 1 - Math.floor(i / N) / N, u1 = u0 + 1 / N, v0 = v1 - 1 / N;
    const tx = -nz, tz = nx, ox = x + nx * 0.25, oz = z + nz * 0.25;
    const b = this.B.buf('neon', ox, oz);
    this.B.quad(b, [ox + tx * w / 2, y - h / 2, oz + tz * w / 2], [ox - tx * w / 2, y - h / 2, oz - tz * w / 2], [ox - tx * w / 2, y + h / 2, oz - tz * w / 2], [ox + tx * w / 2, y + h / 2, oz + tz * w / 2], [u0, v0, u1, v0, u1, v1, u0, v1], null);
  }
  billboard(x, y, z, ang, idx, w = 14, h = 7) {
    const atlas = billboardAtlas();
    if (!this.mats.billboard) this.mats.billboard = new THREE.MeshStandardMaterial({ map: atlas.tex, emissiveMap: atlas.tex, emissive: '#ffffff', emissiveIntensity: 0.15, roughness: 0.7 });
    if (!this.mats.steel) this.mats.steel = new THREE.MeshStandardMaterial({ color: '#5b5f63', roughness: 0.6, metalness: 0.5, vertexColors: true });
    const i = idx % BILLBOARDS.length, cols = atlas.cols, rows = atlas.rows;
    const u0 = (i % cols) / cols, u1 = u0 + 1 / cols, v1 = 1 - Math.floor(i / cols) / rows, v0 = v1 - 1 / rows;
    const c = Math.cos(ang), s = Math.sin(ang);
    const tx = c, tz = -s, nx = s, nz = c; // panel runs along tx, faces nx
    const b = this.B.buf('billboard', x, z);
    const P = (a, yy, off = 0) => [x + tx * a + nx * off, yy, z + tz * a + nz * off];
    this.B.quad(b, P(-w / 2, y), P(w / 2, y), P(w / 2, y + h), P(-w / 2, y + h), [u0, v0, u1, v0, u1, v1, u0, v1]);
    const sb = this.B.buf('steel', x, z);
    this.B.box(sb, x - nx * 0.3, z - nz * 0.3, y - 0.3, y + h + 0.3, w / 2 + 0.3, 0.25, ang, col.set('#ffffff'), { faces: 'nsewt' });
    for (const a of [-w / 3, w / 3]) {
      const px = x + tx * a - nx * 0.6, pz = z + tz * a - nz * 0.6;
      const g = this.T.height(px, pz);
      this.B.box(sb, px, pz, g, y, 0.3, 0.3, ang, col.set('#ffffff'), { faces: 'nsew' });
      this.colliders.addBox(px, pz, 0.35, 0.35, ang, g, y, 'pole');
    }
  }

  // ------------------------------------------------------------------ districts
  buildZones(quality) {
    for (const zone of ZONES) {
      const kit = KITS[zone.kit];
      if (!kit || kit.fill === 'none') continue;
      const rng = new Rng(hashString(zone.id + zone.rect.join(',')));
      if (!zone.grid) continue;
      const [x0, z0, x1, z1] = zone.rect;
      const gx0 = zone.gx ? zone.gx[1] : x0; // beach zones: buildings east of Ocean Avenue
      const nx = Math.max(1, Math.round(((zone.gx ? zone.gx[1] : x1) - (zone.gx ? zone.gx[0] : x0)) / zone.grid[0]));
      const nz = Math.max(1, Math.round((z1 - z0) / zone.grid[1]));
      if (zone.gx) {
        // beachfront strip between Ocean Avenue and the sand, plus the inland strip
        const bz = (z1 - z0) / nz;
        for (let j = 0; j < nz; j++) {
          this.fillStrip(zone, kit, rng, gx0 + 9, z0 + j * bz + 9, gx0 + 9 + 26, z0 + (j + 1) * bz - 9, 'w');
          this.fillStrip(zone, kit, rng, zone.gx[0] + 9, z0 + j * bz + 9, zone.gx[1] - 9, z0 + (j + 1) * bz - 9, 'both');
        }
        continue;
      }
      const bw = (x1 - x0) / nx, bh = (z1 - z0) / nz;
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        const bx0 = x0 + i * bw, bz0 = z0 + j * bh;
        const inset = 8.5;
        const block = [bx0 + inset, bz0 + inset, bx0 + bw - inset, bz0 + bh - inset];
        if (block[2] - block[0] < 10 || block[3] - block[1] < 10) continue;
        switch (kit.fill) {
          case 'perimeter': this.fillPerimeter(zone, kit, rng, block); break;
          case 'scatter': this.fillScatter(zone, kit, rng, block); break;
          case 'single': this.fillSingle(zone, kit, rng, block); break;
          case 'yard': this.fillYard(zone, kit, rng, block); break;
          case 'park': this.fillPark(zone, kit, rng, block); break;
        }
      }
    }
  }
  heightFor(kit, rng, zone, x, z) {
    const [x0, z0, x1, z1] = zone.rect;
    let t = Math.pow(rng.next(), kit.hPow || 1);
    if (zone.kit === 'tower' || zone.kit === 'goldpoint') {
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      const d = Math.hypot((x - cx) / ((x1 - x0) / 2), (z - cz) / ((z1 - z0) / 2));
      t = clamp(t * (1.25 - d * 0.6), 0, 1);
    }
    return kit.h[0] + (kit.h[1] - kit.h[0]) * t;
  }
  // Buildings along all four sides of a block, facing the streets.
  fillPerimeter(zone, kit, rng, [x0, z0, x1, z1]) {
    const W = x1 - x0, H = z1 - z0;
    const dMax = kit.d[1], dMin = kit.d[0];
    if (W < dMin * 2 + 4 || H < dMin * 2 + 4) {
      const h = this.heightFor(kit, rng, zone, (x0 + x1) / 2, (z0 + z1) / 2);
      this.decorate(this.addBuilding((x0 + x1) / 2, (z0 + z1) / 2, W / 2, H / 2, 0, h, kit, rng, zone), kit, rng, null);
      return;
    }
    const depthNS = Math.min(dMax, H / 2 - 2), depthEW = Math.min(dMax, W / 2 - 2);
    // north and south rows run the full width
    for (const side of ['n', 's']) {
      let x = x0;
      while (x < x1 - 4) {
        const w = Math.min(rng.range(kit.w[0], kit.w[1]), x1 - x);
        if (w < 6) break;
        const d = rng.range(dMin, depthNS);
        const cz = side === 'n' ? z0 + d / 2 : z1 - d / 2;
        if (rng.next() > kit.gap) {
          const h = this.heightFor(kit, rng, zone, x + w / 2, cz);
          const rec = this.addBuilding(x + w / 2, cz, w / 2 - 0.3, d / 2, 0, h, kit, rng, zone);
          this.decorate(rec, kit, rng, side === 'n' ? [0, -1] : [0, 1]);
        } else this.lotFill(zone, kit, rng, x + w / 2, cz, w / 2, d / 2);
        x += w;
      }
    }
    for (const side of ['w', 'e']) {
      let z = z0 + depthNS;
      while (z < z1 - depthNS - 4) {
        const w = Math.min(rng.range(kit.w[0], kit.w[1]), z1 - depthNS - z);
        if (w < 6) break;
        const d = rng.range(dMin, depthEW);
        const cx = side === 'w' ? x0 + d / 2 : x1 - d / 2;
        if (rng.next() > kit.gap) {
          const h = this.heightFor(kit, rng, zone, cx, z + w / 2);
          const rec = this.addBuilding(cx, z + w / 2, d / 2, w / 2 - 0.3, 0, h, kit, rng, zone);
          this.decorate(rec, kit, rng, side === 'w' ? [-1, 0] : [1, 0]);
        } else this.lotFill(zone, kit, rng, cx, z + w / 2, d / 2, w / 2);
        z += w;
      }
    }
    // courtyard trees
    if (kit.tree && W > 60 && H > 60 && rng.next() < 0.5) this.tree(kit.tree, (x0 + x1) / 2, (z0 + z1) / 2, rng);
  }
  // A one-sided strip (beachfront hotels) or both sides.
  fillStrip(zone, kit, rng, x0, z0, x1, z1, mode) {
    if (x1 - x0 < 8) return;
    let z = z0;
    while (z < z1 - 6) {
      const w = Math.min(rng.range(kit.w[0], kit.w[1]), z1 - z);
      if (w < 8) break;
      const d = Math.min(x1 - x0, rng.range(kit.d[0], kit.d[1]));
      if (rng.next() > kit.gap) {
        const cx = mode === 'w' ? x0 + d / 2 : (x0 + x1) / 2;
        const h = this.heightFor(kit, rng, zone, cx, z + w / 2);
        const rec = this.addBuilding(cx, z + w / 2, d / 2, w / 2 - 0.5, 0, h, kit, rng, zone);
        this.decorate(rec, kit, rng, [-1, 0]);
      }
      z += w + rng.range(2, 8);
    }
  }
  fillScatter(zone, kit, rng, [x0, z0, x1, z1]) {
    const W = x1 - x0, H = z1 - z0;
    const sb = kit.setback;
    // houses face the north and south streets, backyards meet in the middle
    for (const side of ['n', 's']) {
      let x = x0 + 2;
      while (x < x1 - 8) {
        const w = rng.range(kit.w[0], kit.w[1]), d = rng.range(kit.d[0], kit.d[1]);
        const lotW = w + rng.range(5, 12);
        if (x + lotW > x1) break;
        const cz = side === 'n' ? z0 + sb + d / 2 : z1 - sb - d / 2;
        if (Math.abs(cz - (z0 + z1) / 2) < d / 2 && side === 's') break;
        if (rng.next() > kit.gap) {
          const h = rng.range(kit.h[0], kit.h[1]);
          const rec = this.addBuilding(x + lotW / 2, cz, w / 2, d / 2, 0, h, kit, rng, zone, { store: false, margin: 3 });
          if (rec) {
            const back = side === 'n' ? 1 : -1;
            if (kit.pool && rng.next() < kit.pool) this.pool(x + lotW / 2, cz + back * (d / 2 + 6), Math.min(w * 0.4, 5), 3, rng);
            if (kit.hedge && rng.next() < kit.hedge) this.hedge(x + lotW / 2, cz - back * (d / 2 + sb - 2), lotW / 2 - 1);
            if (kit.tree) this.tree(kit.tree, x + lotW / 2 + rng.range(-w / 2, w / 2), cz - back * (d / 2 + sb * 0.6), rng);
          }
        }
        x += lotW;
      }
    }
    if (kit.lawnTrees) {
      const n = Math.round(((W * H) / 2500) * kit.lawnTrees);
      for (let i = 0; i < n; i++) this.tree(kit.tree, rng.range(x0, x1), rng.range(z0, z1), rng, true);
    }
  }
  fillSingle(zone, kit, rng, [x0, z0, x1, z1]) {
    const W = x1 - x0, H = z1 - z0;
    const w = Math.min(W - kit.setback, rng.range(kit.w[0], kit.w[1])), d = Math.min(H - kit.setback, rng.range(kit.d[0], kit.d[1]));
    if (w < 20 || d < 20) return;
    const cx = (x0 + x1) / 2, cz = z0 + d / 2 + 6;
    const rec = this.addBuilding(cx, cz, w / 2, d / 2, 0, rng.range(kit.h[0], kit.h[1]), kit, rng, zone, { store: false });
    if (rec) {
      this.flatSign(cx, rec.top - 2.2, cz + d / 2, 0, 1, rng, rng.pick(['SUNLOFT', 'MARKET', 'PHARMACY', 'GYM', 'BOOKS', 'ARCADE']), Math.min(24, w * 0.4), 3.2);
      // parking lot lights and cars are spawned by the traffic system; lot lamps here
      for (let x = x0 + 10; x < x1 - 10; x += 40) for (let z = cz + d / 2 + 16; z < z1 - 8; z += 36) {
        const g = this.T.height(x, z);
        this.props.add('lamp', x, g, z, rng.range(0, 6), 1);
        this.colliders.addCyl(x, z, 0.18, g, g + 7, 'pole', { breakable: true });
        this.w.lampSpots.push([x, g + 0.02, z + 2]);
      }
    }
  }
  fillYard(zone, kit, rng, [x0, z0, x1, z1]) {
    const W = x1 - x0, H = z1 - z0;
    // one shed or warehouse at the north edge, the rest is yard
    const w = Math.min(W - 6, rng.range(kit.w[0], kit.w[1])), d = Math.min(H * 0.45, rng.range(kit.d[0], kit.d[1]));
    if (rng.next() > kit.gap && w > 12) this.decorate(this.addBuilding(x0 + w / 2 + 3, z0 + d / 2, w / 2, d / 2, 0, rng.range(kit.h[0], kit.h[1]), kit, rng, zone, { store: false }), kit, rng, [0, -1]);
    const yz0 = z0 + d + 8;
    if (kit.yardItems === 'containers') {
      const palette = ['#b8432f', '#2f6fa8', '#d9a428', '#3f8a5a', '#8a3f6f', '#e0e0d8', '#4a5a6a', '#c86a2a'];
      for (let z = yz0 + 3; z < z1 - 3; z += 3.2) for (let x = x0 + 8; x < x1 - 8; x += 14) {
        if (rng.next() < 0.25) continue;
        const stack = rng.int(1, 4);
        const g = this.T.height(x, z); if (g < 1) continue;
        if (this.roadClearance(x, z, 7) < 0) continue;
        for (let s = 0; s < stack; s++) this.props.add('container', x, g + s * 2.6, z, 0, 1, new THREE.Color(rng.pick(palette)));
        this.colliders.addBox(x, z, 6.1, 1.22, 0, g, g + stack * 2.6, 'container', { walkableTop: true });
      }
    } else if (kit.yardItems === 'tanks') {
      for (let z = yz0 + 10; z < z1 - 10; z += 22) for (let x = x0 + 12; x < x1 - 12; x += 24) {
        if (rng.next() < 0.3) continue;
        const g = this.T.height(x, z); if (g < 1 || this.roadClearance(x, z, 9) < 0) continue;
        const big = rng.next() < 0.5;
        this.props.add(big ? 'tank' : 'tank_small', x, g, z, 0, big ? rng.range(0.8, 1.1) : 1);
        this.colliders.addCyl(x, z, big ? 7 : 2.6, g, g + (big ? 10 : 7), 'tank');
      }
    } else if (kit.yardItems === 'tires') {
      for (let i = 0; i < W * H / 600; i++) {
        const x = rng.range(x0 + 4, x1 - 4), z = rng.range(yz0, z1 - 4), g = this.T.height(x, z);
        if (this.roadClearance(x, z, 2) < 0) continue;
        const n = rng.int(2, 6);
        for (let k = 0; k < n; k++) this.props.add('tires', x, g + k * 0.55, z, rng.range(0, 3), 1);
      }
      for (let i = 0; i < 6; i++) { const x = rng.range(x0, x1), z = rng.range(yz0, z1); this.props.add('barrel', x, this.T.height(x, z), z, 0, 1, new THREE.Color(rng.pick(['#2d5f8f', '#8f2d2d', '#2d8f4a']))); }
    } else if (kit.yardItems === 'pipes') {
      for (let i = 0; i < 8; i++) { const x = rng.range(x0 + 5, x1 - 5), z = rng.range(yz0, z1 - 5); this.props.add('tank_small', x, this.T.height(x, z), z, 0, 0.6); }
    }
  }
  fillPark(zone, kit, rng, [x0, z0, x1, z1]) {
    const W = x1 - x0, H = z1 - z0;
    const n = Math.round((W * H) / 900);
    for (let i = 0; i < n; i++) this.tree(kit.tree, rng.range(x0 + 3, x1 - 3), rng.range(z0 + 3, z1 - 3), rng, true);
    for (let i = 0; i < W * H / 4000; i++) {
      const x = rng.range(x0 + 5, x1 - 5), z = rng.range(z0 + 5, z1 - 5);
      this.props.add('bench', x, this.T.height(x, z), z, rng.int(0, 3) * Math.PI / 2, 1);
    }
    for (let x = x0 + 20; x < x1 - 10; x += 45) for (let z = z0 + 20; z < z1 - 10; z += 45) {
      const g = this.T.height(x, z);
      this.props.add('lamp_deco', x, g, z, 0, 1);
      this.w.lampSpots.push([x, g + 0.02, z]);
    }
  }
  lotFill(zone, kit, rng, x, z, hx, hz) {
    // an empty lot becomes a parking lot, a plaza with a tree, or a billboard
    if (rng.next() < 0.3 && kit.tree) this.tree(kit.tree, x, z, rng);
    else if (rng.next() < 0.15 && hx > 6) {
      const g = this.T.height(x, z);
      if (this.roadClearance(x, z, 8) > 0) this.billboard(x, g + 6, z, 0, rng.int(0, 99));
    }
  }
  decorate(rec, kit, rng, normal) {
    if (!rec) return;
    if (!normal) normal = [0, 1];
    const [nx, nz] = normal;
    // point on the street-facing wall
    const fx = rec.x + nx * rec.hx, fz = rec.z + nz * rec.hz;
    const tx = -nz, tz = nx;
    const wallLen = nx ? rec.hz * 2 : rec.hx * 2;
    // pedestrian door
    this.doors.push({ x: fx + nx * 1.2, z: fz + nz * 1.2, y: rec.base, nx, nz, zone: rec.zone });
    if (rec.store && kit.awning && rng.next() < kit.awning) {
      if (!this.mats.awning) this.mats.awning = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
      const b = this.B.buf('awning', fx, fz), a = wallLen * 0.42, y = rec.base + 3.6, out = 1.8;
      const c = col.set(rng.pick(['#c0392b', '#1d8a8a', '#e8a33a', '#2c3e50', '#27ae60', '#8e44ad', '#f4efe6']));
      this.B.quad(b, [fx - tx * a + nx * out, y - 0.6, fz - tz * a + nz * out], [fx + tx * a + nx * out, y - 0.6, fz + tz * a + nz * out], [fx + tx * a, y, fz + tz * a], [fx - tx * a, y, fz - tz * a], null, c);
    }
    if (kit.neon && rng.next() < kit.neon && rec.top - rec.base > 6) {
      const along = rng.range(-wallLen * 0.35, wallLen * 0.35);
      if (kit.signs === 'vertical' || rng.next() < 0.5) this.neonSign(fx + tx * along, rec.base + rng.range(5.5, Math.min(12, rec.top - rec.base - 1)), fz + tz * along, nx, nz, rng);
      else this.flatSign(fx + tx * along, rec.base + 5.2, fz + tz * along, nx, nz, rng, undefined, Math.min(7, wallLen * 0.6), 1.5);
    }
    if (kit.mural && rng.next() < kit.mural) {
      if (!this.mats.mural) this.mats.mural = new THREE.MeshStandardMaterial({ map: billboardAtlas().tex, roughness: 0.9 });
    }
  }
  tree(type, x, z, rng, checkRoad = false) {
    if (!type) return;
    const g = this.T.height(x, z);
    if (g < 0.6 || !this.T.isLandCell(x, z)) return;
    if (checkRoad && this.roadClearance(x, z, 1.5) < 0) return;
    for (const b of this.nearBuildings(x, z)) if (Math.abs(x - b.x) < b.hx + 2 && Math.abs(z - b.z) < b.hz + 2) return;
    const s = rng.range(0.8, 1.25);
    this.props.add(type, x, g, z, rng.range(0, 6.28), s);
    this.colliders.addCyl(x, z, type === 'oak' ? 0.45 : 0.3, g, g + 6, 'tree');
  }
  nearBuildings(x, z) {
    if (!this._bgrid || this._bgridN !== this.buildings.length) {
      this._bgrid = new Map(); this._bgridN = this.buildings.length;
      for (const b of this.buildings) {
        const k = Math.floor(b.x / 64) * 9973 + Math.floor(b.z / 64);
        if (!this._bgrid.has(k)) this._bgrid.set(k, []);
        this._bgrid.get(k).push(b);
      }
    }
    const out = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const a = this._bgrid.get((Math.floor(x / 64) + i) * 9973 + Math.floor(z / 64) + j); if (a) out.push(...a); }
    return out;
  }
  pool(x, z, hx, hz, rng) {
    if (!this.mats.pool) this.mats.pool = new THREE.MeshStandardMaterial({ color: '#3fb8d6', roughness: 0.15, metalness: 0.1, emissive: '#0a3a48', emissiveIntensity: 0.3, polygonOffset: true, polygonOffsetFactor: -2 });
    const g = this.T.height(x, z) + 0.05;
    const b = this.B.buf('pool', x, z);
    this.B.quad(b, [x - hx, g, z + hz], [x + hx, g, z + hz], [x + hx, g, z - hz], [x - hx, g, z - hz], null, null, [0, 1, 0]);
  }
  hedge(x, z, half) {
    if (!this.mats.hedge) this.mats.hedge = new THREE.MeshStandardMaterial({ color: '#3f6b2e', roughness: 1, vertexColors: true });
    const g = this.T.height(x, z);
    const b = this.B.buf('hedge', x, z);
    this.B.box(b, x, z, g, g + 1.6, half, 0.6, 0, col.set('#ffffff'), { faces: 'nsewt' });
    this.colliders.addBox(x, z, half, 0.6, 0, g, g + 1.6, 'hedge');
  }

  // ------------------------------------------------------------------ countryside
  buildCountryside(quality) {
    const T = this.T, Z = this.w.zones;
    const rng = new Rng(4242);
    const density = quality === 'low' ? 0.45 : quality === 'mid' ? 0.75 : 1;
    // Ridge County: pine flatwoods in noisy patches; Reach: mangroves on marsh; keys and coasts: palms.
    const step = 15;
    for (let z = -5700; z < 6300; z += step) for (let x = -5300; x < 4500; x += step) {
      const jx = x + (valueNoise(x * 0.37, z * 0.21, 1) - 0.5) * step, jz = z + (valueNoise(x * 0.19, z * 0.41, 2) - 0.5) * step;
      if (!T.isLandCell(jx, jz)) continue;
      const zone = Z.zoneAt(jx, jz);
      const region = Z.regionAt(jx, jz);
      const h = T.height(jx, jz);
      let type = null, p = 0;
      if (region === 'region.heatridge' && (!zone || ['ranch', 'scrub', 'speedway', 'ranch_town', 'rural_town'].includes(zone.kit))) {
        const forest = fbm(jx / 700, jz / 700, 3, 31);
        if (zone && zone.kit !== 'scrub') p = 0.02;
        else p = forest > 0.5 ? 0.34 : forest > 0.42 ? 0.1 : 0.015;
        type = zone?.kit === 'scrub' ? (rng.next() < 0.6 ? 'shrub' : 'pine') : 'pine';
      } else if (region === 'region.mangrove') {
        if (h < 0.35 || h > 2.4) continue;
        p = zone && ['reach', 'stilt', 'hammock'].includes(zone.kit) ? 0.12 : 0.3;
        type = h > 1.4 && rng.next() < 0.3 ? 'palm' : 'mangrove';
      } else if (region === 'region.gulfveil' && !zone) { p = 0.05; type = rng.next() < 0.5 ? 'shrub' : 'palm'; }
      else if (region === 'region.saffron_keys') { p = zone ? 0.08 : 0.12; type = 'palm'; }
      else if (!zone && region === 'region.north_palisades') { p = 0.05; type = 'royal_palm'; }
      else continue;
      if (rng.next() > p * density) continue;
      if (h < 0.3) continue;
      if (this.roadClearance(jx, jz, 2) < 0) continue;
      if (this.isReserved(jx, jz, 3)) continue;
      const s = rng.range(0.75, 1.3);
      this.props.add(type, jx, h, jz, rng.range(0, 6.28), s);
      if (type !== 'shrub') this.colliders.addCyl(jx, jz, type === 'mangrove' ? 0.8 : 0.32, h, h + 6, 'tree');
    }
    // ranch houses and barns along Cattle Line Road and the rural roads
    for (const e of this.net.edges) {
      if (e.kind !== 'rural' && e.kind !== 'dirt') continue;
      const r2 = new Rng(e.id * 7 + 3);
      for (let s = 60; s < e.len - 60; s += r2.range(160, 360)) {
        const p = this.net.pointOnEdge(e, s), side = r2.next() < 0.5 ? -1 : 1;
        const off = e.halfW + r2.range(18, 40);
        const x = p.x - p.dz * off * side, z = p.z + p.dx * off * side;
        const region = Z.regionAt(x, z);
        if (region !== 'region.heatridge' && region !== 'region.gulfveil' && region !== 'region.saffron_keys') continue;
        if (Z.zoneAt(x, z) && !['ranch', 'scrub'].includes(Z.zoneAt(x, z).kit)) continue;
        const ang = Math.atan2(p.dx, p.dz);
        const kit = region === 'region.saffron_keys' ? KITS.beach_house : KITS.rural_town;
        const barn = r2.next() < 0.35 && region === 'region.heatridge';
        const zoneLike = { id: 'rural', kit: 'rural_town', rect: [x - 20, z - 20, x + 20, z + 20] };
        const rec = this.addBuilding(x, z, barn ? 9 : 6, barn ? 12 : 5, ang, barn ? 8 : r2.range(3.5, 5), { ...kit, roof: barn ? null : 'hip', colors: barn ? ['#8b3a2b', '#6f6a5f', '#9b8b6a'] : kit.colors }, r2, zoneLike, { store: false, facade: barn ? 'corrugated' : 'house', margin: 4 });
        if (rec) this.doors.push({ x: x + p.dz * side * 8, z: z - p.dx * side * 8, y: rec.base, nx: 0, nz: 1, zone: 'rural' });
      }
    }
  }
  build(scene) {
    const meshes = this.B.build(this.mats, scene, { castShadow: true });
    return meshes;
  }
}
