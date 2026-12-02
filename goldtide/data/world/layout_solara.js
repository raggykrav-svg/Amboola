// ARCHIVED: the original Solara map. The game now uses data/world/layout.js (Dubai); this file stays as the source
// coordinate system for the Act 1 mission data, which src/world/solara_to_dubai.js translates onto Dubai.
// The map of Solara (doc 3.1-3.5), compressed to a browser-sized world. Units: meters. +x = east, +z = south (north is -z).
// North: Ridge County. West: Mangrove Reach and the Gulfveil service coast on the Gulf. East: Amber Shore on the ocean.
// South: Citrine Bay with Iron Dock and Goldpoint on its shore; the Saffron Keys beyond, reached by the Saffron Span.
// Nothing here copies a real city's block layout: the grid, coastline and road names are invented.

export const WORLD = { x0: -5400, z0: -5800, x1: 4600, z1: 6400, res: 8, seaFloor: -14 };

// Coastlines (clockwise polygons). 'beach' edges get a sand slope, others get a seawall.
export const MAINLAND = [
  [-4750, -5800], [3350, -5800], [3350, -3600], [3250, -2950], [3200, -2500], [3120, -2050], [3060, -1500],
  [2900, -1050], [2870, -500], [2860, 300], [2855, 1000], [2870, 1600], [2860, 2050], [2600, 2160], [2380, 2080],
  [2300, 1800], [2000, 1700], [1500, 1640], [1000, 1580], [420, 1570], [120, 1720], [60, 2000], [-600, 2010],
  [-1500, 2020], [-2300, 2060], [-2450, 2350], [-2750, 2850], [-3300, 3150], [-4150, 3120], [-4800, 2850],
  [-5000, 2300], [-5050, 1500], [-5000, 700], [-5150, 0], [-5050, -900], [-5100, -1800], [-4900, -2500],
  [-4800, -3300], [-4700, -4300], [-4750, -5000],
];
export const ISLANDS = [
  { id: 'heron_cay', poly: ellipse(3560, -1820, 260, 190, 14), beach: true, base: 2.6 },
  { id: 'cinder_spit', poly: ellipse(-260, 2860, 170, 90, 12), beach: true, base: 1.4 },
  { id: 'paloma_key', poly: [[2380, 4120], [2900, 4020], [3450, 4080], [3620, 4260], [3420, 4470], [2850, 4520], [2420, 4440], [2300, 4280]], beach: true, base: 1.8 },
  { id: 'mid_key_a', poly: ellipse(2150, 4680, 170, 90, 10), beach: true, base: 1.4 },
  { id: 'conch_key', poly: ellipse(1780, 4930, 360, 190, 14), beach: true, base: 1.8 },
  { id: 'mid_key_b', poly: ellipse(1260, 5150, 160, 80, 10), beach: true, base: 1.3 },
  { id: 'isla_fuego', poly: ellipse(700, 5330, 420, 230, 16), beach: true, base: 2.0 },
  { id: 'mid_key_c', poly: ellipse(120, 5520, 140, 80, 10), beach: true, base: 1.3 },
  { id: 'fort_saffron', poly: ellipse(-480, 5700, 330, 230, 14), beach: false, base: 2.4 },
  { id: 'reef_cay', poly: ellipse(4050, 5350, 90, 60, 8), beach: true, base: 0.9 },
  { id: 'sand_cay', poly: ellipse(1720, 5640, 120, 70, 8), beach: true, base: 0.8 },
];
// The Low-Tide Road (lm.sandbar): a strip that is dry only when the tide is low.
export const SANDBAR = { pts: [[1760, 5100], [1745, 5350], [1725, 5580]], width: 22, height: -0.05 };

function ellipse(cx, cz, rx, rz, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, wob = 1 + 0.08 * Math.sin(a * 3 + cx);
    out.push([Math.round(cx + Math.cos(a) * rx * wob), Math.round(cz + Math.sin(a) * rz * wob)]);
  }
  return out;
}

// Rivers and canals carved out of the land. width in meters. 'wall' banks get seawalls.
export const WATERWAYS = [
  { id: 'cartagena_river', name: 'Cartagena River', width: 46, wall: true,
    pts: [[-2500, -150], [-1900, 100], [-1450, 380], [-1050, 620], [-800, 820], [-650, 1000], [-480, 1300], [-440, 1650], [-430, 2060]] },
  { id: 'ward_canal', name: 'Ward Canal', width: 30, wall: true, pts: [[1250, 610], [1250, 1640]] },
  { id: 'east_canal', name: 'Lock Canal', width: 22, wall: true, pts: [[1085, 760], [1415, 760]] },
  { id: 'west_canal', name: 'Mill Canal', width: 20, wall: true, pts: [[1085, 1060], [1415, 1060]] },
  { id: 'heron_canal_a', name: 'Heron Canal', width: 26, wall: false, pts: [[-760, -1380], [1400, -1380]] },
  { id: 'heron_canal_b', name: 'Heron Canal South', width: 22, wall: false, pts: [[-760, -930], [1400, -930]] },
  { id: 'drydock_basin', name: 'Drydock 4', width: 70, wall: true, pts: [[-2000, 1640], [-1700, 1660], [-1700, 2050]] },
  { id: 'stilt_lagoon', name: 'Cattail Lagoon', width: 260, wall: false, pts: [[-4200, -150], [-3600, -60]] },
  { id: 'reach_channel_a', name: 'Sawfish Channel', width: 70, wall: false, pts: [[-2450, -1500], [-2900, -1150], [-3300, -900], [-3900, -760], [-4600, -820], [-5100, -760]] },
  { id: 'reach_channel_b', name: 'Blackwater Channel', width: 60, wall: false, pts: [[-3100, -560], [-3500, 0], [-3950, 400], [-4400, 650], [-5100, 900]] },
  { id: 'reach_channel_c', name: 'Hammock Run', width: 45, wall: false, pts: [[-2400, 650], [-2900, 520], [-3300, 360], [-3600, 120]] },
  { id: 'labyrinth_1', name: 'Blackwater Labyrinth', width: 30, wall: false, pts: [[-4700, 200], [-4500, 420], [-4650, 650], [-4300, 820], [-4000, 640]] },
  { id: 'labyrinth_2', name: 'Blackwater Labyrinth', width: 28, wall: false, pts: [[-4250, 250], [-4050, 500], [-4350, 980], [-4800, 1050]] },
  { id: 'sinkhole', name: "Devil's Punch Sink", width: 120, wall: false, pts: [[-3480, -4120], [-3420, -4100]] },
];

// Terrain shapes that rise above the flat coastal plain.
export const HILLS = [
  { id: 'high_steps', x: -300, z: 100, r: 330, h: 16, plateau: 0.45 },
  { id: 'palisades_ridge', x: 2350, z: -2050, r: 1100, h: 14, plateau: 0.2 },
  { id: 'overlook_bluff', x: 3000, z: -2450, r: 300, h: 10, plateau: 0.5 },
  { id: 'fort_hill', x: -480, z: 5700, r: 200, h: 6, plateau: 0.4 },
];

// Areas leveled to one height (tracks, runways, compounds, the town) so they are not laid over rolling hills.
export const FLATS = [
  { id: 'speedway', rect: [-2640, -3600, -1760, -3120] },
  { id: 'sol', rect: [-4480, -3020, -2920, -2560] },
  { id: 'paloma_strip', rect: [2900, 4185, 3530, 4280] },
  { id: 'prison', rect: [760, -5060, 1840, -4340] },
  { id: 'heatridge_town', rect: [-1000, -3950, 200, -3300] },
  { id: 'chapel_cross', rect: [1900, -3800, 2500, -3450] },
  { id: 'drive_in', rect: [430, -3720, 780, -3380] },
  { id: 'fire_tower', rect: [-1900, -4480, -1740, -4320] },
];

// Regions (doc 3.3): which county and wanted agency own the ground. Order matters: first match wins.
export const REGION_RECTS = [
  { id: 'region.saffron_keys', rect: [-1200, 3700, 4600, 6400] },
  { id: 'region.north_palisades', rect: [1450, -2700, 3800, -1000] },
  { id: 'region.amber_shore', rect: [2350, -1000, 3300, 2200] },
  { id: 'region.lantern_row', rect: [1450, -1000, 2350, 100] },
  { id: 'region.citrine_core', rect: [500, -700, 2350, 1700] },
  { id: 'region.csu', rect: [-1200, -700, 500, -150] },
  { id: 'region.little_cartagena', rect: [-2420, -700, 500, 1000] },
  { id: 'region.iron_dock', rect: [-2420, 1000, 500, 2100] },
  { id: 'region.white_heron', rect: [-2420, -2560, 1450, -700] },
  { id: 'region.gulfveil', rect: [-5400, 1000, -2420, 3300] },
  { id: 'region.mangrove', rect: [-5400, -2560, -2420, 1000] },
  { id: 'region.heatridge', rect: [-5400, -5800, 3800, -2560] },
];

// Districts (doc 3.4) as rectangles with a building kit and a street grid spacing [x, z].
// kit names are defined in data/world/kits.js. 'grid: null' = no local streets (authored roads only).
export const ZONES = [
  // Citrine Bay Core
  { id: 'dist.civic_park', rect: [500, -700, 1000, 0], kit: 'park_civic', grid: [250, 175] },
  { id: 'dist.old_mission', rect: [500, 0, 1000, 450], kit: 'deco_old', grid: [100, 90] },
  { id: 'dist.downtown_ledger', rect: [1000, -700, 1450, 600], kit: 'tower', grid: [112, 108] },
  { id: 'dist.mirage_strip', rect: [1450, 100, 2350, 600], kit: 'neon_strip', grid: [112, 125] },
  { id: 'dist.brick_yard', rect: [500, 450, 1000, 1000], kit: 'brick', grid: [125, 110] },
  { id: 'dist.canal_wards', rect: [1000, 600, 1500, 1580], kit: 'canal', grid: [125, 150], skipV: [1250] },
  { id: 'dist.south_rail', rect: [500, 1000, 1000, 1570], kit: 'brick_rail', grid: [125, 140] },
  { id: 'dist.goldpoint', rect: [1500, 600, 2350, 1700], kit: 'goldpoint', grid: [170, 180] },
  // Lantern Row
  { id: 'dist.lantern_spine', rect: [1450, -1000, 1900, 100], kit: 'lantern', grid: [90, 110] },
  { id: 'dist.midtown_east', rect: [1900, -1000, 2350, 100], kit: 'midtown', grid: [112, 110] },
  // CSU
  { id: 'dist.campus_green', rect: [-700, -700, 0, -150], kit: 'campus', grid: [175, 275] },
  { id: 'dist.museum_mile', rect: [0, -700, 500, -150], kit: 'museum', grid: [125, 275] },
  { id: 'dist.marina_college', rect: [-1200, -700, -700, -150], kit: 'campus_marine', grid: [250, 275] },
  // Little Cartagena
  { id: 'dist.high_steps', rect: [-600, -150, 0, 350], kit: 'hill_town', grid: [150, 125] },
  { id: 'dist.plaza_flamboyan', rect: [0, -150, 500, 350], kit: 'cartagena', grid: [83, 83] },
  { id: 'dist.river_street', rect: [-1200, -150, -600, 1000], kit: 'cartagena_river', grid: [100, 96] },
  { id: 'dist.river_street', rect: [-2420, -700, -1200, 1000], kit: 'cartagena_river', grid: [245, 200] },
  { id: 'dist.orange_yards', rect: [-600, 350, 500, 1000], kit: 'cartagena', grid: [100, 108] },
  // Iron Dock
  { id: 'dist.westyard', rect: [-2420, 1000, -1500, 1620], kit: 'yard', grid: [184, 155] },
  { id: 'dist.container_city', rect: [-1500, 1000, -600, 2010], kit: 'containers', grid: [225, 200] },
  { id: 'dist.port_authority', rect: [-600, 1000, 0, 2010], kit: 'port', grid: [300, 250] },
  { id: 'dist.fish_house', rect: [0, 1000, 500, 1720], kit: 'fishhouse', grid: [250, 120] },
  { id: 'dist.drydock', rect: [-2420, 1620, -1500, 2060], kit: 'drydock', grid: null },
  // White Heron
  { id: 'dist.culdesac_grove', rect: [-2420, -2560, -1000, -1500], kit: 'suburb', grid: [158, 132] },
  { id: 'dist.heron_mall', rect: [-1000, -2560, 0, -1600], kit: 'mall', grid: [500, 320] },
  { id: 'dist.bigbox_mile', rect: [0, -2560, 1450, -1600], kit: 'bigbox', grid: [290, 320] },
  { id: 'dist.friday_lights', rect: [-2420, -1500, -800, -700], kit: 'stadium', grid: [405, 400] },
  { id: 'dist.canal_suburb', rect: [-800, -1600, 1450, -700], kit: 'suburb_canal', grid: [160, 150] },
  // North Palisades
  { id: 'dist.palisades_drive', rect: [1450, -2700, 2400, -1700], kit: 'estate', grid: null },
  { id: 'dist.orchid_gate', rect: [1450, -1700, 2400, -1000], kit: 'estate', grid: [475, 350] },
  { id: 'dist.club_solara', rect: [2400, -2700, 3300, -1000], kit: 'club', grid: null },
  { id: 'dist.private_cay', rect: [3300, -2050, 3850, -1600], kit: 'estate_cay', grid: null },
  // Amber Shore (Ocean Avenue is the line x = 2450)
  { id: 'dist.north_amber', rect: [2350, -1000, 2900, -300], kit: 'beach_house', grid: [100, 140], gx: [2350, 2450] },
  { id: 'dist.sandalwood', rect: [2350, -300, 2900, 400], kit: 'beach_hotel', grid: [100, 140], gx: [2350, 2450] },
  { id: 'dist.hotel_row', rect: [2350, 400, 2900, 1000], kit: 'beach_hotel', grid: [100, 120], gx: [2350, 2450] },
  { id: 'dist.amber_pier', rect: [2350, 1000, 2900, 1500], kit: 'pier', grid: [100, 125], gx: [2350, 2450] },
  { id: 'dist.cove_rental', rect: [2350, 1500, 2900, 2100], kit: 'beach_house', grid: [100, 150], gx: [2350, 2450] },
  // Ridge County
  { id: 'dist.heatridge_town', rect: [-1000, -3950, 200, -3300], kit: 'rural_town', grid: [150, 130] },
  { id: 'dist.pine_speedway', rect: [-2800, -3650, -1650, -3050], kit: 'speedway', grid: null },
  { id: 'dist.cattle_line', rect: [200, -3300, 3300, -2700], kit: 'ranch', grid: null },
  { id: 'dist.sinkhole_scrub', rect: [-4600, -4700, -2800, -3300], kit: 'scrub', grid: null },
  { id: 'dist.ridge_prison', rect: [700, -5100, 1900, -4300], kit: 'prison', grid: null },
  { id: 'dist.chapel_cross', rect: [1700, -3950, 2700, -3350], kit: 'ranch_town', grid: null },
  { id: 'dist.airport', rect: [-4500, -3250, -2700, -2550], kit: 'airport', grid: null, region: 'region.white_heron' },
  // Mangrove Reach
  { id: 'dist.reach_visitor', rect: [-3150, -1200, -2450, -560], kit: 'reach', grid: null },
  { id: 'dist.stilt_town', rect: [-4250, -420, -3500, 260], kit: 'stilt', grid: null },
  { id: 'dist.blackwater_labyrinth', rect: [-5000, 150, -3900, 1050], kit: 'wild', grid: null },
  { id: 'dist.hammock_camp', rect: [-3350, 250, -2600, 950], kit: 'hammock', grid: null },
  // Gulfveil
  { id: 'dist.flare_row', rect: [-4300, 1650, -3000, 2750], kit: 'refinery', grid: [325, 275] },
  { id: 'dist.bait_mile', rect: [-3000, 1100, -2420, 2300], kit: 'motel', grid: [290, 300] },
  { id: 'dist.crew_yard', rect: [-5000, 2200, -4300, 3000], kit: 'yard_gulf', grid: [350, 400] },
  // Saffron Keys
  { id: 'dist.paloma_key', rect: [2280, 4000, 3650, 4550], kit: 'key_town', grid: null },
  { id: 'dist.conch_cottages', rect: [1400, 4700, 2350, 5150], kit: 'cottage', grid: null },
  { id: 'dist.isla_fuego', rect: [250, 5080, 1150, 5600], kit: 'party_cay', grid: null },
  { id: 'dist.navy_remnant', rect: [-850, 5450, -100, 5950], kit: 'fort', grid: null },
  { id: 'dist.outer_reef', rect: [3700, 4900, 4500, 5700], kit: 'none', grid: null },
];

// Authored roads: highways, rural roads, scenic drives. kind: highway | arterial | street | rural | dirt.
// elev: optional [[s0, s1, height]] spans (meters along the road) for elevated decks (the Loop through the core and port).
// clearance: minimum height above water where the road crosses it (bridges are automatic).
export const ROADS = [
  { id: 'palmetto_loop', name: 'Palmetto Loop', kind: 'highway', lanes: 2, closed: true, smooth: 90,
    ctrl: [[-2420, -2560], [1500, -2560], [1500, 1450], [-2420, 1450]], corner: 140,
    elevated: [{ from: [1500, -1080], to: [-2080, 1450], height: 9 }] },
  { id: 'ridge_expressway', name: 'Ridge Expressway', kind: 'highway', lanes: 2,
    ctrl: [[-420, -2560], [-430, -3000], [-400, -3320], [-400, -3950], [-380, -4600], [-420, -5750]] },
  { id: 'cattle_line', name: 'Cattle Line Road', kind: 'rural', lanes: 1, smooth: 60,
    ctrl: [[-4600, -3050], [-3600, -2990], [-2700, -3040], [-1600, -3000], [-430, -3010], [800, -2960], [1900, -3020], [3200, -2980]] },
  { id: 'reach_causeway', name: 'Reach Causeway', kind: 'highway', lanes: 1, clearance: 2.6, smooth: 120,
    ctrl: [[-2420, -700], [-2800, -720], [-3300, -640], [-3800, -560], [-4320, -380], [-4480, 300], [-4420, 1000], [-4300, 1500]] },
  { id: 'gulfveil_service', name: 'Gulfveil Service Road', kind: 'arterial', lanes: 1, smooth: 80,
    ctrl: [[-2420, 1310], [-2900, 1340], [-3600, 1450], [-4300, 1500], [-4720, 1850], [-4650, 2650]] },
  { id: 'ocean_avenue', name: 'Ocean Avenue', kind: 'arterial', lanes: 2, ctrl: [[2450, -1000], [2450, 2080]] },
  { id: 'palisades_drive', name: 'Palisades Drive', kind: 'street', lanes: 1, smooth: 60,
    ctrl: [[1500, -2300], [1900, -2180], [2250, -2380], [2620, -2230], [2930, -1900], [2820, -1480], [2600, -1180], [2450, -1000]] },
  { id: 'overlook_spur', name: "Widow's Overlook Road", kind: 'street', lanes: 1, smooth: 40, ctrl: [[2620, -2230], [2850, -2420], [3060, -2500]] },
  { id: 'heron_cay_bridge', name: 'Heron Cay Bridge', kind: 'street', lanes: 1, clearance: 5, ctrl: [[2930, -1900], [3180, -1860], [3420, -1830], [3640, -1800]] },
  { id: 'saffron_span', name: 'Saffron Span', kind: 'highway', lanes: 1, clearance: 9, smooth: 160, span: true,
    ctrl: [[2450, 2080], [2470, 2400], [2560, 3000], [2600, 3600], [2520, 4180], [2700, 4260]] },
  { id: 'keys_road', name: 'Overseas Road', kind: 'rural', lanes: 1, clearance: 4, smooth: 90,
    ctrl: [[3500, 4250], [2700, 4260], [2420, 4380], [2150, 4680], [1800, 4920], [1260, 5150], [700, 5300], [120, 5520], [-420, 5660]] },
  { id: 'mirage_line', name: 'Mirage Line', kind: 'arterial', lanes: 1, ctrl: [[1460, 580], [2340, 120]] },
  { id: 'speedway_access', name: 'Speedway Road', kind: 'rural', lanes: 1, ctrl: [[-2200, -3030], [-2200, -3080]] },
  { id: 'scrub_road', name: 'Scrub Road', kind: 'dirt', lanes: 1, smooth: 60, ctrl: [[-3200, -2995], [-3350, -3600], [-3600, -4200], [-3300, -4800], [-2600, -5100]] },
  { id: 'prison_road', name: 'Saltflat Road', kind: 'rural', lanes: 1, smooth: 60, ctrl: [[-380, -4600], [300, -4620], [900, -4650]] },
  { id: 'chapel_road', name: 'Chapel Road', kind: 'rural', lanes: 1, smooth: 50, ctrl: [[1900, -3020], [2050, -3400], [2200, -3700]] },
  { id: 'ranch_road', name: 'Pinewood Lane', kind: 'dirt', lanes: 1, smooth: 50, ctrl: [[800, -2960], [700, -3500], [1100, -4000], [900, -4300]] },
  { id: 'fire_tower_road', name: 'Fire Tower Trail', kind: 'dirt', lanes: 1, smooth: 50, ctrl: [[-1600, -3000], [-1700, -3700], [-1820, -4380]] },
  { id: 'airport_road', name: 'Runway Boulevard', kind: 'arterial', lanes: 2, smooth: 60, ctrl: [[-2420, -2380], [-2700, -2560], [-3150, -2700]] },
  { id: 'visitor_road', name: 'Visitor Center Drive', kind: 'street', lanes: 1, clearance: 2, ctrl: [[-2780, -718], [-2780, -900]] },
  { id: 'stilt_road', name: 'Cattail Road', kind: 'dirt', lanes: 1, clearance: 1.6, smooth: 40, ctrl: [[-3800, -560], [-3820, -250]] },
  { id: 'hammock_road', name: 'Hammock Road', kind: 'dirt', lanes: 1, clearance: 1.6, smooth: 60, ctrl: [[-3050, -660], [-2980, 0], [-2950, 560]] },
  { id: 'drydock_road', name: 'Slipway Road', kind: 'street', lanes: 1, ctrl: [[-1500, 1620], [-2300, 1620]] },
  { id: 'ridge_connector', name: 'Heatridge Connector', kind: 'rural', lanes: 1, smooth: 60, ctrl: [[-2000, -2560], [-2150, -2800], [-2250, -3030]] },
  { id: 'welcome_spur', name: 'Welcome Center Road', kind: 'rural', lanes: 1, ctrl: [[-420, -5450], [-250, -5470]] },
];

// Pine Flat Speedway oval (a racing surface, not part of the traffic graph).
export const SPEEDWAY = { cx: -2200, cz: -3360, rx: 360, rz: 165, width: 18, bank: 0.12 };
// The SOL runway.
export const RUNWAY = { x0: -4350, x1: -3050, z: -2860, width: 46 };
// Paloma Key airstrip.
export const AIRSTRIP = { x0: 2950, x1: 3480, z: 4230, width: 26 };
// Amber Pier, the Sawfish Boardwalk and the Cattail boardwalks (walkable decks over water).
export const DECKS = [
  { id: 'amber_pier', pts: [[2780, 1210], [3260, 1210]], width: 22, height: 3.2 },
  { id: 'paloma_charter', pts: [[2600, 4462], [2600, 4640]], width: 8, height: 1.8 },
  { id: 'paloma_charter2', pts: [[2720, 4478], [2720, 4610]], width: 6, height: 1.8 },
  { id: 'sawfish_boardwalk', pts: [[-2790, -905], [-2950, -1000], [-3150, -980], [-3250, -1120], [-3050, -1250], [-2900, -1180]], width: 4, height: 1.6 },
  { id: 'cattail_walk_1', pts: [[-3820, -250], [-3900, -150], [-4050, -120], [-4150, 0]], width: 3.5, height: 1.5 },
  { id: 'cattail_walk_2', pts: [[-3900, -150], [-3880, 40], [-3780, 120]], width: 3.5, height: 1.5 },
  { id: 'goldpoint_docks', pts: [[1800, 1500], [1800, 1590]], width: 5, height: 1.6 },
  { id: 'goldpoint_docks2', pts: [[1900, 1500], [1900, 1600]], width: 5, height: 1.6 },
  { id: 'goldpoint_docks3', pts: [[2000, 1505], [2000, 1610]], width: 5, height: 1.6 },
  { id: 'fishhouse_pier', pts: [[260, 1600], [330, 1700]], width: 10, height: 2.0 },
  { id: 'bait_pier', pts: [[-2560, 2420], [-2700, 2520]], width: 5, height: 1.8 },
  { id: 'fort_pier', pts: [[-300, 5560], [-180, 5470]], width: 8, height: 2.0 },
  { id: 'fuego_dock', pts: [[700, 5100], [700, 5040]], width: 8, height: 1.6 },
  { id: 'cinder_dock', pts: [[-140, 2810], [-60, 2790]], width: 4, height: 1.2 },
  { id: 'heron_dock', pts: [[3700, -1700], [3780, -1660]], width: 5, height: 1.6 },
];

// Landmark positions for every landmark in data/catalog/landmarks.js. model: a hero model in src/world/landmarks.js,
// or 'marker' for a named place (a sign and a plaque) on an ordinary building kit.
export const LANDMARK_POS = {
  'lm.exchange_clock': [1180, 160, 'clock_tower'], 'lm.ferrer_bridge': [1250, 880, 'bascule'],
  'lm.aurelia_spire': [1960, 1120, 'spire'], 'lm.band_shell': [760, -380, 'band_shell'], 'lm.ferris': [3120, 1130, 'wheel'],
  'lm.lifeguard_hq': [2760, 1080, 'lifeguard'], 'lm.crane_row': [-1150, 1985, 'cranes'], 'lm.hull_4': [-1850, 1845, 'hull'],
  'lm.flamboyan_mural': [205, 135, 'mural'], 'lm.bakery_24': [140, 45, 'marker'], 'lm.orchid_gates': [1900, -1330, 'gates'],
  'lm.overlook': [3060, -2500, 'overlook'], 'lm.water_tower': [-230, -3720, 'water_tower'], 'lm.speedway_lights': [-2200, -3360, 'speedway'],
  'lm.causeway': [-3300, -640, 'marker'], 'lm.lighthouse': [720, 5545, 'lighthouse'], 'lm.span': [2580, 3300, 'span_arch'],
  'lm.flare': [-3520, 2080, 'flare_stack'], 'lm.planetarium': [260, -520, 'dome'], 'lm.library': [-380, -450, 'brutal_block'],
  'lm.cathedral': [760, 210, 'cathedral'], 'lm.metro_hub': [1270, 440, 'metro_station'], 'lm.fish_market': [210, 1450, 'auction_house'],
  'lm.mall_atrium': [-500, -2050, 'mall'], 'lm.stadium': [-1560, -1100, 'stadium'], 'lm.prison_lights': [1300, -4700, 'prison'],
  'lm.visitor_tower': [-2830, -960, 'obs_tower'], 'lm.airstrip': [3200, 4230, 'marker'], 'lm.charter_docks': [2640, 4520, 'marker'],
  'lm.refinery_gate': [-3020, 1830, 'gate_arch'], 'lm.night_market': [1660, -480, 'night_market'], 'lm.csu_fountain': [-350, -260, 'fountain'],
  'lm.private_bridge': [3300, -1845, 'marker'], 'lm.canal_lock': [1250, 760, 'marker'], 'lm.billboard_horse': [-1100, -2600, 'billboard_horse'],
  'lm.pawn_harlan': [-520, -3640, 'marker'], 'lm.radio_tower': [-1820, -4400, 'lattice_tower'], 'lm.sub_pen': [-700, 5800, 'sub_pen'],
  'lm.sandbar': [1745, 5350, 'marker'], 'lm.hog_heaven': [2150, -3650, 'marker'], 'lm.ice_plant': [-350, 1150, 'marker'],
  'lm.tire_mountain': [-2050, 1150, 'tire_mountain'], 'lm.domino_park': [330, 300, 'domino_park'], 'lm.high_steps_shrine': [-250, 60, 'shrine'],
  'lm.orange_court': [-80, 640, 'court'], 'lm.marina_mall': [1880, 1440, 'marker'], 'lm.southrail_market': [720, 1260, 'arch_market'],
  'lm.canal_gondola': [1250, 1300, 'marker'], 'lm.deco_cinema': [880, 340, 'marker'], 'lm.courthouse': [1120, -300, 'marker'],
  'lm.police_hq': [1330, -560, 'marker'], 'lm.sheriff_hq': [-760, -3420, 'marker'], 'lm.trooper_post': [-2120, -1650, 'marker'],
  'lm.palladium_hq': [2180, 820, 'marker'], 'lm.aurelia_campus': [1700, 900, 'marker'], 'lm.supercenter': [700, -2100, 'marker'],
  'lm.outfitters': [250, -1880, 'marker'], 'lm.hoa_club': [-1700, -2000, 'marker'], 'lm.tailgate': [-1150, -1250, 'marker'],
  'lm.sink_lookout': [-3420, -4260, 'marker'], 'lm.packing': [1400, -3150, 'marker'], 'lm.visitor_boardwalk': [-3050, -1090, 'marker'],
  'lm.general_store': [-3780, -300, 'marker'], 'lm.research_shack': [-4500, 760, 'marker'], 'lm.ferry': [3000, 4150, 'marker'],
  'lm.roosters': [1850, 4960, 'marker'], 'lm.cg_pier': [-250, 5530, 'marker'], 'lm.smoked_fish': [-2650, 2300, 'marker'],
  'lm.union_hall': [-200, 1180, 'marker'], 'lm.helipads': [-4650, 2450, 'helipad'], 'lm.karaoke': [1700, -250, 'marker'],
  'lm.mahjong': [1600, -700, 'marker'], 'lm.marine_tank': [-950, -380, 'marker'], 'lm.boathouse': [-1050, -180, 'marker'],
  'lm.hotel_royal': [2540, 600, 'marker'], 'lm.hotel_new': [2540, 820, 'marker'], 'lm.volleyball': [2720, 50, 'volleyball'],
  'lm.surf_break': [2860, -700, 'marker'], 'lm.timeshare': [2420, 1700, 'marker'], 'lm.golf': [2000, -2250, 'golf'],
  'lm.tennis': [2700, -2050, 'tennis'], 'lm.metro_south': [660, 1320, 'metro_station'], 'lm.bus_depot': [-200, 1420, 'marker'],
  'lm.airport': [-3550, -2700, 'airport'], 'lm.airport_hotel': [-2950, -2950, 'marker'], 'lm.container_church': [-950, 1250, 'marker'],
  'lm.ice_bar': [80, 1300, 'marker'], 'lm.fire_station': [880, -120, 'marker'], 'lm.hospital': [850, -560, 'marker'],
  'lm.clinic_cartagena': [-120, 640, 'marker'], 'lm.pawn_city': [870, 1180, 'marker'], 'lm.radio_building': [1600, 300, 'marker'],
  'lm.tv_station': [1160, -460, 'marker'], 'lm.cemetery': [640, 370, 'cemetery'], 'lm.botanical': [580, -620, 'marker'],
  'lm.zoo_small': [940, -640, 'marker'], 'lm.observatory_small': [-1400, -4800, 'marker'], 'lm.junkyard': [-2250, 1500, 'marker'],
  'lm.impound': [-1650, 1380, 'impound'], 'lm.lagoon': [2600, 1900, 'marker'], 'lm.pier_bait': [3240, 1210, 'marker'],
  'lm.seawall': [900, 1560, 'marker'], 'lm.power_sub': [-2150, -400, 'marker'], 'lm.water_plant': [-1900, 900, 'marker'],
  'lm.dam_small': [-2600, -4300, 'marker'], 'lm.drive_in': [600, -3550, 'drive_in'], 'lm.flea': [-1900, -3050, 'marker'],
  'lm.border_joke': [-250, -5470, 'marker'],
};

// Points of interest: safehouses, clinics, shops, garages, police, docks, metro stations and story places.
// type drives the icon and the interaction; interior specs live in data/world/interiors.js.
export const POIS = [
  { id: 'safe.cami', type: 'safehouse', name: "Camila's Walk-up", x: -235, z: 95, interior: 'int.safehouse_cami_start', owner: 'cami', owned: true },
  { id: 'safe.wade', type: 'safehouse', name: "Wade's Bay-and-a-Half", x: -640, z: -3520, interior: 'int.safehouse_wade_start', owner: 'wade', owned: true },
  { id: 'safe.loft', type: 'safehouse', name: 'Brickyard Loft', x: 760, z: 760, price: 65000, interior: 'int.safehouse_warehouse' },
  { id: 'safe.marina', type: 'safehouse', name: 'Marina Locker House', x: 1700, z: 1420, price: 90000, interior: 'int.safehouse_marina' },
  { id: 'safe.penthouse', type: 'safehouse', name: 'Goldpoint Palms 41A', x: 2060, z: 980, price: 420000, interior: 'int.safehouse_penthouse' },
  { id: 'safe.conch', type: 'safehouse', name: 'Conch Cottage', x: 1700, z: 4950, price: 120000, interior: 'int.safehouse_key' },
  { id: 'safe.stilt', type: 'safehouse', name: 'Stilt Hide', x: -3930, z: -120, price: 35000, interior: 'int.safehouse_stilt' },
  { id: 'clinic.ourlady', type: 'clinic', name: 'Our Lady of Tides Medical', x: 850, z: -560 },
  { id: 'clinic.ward', type: 'clinic', name: 'Ward Clinic', x: -120, z: 640, interior: 'int.clinic' },
  { id: 'clinic.ridge', type: 'clinic', name: 'Ridge Family Clinic', x: -260, z: -3440 },
  { id: 'clinic.keys', type: 'clinic', name: 'Paloma Medic', x: 2860, z: 4300 },
  { id: 'clinic.gulf', type: 'clinic', name: 'Bait Mile Urgent Care', x: -2600, z: 1640 },
  { id: 'police.cbpd', type: 'police', name: 'CBPD Central', x: 1330, z: -560, agency: 'cbpd' },
  { id: 'police.sheriff', type: 'police', name: 'Ridge County Sheriff', x: -760, z: -3420, agency: 'sheriff' },
  { id: 'police.trooper', type: 'police', name: 'Loop Trooper Station 4', x: -2120, z: -1650, agency: 'trooper' },
  { id: 'police.port', type: 'police', name: 'Port Police', x: -300, z: 1480, agency: 'port' },
  { id: 'police.coast', type: 'police', name: 'Solara Coastal Service Pier', x: -250, z: 5530, agency: 'coast' },
  { id: 'police.ranger', type: 'police', name: 'Reach Ranger Station', x: -2700, z: -840, agency: 'ranger' },
  { id: 'shop.bakery', type: 'food', name: 'Panadería Rivas', x: 140, z: 45, interior: 'int.bakery_rivas', hours: [4, 21], menu: 'bakery' },
  { id: 'shop.diner', type: 'food', name: 'Circle Diner', x: -300, z: -3560, interior: 'int.diner_ridge', hours: [5, 23], menu: 'diner' },
  { id: 'shop.tacos', type: 'food', name: 'Brickyard Taco Window', x: 640, z: 600, hours: [11, 3], menu: 'tacos' },
  { id: 'shop.noodles', type: 'food', name: 'Lantern Noodle Bar', x: 1620, z: -560, hours: [17, 4], menu: 'noodles' },
  { id: 'shop.bbq', type: 'food', name: 'Hog Heaven BBQ & Chapel', x: 2150, z: -3650, hours: [10, 22], menu: 'bbq' },
  { id: 'shop.smokehouse', type: 'food', name: "Lina's Smokehouse", x: -2650, z: 2300, hours: [6, 20], menu: 'fish' },
  { id: 'shop.keyslime', type: 'food', name: 'Paloma Shack', x: 2760, z: 4360, hours: [8, 24], menu: 'keys' },
  { id: 'shop.icecream', type: 'food', name: 'Pier Freeze', x: 2700, z: 1230, hours: [10, 23], menu: 'icecream' },
  { id: 'shop.outfitters', type: 'guns', name: 'Palmetto Outfitters', x: 250, z: -1880, interior: 'int.outfitters', hours: [8, 21] },
  { id: 'shop.pawn_ridge', type: 'guns', name: 'Square Deal Pawn', x: -520, z: -3640, interior: 'int.pawn', hours: [9, 20], pawn: true },
  { id: 'shop.pawn_city', type: 'guns', name: 'Bay Pawn & Jewelry', x: 870, z: 1180, interior: 'int.pawn', hours: [10, 22], pawn: true },
  { id: 'shop.clothes_mall', type: 'clothes', name: 'Galleria Threads', x: -420, z: -1960, hours: [10, 22] },
  { id: 'shop.clothes_strip', type: 'clothes', name: 'Mirage Formal', x: 1820, z: 360, hours: [11, 2] },
  { id: 'shop.barber', type: 'clothes', name: 'Cuts and Current', x: 260, z: 230, hours: [9, 20] },
  { id: 'shop.foamhat', type: 'clothes', name: 'Citrus Bowl Fan Stand', x: -1350, z: -1200, hours: [12, 23] },
  { id: 'shop.cars', type: 'dealer', name: 'Loop Motors', x: 1100, z: -1850, hours: [9, 21], stock: 'cars' },
  { id: 'shop.bikes', type: 'dealer', name: 'Westyard Two-Wheel', x: -1900, z: 1080, hours: [10, 20], stock: 'bikes' },
  { id: 'shop.boats', type: 'dealer', name: 'Harbor Dealers', x: 2160, z: 1420, hours: [9, 19], stock: 'boats' },
  { id: 'shop.air', type: 'dealer', name: 'Paloma Air Sales', x: 3300, z: 4320, hours: [8, 18], stock: 'air' },
  { id: 'garage.paint_westyard', type: 'paint', name: 'Pit Row Paint & Body', x: -1980, z: 1300, hours: [0, 24] },
  { id: 'garage.paint_heron', type: 'paint', name: 'Heron Auto Spa', x: -1500, z: -1800, hours: [7, 23] },
  { id: 'garage.paint_ridge', type: 'paint', name: "Dolly's Bay", x: -1950, z: -3150, hours: [8, 22] },
  { id: 'garage.impound', type: 'impound', name: 'City Impound', x: -1650, z: 1380, hours: [0, 24] },
  { id: 'store.express_1', type: 'store', name: 'Sunloft Express', x: 460, z: 820, hours: [0, 24] },
  { id: 'store.express_2', type: 'store', name: 'Sunloft Express', x: -1550, z: -2100, hours: [0, 24] },
  { id: 'store.express_3', type: 'store', name: 'Loop Gas & Go', x: -2180, z: -2380, hours: [0, 24] },
  { id: 'store.express_4', type: 'store', name: 'Bait Mile 24', x: -2700, z: 1500, hours: [0, 24] },
  { id: 'store.express_5', type: 'store', name: 'Ridge Fill-Up', x: -100, z: -3050, hours: [5, 23] },
  { id: 'store.express_6', type: 'store', name: 'Keys Corner', x: 2900, z: 4400, hours: [6, 24] },
  { id: 'metro.ledger', type: 'metro', name: 'Ledger Metro Hub', x: 1270, z: 440 },
  { id: 'metro.southrail', type: 'metro', name: 'Southrail Station', x: 660, z: 1320 },
  { id: 'metro.csu', type: 'metro', name: 'Campus Station', x: -300, z: -660 },
  { id: 'metro.galleria', type: 'metro', name: 'Galleria Station', x: -500, z: -1650 },
  { id: 'metro.sol', type: 'metro', name: 'SOL Airport Station', x: -3150, z: -2720 },
  { id: 'ferry.pier', type: 'ferry', name: 'Amber Pier Ferry', x: 3180, z: 1219, to: 'ferry.paloma' },
  { id: 'ferry.paloma', type: 'ferry', name: 'Paloma Ferry House', x: 3000, z: 4150, to: 'ferry.pier' },
  { id: 'dock.goldpoint', type: 'dock', name: 'Goldpoint Marina', x: 1900, z: 1600, boats: ['veh.boat.center', 'veh.boat.cabin', 'veh.boat.jet'] },
  { id: 'dock.fishhouse', type: 'dock', name: 'Fishhouse Wharf', x: 323, z: 1690, boats: ['veh.boat.skiff', 'veh.boat.work'] },
  { id: 'dock.reach', type: 'dock', name: 'Reach Ranger Dock', x: -2950, z: -1150, boats: ['veh.boat.airboat', 'veh.boat.ranger'] },
  { id: 'dock.cattail', type: 'dock', name: 'Cattail Landing', x: -4128, z: -26, boats: ['veh.boat.skiff', 'veh.boat.airboat'] },
  { id: 'dock.bait', type: 'dock', name: 'Bait Mile Ramp', x: -2700, z: 2520, boats: ['veh.boat.skiff', 'veh.boat.whalerish'] },
  { id: 'dock.paloma', type: 'dock', name: 'Paloma Charter Row', x: 2620, z: 4640, boats: ['veh.boat.whalerish', 'veh.boat.racer'] },
  { id: 'dock.pier', type: 'dock', name: 'Pier Jet Rentals', x: 2950, z: 1280, boats: ['veh.boat.jet'] },
  { id: 'dock.csu', type: 'dock', name: 'CSU Boathouse', x: -1050, z: -100, boats: ['veh.boat.skiff'] },
  { id: 'pad.crew', type: 'helipad', name: 'Crew Pad North', x: -4650, z: 2450, heli: 'veh.heli.heavy' },
  { id: 'pad.paloma', type: 'helipad', name: 'Paloma Airstrip', x: 3380, z: 4300, heli: 'veh.heli.maverickish' },
  // Story places used by Act 1 (doc 4.6)
  { id: 'story.river_contact', type: 'story', name: 'River Street', x: -760, z: 760 },
  { id: 'story.inez_shop', type: 'story', name: 'Ruiz Print & Copy', x: 860, z: 640, interior: 'int.print_shop' },
  { id: 'story.club_cinder', type: 'story', name: 'Club Cinder', x: 1960, z: 230, interior: 'int.club_neon' },
  { id: 'story.aurelia_campus', type: 'story', name: 'Aurelia Holdings Campus', x: 1700, z: 900, interior: 'int.aurelia_hq' },
  { id: 'story.solara_club', type: 'story', name: 'The Solara Club', x: 2780, z: -1850, interior: 'int.club_solara' },
  { id: 'story.parts_store', type: 'story', name: 'Coastline Parts', x: -1800, z: 1240 },
  { id: 'story.cinder_spit', type: 'story', name: 'Cinder Spit', x: -260, z: 2860 },
];

// Police and agency names for the HUD (doc 6.6). Which agency answers is decided by src/wanted/agencies.js.
export const AGENCIES = {
  cbpd: { name: 'CBPD', vehicles: ['veh.cbpd.crown', 'veh.cbpd.suv'], heli: 'veh.heli.palladium', boat: 'veh.boat.portpol', color: '#2f5ea8' },
  sheriff: { name: 'Ridge Sheriff', vehicles: ['veh.sheriff.broncoish'], heli: 'veh.heli.sheriff', boat: 'veh.boat.ranger', color: '#7a5a2a' },
  trooper: { name: 'State Troopers', vehicles: ['veh.trooper.arrow'], heli: 'veh.heli.coast', boat: 'veh.boat.patrol', color: '#2b2f36' },
  port: { name: 'Port Police', vehicles: ['veh.port.patrol', 'veh.cbpd.crown'], heli: 'veh.heli.palladium', boat: 'veh.boat.portpol', color: '#1f6f7a' },
  coast: { name: 'Solara Coastal Service', vehicles: ['veh.coast.truck'], heli: 'veh.heli.coast', boat: 'veh.boat.patrol', color: '#c2402b' },
  ranger: { name: 'Reach Rangers', vehicles: ['veh.ranger.truck'], heli: 'veh.heli.sheriff', boat: 'veh.boat.ranger', color: '#4f6b35' },
  campus: { name: 'CSU Campus Safety', vehicles: ['veh.cbpd.crown'], heli: null, boat: null, color: '#b5822b' },
  plant: { name: 'Plant Security', vehicles: ['veh.palladium.gray'], heli: null, boat: null, color: '#8a8f2b' },
  palladium: { name: 'Palladium Ward', vehicles: ['veh.palladium.gray'], heli: 'veh.heli.palladium', boat: 'veh.boat.racer', color: '#5b6570' },
  airport: { name: 'Airport Police', vehicles: ['veh.cbpd.suv'], heli: null, boat: null, color: '#3d4f8a' },
};
