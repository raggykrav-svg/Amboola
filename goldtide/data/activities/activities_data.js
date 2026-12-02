// Side content placement and tuning (doc 5.2, 5.3). Coordinates in meters (north is -z).
// Street races: start and end points; the route follows the road graph. laps > 1 = out-and-back circuit.
export const RACES = [
  { id: 'westyard_shakedown', name: 'Westyard Shakedown', from: [-1950, 1090], to: [-3600, 1450], laps: 1, buyIn: 200, pot: 900, cls: 'Any', hours: [22, 4] },
  { id: 'ocean_ave_sunrise', name: 'Ocean Avenue Sunrise', from: [2450, -900], to: [2450, 1950], laps: 1, buyIn: 300, pot: 1200, cls: 'Any', hours: [1, 6] },
  { id: 'loop_north', name: 'Loop Spur North', from: [-1800, -2560], to: [1200, -2560], laps: 1, buyIn: 400, pot: 1600, cls: 'Any', hours: [22, 5] },
  { id: 'canal_service', name: 'Canal Service Road', from: [1010, 640], to: [1490, 1500], laps: 1, buyIn: 250, pot: 1000, cls: 'Any', hours: [22, 4] },
  { id: 'ridge_blacktop', name: 'Ridge Blacktop', from: [-3900, -3020], to: [1800, -3010], laps: 1, buyIn: 300, pot: 1400, cls: 'Any', hours: [21, 5] },
  { id: 'keys_short', name: 'Keys Short Course', from: [3300, 4260], to: [700, 5300], laps: 1, buyIn: 250, pot: 1100, cls: 'Any', hours: [22, 5] },
];
export const RACE_FIELD = ['veh.duro.sandspit', 'veh.palmetto.pony', 'veh.westyard.knife', 'veh.duro.sandspit_s', 'veh.palmetto.pony_big', 'veh.northstar.apex', 'veh.cinder.wedge'];
// Stunt jumps: ramp position, heading (radians, 0 = +z/south), required distance in meters.
export const JUMPS = [
  { id: 'jump_sand', x: 2700, z: 120, yaw: -Math.PI / 2, need: 28 }, { id: 'jump_port', x: -1100, z: 1700, yaw: 0, need: 30 },
  { id: 'jump_westyard', x: -2150, z: 1450, yaw: Math.PI / 2, need: 26 }, { id: 'jump_speedway', x: -2200, z: -3360, yaw: Math.PI / 2, need: 34 },
  { id: 'jump_sol', x: -3800, z: -2820, yaw: Math.PI / 2, need: 40 }, { id: 'jump_bigbox', x: 700, z: -1800, yaw: 0, need: 26 },
  { id: 'jump_gulf', x: -3100, z: 1560, yaw: -Math.PI / 2, need: 32 }, { id: 'jump_paloma', x: 3050, z: 4270, yaw: Math.PI / 2, need: 30 },
  { id: 'jump_cattle', x: -1000, z: -3060, yaw: Math.PI / 2, need: 36 }, { id: 'jump_canal', x: -300, z: -1200, yaw: Math.PI / 2, need: 24 },
];
export const FISH = [['Mangrove snapper', 18, 60], ['Snook', 30, 25], ['Red drum', 26, 30], ['Grouper', 45, 15], ['Spotted seatrout', 16, 50], ['Tarpon (photo and release)', 0, 6], ['Old boot', 0, 8]];
export const PIERS = [{ x: 3200, z: 1210 }, { x: 320, z: 1690 }, { x: -2690, z: 2510 }, { x: -220, z: 5500 }, { x: 2600, z: 4630 }];
export const CAT_COUNT = 24, TOKEN_COUNT = 40;
export const EVENTS = ['street_performer', 'breakdown', 'mugging', 'lost_dog', 'gator_pool', 'rooster_mayor', 'drag', 'film_shoot', 'chase_cops_npc', 'ice_cream'];
