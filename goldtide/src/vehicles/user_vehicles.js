// The developer's Blender vehicles (assets/vehicles, made by tools/export_vehicles_blend.py): a hypercar for every car,
// a police car for every police unit, and a MotoGP bike for every bike. Each vehicle is a THREE.LOD (the detailed
// model near the camera, a light one in traffic), with spinning wheels, the game's shared head, tail and siren lights,
// and the body paint recolored per vehicle so traffic is not one color.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lightMats } from './vehicle_models.js';

const BASE = new URL('../../assets/vehicles/', import.meta.url).href;
const DRACO = new URL('../../vendor/three/examples/jsm/libs/draco/gltf/', import.meta.url).href; // served with the game (three.js r169)
const LOW_AT = 38; // meters to the camera where the light model takes over

// New specs: physics and names for the three models (they replace every car, police car and bike in the catalog).
export const USER_SPECS = [
  { id: 'veh.hypercar', name: 'AMBOOLA Hypercar', maker: 'AMBOOLA', class: 'Hypercar', kind: 'car', model: 'super', userModel: 'hypercar', seats: 4, topSpeed: 92, zeroSixty: 2.5, accel: 13, brake: 13, grip: 1.24, steerDeg: 33, mass: 1350, durability: 50, health: 780, price: 250000, livery: '', siren: false, electric: false, handling: 'Your hypercar from Blender', spawn: 'City', role: 'Every car' },
  // challenge #50's prize: the flagship red-and-black AMBOOLA (the hypercar model, tuned up)
  { id: 'veh.amboola.monarch', name: 'AMBOOLA Monarch', maker: 'AMBOOLA', class: 'Flagship sports car', kind: 'car', model: 'super', userModel: 'hypercar', seats: 2, topSpeed: 100, zeroSixty: 2.2, accel: 14.5, brake: 14, grip: 1.3, steerDeg: 33, mass: 1320, durability: 60, health: 900, price: null, livery: '', siren: false, electric: false, handling: 'The AMBOOLA flagship', spawn: 'Garage', role: 'Reward' },
  { id: 'veh.police', name: 'Police Interceptor', maker: '', class: 'Police car', kind: 'car', model: 'sedan_sport', userModel: 'police', seats: 4, topSpeed: 72, zeroSixty: 4.6, accel: 8.6, brake: 12, grip: 1.12, steerDeg: 34, mass: 1750, durability: 70, health: 960, price: null, livery: '', siren: true, electric: false, handling: 'Your police car from Blender', spawn: 'City', role: 'Wanted' },
  { id: 'veh.motogp', name: 'Axira RX1', maker: 'Axira', class: 'MotoGP bike', kind: 'moto', model: 'sportbike', userModel: 'motogp', seats: 2, topSpeed: 95, zeroSixty: 2.6, accel: 13.5, brake: 11, grip: 1.18, steerDeg: 28, mass: 160, durability: 22, health: 520, price: 32000, livery: '', siren: false, electric: false, handling: 'Your MotoGP bike from Blender', spawn: 'City', role: 'Every bike' },
];
const POLICE_LIVERIES = new Set(['cbpd', 'sheriff', 'trooper', 'port', 'ranger', 'coast']);
// Which of the three a catalog vehicle becomes (boats, helicopters and planes stay as they are).
export function userSpecId(spec) {
  if (!spec || spec.userModel) return spec?.id;
  if (spec.kind === 'moto' || spec.kind === 'bicycle') return 'veh.motogp';
  if (spec.kind === 'car') return POLICE_LIVERIES.has(spec.livery) || spec.id === 'veh.swat.box' ? 'veh.police' : 'veh.hypercar';
  return spec.id;
}

export const MODELS = {};

// Body paint: texels close to the model's own paint color take the vehicle's paint (keeping the baked shading).
function recolorable(mat, key) {
  const m = mat.clone();
  m.userData.paint = { value: new THREE.Color('#ffffff') };
  // a plain function: three.js calls it with `this` = the material being compiled (each clone has its own paint)
  m.onBeforeCompile = function (sh) {
    sh.uniforms.uPaint = this.userData.paint;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uPaint;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          vec3 c = diffuseColor.rgb;
          float dom = ${key === 'green' ? 'c.g - max(c.r, c.b)' : 'c.r - max(c.g, c.b) * 1.1'};
          float k = smoothstep(0.03, 0.12, dom);
          float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
          vec3 painted = uPaint * clamp(lum / ${key === 'green' ? '0.30' : '0.33'}, 0.0, 1.6);
          diffuseColor.rgb = mix(c, painted, k);
        }`);
  };
  m.customProgramCacheKey = () => 'gt-paint-' + key;
  return m;
}

function prepare(scene, name) {
  const LM = lightMats();
  const glass = new THREE.MeshStandardMaterial({ color: '#1a2630', roughness: 0.05, metalness: 0.6, transparent: true, opacity: 0.55, envMapIntensity: 1.4 });
  let paintMat = null;
  const swap = m => {
    const n = m.name || '';
    if (/LightBar_Red/.test(n)) return LM.red;
    if (/LightBar_Blue/.test(n)) return LM.blue;
    if (/Taillight|RainLight/.test(n)) return LM.tail;
    if (/Headlight|Projector|Fog|Spotlight|Reverse/.test(n)) return LM.head;
    if (/^Glass|ScreenTint/.test(n)) return glass;
    if (m.transmission) { m.transmission = 0; m.transparent = true; m.opacity = 0.6; }
    if (n === 'CarPaint' && name.startsWith('hypercar')) return paintMat || (paintMat = recolorable(m, 'green'));
    if (/fairing/.test(n) && name.startsWith('motogp')) return paintMat || (paintMat = recolorable(m, 'orange'));
    return m;
  };
  scene.traverse(o => {
    if (!o.isMesh) return;
    o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material);
    o.castShadow = true; o.receiveShadow = false;
  });
  return paintMat;
}

// Fewer draw calls. glTF splits every part into one mesh per material (a hypercar came to 28 meshes, each drawn
// again for shadows). Each part (the body, each wheel) becomes one mesh per kept material (paint, textures, glass,
// the shared lights) plus one 'solid' mesh for every plain material, whose color, metalness and roughness move
// into vertex attributes. The light model also turns its textured trim (not the paint) into solid colors.
let SOLID = null;
function solidMaterial() {
  if (SOLID) return SOLID;
  SOLID = new THREE.MeshStandardMaterial({ name: 'GT_Solid', vertexColors: true, metalness: 1, roughness: 1, side: THREE.DoubleSide });
  SOLID.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 mr;\nvarying vec2 vMR;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMR = mr;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vMR;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * vMR.x;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * vMR.y;');
  };
  SOLID.customProgramCacheKey = () => 'gt-solid';
  SOLID.userData.shared = true; // a wreck darkens a copy, never this one
  return SOLID;
}
const avgCache = new Map();
function averageColor(tex) { // the mean color of a texture (sRGB image) as a linear color
  if (avgCache.has(tex)) return avgCache.get(tex);
  const c = new THREE.Color(1, 1, 1);
  try {
    const cv = document.createElement('canvas'); cv.width = cv.height = 16;
    const ctx = cv.getContext('2d', { willReadFrequently: true }); ctx.drawImage(tex.image, 0, 0, 16, 16);
    const d = ctx.getImageData(0, 0, 16, 16).data; let r = 0, g = 0, b = 0;
    for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
    const n = d.length / 4 * 255; c.setRGB(r / n, g / n, b / n, THREE.SRGBColorSpace);
  } catch { /* keep white */ }
  avgCache.set(tex, c);
  return c;
}
function mergePart(part, low) {
  const LM = Object.values(lightMats()), paintOf = m => !!m.userData.paint;
  part.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(part.matrixWorld).invert(), rel = new THREE.Matrix4();
  const buckets = new Map(); // material (or SOLID) -> geometries in the part's space
  part.traverse(o => {
    if (!o.isMesh) return;
    const m = o.material;
    // far away only the body's own texture stays (the police livery); trim textures become their average color
    const keep = paintOf(m) || LM.includes(m) || m.transparent || (m.map && (!low || /CarPaint|fairing/.test(m.name)));
    const key = keep ? m : 'solid';
    const g = o.geometry.clone();
    rel.multiplyMatrices(inv, o.matrixWorld); g.applyMatrix4(rel);
    if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
    if (key === 'solid') {
      const col = m.color.clone(); if (m.map) col.multiply(averageColor(m.map));
      const n = g.attributes.position.count, ca = new Float32Array(n * 3), ma = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) { ca.set([col.r, col.g, col.b], i * 3); ma.set([m.metalness ?? 0, m.roughness ?? 1], i * 2); }
      g.setAttribute('color', new THREE.BufferAttribute(ca, 3)); g.setAttribute('mr', new THREE.BufferAttribute(ma, 2));
    }
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(g);
  });
  const out = new THREE.Group(); out.name = part.name;
  out.position.copy(part.position); out.quaternion.copy(part.quaternion); out.scale.copy(part.scale);
  for (const [key, geos] of buckets) {
    const names = Object.keys(geos[0].attributes).filter(a => geos.every(g => g.attributes[a]));
    for (const g of geos) for (const a of Object.keys(g.attributes)) if (!names.includes(a)) g.deleteAttribute(a);
    for (const g of geos) { g.morphAttributes = {}; g.clearGroups(); }
    const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    const mat = key === 'solid' ? solidMaterial() : key;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = !(LM.includes(mat) || mat.transparent); mesh.receiveShadow = false;
    out.add(mesh);
  }
  part.parent.add(out); part.parent.remove(part);
  return out;
}

export async function loadUserVehicles() {
  const draco = new DRACOLoader().setDecoderPath(DRACO);
  const loader = new GLTFLoader().setDRACOLoader(draco);
  const names = ['hypercar', 'police', 'motogp'];
  const files = await Promise.all(names.flatMap(n => [loader.loadAsync(BASE + n + '.glb'), loader.loadAsync(BASE + n + '_low.glb')]));
  draco.dispose();
  names.forEach((n, i) => {
    const high = files[i * 2].scene, low = files[i * 2 + 1].scene;
    prepare(high, n); prepare(low, n + '_low');
    for (const [root, isLow] of [[high, false], [low, true]]) for (const part of [...root.children]) mergePart(part, isLow);
    high.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(high), size = box.getSize(new THREE.Vector3());
    const wheels = [];
    // the wheel nodes (a multi-material wheel loads as a group of meshes named Wheel_FL_1, Wheel_FL_2, ...)
    high.traverse(o => {
      if (!/^Wheel_(FL|FR|RL|RR|Front|Rear)$/.test(o.name)) return;
      const wb = new THREE.Box3().setFromObject(o), r = (wb.max.y - wb.min.y) / 2, c = wb.getCenter(new THREE.Vector3());
      wheels.push({ name: o.name, x: c.x, y: c.y, z: c.z, r, front: /^Wheel_(FL|FR|Front)$/.test(o.name) });
    });
    const fz = Math.max(...wheels.filter(w => w.front).map(w => w.z)), rz = Math.min(...wheels.filter(w => !w.front).map(w => w.z));
    MODELS[n] = { high, low, wheels, dims: { len: size.z, wid: size.x, h: size.y, wb: fz - rz, wr: wheels[0]?.r || 0.34, lift: 0, ...SEATS[n] } };
  });
  return MODELS;
}

// Where people sit, measured in the models' cabins (meters from the vehicle's center): seatY = hip height + 0.08
// (the game's seat convention), seatPos = [right, forward, up] of each seat's hips, seatTop = the highest a seated
// head may reach (just under the roof), seatLean = recline. Character.pose leans and, where needed, shrinks a seated
// person so the head stays inside (a hypercar is low). The hypercar seats two in view; story riders past that (an
// escort while the partner rides along, a taxi fare) still board, out of sight (seatsShown).
const SEATS = {
  hypercar: { seatY: 0.41, seatTop: 1.05, seatLean: -0.55, seatsShown: 2, seatPos: [[-0.38, -0.3], [0.38, -0.3]] },
  police: { seatY: 0.6, seatTop: 1.39, seatLean: -0.22, seatPos: [[-0.4, -0.08], [0.4, -0.08], [-0.4, -0.82], [0.4, -0.82]] },
  motogp: { seatY: 0.86, seatPos: [[0, -0.25], [0, -0.72, 0.1]] }, // the second rider sits on the tail
};

// One vehicle's mesh: a LOD with its own paint material and the wheel objects the physics turns.
export function buildUserVehicle(spec, paint) {
  const M = MODELS[spec.userModel];
  const lod = new THREE.LOD();
  const high = M.high.clone(true), low = M.low.clone(true);
  // a private copy of the paint material so this vehicle can have its own color (one color for both levels)
  const own = new Map(), uPaint = { value: new THREE.Color(paint || '#7cc142') };
  for (const root of [high, low]) root.traverse(o => {
    if (!o.isMesh) return;
    const fix = m => { if (!m.userData.paint) return m; if (!own.has(m)) { const c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; c.userData = { paint: uPaint }; own.set(m, c); } return own.get(m); };
    o.material = Array.isArray(o.material) ? o.material.map(fix) : fix(o.material);
  });
  lod.addLevel(high, 0); lod.addLevel(low, LOW_AT);
  const wheels = [];
  for (const w of M.wheels) { const mesh = high.getObjectByName(w.name); if (mesh) wheels.push({ mesh, x: w.x, z: w.z, front: w.front, r: w.r }); }
  return { group: lod, wheels, dims: { ...M.dims }, liv: null, setPaint: own.size ? c => uPaint.value.set(c) : null };
}
