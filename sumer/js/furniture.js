// Things you can buy in the two shops and have delivered to your house. Each one is built from boxes
// in its own little space: centred on (0, 0), its back against the wall at +z, its front at -z.
import * as THREE from 'three';

export const ITEMS = {
  // Sumer Home (furniture)
  plant: { shop: 'home', i: '🪴', n: 'Olive tree in a pot', price: 90 },
  lamp: { shop: 'home', i: '💡', n: 'Floor lamp', price: 70 },
  armchair: { shop: 'home', i: '🛋️', n: 'Armchair', price: 280, use: '🪑 Sit down' },
  shelf: { shop: 'home', i: '📚', n: 'Bookshelf with books', price: 180, use: '📚 Read a book' },
  rocker: { shop: 'home', i: '🪑', n: 'Rocking chair', price: 150, use: '🪑 Rock in the chair' },
  aquarium: { shop: 'home', i: '🐠', n: 'Aquarium', price: 450, use: '🐠 Feed the fish' },
  piano: { shop: 'home', i: '🎹', n: 'Piano', price: 1600, use: '🎹 Play the piano' },
  teddy: { shop: 'home', i: '🧸', n: 'Giant teddy bear', price: 60, use: '🧸 Hug the bear' },
  // Sumer Electric
  bigtv: { shop: 'tech', i: '📺', n: 'Giant TV', price: 950, use: '📺 Watch the big TV' },
  gaming: { shop: 'tech', i: '🎮', n: 'Gaming desk', price: 700, use: '🎮 Play a game' },
  arcade: { shop: 'tech', i: '🕹️', n: 'Arcade machine', price: 1200, use: '🕹️ Play' },
  speakers: { shop: 'tech', i: '🔊', n: 'Big speakers', price: 500, use: '🔊 Play music' },
  drinks: { shop: 'tech', i: '🧊', n: 'Drinks fridge', price: 350, use: '🥤 Take a cold drink' },
  bike: { shop: 'tech', i: '🚴', n: 'Exercise bike', price: 400, use: '🚴 Exercise' },
};

let arcadeTex = null;
function arcadeScreen() {
  if (arcadeTex) return arcadeTex;
  const c = document.createElement('canvas'); c.width = 256; c.height = 200;
  const g = c.getContext('2d');
  g.fillStyle = '#0b0b2a'; g.fillRect(0, 0, 256, 200);
  g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(80, 110, 26, 0.6, Math.PI * 2 - 0.6); g.lineTo(80, 110); g.fill();
  for (let i = 0; i < 4; i++) { g.fillStyle = '#f4f1ea'; g.fillRect(130 + i * 28, 106, 8, 8); }
  g.fillStyle = '#ff4fa3'; g.fillRect(200, 80, 34, 34); g.fillStyle = '#0b0b2a'; g.fillRect(206, 88, 8, 8); g.fillRect(220, 88, 8, 8);
  g.fillStyle = '#5ad7ff'; g.font = 'bold 22px monospace'; g.fillText('SCORE 31450', 20, 34); g.fillStyle = '#ff4fa3'; g.fillText('INSERT COIN', 50, 180);
  arcadeTex = new THREE.CanvasTexture(c); arcadeTex.colorSpace = THREE.SRGBColorSpace;
  return arcadeTex;
}

// K: the home's Kit (box, cyl, ball, geo, plane); h: the home (materials, TV material)
export function buildItem(K, id, h) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const geo = (key, g) => K.add(key, g);
  switch (id) {
    case 'plant':
      K.cyl('pot', 0, 0, 0, 0.22, 0.28, 0.5); K.cyl('dark', 0, 0.45, 0, 0.05, 0.04, 1.0);
      for (let i = 0; i < 9; i++) K.ball('olive', Math.cos(i * 0.7) * 0.25, 1.35 + (i % 3) * 0.18, Math.sin(i * 0.7) * 0.25, 0.26, 0.8);
      K.block(-0.3, -0.3, 0.3, 0.3); break;
    case 'lamp':
      K.cyl('black', 0, 0, 0, 0.18, 0.18, 0.03); K.cyl('black', 0, 0, 0, 0.015, 0.015, 1.6); K.cyl('shade', 0, 1.5, 0, 0.26, 0.17, 0.34);
      K.block(-0.2, -0.2, 0.2, 0.2); break;
    case 'armchair':
      K.box('accent', 0, 0.1, -0.05, 0.85, 0.34, 0.8, true); K.box('accent', 0, 0.44, 0.3, 0.85, 0.55, 0.18);
      for (const s of [-1, 1]) K.box('accent', s * 0.38, 0.1, -0.05, 0.12, 0.55, 0.8);
      K.box('cushion', 0, 0.44, 0.17, 0.4, 0.32, 0.1); for (const [a, b] of [[-0.35, -0.38], [0.35, -0.38], [-0.35, 0.28], [0.35, 0.28]]) K.box('dark', a, 0, b, 0.05, 0.1, 0.05);
      break;
    case 'shelf': {
      K.box('light', 0, 0, 0.42, 1.1, 1.95, 0.04); for (const s of [-1, 1]) K.box('light', s * 0.53, 0, 0.24, 0.04, 1.95, 0.4); K.box('light', 0, 1.93, 0.24, 1.1, 0.04, 0.4);
      for (let r = 0; r < 4; r++) {
        const y = 0.1 + r * 0.46; K.box('light', 0, y, 0.24, 1.04, 0.025, 0.38);
        let x = -0.49, i = r * 3;
        while (x < 0.45) { const w = 0.035 + ((i * 7) % 5) * 0.012, hh = 0.25 + ((i * 3) % 4) * 0.035; K.box(['b1', 'b2', 'b3', 'b4'][i % 4], x + w / 2, y + 0.025, 0.26, w, hh, 0.26); x += w + 0.005; i++; }
      }
      K.block(-0.55, 0.04, 0.55, 0.45); break;
    }
    case 'rocker': {
      K.box('wood', 0, 0.42, 0, 0.55, 0.05, 0.5);
      const back = new THREE.BoxGeometry(0.55, 0.65, 0.05); back.rotateX(-0.25); back.translate(0, 0.78, 0.27); geo('wood', back);
      for (const s of [-1, 1]) {
        for (const [a, b] of [[-0.18, 0.15], [0.18, 0.15]]) K.box('wood', s * 0.25, 0.08, a, 0.04, 0.36, 0.04);
        const rock = new THREE.TorusGeometry(0.9, 0.025, 6, 16, 0.8); rock.rotateZ(-Math.PI / 2 - 0.4); rock.rotateY(Math.PI / 2); rock.translate(s * 0.25, 0.92, 0); geo('wood', rock); // the curved rockers
        K.box('wood', s * 0.27, 0.6, 0, 0.04, 0.04, 0.45);
      }
      K.box('cushion', 0, 0.47, 0, 0.5, 0.06, 0.45);
      K.block(-0.32, -0.4, 0.32, 0.4); break;
    }
    case 'aquarium':
      K.box('dark', 0, 0, 0.1, 1.25, 0.72, 0.5, true);
      K.box('sand', 0, 0.74, 0.1, 1.18, 0.06, 0.42); K.box('aqua', 0, 0.8, 0.1, 1.18, 0.5, 0.42);
      K.box('glass', 0, 0.72, 0.1, 1.22, 0.62, 0.46); K.box('black', 0, 1.34, 0.1, 1.24, 0.05, 0.48); K.box('neon2', 0, 1.33, 0.1, 1.0, 0.01, 0.06);
      for (let i = 0; i < 7; i++) { const x = -0.45 + i * 0.15, y = 0.92 + ((i * 37) % 5) * 0.06, z = 0.02 + ((i * 13) % 3) * 0.08; K.box(i % 3 ? 'fish' : 'gold', x, y, z, 0.08, 0.04, 0.02); K.box(i % 3 ? 'fish' : 'gold', x + 0.05, y + 0.005, z, 0.03, 0.03, 0.015); }
      for (let i = 0; i < 4; i++) K.ball('plant', -0.5 + i * 0.32, 0.92, 0.22, 0.06, 2.5);
      break;
    case 'piano':
      K.box('black', 0, 0, 0.18, 1.45, 1.25, 0.5, true); K.box('black', 0, 0.7, -0.1, 1.45, 0.06, 0.32);
      K.box('linen', 0, 0.76, -0.12, 1.3, 0.025, 0.2);
      for (let i = 0; i < 26; i++) if (![2, 6, 9, 13, 16, 20, 23].includes(i % 26)) K.box('black', -0.62 + i * 0.05, 0.785, -0.07, 0.025, 0.02, 0.11);
      K.box('gold', -0.3, 1.0, -0.07, 0.04, 0.12, 0.02); K.box('gold', 0.3, 1.0, -0.07, 0.04, 0.12, 0.02);
      for (const s of [-1, 1]) K.box('black', s * 0.66, 0, -0.18, 0.06, 0.7, 0.06);
      K.box('black', 0, 0.42, -0.72, 0.8, 0.06, 0.34); for (const [a, b] of [[-0.35, -0.85], [0.35, -0.85], [-0.35, -0.59], [0.35, -0.59]]) K.box('black', a, 0, b, 0.04, 0.42, 0.04);
      K.block(-0.42, -0.9, 0.42, -0.55); break;
    case 'teddy':
      K.ball('fur', 0, 0.42, 0.05, 0.38, 1.1); K.ball('fur', 0, 0.98, 0.05, 0.27); K.ball('linen', 0, 0.94, -0.2, 0.1, 0.8);
      for (const s of [-1, 1]) { K.ball('fur', s * 0.2, 1.2, 0.05, 0.09); K.ball('fur', s * 0.36, 0.55, -0.08, 0.13, 1.4); K.ball('fur', s * 0.2, 0.14, -0.28, 0.14, 0.8); K.ball('black', s * 0.09, 1.04, -0.2, 0.025); }
      K.ball('black', 0, 0.96, -0.29, 0.03); K.box('red', 0, 0.72, -0.18, 0.3, 0.08, 0.1);
      K.block(-0.45, -0.4, 0.45, 0.4); break;
    case 'bigtv': {
      K.box('white', 0, 0, 0.18, 1.7, 0.45, 0.45, true);
      K.box('black', 0, 0.45, 0.25, 0.3, 0.06, 0.2); K.box('black', 0, 0.5, 0.28, 0.06, 0.2, 0.04);
      K.box('black', 0, 0.62, 0.25, 1.62, 0.93, 0.06);
      K.plane(h.tvMat, 1.56, 0.88, V(0, 0.62 + 0.465, 0.219), Math.PI);
      for (const s of [-1, 1]) K.box('black', s * 0.65, 0.45, 0.1, 0.18, 0.1, 0.18);
      break;
    }
    case 'gaming':
      K.box('black', 0, 0.72, 0.15, 1.3, 0.05, 0.6, true); for (const s of [-1, 1]) K.box('black', s * 0.6, 0, 0.15, 0.05, 0.72, 0.55);
      K.box('neon', 0, 0.7, -0.14, 1.28, 0.015, 0.015);
      K.box('black', 0, 0.77, 0.32, 0.25, 0.03, 0.18); K.box('black', 0, 0.8, 0.36, 0.05, 0.28, 0.04);
      K.box('black', 0, 1.0, 0.36, 0.9, 0.5, 0.04); K.plane(h.mats.screen, 0.86, 0.46, V(0, 1.25, 0.335), Math.PI);
      K.box('black', 0.45, 0.77, 0.25, 0.12, 0.3, 0.3); K.box('neon2', 0.45, 0.85, 0.095, 0.08, 0.01, 0.01);
      K.box('black', -0.2, 0.77, 0.0, 0.18, 0.03, 0.12);
      // the gaming chair
      K.box('red', 0, 0.44, -0.5, 0.55, 0.1, 0.5); K.box('black', 0, 0.54, -0.76, 0.55, 0.75, 0.08); K.box('red', 0, 0.75, -0.75, 0.35, 0.4, 0.09);
      K.cyl('steel', 0, 0.08, -0.5, 0.03, 0.03, 0.36); K.cyl('black', 0, 0, -0.5, 0.3, 0.3, 0.08);
      K.block(-0.3, -0.8, 0.3, -0.25); break;
    case 'arcade': {
      K.box('black', 0, 0, 0.1, 0.75, 1.85, 0.75, true);
      for (const s of [-1, 1]) K.box('neon', s * 0.38, 0.05, 0.1, 0.01, 1.75, 0.7);
      K.box('black', 0, 0.95, -0.35, 0.75, 0.08, 0.3); // control panel
      K.cyl('red', -0.18, 1.03, -0.38, 0.035, 0.035, 0.06); K.cyl('neon2', 0.05, 1.03, -0.4, 0.03, 0.03, 0.02); K.cyl('gold', 0.15, 1.03, -0.36, 0.03, 0.03, 0.02); K.cyl('neon', 0.25, 1.03, -0.4, 0.03, 0.03, 0.02);
      const m = new THREE.MeshBasicMaterial({ map: arcadeScreen(), toneMapped: false });
      const p = K.plane(m, 0.6, 0.48, V(0, 1.38, -0.28), Math.PI, -0.25);
      p.userData.own = true;
      K.box('neon2', 0, 1.78, -0.27, 0.7, 0.1, 0.02);
      break;
    }
    case 'speakers':
      for (const s of [-1, 1]) {
        K.box('black', s * 0.45, 0, 0.12, 0.38, 1.15, 0.38, true);
        K.cyl('steel', s * 0.45, 0.32, -0.075, 0.13, 0.13, 0.01, 20); K.cyl('steel', s * 0.45, 0.82, -0.075, 0.08, 0.08, 0.01, 20);
      }
      K.box('dark', 0, 0, 0.12, 0.45, 0.4, 0.36); K.box('black', 0, 0.4, 0.12, 0.42, 0.12, 0.34); K.box('neon2', 0, 0.45, -0.055, 0.2, 0.02, 0.01);
      K.box('steel', 0, 0.52, 0.15, 0.36, 0.02, 0.3); K.cyl('black', 0, 0.54, 0.15, 0.14, 0.14, 0.01, 20);
      break;
    case 'drinks':
      K.box('steel', 0, 0, 0.15, 0.62, 0.9, 0.6, true); K.box('glass', 0, 0.08, -0.16, 0.54, 0.76, 0.02);
      for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) K.cyl(['red', 'neon2', 'gold', 'plant'][(i + r) % 4], -0.18 + i * 0.12, 0.12 + r * 0.25, 0.0, 0.03, 0.03, 0.16, 8);
      K.box('neon2', 0, 0.86, -0.15, 0.5, 0.01, 0.01);
      break;
    case 'bike': {
      K.box('black', 0, 0, 0, 0.5, 0.06, 1.0, true);
      const fly = new THREE.CylinderGeometry(0.22, 0.22, 0.06, 20); fly.rotateZ(Math.PI / 2); fly.translate(0, 0.32, -0.3); geo('steel', fly);
      const up = new THREE.BoxGeometry(0.06, 0.95, 0.06); up.rotateX(0.25); up.translate(0, 0.5, -0.3); geo('red', up);
      const post = new THREE.BoxGeometry(0.06, 0.7, 0.06); post.rotateX(-0.2); post.translate(0, 0.4, 0.25); geo('red', post);
      K.box('black', 0, 0.75, 0.32, 0.22, 0.06, 0.3); K.box('black', 0, 0.98, -0.42, 0.5, 0.04, 0.04); K.box('black', 0, 0.9, -0.38, 0.18, 0.12, 0.05);
      break;
    }
  }
}
