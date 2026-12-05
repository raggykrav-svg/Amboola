// Dubai from the Blender city (assets/dubai, made by tools/export_dubai_blend.py and tools/import_dubai.py):
// the buildings, landmarks and metro as one Draco-compressed model in 1 km chunks, collision boxes per building,
// instanced palms, street doors for jobs and pedestrians, lit windows at night, and the named sights.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GROUND_Y, DUBAI_LANDMARKS } from '../../data/world/layout.js';

const BASE = new URL('../../assets/dubai/', import.meta.url).href;
const DRACO = new URL('../../vendor/three/examples/jsm/libs/draco/gltf/', import.meta.url).href; // served with the game (three.js r169)
const TALL = 150; // chunks with towers this tall stay drawn at any distance (the skyline)

// The Blender materials were texture-driven; the textures are not shipped, so each material gets a look by name:
// color, metalness, roughness, and whether its walls show a window grid (dark panes by day, lit at night).
const LOOKS = {
  Facade_Glass: ['#7f97ab', 0.7, 0.14, 'glass'], Glass_Blue: ['#46739a', 0.65, 0.12, 'glass'], Glass_DarkBlue: ['#22374c', 0.65, 0.1, 'glass'],
  Glass_Gold: ['#b28f52', 0.8, 0.18, 'glass'], Glass_Green: ['#3f6d65', 0.6, 0.12, 'glass'], Glass_Silver: ['#9eacb8', 0.7, 0.14, 'glass'],
  Dark_Glass: ['#1c2834', 0.6, 0.1, 'glass'], Louvre_Steel: ['#b3b7bc', 0.8, 0.35], Brushed_Steel: ['#a9aeb4', 0.85, 0.32], Steel_Brushed: ['#a9aeb4', 0.85, 0.32],
  Calligraphy_Silver: ['#c8ccd2', 0.9, 0.28], Gold_Frame: ['#caa24c', 0.9, 0.3], Sail_Fabric: ['#f3f1ec', 0, 0.55],
  Concrete_White: ['#e4dfd6', 0, 0.8, 'wall'], Concrete_Grey: ['#a19e98', 0, 0.85, 'wall'], Concrete_Podium: ['#bcb3a4', 0, 0.85, 'wall'],
  Stone_Beige: ['#d9c9a7', 0, 0.85, 'wall'], Stone_Sand: ['#cdb48a', 0, 0.88, 'wall'], Roof_Concrete: ['#8f8b85', 0, 0.9], Terrace_Roof: ['#9a958c', 0, 0.9],
  Metro_Concrete: ['#d0cbc3', 0, 0.8], Metro_Train: ['#dfe3e8', 0.4, 0.35], Plaza_Paving: ['#cbbfa9', 0, 0.9], Sidewalk_Paving: ['#bdb6a8', 0, 0.9],
  Lawn: ['#5d8a3f', 0, 0.95], Lawn_Grass: ['#5d8a3f', 0, 0.95], Palm_Leaf: ['#4f7f3a', 0, 0.8], Palm_Trunk: ['#8a6f4e', 0, 0.9],
  Beach_Sand: ['#e6d3a3', 0, 0.95], Desert_Sand: ['#dcc08c', 0, 0.95], Asphalt: ['#3a3a3c', 0, 0.9],
};
const NIGHT = { value: 0 };
// x, z, yMin, yMax: the city is not drawn between yMin and yMax within 45 m of (x, z). Used while you stand on one of
// the Burj Khalifa's upper floors (src/world/interiors.js), so its glass looks out over the city. Off when yMin > yMax.
export const CUT = { value: new THREE.Vector4(0, 0, 1, 0) };
function cutter(mat) {
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey;
  mat.onBeforeCompile = (sh, r) => {
    prev.call(mat, sh, r);
    sh.uniforms.uCut = CUT;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCutPos;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvCutPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uCut; varying vec3 vCutPos;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vCutPos.y > uCut.z && vCutPos.y < uCut.w && distance(vCutPos.xz, uCut.xy) < 45.0) discard;');
  };
  const k0 = key.call(mat);
  mat.customProgramCacheKey = () => k0 + '|cut';
}
function windows(mat, kind) {
  const glass = kind === 'glass';
  mat.onBeforeCompile = sh => {
    sh.uniforms.uNight = NIGHT;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGtPos; varying float vGtUp;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvGtPos = (modelMatrix * vec4(transformed, 1.0)).xyz; vGtUp = abs(normalize((modelMatrix * vec4(objectNormal, 0.0)).xyz).y);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uNight; varying vec3 vGtPos; varying float vGtUp;
      float gtHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float gtWin(out vec2 cell) {
        float a = (vGtPos.x + vGtPos.z) / ${glass ? '2.2' : '3.2'}, b = (vGtPos.y - 2.3) / 3.6;
        cell = vec2(floor(a), floor(b)); vec2 f = vec2(fract(a), fract(b));
        return step(vGtUp, 0.5) * step(0.6, b) * step(${glass ? '0.06' : '0.22'}, f.x) * step(f.x, ${glass ? '0.94' : '0.78'}) * step(${glass ? '0.12' : '0.28'}, f.y) * step(f.y, 0.82);
      }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec2 c; float w = gtWin(c); diffuseColor.rgb = mix(diffuseColor.rgb, ${glass ? 'diffuseColor.rgb * 0.55' : 'vec3(0.13, 0.16, 0.2)'}, w * ${glass ? '0.8' : '0.9'}); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (uNight > 0.01) {
          vec2 c; float w = gtWin(c);
          float on = step(0.52, gtHash(c + floor(vGtPos.xz / 37.0) * 13.0)), lvl = 0.45 + 0.55 * gtHash(c * 1.7 + 3.1);
          totalEmissiveRadiance += uNight * w * on * lvl * vec3(1.0, 0.8, 0.55) * 1.6;
        }`);
  };
  mat.customProgramCacheKey = () => 'gt-windows-' + kind;
}

export class DubaiCity {
  constructor(world) {
    this.w = world; this.doors = []; this.buildings = []; this.mats = {}; this.meshes = [];
  }
  async load() {
    const get = f => fetch(BASE + f).then(r => { if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); });
    const draco = new DRACOLoader().setDecoderPath(DRACO);
    const loader = new GLTFLoader().setDRACOLoader(draco);
    const [cols, palms, blds, city, props] = await Promise.all([get('colliders.json'), get('palms.json'), get('buildings.json'),
      loader.loadAsync(BASE + 'city.glb'), loader.loadAsync(BASE + 'props.glb')]);
    draco.dispose();
    this.raw = { cols, palms, blds, city: city.scene, props: props.scene };
    this.buildings = blds;
  }
  // ------------------------------------------------------------------ collision
  addColliders() {
    const W = this.w, { stride, tags, data } = this.raw.cols;
    this.boxes = [];
    for (let i = 0; i < data.length; i += stride) {
      const [x, z, hx, hz, ang, y0, y1, ti] = data.slice(i, i + stride), tag = tags[ti];
      if (tag === 'viaduct') continue;
      // tall structures reach the ground; elevated parts (the Frame's bridge, station decks) keep their gap
      const b0 = y0 < 3 ? -2 : y0;
      // a large, low slab (Downtown's plaza round the Burj Khalifa, the strip along Sheikh Zayed Road) is pavement
      // that cars drive onto, not a half-metre wall
      const plaza = tag === 'building' && hx > 80 && hz > 80 && y1 < 1.2;
      const box = W.colliders.addBox(x, z, hx, hz, ang, GROUND_Y + b0, GROUND_Y + y1, tag === 'pier' ? 'pole' : tag, { walkableTop: y1 < 40, plaza });
      if (plaza) (W.plazas || (W.plazas = [])).push(box);
      if (tag === 'building' && hx > 3.5 && hz > 3.5 && y1 > 5) this.boxes.push({ x, z, hx, hz, ang, h: y1 });
    }
    // palms standing on a road surface in the game's (slightly different) road layout are left out
    const R = W.roads;
    for (const [name, list] of Object.entries(this.raw.palms)) {
      this.raw.palms[name] = list.filter(([x, , z]) => { const n = R.nearestEdge(x, z, 30); return !n || n.d > n.edge.halfW + 0.8; });
      for (const [x, , z] of this.raw.palms[name]) W.colliders.addCyl(x, z, 0.4, GROUND_Y - 1, GROUND_Y + 7, 'tree');
    }
  }
  // Street doors: on the face of a building that looks at the nearest road (jobs, taxi fares, pedestrians, cats).
  makeDoors(max = 5000) {
    const roads = this.w.roads, step = Math.max(1, Math.floor(this.boxes.length / max));
    for (let i = 0; i < this.boxes.length; i += step) {
      const b = this.boxes[i];
      const n = roads.nearestEdge(b.x, b.z, 140); if (!n) continue;
      const c = Math.cos(b.ang), s = Math.sin(b.ang), dx = n.x - b.x, dz = n.z - b.z;
      const lx = dx * c + dz * s, lz = -dx * s + dz * c;
      let ox, oz, nx, nz;
      if (Math.abs(lx) / b.hx > Math.abs(lz) / b.hz) { const sg = Math.sign(lx) || 1; ox = sg * (b.hx + 1.2); oz = 0; nx = sg * c; nz = sg * s; }
      else { const sg = Math.sign(lz) || 1; ox = 0; oz = sg * (b.hz + 1.2); nx = -sg * s; nz = sg * c; }
      const x = b.x + ox * c - oz * s, z = b.z + ox * s + oz * c;
      if (this.w.colliders.resolveCircle({ x, y: GROUND_Y, z }, 0.5, 1.7)) continue; // wedged against a neighbor
      this.doors.push({ x, z, y: GROUND_Y, nx, nz, h: b.h, zone: this.w.zones.zoneAt(x, z)?.id || 'rural' });
    }
  }
  // ------------------------------------------------------------------ meshes
  build(scene) {
    const root = this.raw.city;
    root.position.y = GROUND_Y;
    const fixMat = m => {
      if (m.userData.gtFixed) return m;
      m.userData.gtFixed = true;
      if (m.transmission) { m.transmission = 0; m.transparent = false; m.opacity = 1; }
      const n = (m.name || '').replace(/_Night$/, '').replace(/\.\d+$/, '');
      const L = LOOKS[n] || (/Glass/i.test(n) ? LOOKS.Glass_Silver : /Steel|Metal/i.test(n) ? LOOKS.Brushed_Steel : ['#cfc8bc', 0, 0.85, 'wall']);
      m.color.set(L[0]); m.metalness = L[1]; m.roughness = L[2]; m.map = null; m.metalnessMap = null; m.roughnessMap = null; m.normalMap = null;
      if (L[3]) windows(m, L[3]);
      cutter(m);
      if (/Aviation/i.test(n)) { m.emissive = new THREE.Color('#ff2010'); m.emissiveIntensity = 2; }
      m.needsUpdate = true;
      this.mats[m.name || m.uuid] = m;
      return m;
    };
    root.traverse(o => {
      if (!o.isMesh) return;
      o.material = Array.isArray(o.material) ? o.material.map(fixMat) : fixMat(o.material);
      o.castShadow = true; o.receiveShadow = true;
    });
    root.updateMatrixWorld(true);
    // distance culling per chunk for low-rise chunks; skyline chunks stay
    for (const chunk of root.children) {
      const box = new THREE.Box3().setFromObject(chunk), c = box.getCenter(new THREE.Vector3());
      if (box.max.y - GROUND_Y < TALL) { chunk.userData.cx = c.x; chunk.userData.cz = c.z; this.meshes.push(chunk); }
      chunk.matrixAutoUpdate = false; chunk.updateMatrix();
    }
    scene.add(root);
    // palms: one instanced mesh per palm model and material
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
    for (const [name, list] of Object.entries(this.raw.palms)) {
      const src = this.raw.props.getObjectByName(name); if (!src) continue;
      const parts = []; src.traverse(o => { if (o.isMesh) parts.push(o); });
      for (const part of parts) {
        const im = new THREE.InstancedMesh(part.geometry, part.material, list.length);
        list.forEach(([x, y, z, yaw, s, sy], k) => { e.set(0, yaw, 0); q.setFromEuler(e); p.set(x, GROUND_Y + y, z); sc.set(s, sy, s); m4.compose(p, q, sc); im.setMatrixAt(k, m4); });
        im.castShadow = true; im.frustumCulled = true; im.computeBoundingSphere();
        scene.add(im);
      }
    }
    this.w.animated.push({ update: (dt, t, night) => { NIGHT.value = night; } });
    return this.meshes;
  }
  // stand-ins for the procedural Solara builder's steps
  buildZones() {}
  buildCountryside() {}
}

// The named sights of Dubai, for discovery, postcards and the map.
export class DubaiLandmarks {
  constructor(world) {
    this.w = world;
    this.markers = DUBAI_LANDMARKS.map(m => ({ id: m.id, name: m.name, x: m.x, z: m.z, y: world.standAt(m.x, m.z).y,
      district: world.zones.zoneAt(m.x, m.z)?.id, model: m.h > 0 ? 'dubai' : 'marker' }));
  }
  reserveAll() {}
  buildAll() {}
}
