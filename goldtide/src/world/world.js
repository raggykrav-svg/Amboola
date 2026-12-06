// World: builds Dubai (terrain, roads, the Blender city, water, sky, weather visuals) and answers spatial queries
// for gameplay: ground height (terrain, roads, bridges, piers, roofs), water, district, region, road name.
import * as THREE from 'three';
import { ZoneMap } from './zones.js';
import { Terrain, TerrainRenderer } from './terrain.js';
import { RoadNetwork } from './roads.js';
import { buildRoadMeshes, buildLightPools } from './road_meshes.js';
import { DubaiCity, DubaiLandmarks } from './dubai_city.js';
import { makePropLibrary, PropSet } from './props.js';
import { Sky } from './sky.js';
import { Water } from './water.js';
import { RainRenderer } from './weather.js';
import { StaticColliders } from '../core/spatial.js';
import { setAnisotropy } from './textures.js';
import { BATCH_CHUNK } from './batcher.js';
import { buildSpeedSigns } from './speed_signs.js';
import { POIS, WORLD } from '../../data/world/layout.js';

export class World {
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    this.animated = [];
    this.lampSpots = [];
    this.stadiumLights = [];
    this.timings = {};
  }
  async build(progress = () => {}) {
    const t = (k, f) => { const s = performance.now(); const r = f(); this.timings[k] = Math.round(performance.now() - s); return r; };
    const tick = () => new Promise(r => setTimeout(r, 0));
    const q = this.game.quality;
    setAnisotropy(q.name === 'low' ? 2 : 8);
    progress(0.05, 'load.terrain'); await tick();
    this.zones = t('zones', () => new ZoneMap());
    this.terrain = t('terrain', () => new Terrain(this.zones));
    progress(0.2, 'load.roads'); await tick();
    this.roads = t('roads', () => new RoadNetwork(this.terrain));
    this.colliders = new StaticColliders();
    this.propLib = makePropLibrary(this.matsShared = {});
    this.props = new PropSet(this.propLib);
    progress(0.35, 'load.city'); await tick();
    this.city = new DubaiCity(this);
    await this.city.load();
    t('colliders', () => this.city.addColliders());
    this.landmarks = new DubaiLandmarks(this);
    progress(0.7, 'load.meshes'); await tick();
    const rm = t('roadMeshes', () => buildRoadMeshes(this.roads, this.terrain, this.scene, this.props, this.colliders));
    this.roadMats = rm.mats; this.signalHeads = rm.signalHeads;
    this.lampSpots.push(...rm.lampSpots);
    t('doors', () => this.city.makeDoors());
    this.cityMeshes = t('cityMeshes', () => this.city.build(this.scene));
    this.propsByType = t('props', () => this.props.build(this.scene));
    this.propMeshes = this.props.meshes;
    this.pools = buildLightPools(this.lampSpots, this.scene);
    progress(0.82, 'load.terrainMesh'); await tick();
    this.terrainMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
    this.terrainR = t('terrainMesh', () => new TerrainRenderer(this.terrain, this.scene, this.terrainMat));
    this.sky = new Sky(this.game.renderer, this.scene);
    this.water = new Water(this.scene, this.terrain);
    this.rain = new RainRenderer(this.scene, q.rainDrops);
    this.signals = this.makeSignalLamps();
    this.speedSigns = t('speedSigns', () => buildSpeedSigns(this, this.scene));
    this.chunkObjs = [...this.cityMeshes, ...this.propMeshes, ...rm.meshes, ...this.pools.meshes, ...this.speedSigns.meshes];
    for (const m of this.chunkObjs) if (m.userData.chunk) { const [ci, cj] = m.userData.chunk.split(':').map(Number); m.userData.cx = (ci + 0.5) * BATCH_CHUNK; m.userData.cz = (cj + 0.5) * BATCH_CHUNK; }
    this.pois = t('pois', () => this.placePois(POIS));
    this.doors = this.city.doors;
    this.markers = this.landmarks.markers;
    progress(1, 'load.done');
    console.info('[world] build ms', this.timings, 'buildings', this.city.buildings.length, 'colliders', this.colliders.list.length);
  }
  makeSignalLamps() {
    const max = 600;
    const geo = new THREE.BoxGeometry(0.28, 0.28, 0.08);
    const mat = new THREE.MeshBasicMaterial({ toneMapped: false });
    const im = new THREE.InstancedMesh(geo, mat, max);
    im.count = 0; im.frustumCulled = false;
    im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.scene.add(im);
    return { im, max, near: [], refreshAt: 0 };
  }
  updateSignals(cam, simTime) {
    const S = this.signals;
    if (simTime > S.refreshAt) {
      S.refreshAt = simTime + 1;
      S.near = this.signalHeads.filter(h => Math.abs(h.x - cam.x) < 320 && Math.abs(h.z - cam.z) < 320).slice(0, S.max / 3);
    }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), c = new THREE.Color();
    let n = 0;
    for (const h of S.near) {
      const st = this.roads.signalState(h.node, simTime);
      const mine = st.go === h.link.group;
      const lamp = mine ? (st.amber ? 1 : 2) : 0; // 0 red, 1 amber, 2 green
      e.set(0, h.facing, 0); q.setFromEuler(e);
      for (let k = 0; k < 3; k++) {
        p.set(h.x + Math.sin(h.facing) * 0.18, h.y + 0.35 - k * 0.35, h.z + Math.cos(h.facing) * 0.18);
        m.compose(p, q, s); S.im.setMatrixAt(n, m);
        const on = k === lamp;
        c.set(k === 0 ? '#ff2a1f' : k === 1 ? '#ffb31a' : '#2bff6a').multiplyScalar(on ? 2.2 : 0.08);
        S.im.setColorAt(n, c); n++;
      }
    }
    S.im.count = n;
    S.im.instanceMatrix.needsUpdate = true; S.im.instanceColor.needsUpdate = true;
  }

  // A vehicle knocked a lamp post over: remove its collider and instance, throw some debris.
  breakPole(c, v) {
    if (c.dead) return;
    c.dead = true;
    const d = c.data || {};
    const group = (this.propsByType[d.prop] || []).find(g => g.ck === d.ck);
    if (group) {
      const z = new THREE.Matrix4().makeScale(0, 0, 0);
      for (const m of group.meshes) { m.setMatrixAt(d.idx, z); m.instanceMatrix.needsUpdate = true; }
    }
    this.game.fx?.emit('spark', c.x, c.y0 + 1, c.z, 12, 0.5);
    this.game.fx?.emit('debris', c.x, c.y0 + 2, c.z, 6, 0.5, [v.vel.x * 0.4, 3, v.vel.z * 0.4]);
    this.game.events.emit('world:poleDown', { x: c.x, z: c.z, v });
  }
  // ---------------------------------------------------------------- queries
  // Ground under (x, z) for an actor whose feet are at yRef: the highest walkable surface at or below yRef + step.
  groundAt(x, z, yRef = 1e9, step = 1.1, out = {}) {
    const th = this.terrain.height(x, z);
    let y = th, type = 'terrain';
    const d = this.roads.deckAt(x, z, yRef, step);
    if (d > y - 0.3) { y = Math.max(y, d); type = d > th + 1.5 ? 'deck' : 'road'; }
    const top = this.colliders.topAt(x, z, yRef, 0.3, step);
    if (top > y) { y = top; type = 'roof'; }
    out.y = y; out.type = type; out.terrain = th;
    out.water = this.water ? this.water.level : 0;
    out.wet = out.water > y + 0.05;
    return out;
  }
  // Ground for a vehicle's wheel: terrain and road, bridge or pier decks; building and wall tops are not drivable.
  vehicleGroundAt(x, z, yRef = 1e9, step = 0.45, out = {}) {
    const th = this.terrain.height(x, z);
    let y = th, type = 'terrain';
    const d = this.roads.deckAt(x, z, yRef, step, this._deckTmp || (this._deckTmp = {}));
    out.ramp = null;
    if (d > y - 0.3) { y = Math.max(y, d); type = d > th + 1.5 ? 'deck' : 'road'; out.ramp = this._deckTmp.ramp; } // ramp: a stunt ramp's id
    // plazas (large low slabs) are paved ground a car can drive up onto
    if (this.plazas) for (const p of this.plazas) {
      const dx = x - p.x, dz = z - p.z, lx = dx * p.c + dz * p.s, lz = -dx * p.s + dz * p.c;
      if (Math.abs(lx) <= p.hx && Math.abs(lz) <= p.hz && p.y1 > y && p.y1 <= yRef + step + 0.2) { y = p.y1; type = 'road'; out.ramp = null; }
    }
    out.y = y; out.type = type; out.terrain = th;
    out.water = this.water ? this.water.level : 0; out.wet = out.water > y + 0.05;
    return out;
  }
  waterLevel() { return this.water ? this.water.level : 0; }
  districtAt(x, z) { return this.zones.zoneAt(x, z)?.id || null; }
  regionAt(x, z) { return this.zones.regionAt(x, z); }
  placeName(x, z) {
    const d = this.districtAt(x, z);
    if (d) return this.zones.districtName(d);
    const r = this.regionAt(x, z);
    return r ? this.zones.regionName(r) : 'Open water';
  }
  // Where a person would stand at (x, z): the terrain or street (not a roof or an overpass), or, over water,
  // a pier or bridge deck. wet = only water here.
  standAt(x, z) {
    const wl = this.waterLevel();
    const g = this.groundAt(x, z, this.terrain.height(x, z) + 1.5);
    if (g.y >= wl + 0.2) return { y: g.y, wet: false };
    const d = this.roads.deckAt(x, z, 1e9);
    if (d > wl + 0.2) return { y: this.groundAt(x, z, d + 0.3).y, wet: false };
    return { y: g.y, wet: true };
  }
  // Push a hand-placed point out of buildings and walls to the nearest free spot outside them.
  snapOut(x, z) {
    const p = { x, y: this.standAt(x, z).y, z };
    for (let k = 0; k < 4; k++) { if (!this.colliders.resolveCircle(p, 0.7, 1.7)) break; p.y = this.standAt(p.x, p.z).y; }
    return p;
  }
  // Nearest terrain cell that is land (wet = false) or water (wet = true), searching square rings outward.
  nearestCell(x, z, wantWet, maxR = 900, test = null) {
    const T = this.terrain, R = WORLD.res, i0 = Math.round((x - WORLD.x0) / R), j0 = Math.round((z - WORLD.z0) / R);
    for (let n = 0; n <= maxR / R; n++) for (let di = -n; di <= n; di++) for (let dj = -n; dj <= n; dj++) {
      if (Math.max(Math.abs(di), Math.abs(dj)) !== n) continue;
      const i = i0 + di, j = j0 + dj; if (i < 0 || j < 0 || i >= T.W || j >= T.H) continue;
      const k = j * T.W + i, land = T.land[k] === 1;
      if (land === !wantWet && (!test || test(k, T.cx(i), T.cz(j)))) return { x: T.cx(i), z: T.cz(j), k };
    }
    return null;
  }
  // A place a person can reach on foot or by car: out of the water, near a street when deep inside a city block,
  // and out of buildings. Water places (boats) go the other way: onto the nearest water.
  reachable(x, z, water = false) {
    if (water) { const w = this.standAt(x, z).wet ? null : this.nearestCell(x, z, true, 900, k => this.terrain.dLand[k] > 12); return w ? { x: w.x, z: w.z } : { x, z }; }
    if (this.standAt(x, z).wet) { const d = this.nearestCell(x, z, false, 900, k => this.terrain.dSea[k] > 4); if (d) { x = d.x; z = d.z; } }
    const T = this.terrain, i = Math.round((x - WORLD.x0) / WORLD.res), j = Math.round((z - WORLD.z0) / WORLD.res);
    if (T.urban[j * T.W + i]) {
      const n = this.roads.nearestEdge(x, z, 70);
      if (!n) { const m = this.roads.nearestEdge(x, z, 400); if (m) { const p = this.roads.pointOnEdge(m.edge, m.s, m.edge.halfW + Math.max(1.5, m.edge.side * 0.6)); x = p.x; z = p.z; } }
    }
    const q = this.snapOut(x, z);
    return { x: q.x, z: q.z };
  }
  // A dry spot on a quay or beach right next to water (docks, ferries).
  quay(x, z) {
    const c = this.nearestCell(x, z, false, 900, k => this.terrain.dSea[k] <= 10);
    if (!c) return this.reachable(x, z);
    const q = this.snapOut(c.x, c.z); return { x: q.x, z: q.z };
  }
  placePois(list) {
    return list.map(p => { const q = p.near === 'quay' || p.type === 'dock' || p.type === 'ferry' ? this.quay(p.x, p.z) : this.reachable(p.x, p.z); return { ...p, x: Math.round(q.x * 10) / 10, z: Math.round(q.z * 10) / 10 }; });
  }
  // A safe spot on the ground near (x, z) for spawning or respawning: on land or a pier, not inside a building.
  findGround(x, z, radius = 40) {
    for (let r = 0; r <= radius; r += 3) for (let a = 0; a < 6.28; a += r ? 0.7 / Math.max(1, r / 6) : 7) {
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      const g = this.standAt(px, pz);
      if (g.wet) continue;
      const p = { x: px, y: g.y, z: pz };
      if (this.colliders.resolveCircle(p, 0.6, 1.7)) continue;
      return { x: px, y: g.y, z: pz };
    }
    return { x, y: this.groundAt(x, z).y, z };
  }

  // ---------------------------------------------------------------- per frame
  update(dt, simTime, cam, time, weather, quality) {
    const vis = weather.visual();
    const { night } = this.sky.update(time.hours, vis, cam, simTime);
    this.water.update(simTime, this.sky, vis, time.totalHours);
    this.rain.update(simTime, cam, weather, night);
    this.terrainR.farLimit = this.scene.fog ? this.scene.fog.far + 400 : 1e9; // ground past the fog is not drawn
    this.terrainR.update(cam.x, cam.z, 2);
    // chunk visibility by distance (buildings far, props nearer)
    const far = quality.drawDistance, propFar = quality.propDistance;
    for (const m of this.chunkObjs) {
      const ud = m.userData; if (ud.cx === undefined) continue;
      const d = Math.hypot(ud.cx - cam.x, ud.cz - cam.z) - 360;
      m.visible = d < (m.isInstancedMesh ? propFar : far);
    }
    // night lighting: windows, storefronts, lamps, neon, light pools
    const lightsOn = time.nightFactor();
    const wet = weather.wet;
    for (const [k, mat] of Object.entries(this.city.mats)) {
      if (k.startsWith('fac_')) mat.emissiveIntensity = night * 1.05;
      else if (k === 'store') mat.emissiveIntensity = night * 1.2;
      else if (k === 'neon') mat.emissiveIntensity = 0.55 + night * 2.4;
      else if (k === 'billboard') mat.emissiveIntensity = 0.12 + night * 0.7;
      else if (k === 'lm_glow') mat.color.setScalar(0.6 + night * 1.4);
    }
    this.matsShared.lampGlass.emissiveIntensity = lightsOn * 3;
    this.pools.mat.opacity = lightsOn * (0.55 + wet * 0.35);
    for (const [k, mat] of Object.entries(this.roadMats)) {
      if (k.startsWith('road_') || k === 'xing') { mat.roughness = 0.92 - wet * 0.62; mat.metalness = wet * 0.15; mat.color.setScalar(1 - wet * 0.35); }
    }
    this.terrainMat.roughness = 0.95 - wet * 0.3;
    for (const a of this.animated) a.update(dt, simTime, night);
    this.updateSignals(cam, simTime);
    this.night = night;
  }
}
