// Instanced props per 512 m chunk: lamps, signals, trees, benches, containers... One InstancedMesh per (prop part, chunk)
// so distant chunks are culled. Each prop type is a list of parts (geometry + material + local transform).
import * as THREE from 'three';
import { BATCH_CHUNK } from './batcher.js';
import { frondTexture, leafClusterTexture } from './textures.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _e = new THREE.Euler();

function std(color, opts = {}) { return new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...opts }); }
function translated(g, x, y, z) { g.translate(x, y, z); return g; }

export function makePropLibrary(mats) {
  const L = {};
  const metal = std('#6d7278', { roughness: 0.55, metalness: 0.5 });
  const darkMetal = std('#2f3236', { roughness: 0.5, metalness: 0.4 });
  const lampGlass = new THREE.MeshStandardMaterial({ color: '#fff4d6', emissive: '#ffc070', emissiveIntensity: 0, roughness: 0.3 });
  mats.lampGlass = lampGlass;
  L.lamp = [
    { geo: translated(new THREE.CylinderGeometry(0.09, 0.13, 7.2, 6), 0, 3.6, 0), mat: metal },
    { geo: translated(new THREE.BoxGeometry(0.12, 0.12, 2.2), 0, 7.1, 1.0), mat: metal },
    { geo: translated(new THREE.BoxGeometry(0.42, 0.16, 0.7), 0, 7.0, 2.0), mat: lampGlass },
  ];
  L.lamp_deco = [
    { geo: translated(new THREE.CylinderGeometry(0.07, 0.12, 4.2, 6), 0, 2.1, 0), mat: darkMetal },
    { geo: translated(new THREE.SphereGeometry(0.32, 10, 8), 0, 4.45, 0), mat: lampGlass },
  ];
  // Traffic signal: pole, arm, head. Head lights are colored per instance by the road system.
  const signalLight = new THREE.MeshStandardMaterial({ color: '#111', emissive: '#ffffff', emissiveIntensity: 1.4, roughness: 0.4 });
  mats.signalLight = signalLight;
  L.signal = [
    { geo: translated(new THREE.CylinderGeometry(0.1, 0.12, 5.6, 6), 0, 2.8, 0), mat: darkMetal },
    { geo: translated(new THREE.BoxGeometry(0.12, 0.12, 4.2), 0, 5.5, 2.0), mat: darkMetal },
    { geo: translated(new THREE.BoxGeometry(0.4, 1.1, 0.35), 0, 4.95, 3.6), mat: std('#22252a') },
  ];
  L.signal_lamp = [{ geo: translated(new THREE.BoxGeometry(0.26, 0.26, 0.06), 0, 0, 0), mat: signalLight }];
  // Palms: a curved trunk and crossed frond planes.
  const frondMat = new THREE.MeshStandardMaterial({ map: frondTexture(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.8, color: '#e8ffd8' });
  const trunkMat = std('#8a7356');
  const palmFronds = () => {
    const gs = [];
    for (let i = 0; i < 9; i++) {
      const g = new THREE.PlaneGeometry(4.2, 1.05, 4, 1);
      const pos = g.attributes.position;
      for (let k = 0; k < pos.count; k++) { const x = pos.getX(k) + 2.1; pos.setX(k, x); pos.setY(k, pos.getY(k) - x * x * 0.07); }
      g.rotateX(-Math.PI / 2 + 0.25);
      g.rotateY((i / 9) * Math.PI * 2);
      gs.push(g);
    }
    return mergeGeometries(gs);
  };
  const trunk = (h, r0, r1, bend) => {
    const g = new THREE.CylinderGeometry(r1, r0, h, 6, 6);
    const pos = g.attributes.position;
    for (let k = 0; k < pos.count; k++) { const y = pos.getY(k) + h / 2; pos.setY(k, y); pos.setX(k, pos.getX(k) + bend * (y / h) * (y / h)); }
    g.computeVertexNormals(); return g;
  };
  L.palm = [{ geo: trunk(8.5, 0.22, 0.16, 1.0), mat: trunkMat }, { geo: translated(palmFronds(), 1.0, 8.5, 0), mat: frondMat }];
  L.royal_palm = [{ geo: trunk(13, 0.3, 0.24, 0.2), mat: std('#b8b4a6') }, { geo: translated(palmFronds().scale(1.15, 1.15, 1.15), 0.2, 13, 0), mat: frondMat }];
  const leafMatOak = new THREE.MeshStandardMaterial({ map: leafClusterTexture('oak'), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 });
  const leafMatPine = new THREE.MeshStandardMaterial({ map: leafClusterTexture('pine'), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 });
  const leafMatMangrove = new THREE.MeshStandardMaterial({ map: leafClusterTexture('mangrove'), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 });
  const cluster = (r, n, yc, spread) => {
    const gs = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, g = new THREE.PlaneGeometry(r * 2, r * 2);
      g.rotateY(a * 1.7); g.rotateX(0.3 * Math.sin(a * 3));
      g.translate(Math.cos(a) * spread, yc + Math.sin(a * 2) * r * 0.3, Math.sin(a) * spread);
      gs.push(g);
    }
    return mergeGeometries(gs);
  };
  L.oak = [{ geo: trunk(4.5, 0.38, 0.25, 0.3), mat: std('#5e4b3a') }, { geo: cluster(3.4, 9, 5.6, 2.2), mat: leafMatOak }];
  L.pine = [{ geo: trunk(12, 0.24, 0.12, 0.1), mat: std('#6a4f3a') }, { geo: cluster(2.0, 7, 11.2, 0.9), mat: leafMatPine }, { geo: cluster(1.6, 5, 9.4, 1.0), mat: leafMatPine }];
  L.mangrove = [{ geo: translated(new THREE.ConeGeometry(1.2, 1.6, 6, 1, true), 0, 0.8, 0), mat: std('#4f3f30') }, { geo: cluster(2.6, 7, 2.6, 1.6), mat: leafMatMangrove }];
  L.shrub = [{ geo: cluster(1.0, 5, 0.7, 0.5), mat: leafMatOak }];
  L.bench = [
    { geo: translated(new THREE.BoxGeometry(1.8, 0.08, 0.5), 0, 0.45, 0), mat: std('#7a5a3c') },
    { geo: translated(new THREE.BoxGeometry(1.8, 0.45, 0.06), 0, 0.72, -0.24), mat: std('#7a5a3c') },
    { geo: translated(new THREE.BoxGeometry(1.7, 0.42, 0.42), 0, 0.21, 0), mat: darkMetal },
  ];
  L.trash = [{ geo: translated(new THREE.CylinderGeometry(0.3, 0.27, 0.95, 8), 0, 0.475, 0), mat: std('#2f5a3a') }];
  L.hydrant = [{ geo: translated(new THREE.CylinderGeometry(0.14, 0.17, 0.75, 8), 0, 0.375, 0), mat: std('#c9a22a') }];
  L.bollard = [{ geo: translated(new THREE.CylinderGeometry(0.12, 0.12, 0.9, 6), 0, 0.45, 0), mat: std('#e0dcd2') }];
  L.container = [{ geo: translated(new THREE.BoxGeometry(12.2, 2.6, 2.44), 0, 1.3, 0), mat: std('#ffffff', { roughness: 0.7 }), colored: true }];
  L.tank = [{ geo: translated(new THREE.CylinderGeometry(7, 7, 10, 18), 0, 5, 0), mat: std('#d8d6cc', { roughness: 0.5, metalness: 0.3 }) }];
  L.tank_small = [{ geo: translated(new THREE.CylinderGeometry(2.6, 2.6, 7, 12), 0, 3.5, 0), mat: std('#bfc3c0', { roughness: 0.5, metalness: 0.3 }) }];
  L.tires = [{ geo: translated(new THREE.TorusGeometry(0.42, 0.17, 6, 10).rotateX(Math.PI / 2).scale(1, 1.6, 1), 0, 0.25, 0), mat: std('#1c1c1c') }];
  L.barrel = [{ geo: translated(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 10), 0, 0.45, 0), mat: std('#2d5f8f', { roughness: 0.6 }), colored: true }];
  L.ac = [{ geo: translated(new THREE.BoxGeometry(1.6, 1.0, 1.2), 0, 0.5, 0), mat: std('#c9cbc6', { roughness: 0.6, metalness: 0.2 }) }];
  L.watertank = [
    { geo: translated(new THREE.CylinderGeometry(1.6, 1.6, 2.6, 10), 0, 3.4, 0), mat: std('#7a5a40') },
    { geo: translated(new THREE.ConeGeometry(1.7, 0.9, 10), 0, 5.15, 0), mat: std('#5a4636') },
    { geo: translated(new THREE.BoxGeometry(2.2, 2.1, 2.2), 0, 1.05, 0), mat: darkMetal },
  ];
  L.umbrella = [
    { geo: translated(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 5), 0, 1.2, 0), mat: std('#ddd') },
    { geo: translated(new THREE.ConeGeometry(1.5, 0.5, 8), 0, 2.4, 0), mat: std('#ffffff'), colored: true },
  ];
  L.fence_post = [{ geo: translated(new THREE.BoxGeometry(0.12, 1.3, 0.12), 0, 0.65, 0), mat: std('#8a7a62') }];
  L.cone = [{ geo: translated(new THREE.ConeGeometry(0.2, 0.7, 8), 0, 0.35, 0), mat: std('#ff6a1f') }];
  L.boat_moored = [{ geo: translated(new THREE.BoxGeometry(2.4, 1.2, 7), 0, 0.3, 0), mat: std('#f4f1ea'), colored: true }];
  return L;
}

// Collect instances per prop type and chunk, then build InstancedMeshes.
export class PropSet {
  constructor(lib) { this.lib = lib; this.items = new Map(); this.meshes = []; }
  add(type, x, y, z, rotY = 0, scale = 1, color = null, tiltX = 0) {
    const ck = Math.floor(x / BATCH_CHUNK) + ':' + Math.floor(z / BATCH_CHUNK);
    let m = this.items.get(type); if (!m) this.items.set(type, (m = new Map()));
    let arr = m.get(ck); if (!arr) m.set(ck, (arr = []));
    arr.push([x, y, z, rotY, scale, color, tiltX]);
    return arr.length - 1;
  }
  build(parent, { castShadow = true } = {}) {
    const byType = {};
    for (const [type, chunks] of this.items) {
      const parts = this.lib[type]; if (!parts) { console.warn('[props] unknown', type); continue; }
      for (const [ck, arr] of chunks) {
        const group = [];
        for (const part of parts) {
          const im = new THREE.InstancedMesh(part.geo, part.mat, arr.length);
          arr.forEach(([x, y, z, r, s, col, tilt], i) => {
            _e.set(tilt, r, 0); _q.setFromEuler(_e); _s.set(s, s, s); _p.set(x, y, z);
            _m.compose(_p, _q, _s); im.setMatrixAt(i, _m);
            if (part.colored) im.setColorAt(i, col || new THREE.Color('#ffffff'));
          });
          im.instanceMatrix.needsUpdate = true;
          if (im.instanceColor) im.instanceColor.needsUpdate = true;
          im.computeBoundingSphere();
          im.castShadow = castShadow && !part.noShadow; im.receiveShadow = true;
          im.userData.chunk = ck; im.userData.type = type;
          parent.add(im); group.push(im); this.meshes.push(im);
        }
        (byType[type] = byType[type] || []).push({ ck, meshes: group, items: arr });
      }
    }
    this.items.clear();
    return byType;
  }
}
