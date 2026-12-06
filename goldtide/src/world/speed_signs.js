// Speed limits: every road has a posted limit in km/h (its traffic speed rounded to 10), and the police pull you over
// when you pass a patrol more than POLICE_MARGIN_KMH over it (src/wanted/police.js). Round signs (white, red ring)
// stand on the right-hand side at the start of every road, just past the junction, facing the drivers coming in, and
// again every 400 m.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BATCH_CHUNK } from './batcher.js';

export const POLICE_MARGIN_KMH = 20;
export function speedLimitKmh(edge) { return Math.max(20, Math.round((edge.speed || 13) * 3.6 / 10) * 10); }
export const policeLimitKmh = edge => speedLimitKmh(edge) + POLICE_MARGIN_KMH;
const signed = e => e.kind !== 'track' && e.kind !== 'runway';
// The road whose limit applies to a vehicle: the one it is on, kept through junctions until the vehicle has really left
// it (so the limit does not flicker to the crossing road). The HUD sign and the police traffic stop both use this.
export function limitEdgeFor(roads, v) {
  const cur = v._limitEdge;
  if (cur && roads.nearestEdge(v.pos.x, v.pos.z, cur.halfW + 2.5, x => x === cur)) return cur;
  const n = roads.nearestEdge(v.pos.x, v.pos.z, 14, signed);
  return (v._limitEdge = n ? n.edge : null);
}

function signTexture(n) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#c8102e'; x.beginPath(); x.arc(128, 128, 126, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#ffffff'; x.beginPath(); x.arc(128, 128, 98, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#111111'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = `bold ${n >= 100 ? 92 : 116}px Arial, Helvetica, sans-serif`; x.fillText(String(n), 128, 136);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export function buildSpeedSigns(world, scene) {
  const roads = world.roads, spots = [];
  for (const e of roads.edges) {
    if (e.kind === 'track' || e.kind === 'runway' || e.elevated || e.len < 70) continue;
    const n = speedLimitKmh(e), off = (e.halfW || 4) + 0.9;
    // just past the junction at each end (facing the traffic that turns in), then a repeat every 400 m along the road
    const at = [[12, off], [e.len - 12, -off]];
    for (let d = 400; d < e.len - 200; d += 400) at.push([d, off], [e.len - d, -off]);
    for (const [s, lat] of at) {
      const p = roads.pointOnEdge(e, s, lat);
      if (world.waterLevel() > p.y - 0.2) continue;
      const face = lat > 0 ? Math.atan2(-p.dx, -p.dz) : Math.atan2(p.dx, p.dz);
      spots.push({ x: p.x, y: p.y, z: p.z, face, n });
    }
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e3 = new THREE.Euler(), pos = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  // post and back plate in one geometry, in the sign's own frame (origin at the middle of the round face)
  const postGeo = new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6).translate(0, -1.35, -0.06);
  const plate = new THREE.CircleGeometry(0.44, 24).rotateY(Math.PI).translate(0, 0, -0.035);
  const standGeo = mergeGeometries([postGeo.toNonIndexed(), plate.toNonIndexed()]), discGeo = new THREE.CircleGeometry(0.44, 24);
  const standMat = new THREE.MeshStandardMaterial({ color: '#959ba1', metalness: 0.65, roughness: 0.45 });
  const faceMat = new Map();
  const faceOf = n => { if (!faceMat.has(n)) { const tex = signTexture(n); faceMat.set(n, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.12 })); } return faceMat.get(n); };
  // grouped by world chunk so the world's distance culling (World.chunkObjs) hides far signs
  const chunks = new Map();
  for (const s of spots) { const k = Math.floor(s.x / BATCH_CHUNK) + ':' + Math.floor(s.z / BATCH_CHUNK); if (!chunks.has(k)) chunks.set(k, []); chunks.get(k).push(s); }
  const meshes = [];
  const add = (im, k) => { im.castShadow = false; im.receiveShadow = true; im.computeBoundingSphere(); im.userData.chunk = k; im.userData.kind = 'speedSign'; scene.add(im); meshes.push(im); };
  for (const [k, list] of chunks) {
    const stand = new THREE.InstancedMesh(standGeo, standMat, list.length);
    list.forEach((s, i) => { e3.set(0, s.face, 0); q.setFromEuler(e3); m4.compose(pos.set(s.x, s.y + 2.55, s.z), q, one); stand.setMatrixAt(i, m4); });
    add(stand, k);
    const byN = new Map(); for (const s of list) { if (!byN.has(s.n)) byN.set(s.n, []); byN.get(s.n).push(s); }
    for (const [n, l2] of byN) {
      const im = new THREE.InstancedMesh(discGeo, faceOf(n), l2.length);
      l2.forEach((s, i) => { e3.set(0, s.face, 0); q.setFromEuler(e3); m4.compose(pos.set(s.x, s.y + 2.55, s.z), q, one); im.setMatrixAt(i, m4); });
      add(im, k);
    }
  }
  return { meshes, spots, count: spots.length, values: [...faceMat.keys()].sort((a, b) => a - b) };
}
