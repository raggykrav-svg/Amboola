// Turns the road graph into geometry: asphalt ribbons with markings, junction patches, raised sidewalks with curbs,
// bridge decks with barriers and pillars, crosswalks, traffic signals and street lamps (with night light pools).
import * as THREE from 'three';
import { Batcher } from './batcher.js';
import { roadTexture, intersectionTexture, sidewalkTexture, crosswalkTexture, glowSprite } from './textures.js';
import { ROAD_KINDS } from './roads.js';

const tmpC = new THREE.Color();

function convexHull(pts) {
  pts = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], hi = [];
  for (const p of pts) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (hi.length >= 2 && cross(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
  hi.pop(); lo.pop(); return lo.concat(hi);
}

export function buildRoadMeshes(net, terrain, scene, props, colliders) {
  const B = new Batcher();
  const mats = {};
  const matFor = (kind, lanes) => {
    const key = `road_${kind}_${lanes}`;
    if (!mats[key]) mats[key] = new THREE.MeshStandardMaterial({ map: roadTexture(kind, lanes), roughness: 0.92, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    return key;
  };
  mats.xing = new THREE.MeshStandardMaterial({ map: intersectionTexture(), roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -3 });
  mats.sidewalk = new THREE.MeshStandardMaterial({ map: sidewalkTexture(), roughness: 0.95, vertexColors: true });
  mats.concrete = new THREE.MeshStandardMaterial({ color: '#b8b3a8', roughness: 0.9, vertexColors: true });
  mats.crosswalk = new THREE.MeshStandardMaterial({ map: crosswalkTexture(), transparent: true, depthWrite: false, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -4 });
  const curbCol = new THREE.Color('#a9a498');
  const lampSpots = [];

  for (const e of net.edges) {
    const K = ROAD_KINDS[e.kind];
    const trimA = e.a.links.length >= 3 ? e.a.radius : 0, trimB = e.b.links.length >= 3 ? e.b.radius : 0;
    if (e.len - trimA - trimB < 0.5) continue;
    // cross sections along the edge
    const secs = [];
    const pushSec = s => {
      const p = net.pointOnEdge(e, s);
      secs.push({ s, x: p.x, z: p.z, y: p.y, rx: -p.dz, rz: p.dx, raised: false });
    };
    pushSec(trimA);
    for (let i = 1; i < e.pts.length - 1; i++) if (e.cum[i] > trimA + 0.5 && e.cum[i] < e.len - trimB - 0.5) {
      const p = net.pointOnEdge(e, e.cum[i]);
      // average the heading at joints for a smooth ribbon
      const [ax, az] = e.pts[i - 1], [bx, bz] = e.pts[i + 1], l = Math.hypot(bx - ax, bz - az) || 1;
      secs.push({ s: e.cum[i], x: e.pts[i][0], z: e.pts[i][1], y: e.ys[i], rx: -(bz - az) / l, rz: (bx - ax) / l, raised: !!e.raised[i] });
    }
    pushSec(e.len - trimB);
    for (const sc of secs) { const t = terrain.height(sc.x, sc.z); sc.raised = sc.y - Math.max(t, -0.5) > 1.6; sc.ground = t; }
    const key = matFor(e.kind, e.lanes), hw = e.halfW;
    for (let i = 1; i < secs.length; i++) {
      const a = secs[i - 1], b = secs[i];
      const buf = B.buf(key, a.x, a.z);
      const v0 = a.s / 16, v1 = b.s / 16;
      B.quad(buf, [a.x - a.rx * hw, a.y, a.z - a.rz * hw], [a.x + a.rx * hw, a.y, a.z + a.rz * hw], [b.x + b.rx * hw, b.y, b.z + b.rz * hw], [b.x - b.rx * hw, b.y, b.z - b.rz * hw],
        [0, v0, 1, v0, 1, v1, 0, v1], null, [0, 1, 0]);
      // sidewalks with curbs (both sides)
      if (e.side > 0 && !(a.raised && b.raised && e.elevated)) {
        const sb = B.buf('sidewalk', a.x, a.z);
        for (const sgn of [-1, 1]) {
          const i0 = hw, i1 = hw + e.side, ya = a.y + 0.16, yb = b.y + 0.16;
          const P = (sc, d, y) => [sc.x + sc.rx * d * sgn, y, sc.z + sc.rz * d * sgn];
          const q = sgn > 0 ? [P(a, i0, ya), P(a, i1, ya), P(b, i1, yb), P(b, i0, yb)] : [P(a, i1, ya), P(a, i0, ya), P(b, i0, yb), P(b, i1, yb)];
          B.quad(sb, ...q, [0, a.s / 3, e.side / 3, a.s / 3, e.side / 3, b.s / 3, 0, b.s / 3], curbCol.setScalar(1), [0, 1, 0]);
          const c = sgn > 0 ? [P(b, i0, b.y), P(a, i0, a.y), P(a, i0, ya), P(b, i0, yb)] : [P(a, i0, a.y), P(b, i0, b.y), P(b, i0, yb), P(a, i0, ya)];
          B.quad(sb, ...c, [0, 0, 1, 0, 1, 0.05, 0, 0.05], curbCol);
        }
      }
      // bridges and elevated decks
      if (a.raised || b.raised) {
        const cb = B.buf('concrete', a.x, a.z);
        const out = hw + (e.side || 0) + 0.3;
        for (const sgn of [-1, 1]) {
          const P = (sc, d, y) => [sc.x + sc.rx * d * sgn, y, sc.z + sc.rz * d * sgn];
          const lo = 1.3;
          const fq = sgn > 0 ? [P(b, out, b.y - lo), P(a, out, a.y - lo), P(a, out, a.y + 1.0), P(b, out, b.y + 1.0)] : [P(a, out, a.y - lo), P(b, out, b.y - lo), P(b, out, b.y + 1.0), P(a, out, a.y + 1.0)];
          B.quad(cb, ...fq, null, tmpC.set('#b3aea3'));
          const iq = sgn > 0 ? [P(a, out - 0.35, a.y), P(b, out - 0.35, b.y), P(b, out - 0.35, b.y + 1.0), P(a, out - 0.35, a.y + 1.0)] : [P(b, out - 0.35, b.y), P(a, out - 0.35, a.y), P(a, out - 0.35, a.y + 1.0), P(b, out - 0.35, b.y + 1.0)];
          B.quad(cb, ...iq, null, tmpC.set('#c9c4b8'));
          B.quad(cb, P(a, out - 0.35, a.y + 1.0), P(b, out - 0.35, b.y + 1.0), P(b, out, b.y + 1.0), P(a, out, a.y + 1.0), null, tmpC.set('#d2cdc2'), [0, 1, 0]);
          // barrier collider
          const mx = (a.x + b.x) / 2 + a.rx * (out - 0.17) * sgn, mz = (a.z + b.z) / 2 + a.rz * (out - 0.17) * sgn;
          const len = Math.hypot(b.x - a.x, b.z - a.z);
          if (len > 0.2) colliders.addBox(mx, mz, len / 2 + 0.05, 0.2, Math.atan2(-(b.z - a.z), b.x - a.x), Math.min(a.y, b.y) - 0.5, Math.max(a.y, b.y) + 1.0, 'barrier');
        }
        // underside
        B.quad(cb, [b.x - b.rx * out, b.y - 1.3, b.z - b.rz * out], [b.x + b.rx * out, b.y - 1.3, b.z + b.rz * out], [a.x + a.rx * out, a.y - 1.3, a.z + a.rz * out], [a.x - a.rx * out, a.y - 1.3, a.z - a.rz * out], null, tmpC.set('#8e8a82'), [0, -1, 0]);
      }
    }
    // pillars under raised spans, every ~30 m (pairs under wide decks)
    for (let s = trimA + 15; s < e.len - trimB - 10; s += 30) {
      const p = net.pointOnEdge(e, s);
      const g = terrain.height(p.x, p.z);
      if (p.y - Math.max(g, -0.5) < 3) continue;
      const bottom = Math.min(g, -1) - 2;
      const offs = hw > 7 ? [-hw * 0.55, hw * 0.55] : [0];
      for (const o of offs) {
        const px = p.x - p.dz * o, pz = p.z + p.dx * o;
        if (net.deckAt(px, pz, g + 1.5, 0.6) > g - 1 && net.deckAt(px, pz, g + 1.5, 0.6) < p.y - 2) continue; // a street below
        const cb = B.buf('concrete', px, pz);
        B.box(cb, px, pz, bottom, p.y - 1.3, 0.9, 0.9, p.ang, tmpC.set('#a8a397'), { faces: 'nsew' });
        colliders.addBox(px, pz, 0.9, 0.9, p.ang, bottom, p.y - 1.3, 'pillar');
      }
    }
    // street lamps
    if (K.light && !(e.kind === 'street' && e.halfW < 4)) {
      const spacing = e.kind === 'highway' ? 48 : 34;
      let side = 1;
      for (let s = trimA + 10; s < e.len - trimB - 8; s += spacing) {
        const p = net.pointOnEdge(e, s);
        const sides = e.kind === 'arterial' ? [1, -1] : [side];
        side = -side;
        for (const sg of sides) {
          const off = e.side ? hw + 0.6 : hw + 0.4;
          const lx = p.x - p.dz * off * sg, lz = p.z + p.dx * off * sg;
          const ang = Math.atan2(-p.dz * -sg, p.dx * -sg) + Math.PI / 2; // face the road
          const y = e.side ? p.y + 0.16 : p.y;
          const idx = props.add('lamp', lx, y, lz, Math.atan2(p.dz * sg, -p.dx * sg) + Math.PI, 1);
          colliders.addCyl(lx, lz, 0.18, y, y + 7, 'pole', { breakable: true, prop: 'lamp', ck: Math.floor(lx / 512) + ':' + Math.floor(lz / 512), idx });
          lampSpots.push([lx + p.dz * 2 * sg, y + 0.02, lz - p.dx * 2 * sg]);
          void ang;
        }
      }
    }
  }
  // junction patches + crosswalks + signals
  const signalHeads = [];
  for (const n of net.nodes) {
    if (n.links.length < 3) continue;
    const pts = [];
    for (const l of n.links) {
      const e = l.edge, s = l.dir > 0 ? n.radius : e.len - n.radius;
      const p = net.pointOnEdge(e, Math.max(0, Math.min(e.len, s)));
      const hw = e.halfW + 0.05;
      pts.push([p.x - p.dz * hw, p.z + p.dx * hw], [p.x + p.dz * hw, p.z - p.dx * hw]);
    }
    const hull = convexHull(pts);
    if (hull.length < 3) continue;
    const buf = B.buf('xing', n.x, n.z);
    const y = n.y + 0.004;
    for (let i = 1; i < hull.length - 1; i++) {
      const a = hull[0], b = hull[i], c = hull[i + 1];
      B.tri(buf, [a[0], y, a[1]], [c[0], y, c[1]], [b[0], y, b[1]], [a[0] / 8, a[1] / 8, c[0] / 8, c[1] / 8, b[0] / 8, b[1] / 8]);
    }
    if (!n.signal) continue;
    for (const l of n.links) {
      const e = l.edge, s = l.dir > 0 ? n.radius + 1.8 : e.len - n.radius - 1.8;
      if (s < 0 || s > e.len) continue;
      const p = net.pointOnEdge(e, s);
      const hw = e.halfW, cb = B.buf('crosswalk', p.x, p.z), yy = p.y + 0.02;
      B.quad(cb, [p.x - p.dz * hw - p.dx * 1.5, yy, p.z + p.dx * hw - p.dz * 1.5], [p.x + p.dz * hw - p.dx * 1.5, yy, p.z - p.dx * hw - p.dz * 1.5],
        [p.x + p.dz * hw + p.dx * 1.5, yy, p.z - p.dx * hw + p.dz * 1.5], [p.x - p.dz * hw + p.dx * 1.5, yy, p.z + p.dx * hw + p.dz * 1.5], [0, 0, hw / 1.6, 0, hw / 1.6, 1, 0, 1], null, [0, 1, 0]);
      // signal pole on the right of traffic arriving along this link (which travels toward the node)
      const inDx = -p.dx * l.dir, inDz = -p.dz * l.dir; // arriving direction
      const rx = -inDz, rz = inDx;                       // right of the arriving driver
      const off = hw + (e.side ? 1.0 : 0.8);
      const px = p.x + rx * off - inDx * 2.5, pz = p.z + rz * off - inDz * 2.5;
      const yaw = Math.atan2(-rx, -rz); // arm reaches over the lanes
      const py = p.y + (e.side ? 0.16 : 0);
      props.add('signal', px, py, pz, yaw, 1);
      colliders.addCyl(px, pz, 0.2, py, py + 5.6, 'pole');
      signalHeads.push({ node: n, link: l, x: px - rx * 3.6, y: py + 4.95, z: pz - rz * 3.6, facing: Math.atan2(-inDx, -inDz) });
    }
  }
  const meshes = B.build(mats, scene, { castShadow: false });
  return { meshes, mats, lampSpots, signalHeads };
}

// Light pools under street lamps: additive decals that fade in at dusk.
export function buildLightPools(spots, scene) {
  const geo = new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ map: glowSprite('#ffb15a'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
  const byChunk = new Map();
  for (const s of spots) {
    const k = Math.floor(s[0] / 512) + ':' + Math.floor(s[2] / 512);
    if (!byChunk.has(k)) byChunk.set(k, []);
    byChunk.get(k).push(s);
  }
  const m4 = new THREE.Matrix4(), meshes = [];
  for (const [k, arr] of byChunk) {
    const im = new THREE.InstancedMesh(geo, mat, arr.length);
    arr.forEach((s, i) => { m4.makeTranslation(s[0], s[1] + 0.05, s[2]); im.setMatrixAt(i, m4); });
    im.computeBoundingSphere(); im.userData.chunk = k; im.renderOrder = 2;
    scene.add(im); meshes.push(im);
  }
  return { mat, meshes };
}
