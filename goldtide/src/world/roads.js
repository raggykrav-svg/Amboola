// Road network (doc 3.1: highways, arterials, collectors, dirt cuts): authored roads from layout.js plus each district's
// street grid, split at every crossing into a graph of nodes and edges. Bridges and the elevated Loop come from
// height profiles: a road over water lifts to its clearance with gentle ramps. Also answers "deck height here?".
import { ROADS, ZONES, DECKS, SPEEDWAY, RUNWAY, AIRSTRIP } from '../../data/world/layout.js';
import { clamp, lerp, smoothstep, segClosest, segIntersect, smoothPath, resample, dist2 } from '../core/math.js';

export const ROAD_KINDS = {
  highway: { lane: 3.7, shoulder: 2.0, sidewalk: 0, speed: 31, light: 1 },
  arterial: { lane: 3.4, shoulder: 0.5, sidewalk: 3.2, speed: 18, light: 1 },
  street: { lane: 3.3, shoulder: 0.7, sidewalk: 2.6, speed: 13, light: 1 },
  rural: { lane: 3.4, shoulder: 1.0, sidewalk: 0, speed: 24, light: 0 },
  dirt: { lane: 3.0, shoulder: 0.4, sidewalk: 0, speed: 13, light: 0 },
  track: { lane: 9, shoulder: 0, sidewalk: 0, speed: 50, light: 0 },
  runway: { lane: 11, shoulder: 1, sidewalk: 0, speed: 60, light: 0 },
};
const SEG_CELL = 64;
const TIDE_HIGH = 0.85;

function fillet(ctrl, radius, closed) {
  const n = ctrl.length, out = [];
  for (let i = 0; i < n; i++) {
    const p = ctrl[i];
    if (!closed && (i === 0 || i === n - 1)) { out.push([...p]); continue; }
    const a = ctrl[(i - 1 + n) % n], b = ctrl[(i + 1) % n];
    const l1 = dist2(a[0], a[1], p[0], p[1]), l2 = dist2(p[0], p[1], b[0], b[1]);
    const r = Math.min(radius, l1 * 0.45, l2 * 0.45);
    const d1 = [(p[0] - a[0]) / l1, (p[1] - a[1]) / l1], d2 = [(b[0] - p[0]) / l2, (b[1] - p[1]) / l2];
    const s = [p[0] - d1[0] * r, p[1] - d1[1] * r], e = [p[0] + d2[0] * r, p[1] + d2[1] * r];
    const steps = 8;
    for (let k = 0; k <= steps; k++) { // quadratic Bezier through the corner
      const t = k / steps, u = 1 - t;
      out.push([u * u * s[0] + 2 * u * t * p[0] + t * t * e[0], u * u * s[1] + 2 * u * t * p[1] + t * t * e[1]]);
    }
  }
  if (closed) out.push([...out[0]]);
  return out;
}

export class RoadNetwork {
  constructor(terrain) {
    this.terrain = terrain;
    this.polys = [];
    this.nodes = [];
    this.edges = [];
    this.decks = [];         // piers and boardwalks (not part of the traffic graph)
    this.segCells = new Map();
    const t0 = performance.now();
    this._authored();
    this._grids();
    this._snapEnds();
    this._densify();
    this._profiles();
    this._intersect();
    this._graph();
    this._reconcile();
    this._signals();
    this._decks();
    this._index();
    this._stamp();
    this.buildMs = performance.now() - t0;
  }

  // ------------------------------------------------------------ polylines
  _addPoly(p) {
    const k = ROAD_KINDS[p.kind];
    p.laneW = k.lane; p.halfW = p.lanes * k.lane + k.shoulder; p.side = k.sidewalk; p.speed = k.speed;
    p.idx = this.polys.length; p.graph = p.graph !== false;
    this.polys.push(p);
    return p;
  }
  _authored() {
    for (const r of ROADS) {
      let pts;
      if (r.corner) pts = fillet(r.ctrl, r.corner, !!r.closed);
      else if (r.smooth) pts = smoothPath(r.ctrl, 10, !!r.closed);
      else pts = r.closed ? [...r.ctrl, r.ctrl[0]] : r.ctrl.map(p => [...p]);
      this._addPoly({ id: r.id, name: r.name, kind: r.kind, lanes: r.lanes, pts, closed: !!r.closed, authored: true,
        clearance: r.clearance ?? 2.8, span: !!r.span, elevated: r.elevated || [] });
    }
    // Speedway oval and runways: drawn and drivable, but not in the traffic graph.
    const S = SPEEDWAY, ov = [];
    for (let i = 0; i < 64; i++) { const a = (i / 64) * Math.PI * 2; ov.push([S.cx + Math.cos(a) * S.rx, S.cz + Math.sin(a) * S.rz]); }
    this.speedwayLine = smoothPath(ov, 6, true);
    this._addPoly({ id: 'speedway_oval', name: 'Pine Flat Speedway', kind: 'track', lanes: 1, pts: this.speedwayLine, closed: true, graph: false, clearance: 0, elevated: [] });
    this._addPoly({ id: 'sol_runway', name: 'SOL Runway 9-27', kind: 'runway', lanes: 2, pts: [[RUNWAY.x0, RUNWAY.z], [RUNWAY.x1, RUNWAY.z]], graph: false, clearance: 0, elevated: [] });
    this._addPoly({ id: 'paloma_strip', name: 'Paloma Airstrip', kind: 'runway', lanes: 1, pts: [[AIRSTRIP.x0, AIRSTRIP.z], [AIRSTRIP.x1, AIRSTRIP.z]], graph: false, clearance: 0, elevated: [] });
    this.authoredCount = this.polys.length;
  }
  // Spatial index of polyline segments (used while the graph is being built).
  _segIndex(polys) {
    const cells = new Map();
    for (const P of polys) {
      if (!P.graph) continue;
      for (let i = 1; i < P.pts.length; i++) {
        const [ax, az] = P.pts[i - 1], [bx, bz] = P.pts[i];
        for (let ci = Math.floor(Math.min(ax, bx) / SEG_CELL); ci <= Math.floor(Math.max(ax, bx) / SEG_CELL); ci++)
          for (let cj = Math.floor(Math.min(az, bz) / SEG_CELL); cj <= Math.floor(Math.max(az, bz) / SEG_CELL); cj++) {
            const k = ci * 92821 + cj; if (!cells.has(k)) cells.set(k, []);
            cells.get(k).push([P, ax, az, bx, bz]);
          }
      }
    }
    return (x, z, r, fn) => {
      for (let ci = Math.floor((x - r) / SEG_CELL); ci <= Math.floor((x + r) / SEG_CELL); ci++)
        for (let cj = Math.floor((z - r) / SEG_CELL); cj <= Math.floor((z + r) / SEG_CELL); cj++) {
          const arr = cells.get(ci * 92821 + cj);
          if (arr) for (const s of arr) if (fn(s) === true) return true;
        }
      return false;
    };
  }
  _authoredNear(x, z, dirx, dirz, maxD) {
    // true if an authored road runs parallel within maxD (it replaces the grid line there)
    if (!this._authQuery) this._authQuery = this._segIndex(this.polys.slice(0, this.authoredCount));
    const tmp = {};
    return this._authQuery(x, z, maxD, ([P, ax, az, bx, bz]) => {
      segClosest(x, z, ax, az, bx, bz, tmp);
      if (tmp.d > maxD) return false;
      const l = dist2(ax, az, bx, bz) || 1;
      return Math.abs(((bx - ax) * dirx + (bz - az) * dirz) / l) > 0.92;
    });
  }
  _grids() {
    // Collect axis lines from every zone grid, merge shared borders, clip to land, drop where an authored road covers them.
    const V = new Map(), H = new Map();
    const add = (map, key, a, b, border) => {
      const k = Math.round(key * 2) / 2;
      if (!map.has(k)) map.set(k, []);
      map.get(k).push([a, b, border]);
    };
    for (const z of ZONES) {
      if (!z.grid) continue;
      const [x0, z0, x1, z1] = z.rect;
      const gx0 = z.gx ? z.gx[0] : x0, gx1 = z.gx ? z.gx[1] : x1;
      const nx = Math.max(1, Math.round((gx1 - gx0) / z.grid[0])), nz = Math.max(1, Math.round((z1 - z0) / z.grid[1]));
      for (let i = 0; i <= nx; i++) {
        const x = gx0 + ((gx1 - gx0) * i) / nx;
        if (z.skipV && z.skipV.some(s => Math.abs(s - x) < 2)) continue;
        add(V, x, z0, z1, i === 0 || i === nx);
      }
      for (let j = 0; j <= nz; j++) add(H, z0 + ((z1 - z0) * j) / nz, gx0, gx1, j === 0 || j === nz);
    }
    const merged = [];
    for (const [vert, map] of [[true, V], [false, H]]) {
      for (const [key, ivs] of map) {
        ivs.sort((p, q) => p[0] - q[0]);
        let cur = null;
        for (const iv of ivs) {
          if (cur && iv[0] <= cur[1] + 1) { cur[1] = Math.max(cur[1], iv[1]); cur[2] = cur[2] || iv[2]; }
          else { if (cur) merged.push([vert, key, ...cur]); cur = [...iv]; }
        }
        if (cur) merged.push([vert, key, ...cur]);
      }
    }
    const T = this.terrain;
    for (const [vert, key, a, b, border] of merged) {
      const L = b - a, n = Math.max(2, Math.ceil(L / 8));
      const ok = [];
      for (let i = 0; i <= n; i++) {
        const s = a + (L * i) / n;
        const x = vert ? key : s, z = vert ? s : key;
        const wet = !T.isLandCell(x, z) && T.height(x, z) < 0.6;
        const covered = this._authoredNear(x, z, vert ? 0 : 1, vert ? 1 : 0, 24);
        ok.push({ s, wet, covered });
      }
      // water runs shorter than 70 m are kept (they become bridges)
      let runStart = -1;
      for (let i = 0; i <= n + 1; i++) {
        const w = i <= n && ok[i].wet;
        if (w && runStart < 0) runStart = i;
        if (!w && runStart >= 0) {
          const len = (ok[Math.min(i, n)].s - ok[runStart].s);
          if (len < 70 && runStart > 0 && i <= n) for (let k = runStart; k < i; k++) ok[k].wet = false;
          runStart = -1;
        }
      }
      let start = null;
      for (let i = 0; i <= n; i++) {
        const good = !ok[i].wet && !ok[i].covered;
        if (good && start === null) start = ok[i].s;
        const end = !good || i === n;
        if (end && start !== null) {
          const stop = good ? ok[i].s : ok[i - 1].s;
          if (stop - start > 30) {
            const p0 = vert ? [key, start] : [start, key], p1 = vert ? [key, stop] : [stop, key];
            this._addPoly({ id: `grid_${vert ? 'v' : 'h'}_${key}_${Math.round(start)}`, name: '', kind: border ? 'arterial' : 'street', lanes: border ? 2 : 1,
              pts: [p0, p1], closed: false, authored: false, clearance: 2.6, elevated: [] });
          }
          start = null;
        }
      }
    }
    // Street names: invented, deterministic by orientation and position.
    const NS = ['Flamboyán', 'Ledger', 'Palm', 'Mangrove', 'Heron', 'Coral', 'Pelican', 'Ibis', 'Ceiba', 'Hibiscus', 'Tarpon', 'Seagrape', 'Mahogany', 'Gumbo Limbo', 'Royal', 'Bayfront', 'Ferrer', 'Cortez', 'Saffron', 'Mango'];
    const EW = ['Avenue', 'Street', 'Way', 'Boulevard', 'Terrace', 'Lane'];
    for (const p of this.polys) if (!p.name) {
      const vert = p.pts[0][0] === p.pts[1][0];
      const key = Math.round(vert ? p.pts[0][0] : p.pts[0][1]);
      const n = Math.abs(Math.round(key / 97)) % NS.length;
      p.name = vert ? `${NS[n]} ${p.kind === 'arterial' ? 'Boulevard' : 'Street'}` : `${Math.abs(Math.round(key / 60)) % 90 + 1}${['th', 'st', 'nd', 'rd'][Math.min(3, (Math.abs(Math.round(key / 60)) % 90 + 1) % 10)] || 'th'} ${EW[n % EW.length]}`;
    }
  }
  // Extend loose ends onto a nearby road so the grid meets the highways (T-junctions instead of near misses).
  _snapEnds() {
    const tmp = {};
    const query = this._segIndex(this.polys);
    for (const p of this.polys) {
      if (p.closed || !p.graph) continue;
      for (const end of [0, 1]) {
        const pts = p.pts, P = end ? pts[pts.length - 1] : pts[0], Q = end ? pts[pts.length - 2] : pts[1];
        let best = null, touching = false;
        query(P[0], P[1], 40, ([o, ax, az, bx, bz]) => {
          if (o === p) return false;
          segClosest(P[0], P[1], ax, az, bx, bz, tmp);
          if (tmp.d < 0.5) { touching = true; return true; }
          if (tmp.d < 36 && (!best || tmp.d < best.d)) best = { d: tmp.d, x: tmp.x, z: tmp.z };
          return false;
        });
        if (touching) best = null;
        if (best) {
          // only snap forward-ish (do not fold the road back on itself)
          const dx = best.x - P[0], dz = best.z - P[1], fx = P[0] - Q[0], fz = P[1] - Q[1];
          if (dx * fx + dz * fz < -0.2 * Math.hypot(dx, dz) * Math.hypot(fx, fz)) continue;
          const l = Math.hypot(dx, dz) || 1, ext = [best.x + (dx / l) * 0.6, best.z + (dz / l) * 0.6];
          if (end) pts.push(ext); else pts.unshift(ext);
        }
      }
    }
  }
  _densify() {
    for (const p of this.polys) {
      const step = p.authored ? 10 : 12;
      const out = [p.pts[0]];
      for (let i = 1; i < p.pts.length; i++) {
        const [ax, az] = p.pts[i - 1], [bx, bz] = p.pts[i];
        const l = dist2(ax, az, bx, bz), n = Math.max(1, Math.ceil(l / step));
        for (let k = 1; k <= n; k++) out.push([lerp(ax, bx, k / n), lerp(az, bz, k / n)]);
      }
      p.pts = out;
      p.cum = [0];
      for (let i = 1; i < out.length; i++) p.cum.push(p.cum[i - 1] + dist2(out[i - 1][0], out[i - 1][1], out[i][0], out[i][1]));
      p.len = p.cum[p.cum.length - 1];
    }
  }
  _sAt(p, x, z) {
    let best = 1e9, bs = 0; const tmp = {};
    for (let i = 1; i < p.pts.length; i++) {
      segClosest(x, z, p.pts[i - 1][0], p.pts[i - 1][1], p.pts[i][0], p.pts[i][1], tmp);
      if (tmp.d < best) { best = tmp.d; bs = p.cum[i - 1] + tmp.t * (p.cum[i] - p.cum[i - 1]); }
    }
    return bs;
  }
  // Height profile: smoothed terrain, lifted over water to the road's clearance, elevated spans, then slope-limited ramps.
  _profiles() {
    const T = this.terrain;
    for (const p of this.polys) {
      const n = p.pts.length;
      const raw = new Float32Array(n), lift = new Float32Array(n), e = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const [x, z] = p.pts[i];
        raw[i] = Math.max(T.height(x, z), -1);
        const wet = T.height(x, z) < 0.9;
        lift[i] = wet ? TIDE_HIGH + p.clearance : -99;
      }
      // the water mask is widened so bridges start on land
      const wetIdx = []; for (let i = 0; i < n; i++) if (lift[i] > -99) wetIdx.push(i);
      for (const i of wetIdx) for (let k = Math.max(0, i - 2); k <= Math.min(n - 1, i + 2); k++) lift[k] = Math.max(lift[k], lift[i]);
      for (const el of p.elevated) {
        const s0 = this._sAt(p, el.from[0], el.from[1]), s1 = this._sAt(p, el.to[0], el.to[1]);
        const ramp = 260;
        for (let i = 0; i < n; i++) {
          const s = p.cum[i];
          let w = 0;
          if (s >= s0 && s <= s1) w = 1;
          else if (s < s0) w = smoothstep(s0 - ramp, s0, s);
          else w = 1 - smoothstep(s1, s1 + ramp, s);
          e[i] = Math.max(e[i], el.height * w);
        }
      }
      const hump = new Float32Array(n);
      if (p.span) {
        let a = -1, b = -1; for (let i = 0; i < n; i++) if (raw[i] < 0) { if (a < 0) a = i; b = i; }
        if (a >= 0) for (let i = a; i <= b; i++) {
          const t = (p.cum[i] - p.cum[a]) / Math.max(1, p.cum[b] - p.cum[a]);
          hump[i] = t > 0.36 && t < 0.64 ? 16 * Math.sin(((t - 0.36) / 0.28) * Math.PI) : 0;
        }
      }
      // moving average of the land profile (window ~50 m)
      const ys = new Float32Array(n), W = 50;
      for (let i = 0; i < n; i++) {
        let sum = 0, cnt = 0;
        for (let k = i; k >= 0 && p.cum[i] - p.cum[k] <= W / 2; k--) { sum += raw[k]; cnt++; }
        for (let k = i + 1; k < n && p.cum[k] - p.cum[i] <= W / 2; k++) { sum += raw[k]; cnt++; }
        ys[i] = sum / cnt + 0.12;
        if (p.kind === 'track' || p.kind === 'runway') ys[i] = raw[i] + 0.1;
      }
      for (let i = 0; i < n; i++) ys[i] = Math.max(ys[i] + e[i], lift[i]) + hump[i];
      // ramps: never climb faster than 7 % toward a raised point
      const maxSlope = p.kind === 'highway' ? 0.055 : 0.075;
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 1; i < n; i++) ys[i] = Math.max(ys[i], ys[i - 1] - maxSlope * (p.cum[i] - p.cum[i - 1]));
        for (let i = n - 2; i >= 0; i--) ys[i] = Math.max(ys[i], ys[i + 1] - maxSlope * (p.cum[i + 1] - p.cum[i]));
      }
      p.ys = ys; p.elev = e;
      p.raised = new Uint8Array(n);
      for (let i = 0; i < n; i++) p.raised[i] = ys[i] - Math.max(raw[i], -0.5) > 1.6 ? 1 : 0;
    }
  }
  _intersect() {
    const cells = new Map();
    const key = (i, j) => i * 92821 + j;
    for (const p of this.polys) {
      if (!p.graph) continue;
      for (let i = 1; i < p.pts.length; i++) {
        const [ax, az] = p.pts[i - 1], [bx, bz] = p.pts[i];
        for (let ci = Math.floor(Math.min(ax, bx) / SEG_CELL); ci <= Math.floor(Math.max(ax, bx) / SEG_CELL); ci++)
          for (let cj = Math.floor(Math.min(az, bz) / SEG_CELL); cj <= Math.floor(Math.max(az, bz) / SEG_CELL); cj++) {
            const k = key(ci, cj); if (!cells.has(k)) cells.set(k, []);
            cells.get(k).push([p.idx, i]);
          }
      }
    }
    this.cuts = this.polys.map(() => []);
    const seen = new Set();
    for (const arr of cells.values()) {
      for (let a = 0; a < arr.length; a++) for (let b = a + 1; b < arr.length; b++) {
        const [pi, si] = arr[a], [qi, sj] = arr[b];
        if (pi === qi) continue;
        const sk = pi < qi ? `${pi}:${si}:${qi}:${sj}` : `${qi}:${sj}:${pi}:${si}`;
        if (seen.has(sk)) continue; seen.add(sk);
        const P = this.polys[pi], Q = this.polys[qi];
        const r = segIntersect(P.pts[si - 1][0], P.pts[si - 1][1], P.pts[si][0], P.pts[si][1], Q.pts[sj - 1][0], Q.pts[sj - 1][1], Q.pts[sj][0], Q.pts[sj][1]);
        if (!r) continue;
        const sP = P.cum[si - 1] + r.t * (P.cum[si] - P.cum[si - 1]);
        const sQ = Q.cum[sj - 1] + r.u * (Q.cum[sj] - Q.cum[sj - 1]);
        const eP = lerp(P.elev[si - 1], P.elev[si], r.t), eQ = lerp(Q.elev[sj - 1], Q.elev[sj], r.u);
        const yP = lerp(P.ys[si - 1], P.ys[si], r.t), yQ = lerp(Q.ys[sj - 1], Q.ys[sj], r.u);
        if (eP > 2.5 || eQ > 2.5 || Math.abs(yP - yQ) > 3) continue; // overpass, not a junction
        const cut = { x: r.x, z: r.z, node: null };
        this.cuts[pi].push({ s: sP, ref: cut });
        this.cuts[qi].push({ s: sQ, ref: cut });
      }
    }
  }
  _nodeAt(x, z) {
    const k = Math.round(x / 6) * 100003 + Math.round(z / 6);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const arr = this._nodeGrid.get((Math.round(x / 6) + dx) * 100003 + (Math.round(z / 6) + dz));
      if (arr) for (const n of arr) if (Math.hypot(n.x - x, n.z - z) < 4.5) return n;
    }
    const n = { id: this.nodes.length, x, z, y: 0, links: [], signal: null, ys: [] };
    this.nodes.push(n);
    if (!this._nodeGrid.has(k)) this._nodeGrid.set(k, []);
    this._nodeGrid.get(k).push(n);
    return n;
  }
  _graph() {
    this._nodeGrid = new Map();
    for (const p of this.polys) {
      if (!p.graph) continue;
      const cuts = this.cuts[p.idx];
      if (!p.closed) { cuts.push({ s: 0, ref: { x: p.pts[0][0], z: p.pts[0][1] } }); cuts.push({ s: p.len, ref: { x: p.pts[p.pts.length - 1][0], z: p.pts[p.pts.length - 1][1] } }); }
      else if (!cuts.length) cuts.push({ s: 0, ref: { x: p.pts[0][0], z: p.pts[0][1] } });
      for (const c of cuts) { if (!c.ref.node) c.ref.node = this._nodeAt(c.ref.x, c.ref.z); c.node = c.ref.node; }
      cuts.sort((a, b) => a.s - b.s);
      // dedupe cuts at the same node / same s
      const uniq = [];
      for (const c of cuts) if (!uniq.length || (c.s - uniq[uniq.length - 1].s > 2 && c.node !== uniq[uniq.length - 1].node)) uniq.push(c);
      if (p.closed) uniq.push({ s: uniq[0].s + p.len, node: uniq[0].node, wrap: true });
      for (let k = 1; k < uniq.length; k++) this._makeEdge(p, uniq[k - 1], uniq[k]);
    }
    // drop tiny dead-end stubs left by snapping
    for (const e of this.edges) {
      if (e.len < 3 && (e.a.links.length === 1 || e.b.links.length === 1)) e.dead = true;
    }
    if (this.edges.some(e => e.dead)) {
      for (const n of this.nodes) n.links = n.links.filter(l => !l.edge.dead);
      this.edges = this.edges.filter(e => !e.dead);
      this.edges.forEach((e, i) => (e.id = i));
    }
  }
  _makeEdge(p, c0, c1) {
    if (c0.node === c1.node && !c1.wrap) return;
    const sample = s => {
      const L = p.len; let ss = s; if (p.closed) ss = ((s % L) + L) % L;
      let i = 1; while (i < p.cum.length - 1 && p.cum[i] < ss) i++;
      const t = clamp((ss - p.cum[i - 1]) / (p.cum[i] - p.cum[i - 1] || 1), 0, 1);
      return [lerp(p.pts[i - 1][0], p.pts[i][0], t), lerp(p.pts[i - 1][1], p.pts[i][1], t), lerp(p.ys[i - 1], p.ys[i], t), lerp(p.raised[i - 1], p.raised[i], t), lerp(p.elev[i - 1], p.elev[i], t)];
    };
    const pts = [], ys = [], raised = [];
    let maxE = 0;
    const step = 8, L = c1.s - c0.s, n = Math.max(1, Math.ceil(L / step));
    for (let k = 0; k <= n; k++) {
      const [x, z, y, r, e] = sample(c0.s + (L * k) / n);
      pts.push([x, z]); ys.push(y); raised.push(r > 0.5 ? 1 : 0); maxE = Math.max(maxE, e);
    }
    pts[0] = [c0.node.x, c0.node.z]; pts[pts.length - 1] = [c1.node.x, c1.node.z];
    const e = { id: this.edges.length, a: c0.node, b: c1.node, pts, ys, raised, poly: p, kind: p.kind, lanes: p.lanes, laneW: p.laneW,
      halfW: p.halfW, side: p.side, speed: p.speed, name: p.name, elevated: maxE > 2.5, len: 0, cum: [0] };
    for (let i = 1; i < pts.length; i++) e.cum.push(e.cum[i - 1] + dist2(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]));
    e.len = e.cum[e.cum.length - 1];
    if (e.len < 0.5) return;
    this.edges.push(e);
    c0.node.links.push({ edge: e, dir: 1 });   // leaving the node along a -> b
    c1.node.links.push({ edge: e, dir: -1 });  // leaving the node along b -> a
    c0.node.ys.push(ys[0]); c1.node.ys.push(ys[ys.length - 1]);
  }
  // Make every edge meet its nodes at one height.
  _reconcile() {
    for (const n of this.nodes) n.y = n.ys.length ? n.ys.reduce((a, b) => a + b, 0) / n.ys.length : 0;
    for (const e of this.edges) {
      const dA = e.a.y - e.ys[0], dB = e.b.y - e.ys[e.ys.length - 1];
      for (let i = 0; i < e.ys.length; i++) e.ys[i] += lerp(dA, dB, e.cum[i] / e.len);
    }
    for (const n of this.nodes) {
      n.radius = 0;
      for (const l of n.links) n.radius = Math.max(n.radius, l.edge.halfW + (l.edge.side ? 1 : 0));
      if (n.links.length <= 2) n.radius *= 0.6;
      // heading of each link leaving the node
      for (const l of n.links) {
        const pts = l.edge.pts, k = l.dir > 0 ? 1 : pts.length - 2, o = l.dir > 0 ? 0 : pts.length - 1;
        l.ang = Math.atan2(pts[k][0] - pts[o][0], pts[k][1] - pts[o][1]);
      }
    }
  }
  _signals() {
    let seed = 1;
    for (const n of this.nodes) {
      if (n.links.length < 3) continue;
      const big = n.links.some(l => l.edge.kind === 'arterial' || l.edge.kind === 'highway');
      if (!big || n.links.some(l => l.edge.elevated)) continue;
      const a0 = n.links[0].ang;
      for (const l of n.links) {
        let d = Math.abs(((l.ang - a0) % Math.PI + Math.PI) % Math.PI);
        if (d > Math.PI / 2) d = Math.PI - d;
        l.group = d < Math.PI / 4 ? 0 : 1;
      }
      seed = (seed * 16807) % 2147483647;
      n.signal = { offset: (seed % 3600) / 100, green: 13, amber: 3, allRed: 1.5 };
    }
  }
  // Which signal group may go at time t: 0, 1, or -1 (all red). amber counts as stop-if-you-can.
  signalState(n, t) {
    const s = n.signal; if (!s) return null;
    const cyc = 2 * (s.green + s.amber + s.allRed);
    const u = ((t + s.offset) % cyc + cyc) % cyc;
    const half = s.green + s.amber + s.allRed;
    const g = u < half ? 0 : 1, v = u < half ? u : u - half;
    if (v < s.green) return { go: g, amber: false };
    if (v < s.green + s.amber) return { go: g, amber: true };
    return { go: -1, amber: false };
  }
  _decks() {
    for (const d of DECKS) {
      const pts = resample(d.pts, 6);
      for (let i = 1; i < pts.length; i++)
        this.decks.push({ ax: pts[i - 1][0], az: pts[i - 1][1], bx: pts[i][0], bz: pts[i][1], ya: d.height, yb: d.height, halfW: d.width / 2, id: d.id, pier: true });
    }
  }
  // A drivable slab added after the build (stunt ramps): it answers deckAt but is not part of the graph.
  addDeck(s) {
    s.side = 0; this.segs.push(s);
    const r = s.halfW + 3;
    for (let ci = Math.floor((Math.min(s.ax, s.bx) - r) / SEG_CELL); ci <= Math.floor((Math.max(s.ax, s.bx) + r) / SEG_CELL); ci++)
      for (let cj = Math.floor((Math.min(s.az, s.bz) - r) / SEG_CELL); cj <= Math.floor((Math.max(s.az, s.bz) + r) / SEG_CELL); cj++) {
        const k = ci * 92821 + cj; if (!this.segCells.has(k)) this.segCells.set(k, []);
        this.segCells.get(k).push(s);
      }
    return s;
  }
  // Segment index for deck height and nearest-road queries.
  _index() {
    this.segs = [];
    const add = s => {
      this.segs.push(s);
      const r = s.halfW + 3;
      for (let ci = Math.floor((Math.min(s.ax, s.bx) - r) / SEG_CELL); ci <= Math.floor((Math.max(s.ax, s.bx) + r) / SEG_CELL); ci++)
        for (let cj = Math.floor((Math.min(s.az, s.bz) - r) / SEG_CELL); cj <= Math.floor((Math.max(s.az, s.bz) + r) / SEG_CELL); cj++) {
          const k = ci * 92821 + cj; if (!this.segCells.has(k)) this.segCells.set(k, []);
          this.segCells.get(k).push(s);
        }
    };
    for (const e of this.edges) for (let i = 1; i < e.pts.length; i++)
      add({ ax: e.pts[i - 1][0], az: e.pts[i - 1][1], bx: e.pts[i][0], bz: e.pts[i][1], ya: e.ys[i - 1], yb: e.ys[i], halfW: e.halfW, side: e.side, edge: e, i, raised: e.raised[i] || e.raised[i - 1] });
    for (const p of this.polys) if (!p.graph) for (let i = 1; i < p.pts.length; i++)
      add({ ax: p.pts[i - 1][0], az: p.pts[i - 1][1], bx: p.pts[i][0], bz: p.pts[i][1], ya: p.ys[i - 1], yb: p.ys[i], halfW: p.halfW, side: 0, poly: p, i });
    for (const d of this.decks) add(d);
  }
  _stamp() {
    const T = this.terrain;
    for (const s of this.segs) {
      if (s.pier || s.raised) continue;
      T.stampRoad(s.ax, s.az, s.ya, s.bx, s.bz, s.yb, s.halfW + (s.side || 0), s.side ? 4 : 7);
    }
  }
  segsNear(x, z) { return this.segCells.get(Math.floor(x / SEG_CELL) * 92821 + Math.floor(z / SEG_CELL)) || []; }
  // Highest road/pier deck surface at (x, z) that is at or below yRef + step. -Infinity when none.
  deckAt(x, z, yRef = 1e9, step = 1.1, tmp = {}) {
    let best = -Infinity; tmp.ramp = null;
    for (const s of this.segsNear(x, z)) {
      segClosest(x, z, s.ax, s.az, s.bx, s.bz, tmp);
      if (tmp.d > s.halfW + (s.side || 0)) continue;
      let y = lerp(s.ya, s.yb, tmp.t);
      if (s.side && tmp.d > s.halfW) y += 0.16; // sidewalk curb
      if (y <= yRef + step && y > best) { best = y; tmp.ramp = s.ramp || null; }
    }
    return best;
  }
  // Nearest graph edge to a point: {edge, i, t, d, x, z, s} (s = meters along the edge).
  nearestEdge(x, z, maxD = 60, filter) {
    let best = null; const tmp = {};
    const r = Math.ceil(maxD / SEG_CELL);
    const ci0 = Math.floor(x / SEG_CELL), cj0 = Math.floor(z / SEG_CELL);
    for (let ci = ci0 - r; ci <= ci0 + r; ci++) for (let cj = cj0 - r; cj <= cj0 + r; cj++) {
      const arr = this.segCells.get(ci * 92821 + cj); if (!arr) continue;
      for (const s of arr) {
        if (!s.edge || (filter && !filter(s.edge))) continue;
        segClosest(x, z, s.ax, s.az, s.bx, s.bz, tmp);
        if (tmp.d < maxD && (!best || tmp.d < best.d)) best = { edge: s.edge, i: s.i, t: tmp.t, d: tmp.d, x: tmp.x, z: tmp.z, s: s.edge.cum[s.i - 1] + tmp.t * (s.edge.cum[s.i] - s.edge.cum[s.i - 1]) };
      }
    }
    return best;
  }
  // Point on an edge at distance s from its a-end, with heading. lateral > 0 = to the right of travel a->b.
  pointOnEdge(e, s, lateral = 0, out = {}) {
    s = clamp(s, 0, e.len);
    let i = 1; while (i < e.cum.length - 1 && e.cum[i] < s) i++;
    const seg = e.cum[i] - e.cum[i - 1] || 1, t = (s - e.cum[i - 1]) / seg;
    const [ax, az] = e.pts[i - 1], [bx, bz] = e.pts[i];
    const dx = (bx - ax) / seg, dz = (bz - az) / seg;
    out.x = lerp(ax, bx, t) - dz * lateral; out.z = lerp(az, bz, t) + dx * lateral;
    out.y = lerp(e.ys[i - 1], e.ys[i], t);
    out.dx = dx; out.dz = dz; out.ang = Math.atan2(dx, dz);
    return out;
  }
  roadNameAt(x, z) { const n = this.nearestEdge(x, z, 14); return n ? n.edge.name : ''; }
  isHighwayAt(x, z) { const n = this.nearestEdge(x, z, 12); return !!(n && n.edge.kind === 'highway'); }
}
