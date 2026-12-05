// Collision world: static colliders in a uniform grid (buildings, walls, poles, trees) plus a dynamic grid
// for moving actors. Colliders are vertical prisms: an oriented box or a cylinder between y0 and y1.
const CELL = 24;

export class StaticColliders {
  constructor() { this.cells = new Map(); this.list = []; this.stamp = 0; }
  _key(i, j) { return i * 73856093 ^ j * 19349663; }
  _insert(c) {
    c.id = this.list.length; this.list.push(c); c.mark = 0;
    const i0 = Math.floor((c.x - c.r) / CELL), i1 = Math.floor((c.x + c.r) / CELL);
    const j0 = Math.floor((c.z - c.r) / CELL), j1 = Math.floor((c.z + c.r) / CELL);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const k = this._key(i, j);
      let arr = this.cells.get(k); if (!arr) this.cells.set(k, (arr = []));
      arr.push(c);
    }
    return c;
  }
  // Oriented box: half extents hx (along local x), hz, rotated by ang around y.
  addBox(x, z, hx, hz, ang, y0, y1, tag = 'wall', data) {
    const c = Math.cos(ang), s = Math.sin(ang);
    return this._insert({ type: 0, x, z, hx, hz, c, s, y0, y1, r: Math.hypot(hx, hz), tag, data, walkable: !!data?.walkableTop });
  }
  addCyl(x, z, rad, y0, y1, tag = 'pole', data) {
    return this._insert({ type: 1, x, z, rad, y0, y1, r: rad, tag, data, walkable: !!data?.walkableTop });
  }
  remove(c) { c.dead = true; }
  // take a collider out of the grid for good (rooms that are built and thrown away)
  erase(c) {
    c.dead = true;
    const i0 = Math.floor((c.x - c.r) / CELL), i1 = Math.floor((c.x + c.r) / CELL), j0 = Math.floor((c.z - c.r) / CELL), j1 = Math.floor((c.z + c.r) / CELL);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const arr = this.cells.get(this._key(i, j)); const k = arr ? arr.indexOf(c) : -1; if (k >= 0) arr.splice(k, 1); }
  }
  query(x, z, r, out = []) {
    out.length = 0; this.stamp++;
    const i0 = Math.floor((x - r) / CELL), i1 = Math.floor((x + r) / CELL);
    const j0 = Math.floor((z - r) / CELL), j1 = Math.floor((z + r) / CELL);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const arr = this.cells.get(this._key(i, j)); if (!arr) continue;
      for (const c of arr) {
        if (c.mark === this.stamp || c.dead) continue; c.mark = this.stamp;
        const dx = c.x - x, dz = c.z - z, rr = c.r + r;
        if (dx * dx + dz * dz < rr * rr) out.push(c);
      }
    }
    return out;
  }
  // Push a vertical circle (actor footprint) out of colliders overlapping [y, y+h]. Returns true if it touched.
  resolveCircle(p, rad, h, out = { nx: 0, nz: 0, hit: null }) {
    const cands = this.query(p.x, p.z, rad + 0.5, this._tmp || (this._tmp = []));
    let touched = false; out.hit = null; out.nx = 0; out.nz = 0;
    for (let iter = 0; iter < 3; iter++) {
      let any = false;
      for (const c of cands) {
        if (p.y + h < c.y0 + 0.05 || p.y > c.y1 - 0.35) continue; // step over low things, pass under high things
        const r = pushCircle(c, p.x, p.z, rad);
        if (r) { p.x += r.x; p.z += r.z; any = touched = true; out.hit = c; out.nx = r.nx; out.nz = r.nz; }
      }
      if (!any) break;
    }
    return touched;
  }
  // Highest collider top under (x, z) within [y-maxDrop, y+step]: lets actors stand on crates, decks and roofs.
  topAt(x, z, y, rad = 0.3, step = 0.6) {
    const cands = this.query(x, z, rad, this._tmp2 || (this._tmp2 = []));
    let best = -Infinity;
    for (const c of cands) {
      if (!c.walkable) continue;
      if (c.y1 > y + step || c.y1 < best) continue;
      if (insideXZ(c, x, z, rad * 0.5)) best = c.y1;
    }
    return best;
  }
  // Ray vs colliders (segment from o along unit d up to maxDist). Returns {t, c, nx, nz} or null.
  raycast(ox, oy, oz, dx, dy, dz, maxDist, filter) {
    let best = null;
    const step = CELL * 0.75;
    const n = Math.ceil(maxDist / step);
    this.stamp++;
    const st = this.stamp;
    for (let k = 0; k <= n && !best; k++) {
      const s = Math.min(k * step, maxDist);
      const px = ox + dx * s, pz = oz + dz * s;
      const i = Math.floor(px / CELL), j = Math.floor(pz / CELL);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const arr = this.cells.get(this._key(i + a, j + b)); if (!arr) continue;
        for (const c of arr) {
          if (c.mark === st || c.dead) continue; c.mark = st;
          if (filter && !filter(c)) continue;
          const hit = rayCollider(c, ox, oy, oz, dx, dy, dz, maxDist);
          if (hit && (!best || hit.t < best.t)) best = hit;
        }
      }
    }
    return best;
  }
}

function insideXZ(c, x, z, pad = 0) {
  if (c.type === 1) return (x - c.x) ** 2 + (z - c.z) ** 2 < (c.rad + pad) ** 2;
  const dx = x - c.x, dz = z - c.z;
  const lx = dx * c.c + dz * c.s, lz = -dx * c.s + dz * c.c;
  return Math.abs(lx) < c.hx + pad && Math.abs(lz) < c.hz + pad;
}
export { insideXZ };

function pushCircle(c, x, z, rad) {
  if (c.type === 1) {
    const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz), m = c.rad + rad;
    if (d >= m || d < 1e-6) return null;
    const k = (m - d) / d;
    return { x: dx * k, z: dz * k, nx: dx / d, nz: dz / d };
  }
  const dx = x - c.x, dz = z - c.z;
  const lx = dx * c.c + dz * c.s, lz = -dx * c.s + dz * c.c;
  const cx = Math.max(-c.hx, Math.min(c.hx, lx)), cz = Math.max(-c.hz, Math.min(c.hz, lz));
  let ex = lx - cx, ez = lz - cz;
  let d = Math.hypot(ex, ez);
  let nlx, nlz, pen;
  if (d > 1e-6) {
    if (d >= rad) return null;
    nlx = ex / d; nlz = ez / d; pen = rad - d;
  } else { // center inside the box: push out along the shallowest axis
    const px = c.hx - Math.abs(lx), pz = c.hz - Math.abs(lz);
    if (px < pz) { nlx = Math.sign(lx) || 1; nlz = 0; pen = px + rad; } else { nlx = 0; nlz = Math.sign(lz) || 1; pen = pz + rad; }
  }
  const nx = nlx * c.c - nlz * c.s, nz = nlx * c.s + nlz * c.c;
  return { x: nx * pen, z: nz * pen, nx, nz };
}
export { pushCircle };

function rayCollider(c, ox, oy, oz, dx, dy, dz, maxDist) {
  let t0 = 0, t1 = maxDist, nx = 0, nz = 0;
  if (c.type === 1) {
    const fx = ox - c.x, fz = oz - c.z;
    const a = dx * dx + dz * dz; if (a < 1e-9) return null;
    const b = 2 * (fx * dx + fz * dz), cc = fx * fx + fz * fz - c.rad * c.rad;
    const disc = b * b - 4 * a * cc; if (disc < 0) return null;
    const sq = Math.sqrt(disc);
    const ta = (-b - sq) / (2 * a), tb = (-b + sq) / (2 * a);
    if (tb < 0 || ta > maxDist) return null;
    t0 = Math.max(0, ta);
    const hx = fx + dx * t0, hz = fz + dz * t0, l = Math.hypot(hx, hz) || 1; nx = hx / l; nz = hz / l;
  } else {
    // into local space
    const lox = (ox - c.x) * c.c + (oz - c.z) * c.s, loz = -(ox - c.x) * c.s + (oz - c.z) * c.c;
    const ldx = dx * c.c + dz * c.s, ldz = -dx * c.s + dz * c.c;
    let enterAxis = -1;
    for (let ax = 0; ax < 2; ax++) {
      const o = ax ? loz : lox, d = ax ? ldz : ldx, h = ax ? c.hz : c.hx;
      if (Math.abs(d) < 1e-9) { if (o < -h || o > h) return null; continue; }
      let ta = (-h - o) / d, tb = (h - o) / d;
      if (ta > tb) [ta, tb] = [tb, ta];
      if (ta > t0) { t0 = ta; enterAxis = ax; }
      if (tb < t1) t1 = tb;
      if (t0 > t1) return null;
    }
    if (enterAxis === 0) { const s = -Math.sign(ldx); nx = s * c.c; nz = s * c.s; }
    else if (enterAxis === 1) { const s = -Math.sign(ldz); nx = -s * c.s; nz = s * c.c; }
  }
  const y = oy + dy * t0;
  if (y < c.y0 || y > c.y1) {
    // could still enter through the top or bottom face
    if (Math.abs(dy) < 1e-6) return null;
    const ty = dy < 0 ? (c.y1 - oy) / dy : (c.y0 - oy) / dy;
    if (ty < t0 || ty > t1 || ty < 0 || ty > maxDist) return null;
    return { t: ty, c, nx: 0, nz: 0, ny: dy < 0 ? 1 : -1 };
  }
  return { t: t0, c, nx, nz, ny: 0 };
}

// Dynamic grid for actors (peds, vehicles): rebuilt every simulation tick, which is cheap at these counts.
export class DynamicGrid {
  constructor(cell = 12) { this.cell = cell; this.cells = new Map(); }
  clear() { for (const a of this.cells.values()) a.length = 0; }
  key(x, z) { return Math.floor(x / this.cell) * 73856093 ^ Math.floor(z / this.cell) * 19349663; }
  insert(obj, x, z) {
    const k = this.key(x, z);
    let arr = this.cells.get(k); if (!arr) this.cells.set(k, (arr = []));
    arr.push(obj);
  }
  query(x, z, r, out = []) {
    out.length = 0;
    const c = this.cell;
    for (let i = Math.floor((x - r) / c); i <= Math.floor((x + r) / c); i++)
      for (let j = Math.floor((z - r) / c); j <= Math.floor((z + r) / c); j++) {
        const arr = this.cells.get(i * 73856093 ^ j * 19349663);
        if (arr) for (const o of arr) out.push(o);
      }
    return out;
  }
}
