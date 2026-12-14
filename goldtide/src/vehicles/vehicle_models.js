// Procedural vehicle meshes (no files): cars from side profiles extruded across the width, plus bikes, boats,
// airboats, jet skis and helicopters. Dimensions in meters; +z is the front of the vehicle.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { textTexture } from '../world/textures.js';

// Car styles: len, wid, cab: [start, end] fraction of length (from rear), belt / roof height, hood & trunk heights.
const STYLES = {
  compact: { len: 3.9, wid: 1.72, belt: 0.92, roof: 1.48, hood: 0.88, trunk: 0.95, cab: [0.18, 0.66], wb: 2.45, wr: 0.31 },
  compact_open: { len: 3.9, wid: 1.72, belt: 0.92, roof: 0, hood: 0.88, trunk: 0.95, cab: [0.22, 0.62], wb: 2.45, wr: 0.31, open: true },
  hatch: { len: 3.8, wid: 1.7, belt: 0.95, roof: 1.5, hood: 0.9, trunk: 1.25, cab: [0.05, 0.64], wb: 2.4, wr: 0.3 },
  hatch_sport: { len: 4.0, wid: 1.76, belt: 0.88, roof: 1.42, hood: 0.84, trunk: 1.12, cab: [0.06, 0.62], wb: 2.5, wr: 0.32, spoiler: true },
  kei: { len: 3.2, wid: 1.48, belt: 1.0, roof: 1.62, hood: 0.95, trunk: 1.4, cab: [0.04, 0.78], wb: 2.1, wr: 0.27 },
  sedan: { len: 4.7, wid: 1.82, belt: 0.95, roof: 1.46, hood: 0.92, trunk: 0.98, cab: [0.24, 0.64], wb: 2.8, wr: 0.33 },
  sedan_sport: { len: 4.8, wid: 1.86, belt: 0.92, roof: 1.42, hood: 0.88, trunk: 0.96, cab: [0.25, 0.63], wb: 2.85, wr: 0.34 },
  boxy: { len: 4.6, wid: 1.8, belt: 1.0, roof: 1.52, hood: 0.98, trunk: 1.02, cab: [0.24, 0.66], wb: 2.75, wr: 0.32, boxy: true },
  luxury: { len: 5.1, wid: 1.92, belt: 0.98, roof: 1.48, hood: 0.95, trunk: 1.0, cab: [0.25, 0.62], wb: 3.05, wr: 0.36 },
  limo: { len: 7.4, wid: 1.95, belt: 0.98, roof: 1.5, hood: 0.95, trunk: 1.0, cab: [0.16, 0.7], wb: 5.2, wr: 0.36 },
  hearse: { len: 5.8, wid: 1.95, belt: 1.0, roof: 1.6, hood: 0.96, trunk: 1.55, cab: [0.04, 0.66], wb: 3.7, wr: 0.36 },
  coupe: { len: 4.5, wid: 1.8, belt: 0.9, roof: 1.36, hood: 0.86, trunk: 0.94, cab: [0.28, 0.6], wb: 2.65, wr: 0.33 },
  gt: { len: 4.7, wid: 1.9, belt: 0.86, roof: 1.3, hood: 0.84, trunk: 0.9, cab: [0.26, 0.56], wb: 2.8, wr: 0.35 },
  super: { len: 4.6, wid: 2.0, belt: 0.78, roof: 1.13, hood: 0.7, trunk: 0.9, cab: [0.3, 0.6], wb: 2.7, wr: 0.36, spoiler: true, low: true },
  wedge: { len: 4.3, wid: 1.95, belt: 0.74, roof: 1.12, hood: 0.66, trunk: 0.92, cab: [0.32, 0.62], wb: 2.5, wr: 0.34, wedge: true },
  roadster: { len: 4.2, wid: 1.8, belt: 0.86, roof: 0, hood: 0.82, trunk: 0.9, cab: [0.25, 0.55], wb: 2.5, wr: 0.33, open: true },
  sports: { len: 4.5, wid: 1.9, belt: 0.82, roof: 1.24, hood: 0.78, trunk: 0.9, cab: [0.28, 0.58], wb: 2.65, wr: 0.35 },
  muscle: { len: 4.8, wid: 1.9, belt: 0.92, roof: 1.34, hood: 0.92, trunk: 0.94, cab: [0.22, 0.56], wb: 2.8, wr: 0.35, scoop: true },
  tuner: { len: 4.3, wid: 1.82, belt: 0.84, roof: 1.3, hood: 0.8, trunk: 0.92, cab: [0.26, 0.6], wb: 2.6, wr: 0.33, spoiler: true, low: true },
  derby: { len: 4.9, wid: 1.9, belt: 0.98, roof: 1.45, hood: 0.95, trunk: 0.98, cab: [0.25, 0.62], wb: 2.9, wr: 0.34, rusty: true },
  pickup: { len: 5.2, wid: 1.95, belt: 1.1, roof: 1.75, hood: 1.12, trunk: 1.0, cab: [0.36, 0.64], wb: 3.2, wr: 0.38, bed: true },
  pickup_crew: { len: 5.7, wid: 2.0, belt: 1.12, roof: 1.8, hood: 1.14, trunk: 1.0, cab: [0.36, 0.74], wb: 3.6, wr: 0.39, bed: true },
  pickup_old: { len: 5.0, wid: 1.9, belt: 1.05, roof: 1.7, hood: 1.1, trunk: 1.0, cab: [0.4, 0.62], wb: 3.1, wr: 0.37, bed: true, round: true },
  suv: { len: 4.9, wid: 1.95, belt: 1.08, roof: 1.78, hood: 1.05, trunk: 1.62, cab: [0.06, 0.68], wb: 2.95, wr: 0.38 },
  offroad: { len: 4.6, wid: 1.95, belt: 1.12, roof: 1.85, hood: 1.1, trunk: 1.7, cab: [0.06, 0.66], wb: 2.75, wr: 0.42, boxy: true, lift: 0.12 },
  van: { len: 5.3, wid: 2.0, belt: 1.15, roof: 2.15, hood: 1.0, trunk: 2.1, cab: [0.02, 0.8], wb: 3.4, wr: 0.36, van: true },
  van_news: { len: 5.5, wid: 2.0, belt: 1.15, roof: 2.2, hood: 1.0, trunk: 2.15, cab: [0.02, 0.8], wb: 3.5, wr: 0.36, van: true, dish: true },
  van_ice: { len: 5.6, wid: 2.1, belt: 1.15, roof: 2.4, hood: 1.0, trunk: 2.35, cab: [0.02, 0.78], wb: 3.5, wr: 0.36, van: true },
  van_food: { len: 6.2, wid: 2.2, belt: 1.15, roof: 2.6, hood: 1.0, trunk: 2.55, cab: [0.02, 0.8], wb: 3.9, wr: 0.38, van: true },
  ambulance: { len: 6.2, wid: 2.2, belt: 1.2, roof: 2.6, hood: 1.05, trunk: 2.55, cab: [0.02, 0.76], wb: 3.9, wr: 0.38, van: true },
  armored: { len: 6.0, wid: 2.3, belt: 1.3, roof: 2.5, hood: 1.2, trunk: 2.45, cab: [0.02, 0.78], wb: 3.7, wr: 0.45, van: true, boxy: true },
  truck: { len: 6.4, wid: 2.35, belt: 1.4, roof: 2.6, hood: 1.4, trunk: 2.4, cab: [0.56, 0.8], wb: 4.0, wr: 0.48, box: true },
  flatbed: { len: 7.2, wid: 2.4, belt: 1.4, roof: 2.6, hood: 1.4, trunk: 1.1, cab: [0.66, 0.84], wb: 4.6, wr: 0.48, flat: true },
  tow: { len: 6.6, wid: 2.35, belt: 1.4, roof: 2.6, hood: 1.4, trunk: 1.2, cab: [0.56, 0.8], wb: 4.1, wr: 0.48, flat: true, boom: true },
  firetruck: { len: 9.5, wid: 2.5, belt: 1.5, roof: 2.9, hood: 1.5, trunk: 2.7, cab: [0.66, 0.86], wb: 5.6, wr: 0.52, box: true },
  bus: { len: 11.5, wid: 2.55, belt: 1.35, roof: 3.1, hood: 1.3, trunk: 3.05, cab: [0.02, 0.98], wb: 6.8, wr: 0.5, bus: true },
  tram: { len: 8.0, wid: 2.2, belt: 0.9, roof: 2.6, hood: 0.9, trunk: 2.5, cab: [0.05, 0.95], wb: 5, wr: 0.35, bus: true, open: true },
  cart: { len: 2.5, wid: 1.25, belt: 0.75, roof: 1.85, hood: 0.7, trunk: 0.8, cab: [0.2, 0.75], wb: 1.65, wr: 0.22, cart: true },
  forklift: { len: 2.6, wid: 1.2, belt: 1.0, roof: 2.1, hood: 1.0, trunk: 1.1, cab: [0.1, 0.6], wb: 1.6, wr: 0.3, cart: true },
  mower: { len: 2.0, wid: 1.1, belt: 0.7, roof: 0, hood: 0.7, trunk: 0.7, cab: [0.2, 0.6], wb: 1.3, wr: 0.22, open: true },
  tractor: { len: 3.6, wid: 1.9, belt: 1.4, roof: 2.6, hood: 1.4, trunk: 1.4, cab: [0.05, 0.4], wb: 2.2, wr: 0.7, cart: true },
  buggy: { len: 3.4, wid: 1.8, belt: 0.8, roof: 1.5, hood: 0.8, trunk: 0.9, cab: [0.2, 0.7], wb: 2.3, wr: 0.42, cart: true, lift: 0.15 },
  train: { len: 18, wid: 2.9, belt: 1.3, roof: 3.6, hood: 1.3, trunk: 3.6, cab: [0.02, 0.98], wb: 12, wr: 0.45, bus: true },
};
export const LIVERIES = {
  cbpd: { paint: '#f4f1ea', paint2: '#1b2a4a', text: 'CBPD', bar: true },
  sheriff: { paint: '#e9e1cf', paint2: '#5a4a2a', text: 'RIDGE SHERIFF', bar: true },
  trooper: { paint: '#2b2f36', paint2: '#c9a227', text: 'STATE TROOPER', bar: true },
  port: { paint: '#f4f1ea', paint2: '#1f6f7a', text: 'PORT POLICE', bar: true },
  ranger: { paint: '#6b7a4a', paint2: '#e9e1cf', text: 'REACH RANGER', bar: true },
  coast: { paint: '#f4f1ea', paint2: '#c2402b', text: 'COASTAL SERVICE', bar: true },
  palladium: { paint: '#4a525a', paint2: '#2b2f36', text: 'PALLADIUM', bar: false },
  taxi: { paint: '#f2c14e', paint2: '#1b1a17', text: 'BAY TAXI', sign: true },
  ambulance: { paint: '#f4f1ea', paint2: '#c0392b', text: 'OUR LADY', bar: true },
  fire: { paint: '#c0392b', paint2: '#f4f1ea', text: 'STATION 12', bar: true },
  sun6: { paint: '#f4f1ea', paint2: '#e8604c', text: 'SUN-6 NEWS' },
  aurelia: { paint: '#1b1a17', paint2: '#c9a227', text: '' },
  transit: { paint: '#1d8a8a', paint2: '#f4efe6', text: 'PALMETTO TRANSIT' },
  school: { paint: '#f2c14e', paint2: '#1b1a17', text: 'COUNTY STUDENT' },
  icecream: { paint: '#f7d9e0', paint2: '#4fc3d0', text: 'CHIME' },
  food: { paint: '#e8a33a', paint2: '#c0392b', text: 'EMPANADAS' },
  meter: { paint: '#f4f1ea', paint2: '#2f5ea8', text: 'ENFORCEMENT' },
  hearse: { paint: '#1b1a17', paint2: '#2a2a2a', text: '' },
};

const MATS = {};
function mat(key, make) { return MATS[key] || (MATS[key] = make()); }
const glassMat = () => mat('glass', () => new THREE.MeshStandardMaterial({ color: '#1d2a33', roughness: 0.08, metalness: 0.6, envMapIntensity: 1.4 }));
const darkMat = () => mat('dark', () => new THREE.MeshStandardMaterial({ color: '#1c1c1c', roughness: 0.75 }));
const chromeMat = () => mat('chrome', () => new THREE.MeshStandardMaterial({ color: '#d8d8d8', roughness: 0.2, metalness: 0.9 }));
const tireMat = () => mat('tire', () => new THREE.MeshStandardMaterial({ color: '#161616', roughness: 0.9 }));
const rimMat = () => mat('rim', () => new THREE.MeshStandardMaterial({ color: '#b8b8b8', roughness: 0.35, metalness: 0.8 }));
export const lightMats = () => mat('lights', () => ({
  head: new THREE.MeshStandardMaterial({ color: '#fff8e6', emissive: '#fff2d0', emissiveIntensity: 0.2 }),
  tail: new THREE.MeshStandardMaterial({ color: '#7a0a0a', emissive: '#ff1a1a', emissiveIntensity: 0.25 }),
  red: new THREE.MeshStandardMaterial({ color: '#550000', emissive: '#ff2020', emissiveIntensity: 0.2 }),
  blue: new THREE.MeshStandardMaterial({ color: '#000055', emissive: '#2060ff', emissiveIntensity: 0.2 }),
  amber: new THREE.MeshStandardMaterial({ color: '#553300', emissive: '#ffaa20', emissiveIntensity: 0.2 }),
}));
const paintMats = new Map();
export function paintMat(color, rusty = false) {
  const k = color + (rusty ? 'r' : '');
  if (!paintMats.has(k)) paintMats.set(k, new THREE.MeshStandardMaterial({ color, roughness: rusty ? 0.85 : 0.32, metalness: rusty ? 0.1 : 0.45, envMapIntensity: 1.1 }));
  return paintMats.get(k);
}

function extrudeProfile(pts, width) {
  const shape = new THREE.Shape(); shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2, steps: 1 });
  g.translate(0, 0, -width / 2);
  g.rotateY(-Math.PI / 2); // profile x (length) -> world z
  g.computeVertexNormals();
  return g;
}
const geoCache = new Map();
function cached(k, f) { if (!geoCache.has(k)) geoCache.set(k, f()); return geoCache.get(k); }

// Builds a THREE.Group for a vehicle spec. Returns { group, wheels: [{mesh, x, z, front}], dims, parts }.
export function buildVehicleMesh(spec, paint, opts = {}) {
  const kind = spec.kind;
  if (kind === 'moto' || kind === 'bicycle') return buildBike(spec, paint);
  if (kind === 'boat') return buildBoat(spec, paint);
  if (kind === 'heli') return buildHeli(spec, paint);
  if (kind === 'plane') return buildPlane(spec, paint);
  return buildCar(spec, paint, opts);
}

function buildCar(spec, paint, opts) {
  const S = STYLES[spec.model] || STYLES.sedan;
  const L = S.len, W = S.wid, liv = LIVERIES[spec.livery];
  const color = liv ? liv.paint : paint;
  const group = new THREE.Group();
  const lift = (S.lift || 0) + 0.05;
  const r = S.wr;
  const body = cached(`body_${spec.model}`, () => {
    const hl = L / 2, b = S.belt, c0 = -hl + S.cab[0] * L, c1 = -hl + S.cab[1] * L;
    const front = S.wedge ? [[hl, 0.38], [hl + 0.05, 0.55], [hl - 0.25, S.hood]] : [[hl, 0.35], [hl + 0.04, 0.62], [hl - 0.12, S.hood - 0.04], [hl - 0.4, S.hood]];
    const pts = [[-hl, 0.35], ...front, [c1 + 0.1, b], [c0 - 0.05, b], [-hl + 0.15, S.trunk], [-hl - 0.03, S.trunk - 0.25], [-hl, 0.5]];
    return extrudeProfile(pts, W - 0.1);
  });
  const paintM = paintMat(color, S.rusty);
  const bm = new THREE.Mesh(body, paintM); bm.position.y = lift; bm.castShadow = true; group.add(bm);
  // cabin: glass box with a paint roof
  if (S.roof && !S.open) {
    const hl = L / 2, c0 = -hl + S.cab[0] * L, c1 = -hl + S.cab[1] * L;
    const cab = cached(`cab_${spec.model}`, () => {
      const slopeF = S.van || S.bus || S.boxy ? 0.15 : (S.roof - S.belt) * 0.9, slopeR = S.van || S.bus || S.boxy || S.bed ? 0.05 : (S.roof - S.belt) * 0.7;
      const pts = [[c0, S.belt - 0.02], [c1, S.belt - 0.02], [c1 - slopeF, S.roof - 0.06], [c0 + slopeR, S.roof - 0.06]];
      return extrudeProfile(pts, W - 0.22);
    });
    const cm = new THREE.Mesh(cab, glassMat()); cm.position.y = lift; group.add(cm);
    const roofLen = (c1 - c0) - ((S.van || S.bus || S.boxy) ? 0.3 : (S.roof - S.belt) * 1.6);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(W - 0.2, 0.07, Math.max(0.6, roofLen)), paintM);
    roof.position.set(0, lift + S.roof - 0.03, (c0 + c1) / 2 + ((S.van || S.bus) ? 0 : -0.05)); roof.castShadow = true; group.add(roof);
    // pillars hint
    for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.06, S.roof - S.belt, 0.1), paintM); p.position.set(sx * (W / 2 - 0.12), lift + (S.roof + S.belt) / 2, c1 - (S.roof - S.belt) * 0.45); group.add(p); }
    if (S.bus) { const stripe = new THREE.Mesh(new THREE.BoxGeometry(W + 0.02, 0.18, L - 0.4), paintMat(liv ? liv.paint2 : '#f4efe6')); stripe.position.y = lift + S.belt - 0.1; group.add(stripe); }
  } else if (S.open) {
    const ws = new THREE.Mesh(new THREE.BoxGeometry(W - 0.3, 0.42, 0.05), glassMat());
    ws.position.set(0, lift + S.belt + 0.2, -L / 2 + S.cab[1] * L); ws.rotation.x = -0.45; group.add(ws);
    const seats = new THREE.Mesh(new THREE.BoxGeometry(W - 0.4, 0.5, 0.5), darkMat()); seats.position.set(0, lift + S.belt - 0.05, -L / 2 + S.cab[0] * L + 0.6); group.add(seats);
  }
  if (S.cart) { // golf cart / tractor canopy posts
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, S.roof - S.belt), chromeMat()); p.position.set(sx * (W / 2 - 0.1), lift + (S.roof + S.belt) / 2, sz * L * 0.3); group.add(p); }
  }
  if (S.bed) {
    const hl = L / 2, c0 = -hl + S.cab[0] * L;
    const bedLen = c0 + hl - 0.1;
    for (const sx of [-1, 1]) { const wall = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, bedLen), paintM); wall.position.set(sx * (W / 2 - 0.08), lift + S.trunk + 0.15, -hl + bedLen / 2 + 0.05); group.add(wall); }
    const tg = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, 0.42, 0.08), paintM); tg.position.set(0, lift + S.trunk + 0.15, -hl + 0.06); group.add(tg);
  }
  if (S.box) { const b = new THREE.Mesh(new THREE.BoxGeometry(W, S.trunk + 0.2, L * 0.55), paintMat(liv ? liv.paint2 === '#f4efe6' ? '#f4efe6' : color : '#e9e6df')); b.position.set(0, lift + (S.trunk + 0.2) / 2 + 0.4, -L / 2 + L * 0.29); b.castShadow = true; group.add(b); }
  if (S.flat) { const b = new THREE.Mesh(new THREE.BoxGeometry(W, 0.18, L * 0.6), paintMat('#5a5a5a')); b.position.set(0, lift + 1.0, -L / 2 + L * 0.31); group.add(b); }
  if (S.boom) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 2.6), paintMat('#c9a227')); b.position.set(0, lift + 1.9, -L / 2 + 0.8); b.rotation.x = 0.6; group.add(b); }
  if (S.spoiler) { const sp = new THREE.Mesh(new THREE.BoxGeometry(W - 0.3, 0.05, 0.3), paintM); sp.position.set(0, lift + S.trunk + 0.25, -L / 2 + 0.25); group.add(sp); }
  if (S.scoop) { const sc = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 0.8), darkMat()); sc.position.set(0, lift + S.hood + 0.04, L / 2 - 1.0); group.add(sc); }
  if (S.dish) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), chromeMat()); d.position.set(0, lift + S.roof + 0.05, -0.5); d.rotation.x = -0.5; group.add(d); }
  // bumpers, lights, grille
  const bump = new THREE.Mesh(new THREE.BoxGeometry(W - 0.05, 0.2, 0.14), darkMat());
  const fb = bump.clone(); fb.position.set(0, lift + 0.42, L / 2 + 0.02); group.add(fb);
  const rb = bump.clone(); rb.position.set(0, lift + 0.42, -L / 2 - 0.02); group.add(rb);
  const LM = lightMats();
  const headY = lift + Math.min(S.hood - 0.15, 0.78);
  for (const sx of [-1, 1]) {
    const hlite = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.06), LM.head); hlite.position.set(sx * (W / 2 - 0.28), headY, L / 2 + 0.03); group.add(hlite);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.06), LM.tail); tl.position.set(sx * (W / 2 - 0.26), lift + Math.min(S.trunk - 0.12, 0.85), -L / 2 - 0.03); group.add(tl);
  }
  // livery: side stripe + doors text, light bar or taxi sign
  if (liv) {
    if (liv.paint2) {
      const sideM = paintMat(liv.paint2);
      for (const sx of [-1, 1]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.32, L * 0.62), sideM); st.position.set(sx * (W / 2 + 0.02), lift + S.belt - 0.3, 0.1); group.add(st); }
      if (liv.text) {
        const tm = new THREE.MeshStandardMaterial({ map: textTexture(liv.text, { w: 512, h: 96, bg: liv.paint2, fg: liv.paint === '#2b2f36' ? '#c9a227' : '#ffffff', font: '800 56px Arial, sans-serif' }), roughness: 0.5 });
        for (const sx of [-1, 1]) { const tx = new THREE.Mesh(new THREE.PlaneGeometry(L * 0.5, 0.26), tm); tx.position.set(sx * (W / 2 + 0.035), lift + S.belt - 0.3, 0.1); tx.rotation.y = sx * Math.PI / 2; group.add(tx); }
      }
    }
    if (liv.bar && S.roof) {
      const bar = new THREE.Group(); bar.position.set(0, lift + S.roof + 0.05, (-L / 2 + S.cab[0] * L + -L / 2 + S.cab[1] * L) / 2);
      const base = new THREE.Mesh(new THREE.BoxGeometry(W * 0.7, 0.1, 0.3), darkMat()); bar.add(base);
      const red = new THREE.Mesh(new THREE.BoxGeometry(W * 0.32, 0.1, 0.26), LM.red); red.position.set(-W * 0.18, 0.08, 0); bar.add(red);
      const blue = new THREE.Mesh(new THREE.BoxGeometry(W * 0.32, 0.1, 0.26), LM.blue); blue.position.set(W * 0.18, 0.08, 0); bar.add(blue);
      group.add(bar);
    }
    if (liv.sign && S.roof) { const sg = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.26, 0.24), new THREE.MeshStandardMaterial({ map: textTexture('TAXI', { w: 256, h: 96, bg: '#1b1a17', fg: '#f2c14e', font: '800 64px Arial' }), emissive: '#f2c14e', emissiveIntensity: 0.3 })); sg.position.set(0, lift + S.roof + 0.15, 0); group.add(sg); }
  }
  // wheels
  const wheels = [];
  const wg = cached(`wheel_${r}`, () => new THREE.CylinderGeometry(r, r, 0.24, 14).rotateZ(Math.PI / 2));
  const rg = cached(`rim_${r}`, () => new THREE.CylinderGeometry(r * 0.62, r * 0.62, 0.25, 8).rotateZ(Math.PI / 2));
  const wx = W / 2 - 0.16, wz = S.wb / 2;
  for (const [x, z, front] of [[-wx, wz, true], [wx, wz, true], [-wx, -wz, false], [wx, -wz, false]]) {
    const w = new THREE.Group(); w.position.set(x, r, z);
    const tire = new THREE.Mesh(wg, tireMat()); tire.castShadow = true; w.add(tire);
    w.add(new THREE.Mesh(rg, rimMat()));
    group.add(w); wheels.push({ mesh: w, x, z, front, r });
  }
  if (spec.model === 'bus' || spec.model === 'firetruck') { // extra rear axle look
    void 0;
  }
  group.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { group, wheels, dims: { len: L, wid: W, h: S.roof || S.belt + 0.3, wb: S.wb, wr: r, seatY: lift + 0.45, lift }, liv };
}

function buildBike(spec, paint) {
  const group = new THREE.Group();
  const bicycle = spec.kind === 'bicycle';
  const scooter = spec.model === 'scooter';
  const L = bicycle ? 1.75 : scooter ? 1.8 : 2.1, r = bicycle ? 0.34 : scooter ? 0.25 : 0.32;
  const pm = paintMat(spec.livery ? LIVERIES[spec.livery].paint : paint);
  const wheels = [];
  for (const [z, front] of [[L / 2 - r, true], [-L / 2 + r, false]]) {
    const w = new THREE.Group(); w.position.set(0, r, z);
    const t = new THREE.Mesh(new THREE.TorusGeometry(r - 0.05, bicycle ? 0.03 : 0.07, 6, 18).rotateY(Math.PI / 2), tireMat()); w.add(t);
    if (!bicycle) w.add(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.55, 0.1, 10).rotateZ(Math.PI / 2), rimMat()));
    group.add(w); wheels.push({ mesh: w, x: 0, z, front, r });
  }
  if (bicycle) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 1.0), pm); frame.position.set(0, 0.62, 0); frame.rotation.x = 0.1; group.add(frame);
    const down = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.6, 0.05), pm); down.position.set(0, 0.55, -0.15); down.rotation.x = 0.3; group.add(down);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.25), darkMat()); seat.position.set(0, 0.9, -0.25); group.add(seat);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.04, 0.04), chromeMat()); bar.position.set(0, 1.0, 0.45); group.add(bar);
  } else if (scooter) {
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.9, 4, 8).rotateX(Math.PI / 2), pm); body.position.set(0, 0.45, -0.15); body.scale.set(1, 0.8, 1); group.add(body);
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.8, 0.12), pm); stem.position.set(0, 0.75, 0.55); stem.rotation.x = -0.25; group.add(stem);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.6), darkMat()); seat.position.set(0, 0.78, -0.3); group.add(seat);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.05), chromeMat()); bar.position.set(0, 1.12, 0.62); group.add(bar);
  } else {
    const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.35, 4, 8).rotateX(Math.PI / 2), pm); tank.position.set(0, 0.85, 0.2); group.add(tank);
    const eng = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.5), darkMat()); eng.position.set(0, 0.5, 0.05); group.add(eng);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.65), darkMat()); seat.position.set(0, 0.9, -0.35); group.add(seat);
    const fork = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.7, 0.06), chromeMat()); fork.position.set(0, 0.72, L / 2 - r - 0.08); fork.rotation.x = -0.35; group.add(fork);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.05, 0.05), chromeMat()); bar.position.set(0, 1.05, 0.62); group.add(bar);
    if (spec.model === 'sportbike') { const fair = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.6, 8).rotateX(Math.PI / 2), pm); fair.position.set(0, 0.9, 0.7); group.add(fair); }
  }
  const LM = lightMats();
  if (!bicycle) { const hl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.05), LM.head); hl.position.set(0, 0.95, L / 2 - 0.05); group.add(hl); }
  group.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { group, wheels, dims: { len: L, wid: 0.7, h: 1.2, wb: L - 2 * r, wr: r, seatY: bicycle ? 0.62 : 0.72, lift: 0 } };
}

function buildBoat(spec, paint) {
  const group = new THREE.Group();
  const m = spec.model;
  const sizes = { skiff: [4.6, 1.7, 0.7], open: [6.5, 2.3, 0.9], center: [8, 2.6, 1.0], work: [11, 3.6, 1.6], crew: [14, 4.2, 1.8], cabin: [10, 3.2, 1.4],
    yacht: [22, 5.6, 2.4], jetski: [3.0, 1.1, 0.55], airboat: [5.0, 2.4, 0.5], gofast: [11, 2.6, 1.0], patrol: [10, 3.0, 1.4], sub: [6, 2, 2] };
  const [L, W, H] = sizes[m] || sizes.skiff;
  const pm = paintMat(spec.livery ? LIVERIES[spec.livery].paint : paint);
  const hull = new THREE.Shape();
  hull.moveTo(-W / 2, H); hull.lineTo(W / 2, H); hull.lineTo(W * 0.38, H * 0.25); hull.lineTo(0, 0); hull.lineTo(-W * 0.38, H * 0.25); hull.closePath();
  const hg = new THREE.ExtrudeGeometry(hull, { depth: L, bevelEnabled: false }).translate(0, 0, -L / 2);
  const pos = hg.attributes.position;
  for (let i = 0; i < pos.count; i++) { const z = pos.getZ(i); if (z > L * 0.2) { const t = (z - L * 0.2) / (L * 0.3); pos.setX(i, pos.getX(i) * Math.max(0.05, 1 - t * 0.95)); pos.setY(i, pos.getY(i) + t * H * 0.25 * (pos.getY(i) / H)); } }
  hg.computeVertexNormals();
  const hm = new THREE.Mesh(hg, pm); hm.position.y = -H * 0.55; group.add(hm);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(W * 0.9, 0.06, L * 0.62), paintMat('#e9e1cf')); deck.position.set(0, H * 0.42, -L * 0.12); group.add(deck);
  if (m === 'airboat') {
    const cage = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.06, 6, 20), chromeMat()); cage.position.set(0, 1.5, -L / 2 + 0.6); group.add(cage);
    const fan = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.16, 0.05), darkMat()); fan.position.set(0, 1.5, -L / 2 + 0.7); fan.name = 'rotor'; group.add(fan);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.0, 0.6), darkMat()); seat.position.set(0, 0.9, -L / 2 + 1.6); group.add(seat);
  } else if (m === 'jetski') {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 1.3), darkMat()); seat.position.set(0, 0.55, -0.2); group.add(seat);
  } else if (['cabin', 'yacht', 'work', 'crew', 'patrol'].includes(m)) {
    const cab = new THREE.Mesh(new THREE.BoxGeometry(W * 0.7, H * 1.1, L * 0.35), paintMat(m === 'yacht' ? '#f4f1ea' : '#e9e6df')); cab.position.set(0, H * 0.42 + H * 0.55, -L * 0.02); group.add(cab);
    const win = new THREE.Mesh(new THREE.BoxGeometry(W * 0.72, H * 0.35, L * 0.2), glassMat()); win.position.set(0, H * 0.42 + H * 0.9, L * 0.07); group.add(win);
    if (m === 'yacht') { const up = new THREE.Mesh(new THREE.BoxGeometry(W * 0.55, H * 0.7, L * 0.22), paintMat('#f4f1ea')); up.position.set(0, H * 2.0, -L * 0.05); group.add(up); }
  } else {
    const console = new THREE.Mesh(new THREE.BoxGeometry(W * 0.4, 0.9, 0.6), paintMat('#e9e6df')); console.position.set(0, H * 0.42 + 0.45, 0); group.add(console);
    const motor = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.8, 0.45), darkMat()); motor.position.set(0, H * 0.3, -L / 2 - 0.15); group.add(motor);
  }
  if (spec.livery && LIVERIES[spec.livery].bar) {
    const LM = lightMats(); const bar = new THREE.Group(); bar.position.set(0, H * 1.9, 0);
    const red = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.15, 0.2), LM.red); red.position.x = -0.3; bar.add(red);
    const blue = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.15, 0.2), LM.blue); blue.position.x = 0.3; bar.add(blue); group.add(bar);
  }
  group.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { group, wheels: [], dims: { len: L, wid: W, h: H * 1.6, wb: L * 0.6, wr: 0, seatY: H * 0.45, lift: 0, draft: H * 0.45 } };
}

function buildHeli(spec, paint) {
  const group = new THREE.Group();
  const big = spec.model === 'heli_heavy';
  const L = big ? 14 : 10, pm = paintMat(spec.livery ? LIVERIES[spec.livery].paint : paint);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(big ? 1.4 : 1.05, big ? 3.6 : 2.2, 6, 12).rotateX(Math.PI / 2), pm); body.position.y = 1.5; group.add(body);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(big ? 1.3 : 1.0, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), glassMat()); glass.position.set(0, 1.6, big ? 2.2 : 1.5); glass.scale.set(1, 0.9, 1.1); group.add(glass);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.35, L * 0.48), pm); tail.position.set(0, 1.8, -L * 0.38); group.add(tail);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.2, 0.7), pm); fin.position.set(0, 2.3, -L * 0.6); group.add(fin);
  for (const sx of [-1, 1]) { const skid = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 3.2), chromeMat()); skid.position.set(sx * 0.9, 0.05, 0.2); group.add(skid); }
  const rotor = new THREE.Group(); rotor.position.set(0, 2.85, 0.2); rotor.name = 'rotor';
  for (let i = 0; i < (big ? 4 : 3); i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, big ? 7.5 : 5.5), darkMat()); b.rotation.y = (i / (big ? 4 : 3)) * Math.PI; b.position.z = 0; rotor.add(b); }
  group.add(rotor);
  const trotor = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.1, 0.14), darkMat()); trotor.position.set(0.2, 2.3, -L * 0.62); trotor.name = 'tailrotor'; group.add(trotor);
  group.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { group, wheels: [], dims: { len: L * 0.6, wid: 2.4, h: 2.9, wb: 3, wr: 0, seatY: 1.0, lift: 0 }, rotor, trotor };
}

function buildPlane(spec, paint) {
  const group = new THREE.Group();
  const pm = paintMat(paint);
  const jet = spec.model === 'jet', bip = spec.model === 'biplane';
  const L = jet ? 14 : 8, span = jet ? 13 : 10;
  if (jet) return buildJet(group, pm, L, span);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(jet ? 1.0 : 0.7, L * 0.7, 6, 10).rotateX(Math.PI / 2), pm); body.position.y = 1.4; group.add(body);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(span, 0.12, 1.6), pm); wing.position.set(0, bip ? 0.9 : 1.2, 0.4); group.add(wing);
  if (bip) { const w2 = wing.clone(); w2.position.y = 2.3; group.add(w2); }
  const tail = new THREE.Mesh(new THREE.BoxGeometry(span * 0.35, 0.08, 0.8), pm); tail.position.set(0, 1.6, -L * 0.45); group.add(tail);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.4, 1.0), pm); fin.position.set(0, 2.2, -L * 0.45); group.add(fin);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 8), glassMat()); glass.position.set(0, 1.9, L * 0.15); glass.scale.set(1, 0.7, 1.6); group.add(glass);
  if (!jet) { const prop = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.12, 0.05), darkMat()); prop.position.set(0, 1.4, L * 0.5 + 0.1); prop.name = 'rotor'; group.add(prop); }
  const wheels = [];
  for (const [x, z] of [[-1.2, 0.8], [1.2, 0.8], [0, -L * 0.4]]) { const w = new THREE.Group(); w.position.set(x, 0.3, z); w.add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.15, 10).rotateZ(Math.PI / 2), tireMat())); group.add(w); wheels.push({ mesh: w, x, z, front: false, r: 0.3 }); }
  group.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { group, wheels, dims: { len: L, wid: span, h: 2.6, wb: 3, wr: 0.3, seatY: 1.2, lift: 0, seatsShown: 0 } }; // the crew sit inside, out of sight
}

// A business jet: long fuselage with a nose cone and a cockpit window band, swept wings with winglets, a T-tail and
// two engines on the rear fuselage. Same size and wheel layout as before, so its flight and collisions are unchanged.
function buildJet(group, pm, L, span) {
  const dark = darkMat(), glass = glassMat(), add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); group.add(o); return o; };
  add(new THREE.CylinderGeometry(1.0, 1.0, L * 0.62, 14).rotateX(Math.PI / 2), pm, 0, 1.5, 0.3);
  add(new THREE.ConeGeometry(1.0, 2.6, 14).rotateX(Math.PI / 2), pm, 0, 1.5, 0.3 + L * 0.31 + 1.3);
  add(new THREE.ConeGeometry(1.0, 3.2, 14).rotateX(-Math.PI / 2), pm, 0, 1.6, 0.3 - L * 0.31 - 1.6).scale.set(0.8, 0.75, 1);
  add(new THREE.SphereGeometry(0.75, 12, 8), glass, 0, 1.95, L * 0.36).scale.set(1.05, 0.5, 1.2);
  for (let i = 0; i < 6; i++) for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.05, 0.3, 0.42), glass, sx * 0.99, 1.75, 2.6 - i * 0.9);
  for (const sx of [-1, 1]) {
    const w = add(new THREE.BoxGeometry(span / 2, 0.14, 2.2), pm, sx * span / 4, 1.0, -0.2, 0, sx * 0.32, sx * 0.05); w.scale.z = 1;
    add(new THREE.BoxGeometry(0.1, 1.0, 0.9), pm, sx * span * 0.48, 1.5, -1.6, 0, 0, sx * -0.2);
    add(new THREE.CylinderGeometry(0.45, 0.4, 2.6, 12).rotateX(Math.PI / 2), pm, sx * 1.55, 1.9, -L * 0.27);
    add(new THREE.CylinderGeometry(0.36, 0.36, 0.1, 12).rotateX(Math.PI / 2), dark, sx * 1.55, 1.9, -L * 0.27 + 1.31);
    add(new THREE.BoxGeometry(0.6, 0.12, 0.6), pm, sx * 1.05, 1.9, -L * 0.27);
  }
  add(new THREE.BoxGeometry(0.12, 2.4, 1.6), pm, 0, 2.8, -L * 0.42, -0.35);
  add(new THREE.BoxGeometry(4.4, 0.1, 1.0), pm, 0, 3.95, -L * 0.48 - 0.35);
  const wheels = [];
  for (const [x, z] of [[-1.2, 0.8], [1.2, 0.8], [0, L * 0.35]]) { const w = new THREE.Group(); w.position.set(x, 0.3, z); w.add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.15, 10).rotateZ(Math.PI / 2), tireMat())); add(new THREE.CylinderGeometry(0.06, 0.06, 0.8, 6), dark, x, 0.75, z); group.add(w); wheels.push({ mesh: w, x, z, front: false, r: 0.3 }); }
  group.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { group, wheels, dims: { len: L, wid: span, h: 2.6, wb: 3, wr: 0.3, seatY: 1.2, lift: 0, seatsShown: 0 } }; // the crew sit inside, out of sight
}

export const PAINTS = ['#c0392b', '#2c3e50', '#ecf0f1', '#1b1a17', '#7f8c8d', '#2980b9', '#16a085', '#f39c12', '#8e44ad', '#d35400', '#bdc3c7', '#27ae60', '#e8e1cf', '#5d6d7e', '#a93226', '#1f618d', '#f7dc6f', '#922b21', '#ffffff', '#34495e'];
