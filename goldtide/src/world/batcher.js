// Geometry batcher: collects quads and boxes per (material key, 512 m chunk) and merges them into one mesh each,
// so the whole city draws in a few hundred calls with frustum culling per chunk.
import * as THREE from 'three';

export const BATCH_CHUNK = 512;

class Buf {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.idx = []; this.n = 0; }
}

export class Batcher {
  constructor() { this.map = new Map(); }
  buf(key, x, z) {
    const ck = Math.floor(x / BATCH_CHUNK) + ':' + Math.floor(z / BATCH_CHUNK);
    let m = this.map.get(key); if (!m) this.map.set(key, (m = new Map()));
    let b = m.get(ck); if (!b) m.set(ck, (b = new Buf()));
    return b;
  }
  // Quad a-b-c-d (counter-clockwise seen from the front). uvs: [u0,v0,u1,v1,u2,v2,u3,v3]. color: THREE.Color or null.
  quad(b, a, bb, c, d, uvs, color, normal) {
    let nx, ny, nz;
    if (normal) [nx, ny, nz] = normal;
    else {
      const ux = bb[0] - a[0], uy = bb[1] - a[1], uz = bb[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
      nx = uy * vz - uz * vy; ny = uz * vx - ux * vz; nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    }
    const base = b.n;
    for (const p of [a, bb, c, d]) { b.pos.push(p[0], p[1], p[2]); b.nor.push(nx, ny, nz); }
    b.uv.push(...(uvs || [0, 0, 1, 0, 1, 1, 0, 1]));
    const r = color ? color.r : 1, g = color ? color.g : 1, bl = color ? color.b : 1;
    for (let i = 0; i < 4; i++) b.col.push(r, g, bl);
    b.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    b.n += 4;
  }
  tri(b, a, bb, c, uvs, color) {
    const ux = bb[0] - a[0], uy = bb[1] - a[1], uz = bb[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const base = b.n;
    for (const p of [a, bb, c]) { b.pos.push(p[0], p[1], p[2]); b.nor.push(nx, ny, nz); }
    b.uv.push(...(uvs || [0, 0, 1, 0, 0.5, 1]));
    const r = color ? color.r : 1, g = color ? color.g : 1, bl = color ? color.b : 1;
    for (let i = 0; i < 3; i++) b.col.push(r, g, bl);
    b.idx.push(base, base + 1, base + 2);
    b.n += 3;
  }
  // Oriented box: center x,z, bottom y0, top y1, half extents hx (along heading) hz, rotation ang (radians about y).
  // uvMode 'meters' maps walls in meters / (tileW, tileH); faces: which faces to emit ('nsewtb').
  box(b, x, z, y0, y1, hx, hz, ang, color, { tileW = 1, tileH = 1, faces = 'nsewt', uOff = 0, vOff = 0, roofTile = 0 } = {}) {
    const c = Math.cos(ang), s = Math.sin(ang);
    const P = (lx, lz, y) => [x + lx * c + lz * s, y, z - lx * s + lz * c];
    const corners = [P(-hx, -hz, 0), P(hx, -hz, 0), P(hx, hz, 0), P(-hx, hz, 0)];
    const H = y1 - y0;
    const walls = [[0, 1, 2 * hx, 'n'], [1, 2, 2 * hz, 'e'], [2, 3, 2 * hx, 's'], [3, 0, 2 * hz, 'w']];
    for (const [i0, i1, w, f] of walls) {
      if (!faces.includes(f)) continue;
      const p0 = corners[i0], p1 = corners[i1];
      const u1 = w / tileW;
      this.quad(b, [p1[0], y0, p1[2]], [p0[0], y0, p0[2]], [p0[0], y1, p0[2]], [p1[0], y1, p1[2]],
        [uOff, vOff, uOff + u1, vOff, uOff + u1, vOff + H / tileH, uOff, vOff + H / tileH], color);
    }
    if (faces.includes('t')) {
      const t = roofTile || 1;
      this.quad(b, [corners[3][0], y1, corners[3][2]], [corners[2][0], y1, corners[2][2]], [corners[1][0], y1, corners[1][2]], [corners[0][0], y1, corners[0][2]],
        [0, 0, 2 * hx / t, 0, 2 * hx / t, 2 * hz / t, 0, 2 * hz / t], color, [0, 1, 0]);
    }
    if (faces.includes('b')) this.quad(b, [corners[0][0], y0, corners[0][2]], [corners[1][0], y0, corners[1][2]], [corners[2][0], y0, corners[2][2]], [corners[3][0], y0, corners[3][2]], null, color, [0, -1, 0]);
  }
  // Append any THREE geometry transformed by matrix m (Matrix4), tinted by color.
  geom(b, g, m, color) {
    const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
    const nm = new THREE.Matrix3().getNormalMatrix(m);
    const v = new THREE.Vector3(), n = new THREE.Vector3();
    const base = b.n;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m); b.pos.push(v.x, v.y, v.z);
      if (nor) { n.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize(); b.nor.push(n.x, n.y, n.z); } else b.nor.push(0, 1, 0);
      if (uv) b.uv.push(uv.getX(i), uv.getY(i)); else b.uv.push(0, 0);
      b.col.push(color ? color.r : 1, color ? color.g : 1, color ? color.b : 1);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) b.idx.push(base + g.index.getX(i));
    else for (let i = 0; i < pos.count; i++) b.idx.push(base + i);
    b.n += pos.count;
  }
  // Build meshes. materials: { key: material }. Returns the list of meshes added to `parent`.
  build(materials, parent, { castShadow = false, receiveShadow = true } = {}) {
    const out = [];
    for (const [key, chunks] of this.map) {
      const mat = materials[key];
      if (!mat) { console.warn('[batcher] no material for', key); continue; }
      for (const [ck, b] of chunks) {
        if (!b.n) continue;
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
        g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
        g.setIndex(b.n > 65535 ? new THREE.Uint32BufferAttribute(b.idx, 1) : new THREE.Uint16BufferAttribute(b.idx, 1));
        g.computeBoundingSphere();
        const m = new THREE.Mesh(g, mat);
        m.castShadow = castShadow; m.receiveShadow = receiveShadow;
        m.matrixAutoUpdate = false; m.updateMatrix();
        m.userData.chunk = ck; m.userData.key = key;
        parent.add(m); out.push(m);
      }
    }
    this.map.clear();
    return out;
  }
}
