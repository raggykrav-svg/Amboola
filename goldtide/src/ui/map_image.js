// A stylized, readable cartography of Solara drawn once at boot (doc 6.11, 2.10 "a well-printed city magazine").
// Shared by the minimap and the full map. 1 px = SCALE meters.
import { WORLD, ZONES } from '../../data/world/layout.js';
import { KITS } from '../../data/world/kits.js';

export const SCALE = 5;
const PAL = {
  sea: '#16384a', seaShallow: '#1f5f6e', river: '#226a7c', land: '#2b2f2a', beach: '#8a7a55', marsh: '#2e3a2a', park: '#304a2c',
  road: '#e9e1cf', arterial: '#f2c14e', highway: '#e8a33a', rural: '#b9ad92', dirt: '#8f7f62', bridge: '#f4efe6',
};

export function buildMapImage(world) {
  const W = Math.ceil((WORLD.x1 - WORLD.x0) / SCALE), H = Math.ceil((WORLD.z1 - WORLD.z0) / SCALE);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const img = g.createImageData(W, H), d = img.data;
  const T = world.terrain, Z = world.zones;
  const col = hex => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
  const sea = col(PAL.sea), shallow = col(PAL.seaShallow), river = col(PAL.river), land = col(PAL.land), beach = col(PAL.beach), marsh = col(PAL.marsh), park = col(PAL.park);
  const zoneTint = new Map();
  for (const z of ZONES) {
    const k = KITS[z.kit] || {};
    const base = k.ground === 'lawn' || k.ground === 'lawn_fine' ? [44, 58, 40] : k.ground === 'sand_lot' ? [70, 64, 50] : k.ground === 'marsh' ? [46, 58, 42] : ['tower', 'goldpoint', 'neon_strip', 'lantern', 'midtown'].includes(z.kit) ? [52, 50, 54] : [48, 50, 46];
    zoneTint.set(z, base);
  }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = WORLD.x0 + i * SCALE, z = WORLD.z0 + j * SCALE;
    const h = T.height(x, z), k = (j * W + i) * 4;
    let rgb;
    if (h < -0.05) {
      const ti = Math.round((x - WORLD.x0) / WORLD.res), tj = Math.round((z - WORLD.z0) / WORLD.res);
      const kind = T.kind[tj * T.W + ti];
      rgb = kind === 1 ? river : h > -2.5 ? shallow : sea;
    } else {
      const zone = Z.zoneAt(x, z), region = Z.regionAt(x, z);
      if (h < 1.2 && T.kind[Math.round((z - WORLD.z0) / WORLD.res) * T.W + Math.round((x - WORLD.x0) / WORLD.res)] === 2) rgb = beach;
      else if (region === 'region.mangrove') rgb = marsh;
      else if (zone) rgb = zoneTint.get(zone) || land;
      else if (region === 'region.heatridge') rgb = h > 14 ? [50, 56, 44] : [44, 52, 40];
      else rgb = land;
      if (zone && (zone.kit === 'park_civic' || zone.kit === 'campus')) rgb = park;
    }
    d[k] = rgb[0]; d[k + 1] = rgb[1]; d[k + 2] = rgb[2]; d[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  // roads: dirt and rural first, highways on top
  const order = ['dirt', 'rural', 'street', 'arterial', 'highway'];
  const toPx = (x, z) => [(x - WORLD.x0) / SCALE, (z - WORLD.z0) / SCALE];
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const kind of order) {
    g.strokeStyle = PAL[kind === 'street' ? 'road' : kind];
    g.lineWidth = kind === 'highway' ? 3.2 : kind === 'arterial' ? 2.2 : kind === 'street' ? 1.4 : 1.6;
    g.globalAlpha = kind === 'street' ? 0.55 : 0.95;
    g.beginPath();
    for (const e of world.roads.edges) {
      if (e.kind !== kind) continue;
      e.pts.forEach((p, n) => { const [px, pz] = toPx(p[0], p[1]); n ? g.lineTo(px, pz) : g.moveTo(px, pz); });
    }
    g.stroke();
  }
  g.globalAlpha = 1;
  // runway, speedway, piers
  g.strokeStyle = '#c9c4b8'; g.lineWidth = 2;
  for (const p of world.roads.polys) if (!p.graph) { g.beginPath(); p.pts.forEach((q, n) => { const [px, pz] = toPx(q[0], q[1]); n ? g.lineTo(px, pz) : g.moveTo(px, pz); }); g.stroke(); }
  return { canvas: c, W, H, toPx, PAL };
}

// District labels in map space (only the ones the player discovered are drawn at full strength).
export function districtLabels() {
  const seen = new Set(), out = [];
  for (const z of ZONES) {
    if (seen.has(z.id)) continue; seen.add(z.id);
    out.push({ id: z.id, x: (z.rect[0] + z.rect[2]) / 2, z: (z.rect[1] + z.rect[3]) / 2 });
  }
  return out;
}
