// Long challenges #40-#50 (the Challenges app). The list was written for Solara Bay; each Solara place is played by
// the Dubai area that does the same job (Midtown -> DIFC, Palmetto Flats -> Al Quoz, Neon Pier -> the JBR jetty,
// Coral Ridge -> Al Barsha, The Mangroves -> Dubai Marina, Sunset Keys -> Palm Jumeirah, Old Harbor -> Port Rashid,
// Goldshore -> the Jumeirah beach road). Coordinates are meters in the Dubai world (north is -z); they are snapped to
// a reachable spot at runtime.

export const CH_PLACES = {
  credit: { name: 'Palmetto Credit Office', area: 'Al Quoz', x: -2760, z: 1180 },
  stall: { name: 'Palmetto juice stall', area: 'Al Wasl Fruit Souk', x: -2640, z: 1900 },
  airfield: { name: 'Skydive Airstrip banner hangar', area: 'Al Qudra', x: -3060, z: 4440 },
  loop: { name: 'Downtown banner loop', area: 'Downtown Dubai', x: 0, z: 250, r: 1150 },
  oldHarbor: { name: 'Old Harbor pier', area: 'Port Rashid', pier: 2 }, // data/world/layout.js FISHING[2]
  fishMarket: { name: 'Old Harbor fish market', area: 'Port Rashid Wharf', poi: 'dock.fishhouse' },
  vanOwner: { name: 'Rosa, the florist', area: 'Al Wasl Fruit Souk', x: -2600, z: 2060 },
  neonPier: { name: 'Neon Pier', area: 'JBR Jetty', pier: 0 },
  coralRidge: { name: 'Coral Ridge witness', area: 'Al Barsha', x: -8200, z: 1700 },
  lockedLot: { name: 'Locked lot, Palmetto Flats', area: 'Al Quoz', x: -4600, z: 1500 },
  mangroves: { name: 'The Mangroves drop-off', area: 'Dubai Marina', x: -10650, z: -250 },
  roof: { name: 'Midtown rooftop', area: 'DIFC', x: 2300, z: -1150, rect: [1600, -1900, 3000, -400] },
  printShop: { name: 'Midtown Print Shop', area: 'DIFC', x: 2050, z: -700 },
  showCar: { name: 'Neon Pier show car', area: 'JBR Jetty', pier: 0 },
};

// short and long goals already in the game count toward the Solara Crown (#50) next to #40-#49
export const HEISTS = ['mission.act1.10_bright_green', 'mission.act1.11_impound_gospel', 'mission.act1.16_cinder_spit', 'mission.act1.18_july_is_a_month'];
export const CROWN_RACES = ['goldshore_gp', 'neon_night'];

// outfits handed out as rewards: worn by the two story leads' own models (a chosen Blender character keeps its clothes)
export const REWARD_OUTFITS = {
  'out.sneakers': { name: '"100 Jumps" sneakers', look: { shoes: '#f2c14e' } },
  'out.bannercap': { name: 'Banner-pilot cap', look: { hairStyle: 'cap', hat: '#c0392b' } },
  'out.darkrunner': { name: 'Dark runner outfit', look: { shirt: '#14151a', jacket: '#1b1d24', pants: '#14151a', shoes: '#14151a' } },
  'out.fishvest': { name: 'Fishing vest', look: { jacket: '#6b7d4f', shirt: '#e8e2d0' } },
  'out.backstage': { name: 'Backstage pass outfit', look: { shirt: '#1b1a17', jacket: '#d6427e', pants: '#2b2f36' } },
  'out.briefcase': { name: 'Property portfolio briefcase outfit', look: { shirt: '#f4f1ea', jacket: '#2b3140', pants: '#2b3140' } },
  'out.crown': { name: 'Solara Crown outfit', look: { shirt: '#1b1a17', jacket: '#b3121b', pants: '#1b1a17', shoes: '#f2c14e', hairStyle: 'cap', hat: '#f2c14e' } },
};

export const ENDURANCE_LIVERY = '#e8a33a';
export const MONARCH_PAINT = '#b3121b';

export const CHALLENGES = [
  { n: 40, id: 'jumps', name: 'Hundred Clean Jumps', place: 'Anywhere',
    desc: 'Land 100 clean jumps anywhere in the city: stairs, ramps, hills and the official stunt ramps all count. A clean jump is at least half a second in the air and a landing that does not wreck the vehicle.',
    reward: { cash: 10000, xp: 1800, items: ['out.sneakers'] } },
  { n: 41, id: 'loan', name: 'Palmetto Loan', place: 'Al Quoz (Palmetto Flats)',
    desc: 'Take a small loan from the Palmetto Credit Office, buy the cheap juice stall at the Al Wasl Fruit Souk, earn enough to repay the loan with interest, and keep the stall.',
    reward: { cash: 8000, xp: 1500, items: ['prop.stall'] } },
  { n: 42, id: 'banner', name: 'Sky Banner', place: 'Skydive Airstrip, then Downtown',
    desc: 'Tow an "AMBOOLA" banner behind a small plane over Downtown. Fly the official loop twice without dropping the banner (no landing, no bailing out) or hitting a building.',
    reward: { cash: 9500, xp: 1400, items: ['out.bannercap'] } },
  { n: 43, id: 'lights', name: 'Street Light Tour', place: 'All over the city, at night',
    desc: 'At night, visit 30 marked street-light clusters and smash the control box so the block goes dark for 20 seconds. Get at least 60 m away before the police arrive (15 s) for the block to count.',
    reward: { cash: 12000, xp: 1700, items: ['out.darkrunner'] } },
  { n: 44, id: 'fishing', name: 'Old Harbor Fishing Job', place: 'Port Rashid (Old Harbor)',
    desc: 'Catch 20 fish from the Old Harbor pier and 10 from a boat out on the water, sell the full catch at the Old Harbor fish market, then bring the buyer one king fish.',
    reward: { cash: 7000, xp: 1200, items: ['out.fishvest'] } },
  { n: 45, id: 'van', name: 'City Story: The Lost Van', place: 'Al Wasl, JBR, Al Barsha, Al Quoz, Dubai Marina',
    desc: 'Five parts: a missing delivery van, a clue at Neon Pier, a witness in Coral Ridge, a locked lot in Palmetto Flats, and a final chase to The Mangroves. Bring the van back in one piece.',
    reward: { cash: 16000, xp: 2200, items: ['veh.lostvan'] } },
  { n: 46, id: 'endurance', name: 'AMBOOLA Endurance', place: 'Anywhere',
    desc: 'Drive any AMBOOLA car 50 km in total, over as many trips as you like (repairs between trips are fine). The car you finish in must not be heavily damaged.',
    reward: { cash: 13000, xp: 1800, items: ['livery.endurance'] } },
  { n: 47, id: 'concert', name: 'Roof Concert', place: 'DIFC (Midtown), evenings',
    desc: 'Help a street band put on an illegal rooftop show: carry 4 speakers up to the roof, hook up the generator, keep the police off the roof for one song, then pack up and get away.',
    reward: { cash: 8000, xp: 1300, items: ['out.backstage'] } },
  { n: 48, id: 'posters', name: 'Wanted Poster Clean-Up', place: 'All over the city, then DIFC',
    desc: 'Find 12 of your own wanted posters around the city and tear them down, then bribe or charm the clerk at the Midtown Print Shop so they stop printing new ones.',
    reward: { cash: 9000, xp: 1400, items: ['perk.cooldown'] } },
  { n: 49, id: 'property', name: 'Triple Property', place: 'DIFC, Al Quoz, Palm Jumeirah',
    desc: 'Own three properties at once: the small Midtown flat (DIFC), the Palmetto garage (Al Quoz) and the Sunset Keys beach shack (Palm Jumeirah). Visit all three in one day, then sleep in one of them.',
    reward: { cash: 20000, xp: 2500, items: ['out.briefcase'] } },
  { n: 50, id: 'crown', name: 'Solara Crown', place: 'Everywhere, ending at Neon Pier',
    desc: 'The end-game set: complete 15 short challenges and all 20 long challenges, win the Goldshore Grand Prix or the Neon Night Circuit, finish one heist, and photograph your character next to the red-and-black AMBOOLA on Neon Pier at night.',
    reward: { cash: 50000, xp: 5000, items: ['out.crown', 'veh.monarch'] } },
];

export const ITEM_NAMES = {
  ...Object.fromEntries(Object.entries(REWARD_OUTFITS).map(([k, v]) => [k, v.name])),
  'prop.stall': 'The juice stall (property)', 'veh.lostvan': 'The Lost Van (garage)', 'livery.endurance': 'AMBOOLA endurance livery',
  'perk.cooldown': 'Wanted cool-down perk', 'veh.monarch': 'AMBOOLA Monarch (garage)',
};

// properties for #49 (safehouses: buy, sleep, save)
export const CH_PROPERTIES = [
  { id: 'safe.midtown_flat', type: 'safehouse', name: 'Midtown Flat, DIFC', x: 2450, z: -1500, price: 15000 },
  { id: 'safe.palmetto_garage', type: 'safehouse', name: 'Palmetto Garage, Al Quoz', x: -3600, z: 900, price: 9000 },
  { id: 'safe.sunset_shack', type: 'safehouse', name: 'Sunset Keys Beach Shack, Palm Jumeirah', x: -8700, z: -2150, price: 12000 },
];

export const LOAN = { amount: 2000, owed: 2600, stall: 1800, perHour: 45, cap: 1500, shift: 150, shiftEvery: 2 };
export const XP_PER_LEVEL = 2500;
