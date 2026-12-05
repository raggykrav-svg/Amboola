// Building interiors (src/world/interiors.js): every street door leads into a hotel lobby, a restaurant or someone's
// home, and the Burj Khalifa has its own floors. Names are made up for the game.

export const HOTEL_NAMES = ['Al Noor Hotel', 'Pearl Bay Hotel', 'Desert Rose Suites', 'Marina Crown Hotel', 'Golden Dune Hotel',
  'Falcon Tower Hotel', 'Azure Creek Inn', 'Saffron Palace Hotel', 'Sea Breeze Residences', 'The Dhow House Hotel', 'Oasis Grand Hotel',
  'Sandstone Boutique Hotel', 'Crescent Sky Hotel', 'Palm Court Hotel', 'Silk Road Suites', 'Lantern Quarter Inn'];

// cuisine: menu id in data/economy/shops.js MENUS, wall color, accent color
export const RESTAURANTS = [
  { name: 'Saffron & Smoke Grill', menu: 'grill', wall: '#b8754a', accent: '#f2c14e' },
  { name: 'The Dhow Table', menu: 'seafood', wall: '#3f6d7a', accent: '#e8e2d0' },
  { name: 'Spice Lantern', menu: 'curry', wall: '#a8452f', accent: '#f2a93b' },
  { name: 'Pearl Diver Seafood', menu: 'seafood', wall: '#2f5f73', accent: '#9fd3df' },
  { name: 'Bella Marina Trattoria', menu: 'pasta', wall: '#7a4a35', accent: '#e9dfc8' },
  { name: 'Shawarma Corner', menu: 'grill', wall: '#c08a4a', accent: '#2c3e50' },
  { name: 'Date Palm Cafe', menu: 'cafe', wall: '#8a6f4e', accent: '#f4efe6' },
  { name: 'Golden Tandoor', menu: 'curry', wall: '#9c5a2a', accent: '#f2c14e' },
  { name: 'Karak & Co.', menu: 'cafe', wall: '#5d7a5a', accent: '#f4efe6' },
  { name: 'Sakura Sands Noodle Bar', menu: 'noodles', wall: '#2b2f36', accent: '#d6427e' },
];

export const HOME_OWNERS = ['Rosa', 'Marcus', 'Valentina', 'Danny', 'Salvatore', 'Zoe', 'Erik', 'Amira', 'Omar', 'Layla', 'Yusuf', 'Priya',
  'Hassan', 'Fatima', 'Ravi', 'Noor', 'Khalid', 'Mei', 'Tomas', 'Sara'];
export const HOME_LINES = [
  'Hey! This is my home... well, since you are here, sit down.',
  'Who let you in? Shoes off, please.',
  'Oh! I thought you were the delivery. Make yourself at home.',
  'Shh, the match is on.',
  'You must have the wrong flat. But the tea is hot.',
];

// ------------------------------------------------------------------ Burj Khalifa
// The tower stands at BURJ (the center of its Y-shaped plan in the Blender city); heights are meters above the
// street, as in the real building. PROFILE: distance from BURJ to the facade every 7.5 degrees, from south (+z)
// turning toward east (+x), measured on the city model at that floor, so each floor fits inside the tower.
export const BURJ = { x: 0, z: -9.8, door: { x: 0, z: 72 } };
const P452 = [19, 20.3, 22.8, 26.3, 28.3, 28.8, 27.8, 25.2, 8.6, 8.1, 7.7, 7.5, 7.5, 7.5, 7.7, 8.1, 8.6, 9.2, 9.7, 10.2, 10.6, 11, 11.2, 11.4, 11.4, 11.4, 11.2, 10.9, 10.6, 10.2, 9.7, 9.2, 8.6, 8.1, 7.7, 7.5, 7.5, 7.5, 7.7, 8.1, 8.6, 27.2, 29.6, 30.3, 29.5, 27, 23.3, 20.8];
const P442 = [19, 20.3, 22.8, 26.3, 28.3, 28.8, 27.8, 25.2, 9.7, 9.1, 8.7, 8.5, 8.4, 8.5, 8.7, 9.1, 9.7, 10.6, 11.8, 13, 14.1, 14.9, 15.5, 15.8, 16, 15.8, 15.5, 14.9, 14.1, 13, 11.8, 10.6, 9.7, 9.1, 8.7, 8.5, 8.4, 8.5, 8.7, 9.1, 9.7, 27.2, 29.6, 30.3, 29.5, 27, 23.3, 20.8];
const P555 = [16.6, 17.8, 19.7, 20.7, 20.6, 19.5, 8.6, 7.6, 7, 6.6, 6.3, 6.1, 5.9, 5.9, 5.7, 5.6, 5.5, 5.4, 5.3, 5.3, 5.2, 5.2, 5.1, 5.1, 5.1, 5.1, 5.1, 5.2, 5.2, 5.3, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9, 6.1, 6.2, 6.5, 7, 7.6, 8.5, 20.6, 21.4, 21.3, 20.1, 18.1];

export const BURJ_FLOORS = {
  lobby: { name: 'Burj Khalifa · Lobby', label: 'Lobby', h: 0 },
  l122: { name: 'At.mosphere · Level 122', label: 'At.mosphere restaurant · Level 122 · 442 m', h: 442, ceil: 4.6, profile: P442 },
  l124: { name: 'At the Top · Level 124', label: 'At the Top · Level 124 · 452 m', h: 452, ceil: 5.2, profile: P452, ticket: 40 },
  l148: { name: 'At the Top SKY · Level 148', label: 'At the Top SKY · Level 148 · 555 m', h: 555, ceil: 4.4, profile: P555, ticket: 95 },
};
