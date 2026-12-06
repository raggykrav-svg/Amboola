// Cartoon dinosaurs made in code: every species is a skeleton of bones plus round shapes (ellipsoids, cones,
// capsules) merged into ONE skinned mesh with vertex colours, so a whole dinosaur is a single draw call.
// Necks, bodies and tails are skinned along their bone chains so they bend smoothly.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), T = new THREE.Vector3();
const C = c => new THREE.Color(c);

class Builder {
  constructor() { this.bones = []; this.by = {}; this.parts = []; }
  bone(name, parent, p) {
    const b = { name, parent, p: new THREE.Vector3(...p), i: this.bones.length };
    this.bones.push(b); this.by[name] = b;
    return b;
  }
  pos(name) { return this.by[name].p.clone(); }
  // add a geometry already placed in model space, bound to one bone or blended along a chain of bones
  add(geo, bones, color, o = {}) {
    geo.deleteAttribute('uv');
    if (geo.index) geo = geo.toNonIndexed();
    const n = geo.attributes.position.count;
    const col = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    const c = C(color), belly = o.belly ? C(o.belly) : null, top = o.top ? C(o.top) : null;
    const P = geo.attributes.position, N = geo.attributes.normal;
    const chain = Array.isArray(bones) ? bones.map(b => this.by[b]) : null;
    const one = chain ? null : this.by[bones];
    if (!chain && !one) throw new Error('no bone ' + bones);
    const tmp = new THREE.Color();
    for (let k = 0; k < n; k++) {
      tmp.copy(c);
      const ny = N.getY(k);
      if (belly && ny < -0.15) tmp.lerp(belly, Math.min(1, (-ny - 0.15) * 2.2));
      if (top && ny > 0.35) tmp.lerp(top, Math.min(1, (ny - 0.35) * 1.8));
      col[k * 3] = tmp.r; col[k * 3 + 1] = tmp.g; col[k * 3 + 2] = tmp.b;
      if (one) { si[k * 4] = one.i; sw[k * 4] = 1; continue; }
      // nearest segment of the chain, then a linear blend between its two bones
      const x = P.getX(k), y = P.getY(k), z = P.getZ(k);
      let best = 1e9, bi = 0, bt = 0;
      for (let s = 0; s < chain.length - 1; s++) {
        const a = chain[s].p, b = chain[s + 1].p;
        const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L2 = dx * dx + dy * dy + dz * dz || 1e-6;
        let t = ((x - a.x) * dx + (y - a.y) * dy + (z - a.z) * dz) / L2;
        const tc = Math.max(0, Math.min(1, t));
        const d = (a.x + dx * tc - x) ** 2 + (a.y + dy * tc - y) ** 2 + (a.z + dz * tc - z) ** 2;
        if (d < best) { best = d; bi = s; bt = t; }
      }
      const t = Math.max(0, Math.min(1, bt));
      si[k * 4] = chain[bi].i; sw[k * 4] = 1 - t;
      si[k * 4 + 1] = chain[bi + 1].i; sw[k * 4 + 1] = t;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    this.parts.push(geo);
    return geo;
  }
  place(geo, c, r = [0, 0, 0], s = [1, 1, 1]) {
    M.compose(T.set(...c), Q.setFromEuler(E.set(r[0], r[1], r[2])), S.set(...s));
    return geo.applyMatrix4(M);
  }
  // an ellipsoid at c with radii r
  ell(bones, c, r, color, o = {}) {
    const g = new THREE.SphereGeometry(1, o.seg || 16, o.segV || 12);
    this.place(g, c, o.rot || [0, 0, 0], r);
    return this.add(g, bones, color, o);
  }
  // a cone from base point a to tip b with base radius r
  cone(bones, a, b, r, color, o = {}) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    const L = A.distanceTo(B);
    const g = new THREE.ConeGeometry(r, L, o.seg || 8);
    g.translate(0, L / 2, 0);
    Q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    M.compose(A, Q, S.set(1, 1, o.flat || 1));
    g.applyMatrix4(M);
    return this.add(g, bones, color, o);
  }
  // a (possibly tapered) tube from a to b with round ends
  tube(bones, a, b, r1, r2, color, o = {}) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    const L = A.distanceTo(B);
    const parts = [];
    const cyl = new THREE.CylinderGeometry(r2, r1, L, o.seg || 10, 1, true);
    cyl.translate(0, L / 2, 0);
    Q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    M.compose(A, Q, S.set(1, 1, 1));
    cyl.applyMatrix4(M);
    parts.push(cyl);
    const s1 = new THREE.SphereGeometry(r1, o.seg || 10, 8); s1.translate(A.x, A.y, A.z); parts.push(s1);
    const s2 = new THREE.SphereGeometry(r2, o.seg || 10, 8); s2.translate(B.x, B.y, B.z); parts.push(s2);
    for (const p of parts) this.add(p, bones, color, o);
  }
  // a smooth tube through points (Catmull-Rom) with a radius per point; skinned along its chain of bones
  loft(bones, pts, radii, color, o = {}) {
    const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
    const N = o.rings || 28, Mseg = o.seg || 14, sy = o.sy || 1;
    const pos = [], nor = [], idx = [];
    const Up0 = new THREE.Vector3(0, 1, 0), Fw = new THREE.Vector3(0, 0, 1);
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const c = curve.getPointAt(t), Tg = curve.getTangentAt(t);
      const U = Math.abs(Tg.y) > 0.97 ? Fw : Up0;
      const Sd = new THREE.Vector3().crossVectors(Tg, U).normalize();
      const Uv = new THREE.Vector3().crossVectors(Sd, Tg).normalize();
      const fr = t * (radii.length - 1), k = Math.min(radii.length - 2, Math.floor(fr));
      const r = radii[k] + (radii[k + 1] - radii[k]) * (fr - k);
      for (let j = 0; j <= Mseg; j++) {
        const a = j / Mseg * Math.PI * 2, cx = Math.cos(a), cy = Math.sin(a);
        const nx = Sd.x * cx + Uv.x * cy, ny = Sd.y * cx + Uv.y * cy, nz = Sd.z * cx + Uv.z * cy;
        pos.push(c.x + (Sd.x * cx + Uv.x * cy * sy) * r, c.y + (Sd.y * cx + Uv.y * cy * sy) * r, c.z + (Sd.z * cx + Uv.z * cy * sy) * r);
        nor.push(nx, ny, nz);
      }
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < Mseg; j++) {
      const a = i * (Mseg + 1) + j, b2 = a + Mseg + 1;
      idx.push(a, b2, a + 1, a + 1, b2, b2 + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setIndex(idx);
    this.add(g, bones, color, o);
    const last = pts[pts.length - 1], rl = radii[radii.length - 1];
    if (o.capEnd !== false) this.ell(bones, last, [rl, rl * sy, rl], color, { ...o, seg: 12, segV: 8 });
    if (o.capStart) this.ell(bones, pts[0], [radii[0], radii[0] * sy, radii[0]], color, { ...o, seg: 12, segV: 8 });
  }
  box(bones, c, size, color, o = {}) {
    const g = new THREE.BoxGeometry(...size);
    this.place(g, c, o.rot || [0, 0, 0]);
    return this.add(g, bones, color, o);
  }
  // a big cartoon eye looking out to one side (side = +1 left, -1 right) and a bit forward
  eye(bone, c, r, side, o = {}) {
    const dir = new THREE.Vector3(side * (o.out ?? 0.55), o.up ?? 0.15, o.fwd ?? 0.82).normalize();
    this.ell(bone, c, [r, r, r], o.white || '#ffffff', { seg: 14, segV: 10 });
    const pc = new THREE.Vector3(...c).addScaledVector(dir, r * 0.62);
    this.ell(bone, pc.toArray(), [r * 0.56, r * 0.56, r * 0.56], o.pupil || '#161616', { seg: 12, segV: 8 });
    const hc = new THREE.Vector3(...c).addScaledVector(dir, r * 0.95).add(new THREE.Vector3(0, r * 0.28, 0));
    this.ell(bone, hc.toArray(), [r * 0.17, r * 0.17, r * 0.17], '#ffffff', { seg: 6, segV: 4 });
    if (o.brow) this.ell(bone, [c[0], c[1] + r * 0.85, c[2] - r * 0.1], [r * 1.05, r * 0.32, r * 0.9], o.brow, { seg: 10, segV: 6 });
  }
  build(material) {
    const geo = mergeGeometries(this.parts, false);
    geo.computeBoundingSphere();
    geo.boundingSphere.radius *= 1.4;
    const bones = this.bones.map(b => { const B = new THREE.Bone(); B.name = b.name; return B; });
    for (const b of this.bones) {
      const B = bones[b.i];
      if (b.parent) { const P = this.by[b.parent]; B.position.copy(b.p).sub(P.p); bones[P.i].add(B); }
      else B.position.copy(b.p);
    }
    return { geo, bones, defs: this.bones };
  }
}

// ------------------------------------------------------------------ species
// Each returns a Builder. Model space: ground at y = 0, facing +Z, left is +X.
function v3(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }

// two-legged: compy, raptor, rex
function biped(o) {
  const b = new Builder(), s = o.size, c = o.colors;
  const P = (x, y, z) => [x * s, y * s, z * s];
  const L = o.bodyLen;
  b.bone('root', null, P(0, 1, 0));
  b.bone('spine', 'root', P(0, 1.04, L * 0.35));
  b.bone('chest', 'spine', P(0, 1.08 + o.chestUp, L * 0.72));
  const nb = [0, 1.12 + o.chestUp, L * 0.85];
  const hp = [0, nb[1] + o.neckLen * Math.sin(o.neckAng), nb[2] + o.neckLen * Math.cos(o.neckAng)];
  b.bone('neck0', 'chest', P(...nb));
  b.bone('neck1', 'neck0', P((nb[0] + hp[0]) / 2, (nb[1] + hp[1]) / 2, (nb[2] + hp[2]) / 2));
  b.bone('head', 'neck1', P(...hp));
  const hr = o.headR, hl = o.headL;
  b.bone('jaw', 'head', P(0, hp[1] - hr * 0.25, hp[2] - hr * 0.2));
  const eyeP = side => [side * hr * 0.62, hp[1] + hr * 0.38, hp[2] + hr * 0.15];
  b.bone('eyeL', 'head', P(...eyeP(1))); b.bone('eyeR', 'head', P(...eyeP(-1)));
  // tail
  let tp = [0, 1.0, -L * 0.25];
  b.bone('tail0', 'root', P(...tp));
  const tn = o.tailN, seg = o.tailLen / tn;
  const tail = ['root', 'tail0'];
  for (let i = 1; i <= tn; i++) { tp = [0, tp[1] - o.tailDroop / tn, tp[2] - seg]; b.bone('tail' + i, 'tail' + (i - 1), P(...tp)); tail.push('tail' + i); }
  // legs
  for (const [side, S] of [[1, 'L'], [-1, 'R']]) {
    const x = side * o.hipW;
    b.bone('thigh' + S, 'root', P(x, 1.0, 0.02));
    b.bone('shin' + S, 'thigh' + S, P(x, 0.5, 0.16));
    b.bone('foot' + S, 'shin' + S, P(x, 0.1, -0.04));
    b.bone('arm' + S, 'chest', P(side * o.bodyW * 0.62, 1.0 + o.chestUp, L * 0.82));
    b.bone('fore' + S, 'arm' + S, P(side * o.bodyW * 0.7, 1.0 + o.chestUp - o.armLen * 0.55, L * 0.82 + o.armLen * 0.25));
  }
  // ---- body
  b.ell(['tail0', 'root', 'spine', 'chest'], P(0, 1.03 + o.chestUp * 0.5, L * 0.32), P(o.bodyW, o.bodyH, L * 0.68), c.body, { belly: c.belly, top: c.top, seg: 22, segV: 16, rot: [-o.chestUp * 0.6, 0, 0] });
  // neck: a smooth tube from inside the chest up to the head
  const nmid = [0, (nb[1] + hp[1]) / 2 + 0.02, (nb[2] + hp[2]) / 2 - 0.03];
  b.loft(['chest', 'neck0', 'neck1', 'head'], [P(0, nb[1] - 0.08, nb[2] - 0.18), P(...nb), P(...nmid), P(hp[0], hp[1], hp[2] - hl * 0.1)], [o.neckR * 1.25 * s, o.neckR * s, o.neckR * 0.9 * s, o.neckR * 0.85 * s], c.body, { belly: c.belly, top: c.top, sy: 1.1 });
  // head: skull, snout, jaw, teeth, eyes, nostrils
  b.ell('head', P(0, hp[1] + hr * 0.1, hp[2] + hl * 0.12), P(hr, hr * 0.92, hl * 0.55), c.body, { top: c.top, belly: c.belly, seg: 18, segV: 14 });
  b.ell('head', P(0, hp[1] - hr * 0.02, hp[2] + hl * 0.62), P(hr * 0.72, hr * 0.55, hl * 0.42), c.body, { top: c.top, seg: 16 });
  b.ell('jaw', P(0, hp[1] - hr * 0.42, hp[2] + hl * 0.42), P(hr * 0.66, hr * 0.26, hl * 0.52), c.belly, { seg: 14 });
  b.ell('jaw', P(0, hp[1] - hr * 0.3, hp[2] + hl * 0.42), P(hr * 0.55, hr * 0.12, hl * 0.45), c.mouth || '#c2414a', { seg: 12 });
  const nT = o.teeth || 0;
  for (let i = 0; i < nT; i++) {
    const t = i / Math.max(1, nT - 1);
    for (const side of [1, -1]) {
      const zz = hp[2] + hl * (0.82 - t * 0.55), xx = side * hr * (0.42 + t * 0.2);
      b.cone('head', P(xx, hp[1] - hr * 0.28, zz), P(xx, hp[1] - hr * 0.28 - hr * 0.2, zz), hr * 0.07 * s, '#fffbe8', { seg: 5 });
    }
  }
  for (const [side, S] of [[1, 'L'], [-1, 'R']]) {
    b.eye('eye' + S, P(...eyeP(side)), o.eyeR * s, side, { brow: o.brow ? c.top : null, fwd: o.eyeFwd ?? 0.7, out: 0.7 });
    b.ell('head', P(side * hr * 0.22, hp[1] + hr * 0.18, hp[2] + hl * 0.98), P(hr * 0.06, hr * 0.06, hr * 0.06), '#222', { seg: 6, segV: 4 });
  }
  // tail: a smooth tapering tube
  {
    const pts = [], rad = [];
    for (let i = 0; i <= 4; i++) { const t = i / 4; pts.push(P(0, 1.0 + 0.02 - o.tailDroop * t * t, -L * 0.05 - (o.tailLen + L * 0.2) * t)); rad.push(o.tailR * s * (1.15 - t * 0.98)); }
    b.loft(tail, pts, rad, c.body, { belly: c.belly, top: c.top, sy: 1.1 });
  }
  // legs
  for (const [side, S] of [[1, 'L'], [-1, 'R']]) {
    const x = side * o.hipW;
    b.ell('thigh' + S, P(x * 1.12, 0.8, 0.06), P(o.thighR, o.thighR * 1.7, o.thighR * 1.25), c.body, { belly: c.belly, top: c.top });
    b.tube('shin' + S, P(x, 0.5, 0.16), P(x, 0.12, -0.04), o.legR * 0.9 * s, o.legR * 0.7 * s, c.body, { belly: c.belly });
    b.ell('foot' + S, P(x, 0.07, 0.12), P(o.legR * 1.3, o.legR * 0.7, o.footL), c.body, { belly: c.belly });
    for (const k of [-1, 0, 1]) b.cone('foot' + S, P(x + k * o.legR * 0.7, 0.06, 0.12 + o.footL * 0.85), P(x + k * o.legR * 0.9, 0.02, 0.12 + o.footL * 1.25), o.legR * 0.28 * s, '#f3ead3', { seg: 5 });
    if (o.bigClaw) b.cone('foot' + S, P(x + side * o.legR * 0.4, 0.14, 0.12 + o.footL * 0.3), P(x + side * o.legR * 0.5, 0.3, 0.12 + o.footL * 0.75), o.legR * 0.3 * s, '#f3ead3', { seg: 5 });
    const ap = [side * o.bodyW * 0.62, 1.0 + o.chestUp, L * 0.82];
    const fp = [side * o.bodyW * 0.7, 1.0 + o.chestUp - o.armLen * 0.55, L * 0.82 + o.armLen * 0.25];
    b.tube('arm' + S, P(...ap), P(...fp), o.armR * s, o.armR * 0.8 * s, c.body);
    const hand = [fp[0], fp[1] - o.armLen * 0.4, fp[2] + o.armLen * 0.25];
    b.tube('fore' + S, P(...fp), P(...hand), o.armR * 0.8 * s, o.armR * 0.6 * s, c.body);
    for (const k of [-1, 1]) b.cone('fore' + S, P(hand[0] + k * o.armR * 0.4, hand[1], hand[2]), P(hand[0] + k * o.armR * 0.5, hand[1] - o.armR * 1.2, hand[2] + o.armR * 0.6), o.armR * 0.3 * s, '#f3ead3', { seg: 5 });
  }
  // stripes on the back
  for (let i = 0; i < (o.stripes || 0); i++) {
    const z = L * 0.75 - i * (L + o.tailLen * 0.5) / (o.stripes + 1);
    const tz = z < -L * 0.25 ? (-(z + L * 0.25) / o.tailLen) : 0;
    const y = z > -L * 0.25 ? 1.03 + o.chestUp * 0.5 + o.bodyH * 0.92 : 1.0 - o.tailDroop * tz + o.tailR * (1 - tz * 0.85) * 1.02;
    const w = z > -L * 0.25 ? o.bodyW * 0.75 : o.tailR * (1 - tz * 0.85) * 0.9;
    b.ell(z > -L * 0.1 ? ['tail0', 'root', 'spine', 'chest'] : tail, P(0, y - 0.02, z), P(w, 0.05, 0.07), c.stripe, { seg: 10, segV: 6 });
  }
  if (o.extra) o.extra(b, P, { hp, hr, hl, nb, L, s, c });
  return b;
}

// four-legged: trike, stego, ankylo, longneck
function quad(o) {
  const b = new Builder(), s = o.size, c = o.colors;
  const P = (x, y, z) => [x * s, y * s, z * s];
  const L = o.bodyLen, Hh = 1, Hs = o.shoulderH;
  b.bone('root', null, P(0, Hh, 0));
  b.bone('spine', 'root', P(0, (Hh + Hs) / 2 + o.backUp, L * 0.5));
  b.bone('chest', 'spine', P(0, Hs, L));
  const nb = [0, Hs + o.neckBaseUp, L * 1.12];
  const nN = o.neckN || 2;
  const hp = [0, nb[1] + o.neckLen * Math.sin(o.neckAng), nb[2] + o.neckLen * Math.cos(o.neckAng)];
  let prev = 'chest';
  const neck = ['chest'];
  for (let i = 0; i < nN; i++) {
    const t = i / nN;
    b.bone('neck' + i, prev, P(nb[0], nb[1] + (hp[1] - nb[1]) * t, nb[2] + (hp[2] - nb[2]) * t)); prev = 'neck' + i; neck.push(prev);
  }
  b.bone('head', prev, P(...hp)); neck.push('head');
  const hr = o.headR, hl = o.headL;
  b.bone('jaw', 'head', P(0, hp[1] - hr * 0.3, hp[2] + hl * 0.05));
  const eyeP = side => [side * hr * 0.7, hp[1] + hr * 0.3, hp[2] + hl * 0.12];
  b.bone('eyeL', 'head', P(...eyeP(1))); b.bone('eyeR', 'head', P(...eyeP(-1)));
  let tp = [0, Hh * 0.98, -L * 0.15];
  b.bone('tail0', 'root', P(...tp));
  const tn = o.tailN, seg = o.tailLen / tn;
  const tail = ['root', 'tail0'];
  for (let i = 1; i <= tn; i++) { tp = [0, tp[1] - o.tailDroop / tn, tp[2] - seg]; b.bone('tail' + i, 'tail' + (i - 1), P(...tp)); tail.push('tail' + i); }
  // legs: hind at the root, front at the chest
  const legs = [];
  for (const [side, S] of [[1, 'L'], [-1, 'R']]) {
    for (const [front, F] of [[0, 'H'], [1, 'F']]) {
      const x = side * (front ? o.shoulderW : o.hipW), z = front ? L * 0.95 : 0.0, top = front ? Hs : Hh;
      b.bone('leg' + F + S, front ? 'chest' : 'root', P(x, top, z));
      b.bone('knee' + F + S, 'leg' + F + S, P(x, top * 0.48, z + (front ? -0.02 : 0.06)));
      b.bone('paw' + F + S, 'knee' + F + S, P(x, 0.06, z));
      legs.push({ x, z, top, F, S, side, front });
    }
  }
  // ---- body
  const by = (Hh + Hs) / 2 + o.backUp * 0.5;
  b.ell(['tail0', 'root', 'spine', 'chest'], P(0, by, L * 0.48), P(o.bodyW, o.bodyH, L * 0.72), c.body, { belly: c.belly, top: c.top, seg: 24, segV: 16, rot: [Math.atan2(Hh - Hs, L) * 0.8, 0, 0] });
  // neck: a smooth tube from inside the chest to the head (a gentle S for long necks)
  {
    const pts = [P(0, nb[1] - o.neckR * 0.6, nb[2] - o.neckR * 1.2)], rad = [o.neckR * 1.3 * s];
    const K = Math.max(3, nN + 1);
    for (let i = 0; i <= K; i++) {
      const t = i / K, bend = o.neckLen > 1 ? Math.sin(t * Math.PI) * 0.12 : 0;
      pts.push(P(0, nb[1] + (hp[1] - nb[1]) * t, nb[2] + (hp[2] - nb[2]) * t + bend - (i === K ? hl * 0.12 : 0)));
      rad.push(o.neckR * (1 - t * o.neckTaper) * s);
    }
    b.loft(neck, pts, rad, c.body, { belly: c.belly, top: c.top, sy: 1.08, rings: 36 });
  }
  // head
  b.ell('head', P(0, hp[1] + hr * 0.05, hp[2] + hl * 0.2), P(hr, hr * 0.85, hl * 0.6), c.body, { top: c.top, belly: c.belly, seg: 16 });
  b.ell('head', P(0, hp[1] - hr * 0.1, hp[2] + hl * 0.68), P(hr * 0.68, hr * 0.55, hl * 0.42), c.snout || c.body, { top: c.top, seg: 14 });
  b.ell('jaw', P(0, hp[1] - hr * 0.42, hp[2] + hl * 0.48), P(hr * 0.6, hr * 0.22, hl * 0.42), c.belly, { seg: 12 });
  b.ell('jaw', P(0, hp[1] - hr * 0.32, hp[2] + hl * 0.48), P(hr * 0.5, hr * 0.1, hl * 0.36), c.mouth || '#c2414a', { seg: 10 });
  for (const [side, S] of [[1, 'L'], [-1, 'R']]) {
    b.eye('eye' + S, P(...eyeP(side)), o.eyeR * s, side, { brow: o.brow ? c.top : null, fwd: 0.55, out: 0.85 });
    b.ell('head', P(side * hr * 0.25, hp[1] + hr * 0.1, hp[2] + hl * 1.06), P(hr * 0.07, hr * 0.07, hr * 0.07), '#222', { seg: 6, segV: 4 });
  }
  // tail
  {
    const pts = [], rad = [];
    for (let i = 0; i <= 4; i++) { const t = i / 4; pts.push(P(0, Hh * 0.98 + 0.02 - o.tailDroop * t, -L * 0.0 - (o.tailLen + L * 0.15) * t)); rad.push(o.tailR * s * (1.2 - t * 1.02)); }
    b.loft(tail, pts, rad, c.body, { belly: c.belly, top: c.top, sy: 1.05 });
  }
  // legs: thick round columns
  for (const g of legs) {
    const r = (g.front ? o.legRF : o.legR);
    b.ell('leg' + g.F + g.S, P(g.x * 1.05, g.top * 0.78, g.z), P(r * 1.25, g.top * 0.3, r * 1.35), c.body, { belly: c.belly, top: c.top });
    b.tube('knee' + g.F + g.S, P(g.x, g.top * 0.5, g.z), P(g.x, 0.1, g.z), r * 0.95 * s, r * 0.85 * s, c.body, { belly: c.belly });
    b.ell('paw' + g.F + g.S, P(g.x, 0.07, g.z + r * 0.15), P(r * 1.15, 0.09, r * 1.25), c.body, { belly: c.belly });
    for (const k of [-1, 0, 1]) b.ell('paw' + g.F + g.S, P(g.x + k * r * 0.55, 0.06, g.z + r * 1.1), P(r * 0.3, r * 0.22, r * 0.25), '#f3ead3', { seg: 6, segV: 4 });
  }
  // spots
  if (o.spots) {
    const R = (a => () => (a = (a * 16807) % 2147483647) / 2147483647)(o.spots * 977);
    for (let i = 0; i < o.spots; i++) {
      const u = R() * 2 - 1, z = L * (0.48 + u * 0.6), side = R() > 0.5 ? 1 : -1;
      const ang = 0.35 + R() * 0.9;
      const x = side * o.bodyW * Math.sin(ang) * 0.98 * Math.sqrt(Math.max(0, 1 - u * u * 0.8)), y = by + o.bodyH * Math.cos(ang) * 0.98 * Math.sqrt(Math.max(0, 1 - u * u * 0.8));
      b.ell(['tail0', 'root', 'spine', 'chest'], P(x * 0.93, by + (y - by) * 0.93, z), P(o.bodyW * 0.15, o.bodyW * 0.15, o.bodyW * 0.19), c.stripe, { seg: 8, segV: 6 });
    }
  }
  if (o.extra) o.extra(b, P, { hp, hr, hl, nb, L, s, c, by, neck, tail, Hh, Hs });
  return b;
}

function ptero(o) {
  const b = new Builder(), s = o.size, c = o.colors;
  const P = (x, y, z) => [x * s, y * s, z * s];
  b.bone('root', null, P(0, 0, 0));
  b.bone('chest', 'root', P(0, 0.05, 0.3));
  b.bone('neck0', 'chest', P(0, 0.12, 0.55));
  b.bone('head', 'neck0', P(0, 0.22, 0.8));
  b.bone('jaw', 'head', P(0, 0.17, 0.85));
  b.bone('eyeL', 'head', P(0.09, 0.28, 0.86)); b.bone('eyeR', 'head', P(-0.09, 0.28, 0.86));
  b.bone('tail0', 'root', P(0, 0, -0.4));
  for (const [side, S] of [[1, 'L'], [-1, 'R']]) {
    b.bone('wing' + S, 'chest', P(side * 0.18, 0.08, 0.3));
    b.bone('wtip' + S, 'wing' + S, P(side * 1.6, 0.1, 0.25));
    b.bone('legH' + S, 'root', P(side * 0.12, -0.08, -0.25));
  }
  b.ell(['root', 'chest'], P(0, 0.02, 0.05), P(0.2, 0.2, 0.5), c.body, { belly: c.belly, top: c.top });
  b.ell(['chest', 'neck0', 'head'], P(0, 0.12, 0.55), P(0.1, 0.1, 0.18), c.body, { belly: c.belly });
  b.ell('head', P(0, 0.25, 0.85), P(0.13, 0.13, 0.17), c.body, { top: c.top });
  b.cone('head', P(0, 0.23, 0.95), P(0, 0.16, 1.55), 0.07 * s, c.beak, { flat: 0.6 });
  b.cone('jaw', P(0, 0.17, 0.95), P(0, 0.12, 1.45), 0.05 * s, c.beak, { flat: 0.6 });
  b.cone('head', P(0, 0.33, 0.8), P(0, 0.45, 0.35), 0.06 * s, c.crest, { flat: 0.3 });
  for (const [side, S] of [[1, 'L'], [-1, 'R']]) {
    b.eye('eye' + S, P(side * 0.09, 0.28, 0.86), 0.055 * s, side, { out: 0.8, fwd: 0.6 });
    // wing membrane: flattened ellipsoids from the body to the tip
    b.ell(['wing' + S, 'wtip' + S], P(side * 0.8, 0.07, 0.15), P(0.8, 0.03, 0.42), c.wing, { top: c.top, belly: c.belly, seg: 16, segV: 8, rot: [0, side * 0.12, 0] });
    b.ell('wtip' + S, P(side * 1.45, 0.09, 0.18), P(0.4, 0.025, 0.22), c.wing, { top: c.top, seg: 12, segV: 6, rot: [0, side * 0.4, 0] });
    b.tube('wing' + S, P(side * 0.18, 0.08, 0.3), P(side * 1.6, 0.1, 0.25), 0.04 * s, 0.025 * s, c.body);
    b.tube('legH' + S, P(side * 0.12, -0.08, -0.25), P(side * 0.14, -0.2, -0.45), 0.03 * s, 0.025 * s, c.body);
  }
  b.cone('tail0', P(0, 0.02, -0.4), P(0, 0.0, -0.75), 0.05 * s, c.body);
  return b;
}

// ------------------------------------------------------------------ the catalogue
const PAL = {
  compy: { body: '#8bd14a', top: '#5fa62c', belly: '#f6efc8', stripe: '#4e8a24' },
  raptor: { body: '#3fae8f', top: '#2b8c72', belly: '#efe4bf', stripe: '#1f5f50' },
  rex: { body: '#7c9a3e', top: '#5e7a2b', belly: '#e3d4a4', stripe: '#4a6324' },
  trike: { body: '#e08a3c', top: '#c66d2a', belly: '#f2dcb4', stripe: '#a9521f', snout: '#d98a4a' },
  stego: { body: '#7fae5a', top: '#628f42', belly: '#ecdfb2', stripe: '#4e7a33' },
  ankylo: { body: '#b0905c', top: '#8f7244', belly: '#ead7ae', stripe: '#6e5634' },
  longneck: { body: '#8fb5cf', top: '#7099b8', belly: '#e4ecf1', stripe: '#6687a2' },
  ptero: { body: '#c8643f', top: '#a74e2e', belly: '#f1d4b6', wing: '#ee9e74', beak: '#f2d39a', crest: '#ffcf3f' },
};

export const SPECIES = {
  compy: {
    name: 'Compy', latin: 'Snackus stealius', size: 0.42, mass: 0.15, radius: 0.35, height: 0.8,
    walk: 2.2, run: 7.5, stride: 0.5, temper: 'thief', sound: 'squeak', biped: true,
    fact: 'Tiny, fast and always hungry. Will steal your sandwich, your hat and your heart.',
    make: () => biped({ size: 0.42, colors: PAL.compy, bodyLen: 0.9, bodyW: 0.42, bodyH: 0.45, chestUp: 0.12, neckLen: 0.55, neckAng: 1.1, neckR: 0.2, headR: 0.36, headL: 0.62, eyeR: 0.16, tailN: 3, tailLen: 1.7, tailR: 0.24, tailDroop: 0.25, hipW: 0.22, thighR: 0.24, legR: 0.09, footL: 0.2, armLen: 0.4, armR: 0.07, teeth: 0, stripes: 3,
      extra: (b, P, k) => { for (let i = 0; i < 3; i++) b.cone('head', P(0, k.hp[1] + k.hr * 0.8, k.hp[2] + 0.05 - i * 0.14), P(0, k.hp[1] + k.hr * 1.4 - i * 0.08, k.hp[2] - 0.15 - i * 0.16), 0.06 * k.s, '#ff4d6d', { flat: 0.4 }); } }),
  },
  raptor: {
    name: 'Raptor', latin: 'Zoomus clevericus', size: 1.0, mass: 1, radius: 0.7, height: 1.8,
    walk: 3, run: 12.5, stride: 1.3, temper: 'cheeky', sound: 'chirp', biped: true,
    fact: 'Super smart and super fast. Loves shiny things, especially your hat.',
    make: () => biped({ size: 1.0, colors: PAL.raptor, bodyLen: 0.95, bodyW: 0.33, bodyH: 0.36, chestUp: 0.08, neckLen: 0.55, neckAng: 0.85, neckR: 0.17, headR: 0.24, headL: 0.62, eyeR: 0.1, tailN: 4, tailLen: 2.0, tailR: 0.2, tailDroop: 0.1, hipW: 0.2, thighR: 0.17, legR: 0.07, footL: 0.18, armLen: 0.45, armR: 0.055, teeth: 4, stripes: 6, bigClaw: true, brow: true,
      extra: (b, P, k) => { const cols = ['#ff7a2a', '#ffd23f', '#ff4d6d']; for (let i = 0; i < 5; i++) b.cone('head', P(0, k.hp[1] + k.hr * 0.75, k.hp[2] + 0.1 - i * 0.1), P(0, k.hp[1] + k.hr * 1.3 + (i === 2 ? 0.08 : 0), k.hp[2] - 0.2 - i * 0.12), 0.05 * k.s, cols[i % 3], { flat: 0.35 }); } }),
  },
  rex: {
    name: 'Big Rex', latin: 'Tinyarmus grumpus', size: 3.4, mass: 30, radius: 2.4, height: 6,
    walk: 3.2, run: 10.5, stride: 4.2, temper: 'grumpy', sound: 'roar', biped: true, boss: true,
    fact: 'The king of Isla Fuego. Very loud, very big, very bad at clapping.',
    make: () => biped({ size: 3.4, colors: PAL.rex, bodyLen: 1.3, bodyW: 0.38, bodyH: 0.42, chestUp: 0.08, neckLen: 0.36, neckAng: 0.55, neckR: 0.26, headR: 0.31, headL: 1.15, eyeR: 0.075, tailN: 4, tailLen: 2.2, tailR: 0.3, tailDroop: 0.15, hipW: 0.25, thighR: 0.27, legR: 0.1, footL: 0.24, armLen: 0.22, armR: 0.045, teeth: 6, stripes: 8, brow: true }),
  },
  trike: {
    name: 'Trike', latin: 'Pokeus maximus', size: 1.6, mass: 10, radius: 1.7, height: 2.8,
    walk: 2, run: 8.5, stride: 1.7, temper: 'proud', sound: 'grunt',
    fact: 'Three horns, one frill, zero patience for honking. Do not honk at the Trike.',
    make: () => quad({ size: 1.6, colors: PAL.trike, bodyLen: 1.55, bodyW: 0.72, bodyH: 0.62, shoulderH: 0.88, backUp: 0.12, neckBaseUp: 0.02, neckLen: 0.38, neckAng: 0.05, neckN: 2, neckR: 0.34, neckTaper: 0.1, headR: 0.42, headL: 0.95, eyeR: 0.085, tailN: 3, tailLen: 1.1, tailR: 0.28, tailDroop: 0.25, hipW: 0.42, shoulderW: 0.42, legR: 0.17, legRF: 0.16, brow: true, spots: 0,
      extra: (b, P, k) => {
        const { hp, hr, hl, s, c } = k;
        // frill
        b.ell('head', P(0, hp[1] + hr * 0.55, hp[2] - hl * 0.15), P(hr * 1.75, hr * 1.45, 0.08), '#c0432c', { rot: [-0.55, 0, 0], top: '#d65a3c', seg: 20 });
        for (let i = 0; i < 7; i++) { const a = -1.3 + i * 0.433; b.ell('head', P(Math.sin(a) * hr * 1.55, hp[1] + hr * 0.55 + Math.cos(a) * hr * 1.25, hp[2] - hl * 0.15 - Math.cos(a) * 0.48), P(0.1, 0.1, 0.07), '#ffd23f', { seg: 8, segV: 6 }); }
        b.cone('head', P(hr * 0.35, hp[1] + hr * 0.6, hp[2] + hl * 0.12), P(hr * 0.45, hp[1] + hr * 1.6, hp[2] + hl * 0.9), 0.08 * s, '#f6eed8');
        b.cone('head', P(-hr * 0.35, hp[1] + hr * 0.6, hp[2] + hl * 0.12), P(-hr * 0.45, hp[1] + hr * 1.6, hp[2] + hl * 0.9), 0.08 * s, '#f6eed8');
        b.cone('head', P(0, hp[1] + hr * 0.25, hp[2] + hl * 0.85), P(0, hp[1] + hr * 0.75, hp[2] + hl * 1.12), 0.06 * s, '#f6eed8');
        b.cone('head', P(0, hp[1] - hr * 0.15, hp[2] + hl * 1.0), P(0, hp[1] - hr * 0.45, hp[2] + hl * 1.25), 0.07 * s, '#5a4a3a', { flat: 0.7 });
      } }),
  },
  stego: {
    name: 'Stego', latin: 'Platypus spikius', size: 2.0, mass: 9, radius: 1.8, height: 3.6,
    walk: 1.8, run: 6, stride: 1.8, temper: 'sleepy', sound: 'hum',
    fact: 'Has a brain the size of a walnut, but a heart the size of a watermelon.',
    make: () => quad({ size: 2.0, colors: PAL.stego, bodyLen: 1.35, bodyW: 0.5, bodyH: 0.58, shoulderH: 0.68, backUp: 0.35, neckBaseUp: -0.05, neckLen: 0.5, neckAng: -0.35, neckN: 2, neckR: 0.18, neckTaper: 0.2, headR: 0.2, headL: 0.5, eyeR: 0.055, tailN: 4, tailLen: 1.6, tailR: 0.26, tailDroop: 0.35, hipW: 0.32, shoulderW: 0.28, legR: 0.14, legRF: 0.1, brow: false, spots: 10,
      extra: (b, P, k) => {
        const { L, by, s } = k;
        const plates = 9;
        for (let i = 0; i < plates; i++) {
          const t = i / (plates - 1), z = L * 1.0 - t * (L * 1.0 + 1.1), side = i % 2 ? 1 : -1;
          const onTail = z < -L * 0.15;
          const tt = onTail ? (-(z + L * 0.15) / 1.6) : 0;
          const h = 0.32 + Math.sin(t * Math.PI) * 0.32;
          const yb = onTail ? 0.98 - 0.35 * tt + 0.26 * (1 - tt * 0.85) : by + 0.58 * Math.sqrt(Math.max(0, 1 - ((z - L * 0.48) / (L * 0.72)) ** 2)) - 0.05;
          const bones = onTail ? k.tail : ['tail0', 'root', 'spine', 'chest'];
          b.ell(bones, P(side * 0.06, yb + h * 0.55, z), P(0.035, h * 0.75, h * 0.6), '#e8742a', { top: '#ffd23f', seg: 10, segV: 8, rot: [0, 0, side * 0.12] });
        }
        const tl = k.tail[k.tail.length - 1];
        for (const side of [1, -1]) for (const f of [0, 1]) {
          const z = -0.15 * L - 1.45 - f * 0.12;
          b.cone(tl, P(side * 0.06, 0.66 + f * 0.02, z), P(side * 0.42, 0.85, z - 0.2), 0.04 * s, '#f6eed8');
        }
      } }),
  },
  ankylo: {
    name: 'Tanky', latin: 'Bonkus clubtailus', size: 1.25, mass: 14, radius: 1.7, height: 2.0,
    walk: 1.5, run: 5, stride: 1.2, temper: 'bonker', sound: 'grunt',
    fact: 'Built like a tank, with a hammer for a tail. Bumping into it is a bad idea. A funny bad idea.',
    make: () => quad({ size: 1.25, colors: PAL.ankylo, bodyLen: 1.6, bodyW: 0.95, bodyH: 0.62, shoulderH: 0.95, backUp: 0.08, neckBaseUp: -0.05, neckLen: 0.3, neckAng: -0.1, neckN: 2, neckR: 0.3, neckTaper: 0.1, headR: 0.36, headL: 0.6, eyeR: 0.075, tailN: 4, tailLen: 1.7, tailR: 0.22, tailDroop: 0.3, hipW: 0.6, shoulderW: 0.6, legR: 0.17, legRF: 0.16, brow: true, spots: 0,
      extra: (b, P, k) => {
        const { L, by, s } = k;
        for (let i = 0; i < 24; i++) {
          const u = (i % 6) / 5 * 2 - 1, row = Math.floor(i / 6) / 3;
          const z = L * (0.15 + row * 0.75), ang = u * 1.15;
          const x = Math.sin(ang) * 0.95, y = by + Math.cos(ang) * 0.62;
          b.cone(['tail0', 'root', 'spine', 'chest'], P(x * 0.96, y * 0.99, z), P(x * 1.12, y + 0.16, z), 0.09 * s, '#7d6440', { seg: 6 });
        }
        const tl = k.tail[k.tail.length - 1];
        b.ell(tl, P(0, 0.68, -0.15 * L - 1.75), P(0.36, 0.22, 0.3), '#6a5236', { top: '#7d6440', seg: 12 });
        b.ell(tl, P(0.3, 0.68, -0.15 * L - 1.75), P(0.16, 0.16, 0.2), '#6a5236', { seg: 8 });
        b.ell(tl, P(-0.3, 0.68, -0.15 * L - 1.75), P(0.16, 0.16, 0.2), '#6a5236', { seg: 8 });
      } }),
  },
  longneck: {
    name: 'Longneck', latin: 'Sneezus gigantus', size: 4.4, mass: 60, radius: 3.2, height: 12,
    walk: 2.2, run: 4.5, stride: 3.5, temper: 'gentle', sound: 'honk',
    fact: 'The tallest dino on the island. Allergic to volcano dust. Watch out when it sneezes.',
    make: () => quad({ size: 4.4, colors: PAL.longneck, bodyLen: 1.35, bodyW: 0.62, bodyH: 0.55, shoulderH: 1.12, backUp: 0.15, neckBaseUp: 0.1, neckLen: 1.95, neckAng: 1.1, neckN: 4, neckR: 0.26, neckTaper: 0.55, headR: 0.15, headL: 0.36, eyeR: 0.042, tailN: 5, tailLen: 2.2, tailR: 0.3, tailDroop: 0.55, hipW: 0.38, shoulderW: 0.36, legR: 0.16, legRF: 0.15, brow: false, spots: 14 }),
  },
  ptero: {
    name: 'Ptero', latin: 'Flappus fishdroppus', size: 2.3, mass: 0.6, radius: 1.2, height: 1, fly: true,
    walk: 1.5, run: 14, stride: 1, temper: 'flyer', sound: 'screech',
    fact: 'Flies around the volcanoes looking for fish. Sometimes it drops one. On you.',
    make: () => ptero({ size: 2.3, colors: PAL.ptero }),
  },
};

const MAT_CACHE = {};
export function buildSpecies(key) {
  const sp = SPECIES[key];
  const b = sp.make();
  const out = b.build();
  out.key = key;
  return out;
}
export function dinoMaterial() {
  return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.0 });
}
// one instance: a SkinnedMesh with its own skeleton sharing the species geometry
export function makeInstance(proto, material) {
  const bones = proto.bones.map(b => b.clone(false));
  // rebuild the hierarchy
  const idx = new Map(proto.bones.map((b, i) => [b, i]));
  proto.bones.forEach((b, i) => { if (b.parent && idx.has(b.parent)) bones[idx.get(b.parent)].add(bones[i]); });
  const root = bones[0];
  const mesh = new THREE.SkinnedMesh(proto.geo, material);
  mesh.add(root);
  mesh.updateMatrixWorld(true);
  const skel = new THREE.Skeleton(bones);
  mesh.bind(skel);
  const by = {};
  bones.forEach(b => { by[b.name] = b; b.userData.rest = b.position.clone(); });
  return { mesh, bones, by };
}
