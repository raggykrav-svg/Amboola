// Fast lookup of district (zone) and region at any point, from rectangles in data/world/layout.js.
import { ZONES, REGION_RECTS, REGION_NAMES, WORLD } from '../../data/world/layout.js';
import { DISTRICTS } from '../../data/catalog/districts.js';
import { REGIONS } from '../../data/catalog/regions.js';

const RES = 16;

export class ZoneMap {
  constructor() {
    this.W = Math.ceil((WORLD.x1 - WORLD.x0) / RES); this.H = Math.ceil((WORLD.z1 - WORLD.z0) / RES);
    this.zoneIdx = new Int16Array(this.W * this.H).fill(-1);
    this.regionIdx = new Int8Array(this.W * this.H).fill(-1);
    this.zones = ZONES;
    this.regions = REGION_RECTS;
    this.districtInfo = new Map(DISTRICTS.map(d => [d.id, d]));
    this.regionInfo = new Map(REGIONS.map(r => [r.id, r]));
    this.districtInfo.set('dist.airport', { id: 'dist.airport', name: 'Solara International', region: 'region.white_heron', desc: 'SOL: runways, hangars and the Runway Inn.' });
    // Regions: first match wins, so paint in reverse order.
    for (let r = REGION_RECTS.length - 1; r >= 0; r--) this._paint(this.regionIdx, REGION_RECTS[r].rect, r);
    for (let z = ZONES.length - 1; z >= 0; z--) this._paint(this.zoneIdx, ZONES[z].rect, z);
    this.zoneRegion = ZONES.map(z => z.region || null);
  }
  _paint(arr, [x0, z0, x1, z1], v) {
    const i0 = Math.max(0, Math.floor((x0 - WORLD.x0) / RES)), i1 = Math.min(this.W - 1, Math.ceil((x1 - WORLD.x0) / RES) - 1);
    const j0 = Math.max(0, Math.floor((z0 - WORLD.z0) / RES)), j1 = Math.min(this.H - 1, Math.ceil((z1 - WORLD.z0) / RES) - 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) arr[j * this.W + i] = v;
  }
  _cell(x, z) {
    const i = Math.floor((x - WORLD.x0) / RES), j = Math.floor((z - WORLD.z0) / RES);
    if (i < 0 || j < 0 || i >= this.W || j >= this.H) return -1;
    return j * this.W + i;
  }
  zoneAt(x, z) { const c = this._cell(x, z); const k = c < 0 ? -1 : this.zoneIdx[c]; return k >= 0 ? ZONES[k] : null; }
  zoneIndexAt(x, z) { const c = this._cell(x, z); return c < 0 ? -1 : this.zoneIdx[c]; }
  regionAt(x, z) {
    const zone = this.zoneAt(x, z);
    if (zone?.region) return zone.region;
    const c = this._cell(x, z); const k = c < 0 ? -1 : this.regionIdx[c];
    return k >= 0 ? REGION_RECTS[k].id : null;
  }
  districtName(id) { return ZONES.find(z => z.id === id)?.name || this.districtInfo.get(id)?.name || ''; }
  regionName(id) { return REGION_NAMES[id] || this.regionInfo.get(id)?.name?.replace(/^Region:\s*/, '') || ''; }
  // number of distinct named districts (for the Challenges app)
  get districtCount() { return new Set(ZONES.map(z => z.id)).size; }
  kitAt(x, z) { return this.zoneAt(x, z)?.kit || null; }
}
