import { DUBAI_COAST } from '../../data/world/dubai_data.js';
// The Act 1 story was written for the invented map of Solara. Each Solara region is stretched onto the Dubai area
// that plays the same part (Little Cartagena -> Al Quoz, the Citrine Bay core -> Downtown and Business Bay, Amber
// Shore -> the Jumeirah beaches, the Saffron Keys -> Palm Jumeirah, Ridge County -> the Al Qudra desert, ...).
// A point keeps its relative place inside its region (bilinear mapping onto a four-corner area), so a mission's
// scenes stay together. Positions that land in a building or in the water are fixed later by world.reachable().

// Solara regions (first match wins), as in data/world/layout_solara.js.
const SOLARA = [
  ['region.saffron_keys', [-1200, 3700, 4600, 6400]], ['region.north_palisades', [1450, -2700, 3800, -1000]],
  ['region.amber_shore', [2350, -1000, 3300, 2200]], ['region.lantern_row', [1450, -1000, 2350, 100]],
  ['region.citrine_core', [500, -700, 2350, 1700]], ['region.csu', [-1200, -700, 500, -150]],
  ['region.little_cartagena', [-2420, -700, 500, 1000]], ['region.iron_dock', [-2420, 1000, 500, 2100]],
  ['region.white_heron', [-2420, -2560, 1450, -700]], ['region.gulfveil', [-5400, 1000, -2420, 3300]],
  ['region.mangrove', [-5400, -2560, -2420, 1000]], ['region.heatridge', [-5400, -5800, 3800, -2560]],
];
// Dubai target corners for each region: [c00, c10, c01, c11] = the images of the Solara corners
// (x0,z0), (x1,z0), (x0,z1), (x1,z1). Coastal regions are turned so their sea side faces the Gulf (north).
// z of the Gulf shore at x (interpolated from the Blender city's coastline)
export function coastZ(x) {
  const C = DUBAI_COAST, i = Math.max(0, Math.min(C.length - 2, Math.floor((x - C[0][0]) / 100)));
  const [x0, z0] = C[i], [x1, z1] = C[i + 1];
  return z0 + (z1 - z0) * Math.max(0, Math.min(1, (x - x0) / (x1 - x0)));
}
const coast = coastZ;
const DUBAI = {
  'region.saffron_keys': [[-10000, -700], [-7200, -700], [-10000, -2900], [-7200, -2900]],
  'region.north_palisades': [[-1700, -2500], [1500, -3300], [-1700, -1250], [1500, -1250]],
  // Amber Shore: Solara's ocean is east (+x); here the sea is north, and the strip runs along the coast west of Downtown
  'region.amber_shore': [[-1900, coast(-1900) + 470], [-1900, coast(-1900) - 400], [-7000, coast(-7000) + 470], [-7000, coast(-7000) - 400]],
  'region.lantern_row': [[1700, -1750], [4300, -1750], [1700, -500], [4300, -500]],
  'region.citrine_core': [[-1500, -800], [1500, -800], [-1500, 2100], [1500, 2100]],
  'region.csu': [[-9500, -450], [-7300, -450], [-9500, 600], [-7300, 600]],
  'region.little_cartagena': [[-6000, 300], [-1900, -500], [-6000, 2600], [-1900, 2600]],
  // Iron Dock: Solara's harbor is south; here Port Rashid's shore is north
  'region.iron_dock': [[4000, -2300], [6600, -2300], [4000, coast(4000) - 40], [6600, coast(6600) - 40]],
  'region.white_heron': [[-11800, 900], [-6300, 900], [-11800, 2900], [-6300, 2900]],
  'region.gulfveil': [[-12700, 350], [-11800, 150], [-12700, 2900], [-11800, 2900]],
  'region.mangrove': [[-11900, -800], [-9600, -800], [-11900, 800], [-9600, 800]],
  // Ridge County (north of Solara) becomes the desert south of Dubai: its far north is the far south here
  'region.heatridge': [[-12000, 5200], [6500, 5200], [-12000, 3050], [6500, 3050]],
};

export function solaraRegion(x, z) {
  for (const [id, [x0, z0, x1, z1]] of SOLARA) if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return id;
  // at sea: the nearest region (points just off a coast extrapolate past its sea side)
  let best = null, bd = Infinity;
  for (const [id, [x0, z0, x1, z1]] of SOLARA) {
    const d = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
    if (d < bd) { bd = d; best = id; }
  }
  return best;
}

export function fromSolara(x, z) {
  const id = solaraRegion(x, z);
  const [x0, z0, x1, z1] = SOLARA.find(r => r[0] === id)[1];
  const u = (x - x0) / (x1 - x0), v = (z - z0) / (z1 - z0);
  const [a, b, c, d] = DUBAI[id];
  const lx = (p, q, t) => p + (q - p) * t;
  return {
    x: lx(lx(a[0], b[0], u), lx(c[0], d[0], u), v),
    z: lx(lx(a[1], b[1], u), lx(c[1], d[1], u), v),
    region: id,
  };
}

// Mission and activity data: every plain { x, z } place is translated in place (once). Offsets (dx, dz),
// camera framings and runtime positions are left alone.
export function translateData(obj, seen = new WeakSet()) {
  if (!obj || typeof obj !== 'object' || seen.has(obj)) return obj;
  seen.add(obj);
  if (Array.isArray(obj)) { for (const v of obj) translateData(v, seen); return obj; }
  if (typeof obj.x === 'number' && typeof obj.z === 'number' && !obj.npc && !obj.veh && !obj.player && !obj.__dubai) {
    const p = fromSolara(obj.x, obj.z); obj.x = Math.round(p.x); obj.z = Math.round(p.z); obj.__dubai = true;
  }
  for (const [k, v] of Object.entries(obj)) {
    if (k === 'restricted' && Array.isArray(v) && !v.__dubai) { // stealth areas: [x0, z0, x1, z1] rectangles
      v.forEach((r, i) => { const a = fromSolara(r[0], r[1]), b = fromSolara(r[2], r[3]); v[i] = [Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z)].map(Math.round); });
      v.__dubai = true; continue;
    }
    if (k !== 'cam' && typeof v === 'object') translateData(v, seen);
  }
  return obj;
}
// [x, z] pairs (race routes, jump ramps, piers).
export const pairFromSolara = ([x, z]) => { const p = fromSolara(x, z); return [Math.round(p.x), Math.round(p.z)]; };
