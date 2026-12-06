// Procedural low-poly models: cars, people, boats, planes, tanks, ships, guns.
// The same shapes are generated for Blender in tools/make_assets.py.
import * as THREE from 'three';

const matCache = new Map();

export function mat(color, o = {}) {
  const key = [color, o.rough, o.metal, o.emissive, o.ei, o.opacity, o.transparent, o.flat, o.side].join('|');
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness: o.rough === undefined ? 0.55 : o.rough,
    metalness: o.metal === undefined ? 0.15 : o.metal,
    emissive: new THREE.Color(o.emissive || 0x000000),
    emissiveIntensity: o.ei === undefined ? 1 : o.ei,
    transparent: !!o.transparent,
    opacity: o.opacity === undefined ? 1 : o.opacity,
    flatShading: !!o.flat,
    side: o.side || THREE.FrontSide,
  });
  matCache.set(key, m);
  return m;
}

export function mergeGeoms(list) {
  const geoms = list.map((g) => (g.index ? g.toNonIndexed() : g));
  let total = 0;
  for (const g of geoms) total += g.attributes.position.count;
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2);
  let o = 0;
  for (const g of geoms) {
    pos.set(g.attributes.position.array, o * 3);
    if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}

function box(w, h, d, x, y, z, m, shadow = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow;
  return mesh;
}

const GLASS = () => mat(0x0c1a20, { rough: 0.06, metal: 0.85, opacity: 0.52, transparent: true });
const TIRE = () => mat(0x14161a, { rough: 0.95 });
const RIM = () => mat(0xc2c8ce, { rough: 0.32, metal: 0.9 });

function makeWheel(radius) {
  const g = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.24, 14), TIRE());
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  g.add(tire);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.6, radius * 0.6, 0.26, 8), RIM());
  rim.rotation.z = Math.PI / 2;
  g.add(rim);
  g.userData.spin = tire;
  return g;
}

function extrudeSide(pts, width, m) {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: width, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 1, curveSegments: 1,
  });
  g.translate(0, 0, -width / 2);
  g.rotateY(-Math.PI / 2);
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, m);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

const CAR_SPECS = {
  sedan: { l: 4.5, w: 1.82, top: 0.74, roof: 1.40, cab: 1.54, r: 0.33, paint: 0xc7ced3 },
  hatch: { l: 4.0, w: 1.76, top: 0.78, roof: 1.44, cab: 1.5, r: 0.32, paint: 0x3c7f96 },
  supercar: { l: 4.6, w: 2.0, top: 0.60, roof: 1.06, cab: 1.58, r: 0.34, paint: 0xd8402f, low: true },
  taxi: { l: 4.5, w: 1.82, top: 0.74, roof: 1.40, cab: 1.54, r: 0.33, paint: 0xe9c53b, taxi: true },
  police: { l: 4.6, w: 1.86, top: 0.76, roof: 1.42, cab: 1.56, r: 0.34, paint: 0xf1f3ec, police: true },
  van: { l: 5.3, w: 2.02, top: 1.30, roof: 2.10, cab: 1.9, r: 0.36, paint: 0xe4e6e2 },
  bus: { l: 10.5, w: 2.5, top: 2.20, roof: 3.05, cab: 2.3, r: 0.46, paint: 0x2f6f8f },
};

export function makeCar(kind = 'sedan', paintColor) {
  const spec = CAR_SPECS[kind] || CAR_SPECS.sedan;
  const g = new THREE.Group();
  const paint = mat(paintColor || spec.paint, { rough: 0.3, metal: 0.5 });
  const dark = mat(0x1b1f23, { rough: 0.7 });
  const L = spec.l, W = spec.w, top = spec.top;
  const side = [
    [-0.5 * L, 0.18], [-0.5 * L, top * 0.72], [-0.43 * L, top * 0.96], [-0.2 * L, top],
    [0.06 * L, top], [0.31 * L, top * 0.94], [0.45 * L, top * 0.78], [0.5 * L, top * 0.5],
    [0.5 * L, 0.24], [0.46 * L, 0.15], [-0.46 * L, 0.15],
  ];
  g.add(extrudeSide(side, W, paint));

  const cabPts = [
    [-0.30 * L, top], [-0.24 * L, spec.roof - 0.06], [-0.08 * L, spec.roof], [0.10 * L, spec.roof],
    [0.24 * L, spec.roof - 0.08], [0.32 * L, top],
  ];
  g.add(extrudeSide(cabPts, spec.cab, GLASS()));
  g.add(box(spec.cab * 0.94, 0.05, 0.55 * L, 0, spec.roof + 0.01, -0.03 * L, paint));

  const wheels = [];
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) {
      const wh = makeWheel(spec.r);
      wh.position.set(sx * (W / 2 - 0.02), spec.r, sz * (L * 0.31));
      g.add(wh);
      wheels.push(wh);
    }
  }

  const head = mat(0xfff6d6, { emissive: 0xfff0c0, ei: 1.1 });
  const tail = mat(0x8a1a12, { emissive: 0xff2a14, ei: 0.8 });
  for (const sx of [-1, 1]) {
    g.add(box(0.36, 0.13, 0.05, sx * (W * 0.3), top * 0.72, L / 2 - 0.04, head));
    g.add(box(0.3, 0.12, 0.05, sx * (W * 0.3), top * 0.78, -L / 2 + 0.03, tail));
  }
  g.add(box(W * 0.88, 0.14, 0.1, 0, top * 0.35, L / 2 - 0.02, dark));
  g.add(box(W * 0.84, 0.1, 0.08, 0, top * 0.34, -L / 2 + 0.02, dark));

  if (spec.taxi) {
    g.add(box(0.6, 0.16, 0.24, 0, spec.roof + 0.1, 0, mat(0xf7e08a, { emissive: 0xffc93c, ei: 1.4 })));
  }
  if (spec.police) {
    g.add(box(1.1, 0.12, 0.3, 0, spec.roof + 0.08, 0, dark));
    g.add(box(0.5, 0.1, 0.26, -0.28, spec.roof + 0.15, 0, mat(0x2d6bff, { emissive: 0x2d6bff, ei: 2.2 })));
    g.add(box(0.5, 0.1, 0.26, 0.28, spec.roof + 0.15, 0, mat(0xff2d3a, { emissive: 0xff2d3a, ei: 2.2 })));
    g.add(box(W + 0.02, 0.16, L * 0.55, 0, 0.62, 0, mat(0x2450a8, { rough: 0.4 })));
    g.add(box(0.02, 0.3, 1.4, -W / 2, 0.9, 0.2, mat(0xf7f7f2)));
    g.add(box(0.02, 0.3, 1.4, W / 2, 0.9, 0.2, mat(0xf7f7f2)));
  }
  if (spec.taxi) {
    g.add(box(0.6, 0.16, 0.24, 0, spec.roof + 0.1, 0, mat(0xf7e08a, { emissive: 0xffc93c, ei: 1.4 })));
    g.add(box(W * 0.9, 0.12, L * 0.3, 0, 0.36, 0, dark));
  }
  if (spec.low) {
    g.add(box(1.6, 0.06, 0.4, 0, spec.top + 0.34, -L * 0.47, paint));
    g.add(box(0.06, 0.3, 0.12, -0.6, spec.top + 0.18, -L * 0.45, dark));
    g.add(box(0.06, 0.3, 0.12, 0.6, spec.top + 0.18, -L * 0.45, dark));
  }
  if (kind === 'bus') g.add(box(W * 0.98, 0.9, L * 0.9, 0, 1.75, 0, GLASS()));
  return { group: g, wheels, spec };
}

// ---------------------------------------------------------------- people
const SKINS = [0xe8c2a0, 0xd9a97f, 0xb67c52, 0x8a5a37, 0xf0d2b8, 0xc98f63];
const SHIRTS = [0x2c6f8a, 0xc4552f, 0xf0e6d2, 0x2f7d4f, 0x6a4c93, 0xd9a441, 0x2b3a55, 0xe07a5f];
const PANTS = [0x22282f, 0x37465c, 0x5a4a3a, 0x2f3b32, 0x6b6f76, 0x1b1e24];

// 20 party archetypes from the reference image (mirrored in tools/make_characters.py for Blender).
export const ARCHETYPES = {
  rich_guy:    { skin: 0xf0d2b8, shirt: 0x1a1a1a, pants: 0x1a1a1a, hair: 0x3a2a18, accessory: 'chains' },
  angry_guy:   { skin: 0xb67c52, shirt: 0x1a1a1a, pants: 0x1a1a1a, hair: 0x1a1a1a, accessory: 'hood' },
  party_girl:  { skin: 0xf0d2b8, shirt: 0xc62828, pants: 0xc62828, hair: 0x5a3a20, accessory: 'cup' },
  drunk_guy:   { skin: 0xd9a97f, shirt: 0xf0e6d2, pants: 0x37465c, hair: 0x5a4a3a, accessory: 'bottle' },
  cool_guy:    { skin: 0x8a5a37, shirt: 0x1a1a1a, pants: 0x1a1a1a, hair: 0x0a0a0a, accessory: 'sunglasses' },
  dj:          { skin: 0xd9a97f, shirt: 0x1a1a1a, pants: 0x1a1a1a, hair: 0x2a1c14, accessory: 'headphones' },
  fighter_girl: { skin: 0xf0d2b8, shirt: 0x1a1a1a, pants: 0x1a1a1a, hair: 0x1a1a1a, crop: true },
  crying_girl: { skin: 0xf0d2b8, shirt: 0xf0f0f0, pants: 0xf0f0f0, hair: 0x8a6a40, accessory: 'coverface' },
  funny_guy:   { skin: 0xd9a97f, shirt: 0xf0f0f0, pants: 0x2f3b32, hair: 0x3a2a18, accessory: 'cup' },
  calm_one:    { skin: 0xb67c52, shirt: 0x8a8a8a, pants: 0x37465c, hair: 0x2a1c14 },
  tough_guy:   { skin: 0xd9a97f, shirtless: true, pants: 0x1a1a1a, hair: 0x1a1a1a, accessory: 'tattoo' },
  victim:      { skin: 0xf0d2b8, shirt: 0xf0f0f0, pants: 0x1a1a1a, hair: 0x5a3a20, accessory: 'handsup' },
  sneaky_guy:  { skin: 0xb67c52, shirt: 0x1a1a1a, pants: 0x1a1a1a, hair: 0x1a1a1a, accessory: 'hoodcup' },
  jealous_guy: { skin: 0xd9a97f, shirt: 0x1a1a1a, pants: 0x1a1a1a, hair: 0x2a1c14, accessory: 'point' },
  baddie:      { skin: 0xc98f63, shirt: 0x0a0a0a, pants: 0x0a0a0a, hair: 0x1a1a1a, accessory: 'sunglasses' },
  dancer:      { skin: 0xf0d2b8, shirt: 0xc0c0c8, pants: 0x1a1a2a, hair: 0x8a6a40 },
  street_guy:  { skin: 0x8a5a37, shirt: 0x1a1a1a, pants: 0x1a1a1a, hair: 0x1a1a1a, accessory: 'cap' },
  sleeper:     { skin: 0xd9a97f, shirt: 0x2a2a3a, pants: 0x2a2a3a, hair: 0x2a1c14, accessory: 'cup' },
  gamer:       { skin: 0xf0d2b8, shirt: 0x1a1a1a, pants: 0x1a1a1a, hair: 0x2a1c14, accessory: 'headphones' },
  chiller:     { skin: 0xb67c52, shirt: 0xf0f0f0, pants: 0x37465c, hair: 0x3a2a18, accessory: 'sunglasscup' },
};
export const ARCHETYPE_KEYS = Object.keys(ARCHETYPES);

export function makePerson(look = {}) {
  // resolve archetype
  if (look.archetype && ARCHETYPES[look.archetype]) look = { ...ARCHETYPES[look.archetype], ...look };

  const g = new THREE.Group();
  const skin = mat(look.skin || SKINS[Math.floor(Math.random() * SKINS.length)], { rough: 0.85 });
  const shirtCol = look.shirtless ? null : (look.shirt || SHIRTS[Math.floor(Math.random() * SHIRTS.length)]);
  const shirt = shirtCol ? mat(shirtCol, { rough: 0.9, metal: look.metal ? 0.6 : 0.15 }) : skin;
  const pants = mat(look.pants || PANTS[Math.floor(Math.random() * PANTS.length)], { rough: 0.95 });
  const hair = mat(look.hair || 0x2a1c14, { rough: 1 });
  const shoe = mat(0x181818, { rough: 1 });
  const crop = !!look.crop;

  const torso = box(0.38, crop ? 0.34 : 0.52, 0.24, 0, crop ? 1.07 : 1.16, 0, look.shirtless ? skin : shirt);
  g.add(torso);
  g.add(box(0.13, 0.08, 0.13, 0, 1.40, 0, skin));
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 8), skin);
  head.position.set(0, 1.6, 0);
  head.castShadow = true;
  g.add(head);
  if (look.hairStyle !== 'cap') g.add(box(0.27, 0.09, 0.26, 0, 1.68, -0.01, hair));

  const limbs = {};
  for (const s of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(s * 0.1, 0.9, 0);
    leg.add(box(0.14, 0.82, 0.17, 0, -0.41, 0, pants));
    leg.add(box(0.15, 0.1, 0.26, 0, -0.84, 0.04, shoe));
    g.add(leg);
    limbs[s < 0 ? 'legL' : 'legR'] = leg;

    const arm = new THREE.Group();
    arm.position.set(s * 0.245, crop ? 1.28 : 1.38, 0);
    arm.add(box(0.11, 0.6, 0.13, 0, -0.3, 0, look.shirtless ? skin : shirt));
    arm.add(box(0.09, 0.14, 0.13, 0, -0.64, 0, skin));
    g.add(arm);
    limbs[s < 0 ? 'armL' : 'armR'] = arm;
  }

  // ---- accessories ----
  const acc = look.accessory;
  if (acc === 'chains') {
    const gold = mat(0xffd700, { rough: 0.3, metal: 0.9, emissive: 0x8a7000, ei: 0.4 });
    g.add(box(0.32, 0.03, 0.04, 0, 1.28, 0.08, gold));
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), gold)).position?.set(0, 1.24, 0.12);
  }
  if (acc === 'hood' || acc === 'hoodcup') {
    const hood = mat(look.shirt || 0x1a1a1a, { rough: 0.95 });
    g.add(box(0.42, 0.42, 0.2, 0, 0.02, 1.56, hood));
  }
  if (acc === 'cup' || acc === 'hoodcup' || acc === 'sunglasscup') {
    const redCup = mat(0xd32f2f, { rough: 0.5 });
    const cup = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.1, 8), redCup);
    cup.position.set(0.245, 0.72, 0); g.add(cup);
  }
  if (acc === 'bottle') {
    const bot = mat(0x2d4a2d, { rough: 0.3, metal: 0.2 });
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.16, 8), bot);
    b.position.set(0.245, 0.84, 0); g.add(b);
  }
  if (acc === 'sunglasses' || acc === 'sunglasscup') {
    const sgl = mat(0x0a0a0a, { rough: 0.05, metal: 0.3 });
    g.add(box(0.1, 0.04, 0.06, 0.07, -0.1, 1.6, sgl));
    g.add(box(0.1, 0.04, 0.06, -0.07, -0.1, 1.6, sgl));
    g.add(box(0.04, 0.02, 0.02, 0, -0.1, 1.6, sgl));
  }
  if (acc === 'headphones') {
    const hband = mat(0x1a1a1a, { rough: 0.5 });
    g.add(box(0.3, 0.06, 0.04, 0, -0.02, 1.78, hband));
    g.add(box(0.12, 0.1, 0.14, 0.14, -0.04, 1.6, hband));
    g.add(box(0.12, 0.1, 0.14, -0.14, -0.04, 1.6, hband));
  }
  if (acc === 'cap') {
    const capM = mat(look.shirt || 0x1a1a1a, { rough: 0.8 });
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.1, 10), capM);
    cap.position.set(0, 1.76, 0); g.add(cap);
    g.add(box(0.24, 0.14, 0.03, 0, -0.1, 1.73, capM));
  }
  if (acc === 'tattoo') {
    const ink = mat(0x1a1a2a, { rough: 0.9 });
    g.add(box(0.115, 0.3, 0.135, 0.245, 0.95, 0, ink));
    g.add(box(0.115, 0.3, 0.135, -0.245, 0.95, 0, ink));
  }
  if (acc === 'coverface') {
    g.add(box(0.12, 0.04, 0.1, 0.09, -0.12, 1.58, skin));
    g.add(box(0.12, 0.04, 0.1, -0.09, -0.12, 1.58, skin));
  }
  if (acc === 'handsup') {
    g.add(box(0.1, 0.1, 0.14, 0.2, 0, 1.5, skin));
    g.add(box(0.1, 0.1, 0.14, -0.2, 0, 1.5, skin));
  }
  if (acc === 'point') {
    const pa = box(0.11, 0.13, 0.5, 0.245, 0.3, 1.2, shirt);
    g.add(pa);
    g.add(box(0.09, 0.1, 0.06, 0.245, 0.55, 1.2, skin));
  }

  if (look.cop) {
    torso.material = mat(0x20304f, { rough: 0.9 });
    g.add(box(0.4, 0.14, 0.26, 0, 1.2, 0, mat(0xf2c14e, { emissive: 0x2a2410, ei: 0.4 })));
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.1, 10), mat(0x1d2b45));
    cap.position.set(0, 1.76, 0);
    g.add(cap);
  }
  g.userData.limbs = limbs;
  return { group: g, limbs };
}

// ---------------------------------------------------------------- guns
export function makeGunModel(type = 'pistol') {
  const g = new THREE.Group();
  const body = mat(0x22262b, { rough: 0.45, metal: 0.8 });
  if (type === 'pistol') {
    g.add(box(0.05, 0.1, 0.3, 0, 0, 0.02, body));
    const grip = box(0.05, 0.17, 0.1, 0, -0.14, -0.08, mat(0x24282c));
    grip.rotation.x = 0.22;
    g.add(grip);
  } else if (type === 'rifle') {
    g.add(box(0.06, 0.1, 0.72, 0, 0, 0.06, body));
    g.add(box(0.05, 0.16, 0.12, 0, -0.12, 0.02, mat(0x1a1e22)));
    g.add(box(0.05, 0.12, 0.22, 0, -0.02, -0.42, mat(0x2a2f2f)));
    g.add(box(0.03, 0.03, 0.3, 0, 0.07, 0.28, mat(0x30363a)));
  } else {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.95, 10), mat(0x3d4a3a, { rough: 0.6 }));
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0, 0.1);
    g.add(tube);
    g.add(box(0.08, 0.14, 0.2, 0, -0.1, -0.1, mat(0x22282b)));
  }
  return g;
}

// ---------------------------------------------------------------- boats & ships
function hullGeometry(len, wid, hgt, bowSharp = 0.5) {
  const s = new THREE.Shape();
  const hw = wid / 2;
  s.moveTo(-len / 2, 0);
  s.lineTo(-len * 0.44, hw);
  s.lineTo(len * (0.5 - bowSharp * 0.35), hw);
  s.lineTo(len / 2, 0);
  s.lineTo(len * (0.5 - bowSharp * 0.35), -hw);
  s.lineTo(-len * 0.44, -hw);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: hgt, bevelEnabled: false, curveSegments: 1 });
  g.rotateX(-Math.PI / 2);
  g.rotateY(-Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

export function makeBoat(kind = 'speed') {
  const g = new THREE.Group();
  const white = mat(0xf2f4f2, { rough: 0.25, metal: 0.1 });
  const hullCol = kind === 'rib' ? mat(0xd8542f, { rough: 0.7 }) : white;
  const len = kind === 'yacht' ? 19 : kind === 'rib' ? 5.4 : 6.4;
  const wid = kind === 'yacht' ? 5.2 : 2.4;
  const hgt = kind === 'yacht' ? 2.2 : 1.0;
  const hull = new THREE.Mesh(hullGeometry(len, wid, hgt), white);
  hull.castShadow = true;
  g.add(hull);
  const deck = box(wid * 0.92, 0.08, len * 0.9, 0, hgt, 0, mat(0xcaa87a, { rough: 0.9 }));
  g.add(deck);

  if (kind === 'yacht') {
    g.add(box(wid * 0.8, 1.5, len * 0.45, 0, hgt + 0.8, -len * 0.08, mat(0xf7f7f2)));
    g.add(box(wid * 0.8, 0.55, len * 0.42, 0, hgt + 0.95, 0.02, GLASS()));
    g.add(box(wid * 0.7, 1.1, len * 0.22, 0, hgt + 2.0, -len * 0.16, mat(0xf2f4f2)));
    g.add(box(wid * 0.6, 0.5, len * 0.2, 0, hgt + 2.35, -len * 0.16, GLASS()));
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6), mat(0xd8dcda));
    mast.position.set(0, hgt + 3.6, -len * 0.2);
    g.add(mast);
    g.add(box(1.2, 0.1, 0.3, 0, hgt + 4.6, -len * 0.16, mat(0xf2f4f2)));
    for (let i = 0; i < 4; i++) {
      g.add(box(wid * 0.5, 0.06, 0.5, 0, hgt + 0.5, -len * 0.3 + i * 1.4, mat(0xe8ddc8)));
    }
  } else if (kind === 'rib') {
    const tube = mat(0x1e3b4a, { rough: 0.6 });
    for (const sx of [-1, 1]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, len * 0.82, 10), tube);
      b.rotation.x = Math.PI / 2;
      tube.castShadow = true;
      b.position.set(sx * (wid / 2 - 0.25), hgt * 0.8, -0.1);
      g.add(box(0.4, 0.4, len * 0.8, sx * (wid / 2 - 0.2), hgt * 0.75, 0, mat(0x1e3b4b)));
    }
    g.add(box(wid * 0.55, 0.16, len * 0.5, 0, hgt * 0.7, -0.4, mat(0x9aa3a8)));
    g.add(box(0.9, 0.5, 0.5, 0, hgt * 0.95, 0.1, mat(0x2b2f33)));
    g.add(box(1.0, 0.55, 0.08, 0, hgt * 1.25, 0.55, GLASS()));
    const motor = box(0.4, 0.7, 0.4, 0, hgt * 0.9, -len * 0.45, mat(0x1b1f23));
    g.add(motor);
  } else {
    // speedboat
    g.add(box(wid * 0.62, 0.12, len * 0.55, 0, hgt * 0.75, -0.5, mat(0xd7dde0)));
    g.add(box(wid * 0.9, 0.5, 0.08, 0, hgt * 0.95, 0.1, GLASS()));
    g.add(box(0.55, 0.55, 0.5, 0, hgt * 0.8, 0.45, mat(0x2b2f33)));
    for (const s of [-1, 1]) g.add(box(0.6, 0.22, 0.6, s * 0.55, hgt * 0.8, -0.9, mat(0xe8e2d4)));
    g.add(box(0.36, 0.7, 0.36, 0, hgt * 0.75, -len * 0.46, mat(0x1b1f23)));
    g.add(box(wid * 0.98, 0.14, 0.3, 0, hgt * 0.55, len * 0.3, mat(0x2450a8)));
  }
  g.userData.kind = kind;
  return { group: g, length: len, width: wid, deckY: hgt };
}

export function makeCargoShip() {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(hullGeometry(96, 20, 7, 0.9), mat(0x8e2f24, { rough: 0.75 }));
  hull.castShadow = true;
  g.add(hull);
  g.add(box(18, 0.3, 88, 0, 7.1, 0, mat(0x5c6166)));
  // containers
  const colors = [0xb23a2a, 0x2b5d8a, 0xd9a441, 0x2f7d4f, 0x6a4c93, 0xc4552f];
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 3; col++) {
      const c = colors[(row * 3 + col) % colors.length];
      g.add(box(4.2, 2.5, 9, -6 + col * 4.4, 8.5, -30 + row * 10, mat(c, { rough: 0.8 })));
      if ((row + col) % 2 === 0) g.add(box(4.2, 2.5, 9, -6 + col * 4.4, 11.1, -30 + row * 10, mat(colors[(row + col + 2) % 6], { rough: 0.8 })));
    }
  }
  // bridge
  g.add(box(14, 9, 9, 0, 11.5, -34, mat(0xe9edf0)));
  g.add(box(14.2, 1.2, 9.2, 0, 15.6, -34, mat(0x2b3033)));
  g.add(box(13, 1.6, 0.2, 0, 13.2, -29.5, GLASS()));
  const funnel = box(3, 3, 2, 0, 17, -37, mat(0x2b2f33));
  g.add(funnel);
  // cranes
  for (const s of [-1, 1]) {
    g.add(box(0.6, 12, 0.6, s * 7, 13, 6, mat(0xd9a441)));
    g.add(box(0.6, 12, 0.6, s * 7, 13, -2, mat(0xd9a441)));
    g.add(box(0.5, 0.5, 12, s * 7, 19, 2, mat(0xd9a441)));
  }
  return g;
}

// ---------------------------------------------------------------- planes
export function makePlane(kind = 'prop') {
  const g = new THREE.Group();
  if (kind === 'jet') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.5, 15, 12), mat(0x8d99a3, { rough: 0.35, metal: 0.7 }));
    body.rotation.x = Math.PI / 2;
    body.castShadow = true;
    g.add(body);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.85, 2.6, 12), mat(0x8d99a3, { rough: 0.35, metal: 0.7 }));
    nose.rotation.x = Math.PI / 2;
    nose.position.z = 8.7;
    g.add(nose);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(13, 0.22, 4.2), mat(0x76828c, { rough: 0.4, metal: 0.6 }));
    wing.position.set(0, -0.1, -0.6);
    g.add(wing);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(5, 0.18, 1.8), mat(0x76828c));
    tail.position.set(0, 0.2, -6.6);
    g.add(tail);
    for (const s of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.6, 1.5), mat(0x76828c));
      fin.position.set(s * 1.6, 0.9, -6.6);
      fin.rotation.z = s * 0.3;
      g.add(fin);
    }
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 8), GLASS());
    canopy.scale.set(1, 0.7, 2.2);
    canopy.position.set(0, 0.7, 4.6);
    g.add(canopy);
    for (const s of [-1, 1]) {
      const eng = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 2.2, 10), mat(0x5c666e));
      eng.rotation.x = Math.PI / 2;
      eng.position.set(s * 3.2, -0.4, 0.4);
      g.add(eng);
    }
    return { group: g, prop: null, kind };
  }
  const fus = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.42, 9, 12), mat(0xf0f2f0, { rough: 0.4 }));
  fus.rotation.x = Math.PI / 2;
  fus.castShadow = true;
  g.add(fus);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.72, 1.3, 12), mat(0xf0f2f0));
  nose.rotation.x = Math.PI / 2;
  nose.position.z = 5.1;
  g.add(nose);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(12, 0.18, 1.9), mat(0xe6e9e6));
  wing.position.set(0, 0.25, 0.4);
  g.add(wing);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(4, 0.14, 1.0), mat(0xe6e9e6));
  tail.position.set(0, 0.3, -4.1);
  g.add(tail);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.5, 1.3), mat(0xc4552f));
  fin.position.set(0, 1.0, -4.2);
  g.add(fin);
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 8), GLASS());
  canopy.scale.set(1, 0.8, 1.9);
  canopy.position.set(0, 0.55, 1.4);
  g.add(canopy);
  const prop = new THREE.Group();
  prop.position.z = 5.85;
  for (const r of [0, Math.PI / 2]) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.4, 0.06), mat(0x2b2f33));
    blade.rotation.z = r;
    prop.add(blade);
  }
  g.add(prop);
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.1, 6), mat(0x2b2f33));
    leg.position.set(s * 1.6, -0.9, 0.4);
    g.add(leg);
    const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.16, 8), TIRE());
    wh.rotation.z = Math.PI / 2;
    wh.position.set(s * 1.6, -1.42, 0.4);
    g.add(wh);
  }
  const wheelF = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 8), TIRE());
  wheelF.rotation.z = Math.PI / 2;
  wheelF.position.set(0, -1.42, 4.2);
  g.add(wheelF);
  return { group: g, prop, kind };
}

// ---------------------------------------------------------------- tank
export function makeTank() {
  const g = new THREE.Group();
  const army = mat(0x4a5138, { rough: 0.85 });
  const dark = mat(0x2b2f24, { rough: 0.9 });
  const hull = box(3.0, 1.0, 6.2, 0, 1.0, 0, army);
  g.add(hull);
  g.add(box(2.4, 0.5, 2.4, 0, 1.6, -1.4, army));
  for (const s of [-1, 1]) {
    g.add(box(0.8, 0.9, 6.4, s * 1.75, 0.55, 0, dark));
    for (let i = 0; i < 5; i++) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 10), TIRE());
      w.rotation.z = Math.PI / 2;
      w.position.set(s * 1.75, 0.42, -2.4 + i * 1.2);
      g.add(w);
    }
  }
  const turret = new THREE.Group();
  turret.position.set(0, 1.55, 0.2);
  const tbody = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.3, 0.8, 10), army);
  turret.add(tbody);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 4.2, 8), dark);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.2, 2.4);
  turret.add(barrel);
  turret.add(box(0.5, 0.3, 0.5, 0, 0.55, -0.3, dark));
  g.add(turret);
  return { group: g, turret, barrel };
}

// ---------------------------------------------------------------- palms & signs
export function makePalmGeometries() {
  const trunk = new THREE.CylinderGeometry(0.14, 0.26, 7, 7);
  trunk.translate(0, 3.5, 0);
  const fronds = [];
  for (let i = 0; i < 7; i++) {
    const f = new THREE.BoxGeometry(0.34, 0.06, 3.2);
    f.translate(0, 0, 1.5);
    const m = new THREE.Matrix4();
    m.makeRotationY((i / 7) * Math.PI * 2);
    const tilt = new THREE.Matrix4().makeRotationX(-0.42);
    f.applyMatrix4(tilt);
    f.applyMatrix4(m);
    f.translate(0, 7.0, 0);
    fronds.push(f);
  }
  return { trunk, crown: mergeGeoms(fronds) };
}

export function makeSignTexture(text, bg = '#111820', fg = '#f2b544', sub = '') {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 160;
  const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, 512, 160);
  x.strokeStyle = fg; x.lineWidth = 7; x.strokeRect(8, 8, 496, 144);
  x.fillStyle = fg;
  x.font = 'bold 62px Inter, Arial, sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, 256, sub ? 64 : 80, 460);
  if (sub) {
    x.font = 'bold 26px Inter, Arial, sans-serif';
    x.fillStyle = 'rgba(247,240,226,.75)';
    x.fillText(sub, 256, 118, 460);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
