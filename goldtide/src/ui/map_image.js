// A stylized, readable cartography of Dubai drawn once at boot (doc 6.11, 2.10 "a well-printed city magazine").
// Shared by the minimap and the full map. 1 px = SCALE meters.
import { WORLD, ZONES } from '../../data/world/layout.js';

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
  for (const z of ZONES) zoneTint.set(z, { lawn: [44, 62, 40], plaza: [56, 54, 58], urban: [50, 50, 48], sand: [74, 66, 50] }[z.ground] || [48, 50, 46]);
  const desert = [78, 69, 50];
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
      else {
        const ti = Math.round((x - WORLD.x0) / WORLD.res), tj = Math.round((z - WORLD.z0) / WORLD.res);
        rgb = !T.urban[tj * T.W + ti] ? desert : zone ? zoneTint.get(zone) || land : land;
      }
    }
    d[k] = rgb[0]; d[k + 1] = rgb[1]; d[k + 2] = rgb[2]; d[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  // building footprints from the Blender city
  g.fillStyle = 'rgba(150, 146, 138, 0.55)';
  for (const b of world.city.boxes || []) {
    const c = Math.cos(b.ang), s = Math.sin(b.ang);
    g.beginPath();
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([u, v], n) => { const x = b.x + u * b.hx * c - v * b.hz * s, z = b.z + u * b.hx * s + v * b.hz * c; const px = (x - WORLD.x0) / SCALE, pz = (z - WORLD.z0) / SCALE; n ? g.lineTo(px, pz) : g.moveTo(px, pz); });
    g.fill();
  }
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
