// Small math helpers shared by every system. Metric units: meters, seconds, kilograms, radians.
export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => clamp((v - a) / (b - a), 0, 1);
export const smoothstep = (a, b, v) => { const t = invLerp(a, b, v); return t * t * (3 - 2 * t); };
// Frame-rate independent exponential approach: rate is "fraction per second" style (higher = snappier).
export const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
export const approach = (v, target, step) => (v < target ? Math.min(v + step, target) : Math.max(v - step, target));
export const wrapAngle = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
export const angleDiff = (a, b) => wrapAngle(b - a);
export const dampAngle = (a, b, rate, dt) => a + angleDiff(a, b) * (1 - Math.exp(-rate * dt));
export const sign = v => (v < 0 ? -1 : 1);
export const len2 = (x, z) => Math.sqrt(x * x + z * z);
export const dist2 = (ax, az, bx, bz) => Math.sqrt((ax - bx) ** 2 + (az - bz) ** 2);

// Closest point on segment AB to P (2D, x/z). Returns {t, x, z, d}.
export function segClosest(px, pz, ax, az, bx, bz, out = {}) {
  const dx = bx - ax, dz = bz - az;
  const l2 = dx * dx + dz * dz;
  let t = l2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0;
  t = clamp(t, 0, 1);
  out.t = t; out.x = ax + dx * t; out.z = az + dz * t;
  out.d = Math.sqrt((px - out.x) ** 2 + (pz - out.z) ** 2);
  return out;
}

// Segment intersection (2D). Returns {t, u, x, z} or null.
export function segIntersect(ax, az, bx, bz, cx, cz, dx, dz) {
  const rx = bx - ax, rz = bz - az, sx = dx - cx, sz = dz - cz;
  const den = rx * sz - rz * sx;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((cx - ax) * sz - (cz - az) * sx) / den;
  const u = ((cx - ax) * rz - (cz - az) * rx) / den;
  if (t < -1e-6 || t > 1 + 1e-6 || u < -1e-6 || u > 1 + 1e-6) return null;
  return { t, u, x: ax + rx * t, z: az + rz * t };
}

export function pointInPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

// Signed distance to a closed polygon: negative inside.
export function polyDistance(x, z, poly) {
  let best = Infinity;
  const tmp = {};
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    segClosest(x, z, poly[j][0], poly[j][1], poly[i][0], poly[i][1], tmp);
    if (tmp.d < best) best = tmp.d;
  }
  return pointInPoly(x, z, poly) ? -best : best;
}

// Integer hashing and value noise for terrain and scatter (deterministic, no RNG state).
export function hash2(x, z, seed = 0) {
  let h = (x | 0) * 374761393 + (z | 0) * 668265263 + seed * 2246822519;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function valueNoise(x, z, seed = 0) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi, seed), b = hash2(xi + 1, zi, seed), c = hash2(xi, zi + 1, seed), d = hash2(xi + 1, zi + 1, seed);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}
export function fbm(x, z, oct = 4, seed = 0) {
  let s = 0, a = 0.5, f = 1, n = 0;
  for (let i = 0; i < oct; i++) { s += a * valueNoise(x * f, z * f, seed + i * 17); n += a; a *= 0.5; f *= 2.03; }
  return s / n;
}

// Polyline helpers: total length and point at distance.
export function polyLength(pts) {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += dist2(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]);
  return L;
}
export function polyAt(pts, s, out = {}) {
  for (let i = 1; i < pts.length; i++) {
    const l = dist2(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]);
    if (s <= l || i === pts.length - 1) {
      const t = l > 0 ? clamp(s / l, 0, 1) : 0;
      out.x = lerp(pts[i - 1][0], pts[i][0], t); out.z = lerp(pts[i - 1][1], pts[i][1], t);
      out.dx = (pts[i][0] - pts[i - 1][0]) / (l || 1); out.dz = (pts[i][1] - pts[i - 1][1]) / (l || 1);
      return out;
    }
    s -= l;
  }
  return out;
}
// Resample a polyline every `step` meters (keeps both ends).
export function resample(pts, step) {
  const L = polyLength(pts), n = Math.max(1, Math.round(L / step)), out = [], p = {};
  for (let i = 0; i <= n; i++) { polyAt(pts, (L * i) / n, p); out.push([p.x, p.z]); }
  return out;
}
// Catmull-Rom smoothing of control points into a dense polyline.
export function smoothPath(ctrl, step = 8, closed = false) {
  const P = closed ? [ctrl[ctrl.length - 1], ...ctrl, ctrl[0], ctrl[1]] : [ctrl[0], ...ctrl, ctrl[ctrl.length - 1]];
  const out = [];
  for (let i = 1; i < P.length - 2; i++) {
    const [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]];
    const segLen = dist2(p1[0], p1[1], p2[0], p2[1]);
    const n = Math.max(2, Math.ceil(segLen / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(closed ? [...out[0]] : [...ctrl[ctrl.length - 1]]);
  return out;
}
export const fmtMoney = n => '$' + Math.round(n).toLocaleString('en-US');
export const fmtClock = h => {
  const hh = Math.floor(h) % 24, mm = Math.floor((h % 1) * 60);
  const ap = hh < 12 ? 'AM' : 'PM', h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}:${String(mm).padStart(2, '0')} ${ap}`;
};
