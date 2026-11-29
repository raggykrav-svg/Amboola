// Houses for sale: real buildings of Limassol (from the map) with a FOR SALE sign at the door. Walk
// up and press E to see the price and buy it; once it is yours, E at the door takes you inside
// (js/home.js). Your houses are saved in the browser.
import * as THREE from 'three';

export const HOUSES = [
  { id: 'old', n: 'Old town house', x: 20, z: -284, t: 'house', price: 2500, d: 'A small stone house with a tiled roof in the old town, two minutes from the castle and the tavernas.' },
  { id: 'zakaki', n: 'Zakaki bungalow', x: -1504, z: 862, t: 'house', price: 3000, d: 'A quiet one-floor house in Zakaki, on the west side of town, on the way to the salt lake and its flamingos.' },
  { id: 'kaps', n: 'Kapsalos house', x: -1192, z: -2907, t: 'house', price: 4500, d: 'A family house in Kapsalos, up towards the hills, with a lemon tree in the yard.' },
  { id: 'molos', n: 'Molos apartment', x: 282, z: 49, t: 'flat', price: 6000, d: 'A bright flat one street from the Molos. Walk to the sea, the palm trees and the cafés.' },
  { id: 'athan', n: 'Agios Athanasios family villa', x: 2745, z: -2911, t: 'villa', price: 9000, d: 'A big house with a garden and a pool in Agios Athanasios, near the motorway.' },
  { id: 'neapoli', n: 'Neapoli beach flat', x: 1903, z: -1287, t: 'flat', price: 9500, d: 'A flat on the eighth floor by the beach in Neapoli, with the sea in every window.' },
  { id: 'germ', n: 'Germasogeia villa', x: 4129, z: -3884, t: 'villa', price: 16000, d: 'A white villa up the hill in Germasogeia, with a pool and a view over the whole bay.' },
  { id: 'tower', n: 'Seafront tower penthouse', x: 2108, z: -1346, t: 'penthouse', price: 40000, d: 'The top floor of the tallest tower in Cyprus. Glass walls and the whole bay below you.' },
];
const KIND = { house: 'House', flat: 'Apartment', villa: 'Villa with a pool', penthouse: 'Penthouse' };
export const kindName = (t) => KIND[t];

function signTexture(lines, bg, fg) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 256, 160);
  g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(6, 6, 244, 148);
  g.fillStyle = fg; g.textAlign = 'center';
  g.font = 'bold 40px sans-serif'; g.fillText(lines[0], 128, 70);
  g.font = 'bold 30px sans-serif'; g.fillText(lines[1], 128, 120);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Houses {
  constructor(o) {
    Object.assign(this, o); // scene, city, jobs, store, wallet, ui {flash, toast}, sound, driving, player
    this.owned = new Set(this.store.get('houses', []));
    this.list = HOUSES.map((h) => ({ ...h, ...this.door(h.x, h.z) }));
    for (const h of this.list) { h.sign = this.makeSign(h); h.beam = this.jobs.beam(h.dx, h.dz, 0xffc24a, 1.1, 12); this.paint(h); }
  }
  // a spot outside the building (pavement or street first), facing the building
  door(x, z) {
    let any = null;
    for (let r = 2; r < 45; r += 1.2) for (let a = 0; a < Math.PI * 2; a += Math.max(0.12, 1 / r)) {
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, s = this.city.surfaceAt(px, pz);
      if (s === 7 || s === 6 || s === 5) return { dx: px, dz: pz, ry: Math.atan2(-(x - px), -(z - pz)) };
      if (!any && s !== 12 && s !== 0 && s !== 8) any = { dx: px, dz: pz, ry: Math.atan2(-(x - px), -(z - pz)) };
    }
    return any || { dx: x + 6, dz: z, ry: 0 };
  }
  makeSign(h) {
    const g = new THREE.Group();
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.2, 0.09), new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.5 }));
    post.position.y = 1.1; g.add(post);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.94), new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide }));
    board.position.y = 1.85; g.add(board);
    // beside the door spot, on the street side, never inside a wall
    const fx = -Math.sin(h.ry), fz = -Math.cos(h.ry);
    let at = [h.dx - fz * 1.4, h.dz + fx * 1.4];
    for (const [b, sd] of [[-0.6, 1.4], [-0.6, -1.4], [-1.2, 1.4], [-1.2, -1.4], [0, 1.6], [0, -1.6], [-1.5, 0]]) {
      const x = h.dx + fx * b - fz * sd, z = h.dz + fz * b + fx * sd, srf = this.city.surfaceAt(x, z);
      if (srf !== 12 && srf !== 0 && srf !== 8) { at = [x, z]; break; }
    }
    g.position.set(at[0], this.city.surfaceAt(at[0], at[1]) === 7 ? 0.12 : 0, at[1]);
    g.rotation.y = h.ry;
    g.userData.board = board;
    this.scene.add(g);
    return g;
  }
  paint(h) {
    const mine = this.owned.has(h.id), m = h.sign.userData.board.material;
    if (m.map) m.map.dispose();
    m.map = mine ? signTexture(['HOME', '🏡 yours'], '#2c9a52', '#ffffff') : signTexture(['FOR SALE', `€${h.price.toLocaleString('en')}`], '#ffffff', '#c0392b');
    m.needsUpdate = true;
    h.beam.children.forEach((c) => c.material.color.set(mine ? 0x4ab8ff : 0xffc24a));
  }
  near() {
    if (this.driving.car) return null;
    const p = this.player.pos;
    return this.list.find((h) => Math.hypot(h.dx - p.x, h.dz - p.z) < 3) || null;
  }
  buy(h) {
    if (this.owned.has(h.id)) return true;
    if (this.wallet.money < h.price) return false;
    this.wallet.add(-h.price, h.n);
    this.owned.add(h.id); this.store.set('houses', [...this.owned]);
    this.paint(h);
    this.ui.toast('🏡', 'HOME SWEET HOME', h.n, `It's yours! Press E at the door to go inside. Sleep in your bed to save the game.`);
    if (this.onBuy) this.onBuy(this.owned.size);
    return true;
  }
  update() {
    const tt = performance.now() / 1000;
    this.list.forEach((h, i) => { h.beam.children[0].material.opacity = 0.18 + 0.08 * Math.sin(tt * 2.5 + i); });
  }
  markers() { return this.list.map((h) => ({ x: h.dx, z: h.dz, i: this.owned.has(h.id) ? '🏡' : '🏠' })); }
}
