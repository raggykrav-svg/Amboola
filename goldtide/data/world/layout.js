// The map of Dubai, built from the Blender city (tools/export_dubai_blend.py + tools/import_dubai.py).
// Units: meters. +x = east, +z = south (north is -z). The Gulf is north, the desert south.
// The story's places (originally on the invented map of Solara) are translated onto Dubai by src/world/solara_to_dubai.js.
import { DUBAI_DESERT, DUBAI_URBAN, DUBAI_PALM, DUBAI_WATER, DUBAI_ROADS, DUBAI_LANDMARKS } from './dubai_data.js';
import { POIS as SOLARA_POIS, LANDMARK_POS as SOLARA_LM, AGENCIES as SOLARA_AGENCIES } from './layout_solara.js';
import { fromSolara, coastZ } from '../../src/world/solara_to_dubai.js';
import { JUMPS } from '../activities/activities_data.js';

import { CH_PROPERTIES } from '../activities/challenges_data.js';
export const CITY = 'Dubai';
export const WORLD = { x0: -12800, z0: -5400, x1: 7200, z1: 5400, res: 8, seaFloor: -14 };
// Land sits 2.3 m above mean sea level; the Blender city's ground (z = 0) is placed at this height.
export const GROUND_Y = 2.3;
export const URBAN = DUBAI_URBAN;
export { DUBAI_LANDMARKS };

// Coastline: the desert polygon from the Blender file is the mainland (its north edge is the Gulf shore).
export const MAINLAND = DUBAI_DESERT;
const ellipse = (cx, cz, rx, rz, n = 14) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [cx + Math.cos(a) * rx, cz + Math.sin(a) * rz]; });
export const ISLANDS = [
  ...DUBAI_PALM.map((poly, i) => ({ id: 'palm_' + i, poly, beach: true })),
  { id: 'burj_al_arab', poly: ellipse(-5850, -1962, 70, 70, 16), beach: false },
  // a spoil island off Port Rashid (the story's "Cinder Spit")
  { id: 'cinder_spit', poly: ellipse(5920, -4380, 170, 90, 14), beach: true },
];
export const SANDBAR = { pts: [[-12700, -5300], [-12690, -5300]], width: 1, height: -9 };
// Water carved out of the land: the Dubai Water Canal through Business Bay, the Marina, and the Burj lake.
export const WATERWAYS = DUBAI_WATER.map(w => ({ id: w.id, name: w.name, polys: w.polys, wall: true }));
export const HILLS = [];
export const FLATS = [
  { id: 'autodrome', rect: [-6050, 3420, -5150, 3880] },
  { id: 'runway', rect: [-9500, 4250, -7980, 4520] }, // the runway, plus Al Qudra Airport's apron and buildings
  { id: 'airstrip', rect: [-3480, 4460, -2800, 4540] },
  // run-ups and landing zones for the stunt jumps
  ...JUMPS.map(j => ({ id: j.id, rect: Math.abs(Math.sin(j.yaw)) > 0.5 ? [j.x - 70, j.z - 18, j.x + 90, j.z + 18] : [j.x - 18, j.z - 70, j.x + 18, j.z + 90] })),
];

// Regions keep the story's ids (agencies, radio and events key on them) with Dubai names. First match wins; most
// ground is covered by a district below, which names its region directly.
export const REGION_RECTS = [
  { id: 'region.saffron_keys', name: 'Palm Jumeirah', rect: [-10100, -3400, -7100, -650] },
  { id: 'region.mangrove', name: 'Dubai Marina', rect: [-12000, -1500, -9500, 450] },
  { id: 'region.gulfveil', name: 'Jebel Ali', rect: [-12800, -1500, -12000, 2950] },
  { id: 'region.iron_dock', name: 'Port Rashid & Karama', rect: [4400, -5400, 7200, 2950] },
  { id: 'region.amber_shore', name: 'Jumeirah Beach', rect: [-7100, -5400, -1800, -1100] },
  { id: 'region.north_palisades', name: 'Jumeirah', rect: [-1800, -5400, 4400, -1900] },
  { id: 'region.heatridge', name: 'Al Qudra Desert', rect: [-12800, 2950, 7200, 5400] },
  { id: 'region.citrine_core', name: 'Downtown Dubai', rect: [-12800, -5400, 7200, 2950] },
];
export const REGION_NAMES = {
  'region.saffron_keys': 'Palm Jumeirah', 'region.mangrove': 'Dubai Marina', 'region.gulfveil': 'Jebel Ali', 'region.iron_dock': 'Port Rashid & Karama',
  'region.amber_shore': 'Jumeirah Beach', 'region.north_palisades': 'Jumeirah', 'region.heatridge': 'Al Qudra Desert', 'region.citrine_core': 'Downtown Dubai',
  'region.lantern_row': 'DIFC & Trade Centre', 'region.csu': 'Media City', 'region.white_heron': 'Al Barsha', 'region.little_cartagena': 'Al Quoz',
};
// Districts: name, region, ground ('urban' | 'lawn' | 'sand' | 'plaza'). Order matters: first match wins.
export const ZONES = [
  { id: 'dist.palm_jumeirah', name: 'Palm Jumeirah', region: 'region.saffron_keys', rect: [-10100, -3400, -7100, -650], ground: 'sand' },
  { id: 'dist.jbr', name: 'Jumeirah Beach Residence', region: 'region.mangrove', rect: [-12000, -1500, -11350, 450], ground: 'plaza' },
  { id: 'dist.dubai_marina', name: 'Dubai Marina', region: 'region.mangrove', rect: [-11350, -1500, -9500, 450], ground: 'plaza' },
  { id: 'dist.jebel_ali', name: 'Jebel Ali', region: 'region.gulfveil', rect: [-12800, -1500, -12000, 2950], ground: 'urban' },
  { id: 'dist.media_city', name: 'Media City & Internet City', region: 'region.csu', rect: [-9500, -650, -7100, 850], ground: 'plaza' },
  { id: 'dist.sports_city', name: 'Dubai Sports City', region: 'region.white_heron', rect: [-12000, 450, -9500, 2950], ground: 'urban' },
  { id: 'dist.al_barsha', name: 'Al Barsha', region: 'region.white_heron', rect: [-9500, 850, -6200, 2950], ground: 'urban' },
  { id: 'dist.umm_suqeim', name: 'Umm Suqeim', region: 'region.amber_shore', rect: [-7100, -5400, -4500, -250], ground: 'urban' },
  { id: 'dist.al_manara', name: 'Al Manara', region: 'region.north_palisades', rect: [-7100, -250, -6200, 850], ground: 'urban' },
  { id: 'dist.jumeirah_3', name: 'Jumeirah 3 & Kite Beach', region: 'region.amber_shore', rect: [-4500, -5400, -1800, -1100], ground: 'urban' },
  { id: 'dist.al_safa', name: 'Al Safa', region: 'region.north_palisades', rect: [-4500, -1100, -1800, -500], ground: 'urban' },
  { id: 'dist.jumeirah_1', name: 'Jumeirah 1', region: 'region.north_palisades', rect: [-1800, -5400, 1600, -1150], ground: 'urban' },
  { id: 'dist.al_satwa', name: 'Al Satwa', region: 'region.north_palisades', rect: [1600, -5400, 4400, -1900], ground: 'urban' },
  { id: 'dist.difc', name: 'DIFC', region: 'region.lantern_row', rect: [1600, -1900, 3000, -400], ground: 'plaza' },
  { id: 'dist.trade_centre', name: 'Trade Centre', region: 'region.lantern_row', rect: [3000, -1900, 4400, -400], ground: 'plaza' },
  { id: 'dist.port_rashid', name: 'Port Rashid', region: 'region.iron_dock', rect: [4400, -5400, 7200, -1900], ground: 'urban' },
  { id: 'dist.zabeel', name: 'Zabeel', region: 'region.citrine_core', rect: [3600, -400, 5400, 1300], ground: 'lawn' },
  { id: 'dist.karama', name: 'Al Karama', region: 'region.iron_dock', rect: [4400, -1900, 7200, 2950], ground: 'urban' },
  { id: 'dist.downtown', name: 'Downtown Dubai', region: 'region.citrine_core', rect: [-1800, -1150, 1600, 1150], ground: 'plaza' },
  { id: 'dist.d3', name: 'Dubai Design District', region: 'region.citrine_core', rect: [1600, -400, 3600, 1150], ground: 'plaza' },
  { id: 'dist.business_bay', name: 'Business Bay', region: 'region.citrine_core', rect: [-2700, 1150, 4400, 2950], ground: 'plaza' },
  { id: 'dist.al_quoz', name: 'Al Quoz', region: 'region.little_cartagena', rect: [-6200, -500, -1800, 2950], ground: 'urban' },
  { id: 'dist.autodrome', name: 'Motor City & Autodrome', region: 'region.heatridge', rect: [-6700, 2950, -4600, 4300], ground: 'sand' },
  { id: 'dist.al_qudra', name: 'Al Qudra Desert', region: 'region.heatridge', rect: [-12800, 2950, 7200, 5400], ground: 'sand' },
];

// the coastal road's z at x (for the Burj Al Arab causeway)
const roadZ = (id, x) => { const P = DUBAI_ROADS.find(r => r.id === id).ctrl; for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i]; if ((ax - x) * (bx - x) <= 0 && ax !== bx) return az + (bz - az) * (x - ax) / (bx - ax); } return coastZ(x) + 150; };
// Roads from the Blender city, plus links the file leaves out (the Palm crescent, the Burj Al Arab causeway, desert roads).
// Zabeel Road stops either side of the Dubai Frame, which stands on its line in the file.
const cutRoad = (r, z0, z1) => {
  if (r.id !== 'ns_4500') return [r];
  const a = r.ctrl.filter(p => p[1] < z0), b = r.ctrl.filter(p => p[1] > z1);
  return [{ ...r, ctrl: a.length > 1 ? a : [[4500, -3600], [4500, z0]] }, { ...r, id: r.id + '_s', ctrl: b.length > 1 ? b : [[4500, z1], [4500, 2205]] }];
};
export const ROADS = [
  ...DUBAI_ROADS.flatMap(({ width, ...r }) => cutRoad(r, -140, 140)),
  { id: 'palm_crescent', name: 'Palm Crescent Tunnel Road', kind: 'arterial', lanes: 1, clearance: 3, ctrl: [[-8600, -1972], [-8600, -2600]] },
  { id: 'burj_causeway', name: 'Burj Al Arab Causeway', kind: 'street', lanes: 1, clearance: 3, ctrl: [[-5820, Math.round(roadZ('jumeirah_beach_road', -5820))], [-5843, -1825]] },
  // from the desert straight to the Burj Khalifa: north through Business Bay (east of the tower at its foot), along the south and west sides of the lake, and
  // up onto Downtown's plaza (raised to the plaza's level with a gentle ramp) to the foot of the tower
  { id: 'burj_khalifa_road', name: 'Burj Khalifa Road', kind: 'arterial', lanes: 1, corner: 60,
    ctrl: [[0, 4100], [0, 520], [-450, 520], [-450, 90], [-130, 90]], elevated: [{ from: [0, 610], to: [-130, 90], height: 0.6 }] },
  { id: 'qudra_road', name: 'Al Qudra Road', kind: 'rural', lanes: 1, ctrl: [[-2700, 2665], [-2700, 5150]] },
  { id: 'desert_road', name: 'Al Qudra Desert Road', kind: 'rural', lanes: 1, ctrl: [[-11700, 4100], [6400, 4100]] },
  { id: 'emirates_road_e', name: 'Trade Centre Road South', kind: 'rural', lanes: 1, ctrl: [[3600, 2205], [3600, 4100]] },
  { id: 'emirates_road_w', name: 'Knowledge Village Road South', kind: 'rural', lanes: 1, ctrl: [[-9000, 3925], [-9000, 4100]] },
  { id: 'autodrome_road', name: 'Autodrome Road', kind: 'street', lanes: 1, ctrl: [[-5400, 3205], [-5400, 3460]] },
  { id: 'runway_road', name: 'Airfield Road', kind: 'street', lanes: 1, ctrl: [[-8700, 4100], [-8700, 4370]] },
  { id: 'airstrip_road', name: 'Skydive Road', kind: 'street', lanes: 1, ctrl: [[-3100, 4100], [-3100, 4450]] },
];
// Dubai Autodrome (the story's Pine Flat Speedway) and two desert airfields.
export const SPEEDWAY = { cx: -5600, cz: 3650, rx: 360, rz: 165, width: 18, bank: 0.12 };
// where the Autodrome's legal race nights sign you up (north gate, at the end of Autodrome Road)
export const SPEEDWAY_GATE = { x: -5400, z: 3450 };
export const RUNWAY = { x0: -9400, x1: -8100, z: 4450, width: 46 };
// Al Qudra Airport on the north side of the runway (Airfield Road ends on its apron): a terminal, a control tower,
// three hangars and parked planes that can be stolen (src/world/airport.js). Planes face the runway (+z).
export const AIRPORT = {
  id: 'airport.qudra', name: 'Al Qudra Airport', x: -8700, z: 4360,
  apron: [-9120, 4330, -8380, 4422],
  terminal: { x: -8930, z: 4298, w: 190, d: 36, h: 13 },
  tower: { x: -8770, z: 4300 },
  hangars: [-8600, -8520, -8440].map(x => ({ x, z: 4300, w: 62, d: 44 })),
  planes: [
    { spec: 'veh.plane.biz', x: -9040, z: 4388, paint: '#f4efe6' },
    { spec: 'veh.plane.biz', x: -8990, z: 4388, paint: '#1b1d24' },
    { spec: 'veh.plane.tour', x: -8930, z: 4392, paint: '#e8a33a' },
    { spec: 'veh.plane.cessnaish', x: -8880, z: 4394, paint: '#c0392b' },
    { spec: 'veh.plane.cessnaish', x: -8845, z: 4394, paint: '#2980b9' },
    { spec: 'veh.plane.stunt', x: -8600, z: 4310, paint: '#d4af37' },
    { spec: 'veh.plane.biz', x: -8520, z: 4306, paint: '#9aa3a8' },
  ],
};
export const AIRSTRIP = { x0: -3400, x1: -2880, z: 4500, width: 26 };
// Piers and boardwalks: Dubai's quays are seawalls, so only a few short jetties.
const jetty = (id, x, len, width) => ({ id, pts: [[x, coastZ(x) + 30], [x, coastZ(x) - len]], width, height: 2.0 });
export const DECKS = [jetty('jbr_jetty', -11560, 120, 6), jetty('kite_jetty', -4800, 110, 5), jetty('port_jetty', 5300, 120, 8)];
// fishing spots: the jetty ends, a Marina quay and the canal promenade
export const FISHING = [{ x: -11560, z: coastZ(-11560) - 112 }, { x: -4800, z: coastZ(-4800) - 102 }, { x: 5300, z: coastZ(5300) - 112 }, { x: -10400, z: 95, quay: true }, { x: 0, z: 1645, quay: true }];

// Landmark positions the story refers to by id: translated from Solara. Hero models are not used in Dubai;
// the Blender city provides the skyline, and DUBAI_LANDMARKS lists the named sights.
export const LANDMARK_POS = Object.fromEntries(Object.entries(SOLARA_LM).map(([id, [x, z]]) => {
  const p = fromSolara(x, z); return [id, [Math.round(p.x), Math.round(p.z), 'marker']];
}));

// Points of interest: translated from Solara, renamed where Dubai has an obvious equivalent, and moved where the
// water or the city requires (docks on quays, the ferry between Jumeirah and the Palm, helipads).
const DUBAI_PLACE = {
  'safe.cami': { name: "Camila's Walk-up, Al Quoz" }, 'safe.wade': { name: "Wade's Desert Garage" },
  'safe.loft': { name: 'Al Quoz Warehouse Loft' }, 'safe.marina': { name: 'Marina Locker House', x: -10300, z: 160, near: 'quay' },
  'safe.penthouse': { name: 'Business Bay Penthouse 41A' }, 'safe.conch': { name: 'Palm Frond Villa', x: -8900, z: -1700 },
  'safe.stilt': { name: 'Marina Houseboat Hide', x: -10900, z: 120, near: 'quay' },
  'clinic.ourlady': { name: 'Rashid Hospital' }, 'clinic.ward': { name: 'Al Quoz Clinic' }, 'clinic.ridge': { name: 'Al Qudra Medical Post' },
  'clinic.keys': { name: 'Palm Medical Centre', x: -8600, z: -1500 }, 'clinic.gulf': { name: 'Jebel Ali Urgent Care' },
  'police.cbpd': { name: 'Dubai Police HQ' }, 'police.sheriff': { name: 'Desert Patrol Station' }, 'police.trooper': { name: 'Al Barsha Police Station' },
  'police.port': { name: 'Port Police' }, 'police.coast': { name: 'Coast Guard Station', x: 5450, z: -3700, near: 'quay' },
  'police.ranger': { name: 'Marina Police Post', x: -10600, z: 200 },
  'ferry.pier': { name: 'Jumeirah Water Taxi', x: -5500, z: -1350, near: 'quay' }, 'ferry.paloma': { name: 'Atlantis Water Taxi', x: -8560, z: -2560, near: 'quay' },
  'dock.goldpoint': { name: 'Dubai Marina Yacht Club', x: -10350, z: 100, near: 'quay' }, 'dock.fishhouse': { name: 'Port Rashid Wharf', x: 5300, z: -3780, near: 'quay' },
  'dock.reach': { name: 'Marina West Jetty', x: -10950, z: 60, near: 'quay' }, 'dock.cattail': { name: 'Palm Frond Landing', x: -9200, z: -1900, near: 'quay' },
  'dock.bait': { name: 'Jebel Ali Boat Ramp', x: -12300, z: 250, near: 'quay' }, 'dock.paloma': { name: 'Atlantis Charter Row', x: -8200, z: -2620, near: 'quay' },
  'dock.pier': { name: 'JBR Jet Rentals', x: -11560, z: -40, near: 'quay' }, 'dock.csu': { name: 'Business Bay Abra Station', x: 0, z: 1640, near: 'quay' },
  'pad.crew': { name: 'Jebel Ali Helipad', x: -12300, z: 1400 }, 'pad.paloma': { name: 'Burj Al Arab Helipad', x: -5700, z: -1180 },
  'shop.boats': { name: 'Marina Boat Dealers', x: -10150, z: 230 }, 'shop.air': { name: 'Skydive Air Sales', x: -3150, z: 4420 },
  'story.cinder_spit': { x: 5920, z: -4380 }, 'story.solara_club': { name: 'The Jumeirah Club' }, 'story.aurelia_campus': { name: 'Aurelia Holdings, Business Bay' },
  'shop.keyslime': { x: -8650, z: -1300 }, 'store.express_6': { x: -8560, z: -1100 },
};
export const MARKETS = [
  { id: 'market.alquoz', name: 'Al Quoz Street Market', x: -2715, z: 1082, yaw: 1.57 },
  { id: 'market.alquoz_south', name: 'Al Wasl Fruit Souk', x: -2684, z: 1988, yaw: -1.57 },
  { id: 'market.meydan', name: 'Meydan Road Market', x: -1784, z: 2281, yaw: -1.57 },
  { id: 'market.boulevard', name: 'Boulevard Night Market', x: -885, z: 1462, yaw: -1.57 },
  { id: 'market.difc', name: 'Financial Centre Souk', x: 916, z: 1238, yaw: -1.57 },
  { id: 'market.sports', name: 'Sports City Souk', x: -10784, z: 1403, yaw: -1.57 },
];
const METRO = DUBAI_LANDMARKS.filter(m => m.metro);
const METRO_IDS = ['metro.sol', 'metro.csu', 'metro.galleria', 'metro.southrail', 'metro.ledger', 'metro.emirates', 'metro.trade'];
export const POIS = [
  ...SOLARA_POIS.filter(p => p.type !== 'metro').map(p => {
    const o = DUBAI_PLACE[p.id] || {};
    const at = o.x !== undefined ? { x: o.x, z: o.z } : fromSolara(p.x, p.z);
    return { ...p, ...o, x: Math.round(at.x), z: Math.round(at.z), solara: [p.x, p.z] };
  }),
  // outdoor street markets: fruit stalls and a gun stall beside the road (yaw faces the road)
  ...MARKETS.map(m => ({ ...m, type: 'market' })),
  { id: 'airport.qudra', type: 'airport', name: 'Al Qudra Airport', x: -8700, z: 4360 },
  // the three small properties of challenge #49 (Triple Property)
  ...CH_PROPERTIES,
  // the metro: one stop under each elevated station of the Red Line
  ...METRO.map((m, i) => ({ id: METRO_IDS[i] || 'metro.' + i, type: 'metro', name: m.name, x: Math.round(m.x), z: Math.round(m.z + 30) })),
];

export const AGENCIES = {
  ...SOLARA_AGENCIES,
  cbpd: { ...SOLARA_AGENCIES.cbpd, name: 'Dubai Police' }, sheriff: { ...SOLARA_AGENCIES.sheriff, name: 'Desert Patrol' },
  trooper: { ...SOLARA_AGENCIES.trooper, name: 'Highway Patrol' }, coast: { ...SOLARA_AGENCIES.coast, name: 'Coast Guard' },
  ranger: { ...SOLARA_AGENCIES.ranger, name: 'Marine Police' }, campus: { ...SOLARA_AGENCIES.campus, name: 'Free Zone Security' },
};
