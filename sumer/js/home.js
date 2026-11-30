// Inside your house (E at its door): a home of its own, drawn in a separate scene while you are in it.
// A living room with the kitchen, a bedroom and a bathroom, furniture made of boxes with painted
// textures, windows that show a painted view of Limassol for the time of day, and lamps that are on in
// the evening. Walk with the same keys; E uses things: the bed (sleep: time moves on, the game is
// saved), the TV (local news), the wardrobe (a new shirt), the fridge, the shower and the front door.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ITEMS, buildItem } from './furniture.js';

export const HOME_TYPES = {
  house: { W: 11, D: 9, H: 2.8, bw: 4.2, floor: 'wood', wall: 0xf1e8d6, accent: 0x6f9fb8, sofa: 0x7a8f6a, bed: 0xd8c3a0, cab: 0xa8794e, top: 0xe7dfd0, view: 'street', win: 1, upper: true },
  flat: { W: 11, D: 9, H: 2.75, bw: 4.2, floor: 'oak', wall: 0xf4f0e7, accent: 0xd29a5c, sofa: 0x4d6b8c, bed: 0x9db6c6, cab: 0xf1eee6, top: 0x3b3b3d, view: 'sea', win: 1.3, upper: true },
  villa: { W: 14, D: 11, H: 3.1, bw: 5, floor: 'terracotta', wall: 0xf6efe2, accent: 0xb5643c, sofa: 0xe6dccb, bed: 0xe7d8bd, cab: 0x7d8f7a, top: 0xeeeae2, view: 'pool', win: 1.7, upper: false },
  penthouse: { W: 16, D: 12, H: 3.3, bw: 5.4, floor: 'marble', wall: 0xf6f6f3, accent: 0x2c3a47, sofa: 0x3a3d42, bed: 0xe9e9e9, cab: 0x2a2c2f, top: 0xf2f2f2, view: 'high', win: 2.2, upper: false },
};
// the inside of your businesses
const SHOP = (shop, o) => ({ W: 12, D: 9, H: 3.3, bw: 4, floor: 'terracotta', wall: 0xf4efe4, accent: 0x2f8fbf, sofa: 0x6f8a6c, bed: 0xffffff, cab: 0x8a5a36, top: 0xeeeae2, view: 'street', win: 1, upper: false, shop, ...o });
Object.assign(HOME_TYPES, {
  biz_kiosk: SHOP('kiosk', { W: 9, D: 7, floor: 'wood', accent: 0xe0533d, top: 0xf2f2f2 }),
  biz_cafe: SHOP('cafe', { accent: 0x2f6f8f, floor: 'oak', cab: 0x4a3324 }),
  biz_bakery: SHOP('bakery', { accent: 0xd9a046, cab: 0xc9a574 }),
  biz_beachbar: SHOP('beachbar', { accent: 0x2aa6a0, floor: 'oak', view: 'sea', wall: 0xf7f3ea, cab: 0x8a5a36 }),
  biz_hotel: SHOP('hotel', { W: 14, D: 10, H: 3.6, floor: 'marble', accent: 0x8e6b3a, wall: 0xf5f2ea, cab: 0x3a2a1e, top: 0xe8e2d4, view: 'sea' }),
  biz_carwash: SHOP('carwash', { W: 14, D: 11, H: 4.2, floor: 'marble', accent: 0x2f7fd0, wall: 0xe9eef2, cab: 0x2f7fd0 }),
});
// free places where delivered furniture goes: against a wall, facing into the room (front = -sin ry, -cos ry)
export const ROOM_NAMES = { living: 'the living room', window: 'by the big window', kitchen: 'the kitchen', bedroom: 'the bedroom' };
export function homeSpots(type) {
  const t = HOME_TYPES[type], { W, D, bw } = t, x0 = -W / 2, x1 = W / 2, z0 = -D / 2, z1 = D / 2, T = 0.16;
  const xb = x0 + bw, zb = z1 - 3.2, doorX = xb + 1.15, tvz = (zb - 0.7 + z1 - 1.25) / 2;
  const s = [
    { id: 'win', room: 'window', x: x1 - 0.5, z: tvz - 0.6, ry: Math.PI / 2 },
    { id: 'liv1', room: 'living', x: doorX + 1.75, z: z1 - 0.5, ry: 0 },
    { id: 'liv2', room: 'living', x: x1 - 0.5, z: z1 - 1.5, ry: Math.PI / 2 },
    { id: 'kit', room: 'kitchen', x: x1 - 0.5, z: z0 + 1.95, ry: Math.PI / 2 },
    { id: 'bed1', room: 'bedroom', x: xb - T / 2 - 0.5, z: z0 + 2.95, ry: Math.PI / 2 },
    { id: 'bed2', room: 'bedroom', x: x0 + 0.5, z: z0 + 2.95, ry: -Math.PI / 2 },
  ];
  if (W >= 14) s.push({ id: 'liv3', room: 'living', x: doorX + 3.4, z: z1 - 0.5, ry: 0 });
  return s;
}
const SHIRTS = [[0x2f8fb8, 'Sea blue'], [0xe0533d, 'Coral red'], [0xf2c94c, 'Lemon yellow'], [0x3aa36b, 'Olive green'], [0xf4f1ea, 'White linen'], [0x1d2430, 'Night black'], [0xb45cc4, 'Bougainvillea pink'], [0xe07a3f, 'Sunset orange']];
const R = 0.28; // your size

// ------------------------------------------------------------------ painted textures
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function tex(c, rep = [1, 1], srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function rnd(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

function floorCanvas(kind) {
  const c = canvas(512, 512), g = c.getContext('2d'), r = rnd(kind.length * 977);
  if (kind === 'wood' || kind === 'oak') {
    const base = kind === 'wood' ? [138, 94, 58] : [196, 158, 112];
    const n = 6, h = 512 / n;
    for (let i = 0; i < n; i++) {
      let off = r() * 512;
      for (let k = 0; k < 3; k++) {
        const len = 200 + r() * 260, v = 0.85 + r() * 0.3;
        g.fillStyle = `rgb(${base[0] * v | 0},${base[1] * v | 0},${base[2] * v | 0})`;
        g.fillRect(off % 512, i * h, len, h); g.fillRect(off % 512 - 512, i * h, len, h);
        g.fillStyle = 'rgba(40,25,15,0.55)'; g.fillRect((off + len) % 512, i * h, 2, h);
        off += len;
      }
      for (let k = 0; k < 14; k++) { g.strokeStyle = `rgba(60,35,20,${0.08 + r() * 0.1})`; g.lineWidth = 1; g.beginPath(); const y = i * h + r() * h; g.moveTo(0, y); g.bezierCurveTo(170, y + r() * 6 - 3, 340, y + r() * 6 - 3, 512, y); g.stroke(); }
      g.fillStyle = 'rgba(30,18,10,0.6)'; g.fillRect(0, i * h, 512, 2);
    }
  } else if (kind === 'marble') {
    g.fillStyle = '#f1f0ec'; g.fillRect(0, 0, 512, 512);
    for (let k = 0; k < 26; k++) {
      g.strokeStyle = `rgba(120,120,125,${0.05 + r() * 0.12})`; g.lineWidth = 0.6 + r() * 2;
      g.beginPath(); let x = r() * 512, y = r() * 512; g.moveTo(x, y);
      for (let s = 0; s < 6; s++) { x += r() * 120 - 40; y += r() * 120 - 60; g.lineTo(x, y); }
      g.stroke();
    }
    g.fillStyle = 'rgba(150,150,150,0.5)'; g.fillRect(0, 0, 512, 2); g.fillRect(0, 0, 2, 512); g.fillRect(0, 255, 512, 2); g.fillRect(255, 0, 2, 512);
  } else { // terracotta tiles
    const s = 128;
    for (let y = 0; y < 512; y += s) for (let x = 0; x < 512; x += s) {
      const v = 0.85 + r() * 0.25;
      g.fillStyle = `rgb(${190 * v | 0},${112 * v | 0},${74 * v | 0})`; g.fillRect(x, y, s, s);
      g.fillStyle = 'rgba(255,230,200,0.08)'; g.fillRect(x + 10, y + 10, s * r(), s * r() * 0.6);
    }
    g.fillStyle = '#d9cbb5'; for (let i = 0; i <= 512; i += s) { g.fillRect(i - 3, 0, 6, 512); g.fillRect(0, i - 3, 512, 6); }
  }
  return c;
}
function tileCanvas(col) {
  const c = canvas(256, 256), g = c.getContext('2d');
  g.fillStyle = '#e9edef'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) for (let x = 0; x < 256; x += 32) { g.fillStyle = (x + y) % 64 === 0 ? col : '#f6f8f9'; g.fillRect(x + 2, y + 2, 28, 28); }
  return c;
}
function rugCanvas(a, b) {
  const c = canvas(512, 512), g = c.getContext('2d');
  g.fillStyle = b; g.fillRect(0, 0, 512, 512);
  g.fillStyle = a; g.fillRect(24, 24, 464, 464);
  g.fillStyle = b; g.fillRect(48, 48, 416, 416);
  g.fillStyle = a;
  for (let y = 96; y < 430; y += 80) for (let x = 96; x < 430; x += 80) { g.save(); g.translate(x + 20, y + 20); g.rotate(Math.PI / 4); g.fillRect(-16, -16, 32, 32); g.restore(); }
  g.strokeStyle = a; g.lineWidth = 6; g.strokeRect(70, 70, 372, 372);
  for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.06})`; g.fillRect(Math.random() * 512, Math.random() * 512, 2, 2); }
  return c;
}
function artCanvas(seed) {
  const c = canvas(384, 256), g = c.getContext('2d'), r = rnd(seed);
  const pal = [['#f2c48d', '#e07a3f', '#2f6f8f', '#173f5a'], ['#bfe0e6', '#5aa9c4', '#f5f1e6', '#d9a066'], ['#f3e6cf', '#b5643c', '#6f8a6c', '#2d3b2f']][seed % 3];
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, pal[0]); gr.addColorStop(1, pal[1]); g.fillStyle = gr; g.fillRect(0, 0, 384, 256);
  g.fillStyle = pal[2]; g.beginPath(); g.moveTo(0, 170); for (let x = 0; x <= 384; x += 32) g.lineTo(x, 150 + r() * 40); g.lineTo(384, 256); g.lineTo(0, 256); g.fill();
  g.fillStyle = pal[3]; g.beginPath(); g.moveTo(0, 210); for (let x = 0; x <= 384; x += 48) g.lineTo(x, 200 + r() * 30); g.lineTo(384, 256); g.lineTo(0, 256); g.fill();
  g.fillStyle = 'rgba(255,255,240,0.85)'; g.beginPath(); g.arc(90 + r() * 200, 70 + r() * 30, 22, 0, 7); g.fill();
  return c;
}

// the view from the windows: a 2048 x 512 panorama (north wall on the left half, east wall on the right)
const SKY = {
  morning: ['#7fa9cf', '#f4d2a8'], day: ['#5fa6dc', '#cfe5f1'], sunset: ['#36457d', '#f59a5b'], night: ['#040a1c', '#16233f'],
};
const SEA = { morning: ['#5f8fb0', '#2c6d94'], day: ['#3f9ccf', '#1f6f9c'], sunset: ['#c98a74', '#3d4f78'], night: ['#1a2a48', '#060d1c'] };
function viewCanvas(kind, time) {
  const W = 2048, H = 512, c = canvas(W, H), g = c.getContext('2d'), r = rnd(kind.length * 131 + 7);
  const night = time === 'night', dusk = time === 'sunset';
  const hor = { street: 300, sea: 250, high: 170, pool: 220 }[kind];
  let gr = g.createLinearGradient(0, 0, 0, hor); gr.addColorStop(0, SKY[time][0]); gr.addColorStop(1, SKY[time][1]);
  g.fillStyle = gr; g.fillRect(0, 0, W, hor + 2);
  if (night) { for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.7})`; g.fillRect(r() * W, r() * hor * 0.9, 1.5, 1.5); } g.fillStyle = '#f4f1e0'; g.beginPath(); g.arc(1500, 90, 20, 0, 7); g.fill(); }
  else { // clouds
    for (let i = 0; i < 9; i++) { const x = r() * W, y = 40 + r() * (hor * 0.5); g.fillStyle = dusk ? 'rgba(255,190,150,0.45)' : 'rgba(255,255,255,0.55)'; for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(x + k * 26, y + Math.sin(k) * 6, 46, 14, 0, 0, 7); g.fill(); } }
  }
  if (dusk) { g.fillStyle = 'rgba(255,170,90,0.95)'; g.beginPath(); g.arc(1750, hor - 18, 30, 0, 7); g.fill(); }
  if (time === 'morning') { g.fillStyle = 'rgba(255,236,200,0.9)'; g.beginPath(); g.arc(1300, hor - 60, 26, 0, 7); g.fill(); }
  // sea or hills on the horizon
  const sea = (y0) => {
    gr = g.createLinearGradient(0, y0, 0, H); gr.addColorStop(0, SEA[time][0]); gr.addColorStop(1, SEA[time][1]);
    g.fillStyle = gr; g.fillRect(0, y0, W, H - y0);
    for (let i = 0; i < 500; i++) { const y = y0 + Math.pow(r(), 1.6) * (H - y0); g.fillStyle = night ? 'rgba(180,200,255,0.12)' : 'rgba(255,255,255,0.18)'; g.fillRect(r() * W, y, 8 + (y - y0) * 0.2, 1.5); }
    if (night) { g.fillStyle = 'rgba(255,250,220,0.35)'; for (let y = y0; y < H; y += 6) g.fillRect(1490 + Math.sin(y) * 10, y, 22 + (y - y0) * 0.1, 2); }
    if (dusk) { g.fillStyle = 'rgba(255,170,90,0.45)'; for (let y = y0; y < H; y += 5) g.fillRect(1735 + Math.sin(y * 0.7) * 14, y, 30 + (y - y0) * 0.15, 2); }
    for (let i = 0; i < 4; i++) { const x = r() * W, y = y0 + 6 + r() * 12; g.fillStyle = night ? '#ffd27a' : '#55606a'; g.fillRect(x, y, 40, 5); g.fillRect(x + 8, y - 6, 12, 6); }
  };
  const hills = (y0, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, y0); for (let x = 0; x <= W; x += 64) g.lineTo(x, y0 - 30 - Math.sin(x * 0.004) * 25 - r() * 12); g.lineTo(W, y0 + 4); g.lineTo(0, y0 + 4); g.fill(); };
  const winCol = () => (night ? (r() < 0.55 ? '#ffd88a' : '#2a3242') : dusk ? (r() < 0.3 ? '#ffcf8a' : '#3c4658') : '#4f6f88');
  const block = (x, y, w, h, wall) => {
    g.fillStyle = wall; g.fillRect(x, y, w, h);
    for (let yy = y + 8; yy < y + h - 10; yy += 16) for (let xx = x + 6; xx < x + w - 8; xx += 14) { g.fillStyle = winCol(); g.fillRect(xx, yy, 7, 8); }
    g.fillStyle = night ? '#9aa0a8' : '#f4f4f4'; g.fillRect(x + w * 0.2, y - 6, 10, 6); g.fillRect(x + w * 0.6, y - 6, 10, 6); // solar water heaters
  };
  const shade = (hex) => { if (!night && !dusk) return hex; const n = parseInt(hex.slice(1), 16), k = night ? 0.25 : 0.65; return `rgb(${(n >> 16) * k | 0},${((n >> 8) & 255) * k | 0},${(n & 255) * k | 0})`; };
  const palm = (x, y, s) => {
    g.strokeStyle = shade('#6b5233'); g.lineWidth = 6 * s; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 10 * s, y - 60 * s, x + 4 * s, y - 120 * s); g.stroke();
    g.strokeStyle = shade('#3f6b35'); g.lineWidth = 5 * s;
    for (let a = 0; a < 7; a++) { const ang = -Math.PI + a * Math.PI / 6; g.beginPath(); g.moveTo(x + 4 * s, y - 120 * s); g.quadraticCurveTo(x + 4 * s + Math.cos(ang) * 40 * s, y - 135 * s + Math.sin(ang) * 10 * s, x + 4 * s + Math.cos(ang) * 70 * s, y - 100 * s + Math.abs(Math.cos(ang)) * 10 * s); g.stroke(); }
  };
  if (kind === 'street') {
    hills(hor, night ? '#18202e' : dusk ? '#6d5a6e' : '#9fb0b0');
    g.fillStyle = shade('#c9c2b5'); g.fillRect(0, hor, W, H - hor);
    for (let x = -40; x < W; x += 230 + r() * 80) {
      const w = 190 + r() * 90, h = 120 + r() * 60, y = H - 70 - h;
      g.fillStyle = shade(['#f3eee4', '#efe3cf', '#f6f3ee', '#e9dcc8'][Math.floor(r() * 4)]); g.fillRect(x, y, w, h);
      if (r() < 0.6) { g.fillStyle = shade('#b4573a'); g.beginPath(); g.moveTo(x - 12, y); g.lineTo(x + w / 2, y - 50); g.lineTo(x + w + 12, y); g.fill(); }
      else { g.fillStyle = night ? '#8d939b' : '#f2f2f2'; g.fillRect(x + w * 0.3, y - 10, 30, 10); }
      for (let k = 0; k < 3; k++) { const wx = x + 20 + k * (w - 60) / 2, wy = y + 30; g.fillStyle = winCol(); g.fillRect(wx, wy, 26, 36); g.fillStyle = shade(['#3c6e8f', '#4f7a52', '#7a5a3a'][Math.floor(r() * 3)]); g.fillRect(wx - 10, wy, 9, 36); g.fillRect(wx + 27, wy, 9, 36); }
      if (r() < 0.5) palm(x + w + 30, H - 60, 1);
      else { g.fillStyle = shade('#4f7d3f'); g.beginPath(); g.arc(x + w + 34, H - 120, 40, 0, 7); g.fill(); g.fillStyle = shade('#f2c94c'); for (let k = 0; k < 8; k++) g.fillRect(x + w + 10 + r() * 50, H - 150 + r() * 60, 5, 5); }
    }
    g.fillStyle = shade('#e8e0d0'); g.fillRect(0, H - 60, W, 60); // the garden wall
    g.fillStyle = shade('#cfc5b2'); for (let x = 0; x < W; x += 40) g.fillRect(x, H - 60, 2, 60);
    if (night) for (let x = 120; x < W; x += 420) { g.fillStyle = 'rgba(255,214,140,0.35)'; g.beginPath(); g.arc(x, H - 150, 40, 0, 7); g.fill(); }
  } else if (kind === 'sea') {
    sea(hor);
    for (let x = -20; x < W; x += 110 + r() * 60) { if (x > 700 && x < 1300) continue; const w = 90 + r() * 70, h = 50 + r() * 90; block(x, H - h, w, h, shade(['#f2efe8', '#e8e2d6', '#f7f5f0'][Math.floor(r() * 3)])); }
    for (let i = 0; i < 6; i++) palm(720 + i * 100 + r() * 30, H, 0.9);
  } else if (kind === 'high') {
    sea(hor);
    // the coast far below: beach, then the city to the left
    g.fillStyle = shade('#e9d6ad'); g.beginPath(); g.moveTo(0, 330); g.lineTo(900, 400); g.lineTo(1150, H); g.lineTo(0, H); g.fill();
    g.fillStyle = shade('#cfc8bb'); g.beginPath(); g.moveTo(0, 350); g.lineTo(850, 418); g.lineTo(1040, H); g.lineTo(0, H); g.fill();
    for (let i = 0; i < 380; i++) { const x = r() * 950, y = 350 + r() * 160; if (y < 350 + x * 0.08) continue; g.fillStyle = shade(['#f4f2ee', '#e7dfd0', '#d9cdb8', '#c4643f'][Math.floor(r() * 4)]); g.fillRect(x, y, 10 + r() * 14, 6 + r() * 8); if (night && r() < 0.5) { g.fillStyle = '#ffd88a'; g.fillRect(x + 3, y + 2, 3, 2); } }
    hills(330, night ? '#121a28' : dusk ? '#5f5068' : '#8ea3a8');
    for (let i = 0; i < 5; i++) { const x = 100 + i * 150 + r() * 60; g.fillStyle = shade('#dfe3e6'); g.fillRect(x, 240 + r() * 40, 18, 110); }
  } else { // pool: a terrace with the pool, the bay far away
    sea(hor);
    hills(hor, night ? '#141c2a' : dusk ? '#6a5868' : '#97aaa6');
    g.fillStyle = shade('#ece3d3'); g.fillRect(0, 330, W, H - 330);
    g.fillStyle = shade('#d4c8b3'); for (let x = 0; x < W; x += 64) g.fillRect(x, 330, 2, H - 330);
    gr = g.createLinearGradient(0, 380, 0, 470); gr.addColorStop(0, night ? '#2fc6e0' : '#6fd6e8'); gr.addColorStop(1, night ? '#0f7f9a' : '#1fa4c4');
    g.fillStyle = shade('#f4f4f4'); g.fillRect(260, 370, 1300, 110); g.fillStyle = gr; g.fillRect(276, 382, 1268, 86);
    g.fillStyle = 'rgba(255,255,255,0.35)'; for (let i = 0; i < 60; i++) g.fillRect(280 + r() * 1250, 390 + r() * 70, 30, 2);
    for (let i = 0; i < 4; i++) { const x = 1640 + i * 90; g.fillStyle = shade('#ffffff'); g.fillRect(x, 430, 70, 14); g.fillRect(x + 50, 410, 20, 24); }
    g.fillStyle = shade('#c0398f'); for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(60 + r() * 160, 300 + r() * 60, 12, 0, 7); g.fill(); }
    palm(1900, 360, 1.3); palm(180, 340, 1.1);
  }
  return c;
}
// the TV picture: news, a sea programme, football, cooking
const CHANNELS = ['LIMASSOL NEWS', 'BLUE CYPRUS', 'SPORT 1', 'COOKING WITH YIAYIA'];
function tvCanvas(ch, line) {
  const c = canvas(512, 288), g = c.getContext('2d');
  if (ch < 0) { const gr = g.createLinearGradient(0, 0, 512, 288); gr.addColorStop(0, '#15181c'); gr.addColorStop(0.5, '#23272d'); gr.addColorStop(1, '#101215'); g.fillStyle = gr; g.fillRect(0, 0, 512, 288); return c; }
  if (ch === 0) { g.fillStyle = '#123a6b'; g.fillRect(0, 0, 512, 288); g.fillStyle = '#fff'; g.font = 'bold 30px sans-serif'; g.fillText('LIMASSOL NEWS', 24, 52); g.fillStyle = '#c8d6e8'; g.font = '20px sans-serif'; wrap(g, line, 24, 100, 460, 26); g.fillStyle = '#d33c3c'; g.fillRect(0, 240, 512, 48); g.fillStyle = '#fff'; g.font = 'bold 18px sans-serif'; g.fillText('LIVE · 31°C · SUNNY', 20, 270); }
  else if (ch === 1) { const gr = g.createLinearGradient(0, 0, 0, 288); gr.addColorStop(0, '#5fc3e4'); gr.addColorStop(1, '#0c4e7a'); g.fillStyle = gr; g.fillRect(0, 0, 512, 288); for (let i = 0; i < 14; i++) { g.fillStyle = ['#f2c94c', '#e07a3f', '#ffffff'][i % 3]; const x = 40 + (i * 97) % 440, y = 80 + (i * 53) % 170; g.beginPath(); g.ellipse(x, y, 16, 7, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(x - 14, y); g.lineTo(x - 26, y - 8); g.lineTo(x - 26, y + 8); g.fill(); } g.fillStyle = '#fff'; g.font = 'bold 22px sans-serif'; g.fillText('BLUE CYPRUS · under the sea', 20, 36); }
  else if (ch === 2) { g.fillStyle = '#2f8a3e'; g.fillRect(0, 0, 512, 288); g.strokeStyle = '#e8f5e8'; g.lineWidth = 3; g.strokeRect(20, 20, 472, 248); g.beginPath(); g.moveTo(256, 20); g.lineTo(256, 268); g.stroke(); g.beginPath(); g.arc(256, 144, 40, 0, 7); g.stroke(); g.fillStyle = '#111'; g.fillRect(150, 24, 212, 34); g.fillStyle = '#fff'; g.font = 'bold 20px sans-serif'; g.fillText('LIMASSOL  2 – 1  PAPHOS', 158, 48); g.beginPath(); g.arc(300, 170, 7, 0, 7); g.fill(); }
  else { g.fillStyle = '#f3e6cf'; g.fillRect(0, 0, 512, 288); g.fillStyle = '#b5643c'; g.font = 'bold 26px sans-serif'; g.fillText('COOKING WITH YIAYIA', 24, 44); g.fillStyle = '#d9d2c3'; g.beginPath(); g.ellipse(256, 180, 150, 70, 0, 0, 7); g.fill(); g.fillStyle = '#f1e3b0'; for (let i = 0; i < 5; i++) { g.fillRect(150 + i * 44, 160, 36, 40); g.fillStyle = '#8a5a2b'; g.fillRect(150 + i * 44, 176, 36, 4); g.fillStyle = '#f1e3b0'; } g.fillStyle = '#6d4a2b'; g.font = '18px sans-serif'; g.fillText('Grilled halloumi with watermelon', 24, 80); }
  return c;
}
function wrap(g, text, x, y, w, lh) { let line = ''; for (const word of String(text).split(' ')) { const t = line ? line + ' ' + word : word; if (g.measureText(t).width > w && line) { g.fillText(line, x, y); y += lh; line = word; } else line = t; } if (line) g.fillText(line, x, y); }

// ------------------------------------------------------------------ the builder: boxes merged per material
class Kit {
  constructor(mats) { this.mats = mats; this.parts = new Map(); this.solid = []; this.extra = []; }
  add(key, geo) { if (!this.parts.has(key)) this.parts.set(key, []); this.parts.get(key).push(geo); }
  // a box standing on y (bottom) at x, z; solid ones block you
  box(key, x, y, z, w, h, d, solid = false) {
    const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y + h / 2, z); this.add(key, g);
    if (solid) this.solid.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]);
  }
  cyl(key, x, y, z, rBot, rTop, h, seg = 18) { const g = new THREE.CylinderGeometry(rTop, rBot, h, seg); g.translate(x, y + h / 2, z); this.add(key, g); }
  ball(key, x, y, z, r, sy = 1) { const g = new THREE.SphereGeometry(r, 14, 10); g.scale(1, sy, 1); g.translate(x, y, z); this.add(key, g); }
  block(x0, z0, x1, z1) { this.solid.push([Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)]); }
  // a flat picture on a wall or the floor (own material)
  plane(mat, w, h, pos, ry = 0, rx = 0, uv = null) {
    const g = new THREE.PlaneGeometry(w, h);
    if (uv) { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, uv[0] + a.getX(i) * (uv[1] - uv[0]), uv[2] + a.getY(i) * (uv[3] - uv[2])); }
    const m = new THREE.Mesh(g, mat); m.position.copy(pos); m.rotation.set(rx, ry, 0, 'YXZ');
    this.extra.push(m); return m;
  }
  // build something in its own space (front at -z) and put it at (x, z) turned by ry
  place(x, z, ry, fn) {
    const n0 = new Map([...this.parts].map(([k, a]) => [k, a.length])), s0 = this.solid.length, e0 = this.extra.length;
    fn();
    const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z), c = Math.cos(ry), sn = Math.sin(ry);
    for (const [k, a] of this.parts) for (let i = n0.get(k) || 0; i < a.length; i++) a[i].applyMatrix4(m);
    for (let i = e0; i < this.extra.length; i++) this.extra[i].applyMatrix4(m);
    for (let i = s0; i < this.solid.length; i++) {
      const [a, b, cc, d] = this.solid[i], xs = [], zs = [];
      for (const [px, pz] of [[a, b], [cc, b], [a, d], [cc, d]]) { xs.push(x + px * c + pz * sn); zs.push(z - px * sn + pz * c); }
      this.solid[i] = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
    }
  }
  build(group) {
    for (const [key, geos] of this.parts) { const m = new THREE.Mesh(mergeGeometries(geos), this.mats[key]); group.add(m); geos.forEach((g) => g.dispose()); }
    for (const m of this.extra) group.add(m);
  }
}

export class Home {
  constructor(o) {
    Object.assign(this, o); // camera, sound, ui {flash}, news() -> [lines], onSleep(), shirt (material), store
    this.inside = null; this.cache = new Map();
    this.pos = new THREE.Vector2(); this.yaw = 0; this.pitch = 0; this.phase = 0; this.time = 'day';
    this.channel = -1; this.shirt = this.store.get('shirt', 0);
    this.applyShirt();
  }
  applyShirt() { if (this.shirtMat) this.shirtMat.color.setHex(SHIRTS[this.shirt % SHIRTS.length][0]); }

  // ---------------------------------------------------------------- build one kind of home (kept for next time)
  get(type) {
    if (this.cache.has(type)) return this.cache.get(type);
    const t = HOME_TYPES[type];
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x101418);
    const S = (o) => new THREE.MeshStandardMaterial(o);
    const floorTex = tex(floorCanvas(t.floor), [t.W / (t.floor === 'terracotta' ? 2.4 : 3), t.D / (t.floor === 'terracotta' ? 2.4 : 3)]);
    const viewTex = tex(viewCanvas(t.view, this.time), [1, 1]); viewTex.wrapS = viewTex.wrapT = THREE.ClampToEdgeWrapping;
    const tvTex = tex(tvCanvas(-1), [1, 1]); tvTex.wrapS = tvTex.wrapT = THREE.ClampToEdgeWrapping;
    const mats = {
      wall: S({ color: t.wall, roughness: 0.95 }), accent: S({ color: t.accent, roughness: 0.9 }), ceil: S({ color: 0xfbfaf6, roughness: 1 }),
      white: S({ color: 0xf3f3f0, roughness: 0.45 }), wood: S({ color: 0x8a5a36, roughness: 0.6 }), dark: S({ color: 0x4a3324, roughness: 0.55 }),
      light: S({ color: 0xc9a574, roughness: 0.6 }), steel: S({ color: 0xc3c8cc, roughness: 0.28, metalness: 0.7 }), black: S({ color: 0x1b1d20, roughness: 0.35 }),
      sofa: S({ color: t.sofa, roughness: 1 }), cushion: S({ color: t.accent, roughness: 1 }), bedding: S({ color: t.bed, roughness: 1 }), linen: S({ color: 0xfaf8f2, roughness: 1 }),
      cab: S({ color: t.cab, roughness: 0.55 }), top: S({ color: t.top, roughness: 0.25 }), gap: S({ color: 0x2a2522, roughness: 0.8 }),
      plant: S({ color: 0x3e7a3a, roughness: 0.85 }), pot: S({ color: 0xb86b45, roughness: 0.8 }), frame: S({ color: 0xe9e9e6, roughness: 0.4 }),
      glow: new THREE.MeshBasicMaterial({ color: 0xfff0cc }), shade: S({ color: 0xf2e6cf, roughness: 0.9, emissive: 0x000000 }),
      tile: S({ map: tex(tileCanvas('#3c78a8'), [2, 2]), roughness: 0.3 }), glass: new THREE.MeshStandardMaterial({ color: 0xcfe6ec, transparent: true, opacity: 0.22, roughness: 0.05 }),
      mirror: S({ color: 0xc9d4da, roughness: 0.08, metalness: 0.5 }), water: S({ color: 0xe8f1f3, roughness: 0.2 }),
      olive: S({ color: 0x7d9460, roughness: 0.9 }), fur: S({ color: 0x9a6a3f, roughness: 1 }), red: S({ color: 0xc0392b, roughness: 0.5 }), gold: S({ color: 0xe0b040, roughness: 0.3, metalness: 0.6 }),
      neon: new THREE.MeshBasicMaterial({ color: 0xff4fa3 }), neon2: new THREE.MeshBasicMaterial({ color: 0x5ad7ff }), screen: new THREE.MeshBasicMaterial({ color: 0x1b3a7a }),
      aqua: new THREE.MeshStandardMaterial({ color: 0x4fb8d8, transparent: true, opacity: 0.55, roughness: 0.1 }), sand: S({ color: 0xe8d6a8, roughness: 1 }), fish: S({ color: 0xff8a2a, roughness: 0.5 }),
      b1: S({ color: 0xb5443c, roughness: 0.8 }), b2: S({ color: 0x2f6f8f, roughness: 0.8 }), b3: S({ color: 0xd9a066, roughness: 0.8 }), b4: S({ color: 0x3f6b4a, roughness: 0.8 }),
    };
    const floorMat = S({ map: floorTex, roughness: t.floor === 'marble' ? 0.25 : 0.55 });
    const viewMat = new THREE.MeshBasicMaterial({ map: viewTex, toneMapped: false });
    const tvMat = new THREE.MeshBasicMaterial({ map: tvTex, toneMapped: false });
    const rugMat = S({ map: tex(rugCanvas(type === 'penthouse' ? '#c9b48f' : '#b5443c', type === 'penthouse' ? '#40464e' : '#efe3c8')), roughness: 1 });
    const K = new Kit(mats);
    if (t.shop) return this.shopInside(type, t, scene, mats, K, floorMat, viewMat, viewTex, tvTex, tvMat);
    const { W, D, H, bw } = t, x0 = -W / 2, x1 = W / 2, z0 = -D / 2, z1 = D / 2, T = 0.16;
    const xb = x0 + bw, zb = z1 - 3.2, doorX = xb + 1.15;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    // floor, bathroom tiles, ceiling
    K.plane(floorMat, W, D, V(0, 0, 0), 0, -Math.PI / 2);
    K.plane(mats.tile, bw, z1 - zb, V((x0 + xb) / 2, 0.004, (zb + z1) / 2), 0, -Math.PI / 2);
    K.plane(mats.ceil, W, D, V(0, H, 0), 0, Math.PI / 2);
    // outer walls
    K.box('wall', 0, 0, z0 - T / 2, W + 2 * T, H, T, true); K.box('wall', 0, 0, z1 + T / 2, W + 2 * T, H, T, true);
    K.box('wall', x0 - T / 2, 0, 0, T, H, D, true); K.box('wall', x1 + T / 2, 0, 0, T, H, D, true);
    // skirting
    K.box('white', 0, 0, z0 + 0.01, W, 0.08, 0.02); K.box('white', 0, 0, z1 - 0.01, W, 0.08, 0.02); K.box('white', x0 + 0.01, 0, 0, 0.02, 0.08, D); K.box('white', x1 - 0.01, 0, 0, 0.02, 0.08, D);
    // inner walls: A (x = xb) with a door to the bedroom and one to the bathroom; B (z = zb) between them
    const gapBed = [zb - 1.6, zb - 0.7], gapBath = [z1 - 1.25, z1 - 0.35];
    const segA = [[z0, gapBed[0]], [gapBed[1], gapBath[0]], [gapBath[1], z1]];
    for (const [a, b] of segA) K.box('wall', xb, 0, (a + b) / 2, T, H, b - a, true);
    for (const [a, b] of [gapBed, gapBath]) { K.box('wall', xb, 2.15, (a + b) / 2, T, H - 2.15, b - a); K.box('white', xb, 2.1, (a + b) / 2, T + 0.04, 0.05, b - a + 0.1); for (const z of [a, b]) K.box('white', xb, 0, z, T + 0.04, 2.15, 0.05); }
    K.box('wall', (x0 + xb) / 2, 0, zb, bw, H, T, true);
    // bathroom wall tiles (up to 1.3 m)
    const tileH = 1.3;
    K.plane(mats.tile, bw, tileH, V((x0 + xb) / 2, tileH / 2, z1 - 0.012), Math.PI);
    K.plane(mats.tile, bw, tileH, V((x0 + xb) / 2, tileH / 2, zb + T / 2 + 0.012), 0);
    K.plane(mats.tile, z1 - zb, tileH, V(x0 + 0.012, tileH / 2, (zb + z1) / 2), Math.PI / 2);
    // windows: a painted view, a frame, a sill; u is the place in the panorama (north wall left half, east wall right half)
    const windows = [];
    const win = (side, c, w, y0, y1, curtains) => {
      const h = y1 - y0, y = (y0 + y1) / 2;
      let pos, ry, uA, uB;
      if (side === 'N') { pos = V(c, y, z0 + 0.012); ry = 0; uA = (c - w / 2 - x0) / W * 0.5; uB = (c + w / 2 - x0) / W * 0.5; }
      else if (side === 'E') { pos = V(x1 - 0.012, y, c); ry = -Math.PI / 2; uA = 0.5 + (c - w / 2 - z0) / D * 0.5; uB = 0.5 + (c + w / 2 - z0) / D * 0.5; }
      else { pos = V(x0 + 0.012, y, c); ry = Math.PI / 2; uA = (z1 - (c + w / 2)) / D * 0.4 + 0.05; uB = (z1 - (c - w / 2)) / D * 0.4 + 0.05; }
      const vA = 0.08 + y0 / (H + 0.4) * 0.84, vB = 0.08 + y1 / (H + 0.4) * 0.84;
      windows.push(K.plane(viewMat, w, h, pos, ry, 0, [uA, uB, vA, vB]));
      // frame pieces in wall coordinates
      const put = (key, along, yb, hh, ww, depth) => {
        if (side === 'N') K.box(key, along, yb, z0 + depth / 2, ww, hh, depth);
        else if (side === 'E') K.box(key, x1 - depth / 2, yb, along, depth, hh, ww);
        else K.box(key, x0 + depth / 2, yb, along, depth, hh, ww);
      };
      put('frame', c, y1, 0.06, w + 0.12, 0.1); put('frame', c, y0 - 0.06, 0.06, w + 0.12, 0.1);
      put('frame', c - w / 2 - 0.03, y0 - 0.06, h + 0.12, 0.06, 0.1); put('frame', c + w / 2 + 0.03, y0 - 0.06, h + 0.12, 0.06, 0.1);
      const n = Math.max(1, Math.round(w / 1.5));
      for (let i = 1; i < n; i++) put('frame', c - w / 2 + (w * i) / n, y0, h, 0.05, 0.06);
      if (y0 > 0.3) put('white', c, y0 - 0.1, 0.04, w + 0.3, 0.2); // sill
      if (curtains) for (const s of [-1, 1]) put('cushion', c + s * (w / 2 + 0.22), 0.04, Math.min(H - 0.15, y1 + 0.2) - 0.04, 0.38, 0.12);
    };
    // ---- kitchen along the north wall of the main room
    const kx0 = xb + 0.3, kx1 = x1 - 1.05, kc = (kx0 + kx1) / 2;
    const ww = Math.min(kx1 - kx0 - (t.upper ? 1.4 : 0.4), 1.4 * t.win + 0.4);
    K.box('gap', (kx0 + kx1) / 2, 0, z0 + 0.27, kx1 - kx0, 0.1, 0.5, true);
    K.box('cab', (kx0 + kx1) / 2, 0.1, z0 + 0.3, kx1 - kx0, 0.76, 0.58);
    K.box('top', (kx0 + kx1) / 2, 0.86, z0 + 0.32, kx1 - kx0 + 0.02, 0.04, 0.66);
    for (let x = kx0 + 0.6; x < kx1 - 0.05; x += 0.6) K.box('gap', x, 0.12, z0 + 0.595, 0.012, 0.72, 0.01);
    for (let x = kx0 + 0.3; x < kx1; x += 0.6) K.box('steel', x, 0.74, z0 + 0.61, 0.16, 0.02, 0.025);
    K.box('black', kc, 0.875, z0 + 0.32, 0.55, 0.02, 0.42); K.box('steel', kc, 0.9, z0 + 0.08, 0.04, 0.28, 0.04); K.box('steel', kc, 1.16, z0 + 0.16, 0.04, 0.03, 0.2); // sink and tap
    K.box('black', kx0 + 0.55, 0.9, z0 + 0.32, 0.6, 0.012, 0.5); // hob
    for (const [dx, dz] of [[-0.14, -0.11], [0.14, -0.11], [-0.14, 0.11], [0.14, 0.11]]) K.cyl('gap', kx0 + 0.55 + dx, 0.912, z0 + 0.32 + dz, 0.08, 0.08, 0.004);
    if (t.upper) {
      const a0 = kx0, a1 = kc - ww / 2 - 0.15, b0 = kc + ww / 2 + 0.15, b1 = kx1;
      for (const [p, q] of [[a0, a1], [b0, b1]]) if (q - p > 0.3) { K.box('cab', (p + q) / 2, 1.5, z0 + 0.18, q - p, 0.72, 0.35); K.box('gap', (p + q) / 2, 1.5, z0 + 0.36, 0.012, 0.72, 0.01); }
      K.box('steel', kx0 + 0.55, 1.4, z0 + 0.25, 0.62, 0.08, 0.48); // hood
    } else K.box('steel', kx0 + 0.55, 1.6, z0 + 0.25, 0.62, 0.5, 0.48);
    win('N', kc, ww, 1.05, Math.min(H - 0.35, 2.25), false);
    // fridge
    const fx = x1 - 0.52;
    K.box('steel', fx, 0, z0 + 0.38, 0.8, 1.92, 0.72, true); K.box('gap', fx, 1.2, z0 + 0.745, 0.78, 0.012, 0.01); K.box('black', fx - 0.3, 0.7, z0 + 0.76, 0.03, 0.4, 0.03); K.box('black', fx - 0.3, 1.35, z0 + 0.76, 0.03, 0.4, 0.03);
    // dining table and chairs
    const dx = xb + (x1 - xb) * 0.45, dz = z0 + 2.35;
    K.box('light', dx, 0.72, dz, 1.6, 0.05, 0.9); for (const [a, b] of [[-0.72, -0.37], [0.72, -0.37], [-0.72, 0.37], [0.72, 0.37]]) K.box('light', dx + a, 0, dz + b, 0.06, 0.72, 0.06);
    K.block(dx - 0.8, dz - 0.45, dx + 0.8, dz + 0.45);
    for (const s of [-1, 1]) for (const a of [-0.4, 0.4]) { const cz = dz + s * 0.68; K.box('dark', dx + a, 0.43, cz, 0.44, 0.05, 0.44); K.box('dark', dx + a, 0.48, cz + s * 0.2, 0.44, 0.5, 0.05); for (const [p, q] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) K.box('dark', dx + a + p, 0, cz + q, 0.04, 0.43, 0.04); }
    // ---- living room: TV on wall A, the sofa facing it
    const tvz = (gapBed[1] + gapBath[0]) / 2, tvLen = Math.min(1.9, gapBath[0] - gapBed[1] - 0.3);
    K.box(type === 'house' ? 'dark' : 'white', xb + T / 2 + 0.22, 0, tvz, 0.44, 0.5, tvLen, true);
    const tvW = Math.min(1.5, tvLen - 0.2), tvH = tvW * 0.5625;
    K.box('black', xb + T / 2 + 0.05, 1.0, tvz, 0.05, tvH + 0.04, tvW + 0.04);
    const tv = K.plane(tvMat, tvW, tvH, V(xb + T / 2 + 0.081, 1.02 + tvH / 2, tvz), Math.PI / 2);
    const sx = xb + 3.35;
    K.box('sofa', sx, 0.08, tvz, 0.95, 0.34, 2.3, true); K.box('sofa', sx + 0.38, 0.42, tvz, 0.2, 0.5, 2.3);
    for (const s of [-1, 1]) K.box('sofa', sx, 0.08, tvz + s * 1.05, 0.95, 0.56, 0.2);
    for (const k of [-0.62, 0, 0.62]) K.box('sofa', sx - 0.06, 0.42, tvz + k, 0.72, 0.1, 0.58);
    K.box('cushion', sx + 0.22, 0.5, tvz - 0.62, 0.14, 0.38, 0.4); K.box('cushion', sx + 0.22, 0.5, tvz + 0.62, 0.14, 0.38, 0.4);
    for (const [a, b] of [[-0.4, -1.08], [0.4, -1.08], [-0.4, 1.08], [0.4, 1.08]]) K.box('dark', sx + a, 0, tvz + b, 0.05, 0.08, 0.05);
    const ctx = xb + 1.95;
    K.box('light', ctx, 0.38, tvz, 0.55, 0.05, 1.05, true); for (const [a, b] of [[-0.24, -0.48], [0.24, -0.48], [-0.24, 0.48], [0.24, 0.48]]) K.box('light', ctx + a, 0, tvz + b, 0.04, 0.38, 0.04);
    K.box('b1', ctx - 0.08, 0.43, tvz + 0.2, 0.22, 0.04, 0.16); K.cyl('white', ctx + 0.1, 0.43, tvz - 0.25, 0.05, 0.05, 0.09);
    K.plane(rugMat, 2.3, 2.9, V(ctx + 0.4, 0.006, tvz), 0, -Math.PI / 2);
    // floor lamp, plants, bookshelf, air conditioner, painting
    const lampZ = tvz - 1.45;
    K.cyl('black', sx + 0.15, 0, lampZ, 0.16, 0.16, 0.03); K.cyl('black', sx + 0.15, 0, lampZ, 0.015, 0.015, 1.55); K.cyl('shade', sx + 0.15, 1.45, lampZ, 0.22, 0.15, 0.3);
    const plant = (x, z, s = 1) => { K.cyl('pot', x, 0, z, 0.16 * s, 0.21 * s, 0.38 * s); K.block(x - 0.22 * s, z - 0.22 * s, x + 0.22 * s, z + 0.22 * s); for (let i = 0; i < 6; i++) K.ball('plant', x + Math.cos(i * 1.1) * 0.15 * s, (0.6 + (i % 3) * 0.22) * s, z + Math.sin(i * 1.1) * 0.15 * s, 0.2 * s, 1.3); };
    plant(x1 - 0.45, z1 - 0.45, 1.2); plant(xb + 0.45, z0 + 0.95, 0.9);
    if (z0 + 0.8 < gapBed[0] - 1.6) {
      const bz = (z0 + 0.9 + gapBed[0] - 0.2) / 2, bl = Math.min(1.3, gapBed[0] - z0 - 1.3);
      const bx0 = xb + T / 2; // an open bookshelf: back, sides, top, shelves
      K.box('dark', bx0 + 0.02, 0, bz, 0.04, 1.9, bl); for (const q of [-1, 1]) K.box('dark', bx0 + 0.18, 0, bz + q * (bl / 2 - 0.02), 0.36, 1.9, 0.04); K.box('dark', bx0 + 0.18, 1.88, bz, 0.36, 0.04, bl); K.block(bx0, bz - bl / 2, bx0 + 0.36, bz + bl / 2);
      for (let s = 0; s < 4; s++) { const y = 0.12 + s * 0.45; K.box('light', xb + T / 2 + 0.2, y, bz, 0.32, 0.02, bl - 0.06); let z = bz - bl / 2 + 0.06; let i = s; while (z < bz + bl / 2 - 0.1) { const w = 0.03 + ((i * 7) % 5) * 0.012, hh = 0.26 + ((i * 3) % 4) * 0.03; K.box(['b1', 'b2', 'b3', 'b4'][i % 4], xb + T / 2 + 0.2, y + 0.02, z + w / 2, 0.24, hh, w); z += w + 0.004; i++; } }
    }
    K.box('white', (doorX + x1) / 2 + 0.6, 2.2, z1 - 0.12, 0.85, 0.3, 0.22); K.box('gap', (doorX + x1) / 2 + 0.6, 2.24, z1 - 0.235, 0.7, 0.012, 0.01);
    const art = (x, y, z, ry, w, h, seed) => { const m = S({ map: tex(artCanvas(seed)), roughness: 0.7 }); K.plane(m, w, h, V(x, y, z), ry); };
    art((doorX + x1) / 2 + 0.6, 1.55, z1 - 0.015, Math.PI, 1.2, 0.8, 1);
    if (W >= 14) { // two armchairs by the glass, looking at the view
      const ax = x1 - 1.35, az0 = tvz - 2.3;
      for (const s of [-1, 1]) { const az = az0 + s * 0.75; K.box('sofa', ax, 0.1, az, 0.8, 0.32, 0.8, true); K.box('sofa', ax - 0.32, 0.42, az, 0.16, 0.48, 0.8); for (const q of [-1, 1]) K.box('sofa', ax, 0.1, az + q * 0.36, 0.8, 0.52, 0.1); K.box('cushion', ax - 0.2, 0.42, az, 0.1, 0.34, 0.36); }
      K.cyl('light', ax + 0.05, 0, az0, 0.24, 0.24, 0.5); K.block(ax - 0.2, az0 - 0.25, ax + 0.3, az0 + 0.25);
    }
    // east windows (big glass in the villa and the penthouse)
    if (type === 'penthouse' || type === 'villa') {
      const n = Math.floor((D - 0.6) / 1.6), w = (D - 0.6) / n;
      for (let i = 0; i < n; i++) win('E', z0 + 0.3 + w * (i + 0.5), w - 0.06, 0.05, H - 0.15, false);
    } else win('E', tvz, Math.min(2.4, 1.6 * t.win), 0.55, 2.3, true);
    // front door
    K.box('wood', doorX, 0, z1 - 0.03, 0.95, 2.1, 0.05); K.box('white', doorX, 2.1, z1 - 0.03, 1.1, 0.06, 0.07);
    for (const s of [-1, 1]) K.box('white', doorX + s * 0.5, 0, z1 - 0.03, 0.06, 2.1, 0.07);
    K.box('steel', doorX + 0.34, 1.0, z1 - 0.07, 0.12, 0.03, 0.04);
    K.plane(S({ color: 0x6d5a45, roughness: 1 }), 0.9, 0.55, V(doorX, 0.008, z1 - 0.45), 0, -Math.PI / 2);
    // ---- bedroom
    const bx = (x0 + xb) / 2, bl = 2.05, bwid = 1.6, bz = z0 + bl / 2 + 0.06;
    K.box('dark', bx, 0, z0 + 0.05, bwid + 0.1, 1.1, 0.08);
    K.box('dark', bx, 0.1, bz, bwid, 0.25, bl, true); K.box('linen', bx, 0.35, bz, bwid - 0.06, 0.2, bl - 0.06);
    K.box('bedding', bx, 0.52, bz + 0.25, bwid + 0.04, 0.08, bl - 0.45);
    K.box('bedding', bx, 0.18, bz + bl / 2 - 0.02, bwid + 0.04, 0.42, 0.04);
    for (const s of [-1, 1]) K.box('linen', bx + s * 0.38, 0.55, z0 + 0.32, 0.62, 0.14, 0.36);
    for (const s of [-1, 1]) {
      const nx = bx + s * (bwid / 2 + 0.32);
      K.box('dark', nx, 0, z0 + 0.3, 0.45, 0.5, 0.42, true);
      K.cyl('black', nx, 0.5, z0 + 0.3, 0.07, 0.07, 0.02); K.cyl('black', nx, 0.5, z0 + 0.3, 0.012, 0.012, 0.28); K.cyl('shade', nx, 0.72, z0 + 0.3, 0.13, 0.09, 0.18);
    }
    art(bx, 1.75, z0 + 0.015, 0, 1.3, 0.75, 2);
    K.plane(rugMat, 2.0, 1.1, V(bx, 0.006, bz + bl / 2 + 0.75), 0, -Math.PI / 2);
    const wx = x0 + 0.95;
    K.box('light', wx, 0, zb - T / 2 - 0.31, 1.8, 2.2, 0.6, true); K.box('gap', wx, 0.05, zb - T / 2 - 0.005, 0.012, 2.1, 0.01);
    for (const s of [-1, 1]) K.box('steel', wx + s * 0.07, 1.0, zb - T / 2 - 0.62, 0.02, 0.3, 0.03);
    win('W', (z0 + zb) / 2 + 0.6, 1.3, 0.95, 2.15, true);
    // ---- bathroom
    const tubZ = zb + T / 2 + 0.38;
    K.box('white', x0 + 0.88, 0, tubZ, 1.7, 0.55, 0.74, true); K.box('water', x0 + 0.88, 0.5, tubZ, 1.5, 0.06, 0.56);
    K.box('steel', x0 + 0.15, 1.9, tubZ, 0.06, 0.06, 0.3); K.cyl('steel', x0 + 0.15, 1.6, tubZ, 0.015, 0.015, 0.32);
    K.box('glass', x0 + 1.4, 0.55, tubZ, 0.02, 1.4, 0.72);
    const sinkX = x0 + 1.5;
    K.box('cab', sinkX, 0, z1 - 0.26, 0.75, 0.82, 0.46, true); K.box('white', sinkX, 0.82, z1 - 0.26, 0.78, 0.06, 0.5); K.box('steel', sinkX, 0.88, z1 - 0.06, 0.03, 0.18, 0.03);
    K.plane(mats.mirror, 0.7, 0.9, V(sinkX, 1.65, z1 - 0.02), Math.PI);
    const toX = x0 + 2.55;
    K.box('white', toX, 0, z1 - 0.32, 0.38, 0.42, 0.5, true); K.box('white', toX, 0.42, z1 - 0.12, 0.38, 0.38, 0.18); K.box('white', toX, 0.42, z1 - 0.36, 0.4, 0.03, 0.46);
    K.box('steel', x0 + 0.04, 1.2, z1 - 1.2, 0.03, 0.03, 0.6); K.box('cushion', x0 + 0.06, 0.65, z1 - 1.2, 0.03, 0.55, 0.45);
    // ---- lamps
    const pend = (x, z, len = 0.5) => { K.cyl('black', x, H - len, z, 0.006, 0.006, len); K.cyl('shade', x, H - len - 0.18, z, 0.26, 0.12, 0.2); K.cyl('glow', x, H - len - 0.185, z, 0.2, 0.2, 0.005); };
    const lampPos = [[xb + 2.2, tvz, 7], [dx, dz, 6], [bx, (z0 + zb) / 2 + 0.6, 4.5], [(x0 + xb) / 2, (zb + z1) / 2, 3.2]];
    for (const [x, z] of lampPos) pend(x, z, type === 'penthouse' ? 0.7 : 0.45);
    const group = new THREE.Group();
    K.build(group);
    scene.add(group);
    // lights
    const hemi = new THREE.HemisphereLight(0xfff6ea, 0xd9cbb4, 1.2); scene.add(hemi); // light bouncing up from the floor keeps the ceiling bright
    const sun = new THREE.DirectionalLight(0xfff0dc, 1.0); sun.position.set(x1 + 4, H + 2, z0 - 2); sun.target.position.set(0, 0, 0); scene.add(sun, sun.target);
    const lamps = lampPos.map(([x, z, i]) => { const l = new THREE.PointLight(0xffd9a8, i, 0, 2); l.position.set(x, H - 0.8, z); l.userData.base = i; scene.add(l); return l; });
    // things you can use
    const spots = [
      { x: doorX, z: z1 - 0.7, k: 'out', label: '🚪 Go outside' },
      { x: bx + bwid / 2 + 0.35, z: bz + 0.5, k: 'sleep', label: '🛏️ Sleep' },
      { x: ctx + 0.5, z: tvz - 0.7, k: 'tv', label: '📺 Watch TV' },
      { x: wx, z: zb - T / 2 - 1.0, k: 'clothes', label: '👕 Change clothes' },
      { x: fx - 0.1, z: z0 + 1.25, k: 'fridge', label: '🥤 Have a cold lemonade' },
      { x: x0 + 0.9, z: tubZ + 0.75, k: 'shower', label: '🚿 Have a shower' },
    ];
    const H2 = { type, t, scene, solid: K.solid, spots, extras: null, extraSolid: [], extraSpots: [], start: { x: doorX, z: z1 - 0.9 }, viewTex, viewMat, tvTex, tvMat, tv, hemi, sun, lamps, mats, time: null };
    this.cache.set(type, H2);
    return H2;
  }

  // a business: counter, shelves, tables or sofas (or a car to wash); your workers are added when you come in
  shopInside(type, t, scene, mats, K, floorMat, viewMat, viewTex, tvTex, tvMat) {
    const { W, D, H } = t, x0 = -W / 2, x1 = W / 2, z0 = -D / 2, z1 = D / 2, T = 0.16, k = t.shop;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    K.plane(floorMat, W, D, V(0, 0, 0), 0, -Math.PI / 2); K.plane(mats.ceil, W, D, V(0, H, 0), 0, Math.PI / 2);
    K.box('wall', 0, 0, z0 - T / 2, W + 2 * T, H, T, true); K.box('wall', 0, 0, z1 + T / 2, W + 2 * T, H, T, true);
    K.box('wall', x0 - T / 2, 0, 0, T, H, D, true); K.box('wall', x1 + T / 2, 0, 0, T, H, D, true);
    K.box('accent', 0, 0, z0 + 0.01, W, 0.1, 0.02); K.box('accent', 0, 0, z1 - 0.01, W, 0.1, 0.02);
    // big shop windows each side of the door, and on the sides
    const win = (side, c, w, y0, y1) => {
      const h = y1 - y0, y = (y0 + y1) / 2;
      if (side === 'S') K.plane(viewMat, w, h, V(c, y, z1 - 0.012), Math.PI, 0, [0.1 + (c + W / 2) / W * 0.35, 0.1 + (c + w + W / 2) / W * 0.35, 0.15, 0.75]);
      else if (side === 'E') K.plane(viewMat, w, h, V(x1 - 0.012, y, c), -Math.PI / 2, 0, [0.55, 0.85, 0.15, 0.75]);
      else K.plane(viewMat, w, h, V(x0 + 0.012, y, c), Math.PI / 2, 0, [0.6, 0.9, 0.15, 0.75]);
      const put = (along, yb, hh, ww) => { if (side === 'S') K.box('white', along, yb, z1 - 0.05, ww, hh, 0.1); else if (side === 'E') K.box('white', x1 - 0.05, yb, along, 0.1, hh, ww); else K.box('white', x0 + 0.05, yb, along, 0.1, hh, ww); };
      put(c, y1, 0.07, w + 0.14); put(c, y0 - 0.07, 0.07, w + 0.14); put(c - w / 2 - 0.035, y0, h, 0.07); put(c + w / 2 + 0.035, y0, h, 0.07);
    };
    if (k !== 'carwash') { win('S', -W / 4 - 0.3, W / 2 - 2, 0.6, 2.6); win('S', W / 4 + 0.3, W / 2 - 2, 0.6, 2.6); }
    win('E', 0.5, D / 2, 0.9, 2.5); win('W', 0.5, D / 2, 0.9, 2.5);
    // the door (south, in the middle)
    K.box('glass', 0, 0, z1 - 0.03, 1.4, 2.3, 0.04); K.box('steel', 0, 2.3, z1 - 0.03, 1.5, 0.08, 0.08); K.box('steel', 0, 0, z1 - 0.03, 0.04, 2.3, 0.05);
    // the name over the shelves
    const nc = document.createElement('canvas'); nc.width = 512; nc.height = 96; const g = nc.getContext('2d');
    g.fillStyle = '#' + t.accent.toString(16).padStart(6, '0'); g.fillRect(0, 0, 512, 96); g.fillStyle = '#fff'; g.font = 'bold 50px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(this.bizName || 'WELCOME', 256, 50);
    const nameMat = new THREE.MeshBasicMaterial({ map: tex(nc), toneMapped: false });
    const workSpots = [];
    if (k === 'carwash') {
      // a car on the washing bay, hoses, a small office counter in the corner
      K.box('gap', 0, 0.002, 0, 4.2, 0.004, 7, false); K.box('neon2', -2.3, 0.004, 0, 0.08, 0.004, 7); K.box('neon2', 2.3, 0.004, 0, 0.08, 0.004, 7);
      for (const sx of [-3.2, 3.2]) { K.box('steel', sx, 0, -2.5, 0.3, 2.4, 0.3, true); K.box('steel', sx, 2.3, 0, 0.3, 0.2, 5.2); K.cyl('accent', sx, 1.0, -2.5, 0.25, 0.25, 0.9); }
      K.block(-2.2, -1.1, 2.2, 1.1);
      K.box('cab', x1 - 1.6, 0, z0 + 1.0, 2.4, 1.05, 0.7, true); K.box('top', x1 - 1.6, 1.05, z0 + 1.0, 2.5, 0.05, 0.8);
      K.box('black', x1 - 1.2, 1.1, z0 + 1.0, 0.4, 0.3, 0.3);
      K.plane(nameMat, 4, 0.75, V(0, H - 0.8, z0 + 0.02), 0);
      workSpots.push([x1 - 1.6, z0 + 0.45, Math.PI], [-2.9, 0.8, -Math.PI / 2], [2.9, -0.8, Math.PI / 2], [-1.2, 2.6, Math.PI], [1.4, -2.6, 0], [2.9, 1.6, Math.PI / 2], [-2.9, -1.6, -Math.PI / 2], [0.3, 3.1, Math.PI], [-0.5, -3.1, 0]);
      this.carGeo = this.carGeo || null;
    } else {
      // the counter across the room, shelves behind it
      const cz = z0 + 2.0, cl = Math.min(W - 3, 7);
      K.box('cab', 0, 0, cz, cl, 1.0, 0.7, true); K.box('top', 0, 1.0, cz, cl + 0.1, 0.05, 0.8);
      K.box('accent', 0, 0.3, cz + 0.36, cl, 0.12, 0.02);
      K.box('black', -cl / 2 + 0.6, 1.05, cz, 0.45, 0.32, 0.35); K.box('neon2', -cl / 2 + 0.6, 1.25, cz + 0.18, 0.3, 0.12, 0.01); // the till
      K.box('wood', 0, 0, z0 + 0.25, W - 0.6, 2.3, 0.4); // the back shelves
      const goods = ['b1', 'b2', 'b3', 'b4', 'red', 'gold', 'neon2'];
      for (let r = 0; r < 4; r++) { const y = 0.5 + r * 0.45; K.box('light', 0, y, z0 + 0.52, W - 0.8, 0.03, 0.12); for (let i = 0; i < 26; i++) K.box(goods[(i * 3 + r * 5) % goods.length], -W / 2 + 0.6 + i * ((W - 1.2) / 26), y + 0.03, z0 + 0.5, 0.18, 0.22 + ((i + r) % 3) * 0.06, 0.12); }
      K.plane(nameMat, 4, 0.75, V(0, 2.75, z0 + 0.47), 0);
      if (k === 'cafe' || k === 'beachbar' || k === 'bakery') {
        K.box('steel', cl / 2 - 0.8, 1.05, cz - 0.05, 0.6, 0.5, 0.45); K.box('black', cl / 2 - 0.8, 1.3, cz + 0.18, 0.4, 0.1, 0.02); // coffee machine
        K.box('glass', 0.8, 1.05, cz, 1.6, 0.45, 0.6); for (let i = 0; i < 8; i++) K.box(k === 'bakery' ? 'gold' : 'b3', 0.2 + (i % 4) * 0.4, 1.08, cz - 0.12 + Math.floor(i / 4) * 0.24, 0.26, 0.08, 0.16);
        for (const [tx, tz] of [[-3, 1], [0, 1.4], [3, 1], [-3, 3], [3, 3]]) {
          if (Math.abs(tx) > W / 2 - 1) continue;
          K.cyl('white', tx, 0.72, tz, 0.45, 0.45, 0.04); K.cyl('black', tx, 0, tz, 0.05, 0.05, 0.72); K.block(tx - 0.45, tz - 0.45, tx + 0.45, tz + 0.45);
          for (const a of [0, Math.PI]) { const cx = tx + Math.cos(a) * 0.75; K.box('accent', cx, 0.44, tz, 0.42, 0.05, 0.42); K.box('accent', cx + Math.cos(a) * 0.19, 0.49, tz, 0.04, 0.45, 0.42); for (const [p, q] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) K.box('black', cx + p, 0, tz + q, 0.03, 0.44, 0.03); }
          workSpots.push([tx + 0.6, tz - 0.75, Math.PI * 0.75]);
        }
      } else if (k === 'kiosk') {
        for (const sx of [-2.2, 2.2]) { K.box('wood', sx, 0, 1.4, 0.5, 1.6, 2.4, true); for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) K.box(goods[(i + r * 2) % goods.length], sx + (i % 2 ? 0.27 : -0.27), 0.3 + r * 0.5, 0.4 + (i / 9) * 2.0, 0.06, 0.3, 0.2); }
        K.box('steel', x1 - 0.5, 0, z0 + 1.2, 0.8, 1.9, 0.7, true); K.box('glass', x1 - 0.86, 0.1, z0 + 1.2, 0.02, 1.7, 0.6); // drinks fridge
        workSpots.push([0, 1.4, Math.PI], [-1.3, 2.7, Math.PI]);
      } else { // hotel lobby: sofas, plants, a rug, lift doors
        for (const sx of [-3.5, 3.5]) { K.box('sofa', sx, 0.1, 2.0, 2.2, 0.35, 0.85, true); K.box('sofa', sx, 0.45, 2.38, 2.2, 0.5, 0.15); K.cyl('pot', sx + 1.6, 0, 0.6, 0.25, 0.3, 0.5); K.ball('plant', sx + 1.6, 0.95, 0.6, 0.42, 1.2); K.block(sx + 1.3, 0.3, sx + 1.9, 0.9); }
        K.cyl('light', 0, 0, 2.2, 0.55, 0.55, 0.42); K.block(-0.55, 1.65, 0.55, 2.75);
        for (const sx of [-W / 2 + 1.0, W / 2 - 1.0]) { K.box('steel', sx, 0, z0 + 0.05, 1.2, 2.3, 0.06); K.box('gap', sx, 0, z0 + 0.09, 0.02, 2.3, 0.02); }
        workSpots.push([-1.2, 3.3, Math.PI], [1.6, 0.5, Math.PI]);
      }
      workSpots.unshift([-1.8, z0 + 1.15, 0], [1.4, z0 + 1.15, 0], [-0.2, z0 + 1.15, 0]); // behind the counter
    }
    // lamps
    const lampPos = [[-W / 4, -D / 4, 6], [W / 4, -D / 4, 6], [-W / 4, D / 4, 6], [W / 4, D / 4, 6]];
    for (const [x, z] of lampPos) { K.cyl('black', x, H - 0.5, z, 0.006, 0.006, 0.5); K.cyl('shade', x, H - 0.68, z, 0.3, 0.14, 0.2); K.cyl('glow', x, H - 0.685, z, 0.24, 0.24, 0.005); }
    const group = new THREE.Group(); K.build(group); scene.add(group);
    const hemi = new THREE.HemisphereLight(0xfff6ea, 0xd9cbb4, 1.2); scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff0dc, 1.0); sun.position.set(x1 + 4, H + 2, z1 + 3); sun.target.position.set(0, 0, 0); scene.add(sun, sun.target);
    const lamps = lampPos.map(([x, z, i]) => { const l = new THREE.PointLight(0xffd9a8, i, 0, 2); l.position.set(x, H - 0.9, z); l.userData.base = i; scene.add(l); return l; });
    const spots = [{ x: 0, z: z1 - 0.7, k: 'out', label: '🚪 Go outside' }, { x: k === 'carwash' ? x1 - 1.6 : -Math.min(W - 3, 7) / 2 + 0.6, z: k === 'carwash' ? z0 + 1.9 : z0 + 2.9, k: 'till', label: '📋 How is business?' }];
    const H2 = { type, t, scene, solid: K.solid, spots, extras: null, extraSolid: [], extraSpots: [], start: { x: 0, z: z1 - 0.9 }, viewTex, viewMat, tvTex, tvMat, tv: null, hemi, sun, lamps, mats, time: null, workSpots, shop: k };
    this.cache.set(type, H2);
    return H2;
  }
  // your workers at their places, customers too
  placeWorkers(b) {
    const h = this.inside;
    if (h.extras) { h.scene.remove(h.extras); h.extras.traverse((o) => { if (o.geometry && !o.userData.shared) o.geometry.dispose(); }); }
    h.extras = new THREE.Group(); h.extraSolid = []; h.extraSpots = []; this.workers = [];
    const box = (g, mat, w, hh, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), mat); m.position.set(x, y, z); g.add(m); return m; };
    const M = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 });
    const uniform = M(h.t.accent), skins = [0xc99272, 0xe0b18f, 0x8d5a3b, 0xf0c8a8], hair = M(0x2e2219), pants = M(0x2a2f3a);
    const person = (x, z, ry, shirt, i) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry;
      const skin = M(skins[i % skins.length]);
      box(g, pants, 0.15, 0.86, 0.15, -0.09, 0.43, 0); box(g, pants, 0.15, 0.86, 0.15, 0.09, 0.43, 0);
      const body = box(g, shirt, 0.42, 0.6, 0.24, 0, 1.17, 0);
      const armL = new THREE.Group(); armL.position.set(-0.27, 1.45, 0); box(armL, shirt, 0.11, 0.6, 0.11, 0, -0.3, 0); g.add(armL);
      const armR = new THREE.Group(); armR.position.set(0.27, 1.45, 0); box(armR, shirt, 0.11, 0.6, 0.11, 0, -0.3, 0); g.add(armR);
      box(g, skin, 0.22, 0.24, 0.22, 0, 1.6, 0); box(g, hair, 0.24, 0.08, 0.24, 0, 1.75, 0);
      h.extras.add(g);
      return { g, armL, armR, body, ph: i * 1.7 };
    };
    const staff = ['You'].concat(b.staff || []).slice(1);
    staff.forEach((name, i) => {
      const sp = h.workSpots[i % h.workSpots.length]; if (!sp || i >= h.workSpots.length) return;
      const w = person(sp[0], sp[1], sp[2], uniform, i); w.name = name; this.workers.push(w);
      h.extraSolid.push([sp[0] - 0.3, sp[1] - 0.3, sp[0] + 0.3, sp[1] + 0.3]);
      h.extraSpots.push({ x: sp[0] - Math.sin(sp[2]) * 0.9, z: sp[1] - Math.cos(sp[2]) * 0.9, k: 'worker', name, label: `💬 Talk to ${name}` });
    });
    // customers: more when more people work here
    const nC = Math.min(5, 1 + Math.floor(staff.length / 2));
    const cust = h.shop === 'carwash' ? [] : [[-0.6, -h.t.D / 2 + 3.1, Math.PI], [0.6, -h.t.D / 2 + 3.4, Math.PI], [-2.4, 2.4, 0.5], [2.6, 2.2, -0.4], [0.2, 3.2, 3.0]];
    for (let i = 0; i < Math.min(nC, cust.length); i++) { const c = cust[i]; this.workers.push(person(c[0], c[1], c[2], M([0xe07a3f, 0x3aa36b, 0xf2c94c, 0xb45cc4, 0xf4f1ea][i]), i + 3)); h.extraSolid.push([c[0] - 0.3, c[1] - 0.3, c[0] + 0.3, c[1] + 0.3]); }
    // the car being washed
    if (h.shop === 'carwash' && this.carMesh) { const m = this.carMesh(); m.position.set(0, 0, 0); m.rotation.y = Math.PI / 2; h.extras.add(m); }
    h.scene.add(h.extras);
  }
  enterBiz(b, time) {
    this.bizName = b.n.toUpperCase();
    const h = this.get('biz_' + b.id);
    this.inside = h; this.house = b;
    this.pos.set(h.start.x, h.start.z); this.yaw = 0; this.pitch = -0.08;
    this.setTime(time);
    this.placeWorkers(b);
    this.sound.door();
  }

  // ---------------------------------------------------------------- in and out
  enter(house, time) {
    const h = this.get(house.t);
    this.inside = h; this.house = house;
    this.pos.set(h.start.x, h.start.z); this.yaw = 0; this.pitch = -0.05;
    this.setTime(time);
    this.channel = -1; this.setTV(-1);
    this.workers = null;
    this.placeFurniture();
    this.sound.door();
  }
  // the things you bought for this house (delivered by the van)
  placeFurniture() {
    const h = this.inside, house = this.house; if (!h) return;
    if (h.extras) { h.scene.remove(h.extras); h.extras.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.userData.own) o.material.dispose(); }); }
    h.extras = new THREE.Group(); h.extraSolid = []; h.extraSpots = [];
    const list = this.furniture ? this.furniture(house.id) : [];
    if (list.length) {
      const K = new Kit(h.mats), spots = homeSpots(house.t);
      for (const f of list) {
        const sp = spots.find((q) => q.id === f.spot); if (!sp || !ITEMS[f.item]) continue;
        K.place(sp.x, sp.z, sp.ry, () => buildItem(K, f.item, h));
        const it = ITEMS[f.item];
        if (it.use) { const d = f.item === 'piano' || f.item === 'gaming' ? 1.25 : 0.95; h.extraSpots.push({ x: sp.x - Math.sin(sp.ry) * d, z: sp.z - Math.cos(sp.ry) * d, k: 'item', item: f.item, label: it.use }); }
      }
      K.build(h.extras); h.extraSolid = K.solid;
    }
    h.scene.add(h.extras);
  }
  exit() { this.inside = null; this.sound.door(); }
  setTime(time) {
    this.time = time;
    const h = this.inside; if (!h || h.time === time) return;
    h.time = time;
    const c = viewCanvas(h.t.view, time); h.viewTex.image = c; h.viewTex.needsUpdate = true;
    const lampK = { morning: 0.15, day: 0.08, sunset: 0.75, night: 1 }[time];
    h.lamps.forEach((l) => { l.intensity = l.userData.base * lampK; });
    h.mats.glow.color.setRGB(1, 0.94, 0.8).multiplyScalar(0.35 + 0.65 * lampK);
    h.mats.shade.emissive.setRGB(0.5, 0.42, 0.3).multiplyScalar(lampK);
    h.hemi.intensity = { morning: 1.5, day: 1.7, sunset: 1.0, night: 0.45 }[time];
    h.hemi.color.set({ morning: 0xfff0dc, day: 0xf4f6fa, sunset: 0xffd6b8, night: 0x9aa8d0 }[time]);
    h.sun.intensity = { morning: 1.3, day: 1.1, sunset: 0.8, night: 0.12 }[time];
    h.sun.color.set({ morning: 0xffe2b8, day: 0xfff4e4, sunset: 0xffa868, night: 0xa9bfff }[time]);
    this.exposure = { morning: 1.0, day: 0.95, sunset: 1.05, night: 1.15 }[time];
  }
  setTV(ch) {
    const h = this.inside; if (!h) return;
    const news = this.news();
    this.line = news[Math.floor(Math.random() * news.length)];
    h.tvTex.image = tvCanvas(ch, this.line); h.tvTex.needsUpdate = true;
  }

  // ---------------------------------------------------------------- walking
  update(dt, inp) {
    const h = this.inside; if (!h) return;
    this.yaw -= inp.lookX; this.pitch = Math.max(-1.4, Math.min(1.4, this.pitch - inp.lookY));
    const sp = inp.run ? 3.6 : 2.0;
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
    let vx = (fx * inp.y + rx * inp.x) * sp, vz = (fz * inp.y + rz * inp.x) * sp;
    const before = this.pos.clone();
    this.pos.x += vx * dt; this.pos.y += vz * dt;
    for (let it = 0; it < 2; it++) for (const [a, b, c, d] of h.solid.concat(h.extraSolid)) {
      const px = Math.max(a, Math.min(c, this.pos.x)), pz = Math.max(b, Math.min(d, this.pos.y));
      const ex = this.pos.x - px, ez = this.pos.y - pz, dd = Math.hypot(ex, ez);
      if (dd < R) {
        if (dd > 1e-6) { this.pos.x = px + ex / dd * R; this.pos.y = pz + ez / dd * R; }
        else { // inside the box: out by the shortest way
          const o = [[this.pos.x - a, -1, 0], [c - this.pos.x, 1, 0], [this.pos.y - b, 0, -1], [d - this.pos.y, 0, 1]].sort((p, q) => p[0] - q[0])[0];
          this.pos.x += o[1] * (o[0] + R); this.pos.y += o[2] * (o[0] + R);
        }
      }
    }
    const moved = this.pos.distanceTo(before);
    if (moved > 0.001) {
      const b0 = Math.floor(this.phase / Math.PI);
      this.phase += moved / (inp.run ? 1.15 : 0.75) * Math.PI;
      if (Math.floor(this.phase / Math.PI) !== b0) this.sound.step(h.t.floor === 'marble' || h.t.floor === 'terracotta' ? 9 : 5, inp.run);
    }
    if (this.workers) { const tt = performance.now() / 1000; for (const w of this.workers) { w.armR.rotation.x = -0.6 + Math.sin(tt * 3 + w.ph) * 0.5; w.armL.rotation.x = Math.sin(tt * 2 + w.ph) * 0.15; w.body.position.y = 1.17 + Math.sin(tt * 4 + w.ph) * 0.01; } }
    const bob = moved > 0.001 ? Math.sin(this.phase * 2) * 0.025 : 0;
    this.camera.position.set(this.pos.x, 1.62 + bob, this.pos.y);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    this.camera.updateMatrixWorld();
  }
  // the thing in front of you within reach
  near() {
    const h = this.inside; if (!h) return null;
    let best = null, bd = 1.3;
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    for (const s of h.spots.concat(h.extraSpots)) {
      const dx = s.x - this.pos.x, dz = s.z - this.pos.y, d = Math.hypot(dx, dz);
      if (d < bd && (d < 0.6 || (dx * fx + dz * fz) / d > -0.2)) { bd = d; best = s; }
    }
    return best;
  }
  prompt() { const s = this.near(); return s ? s.label : null; }
  useItem(id) {
    const tune = (notes, step = 0.22, type = 'triangle') => notes.forEach((f, i) => this.sound.tone(f, step * 0.95, 0.08, type, i * step));
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    const say = {
      armchair: () => 'Ahh, so comfy. 😌', rocker: () => 'Rock... rock... so relaxing. 😌',
      shelf: () => `📖 You read: "${pick(['The history of Limassol', 'Cyprus cooking with halloumi', 'Fast cars of the world', 'The legend of Aphrodite'])}"`,
      aquarium: () => '🐠 The fish come up to eat. Blub blub!', teddy: () => '🧸 Big hug! You feel happy.',
      piano: () => { tune([523, 587, 659, 698, 784, 698, 659, 587, 523], 0.2, 'sine'); return '🎹 You play a nice tune'; },
      bigtv: () => { this.channel = (this.channel + 1) % CHANNELS.length; this.setTV(this.channel); return `📺 ${this.channel === 0 ? this.line : CHANNELS[this.channel]}`; },
      gaming: () => { tune([659, 784, 1046], 0.12, 'square'); return pick(['🎮 You won the race! 🏆', '🎮 Level complete! ⭐⭐⭐', '🎮 New high score!']); },
      arcade: () => { tune([392, 523, 659, 784, 1046], 0.1, 'square'); return `🕹️ Score: ${(1000 + Math.floor(Math.random() * 90000)).toLocaleString('en')}!`; },
      speakers: () => { tune([440, 494, 523, 587, 523, 494, 440, 392, 440, 523, 659, 587], 0.18, 'sawtooth'); return '🔊 Music! Time to dance 💃'; },
      drinks: () => '🥤 A cold drink. Perfect on a hot day.', bike: () => '🚴 You cycle for a while. 50 calories gone! 💪',
    }[id];
    if (say) this.ui.flash(say());
  }
  // E: use what is in front of you; returns 'out' when you leave
  act() {
    const s = this.near(); if (!s) return null;
    if (s.k === 'out') return 'out';
    if (s.k === 'item') { this.useItem(s.item); return 'item'; }
    if (s.k === 'worker') { this.ui.flash(`💬 ${s.name}: ${['Busy day, boss! 💪', 'The customers love this place! 😄', 'We are working hard for you, boss!', 'Can I have a coffee break? Just kidding! 😅', 'Everything is under control here!'][Math.floor(Math.random() * 5)]}`); return 'worker'; }
    if (s.k === 'till') { if (this.bizInfo) this.ui.flash(this.bizInfo(this.house)); this.sound.cash(); return 'till'; }
    if (s.k === 'sleep') { if (this.onSleep) this.onSleep(); }
    else if (s.k === 'tv') { this.channel = (this.channel + 1) % CHANNELS.length; this.setTV(this.channel); this.sound.click(); this.ui.flash(this.channel === 0 ? `📺 ${this.line}` : `📺 ${CHANNELS[this.channel]}`); }
    else if (s.k === 'clothes') { this.shirt = (this.shirt + 1) % SHIRTS.length; this.store.set('shirt', this.shirt); this.applyShirt(); this.sound.door(); this.ui.flash(`👕 New shirt: ${SHIRTS[this.shirt][1]}. You'll see it outside (C: view from behind)`); }
    else if (s.k === 'fridge') { this.sound.door(); this.ui.flash('🥤 Ahh, a cold lemonade with Cyprus lemons 🍋'); }
    else if (s.k === 'shower') { this.sound.splash(); this.ui.flash('🚿 Fresh and clean! Ready for Limassol'); }
    return s.k;
  }
}
