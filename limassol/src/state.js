// Shared game state and small helpers.
export const G = {
  scene: null, camera: null, renderer: null,
  world: null, player: null,
  vehicles: [], peds: [], fx: [], markers: [],
  keys: Object.create(null),
  mouse: { down: false, dx: 0, dy: 0, wheel: 0 },
  mode: 'boot',           // boot | title | play | pause
  paused: false,
  money: 2500,
  wanted: 0,
  wantedTimer: 0,
  quality: 'high',
  crowd: 'high',
  timeName: 'sunset',
  time: 0,
  challenge: null,
  objective: null,
  rob: null,
  prompt: '',
  camFar: false,
  touchMove: { x: 0, y: 0 },
  weapon: 'pistol',
  ammo: { pistol: Infinity, rifle: 90, rocket: 3 },
  interior: null,
  hurt: 0,
  sound: true,
  touch: false,
  camMode: 0,
  stats: { stolen: 0, robbed: 0, kicked: 0, ko: 0, planes: 0, tanks: 0 },
  flags: {},
};

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
export const randi = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const dist2 = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
export const angleWrap = (a) => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};
export const angleLerp = (a, b, t) => a + angleWrap(b - a) * t;
export const $ = (sel) => document.querySelector(sel);
export const money = (n) => '$' + Math.max(0, Math.round(n)).toLocaleString('en-US');

// A cheap seeded RNG so the city looks the same every time you open the page.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Save a few preferences in the browser.
export function loadPrefs() {
  try {
    const p = JSON.parse(localStorage.getItem('limassol-heat') || '{}');
    if (p.quality) G.quality = p.quality;
    if (p.timeName) G.timeName = p.timeName;
    if (typeof p.sound === 'boolean') G.sound = p.sound;
    if (p.crowd) G.crowd = p.crowd;
    if (typeof p.money === 'number') G.money = p.money;
    if (p.stats) Object.assign(G.stats, p.stats);
    if (p.flags) G.flags = p.flags;
  } catch (e) { /* private mode */ }
}
export function savePrefs() {
  try {
    localStorage.setItem('limassol-heat', JSON.stringify({
      quality: G.quality, timeName: G.timeName, sound: G.sound, crowd: G.crowd,
      money: G.money, stats: G.stats, flags: G.flags,
    }));
  } catch (e) { /* ignore */ }
}
