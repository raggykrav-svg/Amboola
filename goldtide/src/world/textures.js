// Procedural textures drawn on canvases at boot: roads, sidewalks, facades (day + night windows), roofs,
// neon signs and billboards for invented brands, foliage and water normals. No image files ship with the game.
import * as THREE from 'three';
import { ROAD_KINDS } from './roads.js';
import { Rng } from '../core/rng.js';

const cache = new Map();
let anisotropy = 4;
export function setAnisotropy(a) { anisotropy = a; }

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function tex(c, { repeat = true, srgb = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = anisotropy;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
function noise(ctx, w, h, amt, rng, size = 1, colors = ['#000', '#fff']) {
  for (let i = 0; i < w * h * amt; i++) {
    ctx.globalAlpha = rng.range(0.03, 0.12);
    ctx.fillStyle = rng.pick(colors);
    ctx.fillRect(rng.range(0, w), rng.range(0, h), size, size);
  }
  ctx.globalAlpha = 1;
}
const memo = (key, fn) => { if (!cache.has(key)) cache.set(key, fn()); return cache.get(key); };

// ---------------------------------------------------------------- roads
// u runs across the asphalt (0..1 = full width), v runs along it: one texture repeat = 16 m.
export function roadTexture(kind, lanes) {
  return memo(`road_${kind}_${lanes}`, () => {
    const K = ROAD_KINDS[kind], W = 256, H = 512;
    const c = canvas(W, H), g = c.getContext('2d'), rng = new Rng(kind.length * 31 + lanes);
    const total = 2 * (lanes * K.lane + K.shoulder);
    const px = m => (m / total) * W;
    const dirt = kind === 'dirt', runway = kind === 'runway';
    g.fillStyle = dirt ? '#8a7356' : runway ? '#8c8a84' : '#4b4a48';
    g.fillRect(0, 0, W, H);
    noise(g, W, H, 0.5, rng, 2, dirt ? ['#5a4a36', '#b39a74'] : ['#2c2b2a', '#6d6a66']);
    if (dirt) {
      g.fillStyle = 'rgba(70,55,38,0.35)';
      g.fillRect(px(total * 0.22), 0, px(0.7), H); g.fillRect(px(total * 0.72), 0, px(0.7), H);
      return tex(c);
    }
    // tar seams and patches
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(30,30,30,0.35)'; g.fillRect(rng.range(0, W), rng.range(0, H), rng.range(20, 60), rng.range(10, 40)); }
    const line = (m, w, color, dash) => {
      g.fillStyle = color;
      if (!dash) g.fillRect(px(m) - px(w) / 2, 0, px(w), H);
      else for (let y = 0; y < H; y += H / 4) g.fillRect(px(m) - px(w) / 2, y, px(w), H / 8);
    };
    const yellow = '#d9b23a', white = '#e8e6df';
    if (runway) {
      line(total / 2, 0.9, white, true); line(1.2, 0.5, white); line(total - 1.2, 0.5, white);
      return tex(c);
    }
    if (kind === 'track') { line(0.6, 0.4, white); line(total - 0.6, 0.4, white); return tex(c); }
    const mid = total / 2;
    if (kind === 'rural') line(mid, 0.14, yellow, true);
    else { line(mid - 0.15, 0.12, yellow); line(mid + 0.15, 0.12, yellow); }
    for (let k = 1; k < lanes; k++) { line(mid - k * K.lane, 0.14, white, true); line(mid + k * K.lane, 0.14, white, true); }
    line(K.shoulder + 0.05, 0.14, white); line(total - K.shoulder - 0.05, 0.14, white);
    return tex(c);
  });
}
export function intersectionTexture() {
  return memo('xing', () => {
    const c = canvas(256, 256), g = c.getContext('2d'), rng = new Rng(9);
    g.fillStyle = '#4b4a48'; g.fillRect(0, 0, 256, 256);
    noise(g, 256, 256, 0.5, rng, 2, ['#2c2b2a', '#6d6a66']);
    return tex(c);
  });
}
export function crosswalkTexture() {
  return memo('crosswalk', () => {
    const c = canvas(128, 128), g = c.getContext('2d');
    g.clearRect(0, 0, 128, 128);
    g.fillStyle = 'rgba(232,230,223,0.92)';
    for (let x = 4; x < 128; x += 24) g.fillRect(x, 0, 13, 128);
    const t = tex(c); return t;
  });
}
export function sidewalkTexture() {
  return memo('sidewalk', () => {
    const c = canvas(256, 256), g = c.getContext('2d'), rng = new Rng(4);
    g.fillStyle = '#b9b4a8'; g.fillRect(0, 0, 256, 256);
    noise(g, 256, 256, 0.4, rng, 2, ['#8f8a80', '#d9d4c8']);
    g.strokeStyle = 'rgba(80,76,70,0.45)'; g.lineWidth = 2;
    for (let i = 0; i <= 256; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); }
    return tex(c);
  });
}

// ---------------------------------------------------------------- facades
// Each facade texture is a tile `cols` windows wide and `rows` floors tall; tileW / tileH in meters.
export const FACADES = {
  glass: { cols: 6, rows: 6, tileW: 12, tileH: 21, wall: '#e8eef0', win: '#3d5a6c', frame: 0.04, gap: 0.02, lit: 0.42, glassy: true },
  office: { cols: 4, rows: 4, tileW: 12, tileH: 14, wall: '#f0ece4', win: '#2f3d48', frame: 0.18, gap: 0.12, lit: 0.35 },
  stucco: { cols: 3, rows: 3, tileW: 9, tileH: 9.6, wall: '#ffffff', win: '#33475a', frame: 0.28, gap: 0.22, lit: 0.3, band: true },
  stucco_old: { cols: 3, rows: 3, tileW: 9, tileH: 10.5, wall: '#ffffff', win: '#2d3742', frame: 0.33, gap: 0.2, lit: 0.28, arch: true },
  stucco_flat: { cols: 2, rows: 2, tileW: 6, tileH: 6.4, wall: '#ffffff', win: '#283848', frame: 0.34, gap: 0.25, lit: 0.34, shutters: true },
  brick: { cols: 3, rows: 3, tileW: 9, tileH: 10.2, wall: '#ffffff', win: '#26323c', frame: 0.3, gap: 0.2, lit: 0.36, bricks: true },
  shophouse: { cols: 3, rows: 3, tileW: 8, tileH: 9.6, wall: '#ffffff', win: '#2a3440', frame: 0.25, gap: 0.2, lit: 0.48, ac: true },
  concrete: { cols: 4, rows: 3, tileW: 14, tileH: 10.5, wall: '#ffffff', win: '#2f3a42', frame: 0.08, gap: 0.42, lit: 0.25, strip: true },
  stone: { cols: 3, rows: 2, tileW: 12, tileH: 10, wall: '#ffffff', win: '#33404c', frame: 0.36, gap: 0.12, lit: 0.18, arch: true },
  corrugated: { cols: 1, rows: 1, tileW: 10, tileH: 8, wall: '#ffffff', win: null, ribs: true, lit: 0 },
  wood: { cols: 2, rows: 2, tileW: 8, tileH: 7, wall: '#ffffff', win: '#2c3a44', frame: 0.36, gap: 0.3, lit: 0.3, planks: true },
  house: { cols: 2, rows: 1, tileW: 8, tileH: 3.4, wall: '#ffffff', win: '#33465a', frame: 0.3, gap: 0.3, lit: 0.45 },
  villa: { cols: 2, rows: 1, tileW: 9, tileH: 4, wall: '#ffffff', win: '#3a5468', frame: 0.18, gap: 0.12, lit: 0.55 },
  mall: { cols: 1, rows: 1, tileW: 20, tileH: 14, wall: '#ffffff', win: null, bandOnly: true, lit: 0 },
  bigbox: { cols: 1, rows: 1, tileW: 24, tileH: 12, wall: '#ffffff', win: null, bandOnly: true, lit: 0 },
  hotel: { cols: 3, rows: 3, tileW: 10, tileH: 9.3, wall: '#ffffff', win: '#3f6070', frame: 0.12, gap: 0.1, lit: 0.45, balcony: true },
  motel: { cols: 3, rows: 1, tileW: 10, tileH: 3.6, wall: '#ffffff', win: '#3a4c58', frame: 0.3, gap: 0.3, lit: 0.5, doors: true },
  storefront: { cols: 2, rows: 1, tileW: 8, tileH: 4.5, wall: '#ffffff', win: '#2f3c46', frame: 0.25, gap: 0.25, lit: 0.45, planks: true },
};

function drawFacade(spec, night) {
  const S = 512, c = canvas(S, S), g = c.getContext('2d'), rng = new Rng(spec.cols * 97 + spec.rows * 13 + (night ? 7 : 0));
  g.fillStyle = night ? '#000' : spec.wall; g.fillRect(0, 0, S, S);
  if (!night) {
    noise(g, S, S, 0.3, rng, 2, ['#c8c2b8', '#ffffff']);
    if (spec.bricks) {
      g.fillStyle = 'rgba(120,60,40,0.18)';
      for (let y = 0; y < S; y += 8) for (let x = (y / 8) % 2 ? 0 : 10; x < S; x += 20) g.fillRect(x, y, 18, 6);
    }
    if (spec.planks) { g.strokeStyle = 'rgba(80,60,40,0.18)'; for (let y = 0; y < S; y += 12) { g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); } }
    if (spec.ribs) { for (let x = 0; x < S; x += 16) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(x, 0, 6, S); g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(x + 7, 0, 3, S); } }
    if (spec.bandOnly) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, S * 0.1, S, S * 0.06); g.fillRect(0, S * 0.92, S, S * 0.08); }
  }
  if (!spec.win) return c;
  const cw = S / spec.cols, rh = S / spec.rows;
  for (let r = 0; r < spec.rows; r++) for (let k = 0; k < spec.cols; k++) {
    const x = k * cw, y = r * rh;
    const fx = cw * spec.frame, fy = rh * (spec.gap + 0.08);
    let wx = x + fx, wy = y + fy * 0.6, ww = cw - fx * 2, wh = rh - fy * 1.4;
    if (spec.glassy) { wx = x + cw * 0.02; ww = cw * 0.96; wy = y + rh * 0.06; wh = rh * 0.86; }
    if (spec.strip) { wx = x; ww = cw; }
    if (night) {
      const on = rng.next() < spec.lit;
      if (on) {
        const warm = rng.next() < 0.7;
        g.fillStyle = warm ? `hsl(${rng.range(32, 46)},${rng.range(60, 90)}%,${rng.range(55, 75)}%)` : `hsl(${rng.range(180, 210)},40%,${rng.range(65, 85)}%)`;
        g.fillRect(wx, wy, ww, wh);
        g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(wx, wy + wh * 0.75, ww, wh * 0.25);
      }
      continue;
    }
    if (spec.arch) { g.fillStyle = spec.win; g.beginPath(); g.moveTo(wx, wy + wh); g.lineTo(wx, wy + ww / 2); g.arc(wx + ww / 2, wy + ww / 2, ww / 2, Math.PI, 0); g.lineTo(wx + ww, wy + wh); g.fill(); }
    else {
      const grad = g.createLinearGradient(wx, wy, wx + ww, wy + wh);
      grad.addColorStop(0, spec.glassy ? '#6f93a8' : '#4e6476'); grad.addColorStop(1, spec.win);
      g.fillStyle = grad; g.fillRect(wx, wy, ww, wh);
    }
    if (spec.glassy) { g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(wx, wy, ww * 0.4, wh); }
    else { g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(wx + ww * 0.48, wy, ww * 0.04, wh); }
    if (spec.shutters) { g.fillStyle = rng.pick(['#2f8f83', '#b0503c', '#2d5f8f', '#5b8a3c']); g.fillRect(wx - ww * 0.28, wy, ww * 0.26, wh); g.fillRect(wx + ww * 1.02, wy, ww * 0.26, wh); }
    if (spec.balcony) { g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(x, y + rh * 0.78, cw, rh * 0.06); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x, y + rh * 0.84, cw, rh * 0.03); }
    if (spec.band && r === spec.rows - 1) { g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(0, y + rh * 0.93, S, rh * 0.07); }
    if (spec.doors && k === 1) { g.fillStyle = '#6d4c3a'; g.fillRect(x + cw * 0.36, y + rh * 0.2, cw * 0.28, rh * 0.8); }
    if (spec.ac && rng.next() < 0.3) { g.fillStyle = '#d8d8d0'; g.fillRect(wx + ww * 0.6, wy + wh * 0.7, ww * 0.35, wh * 0.28); }
  }
  return c;
}
export function facadeTextures(type) {
  return memo('fac_' + type, () => {
    const spec = FACADES[type] || FACADES.stucco;
    const day = tex(drawFacade(spec, false));
    const night = tex(drawFacade(spec, true));
    return { day, night, spec };
  });
}
// Ground-floor storefronts: big glass, awnings are separate geometry.
export function storefrontTexture(style = 'shop') {
  return memo('store_' + style, () => {
    const W = 512, H = 128, c = canvas(W, H), g = c.getContext('2d'), rng = new Rng(style.length * 5);
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
    noise(g, W, H, 0.3, rng, 2, ['#cfc8bc', '#ffffff']);
    for (let k = 0; k < 4; k++) {
      const x = k * 128;
      g.fillStyle = '#2d3a44'; g.fillRect(x + 10, 26, 108, 102);
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x + 12, 28, 40, 98);
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x + 6, 18, 116, 8);
      if (k % 2 === 0) { g.fillStyle = '#5a4434'; g.fillRect(x + 76, 50, 30, 78); }
    }
    return tex(c);
  });
}
export function storefrontNight() {
  return memo('store_night', () => {
    const W = 512, H = 128, c = canvas(W, H), g = c.getContext('2d'), rng = new Rng(77);
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    for (let k = 0; k < 4; k++) if (rng.next() < 0.75) {
      g.fillStyle = `hsl(${rng.range(30, 50)},70%,${rng.range(55, 72)}%)`; g.fillRect(k * 128 + 10, 26, 108, 102);
    }
    return tex(c);
  });
}
export function roofTexture(kind) {
  return memo('roof_' + kind, () => {
    const c = canvas(256, 256), g = c.getContext('2d'), rng = new Rng(kind.length * 3);
    if (kind === 'tile') {
      g.fillStyle = '#b0563a'; g.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 16) for (let x = (y / 16) % 2 ? 0 : 8; x < 256; x += 16) { g.fillStyle = rng.pick(['#a24c33', '#bd6342', '#9a4630']); g.beginPath(); g.arc(x + 8, y + 12, 8, 0, Math.PI); g.fill(); }
    } else if (kind === 'shingle') {
      g.fillStyle = '#6c6a66'; g.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 10) for (let x = (y / 10) % 2 ? 0 : 12; x < 256; x += 24) { g.fillStyle = rng.pick(['#5f5d59', '#74716c', '#686560']); g.fillRect(x, y, 23, 9); }
    } else if (kind === 'tin') {
      g.fillStyle = '#9da3a3'; g.fillRect(0, 0, 256, 256);
      for (let x = 0; x < 256; x += 12) { g.fillStyle = 'rgba(0,0,0,0.15)'; g.fillRect(x, 0, 4, 256); }
      noise(g, 256, 256, 0.4, rng, 3, ['#7a5a40', '#c8cccc']);
    } else {
      g.fillStyle = '#8e8a82'; g.fillRect(0, 0, 256, 256);
      noise(g, 256, 256, 1.2, rng, 2, ['#6e6a64', '#b0aca4']);
      g.strokeStyle = 'rgba(0,0,0,0.15)'; for (let i = 0; i < 256; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke(); }
    }
    return tex(c);
  });
}

// ---------------------------------------------------------------- signs and billboards
// Invented brands only (doc 1.6, 6.14). Sign atlas: 8 x 8 cells, each a neon word.
export const NEON_WORDS = ['CINDER', 'OPEN', 'MOTEL', 'TACOS', 'NOODLES', 'BAR', 'KARAOKE', 'PAWN', 'LIQUOR', 'HOTEL', 'BAKERY', 'DINER',
  'BILLIARDS', 'LOUNGE', 'CLUB', 'PHARMACY', 'SUNLOFT', 'MIRAGE', 'GOLD TIDE', 'TATTOO', 'CAFE', 'SUSHI', 'DUMPLINGS', 'MAHJONG', 'BOBA', 'RAMEN',
  'BAIT', 'ICE', 'BBQ', 'CHECKS CASHED', 'VACANCY', 'NO VACANCY', 'DANCE', 'JUICE', 'PIZZA', 'LAUNDRY', 'CUBAN', 'ARCADE', 'BEER', 'SALSA',
  'PALOMA', 'SURF', 'RENTALS', 'TIKI', 'RUM', 'GRILL', 'DISCO', 'CASINO NIGHT', 'COMEDY', 'OYSTERS', 'WAVE 98', 'BOOKS', 'VINYL', 'PHO',
  'EMPANADAS', 'CEVICHE', 'NAILS', 'FLOWERS', 'MARKET', 'RIALTO', 'BITE LATER', 'CATCHER', 'SPA', 'GYM'];
export const NEON_COLORS = ['#ff4fa3', '#4ff0ff', '#ffd84f', '#7dff6a', '#ff6a3d', '#b26bff', '#ffffff', '#ff3b3b'];
export function neonAtlas() {
  return memo('neon', () => {
    const S = 1024, N = 8, cell = S / N, c = canvas(S, S), g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
    NEON_WORDS.forEach((w, i) => {
      const x = (i % N) * cell, y = Math.floor(i / N) * cell, col = NEON_COLORS[i % NEON_COLORS.length];
      g.save(); g.translate(x + cell / 2, y + cell / 2);
      let size = 30; g.font = `800 ${size}px "Arial Narrow", Arial, sans-serif`;
      while (g.measureText(w).width > cell * 0.86 && size > 10) { size -= 2; g.font = `800 ${size}px "Arial Narrow", Arial, sans-serif`; }
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.shadowColor = col; g.shadowBlur = 14; g.fillStyle = col; g.fillText(w, 0, 0);
      g.shadowBlur = 0; g.fillStyle = '#fff'; g.globalAlpha = 0.65; g.fillText(w, 0, 0); g.globalAlpha = 1;
      g.restore();
    });
    const t = tex(c, { repeat: false });
    return { tex: t, n: N };
  });
}
export const BILLBOARDS = [
  { bg: '#f2c14e', fg: '#1b1a17', title: 'AURELIA PALMS', sub: 'Waterfront living. The wetland is a canvas.' },
  { bg: '#1d8a8a', fg: '#fdf6e3', title: 'SUNLOFT', sub: 'Everything. Also a hammock.' },
  { bg: '#e8604c', fg: '#fff8ef', title: 'CATCHER', sub: 'Your ride is 3 minutes away. Probably.' },
  { bg: '#262b33', fg: '#ffd36b', title: 'BITE LATER', sub: 'Food at your door, guilt at your leisure.' },
  { bg: '#f7d9e0', fg: '#7a2f4a', title: 'FOREVER SUN', sub: 'Free juice. Ninety-minute presentation.' },
  { bg: '#4f6b35', fg: '#f4efe6', title: 'PALMETTO OUTFITTERS', sub: 'Gear for the Ridge, the Reach and your excuses.' },
  { bg: '#ff5a8c', fg: '#ffffff', title: 'WAVE 98', sub: 'Coastal pop and a little too much sunshine.' },
  { bg: '#f29a3f', fg: '#2a1d0f', title: 'CITRUS BOWL', sub: 'Friday Lights. Foam hats half price.' },
  { bg: '#f4efe6', fg: '#20466b', title: 'OUR LADY OF TIDES', sub: 'Care that bills itself. Payment plans available.' },
  { bg: '#9be15d', fg: '#183015', title: 'GLOW JUICE', sub: 'Detox your aura in 3 days. Not medical advice.' },
  { bg: '#20466b', fg: '#f4efe6', title: 'HURRICANE READY?', sub: 'Water. Batteries. A plan. Solara Emergency Office.' },
  { bg: '#d6427e', fg: '#fff2f7', title: 'CLUB CINDER', sub: 'Mirage Strip. Doors at ten. Linen optional.' },
  { bg: '#e9e1cf', fg: '#7b3b1f', title: 'PANADERÍA RIVAS', sub: 'Pastelitos since before the rezoning.' },
  { bg: '#1b1a17', fg: '#e8a33a', title: 'CORAL TALK 1010', sub: 'Brick Kline: confidently wrong since 1998.' },
  { bg: '#5b6570', fg: '#f4efe6', title: 'PALLADIUM WARD', sub: 'Tasteful security for a safer Solara.' },
  { bg: '#ffd36b', fg: '#7a3b1f', title: 'GOLDEN HORSE MOTORS', sub: 'Drive away today. Pay forever.' },
];
export function billboardAtlas() {
  return memo('billboards', () => {
    const W = 2048, H = 1024, cols = 4, rows = 4, cw = W / cols, ch = H / rows;
    const c = canvas(W, H), g = c.getContext('2d');
    BILLBOARDS.forEach((b, i) => {
      const x = (i % cols) * cw, y = Math.floor(i / cols) * ch;
      g.fillStyle = b.bg; g.fillRect(x, y, cw, ch);
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.arc(x + cw * 0.82, y + ch * 0.2, ch * 0.5, 0, Math.PI * 2); g.fill();
      g.fillStyle = b.fg; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      let size = 64; g.font = `800 ${size}px Georgia, 'Times New Roman', serif`;
      while (g.measureText(b.title).width > cw * 0.88 && size > 20) { size -= 3; g.font = `800 ${size}px Georgia, serif`; }
      g.fillText(b.title, x + cw * 0.06, y + ch * 0.55);
      g.font = `600 22px Arial, sans-serif`; g.globalAlpha = 0.9;
      g.fillText(b.sub, x + cw * 0.06, y + ch * 0.78, cw * 0.88); g.globalAlpha = 1;
      g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x, y + ch - 10, cw, 10);
    });
    return { tex: tex(c, { repeat: false }), cols, rows };
  });
}
// Generic flat sign with text (storefront names, street signs, district signs).
export function textTexture(text, { w = 512, h = 128, bg = '#1b1a17', fg = '#f4efe6', font = '700 54px Georgia, serif', border = null } = {}) {
  return memo(`txt_${text}_${w}_${h}_${bg}_${fg}_${font}`, () => {
    const c = canvas(w, h), g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    if (border) { g.strokeStyle = border; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12); }
    g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2, w * 0.92);
    return tex(c, { repeat: false });
  });
}

// ---------------------------------------------------------------- nature
export function frondTexture() {
  return memo('frond', () => {
    const c = canvas(256, 64), g = c.getContext('2d');
    g.clearRect(0, 0, 256, 64);
    g.strokeStyle = '#3f5f2a'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 32); g.lineTo(256, 32); g.stroke();
    for (let x = 6; x < 250; x += 7) {
      const l = 30 * Math.sin((x / 256) * Math.PI) + 4;
      g.strokeStyle = x % 14 ? '#4f7a33' : '#5d8a3a'; g.lineWidth = 3.4;
      g.beginPath(); g.moveTo(x, 32); g.lineTo(x + 10, 32 - l); g.stroke();
      g.beginPath(); g.moveTo(x, 32); g.lineTo(x + 10, 32 + l); g.stroke();
    }
    const t = tex(c, { repeat: false }); return t;
  });
}
export function leafClusterTexture(hue = 'oak') {
  return memo('leaf_' + hue, () => {
    const c = canvas(128, 128), g = c.getContext('2d'), rng = new Rng(hue.length);
    g.clearRect(0, 0, 128, 128);
    const cols = hue === 'pine' ? ['#2f4a2a', '#3a5a30', '#24402a'] : hue === 'mangrove' ? ['#3f5a2c', '#4d6a32', '#33502a'] : ['#4d6b34', '#5c7d3c', '#3f5c2e', '#6b8a45'];
    for (let i = 0; i < 380; i++) {
      const a = rng.range(0, Math.PI * 2), r = Math.sqrt(rng.next()) * 58;
      g.fillStyle = rng.pick(cols); g.beginPath();
      g.ellipse(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, rng.range(3, 7), rng.range(2, 5), rng.range(0, 3), 0, Math.PI * 2); g.fill();
    }
    return tex(c, { repeat: false });
  });
}
export function waterNormalTexture() {
  return memo('waternormal', () => {
    const S = 256, data = new Uint8Array(S * S * 4), rng = new Rng(3);
    const hs = new Float32Array(S * S);
    const waves = [];
    for (let i = 0; i < 24; i++) waves.push({ kx: Math.round(rng.range(-8, 8)), kz: Math.round(rng.range(-8, 8)), a: rng.range(0.4, 1), p: rng.range(0, 6.28) });
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      let h = 0; for (const w of waves) h += w.a * Math.sin(((w.kx * i + w.kz * j) / S) * Math.PI * 2 + w.p);
      hs[j * S + i] = h;
    }
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const dx = hs[j * S + ((i + 1) % S)] - hs[j * S + ((i - 1 + S) % S)];
      const dz = hs[((j + 1) % S) * S + i] - hs[((j - 1 + S) % S) * S + i];
      const nx = -dx * 0.12, nz = -dz * 0.12, ny = 1, l = Math.hypot(nx, ny, nz);
      const k = (j * S + i) * 4;
      data[k] = (nx / l * 0.5 + 0.5) * 255; data[k + 1] = (nz / l * 0.5 + 0.5) * 255; data[k + 2] = (ny / l * 0.5 + 0.5) * 255; data[k + 3] = 255;
    }
    const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  });
}
export function glowSprite(color = '#ffd9a0') {
  return memo('glow_' + color, () => {
    const c = canvas(64, 64), g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color); gr.addColorStop(0.25, color + 'aa'); gr.addColorStop(1, color + '00');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return tex(c, { repeat: false });
  });
}
